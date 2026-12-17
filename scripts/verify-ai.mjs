// Real previews only. Production requires explicit opt-in and hosted demo credentials.
import assert from "node:assert/strict";
import { z } from "zod";
const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .parse(process.env.VERIFY_PORT || 3000);
const production = process.argv.includes("--production");
if (production)
  assert.ok(
    process.env.ISOLATED_DEMO === "yes" &&
      process.env.DEMO_PASSWORD &&
      !process.env.VERIFY_PASSWORD,
  );
const base = production
  ? "https://flowdesk-lyart.vercel.app/api/"
  : "http://127.0.0.1:" + port + "/api/";
const email = process.env.VERIFY_EMAIL || "creator@flowdesk.example";
const password = process.env.VERIFY_PASSWORD || process.env.DEMO_PASSWORD;
assert.ok(password, "Local Creator credentials required");
const cases = [
  [
    "Laptop",
    "My office laptop crashes frequently during development. I need a replacement to maintain productivity.",
    /laptop/i,
    /replac/i,
  ],
  [
    "License",
    "Purchase three Figma design software licenses for the design team.",
    /figma/i,
    /(?=.*(?:three|3))(?=.*(?:license|licence|seat))/is,
  ],
  [
    "Infrastructure",
    "Request read-only AWS staging access for a cloud infrastructure review.",
    /aws/i,
    /read.only/i,
  ],
  [
    "Training",
    "Please approve my enrollment in accessibility training for employees.",
    /accessibility/i,
    /training|course/i,
  ],
  [
    "Travel",
    "Reimburse my train travel expenses for the Pune client visit.",
    /pune/i,
    /(?=.*(?:train|rail))(?=.*(?:reimburs|refund))/is,
  ],
];
const request = (path, body, cookie = "") =>
  fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(90000),
  });
const login = await request("login", {
  email,
  password,
});
assert.equal(login.status, 200, "Local creator login failed");
const cookie = login.headers
  .getSetCookie()
  .map((c) => c.split(";")[0])
  .join("; ");
const snapshot = async () => {
  const result = await request("requests", undefined, cookie);
  assert.equal(result.status, 200);
  const { profile, items } = await result.json();
  assert.equal(profile.role, "CREATOR");
  return {
    owner: profile.id,
    items: items.map((r) => [r.id, r.version, r.status, r.created_by]).sort(),
  };
};
try {
  const before = await snapshot();
  for (const [label, prompt, subject, intent] of cases) {
    const result = await request("extract", { prompt }, cookie);
    const payload = await result.json();
    if (!result.ok) {
      console.error(label, result.status, payload.error?.code);
      process.exitCode = 1;
      if ([401, 403, 503].includes(result.status)) break;
      continue;
    }
    const parsed = z
      .strictObject({
        title: z.string().trim().min(1).max(150),
        description: z.string().trim().min(1).max(5000),
      })
      .safeParse(payload);
    assert.ok(parsed.success, "Unexpected preview schema");
    const text = payload.title + " " + payload.description;
    console.log(
      label,
      subject.test(text) && intent.test(text)
        ? "intent keywords present"
        : "review required",
    );
    if (!subject.test(text) || !intent.test(text)) process.exitCode = 1;
  }
  assert.deepEqual(
    await snapshot(),
    before,
    "Requests changed while generating previews",
  );
  console.log("Creator identity and request versions unchanged");
} finally {
  await request("logout", {}, cookie);
}

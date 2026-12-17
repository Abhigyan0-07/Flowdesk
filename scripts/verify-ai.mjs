// Run against the local production build only. No mocked responses or writes.
import assert from "node:assert/strict";
import { z } from "zod";
const base = "http://127.0.0.1:3000/api/";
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
    /license|licence|seat/i,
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
    /reimburs|refund/i,
  ],
];
const request = (path, body, cookie = "") =>
  fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(35000),
  });
const login = await request("login", {
  email: "creator@flowdesk.example",
  password: process.env.DEMO_PASSWORD,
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
  return items.map((r) => r.id + "-" + r.version).sort();
};
try {
  const before = await snapshot();
  for (const [label, prompt, subject, intent] of cases) {
    const result = await request("extract", { prompt }, cookie);
    const payload = await result.json();
    if (!result.ok) {
      console.error(label, result.status, payload.error?.code);
      process.exitCode = 1;
      break;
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

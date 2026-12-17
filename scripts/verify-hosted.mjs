// Explicitly opt in to creating fictional records in a dedicated hosted demo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { request } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
const env = process.env;
const ref = readFileSync("supabase/.temp/project-ref", "utf8").trim();
assert.ok(
  env.ISOLATED_DEMO === "yes" && env.DEMO_PASSWORD && /^[a-z]{20}$/.test(ref),
);
assert.ok(env.SUPABASE_URL === "https://" + ref + ".supabase.co");
const baseURL = process.argv.includes("--production")
  ? "https://flowdesk-lyart.vercel.app"
  : "http://127.0.0.1:3110";
const c = await request.newContext({ baseURL }),
  r = await request.newContext({ baseURL });
const path = "/api/requests";
let stage = "session checks";
const payload = async (reply, status = 200) => {
  if (reply.status() !== status)
    throw Error("HTTP " + reply.status() + " expected " + status);
  return reply.json();
};
const post = async (ctx, url, data, status) =>
  payload(await ctx.post(url, { data, maxRedirects: 0 }), status);
const change = (ctx, id, target, version, status) =>
  post(ctx, path + "/" + id, { target, version }, status);
const get = (ctx, id, status) =>
  ctx.get(path + "/" + id).then((res) => payload(res, status));
const open = async (title) => {
  const { id } = await post(
    c,
    path,
    { title, description: "Fictional request for the FlowDesk assessment." },
    201,
  );
  const row = await get(c, id);
  assert.ok(
    row.version === 1 && row.status === "DRAFT" && row.history.length === 1,
  );
  return id;
};
try {
  assert.equal((await c.get(path)).status(), 401);
  const profiles = [];
  for (const [ctx, role] of [
    [c, "creator"],
    [r, "reviewer"],
  ]) {
    await post(ctx, "/api/login", {
      email: role + "@flowdesk.example",
      password: env.DEMO_PASSWORD,
    });
    const response = await ctx.get("/desk", { maxRedirects: 0 });
    assert.ok(response.headers().location?.endsWith("/desk/" + role));
    const { profile } = await payload(await ctx.get(path));
    assert.equal(profile.role, role.toUpperCase());
    profiles.push(profile.id);
  }
  const [owner, reviewer] = profiles;
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const { data: hosted } = await admin
    .from("profiles")
    .select("id,role")
    .in("id", profiles);
  assert.ok(
    hosted?.length === 2 &&
      hosted.some((p) => p.id === owner && p.role === "CREATOR") &&
      hosted.some((p) => p.id === reviewer && p.role === "REVIEWER"),
  );
  console.log(
    "Both sign-ins, hosted profile IDs, role redirects and anonymous denial passed",
  );
  stage = "authorization";
  const sample = {
    title: "Conference registration",
    description: "Fictional travel",
  };
  for (const data of [
    {},
    { ...sample, title: "   " },
    { ...sample, description: "x".repeat(5001) },
  ]) {
    const error = await post(c, path, data, 422);
    assert.equal(error.error.code, "VALIDATION");
  }
  const malformed = await c.post(path, {
    data: Buffer.from("{"),
    headers: { "content-type": "application/json" },
  });
  assert.equal((await payload(malformed, 400)).error.code, "JSON");
  assert.equal((await payload(await c.patch(path), 405)).error.code, "METHOD");
  console.log("Structured 400, 405, 422 errors passed");
  await post(r, path, sample, 403);
  await post(c, path, { ...sample, created_by: reviewer }, 422);
  await post(c, path, { ...sample, status: "SUBMITTED" }, 422);
  await post(r, "/api/extract", { prompt: "Laptop replacement" }, 403);
  const draft = await open("Conference registration");
  await get(r, draft, 404);
  await change(c, draft, "APPROVED", 1, 403);
  await change(c, draft, "CANCELLED", 1);
  await change(c, draft, "SUBMITTED", 2, 409);
  assert.equal((await get(c, draft)).status, "CANCELLED");
  console.log(
    "Draft cancellation, history protection, role, ownership input and private visibility passed",
  );
  for (const [title, target] of [
    ["Laptop docking station", "APPROVED"],
    ["Training budget", "REJECTED"],
    ["Client visit", "CANCELLED"],
  ]) {
    stage = target;
    const id = await open(title);
    await change(c, id, "SUBMITTED", 1);
    assert.equal((await get(r, id)).status, "SUBMITTED");
    await change(r, id, "CANCELLED", 2, 403);
    await change(c, id, "REJECTED", 2, 403);
    await change(r, id, "APPROVED", 1, 409);
    await change(target === "CANCELLED" ? c : r, id, target, 2);
    const final = await get(c, id);
    assert.equal(final.status, target);
    assert.equal(final.created_by, owner);
    assert.equal(final.version, 3);
    assert.deepEqual(
      final.history.map((h) => h.new_status),
      ["DRAFT", "SUBMITTED", target],
    );
    assert.deepEqual(
      final.history.map((h) => h.changed_by),
      [owner, owner, target === "CANCELLED" ? owner : reviewer],
    );
    await change(c, id, "CANCELLED", 3, 409);
    if (target === "CANCELLED") await get(r, id, 404);
    console.log(
      "DRAFT -> SUBMITTED -> " + target + " and exact actor history passed",
    );
  }
  stage = "race";
  const id = await open("Workshop travel allowance");
  await change(c, id, "SUBMITTED", 1);
  const race = await Promise.all(
    ["APPROVED", "REJECTED"].map((target) =>
      r.post(path + "/" + id, { data: { target, version: 2 } }),
    ),
  );
  assert.deepEqual(race.map((x) => x.status()).sort(), [200, 409]);
  const final = await get(c, id);
  assert.ok(
    final.version === 3 &&
      final.history.length === 3 &&
      final.status === final.history[2].new_status,
  );
  console.log(
    "Competing decisions returned 200 and 409. One decision committed.",
  );
  const { data: persisted } = await admin
    .from("requests")
    .select("status,version,created_by")
    .eq("id", id)
    .single();
  assert.deepEqual(persisted, {
    status: final.status,
    version: 3,
    created_by: owner,
  });
  console.log("Hosted persistence verified independently");
} catch (e) {
  console.error(
    "Failed at",
    stage,
    e.message.startsWith("HTTP ") ? e.message : e.name,
  );
  process.exitCode = 1;
} finally {
  for (const ctx of [c, r]) {
    await ctx.post("/api/logout", { data: {} }).catch(() => {});
    await ctx.dispose();
  }
}

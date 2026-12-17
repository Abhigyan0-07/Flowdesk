import { z } from "zod";
import { admin, type Session } from "./session";
import {
  draft,
  WorkflowError,
  validateTransition,
  statuses,
} from "@/domain/workflow";
export function creator({ profile }: Session) {
  if (profile.role !== "CREATOR")
    throw new WorkflowError(
      403,
      "FORBIDDEN",
      "Only creators can create drafts.",
    );
}
async function write(ctx: Session, args: Record<string, unknown>) {
  const { data, error } = await admin().rpc("write_request", {
    ...args,
    actor: ctx.profile.id,
  });
  if (error?.code === "40001")
    throw new WorkflowError(
      409,
      "STALE",
      "Someone already updated this request. Refresh to continue.",
    );
  if (error) throw error;
  return { id: data };
}
export function create(ctx: Session, input: unknown) {
  creator(ctx);
  const { title, description } = draft.parse(input);
  return write(ctx, { heading: title, body: description });
}
async function rows({ db, profile }: Session, id?: string) {
  const page = (offset: number) => {
    let query = db
      .from("requests")
      .select("*")
      .order("updated_at", { ascending: false })
      .order("id");
    if (id) query = query.eq("id", z.uuid().parse(id));
    return query.range(offset, offset + 499);
  };
  const { data, error } = await page(0);
  if (error) throw error;
  while (data.length && data.length % 500 === 0) {
    const more = await page(data.length);
    if (more.error) throw more.error;
    if (!more.data.length) break;
    data.push(...more.data);
  }
  if (id && !data.length)
    throw new WorkflowError(404, "MISSING", "Request unavailable.");
  if (
    profile.role === "CREATOR" &&
    data.some((r) => r.created_by !== profile.id)
  )
    throw new WorkflowError(403, "OWNER", "Access denied.");
  return data;
}
// Resolve names only for IDs from user-scoped RLS reads.
async function names(ids: string[]) {
  const map = new Map<string, string>();
  const unique = [...new Set(ids)];
  for (let i = 0; i < unique.length; i += 100) {
    const { data, error } = await admin()
      .from("profiles")
      .select("id,full_name")
      .in("id", unique.slice(i, i + 100));
    if (error) throw error;
    for (const row of data) map.set(row.id, row.full_name);
  }
  return map;
}
export async function list(ctx: Session) {
  const data = await rows(ctx);
  const people = await names(data.map((r) => r.created_by));
  return data.map((r) => ({ ...r, author: people.get(r.created_by) }));
}
export async function detail(ctx: Session, id: string) {
  const [row] = await rows(ctx, id);
  const { data, error } = await ctx.db
    .from("request_history")
    .select("*")
    .eq("request_id", id)
    .order("changed_at");
  if (error) throw error;
  const people = await names(data.map((r) => r.changed_by));
  return {
    ...row,
    author: people.get(row.created_by),
    history: data.map((r) => ({ ...r, actor: people.get(r.changed_by) })),
  };
}
export async function change(ctx: Session, id: string, input: unknown) {
  const { target, version, comment } = z
    .strictObject({
      target: statuses,
      version: z.int().positive().max(2147483647),
      comment: z.string().trim().max(1000).optional(),
    })
    .parse(input);
  const [row] = await rows(ctx, id);
  validateTransition(row.status, target, ctx.profile.role);
  return write(ctx, {
    item: id,
    target,
    expected: version,
    note: comment || null,
  });
}

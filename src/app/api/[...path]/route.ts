import { z } from "zod";
import { WorkflowError } from "@/domain/workflow";
import { client, session } from "@/server/session";
import { create, creator, list, detail, change } from "@/server/requests";
import { extract } from "@/server/extract";
async function handle(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const send = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  try {
    const path = (await params).path;
    const route = req.method + " " + path.join("/");
    if (
      req.method === "GET" &&
      ["login", "logout", "extract"].includes(path[0]) &&
      path.length === 1
    ) {
      const response = send(
        { error: { code: "METHOD", message: "Use POST for this endpoint." } },
        405,
      );
      response.headers.set("Allow", "POST");
      return response;
    }
    let body: unknown;
    if (req.method === "POST") {
      if (
        !/^application\/json(?:;|$)/i.test(
          req.headers.get("content-type") || "",
        ) ||
        req.headers.get("sec-fetch-site") === "cross-site"
      )
        throw new WorkflowError(
          400,
          "INPUT",
          "Expected a same-site JSON request.",
        );
      try {
        body = await req.json();
      } catch {
        throw new WorkflowError(400, "JSON", "Malformed JSON.");
      }
    }
    if (route === "POST login") {
      const credentials = z
        .strictObject({
          email: z.email(),
          password: z.string().min(1).max(512),
        })
        .parse(body);
      const { error } = await (
        await client()
      ).auth.signInWithPassword(credentials);
      if (error)
        throw new WorkflowError(401, "LOGIN", "Check your email and password.");
      return send({ ok: true });
    }
    if (route === "POST logout") {
      const { error } = await (await client()).auth.signOut({ scope: "local" });
      if (error) throw error;
      return send({ ok: true });
    }
    const ctx = await session();
    if (route === "GET requests")
      return send({ profile: ctx.profile, items: await list(ctx) });
    if (route === "POST requests") return send(await create(ctx, body), 201);
    if (route === "POST extract") {
      creator(ctx);
      return send(await extract(body));
    }
    if (path.length === 2 && path[0] === "requests")
      return send(
        req.method === "GET"
          ? await detail(ctx, path[1])
          : await change(ctx, path[1], body),
      );
    return send(
      { error: { code: "MISSING", message: "Unknown endpoint." } },
      404,
    );
  } catch (err) {
    if (err instanceof z.ZodError)
      return send(
        {
          error: {
            code: "VALIDATION",
            message: err.issues[0].message,
            fields: z.flattenError(err),
          },
        },
        422,
      );
    if (err instanceof WorkflowError)
      return send(
        { error: { code: err.code, message: err.message } },
        err.status,
      );
    return send(
      {
        error: {
          code: "SERVER",
          message: "Service unavailable. Check server configuration.",
        },
      },
      500,
    );
  }
}
export { handle as GET, handle as POST };
function unsupported(req: Request) {
  const allow = new URL(req.url).pathname.startsWith("/api/requests")
    ? "GET, HEAD, POST"
    : "POST";
  return Response.json(
    { error: { code: "METHOD", message: "Unsupported HTTP method." } },
    { status: 405, headers: { Allow: allow } },
  );
}
export { unsupported as PUT, unsupported as PATCH, unsupported as DELETE };

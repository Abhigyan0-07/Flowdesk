import { Layers } from "lucide-react";
export function Brand() {
  return (
    <strong className="brand">
      <i>
        <Layers />
      </i>
      FlowDesk
    </strong>
  );
}
export async function api(path: string, body?: unknown) {
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await res.json().catch(() => null);
  if (!data) throw new Error("Service unavailable. Please retry.");
  if (!res.ok) {
    if (res.status === 401 && path !== "login") location.replace("/login");
    throw new Error(data.error?.message || "Request failed. Please retry.");
  }
  return data;
}

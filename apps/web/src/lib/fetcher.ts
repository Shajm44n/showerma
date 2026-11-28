/** Small client-side helper: POST/PUT JSON or FormData, throw a readable error on failure. */
export async function send<T = unknown>(url: string, body: unknown, method: "POST" | "PUT" = "POST"): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    body: isForm ? body : JSON.stringify(body),
    headers: isForm ? undefined : { "Content-Type": "application/json" },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

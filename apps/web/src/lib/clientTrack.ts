/** Record an in-app action (e.g. "meal.portion") from the browser. Never throws, never blocks. */
export function trackClient(name: string, props: Record<string, string | number | boolean> = {}, path = location.pathname) {
  try {
    const body = JSON.stringify({ name, path, props });
    if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/events", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
    }
  } catch {
    // analytics must never break the app
  }
}

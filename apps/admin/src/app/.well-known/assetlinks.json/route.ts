/**
 * Digital Asset Links for the FitEat Admin Android app, so it opens full-screen.
 * Set ANDROID_CERT_SHA256 (comma-separated SHA-256 fingerprints of the signing keys) and,
 * if different, ANDROID_PACKAGE_NAME (default app.fiteat.admin).
 */
export function GET() {
  const pkg = process.env.ANDROID_PACKAGE_NAME ?? "app.fiteat.admin";
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  const body = fingerprints.length
    ? [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: fingerprints } }]
    : [];
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}

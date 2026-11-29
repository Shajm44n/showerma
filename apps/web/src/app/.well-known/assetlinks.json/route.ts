/**
 * Digital Asset Links: proves the Android app (Trusted Web Activity) and this site belong
 * together, so Android opens FitEat full-screen without a browser bar.
 * Set ANDROID_PACKAGE_NAME and ANDROID_CERT_SHA256 (comma-separated SHA-256 fingerprints of
 * the Play app-signing key and, for local testing, the upload/debug key).
 */
export function GET() {
  const pkg = process.env.ANDROID_PACKAGE_NAME ?? "app.fiteat";
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  const body = fingerprints.length
    ? [
        {
          relation: ["delegate_permission/common.handle_all_urls"],
          target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: fingerprints },
        },
      ]
    : [];
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}

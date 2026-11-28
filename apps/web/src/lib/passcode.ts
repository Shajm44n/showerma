/**
 * Optional shared passcode for test deployments (APP_PASSCODE). Not real authentication:
 * everyone who knows the passcode shares the same demo account.
 */
export const PASSCODE_COOKIE = "fiteat_pass";

export function passcodeEnabled(): boolean {
  return Boolean(process.env.APP_PASSCODE);
}

/** Cookie value: SHA-256 of the passcode, so the passcode itself is never stored in the browser. */
export async function passcodeToken(passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`fiteat:${passcode}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

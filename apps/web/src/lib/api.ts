import { NextResponse } from "next/server";
import { z } from "zod";
import { AIError } from "./ai";
import { UnauthorizedError } from "./auth";
import { trackApi } from "./track";
import { UploadError } from "./uploads";

export function jsonError(status: number, error: string, details?: unknown) {
  return NextResponse.json({ error, details }, { status });
}

/** Wraps a route handler with consistent error responses. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    const started = Date.now();
    const res = await handle(...args);
    if (args[0] instanceof Request) trackApi(args[0], res.status, Date.now() - started);
    return res;
  };
  async function handle(...args: A): Promise<Response> {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof UnauthorizedError) return jsonError(401, err.message);
      if (err instanceof z.ZodError) return jsonError(400, "Invalid input", z.flattenError(err));
      if (err instanceof UploadError) return jsonError(400, err.message);
      if (err instanceof AIError) return jsonError(502, err.message);
      console.error(err);
      return jsonError(500, "Something went wrong. Please try again.");
    }
  }
}

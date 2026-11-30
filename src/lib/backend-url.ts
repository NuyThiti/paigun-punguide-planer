// The API the browser calls directly (auth refresh, /auth/me, saves, likes,
// shares…). NEXT_PUBLIC_BACKEND_URL / NEXT_PUBLIC_API_URL still win; the
// run.app URL is only the fallback for a missing or empty var — the same
// default every /api/* proxy route already uses for EXTERNAL_API_BASE_URL.
// Without it an unset env made BACKEND_URL "", so `${BACKEND_URL}/auth/refresh`
// went to the Next dev server itself and 404'd, and no session could restore.
// `||` rather than `??` so an empty string falls through too.
export const DEFAULT_BACKEND_URL = "https://travel-planner-api-git-909858882015.asia-northeast3.run.app";

export const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || DEFAULT_BACKEND_URL;

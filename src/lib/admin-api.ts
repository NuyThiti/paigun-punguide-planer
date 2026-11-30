import { BACKEND_URL } from "@/lib/backend-url";
import { authenticatedFetch } from "@/lib/authenticated-fetch";

// Client for the back-office routes (/admin/moderation and /admin/reports).
// Admin rights are an env allow-list on the backend (MODERATION_ADMIN_USER_IDS):
// a signed-in user who is not on it gets 404 from every /admin route, not 403,
// so a 404 here can mean "not an admin" as well as "not found".

// ── Moderation ──────────────────────────────────────────────────────────────

export type ModerationStatus = "PENDING" | "APPROVED" | "REVIEW_REQUIRED" | "REJECTED";
export type ModerationContentType = "plan_trip" | "content" | "puntok";
export type TripVisibility = "private" | "public" | "followers";
export type ModerationLogSource =
  | "system"
  | "rules"
  | "ai_safety"
  | "ai_relevance"
  | "decision"
  | "appeal"
  | "admin";

export interface ModerationQueueItem {
  contentId: string;
  type: ModerationContentType;
  title: string;
  ownerId: string;
  ownerName: string | null;
  status: ModerationStatus;
  reasonCode: string | null;
  category?: string | null;
  score?: number | null;
  revision: number;
  visibility: TripVisibility;
  requestedVisibility: TripVisibility | null;
  submittedAt: string | null;
  moderatedAt: string | null;
}

export interface ModerationLog {
  id: string;
  revision: number;
  status: ModerationStatus;
  source: ModerationLogSource;
  reasonCode: string | null;
  reason: string | null;
  category: string | null;
  confidence: number | null;
  modelVersion: string | null;
  actorId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface ModerationDetail {
  content: ModerationQueueItem;
  logs: ModerationLog[];
}

export interface ModerationStatRow {
  source: string;
  status: ModerationStatus;
  count: number;
}

// ── Reports ─────────────────────────────────────────────────────────────────

export type ReportTargetType = "trip" | "media" | "comment" | "user";
export type ReportStatus = "open" | "actioned" | "dismissed";
export type ReportAction = "dismiss" | "remove";
export type ReportReason =
  | "spam"
  | "nudity_sexual"
  | "harassment"
  | "hate_speech"
  | "violence"
  | "self_harm"
  | "illegal"
  | "scam_fraud"
  | "impersonation"
  | "intellectual_property"
  | "misleading"
  | "other";

export interface AdminReport {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  targetOwnerId: string | null;
  tripId: string | null;
  reason: ReportReason;
  note: string | null;
  status: ReportStatus;
  openReportCount: number;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNote: string | null;
}

export interface AdminReportDetail extends AdminReport {
  target: {
    exists: boolean;
    preview: string | null;
    tripHidden: boolean | null;
  };
}

export interface ResolveReportResult {
  report: AdminReport;
  affectedReports: number;
  tripHidden: boolean | null;
  commentDeleted: boolean;
}

export interface Paginated<T> {
  items: T[];
  total: number;
}

// ── Errors ──────────────────────────────────────────────────────────────────

/** A non-2xx answer from an /admin route, carrying the status so pages can
 *  branch on 404 (gone, or not an admin) and 409 (content changed). */
export class AdminApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join(", ");
    if (body.message) return body.message;
  } catch {
    // Non-JSON body — fall through to the status line.
  }
  return `${response.status} ${response.statusText}`.trim();
}

async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await authenticatedFetch(`${BACKEND_URL}${path}`, { ...init, headers });
  if (!response.ok) throw new AdminApiError(response.status, await readErrorMessage(response));
  return (await response.json()) as T;
}

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

// ── Access check ────────────────────────────────────────────────────────────

/** There is no "am I an admin" endpoint; the backend answers 200 to admins and
 *  404 to everyone else, so probe the cheapest admin list. */
export async function checkIsAdmin(): Promise<boolean> {
  try {
    await adminRequest(`/admin/reports${query({ limit: 1 })}`);
    return true;
  } catch (error) {
    if (error instanceof AdminApiError && error.status === 404) return false;
    throw error;
  }
}

// ── Moderation calls ────────────────────────────────────────────────────────

export function getModerationQueue(params: {
  status?: ModerationStatus[];
  limit?: number;
  offset?: number;
}): Promise<Paginated<ModerationQueueItem>> {
  return adminRequest(
    `/admin/moderation/queue${query({
      status: params.status?.join(","),
      limit: params.limit,
      offset: params.offset,
    })}`
  );
}

export function getModerationStats(sinceHours?: number): Promise<ModerationStatRow[]> {
  return adminRequest(`/admin/moderation/stats${query({ sinceHours })}`);
}

export function getModerationDetail(contentId: string): Promise<ModerationDetail> {
  return adminRequest(`/admin/moderation/${encodeURIComponent(contentId)}`);
}

export function decideModeration(
  contentId: string,
  body: { approve: boolean; note?: string; expectedRevision?: number }
): Promise<ModerationQueueItem> {
  // The backend rejects unknown or empty-but-present fields (forbidNonWhitelisted),
  // so only send what is set.
  const payload: Record<string, unknown> = { approve: body.approve };
  const note = body.note?.trim();
  if (note) payload.note = note;
  if (body.expectedRevision !== undefined) payload.expectedRevision = body.expectedRevision;
  return adminRequest(`/admin/moderation/${encodeURIComponent(contentId)}/decision`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ── Report calls ────────────────────────────────────────────────────────────

export function getReports(params: {
  status?: ReportStatus;
  targetType?: ReportTargetType;
  limit?: number;
  offset?: number;
}): Promise<Paginated<AdminReport> & { limit: number; offset: number }> {
  return adminRequest(`/admin/reports${query(params)}`);
}

export function getReport(reportId: string): Promise<AdminReportDetail> {
  return adminRequest(`/admin/reports/${encodeURIComponent(reportId)}`);
}

export function resolveReport(
  reportId: string,
  body: { action: ReportAction; note?: string }
): Promise<ResolveReportResult> {
  const payload: Record<string, unknown> = { action: body.action };
  const note = body.note?.trim();
  if (note) payload.note = note;
  return adminRequest(`/admin/reports/${encodeURIComponent(reportId)}/resolve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const STAT_STATUSES: ModerationStatus[] = ["APPROVED", "REVIEW_REQUIRED", "REJECTED", "PENDING"];

/** Turns the sparse stats rows into a full source × status grid (missing
 *  combinations are 0) plus the automatic approval rate. */
export function summarizeModerationStats(rows: ModerationStatRow[]) {
  const count = (source: string, status: ModerationStatus) =>
    rows.find((row) => row.source === source && row.status === status)?.count ?? 0;
  const bySource = (source: string) =>
    Object.fromEntries(STAT_STATUSES.map((status) => [status, count(source, status)])) as Record<
      ModerationStatus,
      number
    >;
  const decision = bySource("decision");
  const admin = bySource("admin");
  const decisionTotal = STAT_STATUSES.reduce((sum, status) => sum + decision[status], 0);
  return {
    decision,
    admin,
    decisionTotal,
    autoApprovalRate: decisionTotal > 0 ? decision.APPROVED / decisionTotal : null,
  };
}

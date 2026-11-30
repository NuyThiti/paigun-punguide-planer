import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
vi.mock("@/lib/authenticated-fetch", () => ({
  authenticatedFetch: (input: string, init?: RequestInit) => fetchMock(input, init),
}));
vi.mock("@/lib/backend-url", () => ({ BACKEND_URL: "https://api.test" }));

import {
  AdminApiError,
  checkIsAdmin,
  decideModeration,
  getModerationQueue,
  getReports,
  resolveReport,
  summarizeModerationStats,
} from "@/lib/admin-api";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("admin-api", () => {
  beforeEach(() => fetchMock.mockReset());

  it("treats 200 from the reports probe as admin and 404 as not", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { items: [], total: 0, limit: 1, offset: 0 }));
    await expect(checkIsAdmin()).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.test/admin/reports?limit=1");

    fetchMock.mockResolvedValueOnce(json(404, { statusCode: 404, message: "Not Found" }));
    await expect(checkIsAdmin()).resolves.toBe(false);
  });

  it("rethrows other probe failures instead of calling the user a non-admin", async () => {
    fetchMock.mockResolvedValueOnce(json(500, { statusCode: 500, message: "boom" }));
    await expect(checkIsAdmin()).rejects.toMatchObject({ status: 500, message: "boom" });
  });

  it("joins moderation statuses and skips unset query params", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { items: [], total: 0 }));
    await getModerationQueue({ status: ["REVIEW_REQUIRED", "REJECTED"], limit: 20, offset: 0 });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api.test/admin/moderation/queue?status=REVIEW_REQUIRED%2CREJECTED&limit=20&offset=0"
    );

    fetchMock.mockResolvedValueOnce(json(200, { items: [], total: 0 }));
    await getReports({ status: "open", targetType: undefined, limit: 20 });
    expect(fetchMock.mock.calls[1][0]).toBe("https://api.test/admin/reports?status=open&limit=20");
  });

  it("sends only set fields in a decision (the backend rejects unknown/empty ones)", async () => {
    fetchMock.mockResolvedValueOnce(json(200, {}));
    await decideModeration("abc", { approve: false, note: "   ", expectedRevision: 3 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.test/admin/moderation/abc/decision");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ approve: false, expectedRevision: 3 });
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
  });

  it("surfaces a 409 conflict with its status and NestJS message", async () => {
    fetchMock.mockResolvedValueOnce(
      json(409, { statusCode: 409, message: "The content changed since it was reviewed", error: "Conflict" })
    );
    const error = await decideModeration("abc", { approve: true, expectedRevision: 1 }).catch((e) => e);
    expect(error).toBeInstanceOf(AdminApiError);
    expect(error.status).toBe(409);
    expect(error.message).toBe("The content changed since it was reviewed");
  });

  it("joins array validation messages", async () => {
    fetchMock.mockResolvedValueOnce(json(400, { statusCode: 400, message: ["a is bad", "b is bad"] }));
    await expect(resolveReport("r1", { action: "remove" })).rejects.toMatchObject({
      status: 400,
      message: "a is bad, b is bad",
    });
  });

  it("fills missing stat rows with 0 and computes the auto-approval rate", () => {
    const summary = summarizeModerationStats([
      { source: "decision", status: "APPROVED", count: 120 },
      { source: "decision", status: "REVIEW_REQUIRED", count: 14 },
      { source: "decision", status: "REJECTED", count: 6 },
      { source: "admin", status: "APPROVED", count: 10 },
    ]);
    expect(summary.decisionTotal).toBe(140);
    expect(summary.autoApprovalRate).toBeCloseTo(120 / 140);
    expect(summary.admin.REJECTED).toBe(0);
    expect(summarizeModerationStats([]).autoApprovalRate).toBeNull();
  });
});

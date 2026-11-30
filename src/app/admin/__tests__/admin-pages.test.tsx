import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
const stableRouter = { push: vi.fn(), replace, back: vi.fn() };
let params: Record<string, string> = {};
vi.mock("next/navigation", () => ({
  useRouter: () => stableRouter,
  usePathname: () => "/admin",
  useParams: () => params,
  useSearchParams: () => new URLSearchParams(),
}));

const stableUser = { id: "user-1", username: "nuy", name: null, email: null, avatarUrl: null };
vi.mock("@/providers/AuthProvider", () => ({
  useAuth: () => ({ backendUser: stableUser, user: null, isLoading: false }),
}));

const showToast = vi.fn();
vi.mock("@/providers/ToastProvider", () => ({ useToast: () => ({ showToast }) }));

const api = {
  checkIsAdmin: vi.fn(),
  getModerationDetail: vi.fn(),
  decideModeration: vi.fn(),
  getReport: vi.fn(),
  resolveReport: vi.fn(),
};
vi.mock("@/lib/admin-api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/admin-api")>("@/lib/admin-api");
  return {
    ...actual,
    checkIsAdmin: () => api.checkIsAdmin(),
    getModerationDetail: (id: string) => api.getModerationDetail(id),
    decideModeration: (id: string, body: unknown) => api.decideModeration(id, body),
    getReport: (id: string) => api.getReport(id),
    resolveReport: (id: string, body: unknown) => api.resolveReport(id, body),
  };
});

import { AdminShell } from "@/components/admin/AdminShell";
import ModerationDetailPage from "@/app/admin/moderation/[id]/page";
import ReportDetailPage from "@/app/admin/reports/[id]/page";
import { AdminApiError, type AdminReportDetail, type ModerationDetail } from "@/lib/admin-api";

const content = {
  contentId: "c1",
  type: "content" as const,
  title: "เที่ยวดอยสุเทพ",
  ownerId: "o1",
  ownerName: "owner",
  status: "REVIEW_REQUIRED" as const,
  reasonCode: "TRAVEL_RELEVANCE_UNCERTAIN",
  revision: 3,
  visibility: "private" as const,
  requestedVisibility: "public" as const,
  submittedAt: "2026-11-29T08:12:00.000Z",
  moderatedAt: null,
};

function moderationDetail(revision: number): ModerationDetail {
  return { content: { ...content, revision }, logs: [] };
}

function report(overrides: Partial<AdminReportDetail> = {}): AdminReportDetail {
  return {
    id: "r1",
    reporterId: "u2",
    targetType: "comment",
    targetId: "cm1",
    targetOwnerId: "o1",
    tripId: "t1",
    reason: "harassment",
    note: "ด่าคนอื่น",
    status: "open",
    openReportCount: 2,
    createdAt: "2026-11-29T10:00:00.000Z",
    reviewedAt: null,
    reviewedBy: null,
    reviewNote: null,
    target: { exists: true, preview: "ข้อความคอมเมนต์", tripHidden: false },
    ...overrides,
  };
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  showToast.mockReset();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

describe("AdminShell", () => {
  it("shows the no-access page to a signed-in non-admin", async () => {
    api.checkIsAdmin.mockResolvedValue(false);
    render(<AdminShell>secret</AdminShell>);
    expect(await screen.findByText("ไม่มีสิทธิ์เข้าหน้านี้")).toBeInTheDocument();
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
  });

  it("renders the back office for an admin", async () => {
    api.checkIsAdmin.mockResolvedValue(true);
    render(<AdminShell>secret</AdminShell>);
    expect(await screen.findByText("secret")).toBeInTheDocument();
  });
});

describe("Moderation detail", () => {
  it("sends the revision on screen and reloads on a 409", async () => {
    params = { id: "c1" };
    api.getModerationDetail.mockResolvedValueOnce(moderationDetail(3)).mockResolvedValueOnce(moderationDetail(4));
    api.decideModeration.mockRejectedValue(new AdminApiError(409, "changed"));

    render(<ModerationDetailPage />);
    await userEvent.click(await screen.findByRole("button", { name: /อนุมัติ/ }));

    expect(api.decideModeration).toHaveBeenCalledWith("c1", { approve: true, note: "", expectedRevision: 3 });
    expect(await screen.findByText(/เจ้าของแก้ไขเนื้อหาหลังจากที่คุณเปิดดู/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/ตัดสินที่ revision 4/)).toBeInTheDocument());
  });
});

describe("Report detail", () => {
  it("removes an open comment report after confirming", async () => {
    params = { id: "r1" };
    api.getReport.mockResolvedValue(report());
    api.resolveReport.mockResolvedValue({ report: report(), affectedReports: 2, tripHidden: null, commentDeleted: true });

    render(<ReportDetailPage />);
    await userEvent.click(await screen.findByRole("button", { name: /ลบออก/ }));

    expect(window.confirm).toHaveBeenCalled();
    expect(api.resolveReport).toHaveBeenCalledWith("r1", { action: "remove", note: "" });
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("ปิดรายงาน 2 รายการ · ลบคอมเมนต์แล้ว"));
  });

  it("offers undo on an actioned trip report", async () => {
    params = { id: "r1" };
    api.getReport.mockResolvedValue(
      report({ targetType: "trip", status: "actioned", openReportCount: 0, target: { exists: true, preview: "ทริป", tripHidden: true } })
    );
    render(<ReportDetailPage />);
    expect(await screen.findByRole("button", { name: /ยกเลิกการลบออก/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^ลบออก$/ })).not.toBeInTheDocument();
  });

  it("offers nothing on a removed comment (hard delete)", async () => {
    params = { id: "r1" };
    api.getReport.mockResolvedValue(
      report({ status: "actioned", openReportCount: 0, target: { exists: false, preview: null, tripHidden: null } })
    );
    render(<ReportDetailPage />);
    expect(await screen.findByText("ลบคอมเมนต์ไปแล้ว — กู้คืนไม่ได้")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

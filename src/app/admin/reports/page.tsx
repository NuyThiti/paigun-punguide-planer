"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ErrorBox, FilterChips, Pager, Pill } from "@/components/admin/AdminUi";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { getReports, type AdminReport, type ReportStatus, type ReportTargetType } from "@/lib/admin-api";
import {
  REPORT_REASON_LABEL,
  REPORT_STATUS_COLOR,
  REPORT_STATUS_LABEL,
  REPORT_TARGET_LABEL,
  formatDateTime,
  label,
} from "@/lib/admin-labels";

const PAGE_SIZE = 20;
const STATUSES: ReportStatus[] = ["open", "actioned", "dismissed"];
const TARGETS: ReportTargetType[] = ["trip", "media", "comment", "user"];
type TargetFilter = ReportTargetType | "all";

export default function ReportsQueuePage() {
  return (
    <Suspense fallback={<Spinner className="py-16" />}>
      <ReportsQueue />
    </Suspense>
  );
}

function ReportsQueue() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawStatus = searchParams.get("status") as ReportStatus | null;
  const status: ReportStatus = rawStatus && STATUSES.includes(rawStatus) ? rawStatus : "open";
  const rawTarget = searchParams.get("targetType") as ReportTargetType | null;
  const target: TargetFilter = rawTarget && TARGETS.includes(rawTarget) ? rawTarget : "all";
  const offset = Math.max(0, Number(searchParams.get("offset")) || 0);

  const [result, setResult] = useState<{ items: AdminReport[]; total: number } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setResult(
        await getReports({
          status,
          targetType: target === "all" ? undefined : target,
          limit: PAGE_SIZE,
          offset,
        })
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "โหลดคิวไม่สำเร็จ");
    }
  }, [status, target, offset]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-change
    void load();
  }, [load]);

  function setParams(next: { status?: ReportStatus; target?: TargetFilter; offset?: number }) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.status) params.set("status", next.status);
    if (next.target) {
      if (next.target === "all") params.delete("targetType");
      else params.set("targetType", next.target);
    }
    if (next.offset) params.set("offset", String(next.offset));
    else params.delete("offset");
    setResult(null);
    router.replace(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-extrabold">คิวรายงาน</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          รายงานจากผู้ใช้ในแอป แสดงทีละรายงาน (หลายคนรายงานเป้าหมายเดียวกันจะเห็นหลายแถว) — ใหม่สุดก่อน
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <FilterChips
          options={STATUSES.map((value) => ({ value, label: REPORT_STATUS_LABEL[value] }))}
          value={status}
          onChange={(value) => setParams({ status: value, offset: 0 })}
        />
        <FilterChips<TargetFilter>
          options={[
            { value: "all", label: "ทุกประเภท" },
            ...TARGETS.map((value) => ({ value, label: REPORT_TARGET_LABEL[value] })),
          ]}
          value={target}
          onChange={(value) => setParams({ target: value, offset: 0 })}
        />
      </div>

      {error && <ErrorBox message={error} onRetry={() => void load()} />}

      {!result && !error ? (
        <Spinner className="py-16" />
      ) : result && result.items.length === 0 ? (
        <EmptyState title="ไม่มีรายงานในคิวนี้" />
      ) : result ? (
        <>
          <ul className="divide-y divide-[var(--color-border)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white">
            {result.items.map((report) => (
              <li key={report.id}>
                <Link
                  href={`/admin/reports/${report.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-[var(--color-sel-bg)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{label(REPORT_REASON_LABEL, report.reason)}</span>
                      <Pill color="var(--color-deep-green)">{label(REPORT_TARGET_LABEL, report.targetType)}</Pill>
                      {report.status !== "open" && (
                        <Pill color={REPORT_STATUS_COLOR[report.status]}>{REPORT_STATUS_LABEL[report.status]}</Pill>
                      )}
                      {report.openReportCount > 1 && (
                        <Pill color="var(--color-danger)">รายงาน {report.openReportCount} ครั้ง</Pill>
                      )}
                    </div>
                    {report.note && (
                      <p className="mt-1 line-clamp-2 text-sm text-[var(--color-muted)]">“{report.note}”</p>
                    )}
                    <div className="mt-1 text-xs text-[var(--color-muted)]">
                      รายงานเมื่อ {formatDateTime(report.createdAt)}
                      {report.reviewedAt && ` · ตัดสินเมื่อ ${formatDateTime(report.reviewedAt)}`}
                    </div>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-[var(--color-muted)]" />
                </Link>
              </li>
            ))}
          </ul>
          <Pager offset={offset} limit={PAGE_SIZE} total={result.total} onChange={(next) => setParams({ offset: next })} />
        </>
      ) : null}
    </div>
  );
}

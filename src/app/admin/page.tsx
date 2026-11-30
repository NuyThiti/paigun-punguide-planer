"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ErrorBox, FilterChips, Panel } from "@/components/admin/AdminUi";
import { Spinner } from "@/components/ui/Spinner";
import {
  getModerationQueue,
  getModerationStats,
  getReports,
  summarizeModerationStats,
  type ModerationStatRow,
  type ReportTargetType,
} from "@/lib/admin-api";
import { MODERATION_STATUS_LABEL, REPORT_TARGET_LABEL } from "@/lib/admin-labels";

const RANGES = [
  { value: "24", label: "24 ชม." },
  { value: "168", label: "7 วัน" },
  { value: "720", label: "30 วัน" },
  { value: "2160", label: "90 วัน" },
];

const TARGETS: ReportTargetType[] = ["trip", "media", "comment", "user"];

interface DashboardData {
  stats: ModerationStatRow[];
  reviewRequired: number;
  openReports: number;
  openByTarget: Record<ReportTargetType, number>;
}

export default function AdminDashboardPage() {
  const [range, setRange] = useState("24");
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (sinceHours: number) => {
    setError("");
    try {
      const [stats, queue, reports, ...byTarget] = await Promise.all([
        getModerationStats(sinceHours),
        getModerationQueue({ status: ["REVIEW_REQUIRED"], limit: 1 }),
        getReports({ status: "open", limit: 1 }),
        ...TARGETS.map((targetType) => getReports({ status: "open", targetType, limit: 1 })),
      ]);
      setData({
        stats,
        reviewRequired: queue.total,
        openReports: reports.total,
        openByTarget: Object.fromEntries(
          TARGETS.map((target, index) => [target, byTarget[index].total])
        ) as Record<ReportTargetType, number>,
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "โหลดข้อมูลไม่สำเร็จ");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-change
    void load(Number(range));
  }, [load, range]);

  const summary = data ? summarizeModerationStats(data.stats) : null;

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-extrabold">Dashboard</h1>

      {error && <ErrorBox message={error} onRetry={() => void load(Number(range))} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <QueueCard
          title="เนื้อหารอคนตรวจ"
          value={data?.reviewRequired}
          href="/admin/moderation"
        />
        <QueueCard title="รายงานที่ยังไม่ปิด" value={data?.openReports} href="/admin/reports">
          {data && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-muted)]">
              {TARGETS.map((target) => (
                <Link key={target} href={`/admin/reports?targetType=${target}`} className="hover:underline">
                  {REPORT_TARGET_LABEL[target]} <b className="text-[var(--foreground)]">{data.openByTarget[target]}</b>
                </Link>
              ))}
            </div>
          )}
        </QueueCard>
      </div>

      <Panel
        title="ผลการตรวจเนื้อหา"
        action={<FilterChips options={RANGES} value={range} onChange={setRange} />}
      >
        {!summary ? (
          <Spinner className="py-8" />
        ) : (
          <div className="flex flex-col gap-4">
            <p className="text-sm">
              อัตราอนุมัติอัตโนมัติ{" "}
              <b className="text-lg text-[var(--color-brand-green)]">
                {summary.autoApprovalRate === null ? "—" : `${(summary.autoApprovalRate * 100).toFixed(1)}%`}
              </b>{" "}
              <span className="text-[var(--color-muted)]">จาก {summary.decisionTotal} รายการ</span>
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--color-muted)]">
                    <th className="py-2 font-semibold">ผู้ตัดสิน</th>
                    {(["APPROVED", "REVIEW_REQUIRED", "REJECTED"] as const).map((status) => (
                      <th key={status} className="py-2 text-right font-semibold">
                        {MODERATION_STATUS_LABEL[status]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["ระบบอัตโนมัติ", summary.decision],
                      ["Admin", summary.admin],
                    ] as const
                  ).map(([name, counts]) => (
                    <tr key={name} className="border-t border-[var(--color-border)]">
                      <td className="py-2 font-medium">{name}</td>
                      <td className="py-2 text-right tabular-nums">{counts.APPROVED}</td>
                      <td className="py-2 text-right tabular-nums">{counts.REVIEW_REQUIRED}</td>
                      <td className="py-2 text-right tabular-nums">{counts.REJECTED}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}

function QueueCard({
  title,
  value,
  href,
  children,
}: {
  title: string;
  value: number | undefined;
  href: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--color-muted)]">{title}</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums">{value ?? "…"}</p>
        </div>
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-primary)]"
        >
          เปิดคิว <ArrowRight size={14} />
        </Link>
      </div>
      {children}
    </div>
  );
}

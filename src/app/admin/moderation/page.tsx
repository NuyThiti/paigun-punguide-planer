"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ErrorBox, FilterChips, Pager, Pill } from "@/components/admin/AdminUi";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { getModerationQueue, type ModerationQueueItem, type ModerationStatus } from "@/lib/admin-api";
import {
  CONTENT_TYPE_LABEL,
  MODERATION_STATUS_COLOR,
  MODERATION_STATUS_LABEL,
  REASON_CODE_LABEL,
  formatDateTime,
  label,
} from "@/lib/admin-labels";

const PAGE_SIZE = 20;
const STATUSES: ModerationStatus[] = ["REVIEW_REQUIRED", "REJECTED", "APPROVED", "PENDING"];

function parseStatus(value: string | null): ModerationStatus {
  return STATUSES.includes(value as ModerationStatus) ? (value as ModerationStatus) : "REVIEW_REQUIRED";
}

export default function ModerationQueuePage() {
  return (
    <Suspense fallback={<Spinner className="py-16" />}>
      <ModerationQueue />
    </Suspense>
  );
}

function ModerationQueue() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const status = parseStatus(searchParams.get("status"));
  const offset = Math.max(0, Number(searchParams.get("offset")) || 0);

  const [result, setResult] = useState<{ items: ModerationQueueItem[]; total: number } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setResult(await getModerationQueue({ status: [status], limit: PAGE_SIZE, offset }));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "โหลดคิวไม่สำเร็จ");
    }
  }, [status, offset]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-change
    void load();
  }, [load]);

  function setParams(next: { status?: ModerationStatus; offset?: number }) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.status) params.set("status", next.status);
    if (next.offset) params.set("offset", String(next.offset));
    else params.delete("offset");
    setResult(null);
    router.replace(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-extrabold">คิวตรวจเนื้อหา</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          ทริป โพสต์ และคลิปที่ระบบอัตโนมัติตัดสินไม่ได้ หรือเจ้าของยื่นอุทธรณ์ — เรียงจากที่ส่งตรวจนานที่สุดก่อน
        </p>
      </div>

      <FilterChips
        options={STATUSES.map((value) => ({ value, label: MODERATION_STATUS_LABEL[value] }))}
        value={status}
        onChange={(value) => setParams({ status: value, offset: 0 })}
      />

      {error && <ErrorBox message={error} onRetry={() => void load()} />}

      {!result && !error ? (
        <Spinner className="py-16" />
      ) : result && result.items.length === 0 ? (
        <EmptyState title="ไม่มีเนื้อหาในคิวนี้" />
      ) : result ? (
        <>
          <ul className="divide-y divide-[var(--color-border)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white">
            {result.items.map((item) => (
              <li key={item.contentId}>
                <Link
                  href={`/admin/moderation/${item.contentId}`}
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-[var(--color-sel-bg)]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-semibold">{item.title || "(ไม่มีชื่อ)"}</span>
                      <Pill color={MODERATION_STATUS_COLOR[item.status]}>{MODERATION_STATUS_LABEL[item.status]}</Pill>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--color-muted)]">
                      <span>{label(CONTENT_TYPE_LABEL, item.type)}</span>
                      <span>โดย {item.ownerName ?? item.ownerId}</span>
                      <span className="text-[var(--foreground)]">{label(REASON_CODE_LABEL, item.reasonCode)}</span>
                      <span>ส่งตรวจ {formatDateTime(item.submittedAt)}</span>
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

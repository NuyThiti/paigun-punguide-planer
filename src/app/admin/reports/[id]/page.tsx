"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, EyeOff, ShieldCheck, Trash2, Undo2 } from "lucide-react";
import { ErrorBox, Field, Panel, Pill } from "@/components/admin/AdminUi";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/providers/ToastProvider";
import {
  AdminApiError,
  getReport,
  resolveReport,
  type AdminReportDetail,
  type ReportAction,
} from "@/lib/admin-api";
import {
  REMOVE_EFFECT,
  REPORT_REASON_LABEL,
  REPORT_STATUS_COLOR,
  REPORT_STATUS_LABEL,
  REPORT_TARGET_LABEL,
  formatDateTime,
  label,
} from "@/lib/admin-labels";

export default function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [report, setReport] = useState<AdminReportDetail | null>(null);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState<ReportAction | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setReport(await getReport(id));
    } catch (loadError) {
      setError({
        status: loadError instanceof AdminApiError ? loadError.status : undefined,
        message: loadError instanceof Error ? loadError.message : "โหลดรายงานไม่สำเร็จ",
      });
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-change
    void load();
  }, [load]);

  async function resolve(action: ReportAction) {
    if (!report) return;
    const question =
      action === "remove"
        ? `ยืนยันการลบออก?\n\n${REMOVE_EFFECT[report.targetType]}\nรายงานที่ยังเปิดอยู่ทั้งหมดบนเป้าหมายนี้จะถูกปิดด้วย`
        : report.status === "actioned"
          ? "ยกเลิกการลบออก? รายงานทั้งหมดบนเป้าหมายนี้จะเป็น \"ไม่พบปัญหา\" และทริปที่ถูกซ่อนจะกลับมา (ถ้าไม่มีอย่างอื่นซ่อนอยู่)"
          : "ปิดรายงานทั้งหมดบนเป้าหมายนี้ว่า \"ไม่พบปัญหา\"?";
    if (!window.confirm(question)) return;

    setSubmitting(action);
    try {
      const result = await resolveReport(id, { action, note });
      const parts = [`ปิดรายงาน ${result.affectedReports} รายการ`];
      if (result.commentDeleted) parts.push("ลบคอมเมนต์แล้ว");
      if (result.tripHidden === true) parts.push("ทริปถูกซ่อน");
      if (result.tripHidden === false) parts.push("ทริปแสดงตามปกติ");
      showToast(parts.join(" · "));
      setNote("");
      await load();
    } catch (resolveError) {
      showToast(resolveError instanceof Error ? resolveError.message : "บันทึกไม่สำเร็จ", "error");
    } finally {
      setSubmitting(null);
    }
  }

  const backLink = (
    <Link
      href="/admin/reports"
      className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-muted)] hover:text-[var(--foreground)]"
    >
      <ArrowLeft size={15} /> คิวรายงาน
    </Link>
  );

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <ErrorBox
          message={error.status === 404 ? "ไม่พบรายงานนี้" : error.message}
          onRetry={error.status === 404 ? undefined : () => void load()}
        />
      </div>
    );
  }

  if (!report) return <Spinner className="py-16" />;

  const { target } = report;
  // `remove` acts on the open reports of this target; `dismiss` also reverts
  // an earlier `remove` (actioned → dismissed), which is how a wrong removal
  // gets undone. A comment removal is a hard delete and cannot be undone.
  const canRemove = report.openReportCount > 0 && target.exists;
  const canDismiss =
    report.openReportCount > 0 || (report.status === "actioned" && report.targetType !== "comment");
  const isUndo = report.openReportCount === 0 && report.status === "actioned";

  return (
    <div className="flex flex-col gap-4">
      {backLink}

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-extrabold">
          รายงาน{label(REPORT_TARGET_LABEL, report.targetType)}: {label(REPORT_REASON_LABEL, report.reason)}
        </h1>
        <Pill color={REPORT_STATUS_COLOR[report.status]}>{REPORT_STATUS_LABEL[report.status]}</Pill>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <Panel title="เนื้อหาที่ถูกรายงาน">
            {target.exists ? (
              <blockquote className="whitespace-pre-wrap break-words rounded-xl bg-[var(--color-surface)] p-3 text-sm">
                {target.preview || "—"}
              </blockquote>
            ) : (
              <p className="text-sm text-[var(--color-muted)]">เนื้อหานี้ถูกลบไปแล้ว</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {report.openReportCount > 0 && (
                <Pill color="var(--color-danger)">รายงานที่ยังเปิด {report.openReportCount}</Pill>
              )}
              {target.tripHidden === true && (
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-danger)]">
                  <EyeOff size={13} /> ทริปถูกซ่อนจากสาธารณะอยู่
                </span>
              )}
              {target.tripHidden === false && (
                <span className="text-[var(--color-muted)]">ทริปยังแสดงตามปกติ</span>
              )}
            </div>
            {report.tripId && (
              <div className="mt-3 flex flex-wrap gap-3 text-sm">
                <Link
                  href={`/admin/moderation/${report.tripId}`}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--color-primary)]"
                >
                  <ShieldCheck size={14} /> ดูประวัติตรวจของทริป
                </Link>
                <Link
                  href={`/view-trip/${report.tripId}`}
                  target="_blank"
                  className="font-semibold text-[var(--color-primary)]"
                >
                  เปิดทริปในแอป
                </Link>
              </div>
            )}
          </Panel>

          <Panel title="รายละเอียดรายงาน">
            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <Field label="เหตุผล">{label(REPORT_REASON_LABEL, report.reason)}</Field>
              <Field label="รายงานเมื่อ">{formatDateTime(report.createdAt)}</Field>
              <Field label="ข้อความจากผู้รายงาน">{report.note || "—"}</Field>
              <Field label="ผู้รายงาน">
                <code className="select-all text-xs">{report.reporterId}</code>
              </Field>
              <Field label="เจ้าของเนื้อหา">
                {report.targetOwnerId ? <code className="select-all text-xs">{report.targetOwnerId}</code> : "—"}
              </Field>
              <Field label="Target ID">
                <code className="select-all text-xs">{report.targetId}</code>
              </Field>
              {report.reviewedAt && (
                <>
                  <Field label="ตัดสินเมื่อ">{formatDateTime(report.reviewedAt)}</Field>
                  <Field label="ตัดสินโดย">
                    <code className="text-xs">{report.reviewedBy ?? "—"}</code>
                  </Field>
                  <Field label="โน้ตการตัดสิน">{report.reviewNote || "—"}</Field>
                </>
              )}
            </dl>
          </Panel>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <Panel title="ตัดสิน">
            {!canRemove && !canDismiss ? (
              <p className="text-sm text-[var(--color-muted)]">
                {report.status === "actioned" && report.targetType === "comment"
                  ? "ลบคอมเมนต์ไปแล้ว — กู้คืนไม่ได้"
                  : "รายงานนี้ปิดแล้ว ไม่มีรายงานที่ต้องจัดการบนเป้าหมายนี้"}
              </p>
            ) : (
              <>
                <label className="block text-xs text-[var(--color-muted)]" htmlFor="resolve-note">
                  โน้ตภายใน
                </label>
                <textarea
                  id="resolve-note"
                  value={note}
                  maxLength={1000}
                  rows={3}
                  onChange={(event) => setNote(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
                />
                <div className="mt-3 flex flex-col gap-2">
                  {canDismiss && (
                    <Button variant="secondary" onClick={() => void resolve("dismiss")} disabled={submitting !== null}>
                      {isUndo ? <Undo2 size={16} /> : <ShieldCheck size={16} />}
                      {submitting === "dismiss" ? "กำลังบันทึก…" : isUndo ? "ยกเลิกการลบออก (กู้คืน)" : "ไม่พบปัญหา"}
                    </Button>
                  )}
                  {canRemove && (
                    <Button
                      onClick={() => void resolve("remove")}
                      disabled={submitting !== null}
                      className="!bg-[var(--color-danger)]"
                    >
                      <Trash2 size={16} />
                      {submitting === "remove" ? "กำลังบันทึก…" : "ลบออก"}
                    </Button>
                  )}
                </div>
                {canRemove && (
                  <p className="mt-3 text-xs text-[var(--color-muted)]">
                    ลบออก: {REMOVE_EFFECT[report.targetType]} · มีผลกับรายงานทุกตัวบนเป้าหมายนี้
                  </p>
                )}
              </>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, X } from "lucide-react";
import { ErrorBox, Field, Panel, Pill } from "@/components/admin/AdminUi";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useToast } from "@/providers/ToastProvider";
import {
  AdminApiError,
  decideModeration,
  getModerationDetail,
  type ModerationDetail,
  type ModerationLog,
} from "@/lib/admin-api";
import {
  CONTENT_TYPE_LABEL,
  LOG_SOURCE_LABEL,
  MODERATION_STATUS_COLOR,
  MODERATION_STATUS_LABEL,
  REASON_CODE_LABEL,
  VISIBILITY_LABEL,
  formatDateTime,
  label,
} from "@/lib/admin-labels";

export default function ModerationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [detail, setDetail] = useState<ModerationDetail | null>(null);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState<"approve" | "reject" | null>(null);
  const [conflict, setConflict] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setDetail(await getModerationDetail(id));
    } catch (loadError) {
      setError({
        status: loadError instanceof AdminApiError ? loadError.status : undefined,
        message: loadError instanceof Error ? loadError.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-change
    void load();
  }, [load]);

  async function decide(approve: boolean) {
    if (!detail) return;
    if (!approve && !window.confirm("ปฏิเสธเนื้อหานี้? ถ้าเผยแพร่อยู่จะถูกถอดลง")) return;
    setSubmitting(approve ? "approve" : "reject");
    setConflict(false);
    try {
      await decideModeration(id, {
        approve,
        note,
        expectedRevision: detail.content.revision,
      });
      showToast(approve ? "อนุมัติและเผยแพร่แล้ว" : "ปฏิเสธเนื้อหาแล้ว");
      setNote("");
      await load();
    } catch (decideError) {
      if (decideError instanceof AdminApiError && decideError.status === 409) {
        setConflict(true);
        await load();
      } else {
        showToast(decideError instanceof Error ? decideError.message : "บันทึกไม่สำเร็จ", "error");
      }
    } finally {
      setSubmitting(null);
    }
  }

  const backLink = (
    <Link
      href="/admin/moderation"
      className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-muted)] hover:text-[var(--foreground)]"
    >
      <ArrowLeft size={15} /> คิวตรวจเนื้อหา
    </Link>
  );

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <ErrorBox
          message={error.status === 404 ? "ไม่พบเนื้อหานี้ (อาจถูกลบไปแล้ว)" : error.message}
          onRetry={error.status === 404 ? undefined : () => void load()}
        />
      </div>
    );
  }

  if (!detail) return <Spinner className="py-16" />;

  const { content, logs } = detail;

  return (
    <div className="flex flex-col gap-4">
      {backLink}

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 break-words text-xl font-extrabold">{content.title || "(ไม่มีชื่อ)"}</h1>
        <Pill color={MODERATION_STATUS_COLOR[content.status]}>{MODERATION_STATUS_LABEL[content.status]}</Pill>
      </div>

      {conflict && (
        <ErrorBox message="เจ้าของแก้ไขเนื้อหาหลังจากที่คุณเปิดดู — โหลดเวอร์ชันล่าสุดให้แล้ว กรุณาตรวจอีกครั้งก่อนตัดสิน" />
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <Panel
            title="ข้อมูลเนื้อหา"
            action={
              <Link
                href={`/view-trip/${content.contentId}`}
                target="_blank"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)]"
              >
                เปิดในแอป <ExternalLink size={12} />
              </Link>
            }
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              <Field label="ประเภท">{label(CONTENT_TYPE_LABEL, content.type)}</Field>
              <Field label="เจ้าของ">{content.ownerName ?? "—"}</Field>
              <Field label="Revision">{content.revision}</Field>
              <Field label="เหตุผล">{label(REASON_CODE_LABEL, content.reasonCode)}</Field>
              <Field label="หมวด / คะแนน">
                {content.category ?? "—"}
                {typeof content.score === "number" && ` · ${content.score.toFixed(2)}`}
              </Field>
              <Field label="การมองเห็น">
                {label(VISIBILITY_LABEL, content.visibility)}
                {content.requestedVisibility && content.requestedVisibility !== content.visibility && (
                  <span className="text-[var(--color-muted)]">
                    {" "}→ ขอ {label(VISIBILITY_LABEL, content.requestedVisibility)}
                  </span>
                )}
              </Field>
              <Field label="ส่งตรวจ">{formatDateTime(content.submittedAt)}</Field>
              <Field label="ตัดสินล่าสุด">{formatDateTime(content.moderatedAt)}</Field>
              <Field label="Content ID">
                <code className="select-all text-xs">{content.contentId}</code>
              </Field>
            </dl>
            <p className="mt-3 text-xs text-[var(--color-muted)]">
              ยังไม่มี API ดูเนื้อหาเต็มสำหรับ admin — ลิงก์ &quot;เปิดในแอป&quot; ใช้สิทธิ์การมองเห็นปกติ
              เนื้อหาที่ยังไม่เผยแพร่จะเปิดไม่ได้
            </p>
          </Panel>

          <Panel title={`ประวัติการตรวจ (${logs.length})`}>
            {logs.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">ยังไม่มีบันทึก</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {[...logs]
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .map((log) => (
                    <LogEntry key={log.id} log={log} />
                  ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <Panel title="ตัดสิน">
            <label className="block text-xs text-[var(--color-muted)]" htmlFor="decision-note">
              โน้ตภายใน (ไม่แสดงให้เจ้าของเห็น)
            </label>
            <textarea
              id="decision-note"
              value={note}
              maxLength={1000}
              rows={3}
              onChange={(event) => setNote(event.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]"
              placeholder="เช่น ตรวจแล้ว เป็นรีวิวร้านในเชียงใหม่"
            />
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button onClick={() => void decide(true)} disabled={submitting !== null}>
                <Check size={16} /> {submitting === "approve" ? "กำลังบันทึก…" : "อนุมัติ"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => void decide(false)}
                disabled={submitting !== null}
                className="!text-[var(--color-danger)]"
              >
                <X size={16} /> {submitting === "reject" ? "กำลังบันทึก…" : "ปฏิเสธ"}
              </Button>
            </div>
            <p className="mt-3 text-xs text-[var(--color-muted)]">
              อนุมัติ = เผยแพร่ด้วยการมองเห็นที่เจ้าของขอ · ปฏิเสธ = ถอดลงถ้าเผยแพร่อยู่ เจ้าของอุทธรณ์ได้ 1
              ครั้งต่อ revision · ตัดสินที่ revision {content.revision}
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function LogEntry({ log }: { log: ModerationLog }) {
  const hasMetadata = log.metadata && Object.keys(log.metadata).length > 0;
  return (
    <li className="rounded-xl border border-[var(--color-border)] p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{label(LOG_SOURCE_LABEL, log.source)}</span>
        <Pill color={MODERATION_STATUS_COLOR[log.status] ?? "var(--color-neutral-gray)"}>
          {label(MODERATION_STATUS_LABEL, log.status)}
        </Pill>
        <span className="text-xs text-[var(--color-muted)]">
          rev {log.revision} · {formatDateTime(log.createdAt)}
        </span>
      </div>
      <div className="mt-1 text-sm">{label(REASON_CODE_LABEL, log.reasonCode)}</div>
      {log.reason && <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--color-muted)]">{log.reason}</p>}
      <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-[var(--color-muted)]">
        {log.category && <span>หมวด {log.category}</span>}
        {typeof log.confidence === "number" && <span>ความมั่นใจ {log.confidence.toFixed(2)}</span>}
        {log.modelVersion && <span>โมเดล {log.modelVersion}</span>}
        {log.actorId && (
          <span>
            โดย <code>{log.actorId}</code>
          </span>
        )}
      </div>
      {hasMetadata && (
        <details className="mt-1 text-xs">
          <summary className="cursor-pointer text-[var(--color-muted)]">metadata</summary>
          <pre className="mt-1 overflow-x-auto rounded-lg bg-[var(--color-surface)] p-2">
            {JSON.stringify(log.metadata, null, 2)}
          </pre>
        </details>
      )}
    </li>
  );
}

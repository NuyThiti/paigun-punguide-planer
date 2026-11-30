import type {
  ModerationContentType,
  ModerationLogSource,
  ModerationStatus,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  TripVisibility,
} from "@/lib/admin-api";

// Thai labels for every enum the admin API returns. Unknown values (a code the
// backend adds later) fall back to the raw value via `label()`.

export const MODERATION_STATUS_LABEL: Record<ModerationStatus, string> = {
  PENDING: "กำลังตรวจ",
  APPROVED: "ผ่าน",
  REVIEW_REQUIRED: "รอตรวจ",
  REJECTED: "ไม่ผ่าน",
};

export const MODERATION_STATUS_COLOR: Record<ModerationStatus, string> = {
  PENDING: "var(--color-neutral-gray)",
  APPROVED: "var(--color-primary)",
  REVIEW_REQUIRED: "var(--color-accent-orange)",
  REJECTED: "var(--color-danger)",
};

export const CONTENT_TYPE_LABEL: Record<ModerationContentType, string> = {
  plan_trip: "แผนทริป",
  content: "โพสต์ PunGuide",
  puntok: "คลิป Puntok",
};

export const VISIBILITY_LABEL: Record<TripVisibility, string> = {
  private: "ส่วนตัว",
  public: "สาธารณะ",
  followers: "ผู้ติดตาม",
};

export const REASON_CODE_LABEL: Record<string, string> = {
  UNDER_REVIEW: "กำลังตรวจ",
  APPROVED: "ผ่าน",
  LEGACY_CONTENT: "เนื้อหาเก่าก่อนมีระบบตรวจ",
  EMPTY_CONTENT: "ไม่มีรูป สถานที่ หรือข้อความ",
  SPAM_REPEATED_TEXT: "ข้อความซ้ำๆ",
  SPAM_PATTERN: "รูปแบบสแปม",
  DUPLICATE_CONTENT: "ซ้ำกับที่เคยโพสต์",
  SUSPICIOUS_LINKS: "มีลิงก์น่าสงสัย",
  POSTING_TOO_FREQUENTLY: "โพสต์ถี่เกินไป",
  UNSAFE_CONTENT: "ผิดแนวทางชุมชน",
  SAFETY_REVIEW_REQUIRED: "ต้องตรวจความปลอดภัย",
  NOT_TRAVEL_RELATED: "ไม่เกี่ยวกับการท่องเที่ยว",
  TRAVEL_RELEVANCE_UNCERTAIN: "ไม่แน่ใจว่าเกี่ยวกับท่องเที่ยว",
  PROMOTIONAL_CONTENT: "เนื้อหาโฆษณา",
  IMAGE_ANALYSIS_INCONCLUSIVE: "วิเคราะห์รูปไม่ได้ข้อสรุป",
  MODERATION_UNAVAILABLE: "ระบบตรวจล่ม ส่งให้คนตรวจแทน",
  APPEAL_SUBMITTED: "เจ้าของยื่นอุทธรณ์",
  MODERATOR_APPROVED: "admin อนุมัติ",
  MODERATOR_REJECTED: "admin ปฏิเสธ",
};

export const LOG_SOURCE_LABEL: Record<ModerationLogSource, string> = {
  system: "ระบบ",
  rules: "กฎอัตโนมัติ",
  ai_safety: "AI ตรวจความปลอดภัย",
  ai_relevance: "AI ตรวจความเกี่ยวข้อง",
  decision: "ผลสรุประบบอัตโนมัติ",
  appeal: "อุทธรณ์จากเจ้าของ",
  admin: "Admin",
};

export const REPORT_TARGET_LABEL: Record<ReportTargetType, string> = {
  trip: "ทริป",
  media: "รูป/วิดีโอ",
  comment: "คอมเมนต์",
  user: "ผู้ใช้",
};

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  open: "รอตรวจ",
  actioned: "จัดการแล้ว",
  dismissed: "ไม่พบปัญหา",
};

export const REPORT_STATUS_COLOR: Record<ReportStatus, string> = {
  open: "var(--color-accent-orange)",
  actioned: "var(--color-danger)",
  dismissed: "var(--color-neutral-gray)",
};

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  spam: "สแปม",
  nudity_sexual: "โป๊ / เนื้อหาทางเพศ",
  harassment: "คุกคาม / กลั่นแกล้ง",
  hate_speech: "ถ้อยคำแสดงความเกลียดชัง",
  violence: "ความรุนแรง",
  self_harm: "ทำร้ายตัวเอง",
  illegal: "ผิดกฎหมาย",
  scam_fraud: "หลอกลวง / ฉ้อโกง",
  impersonation: "แอบอ้างตัวตน",
  intellectual_property: "ละเมิดลิขสิทธิ์",
  misleading: "ข้อมูลเท็จ / ทำให้เข้าใจผิด",
  other: "อื่นๆ",
};

/** What `remove` does to each target type — shown before the admin confirms. */
export const REMOVE_EFFECT: Record<ReportTargetType, string> = {
  trip: "ทริปจะถูกซ่อนจากทุกคนยกเว้นเจ้าของ",
  media: "ทริปทั้งทริปที่มีรูป/วิดีโอนี้จะถูกซ่อน",
  comment: "คอมเมนต์จะถูกลบถาวร กู้คืนไม่ได้",
  user: "ปิดรายงานเท่านั้น (ระงับบัญชีต้องทำนอกระบบ)",
};

export function label(map: Record<string, string>, value: string | null | undefined): string {
  if (!value) return "—";
  return map[value] ?? value;
}

const dateFormatter = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

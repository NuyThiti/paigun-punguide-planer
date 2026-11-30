"use client";

import { useRef, useState } from "react";
import { Bus, ChevronDown, ChevronUp, Clock, MapPin, Phone, PhoneCall } from "lucide-react";
import type { SharedTripContent, SharedTripContentPlace, SharedTripOpeningHours } from "@/lib/share-api";
import { formatTHB } from "@/lib/trip-utils";

// The reader's view of a `content` post behind a share link — the web twin of
// the mobile app's TripContentSections (Figma 2183-21784 "case มีหัวข้อ"):
// a purple, collapsible heading per group of spots, then per spot its photos,
// the place name, a purple underlined address that opens Google Maps, the
// writer's story, and a "ดูรายละเอียด" drawer with hours, the way there,
// contact, Google's phone/website and the Trip Hack.
//
// Read-only like the rest of this page: no cover/move/add affordances.

type ContentGroup = { title: string; sections: SharedTripContent[] };

// Consecutive sections sharing a title are one heading's worth: the assistant
// writes one section per photo, so a spot with four pictures comes back as
// four sections under the same heading.
function groupSections(sections: SharedTripContent[]): ContentGroup[] {
  const groups: ContentGroup[] = [];
  for (const section of sections) {
    const title = section.title?.trim() ?? "";
    const last = groups[groups.length - 1];
    if (title && last && last.title === title) last.sections.push(section);
    else groups.push({ title, sections: [section] });
  }
  return groups;
}

export function SharedTripContents({ contents }: { contents: SharedTripContent[] }) {
  const groups = groupSections(contents);

  if (groups.length === 0) {
    return (
      <p className="rounded-2xl bg-[var(--color-surface)] p-10 text-center text-sm text-[var(--color-muted)]">
        โพสต์นี้ยังไม่มีเนื้อหา
      </p>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col">
      {groups.map((group, i) => (
        // Keyed by position too: untitled groups all share the empty title.
        <SpotGroup key={`${i}:${group.title}`} group={group} />
      ))}
    </div>
  );
}

function SpotGroup({ group }: { group: ContentGroup }) {
  const [open, setOpen] = useState(true);
  const titled = group.title.length > 0;

  return (
    <section className="flex flex-col">
      {titled && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-5 flex w-full flex-col gap-2.5 text-left"
        >
          <span className="flex w-full items-center gap-2">
            <span className="min-w-0 flex-1 text-lg font-extrabold leading-snug text-[var(--color-accent-violet)]">
              {group.title}
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f4eeff] text-[var(--color-accent-violet)]">
              {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </span>
          </span>
          <span className="h-px w-full bg-[#f0ede9]" />
        </button>
      )}
      {(!titled || open) &&
        group.sections.map((section, i) => (
          <div key={i} className="mt-4">
            <SpotCard section={section} />
          </div>
        ))}
    </section>
  );
}

// Google's own link for the place wins; otherwise a search pinned to the
// coordinates, and failing those, the name.
function mapsHref(place: SharedTripContentPlace): string {
  if (place.googleMapsUri) return place.googleMapsUri;
  const query = place.lat != null && place.lng != null ? `${place.lat},${place.lng}` : place.name;
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query }).toString()}`;
}

function SpotCard({ section }: { section: SharedTripContent }) {
  const [open, setOpen] = useState(false);
  // The backend only sends `place` for a pin the writer confirmed, with
  // Google's address/phone/website/hours already filled in.
  const place = section.place;

  const photos = spotPhotos(section);
  const time = timeLine(section, place?.openingHours);
  const transport = transportText(section.transportModes ?? [], section.transportCost);
  const contact = section.contactInfo?.trim() ?? "";
  const phone = place?.phone?.trim() || null;
  const dial = place?.internationalPhone ?? phone;
  const website = place?.website?.trim() || null;
  const hack = section.tripHack?.trim() ?? "";
  const story = section.content?.trim() ?? "";
  const hasDetails = Boolean(time || transport || contact || phone || website || hack);

  return (
    <article className="flex flex-col">
      {photos.length > 0 && <SpotCarousel photos={photos} />}

      <div className="flex flex-col pb-4 pt-3.5">
        {/* The place, not the title — the purple heading above already is
            the category ("ข้าวต้ม โจ๊ก ปาท่องโก๋"). */}
        {place && <h3 className="text-lg font-extrabold leading-tight text-[#1e1e1e]">{place.name}</h3>}

        {place && (
          <a
            href={mapsHref(place)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`เปิด ${place.name} ในแผนที่`}
            className="mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold leading-relaxed text-[var(--color-accent-violet)] underline decoration-[var(--color-accent-violet)]"
          >
            <MapPin size={15} className="mt-0.5 shrink-0" />
            <span className="min-w-0 break-words">{place.address?.trim() || "เปิดในแผนที่"}</span>
          </a>
        )}

        {story && (
          <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#3f4642]">{story}</p>
        )}

        {open && (
          <div className="mt-3 flex flex-col gap-2">
            {time && <InfoRow icon={<Clock size={14} />} text={time} />}
            {transport && <InfoRow icon={<Bus size={14} />} text={transport} />}
            {contact && <InfoRow icon={<Phone size={14} />} text={contact} />}
            {(phone || website) && (
              <div className="flex items-start gap-2 text-[13px] leading-relaxed">
                <PhoneCall size={14} className="mt-[3px] shrink-0 text-[var(--color-accent-violet)]" />
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  {phone && (
                    <a
                      href={`tel:${(dial ?? phone).replace(/[\s-]/g, "")}`}
                      className="text-[var(--color-accent-violet)] underline"
                    >
                      {phone.trim()}
                    </a>
                  )}
                  {phone && website && <span className="text-[var(--color-muted)]">·</span>}
                  {website && (
                    <a
                      href={website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--color-accent-violet)] underline"
                    >
                      เว็บร้าน
                    </a>
                  )}
                </span>
              </div>
            )}
            {hack && (
              <div className="mt-1.5 flex items-start gap-2.5 rounded-[10px] bg-[#f7f5f2] p-2.5">
                <span className="shrink-0 rounded-md border border-[#e3d4ae] bg-[#fdf6e3] px-2 py-0.5 text-[11.5px] font-extrabold text-[#3f4642]">
                  Trip Hack
                </span>
                <span className="text-[12.5px] leading-relaxed text-[#3f4642]">{hack}</span>
              </div>
            )}
          </div>
        )}

        {/* Only offered when there is something behind it. */}
        {hasDetails && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="mt-3 inline-flex items-center gap-1 self-start text-[13.5px] font-bold text-[#1e1e1e]"
          >
            {open ? "ย่อรายละเอียด" : "ดูรายละเอียด"}
            {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        )}
      </div>
    </article>
  );
}

function InfoRow({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-start gap-2 text-[13px] leading-relaxed text-[#3f4642]">
      <span className="mt-[3px] shrink-0 text-[var(--color-accent-violet)]">{icon}</span>
      <span className="min-w-0 break-words">{text}</span>
    </div>
  );
}

type SpotPhoto = { url: string | null; alt: string };

// Uploaded media wins over the legacy URL-only list; a deleted upload keeps
// its slot with a placeholder so the counter still matches what the writer
// posted.
function spotPhotos(section: SharedTripContent): SpotPhoto[] {
  if (section.images && section.images.length > 0) {
    return section.images.map((image) => ({
      url: image.unavailable ? null : (image.large ?? image.original ?? null),
      alt: image.altText ?? "",
    }));
  }
  return (section.imageUrls ?? []).map((url) => ({ url, alt: "" }));
}

function SpotCarousel({ photos }: { photos: SpotPhoto[] }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const total = photos.length;

  const onScroll = () => {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const goTo = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* Full-bleed on phones, the way the app runs photos past the gutter;
          rounded and inside the column from sm up. */}
      <div className="relative -mx-4 overflow-hidden sm:mx-0 sm:rounded-2xl">
        <div
          ref={track}
          onScroll={onScroll}
          className="flex aspect-[1.4] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((photo, i) => (
            <div key={i} className="h-full w-full flex-none snap-start">
              {photo.url ? (
                <a href={photo.url} target="_blank" rel="noopener noreferrer" aria-label="ดูรูปเต็ม">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt={photo.alt} className="h-full w-full object-cover" loading="lazy" />
                </a>
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#f0ede9] text-[13px] text-[var(--color-muted)]">
                  รูปนี้ไม่พร้อมใช้งาน
                </div>
              )}
            </div>
          ))}
        </div>
        {total > 1 && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white">
            {index + 1}/{total}
          </span>
        )}
      </div>
      {total > 1 && (
        <div className="flex items-center justify-center gap-[5px]">
          {photos.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`รูปที่ ${i + 1}`}
              onClick={() => goTo(i)}
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: i === index ? "var(--color-accent-violet)" : "#e3d4ae" }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Text helpers, ported from the app's spot_detail_text.dart ───────────────

function hoursRangeText(opensAt?: string, closesAt?: string): string | null {
  if (!opensAt && !closesAt) return null;
  const from = opensAt ? opensAt.replace(":", ".") : "—";
  const to = closesAt ? closesAt.replace(":", ".") : "—";
  return `${from} - ${to} น.`;
}

function transportText(modes: string[], cost?: number): string {
  const joined = modes.join(" · ");
  if (cost == null) return joined;
  return joined ? `${joined} ${formatTHB(cost)}` : formatTHB(cost);
}

type OpenClose = [string, string];

function openCloseFromLine(line: string): OpenClose | null {
  const clock = [...line.matchAll(/(\d{1,2}):(\d{2})/g)];
  if (clock.length < 2) return null;
  const at = (m: RegExpMatchArray) => `${m[1].padStart(2, "0")}:${m[2]}`;
  return [at(clock[0]), at(clock[1])];
}

const THAI_DAYS_SHORT = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

// Google's Monday-first week folded into runs — "จ - พฤ : 03.30 - 08.00 น. ·
// อา : 03.30 - 08.00 น.". With `only`, days on other hours are dropped.
function weeklyHoursText(week: string[], only?: OpenClose): string | null {
  if (week.length !== 7) return null;
  const pairs = week.map((line) => {
    const pair = openCloseFromLine(line);
    if (!pair) return null;
    if (only && (pair[0] !== only[0] || pair[1] !== only[1])) return null;
    return pair;
  });
  const same = (a: OpenClose | null, b: OpenClose | null) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

  const runs: string[] = [];
  let i = 0;
  while (i < 7) {
    const pair = pairs[i];
    if (!pair) {
      i++;
      continue;
    }
    let end = i;
    while (end + 1 < 7 && same(pairs[end + 1], pair)) end++;
    const days = i === end ? THAI_DAYS_SHORT[i] : `${THAI_DAYS_SHORT[i]} - ${THAI_DAYS_SHORT[end]}`;
    runs.push(`${days} : ${hoursRangeText(pair[0], pair[1])}`);
    i = end + 1;
  }
  return runs.length ? runs.join(" · ") : null;
}

// "ไปตอน 06.00 น. | จ - อา : 06.00 - 14.30 น." — the writer's own hours stand;
// Google only fills them in when the writer gave none, and only lends its days
// to the writer's hours when it agrees on them.
function timeLine(section: SharedTripContent, openingHours?: SharedTripOpeningHours): string {
  const own = hoursRangeText(section.opensAt, section.closesAt);
  const week = openingHours?.weekdayDescriptions ?? [];
  const openNow = openingHours?.openNow ?? null;

  let hours: string | null;
  if (own) {
    const days =
      section.opensAt && section.closesAt ? weeklyHoursText(week, [section.opensAt, section.closesAt]) : null;
    hours = days ?? `เปิด/ปิด ${own}`;
  } else {
    hours = weeklyHoursText(week) ?? (openNow === true ? "เปิดอยู่ตอนนี้" : openNow === false ? "ปิดอยู่ตอนนี้" : null);
  }

  return [section.visitedAt ? `ไปตอน ${section.visitedAt.replace(":", ".")} น.` : null, hours]
    .filter(Boolean)
    .join(" | ");
}

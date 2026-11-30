import { describe, expect, it } from "vitest";

import { sharedContentsFromBackend } from "@/lib/trip-contents";
import type { BackendTripContent } from "@/lib/trips-api";

const media = {
  mediaId: "m1",
  source: "user_upload" as const,
  mediaType: "image" as const,
  urls: { original: "https://cdn/o.jpg", large: "https://cdn/l.jpg", thumbnail: "https://cdn/t.jpg" },
  altText: "หน้าร้าน",
  createdAt: "2026-11-30T00:00:00.000Z",
  updatedAt: "2026-11-30T00:00:00.000Z",
};

describe("sharedContentsFromBackend", () => {
  it("returns [] for missing contents", () => {
    expect(sharedContentsFromBackend(undefined)).toEqual([]);
  });

  it("maps a confirmed location to a place and media rows to image URLs", () => {
    const section: BackendTripContent = {
      title: "คาเฟ่",
      content: "บรรยากาศดี",
      visitedAt: "18:00",
      tripHack: "ไปก่อนหกโมง",
      location: { status: "confirmed", name: "Knock Knock Cafe", placeId: "ChIJ123", latitude: 13.7, longitude: 100.5 },
      images: [media, { mediaId: "m2", unavailable: true }],
    };

    const [out] = sharedContentsFromBackend([section]);

    expect(out.title).toBe("คาเฟ่");
    expect(out.content).toBe("บรรยากาศดี");
    expect(out.visitedAt).toBe("18:00");
    expect(out.tripHack).toBe("ไปก่อนหกโมง");
    expect(out.place).toMatchObject({ name: "Knock Knock Cafe", lat: 13.7, lng: 100.5 });
    expect(out.place?.googleMapsUri).toContain("query_place_id=ChIJ123");
    expect(out.images).toEqual([
      {
        mediaType: "image",
        original: "https://cdn/o.jpg",
        large: "https://cdn/l.jpg",
        thumbnail: "https://cdn/t.jpg",
        altText: "หน้าร้าน",
      },
      { unavailable: true },
    ]);
  });

  it("drops a suggested or nameless location", () => {
    const out = sharedContentsFromBackend([
      { content: "a", location: { status: "suggested", name: "เดา" } },
      { content: "b", location: { status: "confirmed" } },
    ]);
    expect(out.map((s) => s.place)).toEqual([undefined, undefined]);
  });
});

import type { SharedTripContent, SharedTripContentImage, SharedTripContentPlace } from "./share-api";
import type { BackendTripContent, BackendTripContentImage, BackendTripContentLocation } from "./trips-api";

// GET /trips/:id returns a `content` post's story blocks in the owner-facing
// shape (TripContentResponseDto: `location`, full Media rows), while the
// reader component SharedTripContents was built against the public share
// payload (PublicTripContentDto: `place`, bare image URLs). This folds the
// former into the latter so /view-trip can reuse the same reader.
export function sharedContentsFromBackend(contents: BackendTripContent[] | undefined): SharedTripContent[] {
  return (contents ?? []).map((section) => ({
    title: section.title,
    content: section.content ?? "",
    visitedAt: section.visitedAt,
    opensAt: section.opensAt,
    closesAt: section.closesAt,
    transportModes: section.transportModes,
    transportCost: section.transportCost,
    transportCurrency: section.transportCurrency,
    tripHack: section.tripHack,
    contactInfo: section.contactInfo,
    place: placeFromLocation(section.location, section.mapId),
    images: section.images?.map(imageFromMedia),
    imageUrls: section.imageUrls,
  }));
}

// Same rule as the share payload: only a pin the writer confirmed is a place.
// There is no live Google lookup on this route, so no address/phone/hours —
// the maps link falls back to a search on the name, pinned to the Google
// place id when there is one.
function placeFromLocation(
  location: BackendTripContentLocation | undefined,
  mapId: string | undefined
): SharedTripContentPlace | undefined {
  if (!location || location.status !== "confirmed" || !location.name?.trim()) return undefined;
  const name = location.name.trim();
  const placeId = location.placeId ?? mapId;
  const query = new URLSearchParams({ api: "1", query: name });
  if (placeId) query.set("query_place_id", placeId);
  return {
    name,
    lat: location.latitude,
    lng: location.longitude,
    googleMapsUri: placeId ? `https://www.google.com/maps/search/?${query.toString()}` : undefined,
  };
}

function imageFromMedia(image: BackendTripContentImage): SharedTripContentImage {
  if ("unavailable" in image && image.unavailable) return { unavailable: true };
  const media = image as Exclude<BackendTripContentImage, { unavailable: true }>;
  return {
    mediaType: media.mediaType,
    original: media.urls?.original,
    large: media.urls?.large,
    thumbnail: media.urls?.thumbnail,
    altText: media.altText,
  };
}

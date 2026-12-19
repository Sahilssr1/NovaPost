import "server-only";

/**
 * Asset-provider adapters. Each provider normalises search results and — for
 * import — re-fetches the item server-side so licence metadata is never taken
 * from the client. Add a provider by implementing AssetProvider and
 * registering it in PROVIDERS. Only commercially usable licences are surfaced.
 */

export type AssetResult = {
  provider: string;
  externalId: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  width?: number;
  height?: number;
  licenseCode: string; // maps to License.code
  licenseUrl?: string;
  creator?: string;
  sourceUrl?: string;
  attribution?: string;
  /** tried in order when fullUrl is missing (404) */
  altUrls?: string[];
};

/** Pixabay only: illustration / vector (clip-art) instead of photos. */
export type SearchOpts = { imageType?: "photo" | "illustration" | "vector" };

export interface AssetProvider {
  id: string;
  name: string;
  /** false when the provider needs an API key that isn't configured */
  enabled(): boolean;
  needsKey?: string;
  search(q: string, page: number, opts?: SearchOpts): Promise<{ results: AssetResult[]; hasMore: boolean }>;
  get(externalId: string): Promise<AssetResult | null>;
}

const UA = { "User-Agent": "Kalavix/0.1 (self-hosted design tool)" };
const timeout = () => AbortSignal.timeout(8000);

// ── Openverse (WordPress Foundation) — CC-licensed & public-domain media, no key needed for low volume
const OPENVERSE_LICENSES: Record<string, string> = { cc0: "CC0-1.0", pdm: "PDM-1.0", by: "CC-BY-4.0", "by-sa": "CC-BY-SA-4.0" };

type OVItem = { id: string; title?: string; url: string; thumbnail?: string; width?: number; height?: number; license: string; license_url?: string; creator?: string; foreign_landing_url?: string; attribution?: string };
const mapOV = (r: OVItem): AssetResult | null => {
  const code = OPENVERSE_LICENSES[r.license];
  if (!code) return null;
  return {
    provider: "openverse", externalId: r.id, title: r.title || "Untitled", thumbUrl: r.thumbnail || r.url, fullUrl: r.url, width: r.width, height: r.height,
    licenseCode: code, licenseUrl: r.license_url, creator: r.creator, sourceUrl: r.foreign_landing_url, attribution: r.attribution,
  };
};

const openverse: AssetProvider = {
  id: "openverse",
  name: "Openverse",
  enabled: () => true,
  async search(q, page) {
    // anonymous Openverse requests may ask for at most 20 results per page
    const res = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page=${page}&page_size=20&license_type=commercial,modification&mature=false`, { headers: UA, signal: timeout() });
    if (!res.ok) throw new Error(`Openverse returned ${res.status}`);
    const json = (await res.json()) as { results: OVItem[]; page_count: number };
    return { results: json.results.map(mapOV).filter(Boolean) as AssetResult[], hasMore: page < json.page_count };
  },
  async get(id) {
    if (!/^[0-9a-f-]{36}$/.test(id)) return null;
    const res = await fetch(`https://api.openverse.org/v1/images/${id}/`, { headers: UA, signal: timeout() });
    if (!res.ok) return null;
    return mapOV((await res.json()) as OVItem);
  },
};

// ── Wikimedia Commons — individual licences, mapped conservatively
function mapWikimediaLicense(short?: string): string | null {
  if (!short) return null;
  const s = short.toLowerCase();
  if (s.includes("nc") || s.includes("nd")) return null;
  if (s.includes("cc0")) return "CC0-1.0";
  if (s.includes("public domain") || s === "pd") return "PDM-1.0";
  if (s.includes("by-sa") || s.includes("by sa")) return "CC-BY-SA-4.0";
  if (s.includes("cc by") || s.includes("cc-by")) return "CC-BY-4.0";
  return null;
}
type WMPage = { pageid: number; title: string; imageinfo?: { url: string; thumburl?: string; width: number; height: number; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[] };
const stripHtml = (s?: string) => (s ?? "").replace(/<[^>]+>/g, "").trim();
/** Originals are often 20+ megapixels; a 1920 px copy (a standard Wikimedia size) is plenty for a design. */
const wmFull = (ii: { url: string; thumburl?: string; width: number }) =>
  ii.width > 1920 && ii.thumburl && /\/\d+px-/.test(ii.thumburl) ? ii.thumburl.replace(/\/\d+px-/, "/1920px-") : ii.url;
const mapWM = (p: WMPage): AssetResult | null => {
  const ii = p.imageinfo?.[0];
  if (!ii || !/\.(jpe?g|png|webp)$/i.test(ii.url)) return null;
  const meta = ii.extmetadata ?? {};
  const code = mapWikimediaLicense(meta.LicenseShortName?.value);
  if (!code) return null;
  const creator = stripHtml(meta.Artist?.value);
  return {
    provider: "wikimedia", externalId: String(p.pageid), title: p.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, ""), thumbUrl: ii.thumburl || ii.url, fullUrl: wmFull(ii),
    width: ii.width, height: ii.height, licenseCode: code, licenseUrl: meta.LicenseUrl?.value, creator, sourceUrl: ii.descriptionurl,
    attribution: `${creator || "Unknown author"}, ${meta.LicenseShortName?.value ?? ""}, via Wikimedia Commons`,
  };
};
const WM_PROPS = "prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=400&format=json&origin=*";
const wikimedia: AssetProvider = {
  id: "wikimedia",
  name: "Wikimedia Commons",
  enabled: () => true,
  async search(q, page) {
    const offset = (page - 1) * 24;
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`filetype:bitmap ${q}`)}&gsrnamespace=6&gsrlimit=24&gsroffset=${offset}&${WM_PROPS}`;
    type WMSearch = { query?: { pages: Record<string, WMPage> }; continue?: unknown; error?: { code?: string; info?: string } };
    let json: WMSearch = {};
    // their search is sometimes briefly overloaded ("too busy"): try once more before giving up
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(url, { headers: UA, signal: timeout() });
      if (!res.ok) throw new Error(`Wikimedia returned ${res.status}`);
      json = (await res.json()) as WMSearch;
      if (!json.error) break;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
    }
    if (json.error) throw new Error("Wikimedia search is busy right now. Please try again in a minute");
    const pages = Object.values(json.query?.pages ?? {});
    return { results: pages.map(mapWM).filter(Boolean) as AssetResult[], hasMore: !!json.continue };
  },
  async get(id) {
    if (!/^\d+$/.test(id)) return null;
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&pageids=${id}&${WM_PROPS}`, { headers: UA, signal: timeout() });
    if (!res.ok) return null;
    const json = (await res.json()) as { query?: { pages: Record<string, WMPage> } };
    const p = Object.values(json.query?.pages ?? {})[0];
    return p ? mapWM(p) : null;
  },
};

// ── Pixabay — requires PIXABAY_API_KEY
type PXItem = { id: number; tags: string; previewURL: string; webformatURL: string; largeImageURL: string; imageWidth: number; imageHeight: number; user: string; pageURL: string };
// pixabay.com/get/… links (webformat/largeImage) are heavily rate-limited; the CDN serves the same picture
// at fixed sizes: swap "_150." in previewURL for "_640." (thumb) or "_1280." (import, falls back to 640).
const pxCdn = (h: PXItem, size: 640 | 1280) => (/_150\.\w+$/.test(h.previewURL) ? h.previewURL.replace(/_150\.(\w+)$/, `_${size}.$1`) : null);
const mapPX = (h: PXItem): AssetResult => ({
  provider: "pixabay", externalId: String(h.id), title: h.tags, thumbUrl: pxCdn(h, 640) ?? h.webformatURL ?? h.previewURL,
  fullUrl: (h.imageWidth >= 1280 || h.imageHeight >= 1280 ? pxCdn(h, 1280) : null) ?? pxCdn(h, 640) ?? h.largeImageURL,
  altUrls: [pxCdn(h, 640), h.largeImageURL].filter((u): u is string => !!u),
  width: h.imageWidth, height: h.imageHeight,
  licenseCode: "PIXABAY", licenseUrl: "https://pixabay.com/service/license-summary/", creator: h.user, sourceUrl: h.pageURL, attribution: `Image by ${h.user} from Pixabay`,
});
const pixabay: AssetProvider = {
  id: "pixabay",
  name: "Pixabay",
  needsKey: "PIXABAY_API_KEY",
  enabled: () => !!process.env.PIXABAY_API_KEY,
  async search(q, page, opts) {
    const type = opts?.imageType ?? "photo";
    const res = await fetch(`https://pixabay.com/api/?key=${process.env.PIXABAY_API_KEY}&q=${encodeURIComponent(q)}&page=${page}&per_page=24&safesearch=true&image_type=${type}`, { signal: timeout() });
    if (!res.ok) throw new Error(`Pixabay returned ${res.status}`);
    const json = (await res.json()) as { hits: PXItem[]; totalHits: number };
    return { results: json.hits.map(mapPX), hasMore: page * 24 < json.totalHits };
  },
  async get(id) {
    if (!/^\d+$/.test(id)) return null;
    const res = await fetch(`https://pixabay.com/api/?key=${process.env.PIXABAY_API_KEY}&id=${id}`, { signal: timeout() });
    if (!res.ok) return null;
    const json = (await res.json()) as { hits: PXItem[] };
    return json.hits[0] ? mapPX(json.hits[0]) : null;
  },
};

// ── Unsplash — requires UNSPLASH_ACCESS_KEY; import triggers the download endpoint per API guidelines
type USItem = { id: string; alt_description?: string; description?: string; width: number; height: number; urls: { small: string; regular: string; full: string }; user: { name: string; links: { html: string } }; links: { html: string; download_location: string } };
const mapUS = (p: USItem): AssetResult => ({
  provider: "unsplash", externalId: p.id, title: p.alt_description || p.description || "Unsplash photo", thumbUrl: p.urls.small, fullUrl: p.urls.regular, width: p.width, height: p.height,
  licenseCode: "UNSPLASH", licenseUrl: "https://unsplash.com/license", creator: p.user.name, sourceUrl: p.links.html, attribution: `Photo by ${p.user.name} on Unsplash`,
});
const unsplash: AssetProvider = {
  id: "unsplash",
  name: "Unsplash",
  needsKey: "UNSPLASH_ACCESS_KEY",
  enabled: () => !!process.env.UNSPLASH_ACCESS_KEY,
  async search(q, page) {
    const res = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&page=${page}&per_page=24&content_filter=high`, { headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` }, signal: timeout() });
    if (!res.ok) throw new Error(`Unsplash returned ${res.status}`);
    const json = (await res.json()) as { results: USItem[]; total_pages: number };
    return { results: json.results.map(mapUS), hasMore: page < json.total_pages };
  },
  async get(id) {
    if (!/^[\w-]+$/.test(id)) return null;
    const res = await fetch(`https://api.unsplash.com/photos/${id}`, { headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` }, signal: timeout() });
    if (!res.ok) return null;
    const p = (await res.json()) as USItem;
    fetch(p.links.download_location, { headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` } }).catch(() => undefined);
    return mapUS(p);
  },
};

// ── Pexels — new API keys are currently paused by Pexels; enabled only if an existing key is configured
type PEItem = { id: number; width: number; height: number; url: string; photographer: string; alt?: string; src: { medium: string; large2x: string } };
const mapPE = (p: PEItem): AssetResult => ({
  provider: "pexels", externalId: String(p.id), title: p.alt || "Pexels photo", thumbUrl: p.src.medium, fullUrl: p.src.large2x, width: p.width, height: p.height,
  licenseCode: "PEXELS", licenseUrl: "https://www.pexels.com/license/", creator: p.photographer, sourceUrl: p.url, attribution: `Photo by ${p.photographer} on Pexels`,
});
const pexels: AssetProvider = {
  id: "pexels",
  name: "Pexels",
  needsKey: "PEXELS_API_KEY",
  enabled: () => !!process.env.PEXELS_API_KEY,
  async search(q, page) {
    const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&page=${page}&per_page=24`, { headers: { Authorization: process.env.PEXELS_API_KEY! }, signal: timeout() });
    if (!res.ok) throw new Error(`Pexels returned ${res.status}`);
    const json = (await res.json()) as { photos: PEItem[]; next_page?: string };
    return { results: json.photos.map(mapPE), hasMore: !!json.next_page };
  },
  async get(id) {
    if (!/^\d+$/.test(id)) return null;
    const res = await fetch(`https://api.pexels.com/v1/photos/${id}`, { headers: { Authorization: process.env.PEXELS_API_KEY! }, signal: timeout() });
    return res.ok ? mapPE((await res.json()) as PEItem) : null;
  },
};

export const PROVIDERS: Record<string, AssetProvider> = { openverse, wikimedia, pixabay, unsplash, pexels };

export function providerStatus() {
  return Object.values(PROVIDERS).map((p) => ({ id: p.id, name: p.name, enabled: p.enabled(), needsKey: p.needsKey }));
}

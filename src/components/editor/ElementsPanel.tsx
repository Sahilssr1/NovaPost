"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Images, Loader2, SearchX } from "lucide-react";
import type { DesignElement, ShapeElement } from "@/lib/design/types";
import { MOTIFS, MOTIF_KEYS } from "@/lib/design/motifs";
import { BADGES, BADGE_KEYS, type Badge } from "@/lib/design/badges";
import { FRAMES, FRAME_PLACEHOLDER } from "@/lib/design/frames";
import { LOTTIE_PACK } from "@/lib/design/lottie-pack";
import { QR_KINDS, QR_KIND_INFO } from "@/lib/design/qr";
import { cleanQuery, fits, searchTerms } from "@/lib/design/element-topics";
import { api, cn } from "@/lib/client";
import { useToast } from "@/components/ui/Toast";
import { useEditor } from "./store";
import { useEditorCtx } from "./context";
import { iconEl, imageEl, lottieEl, motifEls, shapeEl } from "./ops";
import { createPlayer, type LottieSpec } from "./lottie";
import { iconUrl } from "./render-utils";
import { Chip, PanelHeading, SearchBox, SideScroller } from "./controls";
import { ArtResults, useArtEnabled } from "./AssetPanels";
import { QR_ICON, addQr } from "./QrPanel";
import { dragToPage, placeElements, type Spot } from "./place";

/* ---------- everything that can be added ---------- */

type Kind = "shapes" | "badges" | "festive" | "frames" | "animated" | "stickers" | "art" | "emoji" | "icons" | "qr";
/** `names`: what the search looks for, the shown name first */
type Item = { id: string; kind: Kind; names: string[] };

const SHAPES: { key: string; shape: ShapeElement["shape"]; names: string[]; d: string; extra?: Partial<ShapeElement> }[] = [
  { key: "square", shape: "rect", names: ["Square", "Rectangle", "Box"], d: "M10 10H90V90H10Z" },
  { key: "rounded", shape: "rect", names: ["Rounded", "Rounded square", "Rounded rectangle", "Box"], d: "M28 10H72A18 18 0 0 1 90 28V72A18 18 0 0 1 72 90H28A18 18 0 0 1 10 72V28A18 18 0 0 1 28 10Z", extra: { cornerRadius: 40 } },
  { key: "circle", shape: "ellipse", names: ["Circle", "Round", "Oval", "Dot"], d: "M50 8A42 42 0 1 1 49.9 8Z" },
  { key: "triangle", shape: "triangle", names: ["Triangle"], d: "M50 12L92 88H8Z" },
  { key: "star", shape: "star", names: ["Star"], d: "M50 6L63 38L97 40L70 61L79 94L50 75L21 94L30 61L3 40L37 38Z" },
  { key: "hexagon", shape: "polygon", names: ["Hexagon", "Polygon"], d: "M50 6L88 28V72L50 94L12 72V28Z" },
  { key: "line", shape: "line", names: ["Line", "Divider", "Separator"], d: "M4 47H96V53H4Z" },
  { key: "arrow", shape: "arrow", names: ["Arrow", "Arrow right"], d: "M6 40H56V22L94 50L56 78V60H6Z" },
  { key: "ring", shape: "ring", names: ["Ring", "Circle outline", "Donut"], d: "M50 8A42 42 0 1 1 49.9 8ZM50 28A22 22 0 1 0 50.1 28Z" },
];
const MORE_NAMES: Record<string, string[]> = {
  "badge:saleBurst": ["Offer", "Sale", "Discount"], "badge:discount": ["Offer", "Percent", "Sale"], "badge:priceTag": ["Tag", "Rupee"], "badge:bubble": ["Speech balloon", "Chat"], "badge:wave": ["Divider"], "badge:frame": ["Border"],
  "badge:seal": ["Badge", "Medal", "New"], "badge:button": ["Order now"],
  "motif:mandala": ["Mandala", "Flower"], "motif:tiranga": ["Flag India", "Indian flag"], "motif:diya": ["Diya lamp", "Lamp"], "motif:moon": ["Moon", "Crescent moon"], "motif:tree": ["Christmas tree"], "motif:splash": ["Splash", "Holi"], "motif:lamp": ["Lamp"], "motif:wheat": ["Wheat"], "motif:confetti": ["Party"],
  "lottie:diya": ["Diya lamp"], "lottie:balloons": ["Balloon"], "lottie:snow": ["Snowfall", "Snowflake"], "lottie:arrow": ["Bouncing arrow"], "lottie:petals": ["Flower"], "lottie:twinkle": ["Star"], "lottie:rays": ["Sun"], "lottie:burst": ["Sale"], "lottie:hearts": ["Heart"], "lottie:heartbeat": ["Heart"], "lottie:tick": ["Check"],
};
const item = (id: string, kind: Kind, names: string[]): Item => ({ id, kind, names: [...names, ...(MORE_NAMES[id] ?? [])] });
const BUILT_IN: Item[] = [
  ...SHAPES.map((s) => item(`shape:${s.key}`, "shapes", s.names)),
  ...BADGE_KEYS.map((k) => item(`badge:${k}`, "badges", [BADGES[k].name])),
  ...MOTIF_KEYS.map((k) => item(`motif:${k}`, "festive", [MOTIFS[k].name])),
  ...LOTTIE_PACK.map((p) => item(`lottie:${p.key}`, "animated", [p.name])),
  ...FRAMES.map((f) => item(`frame:${f.key}`, "frames", [f.label, `${f.label} frame`, "Photo frame"])),
  ...QR_KINDS.map((k) => item(`qr:${k}`, "qr", [QR_KIND_INFO[k].label, "QR code", ...(k === "upi" ? ["UPI", "Payments"] : [])])),
];
const iconItem = (name: string, kind: Kind): Item => ({ id: `icon:${name}`, kind, names: [name.split(":")[1]?.replace(/-/g, " ") ?? name] });

/** Our own elements for a search, best first. */
function searchBuiltIn(query: string): Item[] {
  const terms = searchTerms(query);
  return BUILT_IN.map((it) => {
    let score = 0;
    for (const n of it.names) {
      const words = cleanQuery(n).split(" ");
      terms.forEach((t, i) => {
        const f = fits(words, t);
        if (f && (i === 0 || f > 0.55)) score = Math.max(score, f * (i === 0 ? 1.6 : 1 - i * 0.05));
      });
    }
    return { it, score };
  })
    .filter((x) => x.score > 0.3)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.it);
}

/* ---------- what is shown before searching ---------- */

const pre = (prefix: string, names: string) => names.split(" ").map((n) => `${prefix}:${n}`);
const SUGGEST: Partial<Record<Kind, string[]>> = {
  icons: [
    ...pre("ph", "phone-fill whatsapp-logo-fill map-pin-fill globe-simple-fill envelope-simple-fill instagram-logo-fill facebook-logo-fill youtube-logo-fill storefront-fill shopping-bag-fill tag-fill percent-fill sparkle-fill star-fill heart-fill gift-fill calendar-check-fill clock-fill truck-fill seal-check-fill fork-knife-fill coffee-fill scissors-fill graduation-cap-fill"),
    ...pre("ph", "house-fill car-fill motorcycle-fill airplane-tilt-fill first-aid-kit-fill stethoscope-fill barbell-fill t-shirt-fill dress-fill diamond-fill crown-fill trophy-fill camera-fill music-notes-fill cake-fill pizza-fill bowl-food-fill flower-lotus-fill sun-fill moon-stars-fill confetti-fill megaphone-fill thumbs-up-fill check-circle-fill arrow-right-fill credit-card-fill currency-inr-fill wallet-fill users-fill handshake-fill"),
  ],
  emoji: pre(
    "noto",
    "diya-lamp fireworks sparkler firecracker sparkles party-popper confetti-ball wrapped-gift birthday-cake balloon red-heart two-hearts sparkling-heart heart-with-ribbon heart-with-arrow smiling-face-with-heart-eyes star-struck partying-face face-with-tears-of-joy smiling-face-with-sunglasses grinning-face-with-big-eyes winking-face hugging-face smiling-face-with-halo folded-hands raising-hands clapping-hands thumbs-up ok-hand victory-hand backhand-index-pointing-right backhand-index-pointing-down eyes fire hundred-points glowing-star crown gem-stone trophy 1st-place-medal money-bag shopping-bags shopping-cart credit-card megaphone loudspeaker bell new-button free-button light-bulb chart-increasing rocket check-mark-button cross-mark warning round-pushpin mobile-phone telephone-receiver calendar alarm-clock kite lotus om hindu-temple mosque crescent-moon christmas-tree santa-claus red-envelope ring rose sunflower hibiscus tulip cherry-blossom bouquet sun rainbow man-dancing woman-dancing hot-beverage teacup-without-handle curry-rice pizza hamburger ice-cream doughnut shortcake mango watermelon dress lipstick nail-polish person-getting-haircut graduation-cap books house-with-garden key automobile motor-scooter stethoscope pill airplane camera musical-notes cricket-game soccer-ball",
  ),
  stickers: [
    ...pre(
      "fluent-emoji",
      "diya-lamp fireworks sparkles party-popper confetti-ball wrapped-gift birthday-cake balloon red-heart fire hundred-points glowing-star crown gem-stone trophy money-bag shopping-bags shopping-cart megaphone rocket light-bulb chart-increasing camera mobile-phone alarm-clock graduation-cap house thumbs-up clapping-hands lotus kite christmas-tree crescent-moon bouquet ring ice-cream hot-beverage partying-face star-struck smiling-face-with-heart-eyes",
    ),
    ...pre("flat-color-icons", "shop shipped sales-performance advertising calendar phone clock ok like rating money-transfer briefcase home idea graduation-cap camera music businessman businesswoman customer-support bullish cell-phone globe approval collaboration currency-exchange donate in-transit planner positive-dynamic survey video-call reading diploma-1"),
  ],
};
const itemsOf = (kind: Kind): Item[] => SUGGEST[kind]?.map((n) => iconItem(n, kind)) ?? BUILT_IN.filter((i) => i.kind === kind);

/* ---------- the panel ---------- */

type Found = { sticker: string[]; emoji: string[]; icon: string[] };
type View = Kind | "recommended" | null;
/** where the user was, so coming back from Uploads or Photos doesn't start over */
const last: { view: View; q: string } = { view: null, q: "" };

const LABEL: Record<Kind, string> = { shapes: "Shapes", badges: "Badges & labels", festive: "Festive", frames: "Photo frames", animated: "Animations", stickers: "Stickers", art: "Graphics", emoji: "Emoji", icons: "Icons", qr: "QR codes" };
const HINT: Partial<Record<Kind, string>> = {
  frames: "Add a frame, then pick a photo to fill it.",
  animated: "These move when you press Play and in video (MP4) downloads.",
  qr: "Add a code, then fill in your details.",
  badges: "The words on them can be changed: double-click the text.",
};
const COLS: Record<Kind, 3 | 4 | 5> = { shapes: 4, badges: 3, festive: 4, frames: 4, animated: 3, stickers: 4, art: 3, emoji: 5, icons: 5, qr: 3 };
const ORDER: Kind[] = ["shapes", "badges", "festive", "animated", "stickers", "art", "frames", "qr", "emoji", "icons"];

export function ElementsPanel() {
  const [view, setView] = useState<View>(last.view);
  const [q, setQ] = useState(last.q);
  const [found, setFound] = useState<Found | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const art = useArtEnabled();
  const { openPhotos } = useEditorCtx();
  const top = useRef<HTMLDivElement>(null);
  const term = q.trim();
  last.view = view;
  last.q = q;

  const go = (v: View) => {
    setView(v);
    top.current?.scrollIntoView({ block: "end" });
  };

  // icons, emoji and stickers come from the server; our own elements are searched right here
  useEffect(() => {
    if (!cleanQuery(term)) {
      setFound(null);
      setState("idle");
      return;
    }
    let live = true;
    setFound(null); // the last word's results don't belong to this one
    setState("loading");
    const t = setTimeout(() => {
      api<{ results: Found }>(`/api/icons/search?q=${encodeURIComponent(term.slice(0, 60))}`)
        .then((r) => {
          if (!live) return;
          setFound(r.results);
          setState("idle");
        })
        .catch(() => {
          if (!live) return;
          setFound(null);
          setState("error");
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term]);

  const own = useMemo(() => (term ? searchBuiltIn(term) : []), [term]);
  const results = (kind: Kind): Item[] => {
    if (kind === "stickers") return (found?.sticker ?? []).map((n) => iconItem(n, kind));
    if (kind === "emoji") return (found?.emoji ?? []).map((n) => iconItem(n, kind));
    if (kind === "icons") return (found?.icon ?? []).map((n) => iconItem(n, kind));
    return own.filter((i) => i.kind === kind);
  };
  const kinds = art ? ORDER : ORDER.filter((k) => k !== "art");
  const kind = view === "recommended" ? null : view;
  const list = kind && kind !== "art" ? (term ? results(kind) : itemsOf(kind)) : [];
  const nothing = !!term && state !== "loading" && (kind ? kind !== "art" && !list.length : !art && kinds.every((k) => !results(k).length));

  return (
    <div className="space-y-4">
      <div ref={top} className="sticky top-0 z-10 -mx-4 space-y-2.5 bg-white px-4 pb-1.5">
        <SearchBox value={q} onChange={(v) => { setQ(v); if (view === "recommended") setView(null); }} placeholder={kind ? `Search ${LABEL[kind].toLowerCase()}` : "Search elements"} />
        {term && (
          <SideScroller label="Show only">
            <Chip active={!kind} onClick={() => go(null)}>All</Chip>
            {kinds.map((k) => <Chip key={k} active={kind === k} onClick={() => go(k)}>{LABEL[k]}</Chip>)}
          </SideScroller>
        )}
        {view && !term && (
          <button type="button" onClick={() => go(null)} className="-ml-1.5 flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm font-semibold hover:bg-ink/5">
            <ArrowLeft className="size-4" /> {kind ? LABEL[kind] : "Recommended for you"}
          </button>
        )}
      </div>

      {!term && !view && <Home onOpen={go} art={!!art} />}
      {!term && view === "recommended" && <Recommended all />}
      {kind && !term && HINT[kind] && <p className="text-xs text-muted">{HINT[kind]}</p>}
      {kind === "art" && (art === false ? <p className="text-xs text-muted">Graphics aren&apos;t switched on yet. Try Stickers.</p> : <ArtResults query={term} onTopic={setQ} />)}
      {kind && kind !== "art" && <Grid key={`${kind}|${term}`} items={list} cols={COLS[kind]} />}

      {term && !kind && (
        <>
          {kinds.map((k) => {
            if (k === "art") return (
              <section key={k}>
                <PanelHeading right={<SeeAll onClick={() => go(k)} />}>{LABEL[k]}</PanelHeading>
                <ArtResults query={term} few />
              </section>
            );
            const r = results(k);
            if (!r.length) return null;
            const cols = COLS[k];
            const few = cols === 3 ? 3 : cols * 2;
            return (
              <section key={k}>
                <PanelHeading right={r.length > few && <SeeAll onClick={() => go(k)} />}>{LABEL[k]}</PanelHeading>
                <Grid items={r.slice(0, few)} cols={cols} />
              </section>
            );
          })}
        </>
      )}
      {term && state === "loading" && kind !== "art" && <Loader2 className="mx-auto size-5 animate-spin text-muted" aria-label="Searching" />}
      {term && state === "error" && <p className="rounded-lg bg-coral/10 px-3 py-2 text-xs text-coral">Stickers, emoji and icons can&apos;t be searched right now. Try again in a minute.</p>}
      {nothing && state !== "error" && (
        <div className="py-4 text-center text-sm text-muted">
          <SearchX className="mx-auto mb-2 size-6" />
          Nothing found for “{term}”.
          <span className="block text-xs">Try another word, like “gift”, “offer” or “दिवाली”.</span>
        </div>
      )}
      {term && (
        <button type="button" onClick={() => openPhotos(term)} className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold ring-1 ring-line transition hover:ring-brand">
          <Images className="size-4 shrink-0 text-brand" /> <span className="truncate">Search photos for “{term}”</span>
        </button>
      )}
    </div>
  );
}

const SeeAll = ({ onClick }: { onClick: () => void }) => <button type="button" onClick={onClick} className="text-xs font-semibold text-brand hover:underline">See all</button>;

function Grid({ items, cols }: { items: Item[]; cols: 3 | 4 | 5 }) {
  const [limit, setLimit] = useState(60);
  return (
    <>
      <div className={cn("grid gap-2", cols === 3 ? "grid-cols-3" : cols === 4 ? "grid-cols-4" : "grid-cols-5")}>
        {items.slice(0, limit).map((it) => <Tile key={it.id} item={it} named={it.kind === "animated" || it.kind === "qr"} />)}
      </div>
      {items.length > limit && <button type="button" onClick={() => setLimit(limit + 60)} className="w-full rounded-xl py-2 text-sm font-semibold text-brand ring-1 ring-line hover:ring-brand">Show more</button>}
    </>
  );
}

/* ---------- home ---------- */

function Home({ onOpen, art }: { onOpen: (v: View) => void; art: boolean }) {
  const { openTab } = useEditorCtx();
  const cats: { id: string; label: string; bg: string; art: React.ReactNode; go: () => void }[] = [
    { id: "shapes", label: "Shapes", bg: "linear-gradient(145deg,#E4DCFF,#BFAEFB)", art: <ShapesArt />, go: () => onOpen("shapes") },
    ...(art ? [{ id: "art", label: "Graphics", bg: "linear-gradient(145deg,#FFE3DB,#FFB9A6)", art: <Pic name="fluent-emoji:artist-palette" />, go: () => onOpen("art") }] : []),
    { id: "animated", label: "Animations", bg: "linear-gradient(145deg,#DDF3FF,#A5DAFA)", art: <LottieTile spec={{ pack: "balloons" }} />, go: () => onOpen("animated") },
    { id: "photos", label: "Photos", bg: "linear-gradient(145deg,#DDF6E9,#A4E2C4)", art: <Pic name="fluent-emoji:camera-with-flash" />, go: () => openTab("photos") },
    { id: "stickers", label: "Stickers", bg: "linear-gradient(145deg,#FFF1C2,#FFD86B)", art: <Pic name="fluent-emoji:shopping-bags" />, go: () => onOpen("stickers") },
    { id: "festive", label: "Festive", bg: "linear-gradient(145deg,#FFE6C9,#FFBE78)", art: <Pic name="fluent-emoji:diya-lamp" />, go: () => onOpen("festive") },
    { id: "badges", label: "Badges", bg: "linear-gradient(145deg,#FFDCE6,#FFA9C1)", art: <Art id="badge:saleBurst" color="#E23B6D" />, go: () => onOpen("badges") },
    { id: "frames", label: "Frames", bg: "linear-gradient(145deg,#E2E8FF,#AEBEFC)", art: <Art id="frame:arch" color="#7955E9" />, go: () => onOpen("frames") },
    { id: "emoji", label: "Emoji", bg: "linear-gradient(145deg,#FFF6CF,#FFE28A)", art: <Pic name="noto:smiling-face-with-heart-eyes" />, go: () => onOpen("emoji") },
    { id: "icons", label: "Icons", bg: "linear-gradient(145deg,#E0F5F3,#A3DDD7)", art: <Pic name="ph:storefront-fill" color="#0F766E" />, go: () => onOpen("icons") },
    { id: "qr", label: "QR codes", bg: "linear-gradient(145deg,#ECEEF3,#C5CBD8)", art: <Pic name="ph:qr-code-fill" color="#101828" />, go: () => onOpen("qr") },
    { id: "background", label: "Backgrounds", bg: "linear-gradient(145deg,#7955E9,#FF6B4A 55%,#FFD447)", art: null, go: () => openTab("background") },
  ];
  return (
    <>
      <section>
        <PanelHeading right={<SeeAll onClick={() => onOpen("recommended")} />}>Recommended for you</PanelHeading>
        <Recommended />
      </section>
      <section>
        <PanelHeading>Browse categories</PanelHeading>
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-3">
          {cats.map((c) => (
            <button key={c.id} type="button" onClick={c.go} className="group text-center">
              <span className="grid aspect-square place-items-center overflow-hidden rounded-2xl ring-1 ring-black/5 transition group-hover:shadow-md" style={{ background: c.bg }}>
                <span className="grid size-[62%] place-items-center transition duration-200 group-hover:scale-110">{c.art}</span>
              </span>
              <span className="mt-1.5 block truncate text-xs font-medium">{c.label}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

function ShapesArt() {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
      <rect x="6" y="40" width="52" height="52" rx="10" fill="#7955E9" />
      <circle cx="68" cy="34" r="28" fill="#FF6B4A" opacity=".92" />
      <path d="M72 52L98 96H46Z" fill="#FFD447" />
    </svg>
  );
}

const ALWAYS = ["badge:saleBurst", "icon:fluent-emoji:shopping-bags", "lottie:sparkles", "qr:upi", "icon:fluent-emoji:megaphone", "badge:ribbon", "icon:fluent-emoji:wrapped-gift", "shape:arrow", "icon:flat-color-icons:shop", "badge:priceTag", "icon:fluent-emoji:fire", "frame:circle", "lottie:arrow", "icon:fluent-emoji:glowing-star", "badge:bubble", "icon:fluent-emoji:trophy", "motif:mandala", "icon:fluent-emoji:rocket"];
const byId = (id: string): Item | null => BUILT_IN.find((i) => i.id === id) ?? (id.startsWith("icon:") ? iconItem(id.slice(5), "stickers") : null);

let forFestivals: Promise<Item[]> | null = null;
/** Elements for the festivals of the coming weeks, taking turns; asked once per visit. */
function festivalItems(): Promise<Item[]> {
  forFestivals ??= (async () => {
    const { festivals } = await api<{ festivals: { name: string; date: string }[] }>("/api/festivals?limit=8");
    const soon = festivals.filter((f) => new Date(f.date).getTime() - Date.now() < 40 * 86_400_000).slice(0, 4);
    const lists = await Promise.all(
      soon.map(async (f) => {
        const mine = searchBuiltIn(f.name).filter((i) => i.kind === "festive" || i.kind === "animated").slice(0, 4);
        const r = await api<{ results: Found }>(`/api/icons/search?q=${encodeURIComponent(f.name.slice(0, 60))}`).catch(() => null);
        const s = (r?.results.sticker ?? []).slice(0, 6).map((n) => iconItem(n, "stickers"));
        return Array.from({ length: 6 }).flatMap((_, i) => [s[i], mine[i]]).filter((x): x is Item => !!x);
      }),
    );
    const out: Item[] = [];
    for (let i = 0; i < 10; i++) for (const l of lists) if (l[i] && !out.some((o) => o.id === l[i].id)) out.push(l[i]);
    return out;
  })().catch(() => {
    forFestivals = null;
    return [];
  });
  return forFestivals;
}

function Recommended({ all }: { all?: boolean }) {
  const [fest, setFest] = useState<Item[] | null>(null);
  useEffect(() => {
    let live = true;
    void festivalItems().then((r) => live && setFest(r));
    return () => {
      live = false;
    };
  }, []);
  if (!fest) return <div className="flex gap-2 overflow-hidden">{[0, 1, 2, 3].map((i) => <span key={i} className="size-[84px] shrink-0 animate-pulse rounded-xl bg-ink/5" />)}</div>;
  const usual = ALWAYS.map(byId).filter((x): x is Item => !!x);
  // two for the coming festivals, then one that is always useful
  const items: Item[] = [];
  for (let i = 0, u = 0; i < fest.length || u < usual.length; i += 2, u++) for (const x of [fest[i], fest[i + 1], usual[u]]) if (x && !items.some((o) => o.id === x.id)) items.push(x);
  if (all) return <Grid items={items} cols={3} />;
  return (
    <SideScroller label="Recommended elements" className="gap-2 p-px">
      {items.slice(0, 18).map((it) => <span key={it.id} className="w-[84px] shrink-0"><Tile item={it} /></span>)}
    </SideScroller>
  );
}

/* ---------- one tile ---------- */

const useAccent = () => useEditorCtx().brandColors[0] ?? "#7955E9";

function useAddItem() {
  const { activeKit, openTab, setReplaceTarget } = useEditorCtx();
  const color = useAccent();
  const toast = useToast();
  return useCallback(
    async (it: Item, at?: Spot) => {
      const { doc } = useEditor.getState();
      const cut = it.id.indexOf(":");
      const type = it.id.slice(0, cut), key = it.id.slice(cut + 1);
      const phone = window.innerWidth < 768;
      try {
        if (type === "frame") {
          const size = Math.round(Math.min(doc.width, doc.height) * 0.5);
          const el = { ...imageEl(doc, FRAME_PLACEHOLDER, { width: size, height: size }, { name: "Photo frame", frame: key, placeholder: true } as never), width: size, height: size } as DesignElement;
          placeElements([el], at);
          // the next photo picked (Uploads or Photos) goes into this frame
          setReplaceTarget(el.id);
          openTab("uploads");
          return;
        }
        if (type === "qr") {
          const r = await addQr(key as (typeof QR_KINDS)[number], activeKit, at);
          if (!r.ready) toast.info(phone || window.innerWidth < 1024 ? "Now press “QR details” and fill them in." : "Now fill in its details on the right.");
        } else if (type === "lottie") {
          const el = await lottieEl(doc, { pack: key, ...(LOTTIE_PACK.find((p) => p.key === key)?.recolour ? { color } : {}) });
          if (el) placeElements([el], at);
        } else if (type === "shape") {
          const s = SHAPES.find((x) => x.key === key)!;
          placeElements([shapeEl(doc, s.shape, color, s.extra)], at);
        } else if (type === "badge") placeElements(motifEls(doc, BADGES[key as keyof typeof BADGES], color), at);
        else if (type === "motif") placeElements(motifEls(doc, key as keyof typeof MOTIFS, color), at);
        else placeElements([iconEl(doc, key, it.kind === "icons" ? color : "#101828")], at);
        if (phone) openTab(null); // the panel covers the page there
      } catch (e) {
        toast.error(e);
      }
    },
    [activeKit, color, openTab, setReplaceTarget, toast],
  );
}

const Tile = memo(function Tile({ item: it, named }: { item: Item; named?: boolean }) {
  const add = useAddItem();
  const color = useAccent();
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);
  const run = async (at?: Spot) => {
    if (busy) return;
    setBusy(true);
    await add(it, at);
    setBusy(false);
  };
  const name = it.names[0].charAt(0).toUpperCase() + it.names[0].slice(1);
  if (gone) return null; // no picture for this one
  return (
    <button type="button" title={name} aria-label={`Add ${name}`} onClick={() => void run()} {...dragToPage((at) => void run(at))} className="group relative w-full rounded-xl bg-paper ring-1 ring-line transition hover:ring-brand">
      <span className="grid aspect-square place-items-center p-[14%] transition duration-150 group-hover:scale-105"><Art id={it.id} color={color} onMissing={() => setGone(true)} /></span>
      {named && <span className="block truncate px-1 pb-1.5 text-center text-[11px] text-muted group-hover:text-ink">{name}</span>}
      {busy && <span className="absolute inset-0 grid place-items-center rounded-xl bg-white/60"><Loader2 className="size-5 animate-spin text-brand" /></span>}
    </button>
  );
});

function Art({ id, color, onMissing }: { id: string; color: string; onMissing?: () => void }) {
  const cut = id.indexOf(":");
  const type = id.slice(0, cut), key = id.slice(cut + 1);
  if (type === "icon") return <Pic name={key} onMissing={onMissing} />;
  if (type === "lottie") return <LottieTile spec={{ pack: key, ...(LOTTIE_PACK.find((p) => p.key === key)?.recolour ? { color } : {}) }} />;
  if (type === "shape") return <svg viewBox="0 0 100 100" className="size-full" aria-hidden><path d={SHAPES.find((s) => s.key === key)?.d} fill={color} fillRule="evenodd" /></svg>;
  if (type === "qr") {
    const I = QR_ICON[key as keyof typeof QR_ICON];
    return <I className="size-full p-[8%] text-brand" strokeWidth={1.6} />;
  }
  if (type === "frame")
    return (
      <svg viewBox="-2 -2 104 104" className="size-full" aria-hidden>
        <path d={FRAMES.find((f) => f.key === key)?.d} fill="#D9D0FA" stroke="#7955E9" strokeWidth="3" strokeLinejoin="round" />
        <path d="M30 66l14-14 10 10 8-7 12 11" fill="none" stroke="#7955E9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity=".7" />
        <circle cx="40" cy="40" r="5" fill="#7955E9" opacity=".7" />
      </svg>
    );
  const b: Badge = type === "badge" ? BADGES[key as keyof typeof BADGES] : MOTIFS[key as keyof typeof MOTIFS];
  const label = b.label;
  return (
    <svg viewBox={`0 0 ${b.box} ${b.box}`} className="size-full" aria-hidden>
      {b.layers.map((l, i) => <path key={i} d={l.path} fill={l.color ?? color} opacity={l.opacity ?? 1} />)}
      {label && (
        <text x={label.x + label.w / 2} y={label.y + label.h / 2} textAnchor="middle" dominantBaseline="central" fill={label.color} style={{ fontFamily: `"${label.font}"`, fontWeight: label.weight, fontSize: Math.min(label.size, (label.w / Math.max(label.text.length, 1)) * 1.7) }}>
          {label.text}
        </text>
      )}
    </svg>
  );
}

function Pic({ name, color = "#101828", onMissing }: { name: string; color?: string; onMissing?: () => void }) {
  const src = iconUrl(name, color);
  // single-colour icons are dark: turned light in dark mode
  const mono = /^(ph|tabler|mdi|lucide|material-symbols):/.test(name) && color === "#101828";
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      draggable={false}
      className={cn("size-full", mono && onMissing && "dark:invert")}
      // the first load of a new icon can fail while the server fetches it: try once more
      onError={(e) => {
        const img = e.currentTarget;
        if (img.dataset.retried) return onMissing?.();
        img.dataset.retried = "1";
        setTimeout(() => { img.src = `${src}&r=1`; }, 1500);
      }}
    />
  );
}

/** Small looping preview of an animated sticker; it rests while it can't be seen. */
function LottieTile({ spec }: { spec: LottieSpec }) {
  const box = useRef<HTMLSpanElement>(null);
  const key = JSON.stringify(spec);
  useEffect(() => {
    const host = box.current;
    if (!host) return;
    let alive = true, seen = false, raf = 0;
    let player: Awaited<ReturnType<typeof createPlayer>> = null;
    let before = 0;
    const loop = (now: number) => {
      if (now - before > 40) {
        before = now;
        player?.draw(now);
      }
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (!seen) return;
      raf = requestAnimationFrame(loop);
      if (!player)
        void createPlayer(JSON.parse(key), 160).then((p) => {
          if (!p) return;
          if (!alive || player) return p.destroy();
          player = p;
          p.canvas.className = "size-full";
          host.replaceChildren(p.canvas);
        });
    });
    io.observe(host);
    return () => {
      alive = false;
      io.disconnect();
      cancelAnimationFrame(raf);
      player?.destroy();
    };
  }, [key]);
  return <span ref={box} className="block aspect-square w-full" aria-hidden />;
}

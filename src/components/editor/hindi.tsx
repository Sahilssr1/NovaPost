"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/client";

/**
 * Hindi typing: type a word in English letters ("diwali"), press space and it becomes Hindi ("दिवाली").
 * Suggestions for the word being typed show in a small bar; Backspace right after a change brings the
 * English word back. The on/off choice is remembered on this device.
 */

/* ---------- on/off, shared by every text box ---------- */

const KEY = "kx-hindi-typing";
const listeners = new Set<() => void>();
let enabled: boolean | null = null;
const read = () => {
  if (enabled === null) {
    try {
      enabled = localStorage.getItem(KEY) === "1";
    } catch {
      enabled = false;
    }
  }
  return enabled;
};
export function setHindiTyping(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}
export const useHindiEnabled = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    read,
    () => false,
  );

/* ---------- suggestions (cached on this device) ---------- */

const known = new Map<string, string[]>();
const waiting = new Map<string, Promise<string[]>>();

function suggest(word: string): Promise<string[]> {
  const w = word.toLowerCase();
  const hit = known.get(w);
  if (hit) return Promise.resolve(hit);
  let p = waiting.get(w);
  if (!p) {
    p = fetch("/api/hindi", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ words: [w] }) })
      .then((r) => (r.ok ? r.json() : { suggestions: {} }))
      .then((j: { suggestions: Record<string, string[]> }) => {
        const list = j.suggestions?.[w] ?? [];
        known.set(w, list);
        return list;
      })
      .catch(() => [] as string[])
      .finally(() => waiting.delete(w));
    waiting.set(w, p);
  }
  return p;
}

const SEP = /[\s.,!?;:)\]}"'।-]$/;
/** The English-letter word just before `pos` (not part of an email, link or number). */
function wordBefore(text: string, pos: number): { word: string; start: number } | null {
  const m = /[A-Za-z]+$/.exec(text.slice(0, pos));
  if (!m) return null;
  const start = pos - m[0].length;
  if (start > 0 && /[@./:\\_\d#&=+]/.test(text[start - 1])) return null;
  return { word: m[0], start };
}

/** Where the whole word `word` is, nearest to `near` (within 80 characters), or -1. */
function findWord(text: string, word: string, near: number): number {
  let best = -1;
  for (let i = text.indexOf(word, Math.max(0, near - 80)); i >= 0 && i <= near + 80; i = text.indexOf(word, i + 1)) {
    const before = i > 0 ? text[i - 1] : " ";
    const after = text[i + word.length] ?? " ";
    if (/[A-Za-z]/.test(before) || /[A-Za-z]/.test(after)) continue;
    if (best < 0 || Math.abs(i - near) < Math.abs(best - near)) best = i;
  }
  return best;
}

type Box = HTMLTextAreaElement | HTMLInputElement;

/**
 * Hindi typing for one text box. `sync` is called with the new text after a word is changed (for boxes
 * whose value lives in React state).
 */
export function useHindiTyping(ref: React.RefObject<Box | null>, sync?: (value: string) => void) {
  const on = useHindiEnabled();
  const [current, setCurrent] = useState<{ word: string; list: string[] } | null>(null);
  const last = useRef<{ start: number; hindi: string; english: string } | null>(null);
  /** a word the user changed back to English: left alone after that */
  const keep = useRef<{ start: number; word: string } | null>(null);
  const timer = useRef(0);
  const syncRef = useRef(sync);
  syncRef.current = sync;

  const replace = useCallback(
    (start: number, end: number, text: string) => {
      const el = ref.current;
      if (!el) return;
      el.setRangeText(text, start, end, "preserve");
      // the caret was at the end of the replaced word: keep it right after the new text
      syncRef.current?.(el.value);
    },
    [ref],
  );

  /** Changes the English word that ends at `end` (if it is still there). */
  const convert = useCallback(
    async (word: string, start: number) => {
      const list = await suggest(word);
      const el = ref.current;
      if (!el || !list[0]) return;
      // earlier words may have changed length meanwhile: find this word again close to where it was
      const at = findWord(el.value, word, start);
      if (at < 0) return;
      replace(at, at + word.length, list[0]);
      last.current = { start: at, hindi: list[0], english: word };
    },
    [ref, replace],
  );

  const onInput = useCallback(
    (e: React.FormEvent<Box>) => {
      if (!on) return;
      const el = e.currentTarget;
      const ev = e.nativeEvent as InputEvent;
      const pos = el.selectionStart ?? el.value.length;
      // Backspace straight after a change: bring the English word back
      const l = last.current;
      if (ev.inputType === "deleteContentBackward" && l && pos === l.start + l.hindi.length && el.value.slice(l.start, pos) === l.hindi) {
        last.current = null;
        keep.current = { start: l.start, word: l.english };
        el.setRangeText(l.english, l.start, pos, "end");
        syncRef.current?.(el.value);
        setCurrent(null);
        return;
      }
      last.current = null;
      const typed = ev.inputType === "insertLineBreak" ? "\n" : (ev.data ?? "");
      if (typed && SEP.test(typed) && pos > 0) {
        const w = wordBefore(el.value, pos - typed.length);
        setCurrent(null);
        const k = keep.current;
        keep.current = null;
        if (w && !(k && k.start === w.start && k.word === w.word)) void convert(w.word, w.start);
        return;
      }
      // still typing a word: fetch its suggestions for the bar
      window.clearTimeout(timer.current);
      const w = wordBefore(el.value, pos);
      if (!w) return setCurrent(null);
      timer.current = window.setTimeout(() => {
        void suggest(w.word).then((list) => {
          const now = ref.current;
          if (now && wordBefore(now.value, now.selectionStart ?? 0)?.word === w.word) setCurrent({ word: w.word, list });
        });
      }, 120);
    },
    [on, convert, ref],
  );

  /** Puts a picked suggestion in place of the word being typed. */
  const pick = useCallback(
    (hindi: string) => {
      const el = ref.current;
      if (!el) return;
      const pos = el.selectionStart ?? el.value.length;
      const w = wordBefore(el.value, pos);
      if (w) {
        el.setRangeText(`${hindi} `, w.start, pos, "end");
        syncRef.current?.(el.value);
      }
      setCurrent(null);
      el.focus();
    },
    [ref],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!on) setCurrent(null);
  }, [on]);

  return { on, onInput, current, pick };
}

/* ---------- UI ---------- */

/** Keeps the text box focused when a button in the bar is pressed (the canvas editor closes on blur). */
const keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();

/** The "हिं Hindi typing" switch. */
export function HindiToggle({ className }: { className?: string }) {
  const on = useHindiEnabled();
  return (
    <button
      type="button"
      onPointerDown={keepFocus}
      onMouseDown={keepFocus}
      onClick={() => setHindiTyping(!on)}
      aria-pressed={on}
      title="Type in English letters and get Hindi (e.g. diwali → दिवाली)"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
        on ? "border-brand bg-brand text-white" : "border-line bg-white text-ink/70 hover:border-brand",
        className,
      )}
    >
      <span lang="hi" className="font-hindi">हिं</span> Hindi typing {on ? "on" : "off"}
    </button>
  );
}

/** Suggestions for the word being typed. */
export function HindiSuggestions({ current, pick, className }: { current: { word: string; list: string[] } | null; pick: (s: string) => void; className?: string }) {
  if (!current?.list.length) return null;
  return (
    <div role="listbox" aria-label="Hindi suggestions" className={cn("flex flex-wrap items-center gap-1", className)}>
      {current.list.map((s, i) => (
        <button
          key={s}
          type="button"
          role="option"
          aria-selected={i === 0}
          onPointerDown={keepFocus}
          onMouseDown={keepFocus}
          onClick={() => pick(s)}
          lang="hi"
          className={cn("rounded-lg px-2 py-1 font-hindi text-sm leading-tight", i === 0 ? "bg-brand text-white" : "bg-ink/5 text-ink hover:bg-ink/10")}
        >
          {s}
        </button>
      ))}
      <button type="button" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => pick(current.word)} className="rounded-lg px-2 py-1 text-xs text-muted hover:bg-ink/5">
        {current.word}
      </button>
    </div>
  );
}

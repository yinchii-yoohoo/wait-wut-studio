import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "../brand/brand";
import { finish, titleStyle, useLook } from "./look";
import { CaptionPos, Line, Timeline, Word } from "./timeline";

// Where captions sit. Chosen per line so they never cover the thing the
// 3D camera is looking at. All inside the platforms' safe area (owner feedback
// 5 Dec: text sat too close to the top): Reels covers about the top 270 px,
// TikTok about the bottom 320-480 px and the right 120 px.
export const SAFE = { top: 340, bottom: 1480, left: 70, right: 960 };
const POS_Y: Record<CaptionPos, number> = {
  top: SAFE.top,
  upper: 580,
  center: 860,
  seam: 992, // just under the middle line of a split picture
  lower: 1290,
};

const MAX_WORDS = 4;

// split a line into short pages, breaking after punctuation
const pagesOf = (words: Word[]) => {
  // clauses first (a page never runs across the end of a sentence), then each clause in even pages of up to MAX_WORDS,
  // so no word is left alone; names like "South Korea" stay on one page
  const clauses: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    cur.push(w);
    if (/[.!?…]$/.test(w.text) || (/[,:]$/.test(w.text) && cur.length >= 2)) {
      clauses.push(cur);
      cur = [];
    }
  }
  if (cur.length) clauses.push(cur);
  const pages: Word[][] = [];
  const cap = (w?: Word) => !!w && /^[A-Z][a-z]+/.test(w.text);
  for (const c of clauses) {
    let i = 0;
    while (i < c.length) {
      const left = c.length - i;
      let n = Math.ceil(left / Math.ceil(left / MAX_WORDS));
      if (n < left && n > 1 && i + n - 1 > 0 && cap(c[i + n - 1]) && cap(c[i + n])) n -= 1;
      pages.push(c.slice(i, i + n));
      i += n;
    }
  }
  return pages;
};

export const stroke = (px: number) => {
  const s: string[] = [];
  for (let a = 0; a < 16; a++) {
    const r = (a / 16) * Math.PI * 2;
    s.push(`${(Math.cos(r) * px).toFixed(1)}px ${(Math.sin(r) * px).toFixed(1)}px 0 ${C.midnight}`);
  }
  s.push(`0 10px 24px rgba(14,21,48,0.55)`);
  return s.join(",");
};
export const STROKE = stroke(7);

const bare = (s: string) => s.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");

/** v3 caption: exactly the hook title's style (one text style in the whole video, owner 22 Dec 2026), words fading in as
 *  they are said. The open "…" of a looping last line is for the voice only and is never shown. */
/** over shiny metal or other near-white pictures: the same letters with a denser dark halo, so white still reads (24 Dec) */
const HALO = "0 0 3px rgba(10,14,30,0.95), 0 0 9px rgba(10,14,30,0.9), 0 0 20px rgba(10,14,30,0.85), 0 0 34px rgba(10,14,30,0.8), 0 0 60px rgba(10,14,30,0.7)";
const TitlePage: React.FC<{ line: Line; page: Word[]; t: number; size: number; bright?: boolean }> = ({ line, page, t, size, bright }) => {
  const look = useLook();
  const emph = line.emph.flatMap((e) => e.split(" ")).map(bare);
  return (
    <div style={{ position: "absolute", top: POS_Y[line.pos], left: 1080 - SAFE.right, width: 2 * SAFE.right - 1080, ...titleStyle(look, size), ...(bright ? { textShadow: HALO } : null), textWrap: "balance" }}>
      {page.map((w, i) => {
        const k = Math.min(1, Math.max(0, (t - (w.start - 0.05)) / 0.12));
        return (
          <React.Fragment key={i}>
            <span style={{ opacity: k, color: emph.includes(bare(w.text)) ? C.orange : undefined }}>{w.text.replace(/(…|\.\.\.)$/, "")}</span>
            {i < page.length - 1 ? " " : ""}
          </React.Fragment>
        );
      })}
    </div>
  );
};

const CaptionPage: React.FC<{ line: Line; page: Word[]; t: number }> = ({ line, page, t }) => {
  const { fps } = useVideoConfig();
  const look = useLook();
  const pageStart = page[0].start;
  const enter = spring({ frame: Math.round((t - pageStart) * fps), fps, config: { damping: 14, stiffness: 220 } });
  return (
    <div
      style={{
        position: "absolute",
        top: POS_Y[line.pos],
        left: 70,
        right: 70,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        columnGap: 22,
        rowGap: 4,
        transform: `translateY(${(1 - enter) * 24}px)`,
        opacity: enter,
      }}
    >
      {page.map((w, i) => {
        const shown = t >= w.start - 0.04;
        const active = t >= w.start && t < w.end + 0.05;
        const pop = spring({ frame: Math.round((t - w.start) * fps), fps, config: { damping: 11, stiffness: 260 } });
        const emph = line.emph.includes(w.text);
        return (
          <span
            key={i}
            style={{
              fontFamily: look.textFont,
              fontWeight: look.bounce ? 700 : 600,
              fontSize: look.captionSize,
              lineHeight: 1.12,
              color: emph ? C.orange : look.bounce ? C.offWhite : "#FFFFFF",
              textShadow: look.name === "v1" ? STROKE : finish(look, look.captionStroke),
              opacity: shown ? (look.bounce ? 1 : Math.min(1, pop * 1.4)) : 0.0,
              display: "inline-block",
              transform: look.bounce
                ? `scale(${shown ? 0.85 + 0.15 * pop + (active ? 0.08 : 0) : 0.85}) translateY(${active ? -4 : 0}px)`
                : `translateY(${shown ? (1 - Math.min(1, pop)) * 6 : 6}px)`,
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

export const Captions: React.FC<{ timeline: Timeline; size?: number; bright?: string[] }> = ({ timeline, size, bright }) => {
  const look = useLook();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const line = timeline.lines.find((l) => l.captions && t >= l.start - 0.05 && t < l.end + 0.25);
  if (!line || !line.words.length) return null;
  const moved = line.captionAt;
  const pages = pagesOf(moved ? line.words.map((w, i) => ({ ...w, start: moved[i] ?? w.start })) : line.words);
  let page = pages[0];
  for (const p of pages) if (t >= p[0].start - 0.05) page = p;
  return (
    <AbsoluteFill>
      {look.name === "v3" ? <TitlePage line={line} page={page} t={t} size={size ?? look.captionSize} bright={bright?.includes(line.id)} /> : <CaptionPage line={line} page={page} t={t} />}
    </AbsoluteFill>
  );
};

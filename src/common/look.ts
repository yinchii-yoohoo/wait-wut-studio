// Style switch (owner, 13 Dec 2026): every new look is opt-in per job, so a video can always go back
// to the approved v1 look. Job file: "style": "v2". Missing = "v1" (exactly the old render).
// Full revert of the code: branch `pre-v2` on GitHub is main as it was before v2.
import React, { createContext, useContext } from "react";
import { stroke } from "./Captions";
import { FONT, FONT_TEXT, FONT_TITLE } from "../brand/brand";

export type LookName = "v1" | "v2" | "v3";

export type Look = {
  name: LookName;
  /** navy outline width for captions / hook / fact cards */
  captionStroke: number;
  hookStroke: number;
  factStroke: number;
  captionSize: number;
  /** pinned labels: "pill" (v1, filled navy pill) or "line" (v2, hairline leader + bare text) */
  labels: "pill" | "line";
  /** fonts and finish (v3 = premium documentary: no outline, soft shadow, calm word fades) */
  titleFont: string;
  textFont: string;
  /** null = the navy outline of the given stroke width; otherwise this text-shadow */
  shadow: string | null;
  /** caption words pop and bounce (v1/v2) or simply fade in (v3) */
  bounce: boolean;
  /** label text colour follows the accent (orange) or stays white */
  accentLabelText: boolean;
};

/** v3: ONE text style for the hook title and every caption (owner, 22 Dec 2026): same font, weight, size, spacing and
 *  shadow. 84 px keeps a 21-letter title line inside the safe area; a longer title shrinks the captions with it. */
export const TITLE_SIZE = 84;
export const titleSize = (lines: string[]) =>
  Math.max(66, Math.min(TITLE_SIZE, Math.floor(1780 / Math.max(1, ...lines.map((l) => l.replace(/[[\]]/g, "").length)))));
export const titleStyle = (look: Look, size: number): React.CSSProperties => ({
  fontFamily: look.titleFont,
  fontWeight: 700,
  fontSize: size,
  lineHeight: 1.06,
  letterSpacing: -2,
  color: "#FFFFFF",
  textShadow: look.shadow ?? undefined,
  textAlign: "center",
});

export const LOOKS: Record<LookName, Look> = {
  v1: { name: "v1", captionStroke: 7, hookStroke: 8, factStroke: 8, captionSize: 80, labels: "pill", titleFont: FONT, textFont: FONT, shadow: null, bounce: true, accentLabelText: true },
  // v2: thinner outlines, minimal labels (owner: "the frames are a bit too thick")
  v2: { name: "v2", captionStroke: 4, hookStroke: 5, factStroke: 5, captionSize: 76, labels: "line", titleFont: FONT, textFont: FONT, shadow: null, bounce: true, accentLabelText: true },
  // v3 (owner, 20 Dec 2026): premium documentary look. Inter Tight title, Inter text, no cartoon outline: a soft
  // shadow keeps it readable on any background. Same 3D world grade in every shot (GUIDEBOOK section 25).
  v3: {
    name: "v3", captionStroke: 0, hookStroke: 0, factStroke: 0, captionSize: TITLE_SIZE, labels: "line",
    titleFont: FONT_TITLE, textFont: FONT_TEXT,
    shadow: "0 2px 22px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.6), 0 1px 3px rgba(0,0,0,0.85)",
    bounce: false, accentLabelText: false,
  },
};

export const LookContext = createContext<Look>(LOOKS.v1);
export const useLook = () => useContext(LookContext);
export const lookOf = (name?: string): Look => (name === "v3" ? LOOKS.v3 : name === "v2" ? LOOKS.v2 : LOOKS.v1);
/** the text-shadow for a given outline width in this look */
export const finish = (look: Look, px: number) => look.shadow ?? outline(px);

/** the navy outline for a given width, cached */
const cache = new Map<number, string>();
export const outline = (px: number) => {
  if (!cache.has(px)) cache.set(px, stroke(px));
  return cache.get(px)!;
};

export const LookProvider: React.FC<{ name?: string; children: React.ReactNode }> = ({ name, children }) =>
  React.createElement(LookContext.Provider, { value: lookOf(name) }, children);

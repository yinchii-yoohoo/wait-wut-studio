// Style switch (owner, 13 Dec 2026): every new look is opt-in per job, so a video can always go back
// to the approved v1 look. Job file: "style": "v2". Missing = "v1" (exactly the old render).
// Full revert of the code: branch `pre-v2` on GitHub is main as it was before v2.
import React, { createContext, useContext } from "react";
import { stroke } from "./Captions";

export type LookName = "v1" | "v2";

export type Look = {
  name: LookName;
  /** navy outline width for captions / hook / fact cards */
  captionStroke: number;
  hookStroke: number;
  factStroke: number;
  captionSize: number;
  /** pinned labels: "pill" (v1, filled navy pill) or "line" (v2, hairline leader + bare text) */
  labels: "pill" | "line";
};

export const LOOKS: Record<LookName, Look> = {
  v1: { name: "v1", captionStroke: 7, hookStroke: 8, factStroke: 8, captionSize: 80, labels: "pill" },
  // v2: thinner outlines, minimal labels (owner: "the frames are a bit too thick")
  v2: { name: "v2", captionStroke: 4, hookStroke: 5, factStroke: 5, captionSize: 76, labels: "line" },
};

export const LookContext = createContext<Look>(LOOKS.v1);
export const useLook = () => useContext(LookContext);
export const lookOf = (name?: string): Look => (name === "v2" ? LOOKS.v2 : LOOKS.v1);

/** the navy outline for a given width, cached */
const cache = new Map<number, string>();
export const outline = (px: number) => {
  if (!cache.has(px)) cache.set(px, stroke(px));
  return cache.get(px)!;
};

export const LookProvider: React.FC<{ name?: string; children: React.ReactNode }> = ({ name, children }) =>
  React.createElement(LookContext.Provider, { value: lookOf(name) }, children);

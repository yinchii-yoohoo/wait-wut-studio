import { Easing, interpolate } from "remotion";

export type Word = { text: string; start: number; end: number };
export type CaptionPos = "top" | "upper" | "center" | "seam" | "lower";
export type Line = {
  id: string;
  say: string;
  start: number;
  end: number;
  pos: CaptionPos;
  captions: boolean;
  emph: string[];
  words: Word[];
  /** caption times moved by hand after listening (word index -> second); picture and sound keep `words` */
  captionAt?: Record<string, number>;
  // true for a stamp with no voice (the "Wait… Wut?!" sting on new jobs, from 11 Dec 2026)
  silent?: boolean;
};
export type Timeline = { seconds: number; lines: Line[] };

// start time (s) of a line by id; Infinity if missing so effects never fire
export const beatOf = (tl: Timeline, id: string) =>
  tl.lines.find((l) => l.id === id)?.start ?? Infinity;
export const endOf = (tl: Timeline, id: string) =>
  tl.lines.find((l) => l.id === id)?.end ?? Infinity;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const smooth = Easing.inOut(Easing.cubic);

// 0 -> 1 between two times, eased
export const prog = (t: number, a: number, b: number, easing = smooth) =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing });

// fade in at a, fade out at b
export const window01 = (t: number, a: number, b: number, fade = 0.3) =>
  Math.min(prog(t, a, a + fade), 1 - prog(t, b - fade, b));

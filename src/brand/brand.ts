import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// Wait Wut?! brand colours (from the Canva brand kit)
export const C = {
  midnight: "#0E1530",
  navy: "#13203F",
  orange: "#FF4F28",
  offWhite: "#F4F1EC",
  blush: "#FFE1D9",
};

// Video font: Fredoka (SIL Open Font License, free for commercial use).
// The logo font (TT Rounds Condensed) is Canva-licensed, so videos use this
// close rounded match and the logo itself comes in as an image.
export const FONT = "Fredoka";

// Premium look v3 (owner, 20 Dec 2026, option C "modern clean"): Inter Tight for the hook title, Inter for
// captions, labels and cards (both SIL Open Font License, from Fontsource; files in public/fonts).
export const FONT_TITLE = "Inter Tight";
export const FONT_TEXT = "Inter";

export const fontsLoaded = Promise.all([
  ...(["500", "600", "700"] as const).map((w) => loadFont({ family: FONT_TEXT, url: staticFile(`fonts/inter-latin-${w}-normal.woff2`), weight: w })),
  ...(["600", "700"] as const).map((w) => loadFont({ family: FONT_TITLE, url: staticFile(`fonts/inter-tight-latin-${w}-normal.woff2`), weight: w })),
  loadFont({
    family: FONT,
    url: staticFile("fonts/fredoka-latin-600-normal.woff2"),
    weight: "600",
  }),
  loadFont({
    family: FONT,
    url: staticFile("fonts/fredoka-latin-700-normal.woff2"),
    weight: "700",
  }),
]);

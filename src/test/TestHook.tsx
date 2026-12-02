import { Audio } from "@remotion/media";
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";
import { fontsLoaded } from "../brand/brand";
import { Overlay } from "./Overlay";
import { WindowScene } from "./WindowScene";

export type TestHookProps = {
  music: string | null;
  musicVolume?: number;
  sfx: string | null;
  voice?: string | null;
};

export const TestHook: React.FC<TestHookProps> = ({ music, musicVolume = 0.9, sfx, voice = null }) => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    fontsLoaded.then(() => continueRender(handle));
  }, [handle]);

  return (
    <AbsoluteFill>
      <WindowScene />
      <Overlay />
      {music ? <Audio src={staticFile(music)} volume={musicVolume} /> : null}
      {sfx ? <Audio src={staticFile(sfx)} volume={1} /> : null}
      {voice ? <Audio src={staticFile(voice)} volume={1} /> : null}
    </AbsoluteFill>
  );
};

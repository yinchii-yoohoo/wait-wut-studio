import { Composition } from "remotion";
import { TestHook } from "./test/TestHook";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TestHook"
        component={TestHook}
        durationInFrames={300}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ music: null, musicVolume: 0.9, sfx: null, voice: null }}
      />
    </>
  );
};

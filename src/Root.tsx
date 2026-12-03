import { Composition } from "remotion";
import { PlaneWindow, planeWindowMetadata } from "./plane/PlaneWindow";
import defaultTimeline from "./plane/default-timeline.json";
import { Timeline } from "./common/timeline";
import { TestHook } from "./test/TestHook";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="PlaneWindow"
        component={PlaneWindow}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={planeWindowMetadata}
        defaultProps={{
          timeline: defaultTimeline as Timeline,
          music: null,
          musicVolume: 0.3,
          sfx: null,
          voice: null,
        }}
      />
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

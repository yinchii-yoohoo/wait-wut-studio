import { Composition } from "remotion";
import { PlaneWindow, planeWindowMetadata } from "./plane/PlaneWindow";
import defaultTimeline from "./plane/default-timeline.json";
import { Timeline } from "./common/timeline";
import { TestHook } from "./test/TestHook";
import { StyleTest } from "./style/StyleTest";
import { ExplainerProps, metadataFromTimeline } from "./common/Explainer";
import { FuelArrow } from "./fuel/FuelArrow";
import fuelTimeline from "./fuel/default-timeline.json";
import { WoodenMouse } from "./mouse/WoodenMouse";
import mouseTimeline from "./mouse/default-timeline.json";
import { Lego1958 } from "./lego/Lego1958";
import legoTimeline from "./lego/default-timeline.json";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="StyleTest" component={StyleTest} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ look: "light" as "light" | "holo" }} />
      <Composition
        id="FuelArrow"
        component={FuelArrow}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: fuelTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="WoodenMouse"
        component={WoodenMouse}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: mouseTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="Lego1958"
        component={Lego1958}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: legoTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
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

import { HeadrestClip } from "./headrest/Headrest";
import headrestTimeline from "./headrest/default-timeline.json";
import { AbsBrakesClip } from "./abs/AbsBrakes";
import { RunwayGroovesClip } from "./runway/RunwayGrooves";
import runwayTimeline from "./runway/default-timeline.json";
import absTimeline from "./abs/default-timeline.json";
import { AbsTest, DriverTest as AbsDriverTest, StreetTest } from "./abs/AbsTest";
import { PlaneTyresFlatClip } from "./planetyre/PlaneTyresFlat";
import planeTyresTimeline from "./planetyre/default-timeline.json";
import { JetTest, TyreTest } from "./planetyre/TyreTest";
import { Composition, Still } from "remotion";
import { PlaneWindowCover } from "./plane2/Cover";
import { FuelArrowCover } from "./fuel2/Cover";
import { Lego2 } from "./lego2/Lego2";
import { Lego2Cover } from "./lego2/Cover";
import { Ashtray } from "./ashtray/Ashtray";
import { AshtrayCover } from "./ashtray/Cover";
import ashtrayTimeline from "./ashtray/default-timeline.json";
import { FirstBug } from "./bug/FirstBug";
import { FirstBugCover } from "./bug/Cover";
import bugTimeline from "./bug/default-timeline.json";
import { TrafficLight } from "./traffic/TrafficLight";
import trafficTimeline from "./traffic/default-timeline.json";
import { PowerSymbol } from "./power/PowerSymbol";
import { BmwFacts } from "./bmw/BmwFacts";
import { CabinLights } from "./cabin/CabinLights";
import cabinTimeline from "./cabin/default-timeline.json";
import { CabinLights2 } from "./cabin/CabinLights2";
import { CabinLights3 } from "./cabin/CabinLights3";
import { FirstCamera } from "./camera/FirstCamera";
import { VolvoBelt } from "./volvo/VolvoBelt";
import { ReverseThrustClip } from "./reverse/ReverseThrust";
import reverseTimeline from "./reverse/default-timeline.json";
import { EngineTest } from "./reverse/EngineTest";
import { HeadrestTest } from "./headrest/HeadrestTest";
import { OxygenMasks } from "./oxygen/OxygenMasks";
import { GlideTest } from "./glide/GlideTest";
import { WorldTest } from "./glide/WorldTest";
import { GameBoyTest } from "./gameboy/GameBoyTest";
import { GameBoyFacts } from "./gameboy/GameBoyFacts";
import { TyreBirthday } from "./tyre/TyreBirthday";
import { SeatbeltLockClip } from "./belt/SeatbeltLock";
import seatbeltTimeline from "./belt/default-timeline.json";
import { DummyTest } from "./belt/DummyTest";
import { SetTest } from "./belt/SetTest";
import { ReelTest } from "./belt/ReelTest";
import { DriverTest } from "./tyre/DriverTest";
import { DerailTest } from "./train/DerailTest";
import { TrainWheelsClip } from "./train/TrainWheels";
import trainWheelsTimeline from "./train/default-timeline.json";
import { DoorTest } from "./planedoor/DoorTest";
import { PlaneDoorClip } from "./planedoor/PlaneDoor";
import planeDoorTimeline from "./planedoor/default-timeline.json";
import tyreTimeline from "./tyre/default-timeline.json";
import { OrbitTest } from "./gameboy/OrbitTest";
import gameboyTimeline from "./gameboy/default-timeline.json";
import { EnginesOutGlide } from "./glide/EnginesOutGlide";
import glideTimeline from "./glide/default-timeline.json";
import oxygenTimeline from "./oxygen/default-timeline.json";
import volvoTimeline from "./volvo/default-timeline.json";
import cameraTimeline from "./camera/default-timeline.json";
import cabinTimeline3 from "./cabin/default-timeline-v3.json";
import { WindscreenDots } from "./dots/WindscreenDots";
import { Lightning } from "./lightning/Lightning";
import lightningTimeline from "./lightning/default-timeline.json";
import dotsTimeline from "./dots/default-timeline.json";
import cabin2Timeline from "./cabin/default-timeline-v2.json";
import bmwTimeline from "./bmw/default-timeline.json";
import powerTimeline from "./power/default-timeline.json";
import lego2Timeline from "./lego2/default-timeline.json";
import { FuelArrow2 } from "./fuel2/FuelArrow2";
import fuel2Timeline from "./fuel2/default-timeline.json";
import { PlaneWindow, planeWindowMetadata } from "./plane/PlaneWindow";
import defaultTimeline from "./plane/default-timeline.json";
import { Timeline } from "./common/timeline";
import { TestHook } from "./test/TestHook";
import { DEMO_TIMELINE, ExplodeDemo } from "./test/ExplodeDemo";
import { PeopleTest } from "./test/PeopleTest";
import { StyleTest } from "./style/StyleTest";
import { AirlinerTest } from "./style/AirlinerTest";
import { AirplaneTest } from "./style/AirplaneTest";
import { HatchbackTest } from "./style/HatchbackTest";
import { VictorianTest } from "./style/VictorianTest";
import { PlaneWindow2 } from "./plane2/PlaneWindow2";
import plane2Timeline from "./plane2/default-timeline.json";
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
      <Composition id="DerailTest" component={DerailTest} width={1080} height={1920} fps={30} durationInFrames={150} />
      <Composition
        id="PlaneWindow2"
        component={PlaneWindow2}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: plane2Timeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="FuelArrow2"
        component={FuelArrow2}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: fuel2Timeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="Lego2"
        component={Lego2}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: lego2Timeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="Lightning"
        component={Lightning}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: lightningTimeline as Timeline, music: null, musicVolume: 0.35, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="WindscreenDots"
        component={WindscreenDots}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: dotsTimeline as Timeline, music: null, musicVolume: 0.35, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="EnginesOutGlide"
        component={EnginesOutGlide}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: glideTimeline as Timeline, music: null, musicVolume: 0.35, sfx: null, voice: null, style: "v2" } satisfies ExplainerProps}
      />
      <Composition id="GlideTest" component={GlideTest} durationInFrames={4} fps={30} width={1080} height={1920} />
      <Composition id="WorldTest" component={WorldTest} durationInFrames={5} fps={30} width={1080} height={1920} />
      <Composition id="GameBoyFacts" component={GameBoyFacts} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: gameboyTimeline as Timeline, music: null, sfx: null, voice: null, style: "v2" }} />
      <Composition id="AbsDriverTest" component={AbsDriverTest} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="StreetTest" component={StreetTest} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="Headrest" component={HeadrestClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: headrestTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="RunwayGrooves" component={RunwayGroovesClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: runwayTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="AbsBrakes" component={AbsBrakesClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: absTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="AbsTest" component={AbsTest} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="PlaneTyresFlat" component={PlaneTyresFlatClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: planeTyresTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="SeatbeltLock" component={SeatbeltLockClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: seatbeltTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="TrainWheels" component={TrainWheelsClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: trainWheelsTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="PlaneDoor" component={PlaneDoorClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: planeDoorTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="TyreBirthday" component={TyreBirthday} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: tyreTimeline as Timeline, music: null, sfx: null, voice: null, style: "v2" }} />
      <Composition id="OrbitTest" component={OrbitTest} durationInFrames={3} fps={30} width={1080} height={1920} />
      <Composition id="GameBoyTest" component={GameBoyTest} durationInFrames={4} fps={30} width={1080} height={1920} />
      <Composition
        id="OxygenMasks"
        component={OxygenMasks}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: oxygenTimeline as Timeline, music: null, musicVolume: 0.35, sfx: null, voice: null, style: "v2" } satisfies ExplainerProps}
      />
      <Composition
        id="VolvoBelt"
        component={VolvoBelt}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: volvoTimeline as Timeline, music: null, musicVolume: 0.35, sfx: null, voice: null, style: "v2" } satisfies ExplainerProps}
      />
      <Composition
        id="FirstCamera"
        component={FirstCamera}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: cameraTimeline as Timeline, music: null, musicVolume: 0.35, sfx: null, voice: null, style: "v2" } satisfies ExplainerProps}
      />
      <Composition
        id="CabinLights3"
        component={CabinLights3}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: cabinTimeline3 as Timeline, music: null, musicVolume: 0.35, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="CabinLights2"
        component={CabinLights2}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: cabin2Timeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="CabinLights"
        component={CabinLights}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: cabinTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="Ashtray"
        component={Ashtray}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: ashtrayTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="FirstBug"
        component={FirstBug}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: bugTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="TrafficLight"
        component={TrafficLight}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: trafficTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="PowerSymbol"
        component={PowerSymbol}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: powerTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Composition
        id="BmwFacts"
        component={BmwFacts}
        durationInFrames={1200}
        fps={30}
        width={1080}
        height={1920}
        calculateMetadata={metadataFromTimeline}
        defaultProps={{ timeline: bmwTimeline as Timeline, music: null, musicVolume: 0.3, sfx: null, voice: null } satisfies ExplainerProps}
      />
      <Still id="PlaneWindowCover" component={PlaneWindowCover} width={1080} height={1920} />
      <Still id="FuelArrowCover" component={FuelArrowCover} width={1080} height={1920} />
      <Still id="Lego2Cover" component={Lego2Cover} width={1080} height={1920} />
      <Still id="FirstBugCover" component={FirstBugCover} width={1080} height={1920} />
      <Still id="AshtrayCover" component={AshtrayCover} width={1080} height={1920} />
      <Composition
        id="ExplodeDemo"
        component={ExplodeDemo}
        durationInFrames={Math.ceil(DEMO_TIMELINE.seconds * 30)}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ timeline: DEMO_TIMELINE, music: null, musicVolume: 0.3, sfx: null, voice: null, style: "v2" }}
      />
      <Composition id="PeopleTest" component={PeopleTest} durationInFrames={150} fps={30} width={1080} height={1920} />
      <Composition id="AirlinerTest" component={AirlinerTest} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ view: 0 }} />
      <Composition id="AirplaneTest" component={AirplaneTest} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ view: 0 }} />
      <Composition id="VictorianTest" component={VictorianTest} durationInFrames={64} fps={30} width={1080} height={1920} defaultProps={{ view: 0 }} />
      <Composition id="DoorTest" component={DoorTest} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="ReelTest" component={ReelTest} durationInFrames={8} fps={30} width={1080} height={1920} />
      <Composition id="ReverseThrust" component={ReverseThrustClip} calculateMetadata={metadataFromTimeline} fps={30} width={1080} height={1920} defaultProps={{ timeline: reverseTimeline as Timeline, music: null, sfx: null, voice: null, style: "v3" }} />
      <Composition id="EngineTest" component={EngineTest} durationInFrames={40} fps={30} width={1080} height={1920} />
      <Composition id="HeadrestTest" component={HeadrestTest} durationInFrames={12} fps={30} width={1080} height={1920} />
      <Composition id="BeltSet" component={SetTest} durationInFrames={9} fps={30} width={1080} height={1920} />
      <Composition id="DummyTest" component={DummyTest} durationInFrames={30} fps={30} width={1080} height={1920} />
      <Composition id="DriverTest" component={DriverTest} durationInFrames={60} fps={30} width={1080} height={1920} defaultProps={{ view: 0 }} />
      <Composition id="PlaneJetTest" component={JetTest} durationInFrames={12} fps={30} width={1080} height={1920} />
      <Composition id="PlaneTyreTest" component={TyreTest} durationInFrames={12} fps={30} width={1080} height={1920} />
      <Composition id="HatchbackTest" component={HatchbackTest} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ view: 0 }} />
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

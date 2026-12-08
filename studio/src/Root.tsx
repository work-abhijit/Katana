import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { EiffelShort, EIFFEL_FRAMES } from "./videos/eiffel/Eiffel";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <MyComposition />
      <Composition
        id="BridgeShort"
        component={BridgeShort}
        durationInFrames={BRIDGE_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="EiffelShort"
        component={EiffelShort}
        durationInFrames={EIFFEL_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};

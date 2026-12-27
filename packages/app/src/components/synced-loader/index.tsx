import { useEffect } from "react";
import { Animated, Platform, View } from "react-native";
import { useIndicatorMotion } from "@/components/indicator-motion";
import { sharedIndicatorClock } from "@/components/indicator-motion/clock";
import { INDICATOR_STEP_MS, getIndicatorSteps } from "@/components/indicator-motion/steps";
import { type SyncedLoaderProps, useSyncedLoaderLayout } from "./layout";
import {
  SYNCED_LOADER_DOT_COUNT,
  SYNCED_LOADER_DURATION_MS,
  SYNCED_LOADER_RESTING_STEP,
  getSyncedLoaderDotOpacity,
} from "./state";
import { createSyncedLoaderStepTicker } from "./step-ticker";

const DOTS = Array.from({ length: SYNCED_LOADER_DOT_COUNT }, (_, dot) => dot);
const STEPS = DOTS;

// The step every loader in the app is on. It lives in the native animation driver: setting it
// updates the dots on the UI thread without a React render or a shadow tree commit.
const step = new Animated.Value(SYNCED_LOADER_RESTING_STEP, { useNativeDriver: true });
const ticker = createSyncedLoaderStepTicker((nextStep) => step.setValue(nextStep));

// On Android the loader rides the ring's clock instead. A step of its own there costs a frame the
// ring would not have drawn, and it would keep its speed when the ring calms down. On the ring's
// steps the dots can also fade from one step into the next for free.
const RIDES_CLOCK = Platform.OS === "android";
const FADE_STEPS = getIndicatorSteps(SYNCED_LOADER_DURATION_MS);
const FADE_PERIOD_MS = FADE_STEPS * INDICATOR_STEP_MS;

const pace = RIDES_CLOCK ? sharedIndicatorClock : ticker;

function blink(dot: number) {
  const opacities = STEPS.map((atStep) => getSyncedLoaderDotOpacity(atStep, dot));
  if (!RIDES_CLOCK) return step.interpolate({ inputRange: STEPS, outputRange: opacities });
  return sharedIndicatorClock.cycle(FADE_PERIOD_MS, { steps: FADE_STEPS }).interpolate({
    inputRange: [...STEPS, STEPS.length].map((at) => (at * FADE_PERIOD_MS) / STEPS.length),
    outputRange: [...opacities, opacities[0]],
  });
}

const blinking = DOTS.map((dot) => ({ opacity: blink(dot) }));

const resting = DOTS.map((dot) => ({
  opacity: getSyncedLoaderDotOpacity(SYNCED_LOADER_RESTING_STEP, dot),
}));

/**
 * Native loader. On iOS the step changes six times a cycle, so a timer wakes the JS thread six times
 * a cycle and hands the step to the native animation driver. No frame callback runs between steps.
 */
export function SyncedLoader(props: SyncedLoaderProps) {
  const layout = useSyncedLoaderLayout(props);
  const motion = useIndicatorMotion();
  const dots = motion === "resting" ? resting : blinking;
  const moving = motion === "moving";

  useEffect(() => {
    if (!moving) return;
    return pace.run();
  }, [moving]);

  return (
    <View style={layout.container} testID="synced-loader">
      <View style={layout.grid}>
        {DOTS.map((dot) => (
          <Animated.View
            key={dot}
            style={[layout.dots[dot], dots[dot]]}
            testID="synced-loader-dot"
          />
        ))}
      </View>
    </View>
  );
}

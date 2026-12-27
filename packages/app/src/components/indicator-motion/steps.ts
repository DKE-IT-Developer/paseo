import { Platform } from "react-native";
import {
  SYNCED_LOADER_DOT_COUNT,
  SYNCED_LOADER_DURATION_MS,
} from "@/components/synced-loader/state";

/**
 * Android moves its indicators six times a second instead of thirty. Every step there composes and
 * presents the whole window again, and a desktop-sized window (Samsung DeX) pays for that even
 * behind another window: 33 frames a second held 75% of a core in the app and 60 to 72% in
 * SurfaceFlinger on a Galaxy Tab S8+ for as long as an agent ran.
 */
export const HAS_COARSE_STEPS = Platform.OS === "android";

/**
 * How long a stepped indicator holds each position: thirty positions a second.
 *
 * A window is drawn again every time something in it moves, and two indicators only share a frame
 * when their steps turn over at the same instant. Every stepped indicator moves on this one grid,
 * counted from the same origin, so a ring and a shimmer on screen together still cost thirty frames
 * a second.
 */
export const INDICATOR_STEP_MS = HAS_COARSE_STEPS
  ? // The loader's own step, so that all three indicators change on the same frames.
    SYNCED_LOADER_DURATION_MS / SYNCED_LOADER_DOT_COUNT
  : 1000 / 30;

/** The whole number of indicator steps closest to `periodMs`, and never fewer than one. */
export function getIndicatorSteps(periodMs: number): number {
  return Math.max(1, Math.round(periodMs / INDICATOR_STEP_MS));
}

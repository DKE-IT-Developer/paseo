import { useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import { subscribeNativeUserActivity } from "@/hooks/native-user-activity";

/** How long after the last touch or keystroke the indicators calm down. */
export const CALM_AFTER_MS = 10_000;

/**
 * Whether the running indicators may move calmly: nobody has used the app for a while, or another
 * window has the focus.
 */
export function createIndicatorPace() {
  let calm = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  function set(next: boolean) {
    if (next === calm) return;
    calm = next;
    for (const listener of listeners) listener();
  }

  return {
    isCalm: () => calm,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    used() {
      clearTimeout(timer);
      timer = setTimeout(set, CALM_AFTER_MS, true);
      set(false);
    },
    leave() {
      clearTimeout(timer);
      set(true);
    },
  };
}

/** Every indicator's pace. It only ever calms down on Android; see docs/running-indicators.md. */
export const indicatorPace = createIndicatorPace();

if (Platform.OS === "android") {
  subscribeNativeUserActivity(indicatorPace.used);
  AppState.addEventListener("focus", indicatorPace.used);
  AppState.addEventListener("blur", indicatorPace.leave);
  indicatorPace.used();
}

export function useIndicatorCalm(): boolean {
  return useSyncExternalStore(indicatorPace.subscribe, indicatorPace.isCalm, indicatorPace.isCalm);
}

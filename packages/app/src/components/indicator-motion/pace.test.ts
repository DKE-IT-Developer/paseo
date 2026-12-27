import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CALM_AFTER_MS, createIndicatorPace } from "./pace";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function recorded() {
  const changes: boolean[] = [];
  const pace = createIndicatorPace();
  pace.subscribe(() => changes.push(pace.isCalm()));
  return { changes, pace };
}

test("calms down once nobody has used the app for a while, and not before", () => {
  const { changes, pace } = recorded();
  pace.used();
  vi.advanceTimersByTime(CALM_AFTER_MS - 1);
  pace.used();
  vi.advanceTimersByTime(CALM_AFTER_MS - 1);
  expect(changes).toEqual([]);

  vi.advanceTimersByTime(1);
  expect(changes).toEqual([true]);
  pace.used();
  expect(changes).toEqual([true, false]);
});

test("calms down at once when another window takes the focus", () => {
  const { changes, pace } = recorded();
  pace.used();
  pace.leave();
  expect(changes).toEqual([true]);

  vi.advanceTimersByTime(CALM_AFTER_MS);
  expect(changes).toEqual([true]);
});

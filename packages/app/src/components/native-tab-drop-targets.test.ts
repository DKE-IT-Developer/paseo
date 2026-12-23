import { describe, expect, it } from "vitest";
import {
  createNativeTabDropTargets,
  type DropTargetRect,
  type NativeDropTarget,
} from "./native-tab-drop-targets";

const TAB = { kind: "workspace-tab", paneId: "a", tabId: "1" };
const LEFT_PANE = { kind: "split-pane-drop", paneId: "a" };
const RIGHT_PANE = { kind: "split-pane-drop", paneId: "b" };

function target(data: object, rect: DropTargetRect): NativeDropTarget {
  return { data, measure: (report) => report(rect) };
}

function setup() {
  const calls: unknown[][] = [];
  const drag = createNativeTabDropTargets({
    start: (data) => calls.push(["start", data]),
    hover: (over) => calls.push(["hover", over]),
    release: (over, rects) => calls.push(["release", over, rects]),
    cancel: () => calls.push(["cancel"]),
  });
  return { calls, drag, last: () => calls[calls.length - 1] };
}

const LEFT_RECT = { left: 0, top: 50, width: 400, height: 700 };
const RIGHT_RECT = { left: 401, top: 50, width: 400, height: 700 };

describe("createNativeTabDropTargets", () => {
  it("hands the target under the finger to the session, with both rects", () => {
    const { drag, last } = setup();
    drag.register(target(LEFT_PANE, LEFT_RECT));
    drag.register(target(RIGHT_PANE, RIGHT_RECT));

    drag.start(TAB, { x: 10, y: 10 });
    expect(last()).toEqual(["hover", undefined]);
    drag.move({ x: 700, y: 300 });
    expect(last()).toEqual(["hover", RIGHT_PANE]);
    drag.release({ x: 100, y: 300 });
    expect(last()).toEqual([
      "release",
      LEFT_PANE,
      { activeRect: { left: 100, top: 300, width: 0, height: 0 }, overRect: LEFT_RECT },
    ]);
  });

  it("takes a target that mounts during the drag, as a pane's drop zone does", () => {
    const { drag, last } = setup();
    drag.start(TAB, { x: 100, y: 300 });
    drag.register(target(LEFT_PANE, LEFT_RECT));
    expect(last()).toEqual(["hover", LEFT_PANE]);
  });

  it("cancels a drop outside every target, and forgets an unmounted one", () => {
    const { drag, last } = setup();
    const unregister = drag.register(target(LEFT_PANE, LEFT_RECT));
    drag.start(TAB, { x: 100, y: 300 });
    unregister();
    drag.release({ x: 100, y: 300 });
    expect(last()).toEqual(["cancel"]);
  });

  it("skips a tab scrolled out of its own strip and takes the one shown there", () => {
    const { drag, last } = setup();
    const hidden = { kind: "workspace-tab", paneId: "a", tabId: "9" };
    const shown = { kind: "workspace-tab", paneId: "b", tabId: "2" };
    drag.register(target(hidden, { left: 420, top: 0, width: 100, height: 40 }));
    drag.register(target(shown, { left: 405, top: 0, width: 100, height: 40 }));
    drag.start(TAB, { x: 10, y: 10 });
    drag.register(target(LEFT_PANE, LEFT_RECT));
    drag.register(target(RIGHT_PANE, RIGHT_RECT));
    drag.move({ x: 450, y: 20 });
    expect(last()).toEqual(["hover", shown]);
  });

  it("ignores moves and measurements after the drag ends", () => {
    const { calls, drag } = setup();
    let report: (rect: DropTargetRect) => void = () => {};
    drag.register({ data: LEFT_PANE, measure: (then) => (report = then) });
    drag.start(TAB, { x: 100, y: 300 });
    drag.cancel();
    const settled = calls.length;
    report(LEFT_RECT);
    drag.move({ x: 100, y: 301 });
    drag.release({ x: 100, y: 301 });
    expect(calls).toHaveLength(settled);
  });
});

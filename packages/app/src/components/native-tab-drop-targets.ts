import type { WorkspaceTabDragSession } from "./workspace-tab-drag-session";

export interface DragPoint {
  x: number;
  y: number;
}

export interface DropTargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A view that takes tab drops. It names itself with `data` and measures itself when asked. */
export interface NativeDropTarget {
  data: object;
  measure: (report: (rect: DropTargetRect) => void) => void;
}

function contains(rect: DropTargetRect, point: DragPoint): boolean {
  return (
    point.x >= rect.left &&
    point.x <= rect.left + rect.width &&
    point.y >= rect.top &&
    point.y <= rect.top + rect.height
  );
}

/**
 * Finds the drop target under a finger. A gesture reports only where the finger is, so the targets
 * are measured when a drag starts, and one that mounts during the drag when it registers. All
 * points and rects share one coordinate space.
 */
export function createNativeTabDropTargets(
  session: Pick<WorkspaceTabDragSession, "start" | "hover" | "release" | "cancel">,
) {
  const targets = new Map<NativeDropTarget, DropTargetRect | null>();
  let finger: DragPoint | null = null;

  /** An overflowing strip measures its hidden tabs past its pane, on top of the next pane's strip. */
  function isScrolledOut(data: object, point: DragPoint): boolean {
    if (Reflect.get(data, "kind") !== "workspace-tab") return false;
    for (const [{ data: pane }, rect] of targets) {
      if (!rect || Reflect.get(pane, "kind") !== "split-pane-drop") continue;
      if (Reflect.get(pane, "paneId") !== Reflect.get(data, "paneId")) continue;
      return point.x < rect.left || point.x > rect.left + rect.width;
    }
    return false;
  }

  function hitAt(point: DragPoint) {
    for (const [target, overRect] of targets) {
      if (overRect && contains(overRect, point) && !isScrolledOut(target.data, point)) {
        const activeRect = { left: point.x, top: point.y, width: 0, height: 0 };
        return { data: target.data, rects: { activeRect, overRect } };
      }
    }
    return null;
  }

  function hover(point: DragPoint) {
    const hit = hitAt(point);
    session.hover(hit?.data, hit?.rects ?? null);
  }

  function measure(target: NativeDropTarget) {
    targets.set(target, null);
    target.measure((rect) => {
      if (!finger || !targets.has(target)) return;
      targets.set(target, rect);
      hover(finger);
    });
  }

  return {
    register(target: NativeDropTarget): () => void {
      targets.set(target, null);
      if (finger) measure(target);
      return () => {
        targets.delete(target);
      };
    },
    start(data: object, point: DragPoint): void {
      finger = point;
      session.start(data);
      for (const target of targets.keys()) measure(target);
    },
    move(point: DragPoint): void {
      if (!finger) return;
      finger = point;
      hover(point);
    },
    release(point: DragPoint): void {
      if (!finger) return;
      finger = null;
      const hit = hitAt(point);
      if (hit) session.release(hit.data, hit.rects);
      else session.cancel();
    },
    cancel(): void {
      if (!finger) return;
      finger = null;
      session.cancel();
    },
  };
}

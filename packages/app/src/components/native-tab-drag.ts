import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import type { GestureResponderEvent, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Gesture, PointerType } from "react-native-gesture-handler";
import { useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { createDragHold, TAB_MENU_HOLD_MS } from "./drag-reorder/drag-hold";
import type { createNativeTabDropTargets, DragPoint } from "./native-tab-drop-targets";

/** How long a finger holds a tab before moving it drags the tab instead of scrolling the strip. */
const DRAG_HOLD_MS = 200;
const DRAG_SLOP_PX = 5;

export interface NativeTabDrag {
  targets: ReturnType<typeof createNativeTabDropTargets>;
  /** Where the finger is, for the chip that follows it. */
  finger: SharedValue<DragPoint>;
}

export const NativeTabDragContext = createContext<NativeTabDrag | null>(null);

function touchPoint(event: GestureResponderEvent): DragPoint {
  return { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
}

/**
 * Lets a tab be dragged, carrying `data`: with a finger after a short hold, with a mouse at once.
 * Put `gesture` on the tab's detector and `holdProps` on its view.
 */
export function useNativeTabDragSource(data: object | undefined) {
  const drag = useContext(NativeTabDragContext);
  const fallbackFinger = useSharedValue<DragPoint>({ x: 0, y: 0 });
  const finger = drag?.finger ?? fallbackFinger;
  const pressed = useSharedValue({ x: 0, y: 0, at: 0 });
  const armed = useSharedValue(false);
  const dragging = useSharedValue(false);
  const targets = drag?.targets;

  const hold = useMemo(
    () =>
      createDragHold({
        delayMs: DRAG_HOLD_MS,
        slopPx: DRAG_SLOP_PX,
        onArm: () => {
          armed.value = true;
          void Haptics.selectionAsync().catch(() => {});
        },
      }),
    [armed],
  );
  useEffect(() => () => hold.cancel(), [hold]);

  const start = useCallback(
    (x: number, y: number) => {
      if (data) targets?.start(data, { x, y });
    },
    [data, targets],
  );
  const move = useCallback((x: number, y: number) => targets?.move({ x, y }), [targets]);
  const end = useCallback(
    (x: number, y: number, success: boolean) => {
      if (success) targets?.release({ x, y });
      else targets?.cancel();
    },
    [targets],
  );

  const enabled = targets !== undefined && data !== undefined;
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .maxPointers(1)
        .manualActivation(true)
        .onTouchesDown((event) => {
          const touch = event.allTouches[0];
          if (touch) pressed.value = { x: touch.absoluteX, y: touch.absoluteY, at: Date.now() };
        })
        .onTouchesMove((event, manager) => {
          const touch = event.allTouches[0];
          if (!touch || dragging.value) return;
          const from = pressed.value;
          if (Math.hypot(touch.absoluteX - from.x, touch.absoluteY - from.y) <= DRAG_SLOP_PX)
            return;
          const byMouse = event.pointerType === PointerType.MOUSE;
          const menuIsOpen = Date.now() - from.at >= TAB_MENU_HOLD_MS;
          if (!menuIsOpen && (byMouse || armed.value)) manager.activate();
          else manager.fail();
        })
        .onStart((event) => {
          dragging.value = true;
          finger.value = { x: event.absoluteX, y: event.absoluteY };
          scheduleOnRN(start, event.absoluteX, event.absoluteY);
        })
        .onUpdate((event) => {
          finger.value = { x: event.absoluteX, y: event.absoluteY };
          scheduleOnRN(move, event.absoluteX, event.absoluteY);
        })
        .onFinalize((event, success) => {
          armed.value = false;
          if (!dragging.value) return;
          dragging.value = false;
          scheduleOnRN(end, event.absoluteX, event.absoluteY, success);
        }),
    [armed, dragging, enabled, end, finger, move, pressed, start],
  );

  const holdProps = useMemo(
    () => ({
      onTouchStart: (event: GestureResponderEvent) => hold.begin(touchPoint(event)),
      onTouchMove: (event: GestureResponderEvent) => hold.move(touchPoint(event)),
      onTouchEnd: () => hold.cancel(),
      onTouchCancel: () => hold.cancel(),
    }),
    [hold],
  );
  return { gesture, holdProps };
}

/** Lets a view take tab drops, naming itself with `data`. Returns the ref to put on it. */
export function useNativeTabDropTarget(data: object | undefined) {
  const targets = useContext(NativeTabDragContext)?.targets;
  const ref = useRef<View | null>(null);
  useEffect(() => {
    if (!targets || !data) return undefined;
    return targets.register({
      data,
      measure: (report) =>
        ref.current?.measure((_x, _y, width, height, left, top) =>
          report({ left, top, width, height }),
        ),
    });
  }, [data, targets]);
  return ref;
}

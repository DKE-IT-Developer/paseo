import { useCallback, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Portal } from "@gorhom/portal";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useFloatingPanelPortalHostName } from "@/components/ui/floating-panel-portal";
import { NativeTabDragContext, type NativeTabDrag } from "./native-tab-drag";
import { createNativeTabDropTargets } from "./native-tab-drop-targets";
import { WorkspaceTabDragContext } from "./workspace-tab-drag-context";
import { WorkspaceTabDragGhost } from "./workspace-tab-drag-ghost";
import type { WorkspaceTabDragScope as WebScope } from "./workspace-tab-drag-scope.web";
import { useWorkspaceTabDragSession } from "./workspace-tab-drag-session";

/** Holds the chip clear of the finger that drags it. */
const GHOST_OFFSET = { x: 12, y: -44 };

export function WorkspaceTabDragScope({ children, ...input }: ComponentProps<typeof WebScope>) {
  const { context, session } = useWorkspaceTabDragSession(input);
  const { workspace, uiTabs } = input;
  const { activeDragTabId } = context;
  const portalHostName = useFloatingPanelPortalHostName();
  const [targets] = useState(() => createNativeTabDropTargets(session));
  const finger = useSharedValue({ x: 0, y: 0 });
  const drag = useMemo(() => ({ targets, finger }), [targets, finger]);

  return (
    <NativeTabDragContext value={drag}>
      <WorkspaceTabDragContext value={context}>{children}</WorkspaceTabDragContext>
      {activeDragTabId ? (
        <Portal hostName={portalHostName}>
          <FingerFollower finger={finger}>
            <WorkspaceTabDragGhost tabId={activeDragTabId} uiTabs={uiTabs} workspace={workspace} />
          </FingerFollower>
        </Portal>
      ) : null}
    </NativeTabDragContext>
  );
}

function FingerFollower({
  finger,
  children,
}: {
  finger: NativeTabDrag["finger"];
  children: ReactNode;
}) {
  const layerRef = useRef<View>(null);
  // The portal host starts wherever the layout puts it, so its own origin comes back out.
  const origin = useSharedValue<{ x: number; y: number } | null>(null);
  const layerWidth = useSharedValue(0);
  const chipWidth = useSharedValue(0);
  const measureLayer = useCallback(
    (event: LayoutChangeEvent) => {
      layerWidth.value = event.nativeEvent.layout.width;
      layerRef.current?.measure((_x, _y, _width, _height, x, y) => {
        origin.value = { x, y };
      });
    },
    [layerWidth, origin],
  );
  const measureChip = useCallback(
    (event: LayoutChangeEvent) => {
      chipWidth.value = event.nativeEvent.layout.width;
    },
    [chipWidth],
  );
  const followStyle = useAnimatedStyle(
    () => ({
      opacity: origin.value ? 1 : 0,
      transform: [
        {
          // A drag to the right edge splits right, so the chip stops there instead of leaving.
          translateX: Math.min(
            finger.value.x - (origin.value?.x ?? 0) + GHOST_OFFSET.x,
            layerWidth.value - chipWidth.value,
          ),
        },
        { translateY: finger.value.y - (origin.value?.y ?? 0) + GHOST_OFFSET.y },
      ],
    }),
    [chipWidth, finger, layerWidth, origin],
  );
  const chipStyle = useMemo(() => [styles.chip, followStyle], [followStyle]);
  return (
    <View
      ref={layerRef}
      collapsable={false}
      pointerEvents="none"
      onLayout={measureLayer}
      style={styles.layer}
    >
      <Animated.View onLayout={measureChip} style={chipStyle}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
  },
  chip: {
    position: "absolute",
    left: 0,
    top: 0,
  },
});

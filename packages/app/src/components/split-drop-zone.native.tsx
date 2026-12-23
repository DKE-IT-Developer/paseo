import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { useNativeTabDropTarget } from "./native-tab-drag";
import { SplitDropPreview } from "./split-drop-preview";
import type { SplitDropZoneProps } from "./split-drop-zone";
import type { SplitPaneDropData } from "./workspace-tab-drag-session";

export function SplitDropZone(props: SplitDropZoneProps) {
  // The zone registers as a drop target by mounting, so it exists only while a tab is dragged.
  return props.active ? <ActiveSplitDropZone {...props} /> : null;
}

function ActiveSplitDropZone({ paneId, preview }: SplitDropZoneProps) {
  const data = useMemo(
    () => ({ kind: "split-pane-drop", paneId }) satisfies SplitPaneDropData,
    [paneId],
  );
  const ref = useNativeTabDropTarget(data);
  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      style={styles.overlay}
      testID={`split-drop-zone-${paneId}`}
    >
      {preview?.paneId === paneId ? (
        <SplitDropPreview anchor={null} position={preview.position} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 40,
  },
});

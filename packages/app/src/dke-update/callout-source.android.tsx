import Constants from "expo-constants";
import * as FileSystem from "expo-file-system/legacy";
import { requireOptionalNativeModule } from "expo-modules-core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet } from "react-native-unistyles";
import {
  SidebarCallout,
  SidebarCalloutDescriptionText,
  type SidebarCalloutAction,
} from "@/components/sidebar-callout";
import { ProgressBar } from "@/components/ui/progress-bar";
import { HEADER_INNER_HEIGHT } from "@/constants/layout";
import { useAppVisible } from "@/hooks/use-app-visible";
import { pickNewerRelease, type DkeRelease } from "./feed";

const CHECK_INTERVAL_MS = 30 * 60 * 1000;
const APK_URI = `${FileSystem.cacheDirectory}paseo-dke-update.apk`;

const installer = requireOptionalNativeModule<{ install(contentUri: string): void }>(
  "DkeApkInstall",
);

type Step =
  | { kind: "available" }
  | { kind: "downloading"; percent: number }
  | { kind: "ready" }
  | { kind: "error"; message: string };

async function fetchNewerRelease(feed: string): Promise<DkeRelease | null> {
  try {
    const response = await fetch(`${feed}latest.json?t=${Date.now()}`);
    if (!response.ok) return null;
    return pickNewerRelease(
      await response.json(),
      Constants.expoConfig?.android?.versionCode ?? Number.MAX_SAFE_INTEGER,
    );
  } catch {
    // Offline or an unreachable feed: the next check tries again.
    return null;
  }
}

async function downloadApk(
  url: string,
  size: number,
  onPercent: (percent: number) => void,
): Promise<void> {
  let shown = 0;
  const result = await FileSystem.createDownloadResumable(url, APK_URI, {}, (progress) => {
    const percent = Math.floor((progress.totalBytesWritten / size) * 100);
    if (percent === shown) return;
    shown = percent;
    onPercent(percent);
  }).downloadAsync();
  const file = await FileSystem.getInfoAsync(APK_URI);
  if (result?.status !== 200 || !file.exists || file.size !== size) {
    throw new Error("Unduhan tidak lengkap. Coba lagi.");
  }
}

/** Offers a newer "Paseo DKE" build from the update feed, downloads it and opens the installer. */
export function DkeUpdateCalloutSource() {
  const feed: unknown = Constants.expoConfig?.extra?.dkeUpdateFeed;
  return typeof feed === "string" && installer ? <DkeUpdateCallout feed={feed} /> : null;
}

function DkeUpdateCallout({ feed }: { feed: string }) {
  const insets = useSafeAreaInsets();
  const visible = useAppVisible();
  const [release, setRelease] = useState<DkeRelease | null>(null);
  const [step, setStep] = useState<Step>({ kind: "available" });
  // "Nanti" holds until the app restarts or a still newer build appears.
  const [dismissed, setDismissed] = useState(0);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!visible) return undefined;
    let ignore = false;
    const check = async () => {
      const next = await fetchNewerRelease(feed);
      if (ignore || busyRef.current || !next) return;
      setRelease((current) => {
        if (current?.versionCode === next.versionCode) return current;
        setStep({ kind: "available" });
        return next;
      });
    };
    void check();
    const timer = setInterval(() => void check(), CHECK_INTERVAL_MS);
    return () => {
      ignore = true;
      clearInterval(timer);
    };
  }, [feed, visible]);

  const update = useCallback(async () => {
    if (!release || busyRef.current) return;
    busyRef.current = true;
    try {
      if (step.kind !== "ready") {
        setStep({ kind: "downloading", percent: 0 });
        await downloadApk(`${feed}${release.apk}`, release.size, (percent) =>
          setStep({ kind: "downloading", percent }),
        );
      }
      setStep({ kind: "ready" });
      installer?.install(await FileSystem.getContentUriAsync(APK_URI));
    } catch (error) {
      setStep({ kind: "error", message: error instanceof Error ? error.message : String(error) });
    } finally {
      busyRef.current = false;
    }
  }, [feed, release, step.kind]);

  const dismiss = useCallback(() => setDismissed(release?.versionCode ?? 0), [release]);
  const actions = useMemo<SidebarCalloutAction[]>(() => {
    if (step.kind === "downloading") return [];
    const labels = { available: "Update", ready: "Pasang", error: "Coba lagi" };
    return [
      { label: labels[step.kind], onPress: () => void update(), variant: "primary" },
      { label: "Nanti", onPress: dismiss },
    ];
  }, [dismiss, step.kind, update]);
  const position = useMemo(
    () => [styles.container, { top: insets.top + HEADER_INNER_HEIGHT }],
    [insets.top],
  );

  const description = useMemo(
    () => (release ? <UpdateDescription release={release} step={step} /> : null),
    [release, step],
  );

  if (!release || release.versionCode <= dismissed) return null;
  return (
    <View style={position} pointerEvents="box-none">
      <View style={styles.card}>
        <SidebarCallout
          testID="dke-update"
          title="Update Paseo DKE tersedia"
          variant={step.kind === "error" ? "error" : "default"}
          description={description}
          actions={actions}
        />
      </View>
    </View>
  );
}

function UpdateDescription({ release, step }: { release: DkeRelease; step: Step }) {
  if (step.kind === "downloading") {
    return (
      <>
        <SidebarCalloutDescriptionText>{`Mengunduh ${step.percent}%`}</SidebarCalloutDescriptionText>
        <ProgressBar percent={step.percent} />
      </>
    );
  }
  if (step.kind === "error") {
    return <SidebarCalloutDescriptionText>{step.message}</SidebarCalloutDescriptionText>;
  }
  return (
    <>
      {[`Versi ${release.version}`, ...release.notes.slice(0, 3)].map((line) => (
        <SidebarCalloutDescriptionText key={line}>{line}</SidebarCalloutDescriptionText>
      ))}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    position: "absolute",
    left: theme.spacing[4],
    right: theme.spacing[4],
    alignItems: "flex-end",
    zIndex: 1000,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.borderRadius.lg,
    borderWidth: theme.borderWidth[1],
    borderColor: theme.colors.border,
    overflow: "hidden",
    ...theme.shadow.md,
  },
}));

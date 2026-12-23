import { describe, expect, it } from "vitest";
import { pickNewerRelease } from "./feed";

const release = {
  versionCode: 2026122402,
  version: "0.22.4-nightly.20261224.2",
  apk: "paseo-dke-2026122402.apk",
  size: 100,
};

describe("pickNewerRelease", () => {
  it("offers only a build newer than the installed one", () => {
    expect(pickNewerRelease(release, 2026122401)?.apk).toBe(release.apk);
    expect(pickNewerRelease(release, 2026122402)).toBeNull();
    expect(pickNewerRelease(release, 2026122403)).toBeNull();
  });

  it("rejects a malformed feed or an APK outside the feed's folder", () => {
    expect(pickNewerRelease("<html>login</html>", 1)).toBeNull();
    expect(pickNewerRelease({ ...release, apk: "../evil.apk" }, 1)).toBeNull();
    expect(pickNewerRelease({ ...release, apk: "https://example.com/evil.apk" }, 1)).toBeNull();
  });
});

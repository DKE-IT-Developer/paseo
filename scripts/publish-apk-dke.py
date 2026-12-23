#!/usr/bin/env python3
"""Publish a "Paseo DKE" APK to ftp.dke.dev/paseo-apk (the app's update feed).

    scripts/publish-apk-dke.py artifacts/paseo-dke-<versi>.apk "Catatan 1" "Catatan 2"

latest.json is written last, so the app never sees a release whose APK is not there yet.
"""
import html, json, os, pathlib, re, shutil, subprocess, sys, time

SITE = pathlib.Path(os.environ.get("PASEO_DKE_SITE", pathlib.Path.home() / ".local/state/sofia-platform/video-onboarding/paseo-apk"))
SDK = pathlib.Path(os.environ.get("ANDROID_HOME", pathlib.Path.home() / "Library/Android/sdk"))
TOOLS = max((SDK / "build-tools").iterdir(), key=lambda p: [int(n) for n in re.findall(r"\d+", p.name)])
JAVA = os.environ.get("JAVA_HOME", "/Applications/Android Studio.app/Contents/jbr/Contents/Home")
SIGNER = "59a53071782e24a14adf62d18e3d1406c9b0b8b265a86cd5738be7db56b42d14"
KEEP = 3


def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True, env={**os.environ, "JAVA_HOME": JAVA}).stdout


apk, notes = pathlib.Path(sys.argv[1]), sys.argv[2:]
if not notes:
    sys.exit("Tulis minimal satu catatan perubahan.")
package, code, version = re.search(r"name='(.+?)' versionCode='(\d+)' versionName='(.+?)'", run(str(TOOLS / "aapt2"), "dump", "badging", str(apk))).groups()
code = int(code)
if package != "dev.dke.paseo" or SIGNER not in run(str(TOOLS / "apksigner"), "verify", "--print-certs", str(apk)):
    sys.exit("APK ini bukan Paseo DKE atau tidak ditandatangani kunci DKE. Dibatalkan.")
SITE.mkdir(parents=True, exist_ok=True)
history = json.loads((SITE / "history.json").read_text()) if (SITE / "history.json").exists() else []
if history and code <= history[0]["versionCode"]:
    sys.exit(f"versionCode {code} tidak lebih baru dari {history[0]['versionCode']}. Naikkan nomor build.")

release = {"versionCode": code, "version": version, "apk": f"paseo-dke-{code}.apk", "size": apk.stat().st_size, "notes": notes, "date": time.strftime("%d-%m-%Y %H:%M")}
history = [release, *history]
shutil.copyfile(apk, SITE / release["apk"])


def write(name, text):
    (SITE / f"{name}.tmp").write_text(text)
    (SITE / f"{name}.tmp").replace(SITE / name)


def entry(r, i):
    items = "".join(f"<li>{html.escape(n)}</li>" for n in r["notes"])
    link = f' · <a href="/paseo-apk/{r["apk"]}">unduh</a>' if 0 < i < KEEP else ""
    return f'<h2>{html.escape(r["version"])}</h2><p class="muted">Build {r["versionCode"]} · {r["date"]}{link}</p><ul>{items}</ul>'


write("history.json", json.dumps(history, indent=2, ensure_ascii=False))
write("index.html", f"""<!doctype html><html lang="id"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Paseo DKE untuk Android</title>
<style>
body{{margin:0;background:hsl(214 30% 97%);color:hsl(217 33% 18%);font:16px/1.6 Inter,-apple-system,system-ui,sans-serif}}
main{{max-width:760px;margin:32px auto;padding:0 16px 48px}}
h1{{font-size:26px;line-height:1.25;color:hsl(222 40% 13%);margin:0 0 6px}}
h2{{font-size:18px;color:hsl(222 40% 13%);margin:30px 0 0;overflow-wrap:anywhere}}
p,li{{color:hsl(215 16% 34%)}}
a{{color:#003399}}
.btn{{display:inline-block;background:#003399;color:#fff;text-decoration:none;font-weight:600;border-radius:10px;padding:12px 18px;margin:6px 0}}
.btn:focus-visible{{outline:2px solid #326de3;outline-offset:2px}}
.muted{{font-size:14px;color:hsl(215 16% 40%);margin:2px 0}}
</style>
<main>
<h1>Paseo DKE untuk Android</h1>
<p>Paseo dengan tambahan DKE. Bisa dipasang berdampingan dengan Paseo dari Play Store.</p>
<p><a class="btn" href="/paseo-apk/{release["apk"]}">Unduh APK ({release["size"] / 1e6:.0f} MB)</a></p>
<p class="muted">Saat pertama memasang, izinkan browser memasang aplikasi. Update berikutnya muncul sebagai banner di aplikasi.</p>
{"".join(entry(r, i) for i, r in enumerate(history))}
</main></html>
""")
write("latest.json", json.dumps({k: release[k] for k in ("versionCode", "version", "apk", "size", "notes")}, ensure_ascii=False))
for old in history[KEEP:]:
    (SITE / old["apk"]).unlink(missing_ok=True)
print(f"Terbit: {version} (build {code}) di {SITE}")

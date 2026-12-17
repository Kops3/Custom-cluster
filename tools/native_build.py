#!/usr/bin/env python3
"""Reproducible host-only SDK-free OAP package candidate. Never installs anything."""
from pathlib import Path
import argparse, hashlib, json, os, shutil, subprocess, tarfile, tempfile, gzip

ROOT = Path(__file__).resolve().parents[1]
APP = "gengar_cluster"
VERSION = "1.0.9"
KIT = "bfecc14c23053159a461fe39f8977fa9686d66bf"
RENDER = "53923db9848ac16345c410f91a8cb46e08c05d36"
CLIENT = "a9bdee7247c44518b7c0f6899e4e0f14624488be"

def run(*args, cwd=None):
    subprocess.run([str(x) for x in args], cwd=cwd, check=True)

def checkout(url, commit, dest):
    run("git", "init", "-q", dest)
    run("git", "fetch", "--depth=1", url, commit, cwd=dest)
    run("git", "checkout", "--detach", "FETCH_HEAD", cwd=dest)
    got = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=dest, text=True).strip()
    if got != commit:
        raise RuntimeError("Unexpected upstream commit: " + got)

def blob(path, expected):
    data = path.read_bytes()
    actual = hashlib.sha1(("blob %d\0" % len(data)).encode() + data).hexdigest()
    if actual != expected:
        raise RuntimeError("Unexpected upstream blob: " + str(path))

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError("Build recipe drift: " + old)
    return text.replace(old, new)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--node8", required=True, help="Absolute path to Node 8.16.2")
    parser.add_argument("--out", type=Path, default=ROOT / "native-build-output")
    args = parser.parse_args()
    node = str(Path(args.node8).resolve())
    if subprocess.check_output([node, "--version"], text=True).strip() != "v8.16.2":
        raise RuntimeError("Target runtime must be Node 8.16.2")
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    name = APP + "@" + VERSION + ".tgz"
    if (out / name).exists():
        raise RuntimeError("Refusing to overwrite an existing candidate; use a fresh output directory")
    with tempfile.TemporaryDirectory(prefix="gengar-build-") as work:
        work = Path(work)
        kit, renderer = work / "kit-source", work / "renderer-source"
        checkout("https://github.com/bimmer-lab/apps.git", KIT, kit)
        checkout("https://github.com/robertnisipeanu/idrive-apps.git", RENDER, renderer)
        run("python3", ROOT / "tools/prepare_build.py", kit)
        client = renderer / "native/cluster-render/js/cluster_render_client.js"
        blob(client, CLIENT)
        app = kit / "apps" / APP
        shutil.copy2(client, app / "cluster_render_client.js")
        # The original kit unconditionally copies a proprietary SDK. The documented
        # Store release format instead allows it to be absent. Do not create a stub.
        build = kit / "kit/tools/build.py"
        blob(build, "4a9353cb32bd32fe109735f16ba75d43104885c5")
        code = build.read_text()
        code = replace_once(code, "    os.makedirs(os.path.join(src, 'node_modules', 'oap-sdk'))\n", "")
        for f in ("index.js", "package.json"):
            line = "    shutil.copy(os.path.join(SDK, '%s'), os.path.join(src, 'node_modules', 'oap-sdk', '%s'))\n" % (f, f)
            code = replace_once(code, line, "")
        build.write_text(code)
        for f in sorted(app.glob("*.js")):
            run(node, "--check", f)
        # These are existing source tests (mock renderer), not a real vehicle.
        run(node, ROOT / "tests/test.js", cwd=ROOT)
        run(node, ROOT / "tests/refresh_test.js", cwd=ROOT)
        run(node, ROOT / "tests/composition_test.js", cwd=ROOT)
        run(node, ROOT / "tests/animation_test.js", cwd=ROOT)
        run(node, ROOT / "tests/transport_test.js", cwd=ROOT)
        run("python3", build, APP, cwd=kit)
        stage = kit / "dist" / APP
        source = stage / "source"
        pkg = source / "package.json"
        data = json.loads(pkg.read_text())
        if (data["name"], data["version"]) != (APP, VERSION) or data.get("mguAppStartType"):
            raise RuntimeError("Wrong identity or unsafe autostart")
        data["mguHmi"] = ["ID7"]
        pkg.write_text(json.dumps(data, indent=2) + "\n")
        for rel in ("javascript/app.js", "javascript/data.pack", "javascript/cluster_render_client.js",
                    "manifest.json", "permissions.json", "rhmiData/application.json",
                    "rhmiData/uiDescriptions/ID7/application.xml"):
            if not (source / rel).is_file():
                raise RuntimeError("Missing package file: " + rel)
        if (source / "node_modules/oap-sdk").exists():
            raise RuntimeError("SDK must not be embedded")
        # Preserve upstream license texts alongside the shipped code.
        shutil.copy2(kit / "LICENSE", source / "javascript/BIMMER-LAB-LICENSE.txt")
        shutil.copy2(kit / "kit/LICENSE", source / "javascript/MGU-KIT-LICENSE.txt")
        shutil.copy2(renderer / "native/cluster-render/LICENSES/MPL-2.0.txt",
                     source / "javascript/CLUSTER-RENDER-MPL-2.0.txt")
        blob(source / "javascript/cluster_render_client.js", CLIENT)
        run(node, ROOT / "tests/native_bench.js", stage, kit / "kit/tools/hu-stub.js", cwd=ROOT)
        candidate = work / name
        with candidate.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as gz, tarfile.open(fileobj=gz, mode="w") as tar:
            for f in sorted(source.rglob("*")):
                info = tar.gettarinfo(str(f), arcname="package/" + f.relative_to(source).as_posix())
                if not (info.isfile() or info.isdir()):
                    raise RuntimeError("Unexpected package member: " + info.name)
                info.uid = info.gid = 0
                info.uname = info.gname = ""
                info.mtime = 0
                if info.isfile():
                    with f.open("rb") as stream:
                        tar.addfile(info, stream)
                else:
                    tar.addfile(info)
        with tarfile.open(candidate, "r:gz") as tar:
            names = tar.getnames()
            if any("node_modules/oap-sdk" in n for n in names):
                raise RuntimeError("Unexpected SDK")
            if json.load(tar.extractfile("package/package.json"))["version"] != VERSION:
                raise RuntimeError("Invalid archive")
        digest = hashlib.sha256(candidate.read_bytes()).hexdigest()
        shutil.copy2(candidate, out / name)
        (out / "SHA256SUMS.txt").write_text(digest + "  " + name + "\n")
        (out / "BUILD-STATUS.txt").write_text(
            "BENCH ONLY; physical rendering locked off. Node 8 tests and simulated protocol bench passed.\n"
            "No physical cluster tested. Do not install. Separate qualified review required for target compatibility, "
            "safe display geometry, OEM warning visibility, and rollback are confirmed. Parked only.\n"
            "App kit: " + KIT + "\nRenderer: " + RENDER + "\n")
        run(node, ROOT / "tools/composition_preview.js", out, cwd=ROOT)
        run(node, ROOT / "tools/render_benchmark.js", out, cwd=ROOT)
        run(node, ROOT / "tools/gpu_preview.js", out, cwd=ROOT)
        print("Candidate:", out / name, "SHA-256:", digest)

if __name__ == "__main__":
    main()

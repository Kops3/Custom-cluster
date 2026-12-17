#!/usr/bin/env python3
"""Build the read-only center-screen app using the pinned upstream kit."""
from pathlib import Path
import hashlib,json,shutil,subprocess,tarfile,sys
root=Path(__file__).resolve().parents[1]
kit=Path(sys.argv[1]).resolve()
app="gengar_commission"
pin="bfecc14c23053159a461fe39f8977fa9686d66bf"
assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=kit,text=True).strip()==pin
assert subprocess.check_output(["node","--version"],text=True).strip()=="v8.16.2"
src=kit/"apps"/app
shutil.copytree(root/"apps"/app,src)
shutil.copy2(root/"apps/gengar_cluster/icon.png",src/"icon.png")
build=kit/"kit/tools/build.py"
raw=build.read_bytes()
assert hashlib.sha1(("blob %d\0"%len(raw)).encode()+raw).hexdigest()=="4a9353cb32bd32fe109735f16ba75d43104885c5"
code=raw.decode()
for line in ["    os.makedirs(os.path.join(src, 'node_modules', 'oap-sdk'))\n"]+["    shutil.copy(os.path.join(SDK, '%s'), os.path.join(src, 'node_modules', 'oap-sdk', '%s'))\n"%(f,f) for f in ("index.js","package.json")]:
    assert code.count(line)==1
    code=code.replace(line,"")
build.write_text(code)
spec=json.loads((src/"app.json").read_text())
assert not spec.get("autostart") and not spec.get("shared")
assert all(flags in ("r","s","rs") for fields in spec["signals"].values() for flags in fields.values())
for f in src.glob("*.js"): subprocess.run(["node","--check",str(f)],check=True)
subprocess.run(["python3",str(build),app],cwd=kit,check=True)
stage=kit/"dist"/app
package=stage/"source"
p=package/"package.json"
data=json.loads(p.read_text())
assert data["name"]==app and data["version"]=="1.0.4" and not data.get("mguAppStartType")
data["mguHmi"]=["ID7"]
p.write_text(json.dumps(data,indent=2)+"\n")
# The kit runtime is copied whole by the upstream build. App-specific entry imports only mgu and telemetry.
assert not (package/"javascript/cluster_render_client.js").exists()
assert not (package/"node_modules/oap-sdk").exists()
shutil.copy2(kit/"LICENSE",package/"javascript/BIMMER-LAB-LICENSE.txt")
shutil.copy2(kit/"kit/LICENSE",package/"javascript/MGU-KIT-LICENSE.txt")
subprocess.run(["node",str(root/"tests/commission_bench.js"),str(stage),str(kit/"kit/tools/hu-stub.js")],check=True)
out=root/"commission-output";out.mkdir(exist_ok=True)
f=out/(app+"@1.0.4.tgz")
with tarfile.open(f,"w:gz") as t:t.add(package,arcname="package")
with tarfile.open(f,"r:gz") as t:
    assert json.load(t.extractfile("package/package.json"))["mguHmi"]==["ID7"]
    assert not any("node_modules/oap-sdk" in n for n in t.getnames())
(out/"SHA256SUMS.txt").write_text(hashlib.sha256(f.read_bytes()).hexdigest()+"  "+f.name+"\n")
print("PASS: center-screen candidate packaged:",f)

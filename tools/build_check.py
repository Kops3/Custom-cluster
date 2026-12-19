#!/usr/bin/env python3
"""Build an ID7 stationary map test, separate from every previous app."""
from pathlib import Path
import hashlib,json,shutil,subprocess,tarfile,sys
root=Path(__file__).resolve().parents[1]
kit=Path(sys.argv[1]).resolve()
app="gengar_check"
version="1.1.2"
assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=kit,text=True).strip()=="bfecc14c23053159a461fe39f8977fa9686d66bf"
assert subprocess.check_output(["node","--version"],text=True).strip()=="v8.16.2"
renderer=Path(sys.argv[2]).resolve()
assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=renderer,text=True).strip()=="53923db9848ac16345c410f91a8cb46e08c05d36"
native=renderer/"native/cluster-render"
client=native/"js/cluster_render_client.js"
raw=client.read_bytes()
assert hashlib.sha1(("blob %d\0"%len(raw)).encode()+raw).hexdigest()=="a9bdee7247c44518b7c0f6899e4e0f14624488be"
src=kit/"apps"/app
shutil.copytree(root/"apps"/app,src)
shutil.copy2(root/"apps/gengar_cluster/icon.png",src/"icon.png")
shutil.copy2(root/"apps/gengar_cluster/NOTICE",src/"NOTICE")
shutil.copy2(client,src/"cluster_render_client.js")
data=src/"data";data.mkdir()
subprocess.run(["node",str(root/"tools/check_art.js"),str(data)],check=True)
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
allowed={
 "de.bmw.infotainment.drivingexcitement.FES":{"statusFESVehicleDynamicSwitchHMI":"r"},
 "de.bmw.infotainment.vehicle.Vehicle2":{"statusCarSpeed2":"rs"},
 "de.bmw.infrastructure.VehicleInformation":{"DataPowerTrain2":"s","statusGearboxDrive":"s"},
 "de.bmw.infrastructure.VehicleCondition":{"VehicleCondition":"s"},
 "de.bmw.infotainment.vehicle.CDS":{"statusEngineSpeed2":"rs"}
}
assert spec["signals"]==allowed
assert not spec.get("startWidget")
assert [s["name"] for s in spec["screens"]]==["MAIN","THEMES","CHECK"]
assert spec["screens"][0]["kind"]=="canvas" and spec["screens"][0]["graphic"]=="MAIN_GFX"
assert spec["screens"][1]["kind"]=="list"
for f in src.glob("*.js"):subprocess.run(["node","--check",str(f)],check=True)
subprocess.run(["python3",str(build),app],cwd=kit,check=True)
stage=kit/"dist"/app
package=stage/"source"
p=package/"package.json";meta=json.loads(p.read_text())
assert meta["name"]==app and meta["version"]==version and not meta.get("mguAppStartType")
meta["mguHmi"]=["ID7"];p.write_text(json.dumps(meta,indent=2)+"\n")
js=package/"javascript"
assert (js/"cluster_render_client.js").read_bytes()==client.read_bytes()
assert not (package/"node_modules/oap-sdk").exists()
manifest=json.loads((package/"manifest.json").read_text())
for iface,attrs in allowed.items():
    assert manifest["proxies"].get(iface)=={"instances":"1","attributes":attrs},iface
for name in ["permissions.json","rhmiData/application.json","rhmiData/uiDescriptions/ID7/application.xml"]:
    assert (package/name).is_file(),name
shutil.copy2(native/"LICENSES/MPL-2.0.txt",js/"CLUSTER-RENDER-MPL-2.0.txt")
assert (js/"data.pack").is_file()
shutil.copy2(kit/"LICENSE",js/"BIMMER-LAB-LICENSE.txt")
shutil.copy2(kit/"kit/LICENSE",js/"MGU-KIT-LICENSE.txt")

# Instrument the gallery's own runtime copy only. Verify exact pinned anchors.
runtime=js/"kit/mgu.js"
before=runtime.read_text()
head,body=before.split("    _image(name, img, cell) {")
for old,new in [
 ("if (!c) return;", "this.galleryStage='COMPONENT'; if (!c) throw Error('missing graphic');"),
 ("const rb = this.rhmi.getResourceBundle();","this.galleryStage='BUNDLE'; const rb = this.rhmi.getResourceBundle();"),
 ("fs.writeFileSync(file + '.tmp', png);","this.galleryStage='WRITE'; fs.writeFileSync(file + '.tmp', png);"),
 ("await rb.createResourceHandles([file]);","this.galleryStage='CREATE'; await rb.createResourceHandles([file]);"),
 ("const handle = rb.getResourceHandle(file);","this.galleryStage='HANDLE'; const handle = rb.getResourceHandle(file); if(handle==null) throw Error('missing handle');"),
 ("await c.setValue(0, cell || 'Graphic', handle, 'Asset');","this.galleryStage='SET'; await c.setValue(0, cell || 'Graphic', handle, 'Asset'); this.galleryStage='SENT';"),
 ("run(img).catch((e) => log.warn('image ' + name + ': ' + e))","run(img).catch((e) => {this.galleryStage='ERR '+this.galleryStage; log.warn('image ' + name + ': ' + e);})")]:
    assert old in body,old
    body=body.replace(old,new,1)
runtime.write_text(head+"    _image(name, img, cell) {"+body)
subprocess.run(["node","--check",str(runtime)],check=True)
subprocess.run(["node",str(root/"tests/check_transport.js"),str(stage),str(kit/"kit/runtime/mgu.js")],check=True)
subprocess.run(["node",str(root/"tests/check_gallery.js"),str(stage),str(kit/"kit/tools/hu-stub.js")],check=True)
for test in ["check_signals.js","check_cluster.js"]:
    subprocess.run(["node",str(root/"tests"/test),str(stage)],check=True,timeout=45)
# Link no vehicle services. Generate map status inputs from the renderer's
# C++ test port on the runner, outside the installable package.
trace_bin=kit/"slot-trace"
trace_text=kit/"slot-trace.txt"
subprocess.run(["g++","-std=c++17","-O1","-pthread","-I",str(native),
                *[str(native/"src"/(n+".cpp")) for n in ("slots","log","governor")],
                str(root/"tests/check_map.cpp"),"-o",str(trace_bin)],check=True,timeout=100)
with trace_text.open("wb") as out_trace:
    subprocess.run([str(trace_bin)],stdout=out_trace,check=True,timeout=10)
subprocess.run(["node",str(root/"tests/check_handoff.js"),str(stage),str(trace_text)],check=True,timeout=30)
out=root/"check-output";out.mkdir(exist_ok=False)
f=out/(app+"@"+version+".tgz")
with tarfile.open(f,"w:gz") as t:t.add(package,arcname="package")
with tarfile.open(f,"r:gz") as t:
    assert json.load(t.extractfile("package/package.json"))["mguHmi"]==["ID7"]
    assert t.extractfile("package/javascript/cluster_render_client.js").read()==client.read_bytes()
    assert not any("node_modules/oap-sdk" in n or "/tests/" in n for n in t.getnames())
    assert all((item.isdir() or item.isfile()) and item.name.split("/")[0]=="package" for item in t.getmembers())
(out/"SHA256SUMS.txt").write_text(hashlib.sha256(f.read_bytes()).hexdigest()+"  "+f.name+"\n")
print("PASS parked check package",f)


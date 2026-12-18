#!/usr/bin/env python3
"""Build center-display gallery; separate from locked cluster package."""
from pathlib import Path
import hashlib,json,shutil,subprocess,tarfile,sys
root=Path(__file__).resolve().parents[1]
kit=Path(sys.argv[1]).resolve()
app="gengar_gallery"
version="1.0.14"
assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=kit,text=True).strip()=="bfecc14c23053159a461fe39f8977fa9686d66bf"
assert subprocess.check_output(["node","--version"],text=True).strip()=="v8.16.2"
src=kit/"apps"/app
shutil.copytree(root/"apps"/app,src)
shutil.copy2(root/"apps/gengar_cluster/icon.png",src/"icon.png")
shutil.copy2(root/"apps/gengar_cluster/NOTICE",src/"NOTICE")
data=src/"data";data.mkdir()
subprocess.run(["node",str(root/"tools/gallery_art.js"),str(data)],check=True)
build=kit/"kit/tools/build.py"
raw=build.read_bytes()
assert hashlib.sha1(("blob %d\0"%len(raw)).encode()+raw).hexdigest()=="4a9353cb32bd32fe109735f16ba75d43104885c5"
code=raw.decode()
for line in ["    os.makedirs(os.path.join(src, 'node_modules', 'oap-sdk'))\n"]+["    shutil.copy(os.path.join(SDK, '%s'), os.path.join(src, 'node_modules', 'oap-sdk', '%s'))\n"%(f,f) for f in ("index.js","package.json")]:
    assert code.count(line)==1
    code=code.replace(line,"")
build.write_text(code)
spec=json.loads((src/"app.json").read_text())
assert not spec.get("autostart") and not spec.get("shared") and not spec.get("signals")
assert not spec.get("startWidget")
assert [s["name"] for s in spec["screens"]]==["MAIN","THEMES"]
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
assert not (js/"cluster_render_client.js").exists() and not (package/"node_modules/oap-sdk").exists()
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
subprocess.run(["node",str(root/"tests/gallery_transport.js"),str(stage),str(kit/"kit/runtime/mgu.js")],check=True)
subprocess.run(["node",str(root/"tests/gallery_test.js"),str(stage),str(kit/"kit/tools/hu-stub.js")],check=True)
out=root/"gallery-output";out.mkdir(exist_ok=True)
f=out/(app+"@"+version+".tgz")
with tarfile.open(f,"w:gz") as t:t.add(package,arcname="package")
with tarfile.open(f,"r:gz") as t:
    assert json.load(t.extractfile("package/package.json"))["mguHmi"]==["ID7"]
    assert not any("cluster_render_client.js" in n or "node_modules/oap-sdk" in n for n in t.getnames())
(out/"SHA256SUMS.txt").write_text(hashlib.sha256(f.read_bytes()).hexdigest()+"  "+f.name+"\n")
print("PASS gallery package",f)

"""Copy only the new app into a local, compatible bimmer-lab checkout. No car changes."""
from pathlib import Path
import argparse,hashlib,shutil,sys
p=argparse.ArgumentParser();p.add_argument('upstream',type=Path);p.add_argument('--check-only',action='store_true');a=p.parse_args();root=a.upstream.resolve();here=Path(__file__).resolve().parents[1]
expected={'shared/cluster_render_client.js':'1cb6c52e8da8c8675ef0ae2ef04e1761516eb0a7','docs/DEVELOPING.md':'9e54c8a81659d67d95a577fbe643b8961171ef70'}
for name,sha in expected.items():
 f=root/name
 if not f.is_file():sys.exit('Missing '+name)
 b=f.read_bytes();v=hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
 if v!=sha:sys.exit('Reference changed: '+name+'; review compatibility before building. Got '+v)
for name in ['kit/tools/build.py','kit/runtime/mgu.js','kit/runtime/signals.js','kit/runtime/pack.js']:
 if not (root/name).is_file():sys.exit('Missing '+name)
print('Reference client and developer documentation match inspected blobs.')
if a.check_only:sys.exit(0)
dest=root/'apps/gengar_cluster'
if dest.exists():sys.exit('Refusing to overwrite existing '+str(dest))
shutil.copytree(here/'apps/gengar_cluster',dest)
print('Copied app sources into '+str(dest));print('Next: from reference repository root, run python3 kit/tools/build.py gengar_cluster with a real, compatible oap-sdk. No install performed.')

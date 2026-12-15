"""Headless Mesa GLES shader smoke test. No vehicle connection."""
import ctypes as C, os, subprocess
from pathlib import Path
os.environ.setdefault('EGL_PLATFORM','surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
P,I,U,F,B=C.c_void_p,C.c_int,C.c_uint,C.c_float,C.c_ubyte
E=C.CDLL('libEGL.so.1')
def egl(name,ret,*args):
 f=getattr(E,name);f.restype=ret;f.argtypes=args;return f
get=egl('eglGetDisplay',P,P); d=get(None)
init=egl('eglInitialize',U,P,C.POINTER(I),C.POINTER(I)); a,b=I(),I();assert init(d,C.byref(a),C.byref(b))
assert egl('eglBindAPI',U,U)(0x30A0)
attrs=(I*15)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038,0,0)
config=P();n=I();assert egl('eglChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(d,attrs,C.byref(config),1,C.byref(n)) and n.value
W,H=320,160
surface=egl('eglCreatePbufferSurface',P,P,P,C.POINTER(I))(d,config,(I*5)(0x3057,W,0x3056,H,0x3038));assert surface
ctx=egl('eglCreateContext',P,P,P,P,C.POINTER(I))(d,config,None,(I*3)(0x3098,2,0x3038));assert ctx
assert egl('eglMakeCurrent',U,P,P,P,P)(d,surface,surface,ctx)
proc=egl('eglGetProcAddress',P,C.c_char_p)
def gl(name,ret,*args):
 address=proc(name.encode());assert address,name;return C.CFUNCTYPE(ret,*args)(address)
print('EGL',a.value,b.value,'renderer',gl('glGetString',C.c_char_p,U)(0x1F01).decode(),'version',gl('glGetString',C.c_char_p,U)(0x1F02).decode())
def shader(typ,src):
 sh=gl('glCreateShader',U,U)(typ);s=C.c_char_p(src.encode());gl('glShaderSource',None,U,I,C.POINTER(C.c_char_p),P)(sh,1,C.byref(s),None);gl('glCompileShader',None,U)(sh);ok=I();gl('glGetShaderiv',None,U,U,C.POINTER(I))(sh,0x8B81,C.byref(ok));log=C.create_string_buffer(4096);gl('glGetShaderInfoLog',None,U,I,P,P)(sh,4096,None,log);assert ok.value,log.value.decode();return sh
fs=subprocess.check_output(['node','-e',"process.stdout.write(require('./phantom-effect').FS)"],cwd=Path(__file__).resolve().parent,text=True)
vs='attribute vec2 a_position; varying vec2 v_uv; void main(){v_uv=vec2(a_position.x*0.5+0.5,0.5-a_position.y*0.5);gl_Position=vec4(a_position,0.,1.);}'
p=gl('glCreateProgram',U)(); attach=gl('glAttachShader',None,U,U);attach(p,shader(0x8B31,vs));attach(p,shader(0x8B30,fs));gl('glLinkProgram',None,U)(p);ok=I();gl('glGetProgramiv',None,U,U,C.POINTER(I))(p,0x8B82,C.byref(ok));log=C.create_string_buffer(4096);gl('glGetProgramInfoLog',None,U,I,P,P)(p,4096,None,log);assert ok.value,log.value.decode();print('PASS GLSL ES compile/link')
gl('glUseProgram',None,U)(p);gl('glViewport',None,I,I,I,I)(0,0,W,H);pos=gl('glGetAttribLocation',I,U,C.c_char_p)(p,b'a_position');assert pos>=0
vertices=(F*8)(-1,-1,1,-1,-1,1,1,1);gl('glEnableVertexAttribArray',None,U)(pos);gl('glVertexAttribPointer',None,U,I,U,B,I,P)(pos,2,0x1406,0,0,C.cast(vertices,P))
loc=gl('glGetUniformLocation',I,U,C.c_char_p);set1=gl('glUniform1f',None,I,F);set3=gl('glUniform3f',None,I,F,F,F);draw=gl('glDrawArrays',None,U,I,I);read=gl('glReadPixels',None,I,I,I,I,U,U,P);err=gl('glGetError',U)
def frame(t,q,m,burst=0,tint=(.85,.2,.95)):
 for k,v in [('u_time',t),('u_charge',q),('u_motion',m),('u_burst',burst)]:
  l=loc(p,k.encode());assert l>=0;set1(l,v)
 set3(loc(p,b'u_tint'),*tint);draw(5,0,4);buf=(B*(W*H*4))();read(0,0,W,H,0x1908,0x1401,buf);assert err()==0;return bytes(buf)
a,b,c,d,e,f=[frame(*x) for x in [(0,0,1),(0,1,1),(1,1,1),(0,1,0),(1,1,0),(0,1,1,.5)]]
checks={'charge increases visible energy':sum(b[3::4])>sum(a[3::4]),'animation changes pixels':b!=c,'reduced motion freezes time':d==e,'burst changes pixels':b!=f,'alpha bounded':all(max(x[3::4])<=167 for x in [a,b,c,d,e,f]),'mode tint changes pixels':b!=frame(0,1,1,tint=(.35,.7,.95)),'transparent corners':all(x[3]==0 for x in [a,b,c,d,e,f])}
for k,v in checks.items(): print('PASS' if v else 'FAIL',k)
assert all(checks.values());print('PASS all 7 rendered pixel checks; software GLES, not BMW hardware')

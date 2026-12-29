import ctypes as c,json,numpy as np
z=c.CDLL('libzbar.so.0')
vp=c.c_void_p
def call(name,t,*args):
 f=getattr(z,'zbar_'+name);f.argtypes=[vp if isinstance(v,int) and v>2**32 else (c.c_char_p if isinstance(v,bytes) else c.c_int) for v in args];f.restype=t;return f(*args)
def decode(img):
 a=call('image_create',vp);r=call('image_scanner_create',vp)
 call('image_set_format',None,a,int.from_bytes(b'Y800','little'))
 call('image_set_size',None,a,img.shape[1],img.shape[0])
 raw=img.tobytes()
 call('image_set_data',None,a,raw,len(raw),0)
 cnt=call('scan_image',c.c_int,r,a)
 assert cnt>0
 return call('symbol_get_data',c.c_char_p,call('image_first_symbol',vp,a)).decode()
import subprocess, pathlib,sys
p=pathlib.Path(__file__).with_name('labels.cjs')
mode="src"
out=json.loads(subprocess.check_output(["node",str(p),mode]))
assert len(out)==61 and len(set(v['url'] for v in out))==61
for v in out:
 a=np.array(v['grid'],np.uint8)
 assert decode((255-255*a).repeat(5,axis=0).repeat(5,axis=1))==v['url']
print(mode,'61 of 61 synthetic QR labels read back correctly')

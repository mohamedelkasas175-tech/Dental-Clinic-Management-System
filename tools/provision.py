"""Offline configuration for three provisioned accounts. Never run this against live Sheets.
Use a trusted terminal. Inputs are collected without echo. Store output outside the source tree.
"""
import os,secrets,base64,json,hmac,hashlib,getpass,sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from pathlib import Path

ROLES=['Manager','Reception','Secretary']
def b64(x):return base64.b64encode(x).decode('ascii')
def provision(pw,environment):
    assert list(pw)==ROLES and environment in ['test','release']
    if len(set(pw.values()))!=3 or not all(16<=len(v)<=128 and v.isascii() for v in pw.values()):raise ValueError('Provide three distinct passwords of 16 to 128 ASCII characters')
    pepper=b64(secrets.token_bytes(32))
    seed=secrets.token_hex(24)
    def auth(n,scope):
        salt=('Clinic-v2:'+seed+':'+scope+':'+n.lower()).encode()
        d=hashlib.pbkdf2_hmac('sha256',pw[n].encode(),salt,600000,dklen=32)
        return b64(hmac.digest(pepper.encode(),(n+':'+scope+':'+b64(d)).encode(),'sha256'))
    salt=secrets.token_bytes(24);iv=secrets.token_bytes(12)
    key=hashlib.pbkdf2_hmac('sha256',pw['Manager'].encode(),salt,1000000,dklen=32)
    blob=AESGCM(key).encrypt(iv,json.dumps(pw,separators=(',',':')).encode(),b'Clinic-v2:manager-vault')
    record=dict(v=2,env=environment,seed=seed,accounts={n:dict(login=auth(n,'login')) for n in ROLES},vault=dict(salt=b64(salt),iv=b64(iv),blob=b64(blob)))
    record['accounts']['Manager']['view']=auth('Manager','view')
    prefix='CLINIC_TEST_' if environment=='test' else 'CLINIC_'
    return {prefix+'AUTH_V2':json.dumps(record,separators=(',',':')),prefix+'PEPPER_V2':pepper}
if __name__=='__main__':
    if len(sys.argv)!=3 or sys.argv[1] not in ['test','release'] or not sys.stdin.isatty():sys.exit('Use provision.py test|release <new-private-directory> on a trusted terminal')
    pw={}
    for role in ROLES:
        value=getpass.getpass(role+' password ')
        if not hmac.compare_digest(value.encode(),getpass.getpass('Repeat ').encode()):sys.exit('Values did not match')
        pw[role]=value
    result=provision(pw,sys.argv[1])
    loc=Path(sys.argv[2]);loc.mkdir(mode=0o700,parents=False,exist_ok=False)
    for k,v in result.items():
        with os.fdopen(os.open(loc/k,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600),'w') as out:out.write(v)
    print('Created two restricted configuration files. Never commit them or include them in a release.')

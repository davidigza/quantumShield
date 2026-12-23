"""Initialize only a new temporary Firefox NSS database with a public test CA."""
import base64
import ctypes as c
from pathlib import Path
import sys

profile = Path.cwd() / "profile"
profile.mkdir(mode=0o700)
glue = c.CDLL(str(Path(sys.argv[1]).with_name("libmozglue.dylib")))
lib = c.CDLL(sys.argv[1])
ptr = c.c_void_p
string = c.c_char_p
integer = c.c_int


class Item(c.Structure):
    _fields_ = [('type', integer), ('data', string), ('length', c.c_uint)]


def call(name, result, types, *args):
    fn = getattr(lib, name)
    fn.restype = result
    fn.argtypes = types
    value = fn(*args)
    if (result == ptr and not value) or (result == integer and value != 0):
        raise RuntimeError(name)
    return value


der = base64.b64decode(sys.stdin.read(), validate=True)
item = Item(0, der, len(der))
trust = (c.c_uint * 3)()
call('NSS_InitReadWrite', integer, [string], b'sql:' + bytes(profile))
db = call('CERT_GetDefaultCertDB', ptr, [])
cert = call('CERT_NewTempCertificate', ptr, [ptr, ptr, string, integer, integer],
            db, c.byref(item), None, 0, 1)
slot = call('PK11_GetInternalKeySlot', ptr, [])
call("PK11_InitPin", integer, [ptr, string, string], slot, None, b"")
call('PK11_ImportCert', integer, [ptr, ptr, c.c_ulong, string, integer],
     slot, cert, 0, b'QS temporary loopback', 0)
call('CERT_DecodeTrustString', integer, [ptr, string], trust, b'C,,')
call('CERT_ChangeCertTrust', integer, [ptr, ptr, ptr], db, cert, trust)
call('PK11_FreeSlot', None, [ptr], slot)
call('CERT_DestroyCertificate', None, [ptr], cert)
call('NSS_Shutdown', integer, [])

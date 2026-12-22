"""Warcraft Logs public API client for the dedicated officer task on Windows.

Only the Windows user who provisions the file can unseal it. The Worker,
browser storage, process environment and Watcher log never need the pair.
"""
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import re
import stat

LOCATION = Path.home() / '.olympus-verify' / 'warcraft-logs.dpapi'


class _Blob(ctypes.Structure):
    _fields_ = [('length', wintypes.DWORD), ('ptr', ctypes.c_void_p)]


def _dpapi(value, seal):
    if os.name != 'nt' or not 0 < len(value) <= 8192:
        raise ValueError('requires Windows user protection')
    api = ctypes.WinDLL('crypt32', use_last_error=True)
    free = ctypes.WinDLL('kernel32', use_last_error=True).LocalFree
    free.argtypes = [ctypes.c_void_p]
    free.restype = ctypes.c_void_p
    func = api.CryptProtectData if seal else api.CryptUnprotectData
    func.argtypes = [ctypes.POINTER(_Blob), ctypes.c_void_p, ctypes.POINTER(_Blob),
                     ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(_Blob)]
    func.restype = wintypes.BOOL
    raw = ctypes.create_string_buffer(value)
    source = _Blob(len(value), ctypes.addressof(raw))
    result = _Blob()
    try:
        # UI_FORBIDDEN, never LOCAL_MACHINE. The user task may run unattended.
        if not func(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(result)):
            raise ValueError('credential protection failed')
        return ctypes.string_at(result.ptr, result.length)
    finally:
        ctypes.memset(ctypes.addressof(raw), 0, len(raw))
        if result.ptr:
            ctypes.memset(result.ptr, 0, result.length)
            free(result.ptr)


def _pair(client, key):
    if (type(client) is not str or type(key) is not str or
            not re.fullmatch(r'[A-Za-z0-9_-]{1,128}', client) or not re.fullmatch(r'[!-~]{1,512}', key)):
        raise ValueError('invalid Warcraft Logs client')
    return client, key


def provision(client, key, path=LOCATION):
    data = json.dumps(_pair(client, key)).encode()
    encrypted = _dpapi(data, True)
    if _dpapi(encrypted, False) != data:
        raise ValueError('credential readback failed')
    # A second setup must never destroy an existing credential.
    with path.open('xb') as dest:
        dest.write(encrypted)


def read_client(path=LOCATION):
    if not path.exists():
        return None
    item = path.stat(follow_symlinks=False)
    if not stat.S_ISREG(item.st_mode) or item.st_nlink != 1 or not 0 < item.st_size <= 8192:
        raise ValueError('protected file unavailable')
    obj = json.loads(_dpapi(path.read_bytes(), False))
    if type(obj) is not list or len(obj) != 2:
        raise ValueError('invalid protected file')
    return _pair(*obj)

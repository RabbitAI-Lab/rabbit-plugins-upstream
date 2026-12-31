"""Managed personal-artifact output boundary; local consent is not host isolation.

No credential access, network, installation, or background deletion. A caller with
arbitrary code execution as the same OS user can edit its own records; this is a
workflow and private-filesystem boundary, not a sandbox or authentication service.
"""
import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import re
import sys
import time
import session_store as store

EXPECTED={'birth':'chart.json','event':'fusion.json','auxiliary':'candidates.json'}
MAX_BYTES=10_000_000

def _path(value):
    p=Path(value)
    if '..' in p.parts:raise store.SessionError('Output must not contain parent traversal / 输出路径不允许上级跳转')
    return p if p.is_absolute() else Path.cwd()/p

def context(output,kind,session=None):
    if kind not in {'birth','event','auxiliary','primitive','diagram'}:raise store.SessionError('Unknown output role')
    out=_path(output)
    store._plain_path(out,exists=False)
    if out.exists() or out.is_symlink():raise store.SessionError('Refusing to replace an existing artifact / 不覆盖已有工件')
    if session:
        root=store._plain_path(_path(session))
    else:
        root=None
        for candidate in [out.parent,*list(out.parent.parents)[:3]]:
            if (candidate/store.SESSION_MARKER).exists():root=candidate;break
        if root is None:raise store.SessionError('Personal output requires an active consented session; use session_store.py init/prepare/confirm/run / 请先取得会谈保存同意')
    record=store.load_session(root)
    if kind in EXPECTED:
        if out!=root/EXPECTED[kind]:raise store.SessionError('Output is fixed to this session and role')
    elif kind=='diagram':
        if out!=root/'diagram-output':raise store.SessionError('Diagram directory must be this session/diagram-output')
    else:
        # Intermediate calculations only within a private, disposable event dir.
        if out.name!='chart.json' or out.parent.parent!=root or not re.fullmatch(r'laoshifu-event-[A-Za-z0-9_-]+',out.parent.name):raise store.SessionError('Primitive file output must be an intermediate chart inside a managed event session')
    if kind == 'primitive':store._permissions([out.parent])
    return out,root,record

def check(output,kind,session=None):
    out,root,record=context(output,kind,session)
    return {'session':str(root),'output':str(out),'expiresAt':record['expiresAt']}

def write_json(output,value,kind,session=None):
    out,root,_=context(output,kind,session)
    data=json.dumps(value,ensure_ascii=False,indent=2).encode('utf-8')
    if len(data)>MAX_BYTES:raise store.SessionError('Output exceeds managed artifact size')
    with store._lock(root.parent):
        context(out,kind,root)  # Recheck consent, expiry, parents and no replacement at commit.
        flags=os.O_WRONLY|os.O_CREAT|os.O_EXCL|getattr(os,'O_NOFOLLOW',0)|getattr(os,'O_BINARY',0)
        with os.fdopen(store.open_private_exclusive(out,flags,0o600),'wb') as f:f.write(data)
        store._regular(out)
    return str(out)

@contextmanager
def diagram_directory(output,session=None):
    out,root,_=context(output,'diagram',session)
    with store._lock(root.parent):
        context(out,'diagram',root)
        old_mask = os.umask(0o077) if os.name != 'nt' else None
        try:
            yield out
            store.load_session(root)
            for child in out.iterdir():store._regular(child)
        finally:
            if old_mask is not None:os.umask(old_mask)

def event_temp_parent(output,session=None):
    return context(output,'event',session)[1]

def main():
    p=argparse.ArgumentParser(description='Local consent/output guard; does not grant permissions')
    p.add_argument('action',choices=['check','write']);p.add_argument('--output',required=True)
    p.add_argument('--kind',choices=['birth','event','auxiliary','primitive'],required=True);p.add_argument('--session')
    a=p.parse_args()
    try:
        if a.action=='check':result=check(a.output,a.kind,a.session)
        else:
            b=sys.stdin.buffer.read(MAX_BYTES+1)
            if len(b)>MAX_BYTES:raise store.SessionError('Input too large')
            value=json.loads(b.decode('utf-8-sig'));result={'output':write_json(a.output,value,a.kind,a.session)}
        print(json.dumps(result,ensure_ascii=False));return 0
    except (ValueError,OSError,KeyError,TypeError):
        print('Managed output refused: require valid consent, unexpired private session, fixed output, no overwrite / 会谈保存边界拒绝',file=sys.stderr);return 1
if __name__=='__main__':sys.exit(main())


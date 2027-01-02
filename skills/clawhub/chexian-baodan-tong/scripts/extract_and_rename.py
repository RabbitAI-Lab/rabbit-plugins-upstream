"""Local vehicle policy copies. No directory traversal or network access."""
import argparse,hashlib,io,re,zipfile
from pathlib import Path
from pdfminer.high_level import extract_text

PLATE=re.compile(r'(?<![A-Z0-9])[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼][A-Z][A-Z0-9]{5,6}(?![A-Z0-9])')

def run(a):
    if not 1<=len(a.files)<=20:
        raise ValueError('每次限 1 至 20 份')
    records=[]
    digest=hashlib.sha256()
    seen=set()
    for i,p in enumerate(a.files,1):
        if str(p).startswith(('//','\\\\')) or p.is_symlink() or p.suffix.lower()!='.pdf' or not p.is_file():
            raise ValueError('只接受单独指定的本机 PDF')
        p=p.resolve()
        if p in seen: raise ValueError('重复选择了文件')
        seen.add(p)
        with p.open('rb') as f: data=f.read(10000001)
        if len(data)>10000000 or not data.startswith(b'%PDF-'): raise ValueError('格式或大小不支持')
        try: text=extract_text(io.BytesIO(data))
        except Exception: raise ValueError('无法读取，请人工检查') from None
        plates=set(PLATE.findall(text))
        if len(plates)!=1: raise ValueError(f'第 {i} 份无法唯一识别车牌，未归档')
        plate=plates.pop()
        name=f'{i:03}_{plate}.pdf'
        print(f'{i:03} ****{plate[-3:]}')
        digest.update(hashlib.sha256(data).digest()+name.encode())
        records.append((name,data))
    token=digest.hexdigest()[:24]
    if not a.confirm and not a.output and not a.zip:
        print('预览，尚未写入。副本名含车牌。确认码',token)
        return
    if not a.output or a.confirm!=token: raise ValueError('请重新预览并确认')
    if str(a.output).startswith(('//','\\\\')): raise ValueError('请使用本地目录')
    a.output.mkdir(mode=0o700,exist_ok=False)
    for name,data in records:
        with (a.output/name).open('xb') as f: f.write(data)
    if a.zip:
        with zipfile.ZipFile(a.output/'policies.zip','x',zipfile.ZIP_DEFLATED) as z:
            for name,data in records: z.writestr(name,data)
    print('已另存',len(records),'份，原件未修改')

if __name__=='__main__':
    ap=argparse.ArgumentParser(allow_abbrev=False)
    ap.add_argument('files',type=Path,nargs='+')
    ap.add_argument('--output',type=Path)
    ap.add_argument('--confirm')
    ap.add_argument('--zip',action='store_true')
    try: run(ap.parse_args())
    except ValueError as e: ap.error(str(e))
    except OSError: ap.error('请核对访问权限和新目录，若中途失败请检查部分副本')

"""Two anonymized excerpts in, a static side-by-side review out."""
import argparse,json,os
from html import escape
from pathlib import Path
FIELDS='保障范围 保额与比例 免赔及等待期 免责 保费与期间 理赔条件 服务证据'.split()
def read(p):
    if p.is_symlink() or not p.is_file() or p.suffix.lower()!='.json' or p.stat().st_size>100000:
        raise ValueError('请选择本地小型 JSON 摘录')
    d=json.loads(p.read_text(encoding='utf-8-sig'))
    if not isinstance(d,dict) or not d or set(d)-set(FIELDS): raise ValueError('请使用示例中的项目名')
    result={}
    for k in FIELDS:
        item=d.get(k,{})
        if not isinstance(item,dict) or set(item)-{'摘录','出处'}: raise ValueError('请按示例填写摘录和出处')
        values=[item.get(x,'') for x in ('摘录','出处')]
        if not all(isinstance(x,str) and len(x)<=4000 for x in values): raise ValueError('请提供简短文字')
        result[k]=[x.strip() for x in values]
    return result

def main():
    p=argparse.ArgumentParser()
    for k in ('policy-a','policy-b','output'):p.add_argument('--'+k,required=True,type=Path)
    a=p.parse_args()
    try:
        left,right=read(a.policy_a),read(a.policy_b)
        rows=[];table=[]
        for k in FIELDS:
            x,y=left[k],right[k]
            state='待核对' if not all(x+y) else ('摘录相同' if x[0]==y[0] else '文字有差异')
            rows.append(dict(项目=k,甲=x,乙=y,状态=state))
            def cell(pair):
                return '<td>'+escape(pair[0] or '待核对')+'<br><small>'+escape(pair[1] or '出处待核对')+'</small></td>'
            table.append('<tr><th>'+k+'</th>'+cell(x)+cell(y)+'<td>'+state+'</td></tr>')
        if a.output.suffix=='.json': body=json.dumps(rows,ensure_ascii=False,indent=2)
        elif a.output.suffix=='.html':
            body="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>两份意外险对照</title><style>body{font:16px/1.7 system-ui;color:#173350;max-width:980px;margin:5vh auto;padding:18px}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:14px;border-bottom:1px solid #cadadf;overflow-wrap:anywhere}small{color:#426264}thead{background:#e2f4f0}</style>
<h1>两份意外险，哪些条款有差别？</h1><p>仅对照所给摘录。请按出处核对原文、单位和生效条件。缺少记录不代表不承保。</p>
<table><thead><tr><th>核对项</th><th>甲</th><th>乙</th><th>状态</th></tr></thead><tbody>"""+''.join(table)+'</tbody></table></html>'
        else: raise ValueError('请选择 .html 或 .json')
        with os.fdopen(os.open(a.output,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600),'w',encoding='utf8') as f:f.write(body)
        print('报告已保存，未自动打开')
    except (ValueError,OSError) as e:p.error('请核对摘录格式、权限和新文件名。'+type(e).__name__)
if __name__=='__main__':main()

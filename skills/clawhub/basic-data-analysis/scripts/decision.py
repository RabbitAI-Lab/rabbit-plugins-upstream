"""Review a parsed table. Never infer a duplicate transaction from its value alone."""
import csv, hashlib, json, re
from decimal import Decimal
from html import escape
from pathlib import Path
import pandas as pd

def plan(df, grain='', key='', amount='', date=''):
    if df.empty: raise ValueError('没有可分析的记录')
    for col in (key,amount,date):
        if col and col not in df: raise ValueError('请核对列名 '+col)
    if key and key in (amount,date): raise ValueError('请区分标识与金额、日期')
    flags=[]
    def mark(mask,label):
        flags.extend((int(i)+1,label) for i in df.index[mask])
    blank=df.isna() | df.astype(str).apply(lambda x:x.str.strip().eq(''))
    mark(blank.any(axis=1),'缺失')
    mark(blank.all(axis=1),'空行')
    mark(df.duplicated(keep=False),'全行相同')
    eligible=df.duplicated() & False
    if key:
        repeated=df.duplicated(key,keep=False)
        mark(repeated & ~blank[key],'业务键重复')
        conflict=df.drop_duplicates()
        keys=conflict.loc[conflict.duplicated(key,keep=False),key]
        mark(df[key].isin(keys) & ~blank[key],'同键异值，保留')
        eligible=df.duplicated() & ~blank[key] & ~df[key].isin(keys)
    if date:
        mark(~blank[date] & pd.to_datetime(df[date].astype(str),errors='coerce',format='mixed').isna(),'日期待核')
    total=impact=None
    if amount:
        values=pd.to_numeric(df[amount],errors='coerce')
        invalid=~blank[amount] & (values.isna() | values.isin([float('inf'),float('-inf')]))
        mark(invalid,'非有效金额')
        mark(values.lt(0),'负值，核对退款或冲销')
        valid=values[~invalid].dropna()
        if len(valid)>=4:
            q1,q3=valid.quantile([.25,.75])
            mark((values<q1-1.5*(q3-q1))|(values>q3+1.5*(q3-q1)),'IQR 离群候选')
        if not invalid.any() and len(valid):
            def subtotal(mask):
                return sum((Decimal(str(x)) for x in df.loc[mask,amount]),Decimal(0))
            total=subtotal(~blank[amount])
            impact=subtotal(eligible & ~blank[amount])
    info=dict(grain=grain,key=key,amount=amount,date=date,rows=len(df),eligible=int(eligible.sum()),
              missing_amount=int(blank[amount].sum()) if amount else None,
              total=str(total) if total is not None else None,
              simulated=str(total-impact) if total is not None else None)
    return info,eligible,flags

def review(df,args,digest):
    folder=Path(args.output_dir)
    info,mask,flags=plan(df,args.grain,args.key,args.amount,args.date)
    info.update(sha256=digest,version='1.1.0',pandas=pd.__version__,candidate_rows=[int(i)+1 for i in df.index[mask]])
    token=hashlib.sha256(json.dumps(info,sort_keys=True).encode()).hexdigest()[:20]
    apply=bool(args.confirm)
    if apply and (args.confirm!=token or not args.grain.strip() or not args.key or not mask.any()):
        raise ValueError('请先指定每行含义和唯一键，预览实际候选，再确认对应编号')
    out=df.loc[~mask].copy() if apply else df.copy()
    scope='已确认副本' if apply else '原表解析结果'
    info.update(decision=scope,token=token,output_rows=len(out),output_total=info['simulated'] if apply else info['total'])
    with (folder/'exceptions.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f)
        w.writerow(['解析后记录序号（从1起）','复核原因'])
        w.writerows(sorted(flags))
    if apply:
        # JSON preserves text without spreadsheet formula interpretation.
        out.to_json(folder/'confirmed.json',orient='records',force_ascii=False,date_format='iso',double_precision=15)
    (folder/'decision.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8')
    display=lambda v:escape(str(v)) if v is not None and v!='' else '未指定或无法核算'
    note=('先确认一行代表什么、哪个字段唯一。没有唯一键，保留全部记录。' if not args.key else
          '核对同键同值记录是否为重复导入。分期付款和不同交易应保留。同键异值不删除。')
    for name,title,rows in [
        ('quality','数据质量 · Quality',[('原表记录',len(df)),('需核对记录',len(set(i for i,_ in flags))),('全行重复（不计首条）',int(df.duplicated().sum())),('金额缺失',info['missing_amount']),('记录明细','exceptions.csv')]),
        ('impact','处理影响 · Impact',[('业务粒度',args.grain),('唯一键',args.key),('金额列',args.amount),('原表已知金额',info['total']),('可移除候选数',info['eligible']),('模拟处理后已知金额',info['simulated']),('本次输出记录',len(out)),('本次已知金额',info['output_total']),('预览编号',token)])]:
        body=''.join(f'<tr><th>{k}</th><td>{display(v)}</td></tr>' for k,v in rows)
        (folder/(name+'.html')).write_text(f"""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{{max-width:680px;margin:6vh auto;padding:18px;color:#15334b;font:16px/1.7 system-ui}}table{{width:100%;border-collapse:collapse}}th,td{{padding:12px;text-align:left;border-bottom:1px solid #cbdce2;overflow-wrap:anywhere}}p{{background:#e9f7f4;padding:16px}}a{{color:#00655e}}</style>
<small>wuwenbin · v1.1.0 · {scope}</small><h1>{title}</h1><p>{note}</p><table>{body}</table>
<p>异常清单基于原表。金额仅统计已知值，不补零，不换算币种。模拟不代表已执行。请保留原文件。</p>
<a href="quality.html">数据质量</a>　<a href="impact.html">影响预览</a>　<a href="exceptions.csv">复核清单</a></html>""",encoding='utf8')
    return out,[f"{scope}，原表 {len(df)} 行，候选 {info['eligible']} 行，输出 {len(out)} 行。",
                f"原表已知金额 {display(info['total'])}，本次已知金额 {display(info['output_total'])}。",note],info

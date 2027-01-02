from scripts.analyze import clean_data, pd
df=pd.DataFrame({'customer':['A','A','B'],'amount':[100,100,300]})
out,log=clean_data(df)
assert out.equals(df) and out.amount.sum()==500 and '1 行' in log[0]
df.loc[2,'amount']=None
assert clean_data(df)[0].equals(df)
print('OK 500 + missing')
from scripts.decision import plan,review
from scripts.analyze import load_data
from pathlib import Path
from types import SimpleNamespace
import tempfile,json
from decimal import Decimal
cases=[]
def check(name,result):
    assert result,name
    cases.append(name)
for label,keys,amounts,n in [
    ('distinct',['A','B'],[1,1],0),('pair',['A','A'],[1,1],1),
    ('triple',['A']*3,[1]*3,2),('conflict',['A']*3,[1,1,2],0),
    ('partial',['A','A','B','B'],[1,1,2,3],1),
    ('blank',['',''],[0,0],0),('null',[None,None],[1,1],0),
    ('whitespace',[' ',' '],[1,1],0),('leading zeros',['01','1'],[1,1],0),
    ('refund',['A','A'],[-1,-1],1),('zero',['A','A'],[0,0],1),
    ('unicode',['单','单'],[1,1],1)]:
    d=pd.DataFrame(dict(id=keys,amount=amounts))
    check(label,plan(d,key='id')[0]['eligible']==n)
for label,values,reason in [('missing',[None,1],'缺失'),('negative',[-1,1],'负值'),('invalid',['bad','1'],'非有效'),('outlier',[1,1,1,1,100],'IQR'),('space',[' ','1'],'缺失'),('infinite',[float('inf')],'非有效')]:
    check(label,any(reason in x for _,x in plan(pd.DataFrame(dict(a=values)),amount='a')[2]))
for label,values,total in [('cents',[0.1,0.2],'0.3'),('net',[-1,2],'1'),('unknown',[None],None),('bad',['x'],None),('mixed',[None,2],'2.0')]:
    check(label,plan(pd.DataFrame(dict(a=values)),amount='a')[0]['total']==total)
check('date',any('日期' in x for _,x in plan(pd.DataFrame({'d':['2026-02-30']}),date='d')[2]))
for name,kw in [('no key',dict(key='x')),('no amount',dict(amount='q')),('same',dict(amount='id',key='id')),('no date',dict(date='d'))]:
    try: plan(d,**kw)
    except ValueError: check(name,True)
    else: raise AssertionError(name)
with tempfile.TemporaryDirectory() as folder:
    base=Path(folder)
    sample=Path(__file__).parent/'examples/payments.csv'
    df=load_data(str(sample),'id')
    check('csv',df.id.iloc[0]=='001')
    for ext in ['xlsx','json']:
        p=base/('test.'+ext)
        if ext=='xlsx': df.to_excel(p,index=False)
        else: df.to_json(p,orient='records')
        check(ext,load_data(str(p),'id').id.iloc[0]=='001')
    args=SimpleNamespace(output_dir=folder,grain='payment',key='id',amount='amount',date='date',confirm='')
    result,_,info=review(df,args,'a')
    check('preserve',result.equals(df) and not (base/'confirmed.json').exists())
    check('preview',info['total']=='500' and info['simulated']=='400')
    check('no inferred key',plan(df)[0]['eligible']==0)
    args.confirm=info['token']
    try: review(df,args,'b')
    except ValueError: check('stale',True)
    else: raise AssertionError('changed input')
    result,_,info=review(df,args,'a')
    check('copy',result.amount.sum()==400 and len(json.loads((base/'confirmed.json').read_text()))==2)
    check('original',df.amount.sum()==500)
print(len(cases),'business checks passed')

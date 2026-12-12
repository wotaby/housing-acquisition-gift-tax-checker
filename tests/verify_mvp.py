import json, random, subprocess, sys, os, copy
HERE = os.path.dirname(os.path.abspath(__file__))
GEN=[(2000000,10,0),(3000000,15,100000),(4000000,20,250000),(6000000,30,650000),(10000000,40,1250000),(15000000,45,1750000),(30000000,50,2500000),(10**18,55,4000000)]
SPE=[(2000000,10,0),(4000000,15,100000),(6000000,20,300000),(10000000,30,900000),(15000000,40,1900000),(30000000,45,2650000),(45000000,50,4150000),(10**18,55,6400000)]
def rt(t,x):
    for lim,r,d in t:
        if x<=lim: return x*r//100-d
def nn(v): return max(0,int(v)) if isinstance(v,(int,float)) else 0
def base():
    return dict(houseType='energy_saving',overrideLimit=-1,age=30,income=5000000,area=75,resident=True,pastExempt=0,
      a=dict(housing=10000000,other=0,method='calendar',pastSeisan=0,age=60),b=dict(housing=0,other=0,method='calendar',pastSeisan=0,age=60),
      inlaw=0,calBasic=1100000,seisanBasic=1100000,seisanSpecial=25000000,order='A_FIRST')
def ref(p):
    if p['overrideLimit']>=0: lim=p['overrideLimit']
    elif p['age']<18 or not p['resident'] or p['area']<40 or p['area']>240 or p['income']>(10**7 if p['area']<50 else 2*10**7): lim=0
    else: lim=max(0,(10**7 if p['houseType']=='energy_saving' else 5*10**6)-p['pastExempt'])
    A,B=p['a'],p['b']; ha,hb=A['housing'],B['housing']
    if p['order']=='B_FIRST': eb=min(hb,lim); ea=min(ha,max(0,lim-eb))
    else: ea=min(ha,lim); eb=min(hb,max(0,lim-ea))
    cs=0; cg=p['inlaw']; seis=[]; tot=0
    for d,h,e in ((A,ha,ea),(B,hb,eb)):
        amt=h-e+d['other']
        if d['method']=='seisan': seis.append((amt,d['pastSeisan'])); tot+=amt
        elif p['age']>=18: cs+=amt
        else: cg+=amt
    stax=0; add=0
    for amt,past in seis:
        bd=min(amt,p['seisanBasic']*amt//tot) if tot>0 else 0
        aft=max(0,amt-bd); av=max(0,p['seisanSpecial']-past); u=min(aft,av)
        tx=max(0,aft-u)//1000*1000; stax+=tx*20//100//100*100; add+=aft
    ct=cs+cg; cal=0
    if ct>p['calBasic']:
        t=(ct-p['calBasic'])//1000*1000
        if cg==0: cal=rt(SPE,t)//100*100
        elif cs==0: cal=rt(GEN,t)//100*100
        else: cal=((rt(SPE,t)*cs+rt(GEN,t)*cg)//ct)//100*100
    return dict(total_housing_exempt_used=ea+eb,calendar_tax_total=cal,seisan_tax_total=stax,inheritance_addback_total=add,total_gift_tax=cal+stax,
      filing_required=(ea+eb)>0 or tot>p['seisanBasic'] or ct>p['calBasic'])
def run(cases):
    r=subprocess.run(['node',os.path.join(HERE,'calc_cli.js')],input=json.dumps(cases),capture_output=True,text=True)
    if r.returncode: print(r.stderr); sys.exit(2)
    return json.loads(r.stdout)
total=0; fail=0
def chk(name,got,exp):
    global total,fail; total+=1
    for k,v in exp.items():
        if got.get(k)!=v: fail+=1; print('FAIL',name,k,got.get(k),'!=',v); return
def mod(**kw):
    p=base()
    for k,v in kw.items():
        if k in('a','b'): p[k].update(v)
        else: p[k]=v
    return p
named=[]
named.append(('T01',mod(a=dict(housing=10**7)),dict(total_housing_exempt_used=10**7,total_gift_tax=0,filing_required=True)))
named.append(('T02',mod(houseType='general',a=dict(housing=10**7)),dict(total_housing_exempt_used=5*10**6,calendar_tax_total=485000,total_gift_tax=485000)))
named.append(('T03',mod(houseType='general',a=dict(housing=4*10**7,method='seisan',age=59),b=dict(housing=2*10**7,method='seisan',age=58)),dict(seisan_tax_total=1860000,total_gift_tax=1860000)))
named.append(('T04a',mod(a=dict(housing=0),inlaw=5*10**6,overrideLimit=0),dict(total_housing_exempt_used=0,calendar_tax_total=530000)))
named.append(('T04b',mod(a=dict(housing=4*10**6),inlaw=10**6,overrideLimit=0),dict(calendar_tax_total=494000)))
named.append(('T05',mod(area=45,income=12000000,a=dict(housing=10**7)),dict(exempt_status='INELIGIBLE_INCOME_OVER',total_housing_exempt_used=0,total_gift_tax=1770000)))
named.append(('T06cal',mod(a=dict(housing=3*10**7)),dict(total_gift_tax=5855000)))
named.append(('T06sei',mod(a=dict(housing=3*10**7,method='seisan')),dict(total_gift_tax=0,inheritance_addback_total=18900000)))
res=run([c for _,c,_ in named])
for (nm,_,e),g in zip(named,res): chk(nm,g,e)
t03=res[2]['seisan']; chk('T03detail',{'a':t03[0]['basicDeduction'],'b':t03[1]['basicDeduction'],'carry':t03[1]['specialCarry'],'tb':t03[1]['tax']},{'a':700000,'b':400000,'carry':5400000,'tb':0})
# boundaries
cases=[]
for v in (0,1,1099999,1100000,1100999,1101000,1101001,2101000,2101001,3101000,3101001,4101000,4101001,6101000,6101001,10**7,10**7+1,11100000,11101001,16100000,16100001,31100000,31100001,46100000,46100001,60**5):
    p=mod(a=dict(housing=0,other=v)); cases.append(p); q=copy.deepcopy(p); q['inlaw']=v; cases.append(q)
    q=copy.deepcopy(p); q['a']['method']='seisan'; cases.append(q)
for ar in (39.9,40,49.9,50,240,240.1):
    for inc in (10**7,10**7+1,2*10**7,2*10**7+1): cases.append(mod(area=ar,income=inc))
for ag in (17,18): cases.append(mod(age=ag,a=dict(housing=3*10**7)))
random.seed(118)
for _ in range(1500):
    p=mod(houseType=random.choice(['energy_saving','general']),age=random.choice([16,18,25,40]),income=random.choice([0,5*10**6,10**7,10**7+1,2*10**7,2*10**7+1,3*10**7]),
      area=random.choice([30,40,45,50,75,240,250]),resident=random.random()>0.1,pastExempt=random.choice([0,0,5*10**6,2*10**6]),
      overrideLimit=random.choice([-1,-1,-1,0,3*10**6]),order=random.choice(['A_FIRST','B_FIRST']),inlaw=random.choice([0,0,10**6,random.randrange(0,10**7)]),
      a=dict(housing=random.randrange(0,6*10**7),other=random.choice([0,random.randrange(0,5*10**6)]),method=random.choice(['calendar','seisan']),pastSeisan=random.choice([0,0,10**7,25*10**6])),
      b=dict(housing=random.choice([0,random.randrange(0,6*10**7)]),other=random.choice([0,random.randrange(0,5*10**6)]),method=random.choice(['calendar','seisan']),pastSeisan=random.choice([0,0,10**7])))
    cases.append(p)
res=run(cases)
for i,(p,g) in enumerate(zip(cases,res)): chk('case%d'%i,g,ref(p))
# invalid input: no NaN
bad=[mod(a=dict(housing=x,other=x)) for x in ('',None,-5,'abc')]
for g in run(bad):
    total+=1
    if any(isinstance(v,float) and v!=v for v in g.values()) or 'NaN' in json.dumps(g) or g['total_gift_tax']<0: fail+=1; print('FAIL invalid')
print('TOTAL=%d FAIL=%d'%(total,fail)); sys.exit(1 if fail else 0)

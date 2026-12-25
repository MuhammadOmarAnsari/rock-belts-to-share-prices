from pathlib import Path
import csv, json, math
import numpy as np
root=Path(__file__).resolve().parent
rows=list(csv.DictReader((root/'event_prices.csv').open(encoding='utf8')))
dates=[r['date'] for r in rows]
c=json.loads((root/'results.json').read_text(encoding='utf8'))

names=list(rows[0])[4:14]
events={k:dates.index(v) for k,v in dict(octCoal='2021-10-11',aprCoal='2022-04-29',chamoli='2021-02-08',teesta='2023-10-05').items()}
def returns(symbol, inds):
 return np.array([100*(float(rows[i][symbol])/float(rows[i-1][symbol])-1) for i in inds])
def fit(center, ycols, factors=('NIFTY50',), lo=-1, hi=1, tstart=-75, excluded=()):
 t=[i for i in range(center+tstart,center-10) if dates[i] not in excluded]
 w=list(range(center+lo,center+hi+1))
 x=np.column_stack([np.ones(len(t)),*[returns(s,t) for s in factors]])
 f=np.column_stack([np.ones(len(w)),*[returns(s,w) for s in factors]])
 y=np.mean([returns(s,t) for s in ycols],axis=0); yf=np.mean([returns(s,w) for s in ycols],axis=0)
 b=np.linalg.lstsq(x,y,rcond=None)[0]
 u=y-x@b; z=f.sum(axis=0); df=len(y)-len(b)
 cv=np.dot(u,u)/df*(len(w)+z@np.linalg.inv(x.T@x)@z)
 return float(np.sum(yf-f@b)),math.sqrt(cv),df
def p_val(car,se,df):
 t=abs(car/se)
 # Integrate opposite tail with Gauss-Legendre quadrature in the angular transform.
 x,w=np.polynomial.legendre.leggauss(64); lo=math.atan(t/math.sqrt(df)); hi=math.pi/2
 return float(np.dot(w,np.cos((x+1)*(hi-lo)/2+lo)**(df-1))*(hi-lo)*math.exp(math.lgamma((df+1)/2)-math.lgamma(df/2))/math.sqrt(math.pi))
def check(ref, params, label):
 car,se,df=fit(*params); p=p_val(car,se,df)
 np.testing.assert_allclose([car,se,p],[ref[x] for x in ('car','se','p')],rtol=0,atol=2e-9,err_msg=str(label))
 return car,se
audit={}
for event,i in events.items():
 audit[event]={}
 for label,cols in [('basket',names),*[(s,[s]) for s in names]]:
  obj=c['analyses'][event][label]['w11']; car,se=check(obj,(i,cols),(event,label))
  audit[event][label]=[car,se]
 for spec,p in dict(next=(i,names,('NIFTYNEXT50',)),both=(i,names,('NIFTY50','NIFTYNEXT50')),five=(i,names,('NIFTY50',),-2,2),pre=(i,names,('NIFTY50',),-5,-3),post=(i,names,('NIFTY50',),2,4),trail10=(i,names,('NIFTY50',),0,9),train50=(i,names,('NIFTY50',),-1,1,-60)).items():
  check(c['extended'][event][spec],p,(event,spec))
for group in [names,['basket']]:
 o=sorted((c['analyses'][event][s]['w11'] for event in events for s in group),key=lambda q:q['p'])
 h=0
 for j,q in enumerate(o):
  h=max(h,min(1,q['p']*(len(o)-j)))
  assert abs(h-q['holm'])<1e-12
print('Independent QR OLS and quadrature verified 44 primary and 28 sensitivity CARs, standard errors and p-values, plus 44 Holm values.')
print('Portfolio t(63) 95% cut-off endpoints:')
for event,i in events.items():
 car,se=audit[event]['basket']; print(event,car-1.99834054*se,car+1.99834054*se, dates[i-75],dates[i-11])
print('Teesta excluding 20 July 2023 from the estimation sample:')
for label, cols in [('Reliance', ['RELIANCE']), ('Portfolio', names)]:
 car,se,df=fit(events['teesta'],cols,excluded=('2023-07-20',))
 print(f'{label}: CAR {car:+.6f}, p {p_val(car,se,df):.6f}')
 print(f'Training observations: {df+2}')
off=json.loads((root/'official_price_spotcheck.json').read_text(encoding='utf8'))
official={r['date']:r for r in off}
cohort_max=portfolio_max=0
for e,i in events.items():
 span=[official[dates[j]] for j in range(i-2,i+2)]
 for o in span:
  for sym,val in o['indices'].items():
   assert val==float(rows[dates.index(o['date'])][sym.upper().replace(' ','')])
 def delta(sym):
  d=0
  for a,b in zip(span,span[1:]):
   j=dates.index(b['date'])
   x,y=(o['equity'][sym] for o in (a,b))
   d+=100*(y/x-1)-returns(sym,[j])[0]
  return d
 ds=[delta(sym) for sym in names]
 cohort_max=max(cohort_max,max(map(abs,ds)))
 portfolio_max=max(portfolio_max,abs(sum(ds)/len(ds)))
 if e in ['octCoal','aprCoal']:
  print(f'{e}: Coal India shift using exchange event returns {delta("COALINDIA"):+.6f} pp')
assert len(official)==16
assert cohort_max<0.037 and portfolio_max<0.005
print(f'Exchange checks: 32 index closes match; maximum firm shift {cohort_max:.6f} pp and portfolio shift {portfolio_max:.6f} pp.')

import {readFileSync, writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const lines=readFileSync(new URL("./event_prices.csv",import.meta.url),"utf8").trim().split(/\r?\n/);
const [blockField,dateField,niftyField,nextField,...symbols]=lines.shift().split(",");
assert.deepEqual([blockField,dateField,niftyField,nextField],["block","date","NIFTY50","NIFTYNEXT50"]);
const index={}, next={}, prices=Object.fromEntries(symbols.map(s=>[s,{}])), blockOf={};
for(const line of lines){
 const [block,date,ix,nx,...values]=line.split(",");
 assert(!blockOf[date] && values.length===symbols.length);
 blockOf[date]=block;index[date]=+ix;next[date]=+nx;
 assert(index[date]>0 && next[date]>0);
 symbols.forEach((s,j)=>{if(values[j]!==""){const price=+values[j];assert(price>0);prices[s][date]=price;}});
}
const names="RELIANCE HDFCBANK TCS BHARTIARTL ICICIBANK SBIN INFY BAJFINANCE HINDUNILVR ITC".split(" ");
const comparison=["COALINDIA","NTPC"];
const dates=Object.keys(index).sort();
const events={octCoal:"2021-10-11",aprCoal:"2022-04-29",chamoli:"2021-02-08",teesta:"2023-10-05",earlyCoal:"2021-10-05",teestaFlood:"2023-10-04",mayCoal:"2022-05-02"};
function ret(series,i){assert(blockOf[dates[i]]===blockOf[dates[i-1]],'Return crosses event blocks');const a=series[dates[i]],b=series[dates[i-1]];if(!a||!b)throw Error("missing "+dates[i]+" or "+dates[i-1]);return 100*(a/b-1)}
function avg(a){return a.reduce((s,x)=>s+x,0)/a.length}
function sum(a){return a.reduce((s,x)=>s+x,0)}
function lenDates(lo,hi){return Array.from({length:hi-lo+1},(_,i)=>i+lo)}
function pStudent(t,df){ // Numerical integration of Student's t via t = sqrt(df) tan(theta).
 const integrand=x=>Math.cos(x)**(df-1);
 function integ(b){const n=1024,h=b/n;let s=integrand(0)+integrand(b);for(let i=1;i<n;i++)s+=(i%2?4:2)*integrand(i*h);return s*h/3;}
 return Math.max(0,1-integ(Math.atan(Math.abs(t)/Math.sqrt(df)))/integ(Math.PI/2));
}
function model(centre,s,first=-75,last=-11){
 const market=i=>ret(index,i);
 const stock=s==="basket"?i=>avg(names.map(n=>ret(prices[n],i))):i=>ret(prices[s],i);
 const tr=lenDates(centre+first,centre+last);
 const x=tr.map(market),y=tr.map(stock),n=x.length,xm=avg(x),ym=avg(y);
 const sxx=sum(x.map(i=>(i-xm)**2));
 const b=sum(x.map((i,j)=>(i-xm)*(y[j]-ym)))/sxx,a=ym-b*xm;
 const sigma=Math.sqrt(sum(x.map((i,j)=>(y[j]-a-b*i)**2))/(n-2));
 const win=(lo,hi)=>{
  const e=lenDates(centre+lo,centre+hi),L=e.length,m=e.map(market),v=e.map(stock);
  const car=sum(v.map((r,j)=>r-a-b*m[j]));
  const se=sigma*Math.sqrt(L+L**2/n+(sum(m)-L*xm)**2/sxx);
  const placebo=tr.slice(0,n-L+1).map(i=>sum(lenDates(i,i+L-1).map(j=>stock(j)-a-b*market(j))));
  return {car,se,p:pStudent(car/se,n-2),mp:sum(v)-sum(m),raw:v.reduce((r,u)=>r*(1+u/100),1)*100-100,market:m.reduce((r,u)=>r*(1+u/100),1)*100-100,emp:(1+placebo.filter(z=>Math.abs(z)>=Math.abs(car)).length)/(1+placebo.length),dates:e.map(i=>dates[i])}
 };
 return {a,b,sigma,est:[dates[tr[0]],dates[tr.at(-1)]],n,w0:win(0,0),w01:win(0,1),w11:win(-1,1),w22:win(-2,2),w33:win(-3,3),maxTrain:x.map((_,j)=>[dates[tr[j]],y[j]]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))[0]};
}
const analyses={};
for(const [name,date] of Object.entries(events)){
 const i=dates.indexOf(date); if(i<0)throw Error(date);
 analyses[name]={};
 for(const s of [...names,"basket",...comparison])analyses[name][s]=model(i,s);
}
function holm(rows){
 const sorted=rows.slice().sort((a,b)=>a[2]-b[2]);let prev=0;
 for(let i=0;i<sorted.length;i++){
  const [key,s,p]=sorted[i];prev=Math.max(prev,Math.min(1,p*(sorted.length-i)));
  analyses[key][s].w11.holm=prev;
 }
}
const primaries=["octCoal","aprCoal","chamoli","teesta"];
holm(primaries.flatMap(e=>names.map(s=>[e,s,analyses[e][s].w11.p])));
holm(primaries.map(e=>[e,"basket",analyses[e].basket.w11.p]));
const primary=primaries;
const market=j=>ret(index,j),alt=j=>ret(next,j);
const factors={nifty:j=>[1,market(j)],next:j=>[1,alt(j)],both:j=>[1,market(j),alt(j)]};
const getStock=s=>j=>ret(prices[s],j);
const getBasket=g=>j=>avg(g.map(s=>ret(prices[s],j)));
const B=getBasket(names);
const diff=(lhs,rhs)=>j=>lhs(j)-rhs(j);
const dot=(x,y)=>sum(x.map((a,j)=>a*y[j]));
function solve(A,b){
 const n=b.length,M=A.map((row,i)=>[...row,b[i]]);
 for(let k=0;k<n;k++){
  let p=k;for(let i=k+1;i<n;i++){if(Math.abs(M[i][k])>Math.abs(M[p][k]))p=i;}
  [M[p],M[k]]=[M[k],M[p]];
  const d=M[k][k];if(Math.abs(d)<1e-12)throw Error("rank");
  M[k]=M[k].map(c=>c/d);
  for(let j=0;j<n;j++){if(j!==k){const f=M[j][k];M[j]=M[j].map((c,k2)=>c-f*M[k][k2]);}}
 }
 return M.map(row=>row[n]);
}
function fit(y,x,train){
 const X=train.map(x),Y=train.map(y),cols=X[0].map((_,j)=>X.map(r=>r[j]));
 const cross=cols.map(c=>cols.map(d=>dot(c,d))),b=solve(cross,cols.map(c=>dot(c,Y)));
 const df=train.length-b.length;
 const res=j=>y(j)-dot(x(j),b);
 const sigma=Math.sqrt(sum(train.map(j=>res(j)**2))/df);
 function test(w){
  const z=x(w[0]).map((_,k)=>sum(w.map(j=>x(j)[k])));
  const se=sigma*Math.sqrt(w.length+dot(z,solve(cross,z)));
  const car=sum(w.map(res)); const p=pStudent(car/se,df);
  return {car,p,se};
 }
 return {test,b,res};
}

const data={};
const fin=["HDFCBANK","ICICIBANK","SBIN","BAJFINANCE"],tech=["TCS","INFY"],consumer=["HINDUNILVR","ITC"];
const getCI=(r,t)=>[r.car-t*r.se,r.car+t*r.se];
function holmValues(p){
 const sorted=p.map((x,i)=>[x,i]).sort((a,b)=>a[0]-b[0]);let last=0;const out=[];
 sorted.forEach(([x,i],j)=>{last=Math.max(last,Math.min(1,(p.length-j)*x));out[i]=last});return out;
}
const resTest=(i,y,f="nifty")=>fit(y,factors[f],lenDates(i-75,i-11));
for(const e of primary){
 const i=dates.indexOf(events[e]),tr=lenDates(i-75,i-11),win=(a,b)=>lenDates(i+a,i+b),w=win(-1,1);
 const n=resTest(i,B);
 const r={
  next:resTest(i,B,"next").test(w),both:resTest(i,B,"both").test(w),main:n.test(w),five:n.test(win(-2,2)),
  pre:n.test(win(-5,-3)),post:n.test(win(2,4)),late:n.test(win(5,9)),
  raw10:sum(win(0,9).map(B)),trail10:n.test(win(0,9)),
  train50:fit(B,factors.nifty,lenDates(i-60,i-11)).test(w),
  absSign:names.filter(s=>resTest(i,getStock(s)).test(w).car>0).length,
  benchDates:w.map(j=>[dates[j],index[dates[j]],next[dates[j]]]),
  model:n.b
 };
 const omit=names.map(s=>[s,resTest(i,getBasket(names.filter(n=>n!==s))).test(w)]);r.omit=omit;
 const splits={finTech:diff(getBasket(fin),getBasket(tech)),fin:getBasket(fin),tech:getBasket(tech),consumer:getBasket(consumer)};
 r.groups=Object.fromEntries(Object.entries(splits).map(([s,y])=>[s,resTest(i,y).test(w)]));
 const d=e==="chamoli"?"NTPC":e==="teesta"?"NHPC":"COALINDIA";
 r.direct={s:d,standalone:resTest(i,getStock(d)).test(w),spread:resTest(i,diff(getStock(d),B)).test(w)};
 const pseudo=tr.slice(0,-2).map(j=>{
  const h=lenDates(j,j+2),exclude=new Set(h),t=tr.filter(k=>!exclude.has(k));
  return fit(B,factors.nifty,t).test(h).car;
 });
 r.placebo={n:pseudo.length,p:(1+pseudo.filter(v=>Math.abs(v)>=Math.abs(r.main.car)).length)/(pseudo.length+1),sorted:pseudo.sort((a,b)=>a-b)};
 const pBreadth=[];
 for(const j of tr.slice(0,-2)){
  const h=lenDates(j,j+2),exclude=new Set(h),t=tr.filter(k=>!exclude.has(k));
  pBreadth.push(names.filter(s=>fit(getStock(s),factors.nifty,t).test(h).car>0).length);
 }
 r.breadthP=(1+pBreadth.filter(k=>Math.abs(k-5)>=Math.abs(r.absSign-5)).length)/(pBreadth.length+1);
 function tost(m){ const c=r.main.car,se=r.main.se,t1=(c+m)/se,t2=(m-c)/se;return Math.max(t1>=0?pStudent(t1,63)/2:1-pStudent(t1,63)/2,t2>=0?pStudent(t2,63)/2:1-pStudent(t2,63)/2);}
 r.eq={p05:tost(.5),p1:tost(1),p15:tost(1.5),ci:getCI(r.main,1.6694)};
 data[e]=r;
}
for(const f of ["next","both","five"])holmValues(primary.map(e=>data[e][f].p)).forEach((p,i)=>data[primary[i]][f].holm=p);
holmValues(primary.flatMap(e=>["pre","post"].map(f=>data[e][f].p))).forEach((p,i)=>data[primary[Math.floor(i/2)]][["pre","post"][i%2]].holm=p);
holmValues(primary.map(e=>data[e].direct.spread.p)).forEach((p,i)=>data[primary[i]].direct.spread.holm=p);
holmValues(primary.map(e=>data[e].groups.finTech.p)).forEach((p,i)=>data[primary[i]].groups.finTech.holm=p);
holmValues(primary.map(e=>data[e].eq.p1)).forEach((p,i)=>data[primary[i]].eq.adj1=p);

holmValues(primary.flatMap(e=>data[e].omit.map(v=>v[1].p))).forEach((p,i)=>data[primary[Math.floor(i/10)]].omit[i%10][1].holm=p);
for(const pKey of ["p05","p15"]){
 holmValues(primary.map(e=>data[e].eq[pKey])).forEach((p,i)=>data[primary[i]].eq[pKey+"Holm"]=p);
}
const itPeer=getBasket(["HCLTECH","WIPRO","TECHM"]),bankPeer=getBasket(["AXISBANK","KOTAKBANK","INDUSINDBK"]);
const sector=primary.map(e=>{
 const i=dates.indexOf(events[e]),tr=lenDates(i-75,i-11),w=lenDates(i-1,i+1);
 const itModel=j=>[1,market(j),itPeer(j)],bankModel=j=>[1,market(j),bankPeer(j)];
 return {e,it:fit(getBasket(tech),itModel,tr).test(w),bank:fit(getBasket(["HDFCBANK","ICICIBANK","SBIN"]),bankModel,tr).test(w),
  TCS:fit(getStock("TCS"),itModel,tr).test(w),SBIN:fit(getStock("SBIN"),bankModel,tr).test(w)};
});
holmValues(sector.flatMap(o=>[o.it.p,o.bank.p])).forEach((p,i)=>sector[Math.floor(i/2)][i%2?"bank":"it"].holm=p);
const v=primary.map(e=>data[e].main.car), observedDifference=avg(v.slice(2))-avg(v.slice(0,2)), allocations=[];
for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)allocations.push(avg([v[i],v[j]])-avg(v.filter((_,k)=>k!==i&&k!==j)));
const labelPermutationP=allocations.filter(x=>Math.abs(x)+1e-10>=Math.abs(observedDifference)).length/allocations.length;
const output={analyses,extended:data,sector,nhpc:model(dates.indexOf(events.teesta),"NHPC"),observedDifference,labelPermutationP};
const checks=JSON.parse(readFileSync(new URL("./reference_results.json",import.meta.url),"utf8"));
for(const [path,want] of Object.entries(checks)){
 const found=path.split(".").reduce((o,k)=>o?.[k],output);
 assert(Number.isFinite(found)&&Math.abs(found-want)<1e-8,`Checkpoint ${path} expected ${want}, got ${found}`);
}
writeFileSync(new URL("./results.json",import.meta.url),JSON.stringify(output,null,2)+"\n");
console.log(`Verified ${Object.keys(checks).length} numerical checkpoints. Wrote results.json.`);

/* The visitors. Sixteen painted people in nine family groups. More groups come through the gate as the zoo grows; each group
   strolls the paths, stops to watch the animals, moves on, and after a few visits goes home and comes back later.
   Every person has a front and a back painting. Their legs are found in the painting itself, so no bones are placed by hand. */
const People=(()=>{
const {RIG,rig,skin,U}=Zoo.kit,rad=Math.PI/180,rnd=(a,b)=>a+Math.random()*(b-a),one=a=>a[Math.random()*a.length|0],ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
/* height in map units */
const TALL={mum:46,dad:46.5,plaits:45.5,dino:30,grandpa:47,grandma:42,sundress:36.5,stripes:34,wrap:45.5,bun:46,toddler:24.5,tutu:32.5,keeper:44,teen:44.5,moustache:46,raincoat:31};
const KID=new Set(['plaits','dino','sundress','stripes','toddler','tutu','raincoat']);
/* [step they first come on, who, walking speed]. The last family comes through the finished gate */
const GROUPS=[[1,['mum','dino'],25],[3,['grandpa','grandma'],20],[6,['dad','plaits'],27],[9,['keeper'],30],[12,['wrap','stripes'],26],[15,['bun','toddler'],22],[19,['moustache','raincoat'],25],[22,['teen'],31],[26,['sundress','tutu'],27]];
/* the paths */
const N={e0:[752,915],e1:[752,838],e2:[752,772],e3:[748,712],j:[735,640],l1:[640,728],l2:[540,722],l3:[452,702],l4:[345,668],l5:[255,642],r1:[860,724],r2:[985,728],r3:[1085,734],r4:[1180,730],r5:[1272,706],
a1:[672,588],a2:[606,548],a3:[556,498],a4:[534,440],a5:[512,386],a6:[540,340],m0:[612,308],m1:[690,293],m2:[762,286],b1:[802,335],b2:[838,392],b3:[856,455],b4:[836,515],b5:[785,578],m3:[835,268],m4:[900,238],m5:[965,226],m6:[1045,238],m7:[1115,240],x1:[1168,230],x2:[1228,209],x3:[1295,199],x4:[1365,180]};
const WAY='e0 e1 e2 e3 j a1 a2 a3 a4 a5 a6 m0 m1 m2 m3 m4 m5 m6 m7 x1 x2 x3 x4|e3 l1 l2 l3 l4 l5|e3 r1 r2 r3 r4 r5|j b5 b4 b3 b2 b1 m2'.split('|'),NEXT={};for(const w of WAY)w.split(' ').forEach((n,i,a)=>{if(i){(NEXT[n]=NEXT[n]||[]).push(a[i-1]);(NEXT[a[i-1]]=NEXT[a[i-1]]||[]).push(n)}});
/* where to stand: [enclosure, nearest path point, x, y, which way to look] */
const SPOTS=[['roo','a5',500,345,-1],['roo','a6',566,320,-1],['koala','l5',262,646,1],['koala','l4',345,664,1],['koala','l3',428,684,-1],['croc','r2',1000,722,1],['croc','r3',1090,728,1],['croc','r4',1182,724,1],['croc','r5',1268,704,-1],['aviary','a1',652,582,1],['aviary','b5',742,588,-1],['wombat','m5',972,216,1],['wombat','m6',1046,231,1],['wombat','m7',1106,235,-1],['wombat','x2',1230,211,-1],['echidna','m2',742,276,1],['echidna','m3',812,270,-1]];
function route(a,b){const from={[a]:null},q=[a];while(q.length){const n=q.shift();if(n===b)break;for(const m of NEXT[n])if(!(m in from)){from[m]=n;q.push(m)}}const r=[];for(let n=b;n;n=from[n])r.unshift(n);return r}
/* ---------- find the legs: follow the gap between the shoes upwards until it closes */
function legs(R,img){const w=R.w=img.naturalWidth,h=R.h=img.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);const a=g.getImageData(0,0,w,h).data,on=(x,y)=>a[(y*w+x)*4+3]>110;
  const runs=y=>{const r=[];let s=-1;for(let x=0;x<=w;x++){const v=x<w&&on(x,y);if(v&&s<0)s=x;if(!v&&s>=0){if(x-s>3)r.push([s,x]);s=-1}}return r};
  let y0=Math.round(h*.955),r0=runs(y0);while(r0.length<2&&y0>h*.86)r0=runs(--y0);const A=r0[0]||[0,w/2],B=r0[r0.length-1]||[w/2,w];let mid=(A[1]+B[0])/2,top=y0,L=[...A],Q=[...B],row={[y0]:[A,B]};
  for(let y=y0;y>h*.5;y--){const r=runs(y),l=r.filter(q=>q[1]<=mid+w*.06&&q[1]>L[0]-4).pop(),k=r.find(q=>q[0]>=mid-w*.06&&q[0]<Q[1]+4);if(!l||!k||l===k||k[0]-l[1]<2)break;mid=(l[1]+k[0])/2;L=l;Q=k;top=y;row[y]=[l,k]}
  const kid=KID.has(R.who),hip=[mid,h*(kid?.63:.54)],ty=Math.min(y0-12,Math.max(top+8,Math.round(h*.6))),t=row[ty]||[L,Q],cx=q=>(q[0]+q[1])/2,hw=q=>(q[1]-q[0])/2,fy=Math.round(h*.95),leg=(q,f)=>[[cx(q),ty,Math.max(6,hw(q))],[cx(f),fy,Math.max(8,hw(f)*.8)]];
  R.ax=mid;R.ay=h*.978;R.B={body:[[mid,hip[1]],[[[w*.5,h*.2,w*.42],[mid,Math.min(top-4,h*.72),w*.4]]]],L:[hip,[leg(t[0],A)],'body'],Q:[hip,[leg(t[1],B)],'body']};
  R.th={L:Math.atan2(cx(A)-hip[0],h*.96-hip[1])/rad,Q:Math.atan2(cx(B)-hip[0],h*.96-hip[1])/rad};R.leg=h*.96-hip[1];R.feet={L:[cx(A),h*.978],Q:[cx(B),h*.978]};R.sh=[[mid,h*.965,w*.46,h*.022,.55],[mid+w*.16,h*.955,w*.4,h*.02,.3]];R.grade=.25}
for(const n in TALL)for(const v of['','r'])RIG[n+v]={dir:'zoo/v/',who:n,auto:legs,h:1,w:1};
function pose(R,p){const a={S:{}},b=.5+.5*Math.sin((p.t/2.9+p.off)*6.283),m=p.m;a.br=b*(1-m)*.5;for(const[l,o]of[['L',0],['Q',.5]]){const q=((p.ph+o)%1+1)%1,A=17,D=.6;let g,up=0;if(q<D)g=-A+2*A*q/D;else{const r=(q-D)/(1-D);g=A-2*A*ease(r);up=Math.sin(r*Math.PI)}a[l]=(g*m+(l==='L'?-5:5)*(1-m))-R.th[l];a.S[l]=1-.11*up*m}
  a.body=1.1*Math.sin(p.ph*12.566)*m+(1-m)*(1.1*Math.sin((p.t/4.7+p.off)*6.283)+(p.lean||0));return a}
/* ---------- one person */
class Person{constructor(n,i,g){Object.assign(this,{n,i,g,z:0,off:Math.random(),t:rnd(0,9),ph:Math.random(),m:0,f:-1,want:-1,back:false,lift:0,alpha:1,x:0,y:0,way:[],wait:0,hd:[0,0],kid:KID.has(n),jump:rnd(1,5)})}
  go(pts,delay){this.way=pts;this.wait=delay}
  step(dt){this.t+=dt;let v=0;if(this.wait>0)this.wait-=dt;else if(this.way.length){const[tx,ty]=this.way[0],dx=tx-this.x,dy=ty-this.y,d=Math.hypot(dx,dy),end=this.way.length===1;v=this.g.speed*(end?Math.min(1,d/14+.25):1);const q=Math.min(d,v*dt);if(d<1||q>=d-.01){this.x=tx;this.y=ty;this.way.shift();if(!this.way.length)this.arrive()}else{this.x+=dx/d*q;this.y+=dy/d*q;const k=Math.min(1,dt*4);this.hd[0]+=(dx/d-this.hd[0])*k;this.hd[1]+=(dy/d-this.hd[1])*k;if(Math.abs(this.hd[0])>.2)this.want=this.hd[0]>0?1:-1;this.back=this.back?this.hd[1]<-.3:this.hd[1]<-.55}}
    this.m+=((v?1:0)-this.m)*Math.min(1,dt*8);const R=RIG[this.n];if(v&&R.leg)this.ph+=v*dt/(2*Math.sin(17*rad)*R.leg*TALL[this.n]/R.h/.6);
    this.f+=Math.sign(this.want-this.f)*Math.min(Math.abs(this.want-this.f),dt*9);
    /* children can't keep still */
    this.lift=0;this.lean=0;if(!v&&!this.way.length&&this.kid){this.jump-=dt;if(this.jump<0){const u=-this.jump/.42;this.lift=Math.abs(Math.sin(u*Math.PI))*3.6;if(u>=(this.hops||2)){this.jump=rnd(2,7);this.hops=2+(Math.random()*3|0);this.lift=0}}}
    if(!this.way.length&&this.look&&(this.look-=dt)<=0){this.back=!this.back;this.look=this.back?rnd(5,11):rnd(1.6,3)}}
  arrive(){if(this.g.spot){this.want=this.g.spot[4];this.back=true;this.look=rnd(4,9)}}
  draw(){const R=RIG[this.n+(this.back?'r':'')];if(!R.gpu||!R.gpu.t||!People.depth)return;const z=TALL[this.n]/R.h,F=this.f>0?-1:1,s=Math.max(.14,Math.abs(this.f)),d=People.depth,fade=this.alpha*Math.min(1,Math.max(0,(910-this.y)/14));if(fade<=0)return;
    for(const[x,y,rx,ry,o]of R.sh){const k=1/(1+this.lift*.06);Gfx.shadow(this.x+(x-R.ax)*z*F,this.y+(y-R.ay)*z,rx*z*k,ry*z*k,o*k*fade,[.25,.13,.04],d,this.y)}
    const dy=skin(R,pose(R,this));Gfx.beast(R,U,dy,this.x,this.y-this.lift,z,-this.f/Math.abs(this.f||1)*s,fade,d,this.y,0,0)}}
/* ---------- a family */
const SIDE=[[0,0],[19,3]];
class Group{constructor([from,who,speed],id){Object.assign(this,{from,id,speed,spot:null,left:0,visits:0,node:'e0',home:false});this.all=who.map((n,i)=>new Person(n,i,this))}
  at(p,s){const q=SIDE[p.i];return[s[2]+q[0]*(s[4]>0?1:-1)*(this.all.length>1?1:0)-(this.all.length>1?9*(s[4]>0?1:-1):0),s[3]+q[1]]}
  drop(){/* already in the zoo when the page opens */const s=pick(this);if(!s){this.enter(rnd(0,3));return}this.spot=s;this.node=s[1];this.left=rnd(3,14);for(const p of this.all){[p.x,p.y]=this.at(p,s);p.way=[];p.wait=0;p.m=0;p.arrive();p.f=p.want}}
  enter(wait){this.node='e0';this.visits=0;this.home=false;for(const p of this.all){p.x=N.e0[0]+(p.i?9:-7);p.y=N.e0[1];p.way=[]}this.left=wait;this.spot=null}
  leave(to){const s=to||pick(this);const end=s?s[1]:'e0';this.spot=s;const r=route(this.node,end).slice(1);this.node=end;this.home=!s;this.left=s?rnd(8,17):rnd(4,12);this.visits++;for(const p of this.all){const o=p.i?[9,3]:[-7,-2],pts=r.map(n=>[N[n][0]+o[0],N[n][1]+o[1]]);if(s){if(pts.length>1)pts.pop();pts.push(this.at(p,s))}p.look=0;p.go(pts,p.i*.55)}}
  step(dt){for(const p of this.all)p.step(dt);if(this.all.some(p=>p.way.length))return;this.left-=dt;if(this.left>0)return;if(this.home){this.enter(0);return}this.leave(this.visits>=5&&Math.random()<.5?null:undefined)}}
let stages={},buzz=null;
function pick(g){const busy=new Set(groups.filter(o=>o!==g&&o.spot).map(o=>o.spot)),free=SPOTS.filter(s=>stages[s[0]]&&!busy.has(s)&&s!==g.spot);if(g.visits>=5&&Math.random()<.5)return null;const hot=free.filter(s=>s[0]===buzz);return hot.length&&Math.random()<.75?one(hot):one(free)||null}
let groups=[],n=0;
return{depth:null,groups:()=>groups,N,SPOTS,GROUPS,
  /* step = how many upgrades are done; live = newcomers walk in through the gate instead of being there already */
  async set(step,st,live,what){const me=++n;stages=st;buzz=what||null;groups=groups.filter(g=>g.from<=step);if(!step)return;
    const add=GROUPS.map((g,i)=>[g,i]).filter(([g,i])=>g[0]<=step&&!groups.some(o=>o.id===i));
    try{await Promise.all([People.depth||Zoo.kit.picture('zoo/z/depth.png').then(i=>Gfx.depth(i)).then(t=>People.depth={t,box:[0,0,1536,864],whole:true}),...add.flatMap(([g])=>g[1].flatMap(p=>[rig(p),rig(p+'r')]))])}catch(e){return}if(n!==me)return;
    for(const[g,i]of add){if(groups.some(o=>o.id===i))continue;const o=new Group(g,i);groups.push(o);live&&g[0]===step?o.enter(.2):o.drop()}
    if(live&&buzz&&buzz!=='gate'){let k=0;for(const g of groups)if(k<2&&g.spot&&g.spot[0]!==buzz&&!g.all.some(p=>p.way.length)){g.left=0;k++}}},
  step(dt){for(const g of groups)g.step(dt)},all:()=>groups.flatMap(g=>g.all),stages:()=>stages};
})();

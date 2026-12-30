/* The animals. Each is one painting on a bone mesh. This file works out who is where and the angle of every bone;
   gfx.js bends the meshes on the graphics card and hides whatever is behind a fence, using the depth mattes in OCC.
   Rig coordinates are pixels of the painting (w x h). bone: [pivot, [[from x,y,r],[to x,y,r]]..., parent].
   Angles are absolute degrees; + turns a left-facing nose down, or swings a leg back. */
const Zoo=(()=>{
const s=(...p)=>p,rad=Math.PI/180,TAU=Math.PI*2,rnd=(a,b)=>a+Math.random()*(b-a),one=a=>a[Math.random()*a.length|0];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),sin=(t,sec,p=0)=>Math.sin((t/sec+p)*TAU);
/* ================= rigs: ax,ay = the point that stands on the map; feet = where soles rest; sh = shadow ellipses */
const RIG={
roo:{dir:'zoo/a/',w:741,h:900,win:[-280,-300,1300],ax:330,ay:850,grade:1,feet:{ftN:[160,848]},sh:[[346,842,280,72,.66],[546,822,216,44,.46],[250,860,160,40,.55]],top:['armN','earN'],back:['thF','shF','ftF','armF'],B:{
 body:[[390,590],[s([400,590,100],[240,390,90])]],head:[[222,318],[s([215,235,62],[190,250,60]),s([200,265,45],[110,275,34]),s([215,300,45],[218,325,45])],'body'],
 earN:[[250,170],[s([262,150,32],[312,65,20])],'head'],earF:[[178,152],[s([176,135,24],[138,55,13])],'head'],
 armN:[[275,400],[s([285,420,34],[292,455,30]),s([292,455,28],[235,500,26]),s([235,500,26],[196,580,24])],'body'],armF:[[152,420],[s([148,440,16],[128,520,20]),s([128,520,20],[135,580,20])],'body'],
 tail1:[[445,665],[s([455,690,48],[530,755,38])],'body'],tail2:[[530,755],[s([530,758,38],[695,765,18])],'tail1'],
 thN:[[405,575],[s([400,570,88],[372,680,42])],'body'],shN:[[372,695],[s([370,705,32],[378,775,28])],'thN'],ftN:[[385,795],[s([385,800,26],[230,820,26]),s([230,820,26],[165,843,14])],'shN'],
 thF:[[300,600],[s([275,625,38],[245,665,36])],'body'],shF:[[243,672],[s([245,690,28],[262,755,25])],'thF'],ftF:[[268,772],[s([272,775,22],[120,780,20]),s([120,780,20],[52,805,12])],'shF']}},
joey:{w:619,h:760,win:[-250,-270,1130],ax:285,ay:738,grade:1,feet:{ftN:[105,742]},sh:[[290,730,230,58,.62],[440,712,170,36,.42],[190,744,130,32,.5]],top:['armN','earN'],back:['thF','shF','ftF','armF'],B:{
 body:[[325,537],[s([325,537,85],[203,406,70])]],head:[[183,301],[s([177,210,75],[160,220,72]),s([151,242,45],[66,278,25]),s([176,280,38],[180,305,38])],'body'],
 earN:[[249,157],[s([256,138,28],[301,39,18])],'head'],earF:[[151,125],[s([144,111,20],[118,26,12])],'head'],
 armN:[[229,400],[s([242,419,28],[236,446,25]),s([236,452,24],[170,472,20]),s([164,478,20],[147,518,18])],'body'],armF:[[125,406],[s([118,413,14],[92,465,16]),s([85,478,16],[89,511,14])],'body'],
 tail1:[[380,616],[s([387,636,38],[446,675,30])],'body'],tail2:[[446,675],[s([448,677,30],[603,691,14])],'tail1'],
 thN:[[334,550],[s([315,537,75],[308,616,38])],'body'],shN:[[315,636],[s([315,642,26],[330,701,24])],'thN'],ftN:[[328,714],[s([321,721,22],[157,727,22]),s([157,727,22],[105,744,12])],'shN'],
 thF:[[223,577],[s([203,603,30],[203,629,26])],'body'],shF:[[203,629],[s([216,649,22],[229,688,20])],'thF'],ftF:[[229,695],[s([223,688,18],[92,688,16]),s([92,688,16],[13,705,8])],'shF']}},
wombat:{w:760,h:646,ax:400,ay:612,grade:.6,leg:150,feet:{NF:[328,630],FF:[190,597],NB:[600,597],FB:[470,565]},sh:[[400,600,330,62,.62],[330,628,150,24,.4]],top:['NF','NB'],back:['FF','FB'],B:{
 body:[[470,470],[s([380,250,180],[560,260,205])]],head:[[330,300],[s([225,235,130],[205,240,128]),s([197,350,88],[92,341,72])],'body'],
 earN:[[315,185],[s([316,165,34],[334,105,20])],'head'],earF:[[125,122],[s([122,108,24],[118,72,13])],'head'],
 NF:[[387,462],[s([374,498,60],[330,603,45]),s([341,590,45],[288,609,25])],'body'],FF:[[210,455],[s([210,485,45],[203,564,40]),s([200,565,38],[138,583,20])],'body'],
 NB:[[642,450],[s([642,485,60],[622,564,42]),s([620,566,40],[557,590,20])],'body'],FB:[[511,465],[s([498,498,35],[491,537,30]),s([488,540,28],[439,557,18])],'body']}},
echidna:{w:760,h:510,ax:390,ay:480,grade:.8,leg:95,feet:{NF:[360,496],FF:[205,463],NB:[545,466]},sh:[[390,470,330,58,.62],[350,494,130,22,.4]],top:['NF','NB'],back:['FF'],B:{
 body:[[420,360],[s([280,240,135],[480,240,195])]],head:[[255,315],[s([190,285,72],[170,290,68]),s([131,347,34],[13,396,12])],'body'],
 NF:[[380,390],[s([380,426,45],[367,465,30]),s([365,468,28],[321,478,18])],'body'],FF:[[242,372],[s([236,406,32],[223,432,28]),s([220,436,26],[177,446,15])],'body'],NB:[[570,376],[s([577,406,38],[564,439,28]),s([560,440,26],[518,446,15])],'body']}},
koalawalk:{w:760,h:753,ax:410,ay:715,grade:.45,leg:210,feet:{NF:[330,742],FF:[170,680],NB:[620,696],FB:[510,648]},sh:[[420,700,320,66,.6],[340,738,150,26,.4]],top:['NF','NB','earN'],back:['FF','FB','earF'],B:{
 body:[[520,480],[s([430,370,130],[600,375,135]),s([315,430,95],[340,430,95])]],head:[[350,341],[s([240,225,160],[225,225,158]),s([111,301,68],[130,315,75])],'body'],
 earN:[[375,150],[s([406,131,85],[446,105,70])],'head'],earF:[[140,130],[s([111,105,72],[79,118,58])],'head'],
 NF:[[433,475],[s([433,524,70],[406,629,50]),s([400,640,48],[341,708,38])],'body'],FF:[[236,436],[s([229,485,55],[210,590,42]),s([205,600,40],[170,649,35]),s([180,655,32],[255,682,20])],'body'],
 NB:[[668,436],[s([668,485,75],[695,577,45]),s([692,585,44],[629,662,32])],'body'],FB:[[524,554],[s([524,577,30],[511,623,28])],'body']}},
koala:{w:572,h:760,ax:300,ay:742,grade:.45,sh:[[300,735,260,46,.5]],top:['armN','earN'],back:['earF'],B:{
 body:[[330,700],[s([393,603,150],[354,433,125]),s([328,629,90],[118,721,55]),s([110,690,45],[66,668,45])]],head:[[325,350],[s([270,210,160],[255,212,158]),s([164,242,60],[180,270,70])],'body'],
 earN:[[405,150],[s([455,155,82],[491,157,75])],'head'],earF:[[185,118],[s([144,90,62],[118,79,55])],'head'],
 armN:[[410,455],[s([412,485,45],[354,524,42]),s([350,526,42],[229,511,42])],'body'],armF:[[200,455],[s([185,462,38],[79,393,48]),s([79,433,22],[118,301,32]),s([118,301,30],[170,354,20]),s([90,360,22],[52,290,18])],'body']}},
croc:{w:760,h:296,ax:380,ay:268,grade:.75,leg:62,feet:{NF:[290,291],FF:[190,257],NB:[455,267]},sh:[[380,258,350,34,.6],[300,282,130,16,.4]],top:['NF','NB'],back:['FF'],B:{
 body:[[410,170],[s([315,105,85],[459,105,82])]],head:[[250,120],[s([180,118,55],[170,118,55]),s([92,157,40],[26,177,26])],'body'],
 tail1:[[537,138],[s([555,144,45],[642,164,30])],'body'],tail2:[[642,168],[s([645,170,28],[754,210,9])],'tail1'],
 NF:[[321,190],[s([328,210,38],[321,249,28]),s([318,252,26],[288,275,16])],'body'],FF:[[223,212],[s([216,229,18],[197,246,14])],'body'],NB:[[485,165],[s([485,184,45],[478,229,28]),s([476,232,26],[459,256,16])],'body']}},
lori:{w:740,h:760,win:[-280,-150,1140],ax:235,ay:665,grade:0,sh:[[250,660,150,34,.5]],top:['wing'],back:['tail'],B:{
 body:[[250,600],[s([170,301,95],[249,472,95]),s([250,540,75],[270,575,60])]],feet:[[250,640],[s([140,655,24],[270,625,30]),s([195,680,20],[375,668,18]),s([270,620,28],[300,640,28])]],head:[[165,220],[s([135,110,95],[131,105,95]),s([60,150,45],[39,164,35])],'body'],
 wing:[[285,275],[s([301,341,48],[446,472,52]),s([446,472,50],[564,577,20])],'body'],tail:[[446,577],[s([470,610,34],[708,734,15])],'body']}},
wombatbaby:{w:460,h:399,ax:240,ay:374,grade:.35,leg:85,feet:{NF:[205,385],FF:[115,366],NB:[375,370],FB:[330,360]},sh:[[240,368,190,34,.6],[200,384,90,14,.4]],top:['NF','NB'],back:['FF','FB'],B:{
 body:[[280,290],[s([250,170,110],[345,185,110])]],head:[[190,190],[s([125,180,92],[115,185,90]),s([70,228,45],[55,232,42])],'body'],earN:[[222,115],[s([230,95,22],[238,65,15])],'head'],earF:[[72,82],[s([68,65,15],[64,45,10])],'head'],
 NF:[[215,285],[s([210,300,36],[205,345,28]),s([205,350,26],[180,375,14])],'body'],FF:[[125,290],[s([125,305,26],[118,345,22])],'body'],NB:[[385,280],[s([385,300,38],[378,345,28])],'body'],FB:[[330,300],[s([332,315,20],[330,345,18])],'body']}},
crocbaby:{w:460,h:193,ax:230,ay:176,grade:.3,leg:50,feet:{NF:[170,186],FF:[90,164],NB:[282,180]},sh:[[230,170,200,20,.55],[180,184,80,10,.35]],top:['NF','NB'],back:['FF'],B:{
 body:[[240,120],[s([185,85,42],[300,92,36])]],head:[[140,90],[s([105,62,42],[95,65,40]),s([50,80,26],[25,82,18])],'body'],tail1:[[335,100],[s([345,98,22],[400,120,16])],'body'],tail2:[[398,120],[s([402,121,15],[452,142,6])],'tail1'],
 NF:[[178,118],[s([178,130,20],[176,160,15]),s([174,163,14],[150,180,9])],'body'],FF:[[100,116],[s([100,130,14],[95,155,11])],'body'],NB:[[288,116],[s([288,130,20],[290,158,14]),s([288,160,12],[270,176,8])],'body']}},
puggle:{w:460,h:367,ax:240,ay:340,grade:.4,leg:75,feet:{NF:[215,350],FF:[112,338],NB:[388,338]},sh:[[240,334,190,32,.58],[210,348,80,12,.35]],top:['NF','NB'],back:['FF'],B:{
 body:[[260,240],[s([190,140,95],[300,150,120])]],head:[[150,210],[s([125,185,50],[110,190,48]),s([70,205,26],[25,208,14])],'body'],NF:[[222,252],[s([222,275,30],[218,315,24])],'body'],FF:[[122,255],[s([122,272,22],[116,315,20])],'body'],NB:[[388,248],[s([388,270,28],[388,315,22])],'body']}},
koalababy:{w:460,h:389,ax:265,ay:318,grade:.4,top:['earN'],back:['earF'],B:{
 body:[[300,280],[s([250,220,80],[370,215,90]),s([120,290,45],[100,340,35]),s([400,300,45],[390,360,30])]],head:[[190,185],[s([130,130,88],[125,132,86])],'body'],earN:[[200,88],[s([222,78,42],[240,70,38])],'head'],earF:[[66,78],[s([48,70,36],[40,62,30])],'head']}},
chick:{w:387,h:460,ax:165,ay:428,grade:.1,sh:[[170,426,130,26,.55]],top:['wing'],B:{
 body:[[170,392],[s([125,215,80],[165,300,95]),s([270,350,45],[340,400,20])]],feet:[[170,412],[s([90,434,18],[240,436,18])]],head:[[115,168],[s([115,90,78],[112,95,76]),s([45,120,34],[25,125,22])],'body'],wing:[[195,215],[s([215,240,38],[285,320,36])],'body']}},
lorifly:{w:760,h:619,win:[-170,-250,1100],ax:330,ay:500,grade:0,top:['wingN'],back:['wingF','tail'],B:{
 body:[[290,510],[s([197,485,65],[328,550,60])]],head:[[165,445],[s([105,419,65],[100,420,62]),s([60,450,35],[33,459,25])],'body'],
 tail:[[419,550],[s([440,558,42],[734,596,12])],'body'],wingN:[[300,450],[s([312,400,55],[354,210,85]),s([354,210,85],[393,66,55])],'body'],wingF:[[212,400],[s([197,341,35],[197,197,50]),s([197,197,48],[183,92,32])],'body']}}
};
/* the littlest kangaroo is built like the joey, at 0.61 of its size */
RIG.rooling=(k=>{const J=RIG.joey,p=a=>a.map(v=>v*k),R={...J,w:383,h:460,ax:J.ax*k,ay:J.ay*k,grade:.8,feet:{ftN:p(J.feet.ftN)},sh:J.sh.map(q=>[q[0]*k,q[1]*k,q[2]*k,q[3]*k,q[4]]),B:{}};for(const n in J.B){const[o,c,up]=J.B[n];R.B[n]=[p(o),c.map(q=>q.map(p)),up]}return R})(.61);
/* ================= meshes: every point leans on up to four bones */
const picture=src=>new Promise((yes,no)=>{const i=new Image;i.onload=()=>i.decode().catch(()=>{}).then(()=>yes(i));i.onerror=()=>no(new Error(src.slice(0,40)));i.src=src});
function rig(n){const R=RIG[n];return R.ready||(R.ready=picture(R.src?R.src():`${R.dir||'zoo/a/'}${n}.webp`).then(i=>{if(R.auto)R.auto(R,i);mesh(R,i)}).catch(e=>{R.ready=null;throw e}))}
function mesh(R,img){const{w:W,h:H,B}=R,N=R.names=Object.keys(B),st=16,GX=Math.round(W/st),GY=Math.round(H/st);
  const c=document.createElement('canvas');c.width=GX;c.height=GY;const g=c.getContext('2d');g.drawImage(img,0,0,GX,GY);const a=g.getImageData(0,0,GX,GY).data;
  const id=new Map,P=[],tri=[],v=(i,j)=>{const k=j*(GX+1)+i;if(!id.has(k)){id.set(k,P.length);P.push([i/GX*W,j/GY*H])}return id.get(k)};
  for(let j=0;j<GY;j++)for(let i=0;i<GX;i++)if(a[(j*GX+i)*4+3]){const q=[v(i,j),v(i+1,j),v(i,j+1),v(i+1,j+1)];tri.push([q[0],q[1],q[2]],[q[1],q[3],q[2]])}
  const data=[],main=[];for(const[x,y]of P){const d=N.map(n=>Math.min(...B[n][1].map(([a,b])=>{const vx=b[0]-a[0],vy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/(vx*vx+vy*vy||1)));return Math.hypot(x-a[0]-vx*t,y-a[1]-vy*t)-(a[2]+(b[2]-a[2])*t)}))),m=Math.min(...d),top=d.map((q,i)=>[Math.exp(-(q-m)/9),i]).sort((a,b)=>b[0]-a[0]).slice(0,4);while(top.length<4)top.push([0,0]);const S=top.reduce((a,b)=>a+b[0],0);main.push(N[top[0][1]]);data.push(x,y,...top.map(t=>t[1]),...top.map(t=>t[0]/S))}
  const lay=n=>R.back&&R.back.includes(n)?0:R.top&&R.top.includes(n)?2:1;tri.sort((a,b)=>lay(main[a[0]])-lay(main[b[0]]));R.gpu=Gfx.mesh(img,new Float32Array(data),new Uint16Array(tri.flat()))}
/* bone matrices. a = angles, a.S = {bone: length scale} */
function bones(R,a){const M=R.M||(R.M=new Float32Array(R.names.length*6)),N=R.names;for(let i=0;i<N.length;i++){const b=R.B[N[i]],q=b[0],r=(a[N[i]]||0)*rad,c=Math.cos(r),z=Math.sin(r),S=a.S&&a.S[N[i]]!=null?a.S[N[i]]:1;let ox=q[0],oy=q[1];if(b[2]){const j=N.indexOf(b[2])*6;ox=M[j]*q[0]+M[j+1]*q[1]+M[j+2];oy=M[j+3]*q[0]+M[j+4]*q[1]+M[j+5]}
  const k=i*6;M[k]=c;M[k+1]=z*S;M[k+2]=ox-c*q[0]-z*S*q[1];M[k+3]=-z;M[k+4]=c*S;M[k+5]=oy+z*q[0]-c*S*q[1]}return M}
const at=(R,M,n,p)=>{const k=R.names.indexOf(n)*6;return[M[k]*p[0]+M[k+1]*p[1]+M[k+2],M[k+3]*p[0]+M[k+4]*p[1]+M[k+5]]};
/* the same matrices ready for the shader: breathing added to the body, feet settled on the ground */
const U=new Float32Array(84);
function skin(R,a){const M=bones(R,a),br=a.br||0;let dy=0;if(R.feet){dy=-1e9;for(const f in R.feet)dy=Math.max(dy,at(R,M,f,R.feet[f])[1]-R.feet[f][1]);dy=-dy}U.set(M);
  if(br){const sx=1+.018*br,sy=1+.004*br,tx=-R.ax*.018*br,ty=-R.ay*.004*br;for(let r=0;r<6;r+=3){U[r+2]=M[r]*tx+M[r+1]*ty+M[r+2];U[r]=M[r]*sx;U[r+1]=M[r+1]*sy}}return dy}
/* ================= poses */
const K=[[15,2,10,18,4,30,0,8,14,0],[24,0,0,4,12,34,20,14,8,0],[26,-4,-12,-20,30,46,50,20,2,0],[32,0,-8,-16,34,62,72,26,12,.2],[34,5,14,10,18,50,52,18,20,.3],[28,5,28,34,-6,6,10,10,20,.23],[18,1,32,46,-20,-26,-16,4,14,.07],[14,2,22,34,-12,-12,0,4,10,0]];
const cyc=u=>{const i=Math.floor(u)%8,t=u-Math.floor(u),p=[-1,0,1,2].map(j=>K[(i+j+8)%8]);return p[1].map((_,n)=>{const[a,b,c,d]=p.map(r=>r[n]);return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))})};
const flick=(t,off,per,p,wd)=>{const q=((t/per+off*3+p)%1)*per;return q<wd?Math.sin(q/wd*Math.PI):0};
const inout=u=>ease(u/.18)*ease((1-u)/.18);
function hopPose(u){const k=cyc(u*8),a={};[a.body,a.head,a.tail1,a.tail2]=k;a.thN=a.thF=k[4];a.shN=a.shF=k[5];a.ftN=a.ftF=k[6];a.armN=a.armF=a.body*.6+k[7];a.earN=a.earF=a.head-k[8];a.lift=Math.max(0,k[9]);return a}
function rooIdle(t,act,off){const a={},w=(q,p=0)=>sin(t,q,off+p),b=.5+.5*w(2.6);a.br=b;a.body=-1.2*b;a.head=-1.5*b+1.5*w(7);a.tail1=2*w(3.4);a.tail2=8*w(3.4,-.1);a.armN=5*b;a.armF=3*b;a.lift=0;a.thN=a.thF=a.shN=a.shF=a.ftN=a.ftF=0;let ears=0,far=0;
  if(act){const e=inout(act.u),q=act.s;
    if(act.n=='graze'){const c=.5+.5*Math.sin(q*7);a.body+=62*e;a.head+=(65+6*c)*e;a.tail1-=4*e;a.tail2+=3*e;a.armN+=(31+3*c)*e;a.armF+=33*e;a.thN+=6*e;a.shN+=36*e;a.thF+=6*e;a.shF+=36*e;ears=-24*e;far=-20*e}
    if(act.n=='look'){const c=Math.sin(act.u*TAU);a.body-=5*e;a.head+=(-5+7*c)*e;ears=-6*e;a.tail1+=3*e}
    if(act.n=='scratch'){const c=Math.sin(q*17);a.body-=2*e;a.head+=11*e;a.armN+=(-24+13*c)*e;a.armF+=(9+4*c)*e;ears=9*e}}
  a.earN=a.head+ears+17*flick(t,off,3.7,.2,.32);a.earF=a.head+ears+far-14*flick(t,off,5.3,.6,.32);return a}
/* four legs. ph = walk cycle, m = how much it is walking */
const GAIT={NB:0,NF:.25,FB:.5,FF:.75},DUTY=.64;
function quadPose(sp,t,act,off,ph,m){const a={S:{}},w=(q,p=0)=>sin(t,q,off+p),b=.5+.5*w(3),croc=sp.rig.startsWith('croc');a.br=b*(1-m*.6);
  a.body=.7*Math.sin(ph*2*TAU)*m*(croc?.5:1);a.head=(1-m)*1.6*w(5.5)+m*2.2*Math.sin(ph*2*TAU+.7)+(croc?-1:0);
  for(const l in GAIT){const q=((ph+GAIT[l])%1+1)%1,A=sp.swing;let g,up=0;if(q<DUTY)g=-A+2*A*q/DUTY;else{const r=(q-DUTY)/(1-DUTY);g=A-2*A*ease(r);up=Math.sin(r*Math.PI)}a[l]=g*m;a.S[l]=1-.2*up*m}
  if(croc){a.tail1=(2.5+3*m)*w(2.6)+a.body;a.tail2=(5+6*m)*w(2.6,-.14)+a.body}
  let ears=0;if(act){const e=inout(act.u),q=act.s,c=.5+.5*Math.sin(q*8);
    if(act.n=='sniff'){a.head+=(sp.dip+3*c)*e;a.body+=sp.dip*.12*e;ears=-6*e}
    if(act.n=='look'){a.head+=(-7+5*Math.sin(act.u*TAU))*e;ears=-5*e}
    if(act.n=='wiggle'){a.body+=1.8*Math.sin(q*20)*e;a.head-=2.5*Math.sin(q*20+.6)*e}
    if(act.n=='snap'){a.head+=(-8-3*Math.abs(Math.sin(q*5)))*e;a.tail1-=6*e;a.tail2-=9*e}}
  a.earN=a.head+ears+13*flick(t,off,3.9,.3,.3);a.earF=a.head+ears-11*flick(t,off,5.1,.7,.3);return a}
function sitPose(t,act,off){const a={},w=(q,p=0)=>sin(t,q,off+p),b=.5+.5*w(3.2);a.br=b*.9;a.body=.8*w(6.3);a.head=a.body+2.4*w(5.2,.2);a.armF=a.body+2*w(3.2);a.armN=a.body+3*b;let ears=0;
  if(act){const e=inout(act.u),q=act.s,c=Math.sin(q*9);if(act.n=='munch'){a.armF+=(-13+1.5*c)*e;a.head+=(4+1.6*c)*e;ears=2*c*e}if(act.n=='look'){a.head+=(-5+8*Math.sin(act.u*TAU))*e}if(act.n=='doze'){a.head+=(11+1.5*Math.sin(q*2.2))*e;a.body+=2*e;ears=9*e;a.armF+=9*e}if(act.n=='rub'){a.armN+=(5+7*Math.sin(q*7))*e;a.head-=3*e}}
  a.earN=a.head+ears+9*flick(t,off,4.1,.3,.35);a.earF=a.head+ears-9*flick(t,off,5.7,.6,.35);return a}
function perchPose(t,act,off){const a={},w=(q,p=0)=>sin(t,q,off+p),b=.5+.5*w(2);a.br=b*.6;a.body=1.2*w(4.1);a.head=a.body+4*w(3.1,.2);a.wing=a.body+.6*b;a.tail=a.body-3*Math.max(0,w(1.7));
  if(act){const e=inout(act.u),q=act.s;if(act.n=='bob'){const c=Math.sin(q*10);a.body+=(9*c)*e;a.head+=(-6*c+4)*e;a.wing+=9*c*e;a.tail+=7*c*e}if(act.n=='preen'){a.head+=(30+5*Math.sin(q*13))*e;a.body+=5*e;a.wing-=4*e}if(act.n=='flutter'){a.wing+=(-7-7*Math.sin(q*34))*e;a.head-=4*e}if(act.n=='peck'){a.body+=30*e;a.head+=(40+12*Math.sin(q*9))*e;a.wing+=28*e;a.tail+=24*e}}return a}
function flyPose(ph,glide){const c=Math.cos(ph*TAU),q=glide?.5+.1*c:.12+.88*c,a={S:{}};a.body=-2-2.5*Math.sin(ph*TAU);a.head=1.5;a.tail=a.body*.4+2;a.wingN=-8;a.wingF=-6;a.S.wingN=Math.abs(q)<.08?.08:q;a.S.wingF=Math.abs(q)<.08?.08:q*.96;a.up=Math.sin(ph*TAU)*.05;return a}
/* ================= one animal */
class Beast{
  constructor(o,E){Object.assign(this,{off:Math.random(),t:Math.random()*9,face:Math.random()<.5?-1:1,turn:1,mode:'idle',left:rnd(.5,3.5),act:null,lift:0,alpha:0,rests:0,due:0},o);this.E=E;this.gx=this.x;this.gy=this.y;this.use(this.rig)}
  use(n){const R=this.R=RIG[n];this.z=this.size/(this.per||R.per||R.w)}
  draw(){const{R,z,E}=this,F=this.face>0?-1:1,hide=this.occ!==false&&E.stage>=OCC[E.k].stage&&E.depth?E.depth:null;if(!R.gpu)return;
    if(R.sh&&this.ground!==false){const f=1/(1+this.lift*1.6);for(const[x,y,rx,ry,o]of R.sh)Gfx.shadow(this.x+(x-R.ax)*z*F,this.y+(y-R.ay)*z,rx*z*f,ry*z*f,o*f*this.alpha,E.shade,hide,this.y)}
    let water=0;if(this.water){water=this.y-(R.ay-162)*z+(this.bob||0);Gfx.ripple(this.x+10*z*F,water,z,this.t,this.m,this.alpha)}
    const dy=skin(R,this.pose);Gfx.beast(R,U,dy,this.x,this.y-this.lift*this.size*.62,z,F*this.turn,this.alpha,hide,this.y,water,this.t);
    /* a baby on her back */
    if(this.rider&&E.stage>=4){const Q=RIG[this.rider.rig];if(Q.gpu){const p=at(R,R.M,'body',this.rider.on),b=this.pose.body||0;this.ra=Math.min(1,(this.ra||0)+.02);const a=sitPose(this.t+3,null,this.off+.4),q=this.rider.size/Q.w;a.body=b+2*Math.sin(this.t*1.9);a.head+=b;skin(Q,a);Gfx.beast(Q,U,0,this.x+(p[0]-R.ax)*z*F*this.turn,this.y+(p[1]+dy-R.ay)*z,q,F*this.turn,this.alpha*this.ra,hide,this.y,0,this.t)}}}
  /* somewhere new: mostly sideways, on open ground, not through a friend */
  pick(){const E=this.E,all=E.mob.filter(o=>o!==this&&o.roams),gap=this.gap||46,far=(x,y)=>all.every(o=>Math.hypot(o.gx-x,(o.gy-y)*1.8)>gap+6&&Math.hypot(o.x-x,(o.y-y)*1.8)>gap),O=this.open||E.open;
    for(let i=0;i<60;i++){let x,y;if(E.spots&&E.stage>=4&&this.spots!==false&&Math.random()<.3)[x,y]=one(E.spots);else{const a=Math.random()*TAU,r=Math.sqrt(Math.random());x=O[0]+O[2]*r*Math.cos(a);y=O[1]+O[3]*r*Math.sin(a)}
      const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy);if(d<this.min||Math.abs(dy)>Math.abs(dx)*.7||!far(x,y)||all.some(o=>{const vy=dy*1.8,L=dx*dx+vy*vy;for(let q=0;q<=1;q+=.25){const X=o.x+(o.gx-o.x)*q,Y=o.y+(o.gy-o.y)*q,k=Math.max(0,Math.min(1,((X-this.x)*dx+(Y-this.y)*1.8*vy)/L));if(Math.hypot(this.x+dx*k-X,(this.y-Y)*1.8+vy*k)<gap*.7)return true;if(o.mode=='idle')break}return false}))continue;
      this.gx=x;this.gy=y;this.sx=this.x;this.sy=this.y;this.u=0;this.mode=(dx>0?1:-1)!=this.face?'turn':'go';this.start&&this.start(d);return}this.left=1}
  rest(dt,acts){this.left-=dt;if(this.act){this.act.s+=dt;this.act.u=this.act.s/this.act.d;if(this.act.u>=1)this.act=null}
    if(!this.act&&this.left<=0){if(this.roams&&(Math.random()<.5&&this.rests>0||this.rests>2)){this.rests=0;this.pick()}else{this.rests++;const[n,d]=one(acts),q=d+Math.random();this.act={n,s:0,u:0,d:q};this.left=rnd(.6,2)+q}}}
}
/* ---------- kangaroos hop */
let T0;const toe=u=>at(RIG.roo,bones(RIG.roo,hopPose(u)),'ftN',[160,848])[0]/800;
function along(u,L){const n=Math.floor(u),f=u-n;if(T0==null)T0=toe(0);const st=q=>toe(q)-T0,a=.25,b=.875;if(f<=a)return n*L+st(f);if(f>=b)return(n+1)*L+st(f);const q=st(a),e=L+st(b);return n*L+q+(e-q)*(f-a)/(b-a)}
class Hopper extends Beast{
  constructor(o,E){super({roams:true,min:o.size*1.1,...o},E);this.pose=rooIdle(this.t,null,this.off)}
  start(d){this.n=Math.max(1,Math.round(d/(this.size*1.25)))}
  step(dt){this.t+=dt;if(this.mode=='idle'){this.lift=0;this.rest(dt,[['graze',4.6],['graze',4.6],['look',2.8],['scratch',2.2]]);this.pose=rooIdle(this.t,this.act,this.off)}
    else if(this.mode=='turn'){this.u+=dt/.5;const u=Math.min(1,this.u);this.pose=hopPose(u<.5?u*.8:.875+(u-.5)*.25);this.lift=Math.sin(Math.PI*u)*.1;const k=(u-.34)/.32;this.turn=k>0&&k<1?Math.max(.12,Math.abs(1-2*k)):1;if(k>=.5&&!this.fl){this.face*=-1;this.fl=true}if(u>=1){this.fl=false;this.turn=1;this.u=0;this.mode='go'}}
    else{this.u+=dt/(.5+.2*Math.min(1,this.size/46));const done=this.u>=this.n,u=Math.min(this.u,this.n),f=done?0:u%1,L=Math.hypot(this.gx-this.sx,this.gy-this.sy)/this.n/this.size,q=done?1:along(u,L)/(this.n*L);
      this.pose=hopPose(f);this.lift=this.pose.lift;this.x=this.sx+(this.gx-this.sx)*q;this.y=this.sy+(this.gy-this.sy)*Math.max(0,Math.min(1,q));
      const r=rooIdle(this.t,null,this.off),m=Math.min(ease(this.u/.16),ease((this.n-u)/.16));if(m<1)for(const k in r)this.pose[k]=(this.pose[k]||0)*m+r[k]*(1-m);
      if(done){this.mode='idle';this.x=this.gx;this.y=this.gy;this.left=rnd(.8,3)}}}
}
/* ---------- wombats, echidnas, koalas and crocodiles walk; feet stay put while they push */
class Walker extends Beast{
  constructor(o,E){super({roams:true,min:o.size*1.1,swing:17,dip:15,speed:14,ph:Math.random(),m:0,...o},E);this.pose=quadPose(this,this.t,null,this.off,this.ph,0)}
  step(dt){this.t+=dt;const go=this.mode=='go',d=go?Math.hypot(this.gx-this.x,this.gy-this.y):0,want=go?Math.min(1,d/(this.speed*.35)+.12):0;this.m+=(want-this.m)*Math.min(1,dt*6);if(!go&&this.m<.02)this.m=0;
    if(go){const v=this.speed*Math.max(.12,this.m)*dt;if(d<=v||d<.4){this.x=this.gx;this.y=this.gy;this.mode='idle';this.left=rnd(.8,3)}else{this.x+=(this.gx-this.x)/d*v;this.y+=(this.gy-this.y)/d*v}
      this.ph+=v/(2*Math.sin(this.swing*Math.max(.25,this.m)*rad)*this.R.leg*this.z/DUTY)}
    else if(this.mode=='turn'){this.u+=dt/.42;const u=Math.min(1,this.u);this.turn=Math.max(.1,Math.abs(1-2*u));this.ph+=dt*.9;this.m=Math.max(this.m,.4);if(u>=.5&&!this.fl){this.face*=-1;this.fl=true}if(u>=1){this.fl=false;this.turn=1;this.mode='go'}}
    else this.rest(dt,this.acts);
    this.pose=quadPose(this,this.t,this.act,this.off,this.ph,this.m)}
}
/* ---------- a crocodile in the water: only what is above the waterline shows */
class Swimmer extends Walker{
  constructor(o,E){super({...o,ground:false,spots:false,water:true},E)}
  step(dt){super.step(dt);const g=this.m;this.pose=quadPose(this,this.t,this.act,this.off,0,0);this.pose.tail1=-7+(4+6*g)*sin(this.t,1.9,this.off);this.pose.tail2=-12+(7+9*g)*sin(this.t,1.9,this.off-.15);this.pose.head-=4;this.pose.br=0;this.bob=sin(this.t,3.4,this.off)*1.1}
}
/* ---------- koalas in the trees */
class Sitter extends Beast{constructor(o,E){super({occ:false,...o},E);this.pose=sitPose(this.t,null,this.off)}
  step(dt){this.t+=dt;this.rest(dt,[['munch',4.5],['munch',4.5],['look',3],['doze',5],['rub',2.6]]);this.pose=sitPose(this.t,this.act,this.off)}}
/* ---------- lorikeets fly from perch to perch. perch: [x, y, from stage, on the grass?] */
class Bird extends Beast{
  constructor(o,E){super({occ:false,rig:'lori',per:760,...o},E);const p=this.free();this.at=p;this.x=p[0];this.y=p[1];this.ground=!!p[3];this.zi=700+this.y;this.pose=perchPose(this.t,null,this.off);this.left=rnd(.5,5)}
  free(){const q=this.E.perches.filter(p=>p[2]<=this.E.stage&&p!==this.at&&!this.E.mob.some(o=>o.at===p));return one(q)}
  step(dt){this.t+=dt;if(this.mode=='idle'){this.rest(dt,this.ground?[['peck',2.6],['peck',2.6],['bob',2]]:[['bob',2.4],['preen',3],['flutter',1.1],['bob',2]]);
      if(!this.act&&this.rests>1&&this.left<.5){const p=this.free();this.rests=0;if(p){this.from=[this.x,this.y];this.at=p;this.mode='fly';this.u=0;const d=Math.hypot(p[0]-this.x,p[1]-this.y);this.dur=.8+d/85;this.arch=14+d*.16;this.face=p[0]>this.x?1:-1;this.ph=0;this.ground=false;this.use('lorifly');this.zi=1700}}
      if(this.mode=='idle'){this.pose=perchPose(this.t,this.act,this.off);return}}
    this.u+=dt/this.dur;const u=Math.min(1,this.u),e=ease(u),p=this.at;this.x=this.from[0]+(p[0]-this.from[0])*e;this.y=this.from[1]+(p[1]-this.from[1])*e-Math.sin(Math.PI*u)*this.arch;const gl_=u>.45&&u<.66&&this.dur>1.6;this.ph+=dt*(gl_?1.5:6.5);this.pose=flyPose(this.ph,gl_);this.lift=this.pose.up;
    if(u>=1){this.mode='idle';this.lift=0;this.x=p[0];this.y=p[1];this.ground=!!p[3];this.use('lori');this.zi=700+this.y;this.left=rnd(1,4);if(Math.random()<.4)this.face*=-1;this.pose=perchPose(this.t,null,this.off)}}
}
/* ---------- lorikeet chicks sit in the grass, beg and flap */
class Chick extends Beast{constructor(o,E){super({occ:false,...o},E);this.pose=perchPose(this.t,null,this.off)}
  step(dt){this.t+=dt;this.rest(dt,[['beg',2.4],['beg',2],['flutter',1.4],['bob',2]]);const A=this.act;if(A&&A.n==='beg'){this.pose=perchPose(this.t,null,this.off);const e=inout(A.u);this.pose.head-=(16+7*Math.sin(A.s*15))*e;this.pose.wing-=(9+9*Math.sin(A.s*24))*e;this.pose.body-=3*e}else this.pose=perchPose(this.t,A,this.off);this.lift=A&&A.n==='flutter'?Math.abs(Math.sin(A.s*9))*.16:0}}
/* ================= who lives where. from = the stage when they move in */
RIG.roo.per=RIG.joey.per=800;RIG.joey.per=712;RIG.rooling.per=434;
const W=[['sniff',3.6],['sniff',3.6],['look',2.6],['wiggle',1.3]];
const HOME={
roo:{shade:[0.275,0.102,0.031],open:[335,218,128,62],spots:[[262,112],[262,112],[318,331],[392,331],[250,292]],who:[[1,Hopper,{rig:'roo',x:300,y:222,size:52}],[3,Hopper,{rig:'roo',x:420,y:190,size:47}],[4,Hopper,{rig:'joey',x:350,y:262,size:33}],[4,Hopper,{rig:'rooling',x:270,y:246,size:24}]]},
koala:{shade:[0.157,0.133,0.024],open:[335,553,105,30],who:[[1,Walker,{rig:'koalawalk',x:330,y:550,size:31,speed:9,swing:13,dip:9,rider:{rig:'koalababy',on:[560,262],size:18},acts:[['sniff',3],['look',3],['look',2.6]]}],[2,Sitter,{rig:'koala',x:226,y:467,size:22,face:1}],[3,Sitter,{rig:'koala',x:480,y:463,size:21,face:-1}],[4,Sitter,{rig:'koala',x:349,y:430,size:17,face:-1}]]},
croc:{shade:[0.235,0.086,0.031],open:[1130,614,135,20],who:[[1,Walker,{rig:'croc',x:1120,y:612,size:108,speed:15,swing:19,dip:3,min:60,gap:70,acts:[['snap',2.6],['look',3],['snap',2.2]]}],[2,Swimmer,{rig:'croc',x:1165,y:478,size:92,speed:13,min:35,gap:20,open:[1172,478,48,26],roams:true,acts:[['look',3],['snap',2]]}],[4,Walker,{rig:'crocbaby',x:1262,y:628,size:40,speed:15,swing:22,dip:3,min:36,gap:34,acts:[['snap',2],['look',2]]}],[4,Walker,{rig:'crocbaby',x:1215,y:606,size:35,speed:16,swing:22,dip:3,min:34,gap:32,acts:[['wiggle',1.2],['look',2]]}],[4,Walker,{rig:'crocbaby',x:1010,y:622,size:37,speed:15,swing:22,dip:3,min:34,gap:32,acts:[['snap',2],['wiggle',1.2]]}]]},
aviary:{shade:[0.118,0.196,0.016],perches:[[680,535,1],[741,519,1],[690,389,1],[640,478,1,1],[728,478,1,1],[690,500,1,1],[626,356,2],[693,427,2],[671,419,2],[766,372,2],[695,336,4],[676,352,4]],who:[[1,Bird,{size:18}],[1,Bird,{size:18}],[2,Bird,{size:18}],[3,Bird,{size:18}],[4,Bird,{size:18}],[4,Chick,{rig:'chick',x:652,y:512,size:14.5,face:1}],[4,Chick,{rig:'chick',x:668,y:517,size:13.5,face:-1}],[4,Chick,{rig:'chick',x:742,y:503,size:14,face:-1}]]},
wombat:{shade:[0.118,0.180,0.016],open:[1076,160,76,20],spots:[[1036,121],[1149,124],[1036,121]],who:[[1,Walker,{rig:'wombat',x:1070,y:158,size:38,speed:12,swing:17,dip:13,acts:W}],[3,Walker,{rig:'wombat',x:1120,y:170,size:34,speed:11,swing:17,dip:13,acts:W}],[4,Walker,{rig:'wombatbaby',x:1040,y:174,size:22,speed:14,swing:20,dip:11,min:26,gap:28,acts:W}],[4,Walker,{rig:'wombatbaby',x:1135,y:150,size:19,speed:15,swing:20,dip:11,min:26,gap:26,acts:W}]]},
echidna:{shade:[0.353,0.133,0.063],open:[775,208,55,20],spots:[[778,176]],who:[[1,Walker,{rig:'echidna',x:760,y:205,size:30,speed:8,swing:16,dip:9,gap:36,acts:[['sniff',3.4],['sniff',3],['look',2.4]]}],[3,Walker,{rig:'echidna',x:805,y:214,size:25,speed:8,swing:16,dip:9,gap:34,acts:[['sniff',3.4],['wiggle',1.2],['look',2.4]]}],[4,Walker,{rig:'puggle',x:740,y:214,size:16,speed:9,swing:18,dip:8,min:20,gap:22,acts:[['sniff',2.6],['wiggle',1.1]]}],[4,Walker,{rig:'puggle',x:785,y:196,size:14.5,speed:10,swing:18,dip:8,min:20,gap:22,acts:[['wiggle',1.1],['look',2]]}]]}
};
const still=matchMedia('(prefers-reduced-motion: reduce)');
for(const k in HOME)Object.assign(HOME[k],{k,stage:0,mob:[],n:0,depth:null});
const needs=E=>[...new Set(E.who.filter(w=>w[0]<=E.stage).flatMap(w=>w[1]===Bird?['lori','lorifly']:[w[2].rig,...(w[2].rider&&E.stage>=4?[w[2].rider.rig]:[])]))];
const matte=E=>E.depth||E.stage<OCC[E.k].stage?0:picture('zoo/z/'+OCC[E.k].depth).then(i=>Gfx.depth(i)).then(t=>{E.depth={t,box:OCC[E.k].box}});
return{HOME,RIG,rig,kit:{RIG,rig,skin,U,picture},arrives:(k,s)=>!!HOME[k]&&HOME[k].who.some(w=>w[0]===s),
  /* tell an enclosure how far it has been built; live = new arrivals fade in */
  async set(k,s,live){const E=HOME[k];if(!E)return;const me=++E.n;E.stage=s;E.mob=E.mob.filter(m=>m.from<=s);if(!s)return;
    try{await Promise.all([...needs(E).map(rig),matte(E)])}catch(e){return}if(E.n!==me)return;
    E.who.forEach(([from,C,o],id)=>{if(from>s||E.mob.some(m=>m.id===id))return;const m=new C({...o},E);m.from=from;m.id=id;m.alpha=live&&!still.matches?0:1;E.mob.push(m)})},
  /* one tick: everyone moves, then everyone is drawn from the back to the front */
  frame(dt){const all=[];for(const k in HOME)all.push(...HOME[k].mob);if(!still.matches){for(const m of all){m.alpha=Math.min(1,m.alpha+dt/.9);m.step(dt)}People.step(dt)}all.push(...People.all());all.sort((a,b)=>(a.zi||a.y)-(b.zi||b.y));for(const m of all)m.draw()}};
})();

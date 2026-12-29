/* Everything on the map is drawn here in one WebGL picture: the painted ground, each enclosure stage, shadows, ripples and animals.
   Positions are map units (1536 x 864). cam = [scale, x, y]: screen fraction = map fraction * scale + offset. */
const Gfx=(()=>{
const cv=document.getElementById('gl'),gl=cv.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
if(!gl)return{ok:false};
const COM=`#version 300 es
precision highp float;precision highp int;
uniform vec3 cam;
`,POS=`vec4 place(vec2 m){vec2 q=m/vec2(1536.,864.)*cam.x+cam.yz;return vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}
`,QUAD=COM+POS+`uniform vec4 box;out vec2 uv,map;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);uv=c;map=box.xy+c*box.zw;gl_Position=place(map);}`,
/* how much of this pixel is behind something standing nearer than the animal's feet. The matte holds ground-line and coverage at 2 pixels a unit; four neighbours are blended for a smooth edge */
HIDE=`uniform highp sampler2D dep;uniform vec4 dbox;uniform float foot,whole;uniform float st[7];
float cover(ivec2 i){ivec2 s=textureSize(dep,0);if(i.x<0||i.y<0||i.x>=s.x||i.y>=s.y)return 0.;vec3 d=floor(texelFetch(dep,i,0).rgb*255.+.5);if((d.r*256.+d.g)/16.<=foot+1.)return 0.;if(whole<.5)return d.b/255.;if(d.b<.5)return 0.;float k=floor((d.b-1.)/5.);return st[int(k)]>=d.b-1.-5.*k?1.:0.;}
float seen(vec2 m){if(foot<0.)return 1.;vec2 q=(m-dbox.xy)*2.-.5,f=fract(q);ivec2 i=ivec2(floor(q));return 1.-mix(mix(cover(i),cover(i+ivec2(1,0)),f.x),mix(cover(i+ivec2(0,1)),cover(i+ivec2(1,1)),f.x),f.y);}
`;
const SH={
pic:[QUAD,COM+`in vec2 uv,map;out vec4 o;uniform sampler2D t;uniform float a,mode,seed;
float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec4 c=texture(t,uv,-.5);if(mode>.5){vec2 q=vec2(uv.x*1.33,uv.y),r=vec2(q.x*.8+q.y*.6,(q.y*.8-q.x*.6)*3.2);float m=.5*n(r*4.+seed)+.3*n(r*9.)+.2*n(r*24.),e=.5*m+.5*length((uv-.5)*1.25)*1.15;c*=smoothstep(e-.1,e+.1,a*1.25-.12);}else c*=a;o=c;}`],
copy:[`#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}`,COM+`out vec4 o;uniform sampler2D t;void main(){o=vec4(texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb,1.);}`],
shadow:[QUAD,COM+HIDE+`in vec2 uv,map;out vec4 o;uniform vec4 col;void main(){float d=length(uv*2.-1.);float a=col.a*clamp((1.-d)/.9,0.,1.);if(a<=0.)discard;a*=seen(map);o=vec4(col.rgb*a,a);}`],
glow:[QUAD,COM+`in vec2 uv,map;out vec4 o;uniform float a;void main(){float d=length(uv*2.-1.);float g=max(0.,1.-d);o=vec4(vec3(1.,.74,.34)*g*g*a,0.);}`],
confetti:[COM+POS+`uniform float t;out vec3 c;out float a;float h(float n){return fract(sin(n*91.7)*4375.5);}
void main(){float i=float(gl_VertexID/6);int k=gl_VertexID%6;vec2 q=vec2(k==1||k==2||k==4?1.:0.,k==2||k==4||k==5?1.:0.)-.5;float s=t-h(i)*1.6,L=4.2+2.*h(i+7.),sd=h(i+3.)<.5?-1.:1.;vec2 v=vec2(sd*-(20.+95.*h(i+1.)),-(120.+120.*h(i+2.)));float e=1.-exp(-1.7*max(s,0.));
vec2 p=vec2(752.+sd*98.,690.)+v*e/1.7*1.35+vec2(sin(s*3.+i)*7.,9.*s*s*(.5+.5*h(i+4.)));float r=s*(3.+5.*h(i+5.))+i;q*=vec2(4.6,3.)*(.7+.7*h(i+6.));q.y*=abs(cos(r*1.3));q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;
a=s<0.||s>L?0.:min(1.,(L-s)*1.5);int m=int(h(i+8.)*5.);c=m==0?vec3(.89,.2,.14):m==1?vec3(1.,.78,.2):m==2?vec3(.13,.63,.63):m==3?vec3(.95,.5,.68):vec3(.98,.95,.86);gl_Position=a>0.?place(p+q):vec4(9.);}`,COM+`in vec3 c;in float a;out vec4 o;void main(){o=vec4(c*a,a);}`],
ripple:[QUAD,COM+`in vec2 uv,map;out vec4 o;uniform vec4 w;uniform vec2 mid;uniform float al;
void main(){float z=w.x,t=w.y,go=w.z;vec2 p=map-mid;vec2 r=vec2(345.,40.)*z;float d=length((p-vec2(0.,1.5))/r);float a=.35*(1.-smoothstep(.96,1.02,d));vec4 c=vec4(vec3(.024,.235,.337)*a,a);
for(int i=0;i<4;i++){float q=fract(t*(.28+.3*go)+float(i)/4.);vec2 R=vec2(330.+110.*q,26.+62.*q)*z;float f=length(p/R),g=max(length(p/(R*R))/max(f,1e-4),1e-4),L=(1.-smoothstep(.2,.75,abs(f-1.)/g))*.5*(1.-q)*min(1.,q*5.);c=c*(1.-L)+vec4(vec3(.886,.98,.98)*L,L);}o=c*al;}`],
beast:[COM+POS+`layout(location=0)in vec2 p;layout(location=1)in vec4 bi;layout(location=2)in vec4 bw;uniform vec3 B[28];uniform vec4 rig;uniform vec4 put;uniform float dy;out vec2 uv,map;
void main(){vec3 q=vec3(p,1.);vec2 s=vec2(0.);for(int k=0;k<4;k++){int i=int(bi[k]+.5)*2;s+=vec2(dot(B[i],q),dot(B[i+1],q))*bw[k];}s.y+=dy;s=(s-rig.zw)*put.z;s.x*=put.w;map=put.xy+s;uv=p/rig.xy;gl_Position=place(map);}`,
COM+HIDE+`in vec2 uv,map;out vec4 o;uniform sampler2D t;uniform vec4 look;/* grade, alpha, waterline, time */
void main(){vec4 c=texture(t,uv,-.6);if(c.a<.004)discard;vec3 k=c.rgb/c.a;float l=dot(k,vec3(.3,.59,.11));vec3 q=mix(vec3(l),k,1.16)*mix(.66,1.06,smoothstep(.12,.86,l));float a=look.y*seen(map);
if(look.z>0.){float w=look.z-3.4+sin(map.x*.42+look.w*2.2)*.6;a*=1.-smoothstep(w,w+1.3,map.y);}o=vec4(clamp(mix(k,q,look.x),0.,1.)*c.a,c.a)*a;}`]};
const P={};for(const n in SH){const p=gl.createProgram();SH[n].forEach((src,i)=>{const s=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error(n,gl.getShaderInfoLog(s));gl.attachShader(p,s)});gl.linkProgram(p);const u={};for(let i=0,k=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<k;i++){const a=gl.getActiveUniform(p,i).name;u[a.replace('[0]','')]=gl.getUniformLocation(p,a)}P[n]={p,u};gl.useProgram(p);if(u.t)gl.uniform1i(u.t,0);if(u.dep)gl.uniform1i(u.dep,1)}
gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const flat=gl.createVertexArray();
const built=new Float32Array(7);let cam=[1,0,0],on='',tex=[null,null],calls=0;
const use=n=>{const q=P[n];if(on!==n){on=n;gl.useProgram(q.p);q.u.cam&&gl.uniform3fv(q.u.cam,cam)}return q.u},bind=(i,t)=>{if(tex[i]!==t){tex[i]=t;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)}};
/* pictures go to the card once, already decoded, with smaller copies for when the camera is far away */
async function texture(img,raw){let src=img;try{src=await createImageBitmap(img,raw?{premultiplyAlpha:'none',colorSpaceConversion:'none'}:{premultiplyAlpha:'premultiply'})}catch(e){}
  const t=gl.createTexture();bind(0,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!raw&&src===img);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,raw?gl.NONE:gl.BROWSER_DEFAULT_WEBGL);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,src);
  for(const[k,v]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MAG_FILTER,raw?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MIN_FILTER,raw?gl.NEAREST:gl.LINEAR_MIPMAP_LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(!raw)gl.generateMipmap(gl.TEXTURE_2D);if(src.close)src.close();return t}
const hid=(u,d,foot)=>{if(d){bind(1,d.t);gl.uniform4fv(u.dbox,d.box);gl.uniform1f(u.foot,foot);gl.uniform1f(u.whole,d.whole?1:0);if(d.whole)gl.uniform1fv(u.st,built)}else gl.uniform1f(u.foot,-1)};
const quad=()=>{gl.bindVertexArray(flat);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);calls++};
const away=(x,y,w,h)=>{const s=cam[0];return(x+w)/1536*s+cam[1]<0||x/1536*s+cam[1]>1||(y+h)/864*s+cam[2]<0||y/864*s+cam[2]>1};
/* a finished copy of the background, kept until something in it changes */
const fb=gl.createFramebuffer();let ct=null,cw=0,ch=0,key='';
return{ok:true,gl,cv,texture,built,glow(x,y,r,a){if(away(x-r,y-r,r*2,r*2))return;const u=use('glow');gl.uniform4f(u.box,x-r,y-r,r*2,r*2);gl.uniform1f(u.a,a);quad()},confetti(t){const u=use('confetti');gl.uniform1f(u.t,t);gl.bindVertexArray(flat);gl.drawArrays(gl.TRIANGLES,0,6*260);calls++},depth:i=>texture(i,true),drop:t=>{if(t){tex=[null,null];gl.deleteTexture(t)}},
  get calls(){return calls},
  begin(c){cam=c;on='';tex=[null,null];calls=0;gl.viewport(0,0,cv.width,cv.height)},
  /* paint() draws the background; it only runs when the key is new, or every time while key is empty */
  still(k,paint){const w=cv.width,h=cv.height;if(!k){key='';paint();return false}
    if(w!==cw||h!==ch){if(ct)gl.deleteTexture(ct);ct=gl.createTexture();tex=[null,null];bind(0,ct);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ct,0);cw=w;ch=h;key=''}
    const hit=k===key;if(!hit)bind(0,null);gl.bindFramebuffer(gl.FRAMEBUFFER,hit?null:fb);if(!hit){paint();key=k;gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
    use('copy');bind(0,ct);gl.disable(gl.BLEND);quad();gl.enable(gl.BLEND);return true},
  pic(t,x,y,w,h,a=1,mode=0,seed=0){if(a<=0||away(x,y,w,h))return;const u=use('pic');bind(0,t);gl.uniform4f(u.box,x,y,w,h);gl.uniform1f(u.a,a);gl.uniform1f(u.mode,mode);gl.uniform1f(u.seed,seed);quad()},
  shadow(x,y,rx,ry,o,col,d,foot){if(away(x-rx,y-ry,rx*2,ry*2))return;const u=use('shadow');gl.uniform4f(u.box,x-rx,y-ry,rx*2,ry*2);gl.uniform4f(u.col,...col,o);hid(u,d,foot);quad()},
  ripple(x,y,z,t,go,al){const w=450*z,h=100*z;if(away(x-w,y-h,w*2,h*2))return;const u=use('ripple');gl.uniform4f(u.box,x-w,y-h,w*2,h*2);gl.uniform4f(u.w,z,t,go,0);gl.uniform2f(u.mid,x,y-.5);gl.uniform1f(u.al,al);quad()},
  mesh(img,data,ix){const m={n:ix.length,va:gl.createVertexArray(),t:null};gl.bindVertexArray(m.va);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);[[0,2,0],[1,4,8],[2,4,24]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)});gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);gl.bindVertexArray(null);texture(img).then(t=>m.t=t);return m},
  beast(R,B,dy,x,y,z,f,a,d,foot,water,t){const m=R.gpu,r=Math.max(R.w,R.h)*z*1.1;if(!m.t||away(x-r,y-r,r*2,r*1.6))return;const u=use('beast');bind(0,m.t);gl.uniform3fv(u.B,B);gl.uniform4f(u.rig,R.w,R.h,R.ax,R.ay);gl.uniform4f(u.put,x,y,z,f);gl.uniform1f(u.dy,dy);gl.uniform4f(u.look,R.grade||0,a,water,t);hid(u,d,foot);gl.bindVertexArray(m.va);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);calls++}};
})();

const fs=require('fs');
const sm=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const el=(x,y,z,a,b,c)=>{const u=x/a,v=y/b,w=z/c,k=Math.sqrt(u*u+v*v+w*w);const g=Math.sqrt(u*u/a/a+v*v/b/b+w*w/c/c);return k<1e-4?-Math.min(a,b,c):k*(k-1)/g};
const cap=(x,y,z,ax,ay,az,bx,by,bz,r,q)=>{const ex=bx-ax,ey=by-ay,ez=bz-az,px=x-ax,py=y-ay,pz=z-az;let h=(px*ex+py*ey+pz*ez)/(ex*ex+ey*ey+ez*ez);h=h<0?0:h>1?1:h;return Math.sqrt((px-ex*h)**2+(py-ey*h)**2+(pz-ez*h)**2)-(r+(q-r)*h)};
const MU=[['shoulders',.200,1.43,.0,.078,.078,.075],['chest',.082,1.315,.068,.098,.078,.052],['arms',.262,1.22,.014,.044,.11,.045],['arms',.262,1.22,-.03,.043,.12,.04],['abs',.037,1.175,.088,.041,.040,.028],['abs',.037,1.10,.086,.041,.040,.028],['abs',.035,1.015,.084,.039,.052,.026],['abs',.112,1.08,.045,.040,.11,.05],['legs',.105,.72,.035,.080,.21,.068],['hams',.10,.70,-.048,.072,.20,.056],['calves',.098,.34,-.038,.052,.125,.048],['glutes',.076,.92,-.075,.086,.088,.066],['back',.092,1.24,-.055,.092,.16,.056],['traps',.055,1.45,-.045,.10,.085,.048]];
const PARTS=['shoulders','chest','arms','abs','legs','hams','calves','glutes','back','traps'];
const f=(x,y,z)=>{x=Math.abs(x);let d=el(x,y-1.695,z-.005,.092,.122,.104);d=sm(d,cap(x,y,z,0,1.50,-.012,0,1.62,0,.056,.05),.05);
let b=el(x,y-1.30,z,.175,.20,.105);b=sm(b,el(x,y-1.07,z-.004,.128,.17,.088),.09);b=sm(b,el(x,y-.93,z-.005,.150,.11,.10),.08);b=sm(b,cap(x,y,z,.03,1.50,-.02,.17,1.455,-.01,.05,.052),.06);d=sm(d,b,.05);
let l=cap(x,y,z,.092,.90,0,.102,.50,0,.092,.056);l=sm(l,cap(x,y,z,.102,.49,0,.098,.10,-.012,.052,.036),.03);l=sm(l,cap(x,y,z,.098,.045,-.03,.112,.03,.115,.038,.032),.04);
let a=cap(x,y,z,.215,1.42,0,.27,1.13,0,.052,.040);a=sm(a,cap(x,y,z,.27,1.13,0,.312,.88,.035,.041,.028),.03);a=sm(a,el(x-.32,y-.80,z-.045,.034,.072,.044),.03);
d=sm(d,l,.045);d=sm(d,a,.035);
MU.forEach((m,i)=>{d=sm(d,el(x-m[1],y-m[2],z-m[3],m[4],m[5],m[6]),m[0]==='abs'&&i<7?.024:.045)});return d};
// surface nets
const s=0.0138,lo=[-.40,-.03,-.20],n=[Math.ceil(.8/s)+1,Math.ceil(1.9/s)+1,Math.ceil(.42/s)+1];
const id=(i,j,k)=>i+n[0]*(j+n[1]*k),V=new Float32Array(n[0]*n[1]*n[2]);
for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++)V[id(i,j,k)]=f(lo[0]+i*s,lo[1]+j*s,lo[2]+k*s);
const vi=new Int32Array(V.length).fill(-1),P=[],I=[];
for(let k=0;k<n[2]-1;k++)for(let j=0;j<n[1]-1;j++)for(let i=0;i<n[0]-1;i++){let c=0,p=[0,0,0];const v=(a,b,d)=>V[id(i+a,j+b,k+d)];
 for(let a=0;a<8;a++)for(let q=0;q<3;q++){if(a&(1<<q))continue;const b=a|(1<<q),A=[a&1,a>>1&1,a>>2&1],B=[b&1,b>>1&1,b>>2&1],x=v(...A),y=v(...B);if((x<0)===(y<0))continue;const t=x/(x-y);c++;for(let m=0;m<3;m++)p[m]+=A[m]+(B[m]-A[m])*t}
 if(c){vi[id(i,j,k)]=P.length/3;const w=[lo[0]+(i+p[0]/c)*s,lo[1]+(j+p[1]/c)*s,lo[2]+(k+p[2]/c)*s];
  for(let r=0;r<3;r++){const h=.001,g=[f(w[0]+h,w[1],w[2])-f(w[0]-h,w[1],w[2]),f(w[0],w[1]+h,w[2])-f(w[0],w[1]-h,w[2]),f(w[0],w[1],w[2]+h)-f(w[0],w[1],w[2]-h)].map(q=>q/2/h),L=g[0]**2+g[1]**2+g[2]**2||1,d=f(...w);for(let m=0;m<3;m++)w[m]-=d*g[m]/L}
  P.push(...w)}}
for(let k=1;k<n[2]-1;k++)for(let j=1;j<n[1]-1;j++)for(let i=1;i<n[0]-1;i++){const a=V[id(i,j,k)]<0;[[1,0,0],[0,1,0],[0,0,1]].forEach((e,q)=>{const b=V[id(i+e[0],j+e[1],k+e[2])]<0;if(a===b)return;const u=[[0,1,0],[0,0,1],[1,0,0]][q],w=[[0,0,1],[1,0,0],[0,1,0]][q];const g=(x,y)=>vi[id(i-u[0]*x-w[0]*y,j-u[1]*x-w[1]*y,k-u[2]*x-w[2]*y)];const A=g(1,1),B=g(0,1),C=g(0,0),D=g(1,0);a?I.push(A,B,C,A,C,D):I.push(A,C,B,A,D,C)})}
const N=P.length/3;const pos=new Int16Array(N*3),part=new Uint8Array(N),w8=new Uint8Array(N),nor=new Int8Array(N*3),ao=new Uint8Array(N);
for(let i=0;i<N;i++){const [x,y,z]=[P[i*3],P[i*3+1],P[i*3+2]];pos.set([x,y,z].map(v=>Math.round(v*16000)),i*3);const h=.0015,g=[f(x+h,y,z)-f(x-h,y,z),f(x,y+h,z)-f(x,y-h,z),f(x,y,z+h)-f(x,y,z-h)],L=Math.hypot(...g)||1;nor.set(g.map(v=>Math.round(v/L*127)),i*3);
 ao[i]=Math.round(255*Math.max(.35,Math.min(1,.45+.55*f(x+g[0]/L*.05,y+g[1]/L*.05,z+g[2]/L*.05)/.05)));
 let bw=0,bp=255,near=9,np=255;MU.forEach(m=>{const q=el(Math.abs(x)-m[1],y-m[2],z-m[3],m[4]*1.08,m[5]*1.08,m[6]*1.5),c=Math.min(1,Math.max(0,.5-q/.02));if(c>bw){bw=c;bp=PARTS.indexOf(m[0])}if(q<near){near=q;np=PARTS.indexOf(m[0])}});if(!bw&&near<.05)bp=np;part[i]=bp;w8[i]=Math.round(bw*255)}
const pad=b=>{const o=Buffer.from(b.buffer,b.byteOffset,b.byteLength);return Buffer.concat([o,Buffer.alloc((4-o.length%4)%4)])};
if(N>65535)throw N;const head=Buffer.alloc(8);head.writeUInt32LE(N,0);head.writeUInt32LE(I.length,4);
const out=Buffer.concat([head,pad(pos),pad(nor),pad(part),pad(w8),pad(ao),pad(new Uint16Array(I))]);
fs.writeFileSync('/home/claude/mylo/mylo-app/public/lift/body.bin',out);console.log(N,I.length/3,out.length,require('zlib').gzipSync(out).length);

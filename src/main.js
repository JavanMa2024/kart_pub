(()=>{
'use strict'
const T=THREE,$=id=>document.getElementById(id),V=(...a)=>new T.Vector3(...a),pi=Math.PI,{sin,cos,abs,min,max}=Math,clamp=T.MathUtils.clamp,damp=T.MathUtils.damp
const renderer=new T.WebGLRenderer({antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.1,650)
$('stage').append(renderer.domElement)
function resize(){renderer.setPixelRatio(min(1.5,devicePixelRatio));renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
resize();onresize=resize
scene.background=new T.Color(0x81dafe);scene.fog=new T.Fog(0xd5e8f6,61,284)
scene.add(new T.HemisphereLight(0xfff5e3,0x91b7dc,1.46))
const light=new T.DirectionalLight(0xffe1b2,2.54);light.position.set(174,133,129);scene.add(light)
const rimLight=new T.DirectionalLight(0xaddbff,1.02);rimLight.position.set(-140,70,-90);scene.add(rimLight)
const studioLight=new T.DirectionalLight(0xffefdf,.45);scene.add(studioLight,studioLight.target)
// Bake only static scenery into the sun shadow map on the first frame.
if(renderer.shadowMap){
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 light.castShadow=true;light.shadow.mapSize.set(4096,4096)
 Object.assign(light.shadow.camera,{left:-194,right:194,top:160,bottom:-160,near:1,far:510})
 light.shadow.camera.updateProjectionMatrix()
 Object.assign(light.shadow,{bias:-.00015,normalBias:.055,radius:2,intensity:.79,autoUpdate:false,needsUpdate:true})
}
const white=0xfff6da,dark=0x162140,orange=0xff5011,gold=0xffbf09,aqua=0x00d6d9
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,24,16),cyl=new T.CylinderGeometry(1,1,1,24),mats=new Map(),batches=new Map()
function group(parent=scene){const g=new T.Group();parent.add(g);return g}
function mesh(parent,geo,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
 if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.51}))
 const m=new T.Mesh(geo,mats.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz)
 if(parent)parent.add(m)
 else{if(!batches.has(geo))batches.set(geo,[]);m.updateMatrix();batches.get(geo).push(m)}
 return m
}
const box=(g,...a)=>mesh(g,cube,...a),ball=(g,...a)=>mesh(g,sphere,...a),tube=(g,...a)=>mesh(g,cyl,...a)
const frost=window.Frost40?.active===true,canyon=window.Canyon45?.active===true,coast=!frost&&!canyon,homeTrack=canyon?3:frost?1:0
const elementName=canyon?'流沙':frost?'冰霜':'潮汐'
const curve=canyon?new T.CatmullRomCurve3(window.Canyon45.points.map(p=>V(...p)),false,'catmullrom',.52):frost?new T.CatmullRomCurve3(window.Frost40.points.map(p=>V(...p)),true,'catmullrom',.62):new T.CatmullRomCurve3([[0,0,84],[85,0,84],[132,1,55],[144,2,8],[123,4,-26],[74,5,-28],[48,6,-60],[10,6,-85],[-43,4,-79],[-72,2,-54],[-68,1,-16],[-95,0,3],[-143,0,6],[-160,0,40],[-126,0,78],[-65,0,84]].map(p=>V(...p)),true)
curve.arcLengthDivisions=4500
const L=curve.getLength(),wrap=s=>canyon?s:(s%L+L)%L
function at(s,u=0,h=0){
 const t=clamp(wrap(s)/L,0,1),p=curve.getPointAt(t),f=curve.getTangentAt(t),r=V(-f.z,0,f.x).normalize()
 const q=wrap(s)
 if(canyon)p.addScaledVector(f,s-clamp(s,0,L))
 p.addScaledVector(r,u+(canyon?clamp(u/1.9,-1,1)*window.Canyon45.spread(q):0));p.y+=h+hill(q)
 if(canyon&&u)f.addScaledVector(r,clamp(u/1.9,-1,1)*(window.Canyon45.spread(q+.1)-window.Canyon45.spread(q-.1))*5)
 f.y+=(hill(q+.05)-hill(q-.05))*10;f.normalize()
 return {p,f,r,yaw:Math.atan2(f.x,f.z)}
}
// Use the same sampled height and pitch for tyres, track strips, scenery and camera.
function hill(s){
 let y=0
 for(const [a,b,h] of canyon?[[500,639,7],[1050,1170,4],[1390,1548,10],[1730,1850,4]]:frost?window.Frost40.hills:[[258,354,10],[394,495,13],[545,657,9]]){
  if(s>a&&s<b)y+=h*sin(pi*(s-a)/(b-a))**2
 }
 return y
}
const fork=120,merge=246,jumps=canyon?[570,1470]:frost?[335,650]:[324,684],lane=-4.65
function bridge(q,x=0,h=0){
 const t=clamp((q-fork)/(merge-fork),0,1),w=sin(t*pi)**2
 const a=at(q,lane-10.5*w+x,h+.07+12.8*w)
 const k=pi*sin(2*pi*t)/(merge-fork)
 a.f.addScaledVector(a.r,-10.5*k);a.f.y+=12.8*k;a.f.normalize()
 a.yaw=Math.atan2(a.f.x,a.f.z)
 return a
}
function ramp(q){
 for(const j of jumps)if(q>=j-12&&q<=j)return 2.05*((q-j+12)/12)**1.45
 return 0
}
function buildStunts(){
 const xyz=[],rgb=[]
 function panel(a,b,c,d,color){
  const tint=new T.Color(color)
  for(const p of [a,b,c,c,b,d]){xyz.push(...p.p.toArray());rgb.push(tint.r,tint.g,tint.b)}
 }
 if(coast)for(let i=fork;i<merge;i++){
  const profile=[[-3.66,.78],[-3.66,-.46],[3.66,-.46],[3.66,.78],[3.35,.78],[3.35,0],[3,0],[2.82,0],[-2.82,0],[-3,0],[-3.35,0],[-3.35,.78],[-3.66,.78]]
  const rail=i%10<5?0x00bac6:white
  const colors=[rail,dark,rail,gold,0x146785,0x008095,white,0x21678a,white,0x008095,0x146785,gold]
  for(let k=0;k<colors.length;k++){
   const a=profile[k],b=profile[k+1]
   panel(bridge(i,...a),bridge(i,...b),bridge(i+1,...a),bridge(i+1,...b),colors[k])
  }
  if(i%14===0)for(const d of [-1,1]){
   const pt=(q,x)=>bridge(q,d*x,.036)
   panel(pt(i,2.32),pt(i+1.55,0),pt(i+.69,2.32),pt(i+2.24,0),aqua)
  }
  if([166,185,204].includes(i)){
   const {p}=bridge(i)
   tube(null,0x2d7584,p.x,(p.y-3.55)/2,p.z,1.02,p.y+2.8,1.02)
   tube(null,white,p.x,p.y-1.3,p.z,1.82,.78,1.82)
  }
 }
 for(const j of jumps){
  const pt=(s,x,h=0)=>at(s,x,.03+ramp(s)+h)
  for(let i=j-12;i<j;i++){
   panel(pt(i,-8.1),pt(i,8.1),pt(i+1,-8.1),pt(i+1,8.1),canyon?0x973e2d:frost?0x709bbb:0x1a4564)
   for(const d of [-1,1]){
    panel(pt(i,8.1*d),pt(i,7.35*d),pt(i+1,8.1*d),pt(i+1,7.35*d),i%2?orange:white)
    panel(pt(i,8.1*d),at(i,8.1*d),pt(i+1,8.1*d),at(i+1,8.1*d),0xd96821)
   }
  }
  panel(pt(j,-8.1),pt(j,8.1),at(j,-8.1),at(j,8.1),dark)
  for(let i=j-11;i<j-2;i+=3)for(const x of [-4.75,0,4.75])for(const d of [-1,1]){
   panel(pt(i,x+d*2,.08),pt(i+1.28,x,.08),pt(i+.83,x+d*2,.08),pt(i+2.11,x,.08),gold)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals()
 const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
 m.name='Skyway';scene.add(m)
}
buildStunts()
const trackReceivers=[]
function strip(a,b,h,colors,step=2){
 const vs=[],cs=[],N=960
 for(let i=0;i<N;i++){
 const s=i*L/N,e=(i+1)*L/N,c=new T.Color(colors[i%colors.length])
 for(const [l,u] of [[s,a],[s,b],[e,a],[e,a],[s,b],[e,b]]){vs.push(...at(l,u,h).p.toArray());cs.push(c.r,c.g,c.b)}
 }
 const g=new T.BufferGeometry();for(const [name,arr] of [['position',vs],['color',cs]])g.setAttribute(name,new T.Float32BufferAttribute(arr,3))
 g.computeVertexNormals()
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})
 if(a===-9&&b===9){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512
  const paint=canvas.getContext('2d')
  let state=123
  function noise(){state=state*16807%2147483647;return state/2147483647}
  paint.fillStyle='#fcfcfc';paint.fillRect(0,0,512,512)
  for(let i=0;i<54000;i++){
   paint.fillStyle=i%2?'#00000010':'#0000001a'
   paint.fillRect(noise()*512,noise()*512,noise()*1.7,noise()*2.9)
  }
  for(let j=0;j<1000;j++){
   const x=256+(noise()-.5)*435
   paint.fillStyle='#10234004';paint.fillRect(x,0,1,512)
  }
  if(canyon){
   material.roughness=1
   for(const lane of [93,152,360,419])for(let y=0;y<512;y++){
    paint.fillStyle='#692a1521'
    paint.fillRect(lane+Math.sin(y*Math.PI/256)*3+noise()*3,y,10+noise()*7,1)
   }
  }
  if(frost){
   window.Frost40.environment.packedSnow(paint,noise)
   material.roughness=.96
  }
  const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8
  const uv=[]
  for(let i=0;i<N;i++)for(const [j,d] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]])uv.push(frost||canyon?d:2*d,(i+j)*(frost?47:90)/N)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));material.map=map
 }
 const stripMesh=new T.Mesh(g,material);if(frost&&a===-9)stripMesh.name="PackedSnow";trackReceivers.push(stripMesh);scene.add(stripMesh)
}
﻿const kit={}
for(const [name,parts] of Object.entries(window.routeKit.models)){
 kit[name]=parts.map(([key,color,data])=>{
  const geo=new T.BufferGeometry()
  geo.name='Kit_'+name
  if(name.startsWith('rock_tall'))for(let i=0;i<data.length;i+=3){
   const y=data[i+1],x=data[i],z=data[i+2],scale=1.19-.66*y*y
   data[i]=x*scale+.11*y*y
   data[i+1]=y*(1+.28*x-.18*z+.06*Math.sin(12*x+8*z))
   data[i+2]=z*scale
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3));geo.computeVertexNormals()
  return {geo,key,color}
 })
}
function prop(name,x,y,z,h,angle,palette={},width=1){
 for(const {geo,key,color} of kit[name])mesh(null,geo,palette[key]??color,x,y,z,h*width,h,h*width,0,angle)
}
strip(-9,9,0,[canyon?0xc48362:frost?0xc5d8eb:0x43516a])
strip(-12,12,-.14,[canyon?0xe9ad64:frost?0xe2f6ff:0xf5c682])
const roadPts=[],roadColors=[]
function patch(points,tint){
 const c=new T.Color(tint)
 for(const i of [0,1,2,2,1,3]){
  roadPts.push(...at(...points[i]).p.toArray())
  roadColors.push(c.r,c.g,c.b)
 }
}
function paint(s,t,u,v,c,h=.036){
 patch([[s,u,h],[s,v,h],[t,u,h],[t,v,h]],c)
}
const sections=960
if(!canyon)for(const d of [-1,1]){
 strip(d*6.94,d*7.6,.009,[canyon?0xeab36b:frost?0xe7f4fc:0x354764])
 strip(d*7.6,d*7.81,.018,[white])
 strip(d*7.81,d*8.02,.012,[dark])
 const profile=[[8,0],[8.15,.093],[8.96,.093],[9.08,0],[9.08,.25],[9.16,.3],[9.16,.78],[9.09,.84],[9.09,.94],[9.22,1.02],[9.79,1.02],[9.92,.91],[9.92,-.17],[9.08,-.17]]
 for(let i=0;i<sections;i++){
  const s=L*i/sections,t=L*(i+1)/sections,curb=i%6<3?white:frost?0xea365e:0xff4739
  const colors=canyon?[curb,curb,curb,0xae5937,0xe79457,i%24<17?0xffe1a5:0xdd5533,0x923d32,0xf5b349,0xffdfa3,0xffeee1,0xe7974d,0x984532,0x844235]:[curb,curb,curb,0x194064,0x42879f,i%24<18?(frost?0xb03549:0x0985ac):white,0x174973,0xffaf13,white,white,0x96c6d4,0x287b9e,0x394969]
  for(let j=0;j<colors.length;j++){
   const [u,h]=profile[j],[v,k]=profile[j+1]
   const pts=[[s,u*d,h],[s,v*d,k],[t,u*d,h],[t,v*d,k]]
   patch(d<0?[[s,v*d,k],[s,u*d,h],[t,v*d,k],[t,u*d,h]]:pts,colors[j])
  }
  if(i%12===0){
   const {p,yaw}=at(s,d*9.5,1.08)
   box(null,dark,...p.toArray(),.38,.14,.44,0,yaw)
   box(null,gold,p.x,p.y+.11,p.z,.32,.1,.38,0,yaw)
  }
 }
 for(let s of [-63,-19,17,56]){
  const {p,yaw}=at(s,d*11,-.17)
  prop('lightPostLarge',...p.toArray(),7.35,yaw-d*pi/2,{_defaultMat:0x205477,pylon:gold})
 }
 for(let i=0;i<4;i++){
  const s=-6-i*8+(d>0?0:-3),u=d*3
  paint(s-.16,s,u-1.8,u+1.8,white)
  for(const side of [-1,1])paint(s-1.27,s-.16,u+side*1.8,u+side*1.63,white)
 }
 for(let s of [-14,-12,-10,9,11,13]){
  const {p,yaw}=at(s,d*10.59,-.14)
  prop('pylon',...p.toArray(),.98,yaw,{pylon:orange})
  tube(null,white,p.x,p.y+.53,p.z,.204,.13,.204)
 }
}
const zones=frost?[[92,255],[732,901]]:[]
const iceAt=q=>zones.some(([a,b])=>q>=a&&q<b)
if(canyon){
 for(const base of [-55,L])for(let j=0;j<55;j++)paint(base+j,base+j+1,-9,9,0xc48362,0)
 for(let q=6;q<L-3;q+=10)for(const d of [-1,1]){
  const {p}=at(q,d*9.45,.56)
  tube(null,0xbd4229,p.x,p.y,p.z,.28,1.15,.28)
  tube(null,0xffecb3,p.x,p.y+.32,p.z,.295,.27,.295)
 }
 for(let j=0;j<3;j++)for(let i=-10;i<10;i++)paint(L+j*.8-.4,L+j*.8+.4,i*.8,i*.8+.8,(i+j)%2?white:dark)
}

if(coast)for(let i=1;i<96;i++)for(let j=0;j<4;j++)paint((10*i+j)*L/sections,(10*i+j+1)*L/sections,-.094,.094,white)
for(let j=0;j<3;j++)for(let i=-10;i<10;i++)paint(j*.8-.4,j*.8+.4,i*.8,i*.8+.8,(i+j)%2?white:dark)
if(!canyon)for(let i=0;i<3;i++){
 const {p,yaw}=at(23+i*7,-15.4)
 box(null,0xb57b51,p.x,p.y-2,p.z,7.1,4,7.5,0,yaw)
 box(null,white,p.x,p.y,p.z,7.1,.22,7.52,0,yaw)
 prop('tent',p.x,p.y+.09,p.z,4.2,yaw,{red:[orange,aqua,gold][i]})
}


let seed=18
function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const low=new T.SphereGeometry(1,14,10)

const harbor=window.mountHarbor(T,scene,at,L,box,tube,!coast)

﻿// Cross sections follow the road height, from the raised shoulder down to the tide line.
const surfPos=[],surfUV=[]
function foam(a,b,x,z){
 for(const [p,k] of [[a,0],[a,1],[b,0],[b,0],[a,1],[b,1]]){
  const dx=p[0]-x,dz=p[2]-z,f=(k*2.4-.38)/Math.hypot(dx,dz)
  surfPos.push(p[0]+dx*f,-2.755,p[2]+dz*f);surfUV.push(k,0)
 }
}
function roadsideFoam(a,b){
 const start=surfPos.length
 foam(a.at(-2),b.at(-2),a[0][0],a[0][2])
 for(let j=0;j<6;j++){
  const row=[0,1,4].includes(j)?a:b,p=row.at(-2),dx=p[0]-row[0][0],dz=p[2]-row[0][2]
  const f=((j===1||j>=4?1:0)*2.4-.38)/Math.hypot(dx,dz)
  surfPos[start+j*3]=p[0]+dx*f;surfPos[start+j*3+2]=p[2]+dz*f
 }
}
function makeSurf(){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(surfPos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(surfUV,2))
 const surf=new T.Mesh(g,new T.ShaderMaterial({
  uniforms:{waveTime:{value:0}},transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`varying vec3 shorePoint;
  void main(){shorePoint=vec3(position.xz,uv.x);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float waveTime;
  varying vec3 shorePoint;
  void main(){
   vec2 p=shorePoint.xy;
   float t=waveTime;
   float swell=.5+.5*sin(t*1.8+.63*p.x+.45*p.y);
   float fleck=sin(p.x*3.7+t)*sin(p.y*4.1-t);
   float u=shorePoint.z+.045*fleck;
   float lip=.19+.21*swell;
   float a=1.-smoothstep(lip-.04,lip+.04,u);
   a+=.57*(1.-smoothstep(.018,.053,abs(u-lip-.13)))*swell;
   float fade=1.-smoothstep(45.,140.,length(cameraPosition.xz-p));
   gl_FragColor=vec4(.78,1.,.98,clamp(a,0.,1.)*.84*fade);
   #include <colorspace_fragment>
  }`
 }))
 surf.name='ShoreBreak';scene.add(surf);return surf
}
const coastPoints=[],coastColors=[],coastIndices=[]
function surface(verts,tint){
 const base=coastPoints.length/3
 for(let i=0;i<verts.length;i++){
  const [x,y,z,color]=verts[i],c=new T.Color(color).multiplyScalar(tint)
  coastPoints.push(x,y,z);coastColors.push(c.r,c.g,c.b)
 }
 for(let i=1;i<verts.length-1;i++)coastIndices.push(base,base+i,base+i+1)
}
if(coast)for(const d of [-1,1]){
 let prev
 for(let i=0;i<=480;i++){
  const t=2*pi*i/480,s=L*i/480,{p,r}=at(s),wave=.72*sin(17*t)+.37*sin(41*t+.8)+.19*cos(75*t)
  const row=[[9.75,-.18,0xffe7af],[11.8,-.17,0xfed384],[12.2,-.49,0xd08c51],[12.3,-.85,0xc67445],[11.96,-1,0xa25c4b],[12.7+wave,-1.45,0xdc9459],[13.2+wave,-2,0xe8b170],[13.43+wave,-2.12-p.y*.34,0xe59758],[13.84+wave,-2.22-p.y*.35,0xffc277],[13.62+wave,-2.31-p.y*.38,0xb86d45],[13.78+wave,-2.42-p.y*.72,0xd68a56],[14.09+wave,-2.49-p.y*.74,0xf5af68],[14.18+wave,-2.72-p.y,0xffdf9a],[14.5+wave,-2.84-p.y,0xfaffef],[15.2+wave,-3.5-p.y,0x45cbbb]].map(([w,h,c])=>[p.x+r.x*w*d,p.y+h,p.z+r.z*w*d,c])
  if(prev)roadsideFoam(prev,row)
  if(prev)for(let j=0;j<row.length-1;j++){
   let points=[prev[j],row[j],row[j+1],prev[j+1]]
   if(d<0)points.reverse()
   surface(points,.97+.03*cos(t*33))
  }
  prev=row
 }
}
function island(x,z,rx,rz,top,seed,stone=false){
 const steps=stone?44:30,green=stone?0x80b970:0x9bd450
 const strata=[[0,top,green],[.53,top+.08,green],[.68,top-.18,0x71bf48],[.72,top-.44,0x53a648],[.73,top-.68,0x977055],[.78,top-.84,0xc78d61],[.764,top*.75-.96,0xb77e57],[.813,top*.75-1.13,0xf2ae65],[.824,top*.43-1.31,0xe69c58],[.87,top*.43-1.53,0xc78250],[.89,-2.22,0xdeac76],[.97,-2.6,0xffdb92],[1,-2.77,0xfff4db],[1.035,-2.83,0x94efdd],[1.06,-3.55,0x3cc2b1]]
 let prev
 for(let i=0;i<=steps;i++){
  const a=i/steps*2*pi,radial=1+.074*sin(a*3+seed)+.047*cos(5*a+seed*1.7)+.032*sin(9*a)
  const row=strata.map(([r,h,c],j)=>{
   const v=r*radial*(1+(j>3?.022*cos(a*6+j*.7):0))
   return [x+rx*v*cos(a),h+(j<10?.23*r*sin(4*a+seed):0),z+rz*v*sin(a),c]
  })
  if(prev)foam(prev.at(-2),row.at(-2),x,z)
  if(prev)for(let j=0;j<row.length-1;j++)surface([prev[j],row[j],row[j+1],prev[j+1]],.96+.04*sin(7*a+seed))
  prev=row
 }
}
﻿// Irregular buttresses at the tide line, keeping the racing surface clear.
if(coast)for(let i=0;i<160;i++){
 const s=i*L/160
 for(const d of [-1,1]){
  const {p,yaw}=at(s,d*(13.85+.45*sin(i)))
  if(p.y<1.15||sin(i*.38+d)<-.37)continue
  const h=(p.y+3.3)*(.6+.31*cos(1.5*i+d))
  prop(i%3?'rock_tallA':'rock_largeD',p.x,-3.19,p.z,h,yaw+.4*sin(i),
   {dirt:i%3?0xd6935d:0xe4a568,grass:0x94c755,_defaultMat:0xffcc8a},
   Math.min(1.45,(i%3?5.1:3.6)/h))
 }
}

const shore=[]
if(coast)for(let i=0;i<75;i++){
 const {p}=at(i*L/75,i%2?20:-20,-.8)
 if(i%7===2||i%7===5||harbor.occupied(p)||p.z>97&&abs(p.x)<112)continue
 if(Math.min(Math.hypot(p.x-108,p.z-37),Math.hypot(p.x+129,p.z-45))<19)continue
 if(p.x>13&&p.x<47&&p.z>57&&p.z<78)continue
 if(shore.some(q=>q.distanceTo(p)<12))continue
 let gap=24
 for(let l=0;l<L;l+=3){const q=at(l).p;gap=min(gap,Math.hypot(q.x-p.x,q.z-p.z))}
 if(gap<17)continue
 shore.push(p)
 const size=min(7.9+1.45*sin(i),gap-11.3),top=p.y+.86
 island(p.x,p.z,size,size*(.94+.14*sin(i*1.77)),top,i)
 harbor.palm(i,p.x,top-.1,p.z)
 for(let j=0;j<3;j++){
  const a=i*4+j*2.15,x=p.x+3.25*sin(a),z=p.z+3.25*cos(a)
  prop('plant_bushDetailed',x,top-.18,z,1.14+.32*cos(i+j),a,{grass:j%2?0x42a84c:0x71bc3b})
  if(j!==2)for(const side of [-1,1])prop(side===1?'flower_yellowA':'flower_redB',x+side*.97*cos(a),top-.12,z-side*.97*sin(a),.79,a,{grass:0x508f34})
  const k=size*.82
  prop(j?'rock_largeD':'rock_largeA',p.x+k*sin(a),-3.22,p.z+k*cos(a),j?2.1+.8*sin(i):1.15,a,{grass:0x83bd68,dirt:0xc68858,_defaultMat:0xf8d18b})
 }
}

// Pale sea cliffs, slate ledges and small wind-swept crowns.
function headland(x,z,r,h,seed){
 const far=seed%1>.4
 const palette=far?[0xa5c7ce,0x93b9d1,0x8cb3cd,0x86a8bf,0x819fbb]:[0x84bca9,0xd7c7ae,0xcdbfac,0xadaeb1,0x92a0af]
 const rings=[[0,1,0],[.24,.976,0],[.32,.945,1],[.35,.897,1],[.4,.72,2],[.39,.68,3],[.51,.65,1],[.54,.61,2],[.59,.39,3],[.63,.37,4],[.68,.32,2],[.84,.07,4],[.91,0,1],[1,-.12,4]]
 const drift=.27*cos(seed*3.8),rise=h*(far?1.09:.72)
 let prev
 for(let j=0;j<=56;j++){
  const a=j*pi/28,b=a+seed,fx=cos(a),fz=sin(a)
  const ribs=.11*sin(3*b)+.069*sin(7*a+seed)+.056*cos(11*b)+.04*sin(17*a+seed)
  const row=rings.map(([u,v,t],i)=>{
   const rib=sin(a*8+seed)+.6*cos(a*13-seed)+.32*sin(a*23)
   const w=r*u*(1+ribs+.06*rib+.042*sin(6*a+i*.36))
   const cut=v*(.31*sin(2*b)+.16*cos(5*a-seed)+.08*sin(14*b)+.16*cos(a+seed))
   const y=-2.87+rise*(v+u*cut+u*v*.15*cos(3*a+i*.32))
   return [x+fx*w+r*(1-u)*drift,y,z+fz*w*.89+r*(1-u)*.22*sin(seed),palette[i===0?0:i<=2&&cos(4*b)+rib>.86?0:i>2&&i<11&&rib>.55?1:i>2&&rib<-.68?3:t]]
  })
  if(prev)for(let k=0;k<row.length-1;k++)surface([prev[k],row[k],row[k+1],prev[k+1]],.96+.047*cos(13*a+seed)+.032*sin(5*b))
  prev=row
 }
}
function finishCoast(){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(coastPoints,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(coastColors,3))
 geo.setIndex(coastIndices);geo.computeVertexNormals()
 const land=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89}))
 land.name=canyon?'Sandstone':'LayeredCoast';scene.add(land)
}

const tower=window.lighthouseBytes?window.readPackedMeshes(T,window.lighthouseBytes).meshes[0]:null
const lanterns=[]
function beacon(x,z){
 island(x,z,14,12,.3,1.7,true)
 if(tower){
  tube(null,0xc89058,x,-.82,z,9.42,2.05,9.42)
  tube(null,0xffdfac,x,.265,z,9.58,.26,9.58)
 }else mesh(null,low,0x8acb4b,x,-2.6,z,10,4,10)
 if(tower){
  const m=tower.clone()
  m.name=x>0?'EastLight':'WestLight'
  m.geometry.computeBoundingBox()
  const bounds=m.geometry.boundingBox,scale=26/(bounds.max.y-bounds.min.y)
  m.scale.setScalar(scale);m.position.set(x,.39-bounds.min.y*scale,z)
  m.rotation.y=x>0?-1.09:1.18
  scene.add(m)
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const pen=canvas.getContext('2d'),halo=pen.createRadialGradient(64,64,0,64,64,64)
  halo.addColorStop(0,'#fffde9');halo.addColorStop(.16,'#ffdf83ce');halo.addColorStop(.54,'#ff9b263e');halo.addColorStop(1,'#ffbf3300')
  pen.fillStyle=halo;pen.fillRect(0,0,128,128)
  const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  glow.scale.set(6.8,6.8,1);glow.position.set(.021,.823,.089)
  glow.scale.divideScalar(scale)
  m.add(glow);lanterns.push(glow)
  return
 }
 for(let n=0;n<6;n++){
  const r=4.25-n*.33
  mesh(null,new T.CylinderGeometry(r-.33,r,3.01,32),n%2?0xe73528:white,x,2.5+n*3,z,1,1,1)
  for(let k=0;k<4;k++){
   let a=k*pi/2+.35
   box(null,0x164064,x+(r-.12)*sin(a),2.5+3*n,z+(r-.12)*cos(a),.76,1.32,.2,0,a)
  }
 }
 tube(null,dark,x,19,z,3.55,.58,3.55);tube(null,0xffdf76,x,20.8,z,1.94,3.2,1.94)
 for(let k=0;k<16;k++){
  let a=k*pi/8
  tube(null,white,x+3.32*sin(a),19.8,z+3.32*cos(a),.058,1.25,.058)
  box(null,white,x+3.32*sin(a),20.4,z+3.32*cos(a),1.4,.095,.095,0,a)
  if(k%2===0)tube(null,dark,x+1.94*sin(a),20.8,z+1.94*cos(a),.098,3.2,.098)
 }
 tube(null,dark,x,22.45,z,2.97,.28,2.97)
 mesh(null,new T.ConeGeometry(3.1,2.8,24),0xf44324,x,23.9,z,1,1,1)
 tube(null,dark,x,25.9,z,.085,2,.085);ball(null,gold,x,27,z,.31,.31,.31)
}
if(coast){beacon(108,37);beacon(-129,45)}

const startLights=[]
function banner(s,label){
 const {p,yaw}=at(s),g=group();g.position.copy(p);g.rotation.y=yaw
 if(s===0)signals(g)
 const assembled=harbor.gate(g,s===0)
 if(!assembled)for(const side of [-1,1]){box(g,dark,side*9,4,0,.8,8,.85);box(g,gold,side*9,3,0,1,3,1)}
 box(g,orange,0,7.4,0,assembled?21.4:19.7,2.5,.72)
 const c=document.createElement('canvas');c.width=1024;c.height=128
 const ctx=c.getContext('2d');ctx.fillStyle='#12285b';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#ffdc34'
 for(let i=0;i<8;i++)for(let j=0;j<4;j++)if((i+j)%2)ctx.fillRect((i<4?i:i+24)*32,j*32,32,32)
 ctx.fillStyle='white';ctx.textAlign='center';ctx.font='italic 1000 83px Arial';ctx.fillText(label,512,93)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const m=new T.Mesh(new T.PlaneGeometry(19,2.25),new T.MeshBasicMaterial({map}));m.rotation.y=pi;m.position.set(0,7.4,-.38);g.add(m)
 if(frost){const back=m.clone();back.rotation.y=0;back.position.z=.48;g.add(back);box(g,0xeefaff,0,8.76,0,20.4,.32,1.4)}
}
banner(0,'ORANGE WIND');banner(canyon?L:.45*L,canyon?'FINISH':frost?'FROST PINE':'LIGHTHOUSE')
const pads=canyon?[[.062,3],[.233,-3],[.39,3],[.626,-3],[.94,3]]:frost?[[.285,-3],[.406,3],[.576,-3],[.938,-3]]:[[.115,3],[.37,-3],[.63,3],[.92,-3]]
﻿for(const [t,u] of pads){
 const base=t*L
 for(let i=-4;i<4;i++){
  paint(base+i,base+i+1,u-2.68,u+2.68,0x143f69,.04)
  for(const d of [-1,1])paint(base+i,base+i+1,u+d*2.47,u+d*2.63,aqua,.057)
 }
}
// Track challenges count only in completed races. Three stars per course.
const flags=[],targets=[[ -3.6,3.1,-3.2, 3.5,-3,3.1],[3.5,-3.4,3.6,-3.1,3.4,-3.6],[-4.2,1.2,4.2,4,-1.35,-4.3]]
const turns=canyon?window.Canyon45.forks.map(([a,b,d])=>({a,b,d,side:0,paid:false,done:false})):[]
for(const {a,b,d} of turns){
 for(const side of [-1,1]){
  const c=side===d?0x15e3ee:0xffbb19
  for(let j=a-40;j<b;j++){
   for(const x of [2.1,7.5])paint(j,j+1,side*x,side*(x+.27),c,.059)
   if(j<a||j%17>=4)continue
   paint(j,j+1,side*2.4,side*7.4,side===d?0x954329:0xef9846,.045)
  }
  for(let j=a-36;j<a;j+=8)for(const k of [-1,1]){
   const x=side*4.8
   patch([[j,x+2*k,.063],[j+1,x+2*k,.063],[j+2,x,.063],[j+3,x,.063]],c)
  }
 }
}
function branchLimit(q,x,side){
 const margin=min(2.45,window.Canyon45.spread(q)*1.4)
 return margin&&side?side*max(margin,side*x):x
}

const medalKey=canyon?'canyon47.rally':frost?'frost42.flags':'bay42.flight',goals=canyon?[3,5,7]:frost?[6,12,17]:[1,3,5]
let score=0,chain=0,longest=0,ringPending=false,iceVelocity=0,record=0
try{record=clamp(Number(localStorage.getItem(medalKey))||0,0,canyon?8:frost?18:6)}catch{}
const stars=n=>goals.filter(goal=>n>=goal).length
const medal=n=>'★'.repeat(stars(n))+'☆'.repeat(3-stars(n))
const discipline=canyon?'峡谷拉力':frost?'冰面穿旗':'飞跃连招'
function clearChallenge(){score=chain=longest=iceVelocity=0;ringPending=false}
function award(paid=false){
 score++;chain++;longest=max(longest,chain)
 if(canyon){
  if(paid){score++;boost=max(boost,2.25);mix31?.play('nitro');flash('冲过流沙  +2')}
  else{charge=min(1,charge+.5);mix31?.play('ring');flash('补给 +半管　+1')}

 }else if(frost){
  charge=min(1,charge+.12)
  if(chain%3===0){boost=max(boost,1.4);mix31?.play('nitro');flash('三连穿旗　冰川冲刺')}
  else{mix31?.play('ring');flash('穿旗 × '+chain)}
 }else{
  boost=max(boost,1.16+.12*min(3,chain));mix31?.play('nitro');flash('穿环特技 × '+chain)
 }
}
function scoreLine(){
 const n=goals.find(g=>score<g)
 return discipline+' '+score+'　'+medal(score)+(n?'　下一星 '+n:'　满星')
}
function challengeResult(){
 const improved=score>record
 if(improved){record=score;try{localStorage.setItem(medalKey,String(record))}catch{}}
 return discipline+' '+score+'/'+(canyon?8:frost?18:6)+'　'+medal(score)+'　'+(improved?'新纪录':'最佳 '+record)+'　最长连击 '+longest
}
function slalom(q,old){
 for(const gate of flags){
  if(gate.done||old>=gate.q||q<gate.q)continue
  gate.done=true
  if(abs(u-gate.x)<=3.12){gate.g.visible=false;award()}
  else{chain=0;flash('漏旗　下一门重新连击')}
 }
}
function nextGate(q){return flags.find(g=>g.q>q&&g.q-q<60&&!g.done)}
for(const [a,b] of zones){
 for(let j=a;j<b;j++){
  paint(j,j+1,-6.91,6.91,0x559bcb,.043)
  for(const d of [-1,1]){
   paint(j,j+1,6.46*d,6.84*d,j%6<4?0xbafaff:0x318acd,.072)
   if(j%9===0)patch([[j,2*d,.068],[j+.06,2*d,.068],[j+.7,5*d,.068],[j+.81,5*d,.068]],0x95dffc)
  }
 }
 for(const q of [a+22,a+81,b-21]){
  const g=group();g.name='GlacierGate'
  const color=flags.length%2?0xff5069:0x03dcee
  for(const d of [-1,1]){
   tube(g,dark,d*3.18,1.92,0,.115,3.84,.115)
   tube(g,white,d*3.18,2.3,0,.14,1.18,.14)
   box(g,color,d*3.55,3.16,0,.98,1.75,.16)
   box(g,white,d*3.55,3.27,-.096,.76,.23,.045,0,0,d*.42)
   tube(g,color,d*3.18,.37,0,.36,.74,.36)
   const gem=new T.Mesh(new T.OctahedronGeometry(.36),new T.MeshBasicMaterial({color:0xcaffff}));gem.position.set(d*3.18,4.07,0);g.add(gem)
  }
  box(g,color,0,.082,0,6.2,.05,.68)
  for(let j=-2;j<=2;j++)box(g,white,j*1.12,.117,0,.68,.035,.49)
  flags.push({g,q})
 }
}
const details=new T.BufferGeometry()
details.setAttribute('position',new T.Float32BufferAttribute(roadPts,3))
details.setAttribute('color',new T.Float32BufferAttribute(roadColors,3))
details.computeVertexNormals()
const rail=new T.Mesh(details,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.72}))
rail.name='CircuitTrim';scene.add(rail)

function signals(g){
 box(g,dark,0,5.72,0,4.54,.93,.63)
 for(let j=-1;j<=1;j++){
  tube(g,0x355477,j*1.35,5.71,-.36,.396,.25,.396,pi/2)
  const l=tube(g,white,j*1.35,5.71,-.51,.31,.09,.31,pi/2)
  l.material=new T.MeshBasicMaterial({color:0x253448});l.name='StartLight';startLights.push(l)
 }
}
function festival(){
 const vs=[],cs=[]
 function tri(a,b,c,color){
  const tint=new T.Color(color)
  for(const p of [a,b,c]){vs.push(...p.toArray());cs.push(tint.r,tint.g,tint.b)}
 }
 for(const s of [-57,-32,28,58, .45*L-18,.45*L+18]){
  const {p,yaw}=at(s)
  for(const d of [-1,1]){
   const base=at(s,d*10.55).p
   tube(null,0x165376,base.x,base.y+4.93,base.z,.092,10.18,.092)
   ball(null,gold,base.x,base.y+10.05,base.z,.172,.172,.172)
  }
  function cord(u,h=0,w=0){return at(s+w,u,8.68+1.17*(u/10.55)**2+h).p}
  for(let j=0;j<20;j++){
   const u=(j-10)*1.055
   tri(cord(u),cord(u+1.055),cord(u,.055),dark)
   tri(cord(u,.055),cord(u+1.055),cord(u+1.055,.055),dark)
   tri(cord(u+.082),cord(u+.97),cord(u+.615,-.79,.23*sin(j+s)),[orange,white,aqua,gold,0x1754a6][j%5])
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vs,3))
 g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.computeVertexNormals()
 const bunting=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 bunting.name='RaceBunting';scene.add(bunting)
}
if(!canyon)festival()
function padLight(){
 const positions=[],uv=[]
 for(const [t,u] of pads)for(const d of [-1,1])for(let j=-1;j<=1;j++){
  const s=t*L+j*2+.32
  for(const [x,y] of [[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){
   positions.push(...at(s-1.16*x+.67*y,u+d*2.18*x,.091).p.toArray())
   uv.push(x,j+1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,
  uniforms:{pulse:{value:0}},vertexShader:`varying vec2 lane;
  void main(){lane=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float pulse;
  varying vec2 lane;
  void main(){
   float a=pow(.5+.5*cos(pulse*9.-2.094*lane.y-.45*lane.x),3.);
   gl_FragColor=vec4(mix(vec3(.005,.53,.82),vec3(.92,1.,1.),a),1.);
   #include <colorspace_fragment>
  }`}))
 m.name='PadFlow';scene.add(m);return m
}
const movingLight=padLight(),surf=!coast?null:makeSurf()
function updateEvent(t){
 if(surf)surf.material.uniforms.waveTime.value=t
 movingLight.material.uniforms.pulse.value=t
 startLights.forEach((m,i)=>m.material.color.setHex(stage31()===3?0x36ff92:mode==='count'&&count<=3-i%3?(i%3===2?0xffb936:0xff391c):0x334461))
}
// Harbour observation wheel. Rims, supports and cabins use three draws.
function observationWheel(){
 const x=-23,z=-32,y=17,r=14,yaw=.45
 const anchor=group();anchor.position.set(x,y,z);anchor.rotation.y=yaw
 anchor.name='PierWheel'
 const rotor=group(anchor),parts=new T.Object3D(),paint=new T.Color()
 const frame=new T.InstancedMesh(cube,new T.MeshStandardMaterial({roughness:.64}),180)
 const cabins=new T.InstancedMesh(cube,frame.material,16*9)
 frame.count=cabins.count=0;rotor.add(frame);anchor.add(cabins)
 cabins.instanceMatrix.setUsage(T.DynamicDrawUsage)
 frame.name='WheelFrame';cabins.name='WheelCabins'
 const teal=0x007c9c,scarlet=0xff5328,cream=0xfffae5
 function segment(m,c,X,Y,Z,W,H,D,angle=0){
  parts.position.set(X,Y,Z);parts.scale.set(W,H,D);parts.rotation.z=angle
  parts.updateMatrix()
  if(!m.userData.tinted)m.setColorAt(m.count,paint.setHex(c))
  m.setMatrixAt(m.count++,parts.matrix)
 }
 for(let i=0;i<32;i++){
  const a=i*pi/16,b=a+pi/32
  for(const d of [-1,1]){
   segment(frame,i%4<2?scarlet:cream,r*cos(b),r*sin(b),d*1.22,.45,2.81,.37,b)
   if(i%2===0)segment(frame,cream,7*cos(a),7*sin(a),d*1.22,14,.165,.16,a)
  }
  segment(frame,gold,12.48*cos(b),12.48*sin(b),0,.166,2.52,.28,b)
  if(i%2===0)segment(frame,teal,r*cos(a),r*sin(a),0,.38,.38,3.44)
 }
 const platform=(c,X,Y,Z,w,h,d,roll=0)=>box(null,c,x+cos(yaw)*X+sin(yaw)*Z,Y,z-sin(yaw)*X+cos(yaw)*Z,w,h,d,0,yaw,roll)
 platform(0x9e5940,0,-2.5,0,28,3.8,12)
 platform(0xffd693,0,-.44,0,28.5,.43,12.6)
 for(const d of [-1,1]){
  for(const k of [-1,1]){
   platform(teal,k*3.5,8.42,d*2.01,.82,18.96,.8,k*.385)
   platform(cream,k*7,.49,d*2.01,2.3,1.5,2.12)
  }
  for(let j=-6;j<=6;j++)platform(j%2?cream:teal,j*2.2,-1.62,d*6.14,.42,3.4,.44)
  const cap=mesh(null,cyl,scarlet,x+sin(yaw)*d*2.17,y,z+cos(yaw)*d*2.17,2.1,.69,2.1)
  cap.rotation.set(pi/2,yaw,0,'YXZ');cap.updateMatrix()
  ball(null,gold,x+sin(yaw)*d*2.53,y,z+cos(yaw)*d*2.53,1.24,1.24,1.24)
 }
 function turn(t){
  const ang=t*.078
  rotor.rotation.z=ang;cabins.count=0
  for(let i=0;i<16;i++){
   const a=ang+i*pi/8,X=r*cos(a),Y=r*sin(a),c=[gold,scarlet,aqua,0xfd7156][i%4]
   segment(cabins,teal,X,Y-.39,0,.15,.78,.15)
   segment(cabins,c,X,Y-.86,0,2.42,.34,2.09)
   segment(cabins,0x226383,X,Y-1.54,0,1.92,1.03,1.68)
   segment(cabins,c,X,Y-2.26,0,2.14,.74,1.93)
   segment(cabins,cream,X,Y-1.96,0,2.19,.18,1.98)
   for(const d of [-1,1])for(const k of [-1,1])segment(cabins,cream,X+k*.96,Y-1.47,d*.84,.114,1.07,.115)
  }
  cabins.userData.tinted=true
  cabins.instanceMatrix.needsUpdate=true
 }
 turn(0)
 frame.boundingSphere=cabins.boundingSphere=new T.Sphere(V(),18)
 return turn
}
const spinWheel=!coast?()=>{}:observationWheel()
const panes=[]
const updateBay=window.buildBay({frost,panes,headland,island,finishCoast,harbor,T,scene,at,L,box,mesh,tube,low,rnd,white,dark,gold,orange,aqua})

const dressing=coast?null:window.dress49(T,scene,at,L)
const desert=canyon?window.Canyon45.build({dressing,T,scene,at,L,mesh,rnd,prop,surface,finishCoast,turns,harbor}):null
const winter=frost?window.Frost40.build({dressing,T,scene,at,L,mesh,box,tube,low,rnd,prop,surface,finishCoast,group,bridge,iceAt,flags,deck:trackReceivers[0]}):null
dressing?.finish()
finishCoastGuard()
function finishCoastGuard(){
 for(const [geometry,ms] of batches){
  const cells=new Map(),material=new T.MeshStandardMaterial({roughness:.74,vertexColors:!!geometry.attributes.color})
  for(const m of ms){
   const e=m.matrix.elements,k=(geometry.name.startsWith('Kit_')||geometry.name.startsWith('Snow_'))?'all':Math.floor(e[12]/60)+','+Math.floor(e[14]/60)
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(m)
  }
  for(const items of cells.values()){
   const im=new T.InstancedMesh(geometry,material,items.length)
   items.forEach((m,i)=>{im.setMatrixAt(i,m.matrix);im.setColorAt(i,m.material.color)})
   if(geometry.name)im.name=geometry.name;im.computeBoundingSphere()
   scene.add(im)
  }
 }
}

scene.traverse(m=>{
 if(m.isMesh&&m.material.isMeshStandardMaterial){
  m.receiveShadow=true;m.castShadow=!m.material.vertexColors&&m.name!=='LakeGondola'
 }
})
batches.clear()
const kart=group(),body=group(kart),wheels=[],jets=[]
window.mountKart(T,body,wheels)
const leanPilot=window.mountPilot(T,body)
// Shared rig, wheel hubs and original UVs. Keep the existing steering morph.
const roster=['阿栗','泡芙','小霜'],fleet=['橘子汽水号','海豚逐浪号','紫电彗星号']
const profiles=[
 {note:'均衡型',top:41,engine:18,turn:1},
 {note:'灵巧型',top:40.8768,engine:19,turn:1.08},
 {note:'极速型',top:42.5,engine:19.2,turn:.96,bend:4.42}
]
const suitPaint=[0xff7d13,0x08c9be,0x9462ff],accentPaint=[0x068cac,0xffbf19,0xff5cb4]
let pilotId=0,carId=0
const liveries=new Map()
function coat(mat,id){
 const k=mat.uuid+'-'+id
 if(!id)return mat
 if(liveries.has(k))return liveries.get(k)
 const m=mat.clone()
 m.customProgramCacheKey=()=> 'bay28-'+id
 m.onBeforeCompile=shader=>{
  shader.uniforms.coatPrimary={value:new T.Color(suitPaint[id])}
  shader.uniforms.coatAccent={value:new T.Color(accentPaint[id])}
  shader.fragmentShader='uniform vec3 coatPrimary;uniform vec3 coatAccent;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  vec3 sourceRGB=diffuseColor.rgb;
  float hot=smoothstep(.018,.145,sourceRGB.r-max(sourceRGB.g,sourceRGB.b));
  float cold=smoothstep(.01,.12,min(sourceRGB.g,sourceRGB.b)-sourceRGB.r);
  diffuseColor.rgb=mix(sourceRGB,coatPrimary*sourceRGB.r,hot);
  diffuseColor.rgb=mix(diffuseColor.rgb,coatAccent*max(sourceRGB.g,sourceRGB.b)*1.45,cold);`)
 }
 liveries.set(k,m);return m
}
﻿const ali=body.getObjectByName('Ali'),baseChassis=body.getObjectByName('Chassis').children[0]
const costumes=[ali],kits=[null],axles=wheels.map(w=>w.position.clone()),tyreHome=axles.map(p=>p.y)
function imported(id){
 const mesh=window.readPackedMeshes(T,window.hy29[id]).meshes[0]
 delete window.hy29[id]
 mesh.name=id;mesh.receiveShadow=true
 const m=mesh.material
 m.metalness=.25;m.roughness=.93;m.normalScale.setScalar(.65)
 return mesh
}
for(const id of [1,2]){
 const bunny=id===2,driver=imported(bunny?'bunny':'otter'),shell=imported(bunny?'comet':'reef')
 const seat=group(body),pivot=group(seat),kit=group(body)
 costumes.push(seat);kits.push(kit);pivot.add(driver);kit.add(shell)
 shell.scale.setScalar(bunny?4.03:3.8)
 shell.position.set(0,.29,bunny?-.13:-.03)
 const geo=driver.geometry,attr=geo.attributes.position
 // Bend the knees forward under the dash and keep the helmet rigid.
 if(bunny){
  for(let i=0;i<attr.count;i++){
   const y=attr.getY(i),u=T.MathUtils.smoothstep(.31-y,0,.26)
   attr.setZ(i,attr.getZ(i)+.185*u)
   attr.setY(i,y+.155*u)
  }
  geo.computeBoundingSphere()
 }
 const sc=bunny?3.06:2.44
 driver.scale.setScalar(sc);driver.rotation.y=bunny?.33:-.04
 driver.position.set(bunny?-.011:.05,bunny?-1.52:-.97,bunny?.18:.09)
 pivot.position.y=1.64
}
// Work in the driver's pivot space, independent of the three chassis offsets.
const steering=[]
for(const id of [1,2]){
 const pivot=costumes[id].children[0],driver=pivot.children[0],bunny=id===2
 driver.updateMatrix()
 const geo=driver.geometry,a=geo.attributes.position,pt=V(),inv=driver.matrix.clone().invert()
 const face=new Float32Array(a.count*3)
 for(let i=0;i<a.count;i++){
  pt.fromBufferAttribute(a,i).applyMatrix4(driver.matrix)
  if(bunny)pt.toArray(face,i*3)
  const reach=T.MathUtils.smoothstep(pt.z,.08,bunny?.68:.51)*(1-T.MathUtils.smoothstep(pt.y,.085,.29))
  pt.x+=reach*(bunny?.21:.11)
  if(bunny)pt.z-=reach*.105
  pt.applyMatrix4(inv);a.setXYZ(i,pt.x,pt.y,pt.z)
 }
 geo.computeBoundingSphere()
 if(bunny){
  geo.setAttribute('cheek',new T.BufferAttribute(face,3))
  driver.material.customProgramCacheKey=()=> 'frost-cheek31'
  driver.material.onBeforeCompile=sh=>{
   sh.vertexShader='attribute vec3 cheek; varying vec3 facePoint;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfacePoint=cheek;')
   sh.fragmentShader='varying vec3 facePoint;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 offsetEye=facePoint.xy-vec2(-.163,.589);
    float outsideIris=smoothstep(.064,.071,length(offsetEye*vec2(1.,.88)));
    float patchMask=(1.-smoothstep(.95,1.22,length((facePoint.xy-vec2(-.244,.589))/vec2(.036,.061))))*smoothstep(.364,.40,facePoint.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.845,.803,.83),outsideIris*patchMask);
   `)
  }
 }
 const hub=group(pivot);hub.name='SteeringHub'
 hub.position.set(0,bunny?-.187:-.264,bunny?.637:.58)
 hub.rotation.x=bunny?.365:.06
 const rad=bunny?.239:.186
 for(const d of [-1,1])box(hub,0x33354c,d*rad*.48,.019,0,rad*.99,.049,.048,0,0,d*.21)
 box(hub,0x33354c,0,-rad*.49,0,.053,rad,.048)
 tube(hub,0x262337,0,0,0,.092,.117,.092,pi/2)
 tube(hub,bunny?0xbb84ff:0xffb639,0,0,-.067,.069,.023,.069,pi/2)
 tube(hub,0xe3f4ff,0,0,-.082,.036,.008,.036,pi/2)
 const stem=tube(pivot,0x303950,0,hub.position.y-.196,hub.position.z+.191,.058,.60,.058,-.77)
 tube(pivot,0x62697e,0,hub.position.y-.075,hub.position.z+.073,.071,.095,.071,-.77)
 steering.push(stem)
}
// The HY drivers hold their own wheel. Lower the unused rim into the dash.
const dashboards=[baseChassis,kits[1].children[0],kits[2].children[0]].map((mesh,i)=>{
 const full=mesh.geometry,low=full.clone(),a=low.attributes.position
 const scale=mesh.scale.x
 for(let j=0;j<a.count;j++){
  const x=Math.abs(a.getX(j)*scale),y=a.getY(j)*scale+mesh.position.y,z=a.getZ(j)*scale+mesh.position.z
  if(x>.34||z<.025||z>(i?.73:.98)||y<1.12)continue
  const f=(1-T.MathUtils.smoothstep(x,.255,.34))*(1-T.MathUtils.smoothstep(z,i?.56:.80,i?.73:.98))
  a.setY(j,a.getY(j)-f*(y-1.12)*.91/scale)
 }
 return [full,low]
})
for(const kit of kits.slice(1)){
 box(kit,0x213855,0,.555,-2.012,2.01,.14,.425)
 box(kit,0x344b61,0,.57,-1.81,1.35,.22,.42)
}

// One curved subdivision for close inspection. Never overwrite the source GLBs.
// Weld only for neighbourhood calculations. UV/tangent islands keep separate indices.
function garageMesh52(src,scale,tyre){
 const A=src.attributes,P=A.position.array,N=A.normal.array,I=src.index.array
 const count=A.position.count,root=new Uint32Array(count),lookup=new Map()
 const sum=new Float32Array(count*4),limit=(tyre ? .0032 : .005)/scale
 for(let i=0;i<count;i++){
  const j=3*i,key=P[j]+','+P[j+1]+','+P[j+2]
  if(!lookup.has(key))lookup.set(key,i)
  root[i]=lookup.get(key)
 }
 // Project a bilateral Laplacian onto the surface normal. Protect creases and trim.
 function neighbour(a,b){
  const j=a*3,k=b*3,x=P[k]-P[j],y=P[k+1]-P[j+1],z=P[k+2]-P[j+2]
  const len=Math.sqrt(x*x+y*y+z*z)
  if(len<1e-7)return
  const cosine=N[j]*N[k]+N[j+1]*N[k+1]+N[j+2]*N[k+2]
  const w=clamp((cosine-.58)/.39,0,1)/(len+limit)
  const n=root[a]*4
  sum[n]+=w*(N[j]*x+N[j+1]*y+N[j+2]*z)
  sum[n+1]+=w
  sum[n+2]+=1-clamp((cosine-.4)/.45,0,1)
  sum[n+3]++
 }
 for(let i=0;i<I.length;i+=3)for(let k=0;k<3;k++){
  const a=I[i+k],b=I[i+(k+1)%3]
  neighbour(a,b);neighbour(b,a)
 }
 const indices=new Uint32Array(I.length*4),midpoints=new Map()
 const first=[],second=[]
 function split(a,b){
  const l=min(a,b),r=max(a,b),key=l*count+r
  const existing=midpoints.get(key)
  if(existing!==undefined)return existing
  const v=count+first.length
  first.push(l);second.push(r);midpoints.set(key,v)
  return v
 }
 for(let i=0;i<I.length;i+=3){
  const a=I[i],b=I[i+1],c=I[i+2],ab=split(a,b),bc=split(b,c),ca=split(c,a)
  indices.set([a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca],4*i)
 }
 const geo=new T.BufferGeometry(),size=count+first.length
 geo.setIndex(new T.BufferAttribute(indices,1))
 for(const [name,attr] of Object.entries(A)){
  const stride=attr.itemSize,arr=new Float32Array(size*stride)
  arr.set(attr.array)
  for(let i=0;i<first.length;i++){
   const j=(count+i)*stride,l=first[i]*stride,r=second[i]*stride
   for(let k=0;k<stride;k++)arr[j+k]=(arr[l+k]+arr[r+k])*.5
   if(name==='normal'||name==='tangent'){
    const norm=Math.hypot(arr[j],arr[j+1],arr[j+2])
    for(let k=0;k<3;k++)arr[j+k]=norm>1e-6?arr[j+k]/norm:arr[l+k]
    if(name==='tangent')arr[j+3]=arr[l+3]
   }
  }
  geo.setAttribute(name,new T.BufferAttribute(arr,stride))
 }
 const p=geo.attributes.position.array
 for(let i=0;i<count;i++){
  const w=4*root[i],j=3*i,k=3*root[i]
  const offset=clamp(sum[w]/max(1e-8,sum[w+1])*.56,-limit,limit)*max(0,1-3*sum[w+2]/max(1,sum[w+3]))
  for(let d=0;d<3;d++)p[j+d]=P[k+d]+offset*N[k+d]
 }
 // Symmetric cubic Hermite midpoint. The same physical edge gets the same
 // position from either UV chart, including mirrored wheel hubs.
 for(let i=0;i<first.length;i++){
  const a=root[first[i]]*3,b=root[second[i]]*3,k=(count+i)*3
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
  const dot=N[a]*N[b]+N[a+1]*N[b+1]+N[a+2]*N[b+2]
  const t=.125*clamp((dot-.28)/.53,0,1)
  const left=x*N[a]+y*N[a+1]+z*N[a+2],right=x*N[b]+y*N[b+1]+z*N[b+2]
  const bound=min(limit*1.65,.09*Math.sqrt(x*x+y*y+z*z))
  for(let j=0;j<3;j++)p[k+j]=.5*(p[a+j]+p[b+j])+clamp(t*(right*N[b+j]-left*N[a+j]),-bound,bound)
 }
 geo.computeBoundingBox();geo.computeBoundingSphere()
 geo.name='Garage52_'+(tyre?'Tyre':'Chassis')
 return geo
}
const garage52=new WeakMap(),shells52=[baseChassis,kits[1].children[0],kits[2].children[0]]
const roadWheels52=wheels.map(w=>w.children[0].geometry)
// Garage originals stay resident across selections. Only race geometry is drawn outside the menu.
const roadPaint53=shells52.map(s=>s.material),originals54=[]
let ready54=false
async function decode53(bytes,c){
 const raw=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const [n,k]=new Uint32Array(raw,0,2),I=new Uint32Array(raw,8,k),start=8+4*k
 for(let j=1;j<k;j++)I[j]+=I[j-1]
 const P=new Float32Array(raw,start,3*n),geo=new T.BufferGeometry()
 geo.setIndex(new T.BufferAttribute(I,1))
 geo.setAttribute('position',new T.BufferAttribute(P,3))
 geo.setAttribute('uv',new T.BufferAttribute(new Uint16Array(raw,start+12*n,2*n),2,true))
 geo.setAttribute('normal',new T.BufferAttribute(new Int16Array(raw,start+16*n,3*n),3,true))
 geo.computeBoundingSphere()
 const rim=[],scale=shells52[c].scale.x
 for(let j=0;j<P.length;j+=3){
  const x=Math.abs(P[j]*scale),y=P[j+1]*scale+.29,z=P[j+2]*scale+shells52[c].position.z
  if(x>.34||z<.025||z>.73||y<1.12)continue
  const f=(1-T.MathUtils.smoothstep(x,.255,.34))*(1-T.MathUtils.smoothstep(z,.56,.73))
  rim.push(j+1,P[j+1],P[j+1]-f*(y-1.12)*.91/scale)
 }
 const url=URL.createObjectURL(new Blob([new Uint8Array(raw,start+22*n)],{type:'image/jpeg'}))
 let map
 try{map=await new Promise((resolve,reject)=>new T.TextureLoader().load(url,resolve,undefined,reject))}
 finally{URL.revokeObjectURL(url)}
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const paint=new T.MeshStandardMaterial({map,roughness:.62,metalness:.12})
 return {c,geo,paint,rim,low:false}
}
const loading54=[]
async function load53(c){
 const key=c===1?'reef53':'comet53'
 const res=await fetch('assets/models/show-'+key+'.binz',{cache:'default'})
 if(!res.ok)throw Error('缺少 show-'+key+'.binz')
 return await decode53(new Uint8Array(await res.arrayBuffer()),c)
}
async function prepare54(status){
 const stage=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.1,5)
 eye.position.z=2
 const target=new T.WebGLRenderTarget(16,16)
 function warm(geo,paint){
  const mesh=new T.Mesh(geo,paint),old=renderer.getRenderTarget()
  stage.add(mesh)
  try{renderer.setRenderTarget(target);renderer.render(stage,eye)}
  finally{renderer.setRenderTarget(old);stage.remove(mesh)}
 }
 try{
  status(95,'正在预热展示车库…')
  for(const src of dashboards[0]){
   if(!garage52.has(src))garage52.set(src,garageMesh52(src,shells52[0].scale.x,false))
   warm(garage52.get(src),roadPaint53[0])
  }
 }finally{target.dispose()}
 ready54=true
 showDetail52(true)
}
function ensureShow54(c){
 if(c<=0||originals54[c]||loading54[c])return
 loading54[c]=load53(c).then(a=>{
  originals54[c]=a
  if(mode==='menu'&&carId===c)showDetail52(true)
 }).catch(e=>{loading54[c]=null;console.warn('Showroom model',c,e)})
}
function original53(menu){
 const c=carId,a=originals54[c]
 if(menu&&c>0&&!a)ensureShow54(c)
 if(!menu||!a){
  shells52[c].material=roadPaint53[c]
  return false
 }
 const low=!!pilotId
 if(a.low!==low){
  const p=a.geo.attributes.position,r=a.rim
  for(let j=0;j<r.length;j+=3)p.array[r[j]]=r[j+(low?2:1)]
  p.needsUpdate=true;a.low=low
 }
 shells52[c].geometry=a.geo;shells52[c].material=a.paint
 return true
}
function showDetail52(menu){
 function geometry(src,scale,tyre){
  if(!menu)return src
  if(!garage52.has(src))garage52.set(src,garageMesh52(src,scale,tyre))
  return garage52.get(src)
 }
 const shell=shells52[carId]
 if(!original53(menu))shell.geometry=geometry(dashboards[carId][pilotId?1:0],shell.scale.x,false)
 wheels.forEach((w,i)=>w.children[0].geometry=geometry(roadWheels52[i],1,true))
}


function wear(root,p,c){
 const nodes=root.children,ref=o=>nodes[body.children.indexOf(o)]
 ref(baseChassis.parent).visible=c===0
 ref(c?kits[c]:baseChassis.parent).children[0].geometry=dashboards[c][p?1:0]
 for(let j=0;j<3;j++){
  ref(costumes[j]).visible=p===j
  if(j)ref(kits[j]).visible=c===j
 }
 ref(costumes[p]).position.set(0,[0,.12,.08][c]-(p===2?.145:p===1?.045:0),[[0,-.02,-.15],[-.17,-.125,-.235],[-.35,-.31,-.385]][p][c])
 wheels.forEach((w,i)=>{
  const a=axles[i],wheel=ref(w),front=a.z>0
  wheel.position.copy(a);wheel.scale.setScalar(1)
  if(c){
   const k=c===1?(front?.88:1.05):(front?.94:1.10)
   wheel.position.set(Math.sign(a.x)*(c===1?1.09:1.205),a.y*k,c===1?(front?1.10:-1.135):(front?.965:-1.28))
   wheel.scale.setScalar(k)
  }
  if(root===body)tyreHome[i]=wheel.position.y
 })
}
const wheelPaint=wheels.map(w=>w.children[0].material)

function choose(p,c){
 pilotId=p;carId=c;wear(body,p,c)
 if(ready54&&mode==="menu")showDetail52(true)
 wheels.forEach((w,j)=>w.children[0].material=coat(wheelPaint[j],c))
 KartUI.choose(p,c,roster[p],fleet[c]+'　'+profiles[c].note)
}

choose(0,0)
const opponents=[],boxes=[],hoops=[],drops=canyon?[54,192,402,507,639,874,1040,1280,1412,1559,1710,1870,2070,2200]:frost?[55,274,398,523,586,705,939,995]:[55,269,405,548,625,721]
const items=['涡轮','脉冲','蓄能'],paints=[0xff9c12,0x8454ff,0x00c4cc]
let high=false,air=0,vy=0,jumpTime=0,trick=false,bag=-1,rings=0,stunts=0,draft=0,burstTime=0,lower=false,finishRank=0,readyJump=false
const aiColors=[0x11ddcf,0xb881ff,0xff627a]
for(let i=0;i<2;i++){
 const car=group(),clone=body.clone()
 car.name='Rival'+i;car.add(clone)
 wear(clone,(i+1)%3,(i+1)%3)
 const tyres=[]
 clone.traverse(o=>{
  if(o.name.startsWith('Wheel_'))tyres.push(o)
  o.name=''
  if(o.isMesh){
   const original=o.material
   o.material=original.clone();o.material.onBeforeCompile=original.onBeforeCompile;o.material.customProgramCacheKey=original.customProgramCacheKey
   if(o.material.color)o.material.color.lerp(new T.Color(aiColors[i]),i===2?.42:.095)
   if(o.material.emissive)o.material.emissive.setHex(aiColors[i]).multiplyScalar(.055)
  }
 })
 const badge=new T.Mesh(new T.OctahedronGeometry(.33),new T.MeshBasicMaterial({color:aiColors[i]}))
 badge.position.y=4.14;car.add(badge)
 const flames=group(car)
 for(const d of [-1,1]){
  const cone=new T.Mesh(new T.ConeGeometry(.17,1.85,10),new T.MeshBasicMaterial({color:0x6ffcff,transparent:true,opacity:.91}))
  cone.rotation.x=-pi/2;cone.position.set(d*.39,.97,-3.04);flames.add(cone)
 }
 opponents.push({car,tyres,i,flames})
}
const cubeSkin=new T.BoxGeometry(1.36,1.36,1.36)
const edge=new T.EdgesGeometry(cubeSkin)
const ringShape=new T.TorusGeometry(2.46,.145,10,48)
if(coast)for(const j of jumps){
 const g=group();g.name='SkyRing'
 const hoop=new T.Mesh(ringShape,new T.MeshBasicMaterial({color:0xffc123}));g.add(hoop)
 const inner=hoop.clone();inner.scale.setScalar(.92);inner.material=new T.MeshBasicMaterial({color:0xfff8aa});g.add(inner)
 hoops.push({g,j})
}
for(let i=0;i<drops.length;i++)for(const side of [-1,1]){
 const g=group();g.name='Supply'
 const cube=new T.Mesh(cubeSkin,new T.MeshStandardMaterial({roughness:.26}))
 const wire=new T.LineSegments(edge,new T.LineBasicMaterial({color:0xffffff}))
 cube.add(wire);g.add(cube)
 const base=new T.Mesh(new T.TorusGeometry(.92,.052,6,24),new T.MeshBasicMaterial())
 base.rotation.x=pi/2;g.add(base)
 const icon=document.createElement('canvas');icon.width=icon.height=128
 const c=icon.getContext('2d');c.font='bold 100px Arial';c.textAlign='center';c.fillStyle='white';c.fillText('?',64,100)
 const tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(icon),depthWrite:false}))
 tag.scale.set(1.33,1.33,1);g.add(tag)
 boxes.push({g,side,i,q:drops[i],cube,base,tag})
}
const wave=new T.Mesh(new T.RingGeometry(.94,1,64),new T.MeshBasicMaterial({color:0xbd87ff,side:T.DoubleSide,transparent:true,depthWrite:false}))
wave.rotation.x=-pi/2;wave.visible=false;scene.add(wave)
const refills=!coast?[]:[{q:161,x:3.25},{q:205,x:-2.65}]
for(const b of refills){
 const a=at(b.q,b.x,.04),g=group()
 g.name='Refill';b.g=g
 g.position.copy(a.p);g.rotation.set(-Math.asin(a.f.y),a.yaw,0,'YXZ')
 const rim=new T.Mesh(new T.TorusGeometry(2.96,.145,10,36,pi),new T.MeshBasicMaterial({color:0x1ffff6}))
 rim.scale.y=1.43;g.add(rim)
 for(const d of [-1,1]){
  box(g,0x114676,d*2.99,.55,0,.39,1.22,.52)
  box(g,gold,d*2.99,1.12,0,.42,.18,.57)
 }
 const star=new T.Mesh(new T.OctahedronGeometry(.69),new T.MeshBasicMaterial({color:0x7affff}))
 star.position.y=1.45;g.add(star);b.star=star
}
function passRefill(old,q){
 if(!lower)return
 for(const gate of refills)if(old<gate.q&&q>=gate.q&&abs(u-gate.x)<2.55){
  charge=min(1,charge+.5);boost=max(boost,.66);gate.g.visible=false;flash('补给门  +1');mix31?.play('ring');
 }
}
function layoutLap(n){
 for(const t of turns){t.done=false;t.side=0;t.paid=false}
 flags.forEach((gate,i)=>{
  gate.done=false;gate.g.visible=true;gate.x=targets[n][i]
  const a=at(gate.q,gate.x,.025)
  gate.g.position.copy(a.p);gate.g.rotation.set(-Math.asin(a.f.y),a.yaw,0,'YXZ')
 })
 for(const r of refills)r.g.visible=true
 for(const b of boxes){
  b.x=b.side*(b.i===0&&b.side<0?1.92:[2.65,4.9,3.7][(n+b.i+(b.side>0?1:0))%3])
  b.type=(n+b.i+(b.side>0?1:0))%3;b.g.visible=true;b.touch=false;b.shake=-10
  b.g.position.copy(at(b.q,b.x,.18).p)
  b.cube.material.color.setHex(paints[b.type]);b.cube.material.emissive.setHex(paints[b.type]).multiplyScalar(.36)
  b.base.material.color.setHex(paints[b.type])
 }
 hoops.forEach((o,i)=>{
  o.x=[0,-3.45,3.45][(i+n)%3]
  const a=at(o.j+14,o.x,4.63)
  o.g.position.copy(a.p);o.g.rotation.y=a.yaw;o.g.visible=true
 })
}
// Contact and defence share the same fixed physics clock as race progress.
let guard=0,recharge=0,warning=0,challenger=null,nextPulse=6,blocks=0,contacts=0,impact=0
const playerSlot={i:-1}
const field=[playerSlot,...opponents]
const bubble=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 uniforms:{fade:{value:1}},vertexShader:`
 varying float edge;varying float altitude;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  edge=1.-clamp(dot(normalize(normalMatrix*normal),normalize(-p.xyz)),0.,1.);
  altitude=position.y;
  gl_Position=projectionMatrix*p;
 }`,fragmentShader:`
 varying float edge;varying float altitude;uniform float fade;
 void main(){
  float rim=pow(edge,2.3);
  float line=1.-smoothstep(.0,.016,abs(altitude+.36));
  gl_FragColor=vec4(.10,.89,1.,(.028+.91*rim+.52*line)*fade);
  #include <colorspace_fragment>
 }`
}))
bubble.name='SlipShield';bubble.position.y=1.38;bubble.scale.set(2.17,2.04,2.86);bubble.visible=false;kart.add(bubble)
const lockRing=new T.Mesh(new T.TorusGeometry(1.94,.067,8,48),new T.MeshBasicMaterial({color:0xff4261,transparent:true}))
lockRing.name='PulseAlert';lockRing.rotation.x=pi/2;lockRing.visible=false;kart.add(lockRing)
// Game_EFX is attached after the rival meshes are cloned. Share one texture cache.
const pack=window.KART_EFX_PACK
const manager=target=>new window.KartEFX.VFXManager(T,scene,target,pack)
const playerFx=manager(body)
const crews=[playerFx]
for(const r of opponents){
 r.fx=manager(r.car);r.fx.textures=playerFx.textures;crews.push(r.fx)
}
for(const preset of pack.presets)for(const layer of preset.layers)playerFx.textures.get(layer.texture)
const shots=[]
function orb(color,name){
 const root=group();root.visible=false;root.name=name
 const gloss=playerFx.textures.get('bubble_gloss')
 const shell=new T.Mesh(new T.SphereGeometry(.78,20,14),new T.MeshBasicMaterial({color,opacity:.5,transparent:true,depthWrite:false}))
 const sprite=new T.Sprite(new T.SpriteMaterial({map:gloss,color:0xffffff,depthWrite:false,transparent:true}))
 sprite.scale.setScalar(1.94);root.add(shell,sprite)
 const core=new T.Mesh(new T.OctahedronGeometry(.45),new T.MeshBasicMaterial({color}))
 const halo=new T.Mesh(new T.TorusGeometry(.89,.044,6,32),new T.MeshBasicMaterial({color}))
 root.add(core,halo)
 const trail=[]
 for(let i=0;i<5;i++){
  const b=new T.Sprite(new T.SpriteMaterial({map:gloss,color,opacity:.92-i*.14,depthWrite:false}))
  b.scale.setScalar(.96-.13*i);trail.push(b);root.add(b)
 }
 return {root,core,halo,trail}
}
const redBall=orb(0xff4266,'IncomingTide'),blueBall=orb(0x00ebff,'OutgoingTide'),greenBall=orb(0x8cff49,'ReturnedTide')
const beaconRing=new T.Mesh(new T.RingGeometry(1.78,2.04,48),new T.MeshBasicMaterial({color:0xff3569,transparent:true,side:T.DoubleSide,depthWrite:false}))
beaconRing.name='TideLane';beaconRing.visible=false;scene.add(beaconRing)
let tideCooldown=0,tideHits=0,evades=0,returns=0,lockedX=null,castSerial=0
function resetTide(){
 for(const fx of crews)fx.clearAll()
 tideCooldown=tideHits=evades=returns=castSerial=0;lockedX=null
 shots.length=0;beaconRing.visible=redBall.root.visible=blueBall.root.visible=greenBall.root.visible=false
}
function targetTide(){
 let best=null,cost=Infinity
 for(const r of opponents){
  if(r.done||r.high!==high)continue
  const d=r.s-s
  if(abs(d)>68)continue
  const weight=abs(d)+(d<0?69:0)
  if(weight<cost){best=r;cost=weight}
 }
 return best
}
function throwTide(r,reflected=false){
 if(!r||r.done||high!==r.high)return
 const duration=reflected?.46:.44+abs(r.s-s)*.007
 const ball=reflected?greenBall:blueBall
 shots.push({ball,r,reflected,start:s,from:u,time:0,duration,x:r.x,upper:high})
 playerFx.trigger(reflected?'block':'cast',{duration:.18})
 if(reflected)tideCooldown=max(tideCooldown,.85)
 if(!reflected){tideCooldown=4.5;castSerial++;flash(r.s>=s?elementName+'追击':'向后反击')}
}
function castTide(){
 if(mode!=='race')return; if(tideCooldown>0){flash('泡泡冷却 '+tideCooldown.toFixed(1)+' 秒');return}
 const r=targetTide()
 if(!r){flash('附近暂无对手');return}
 mix31?.play("cast");throwTide(r)
}
function incomingTide(){
 if(abs(u-(lockedX??u))>2.12||air>1.92){evades++;mix31?.play('evade',1,clamp((lockedX-u)/6,-1,1));flash('闪避成功');return}
 if(guard>0){
  guarded=.42;blocks++;mix31?.play('reflect');boost=max(boost,.75);flash('护盾反弹！')
  throwTide(challenger,true);return
 }
 playerFx.trigger('pop',{duration:.36})
 v*=.78;boost=0;impact=.31;mix31?.play('hurt');flash('泡泡命中')
}
function advanceTide(dt){
 tideCooldown=max(0,tideCooldown-dt)
 if(touring&&replay<0&&!challenger&&elapsed>1.25&&!tideCooldown&&targetTide())castTide()
 for(let i=shots.length-1;i>=0;i--){
  const p=shots[i],r=p.r
  p.time+=dt
  if(p.duration-p.time>(p.reflected?.075:.23))p.x=r.x
  if(r.done||high!==p.upper||r.high!==p.upper){shots.splice(i,1);continue}
  if(p.time<p.duration)continue
  shots.splice(i,1)
  if(abs(r.x-p.x)>2.15||r.lift>1.92){flash('对手闪开了');continue}
  tideHits++;mix31?.play('hit');if(p.reflected)returns++
  r.slow=max(r.slow,p.reflected?1.7:1.25)
  r.v*=.78;r.nitro=0
  r.fx.trigger('pop',{duration:.42,palette:p.reflected?'emerald_turbo':'cyan_nitro'})
  charge=min(1,charge+.14)
  flash(p.reflected?'反弹命中！':'命中　+ 能量')
 }
}
function traceTide(b,src,dst,x0,x1,t,upper){
 function point(k){
  const q=wrap(src+(dst-src)*k),x=x0+(x1-x0)*k,h=1.26+1.6*sin(pi*k)
  return upper?bridge(q,x-lane,h).p:at(q,x,h+ramp(q)).p
 }
 b.root.visible=true;b.root.position.copy(point(t))
 b.core.rotation.set(3*t,12*t,5*t);b.halo.rotation.set(5*t,9*t,3*t)
 b.trail.forEach((p,i)=>p.position.copy(point(max(0,t-(i+1)*.036))).sub(b.root.position))
}
function tideFrame(dt){
 if(mode==='pause')return
 const running=mode==='race'
 playerFx.setActive('nitro_boost',running&&boost>.38)
 playerFx.setActive('charge',running&&drift>.22)
 playerFx.setActive('drift_lv2_blaze',running&&drift>.54)
 playerFx.setActive('item_shield_aura',running&&guard>0)
 for(const r of opponents)r.fx.setActive('limit',running&&!r.done&&r.slow>0)
 redBall.root.visible=blueBall.root.visible=greenBall.root.visible=beaconRing.visible=false
 if(running){
  for(const p of shots)traceTide(p.ball,p.start,p.r.s,p.from,p.x,p.time/p.duration,p.upper)
  if(challenger&&warning>0&&warning<=.68){
   const t=1-warning/.68
   traceTide(redBall,challenger.s,s,challenger.x,lockedX??u,t,high)
   const loc=high?bridge(wrap(s),lockedX-lane,.16):at(s,lockedX,.16+ramp(wrap(s)))
   beaconRing.visible=true;beaconRing.position.copy(loc.p)
   beaconRing.rotation.set(-pi/2-Math.asin(loc.f.y),loc.yaw,0,'YXZ')
   beaconRing.material.opacity=.55+.35*cos(27*elapsed)
  }
  if(!touring){
   const aim=targetTide()
   $('tide').textContent=tideCooldown>0?'X　'+elementName+' '+tideCooldown.toFixed(1)+' s':!aim?'X　等待目标':'X　'+elementName+'泡泡　'+(aim.s>=s?'前':'后')+Math.round(abs(aim.s-s))+' m'
   $('tide').className=tideCooldown||!aim?'off':''
  }
 }
 cam.updateMatrixWorld()
 for(const fx of crews){
  if(!fx.oneShots.length&&!fx.activeMap.size)continue
  fx.attachTarget.updateWorldMatrix(true,false)
  fx.update(dt,cam)
 }
}
const itemBadge=['»','◎','ϟ'],itemTitle=['涡轮冲刺','干扰脉冲','能量补给']
const itemText=['持续加速 1.65 秒','减速前车，领跑时加速','补充半槽能量并短喷']
const itemTone=['#ffbc3b','#c891ff','#41f8e7']
const pickupAnchor=group(),pickupFX=manager(pickupAnchor)
pickupAnchor.name='SupplyBurst';pickupFX.textures=playerFx.textures;crews.push(pickupFX)
const glint=new T.Sprite(new T.SpriteMaterial({map:playerFx.textures.get('glow_soft_orb'),blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
pickupAnchor.add(glint);glint.visible=false
const dropSpark=new T.SpriteMaterial({map:playerFx.textures.get('spark_star4'),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
for(const b of boxes){
 b.stars=[]
 for(let k=0;k<3;k++){
  const star=new T.Sprite(dropSpark)
  star.scale.setScalar(.37);b.g.add(star);b.stars.push(star)
 }
 b.cube.material.roughness=.19
 b.cube.material.metalness=.14
}
// One shared opening animation. The stationary gift vanishes immediately on contact.
function wrapGift(parent){
 const cap=group(parent),bow=0xffedac
 box(cap,bow,0,.60,0,1.52,.22,1.52)
 box(cap,0xff8032,0,.606,0,1.54,.095,1.54)
 for(const d of [-1,1])mesh(cap,new T.TorusGeometry(.22,.064,6,14),bow,d*.215,.86,0,1.19,.65,1,0,0,d*.46)
 box(parent,bow,0,0,0,.22,1.38,1.39)
 box(parent,bow,0,0,0,1.39,1.38,.22)
 return cap
}
for(const b of boxes){
 wrapGift(b.cube);b.tag.scale.setScalar(.94)
 b.tag.material.depthTest=true;b.tag.renderOrder=2
 b.giftHalo=glint.clone();b.giftHalo.material=glint.material.clone()
 b.giftHalo.material.opacity=.37;b.giftHalo.scale.setScalar(4.7);b.g.add(b.giftHalo)
}
const popGift=group(kart),popBox=new T.Mesh(cubeSkin,new T.MeshStandardMaterial()),popCap=wrapGift(popBox)
popGift.add(popBox);popGift.name='OpenedGift';popGift.visible=false
const popRing=new T.Mesh(new T.RingGeometry(.9,1,44),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
popRing.rotation.x=-pi/2;popGift.add(popRing)
const confetti=Array.from({length:26},(_,i)=>box(popGift,[0xffc323,0xfffeef,0x3affee,0xff6644][i%4],0,0,0,.09,.22,.045))
let openAt=-10,openSide=1
function contactGift(b){
 b.touch=true
 if(bag>=0){b.shake=elapsed;openAt=elapsed;openSide=b.side;popBox.material.color.setHex(0xffb23c);popRing.material.color.setHex(0x27e1ec);playerFx.trigger('cast',{duration:.23,palette:'cyan_nitro'});return}
 openAt=elapsed;openSide=clamp((u-b.x)*.55,-1,1)||b.side
 popBox.material.color.setHex(paints[b.type]);popRing.material.color.setHex(paints[b.type])
 const flying=$('fly')
 flying.textContent=itemBadge[b.type];flying.style.color=itemTone[b.type]
 if(flying.animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&!touring){
  const target=$('stash').getBoundingClientRect()
  const x=target.left+target.width/2-innerWidth/2,y=target.top+target.height/2-innerHeight*.43
  flying.getAnimations().forEach(a=>a.cancel())
  flying.animate([{opacity:0,transform:'scale(.4)'},{offset:.19,opacity:1,transform:'translateY(-24px) scale(1.18)'},{offset:.64,opacity:1,transform:'translate('+x*.38+'px,-50px) scale(.93)'},{opacity:.2,transform:'translate('+x+'px,'+y+'px) scale(.45)'}],{duration:740,easing:'ease-in-out'})
  $('stash').animate([{transform:'scale(1)'},{transform:'scale(1.16)',background:'#117a80'},{transform:'scale(1)'}],{delay:620,duration:320})
 }
}
function showOpen(){
 const t=(elapsed-openAt)/.78
 popGift.visible=t>=0&&t<1&&mode==='race'
 if(!popGift.visible)return
 const k=1-(1-t)**3
 popGift.position.set(openSide*1.88,0,1.75-3.2*k)
 popBox.position.set(0,1.45+2.25*k,0)
 popBox.rotation.set(.18+.45*t,t*3,-.28*k)
 popBox.scale.setScalar(max(.001,1-t*t*1.95))
 popCap.position.set(.75*k,2.24*k,0);popCap.rotation.z=-k*2.6
 popRing.position.y=.23;popRing.scale.setScalar(1+k*3.6);popRing.material.opacity=.93*(1-t)**2
 confetti.forEach((o,i)=>{
  const a=i*2.4,r=k*(1.18+i%6*.44)
  o.position.set(r*cos(a),1.65+(9+i%7)*t-11*t*t,r*sin(a))
  o.rotation.set(a+t*9,i+t*13,a-t*4);o.scale.set(.115*(1-t),.28*(1-t),.062)
 })
}
let conversion31=0,guarded=0,prize=-1,prizeTime=0,fullFor=0,prizeCount=0
function endPickup(){openAt=-10;popGift.visible=false;
 guarded=0;prize=-1;prizeTime=fullFor=prizeCount=0;glint.visible=false;$('reward').hidden=true
}
function take(b){contactGift(b)
 if(bag!==-1){fullFor=1.32;b.g.visible=false;prizeCount++;conversion31=charge>=1?0:Math.min(25,Math.round((1-charge)*100));if(charge>=1)boost=max(boost,.45);else charge=min(1,charge+.25);mix31?.play('convert');return}
 bag=b.type;prize=b.type;prizeCount++;prizeTime=1.85;fullFor=0;b.g.visible=false
 pickupAnchor.position.copy(b.g.position);pickupAnchor.rotation.y=at(b.q).yaw
 const palette=['solar_gold','plasma_violet','cyan_nitro'][prize]
 pickupFX.trigger('block',{duration:.19,palette})
 playerFx.trigger('cast',{duration:.19,palette})
 glint.material.color.setHex(paints[prize])
 $('reward').className=prizeCount%2?'inOne':'inTwo'
 mix31?.play('gift',prize)
}
function displayPickup(){showOpen()
 for(const b of boxes){
  if(!b.g.visible)continue
  const near=b.g.position.distanceToSquared(kart.position)<58*58
  const wobble=clamp(1-(elapsed-b.shake)*2.8,0,1)
  b.cube.rotation.z+=wobble*.45*sin(48*elapsed)
  b.giftHalo.visible=near;b.giftHalo.position.y=b.cube.position.y
  b.giftHalo.material.color.setHex(paints[b.type])
  b.base.scale.setScalar(1+.11*sin(5*elapsed+b.i))
  b.cube.material.emissiveIntensity=1.25+.45*sin(5*elapsed+b.i)
  for(let i=0;i<3;i++){
   const a=elapsed*2.81+i*2*pi/3+b.i,star=b.stars[i]
   star.visible=near
   if(near){star.position.set(1.15*cos(a),1.31+.66*sin(1.7*a),1.15*sin(a));star.scale.setScalar(.29+.18*sin(3*a))}
  }
 }
 const f=clamp((1.85-prizeTime)/.36,0,1)
 glint.visible=f<1&&mode==='race'
 glint.position.y=1.1+f;glint.scale.setScalar(3+3*f);glint.material.opacity=.94*(1-f)
 const card=$('reward')
 card.hidden=mode!=='race'||prizeTime<=0&&fullFor<=0
 if(!card.hidden){
  const full=fullFor>0,id=full?bag:prize
  if(id<0){card.hidden=true;return}
  card.style.borderColor=itemTone[id]
  $('rewardIcon').textContent=itemBadge[id];$('rewardIcon').style.color=itemTone[id]
  $('rewardTitle').textContent=full?'道具栏已满 · '+(conversion31?'蓄能 +'+conversion31+'%':'短喷！'):'获得 '+itemTitle[id]
  $('rewardDesc').textContent=full?'保留'+itemTitle[bag]+'　·　E 使用':itemText[id]+'　·　E 使用'
 }
}
function resetDuel(){resetTide();endPickup();
 guard=recharge=warning=blocks=contacts=impact=0;nextPulse=6;challenger=null
 for(const r of opponents){r.cool=0;r.dodge=0;r.lift=0;r.liftSpeed=0;r.nitro=0;r.turboAt=3+r.i*.65}
}
function protect(){
 if(mode!=='race')return; if(recharge>0||guard>0){flash('护盾冷却 '+recharge.toFixed(1)+' 秒');return}
 guard=2;recharge=8;mix31?.play('shield');flash('护盾开启')
}
function duelClock(dt){
 guard=max(0,guard-dt);recharge=max(0,recharge-dt);impact=max(0,impact-dt)
 for(const r of opponents){r.cool=max(0,r.cool-dt);r.dodge=max(0,r.dodge-dt)}
 if(challenger){
  if(challenger.done||challenger.high!==high||abs(s-challenger.s)>62||challenger.slow>0){
   warning=0;challenger=null;lockedX=null;nextPulse=elapsed+3;return
  }
  warning=max(0,warning-dt);if(warning<=.68&&lockedX===null){lockedX=u;mix31?.play('lock')}
  if(touring&&warning<.45)protect()
  if(!warning){
   incomingTide();lockedX=null
   
   challenger=null;nextPulse=elapsed+9
  }
 }else if(elapsed>=nextPulse&&v>17){
  challenger=opponents.filter(r=>!r.done&&!r.slow&&r.high===high&&s-r.s>4.6&&s-r.s<47).sort((a,b)=>b.s-a.s)[0]||null
  if(!challenger)challenger=opponents.filter(r=>!r.done&&!r.slow&&r.high===high&&r.s-s>6&&r.s-s<44).sort((a,b)=>a.s-b.s)[0]||null
  if(challenger){warning=1.55;mix31?.play('alert');lockedX=null}
 }
}
function heightOf(r){
 return max(r.i<0?air:r.lift,ramp(wrap(r.s)))
}
function roadClamp(r,x){
 const q=wrap(r.s)
 if(canyon)x=branchLimit(q,x,r.side)
 if(r.high)return clamp(x,lane-1.95,lane+1.95)
 let left=-7.6
 if(coast&&q>=fork&&q<merge){
  if(q<147||q>217)left=.58
  else if(q>191)left=-7.6+8.18*(q-191)/26
 }
 return clamp(x,left,7.6)
}
function separate(a,b){
 if(canyon&&window.Canyon45.spread(a.s)>1&&a.x*b.x<0)return
 if(a.done||b.done||a.high!==b.high)return
 const gap=wrap(b.s-a.s+L*.5)-L*.5
 if(abs(gap)>=4.48||abs(b.x-a.x)>=2.91||abs(heightOf(a)-heightOf(b))>1.85)return
 const dx=b.x-a.x,dir=dx<0?-1:1,depth=4.48-abs(gap),side=2.91-abs(dx)
 const player=a.i<0
 const defended=player&&guard>0
 const sideHit=side<depth||abs(gap)<2.25
 if(sideHit){
  const before=a.x
  a.x=roadClamp(a,a.x-dir*side*(defended?0:.5))
  b.x=roadClamp(b,b.x+dir*side-(before-a.x))
  if(abs(b.x-a.x)<2.9)a.x=roadClamp(a,b.x-dir*2.91)
  if(!b.cool&&!a.cool){
   if(player&&!defended)angle=clamp(angle-dir*.058,-.85,.85)
   b.v*=defended?.89:.985
  }
 }else{
  const front=gap>=0?b:a,back=gap>=0?a:b
  // Limit only this step's forward movement. Never undo a checkpoint.
  back.s=max(back.prev,back.s-depth)
  const closing=max(0,back.v-front.v)
  if(!b.cool&&!a.cool&&closing>1){
   const impulse=min(12,closing*.57)
   if(!(back===a&&defended))back.v=max(0,back.v-impulse)
   front.v=min(54,front.v+impulse*.62)
  }
  if(back.i>=0)back.dodge=.62
 }
 if(player&&!b.cool){
  mix31?.play(defended?'reflect':'bump',clamp(.36+abs(a.v-b.v)/18,.38,1.2),dir*.67);contacts++;contact=-dir;impact=defended?0:.18
  if(defended)flash('护盾格挡')
  else if(!sideHit&&gap>0&&v>10)flash('跟车过近')
 }
 b.cool=.34
 if(!player)a.cool=.34
}
function resolveField(prev){
 Object.assign(playerSlot,{s,x:u,high,v,prev,cool:0})
 for(let i=0;i<field.length;i++)for(let j=i+1;j<field.length;j++)separate(field[i],field[j])
 s=playerSlot.s;u=playerSlot.x;v=playerSlot.v
}
function duelView(){
 bubble.visible=guard>0&&mode!=='menu'
 bubble.material.uniforms.fade.value=min(1,guard*3)
 lockRing.visible=warning>0&&mode!=='menu'
 lockRing.position.y=.35+.3*sin(elapsed*15)
 lockRing.material.opacity=.64+.3*sin(elapsed*17)
 if(touring&&replay<0){
  $('shot').hidden=false
  $('shot').textContent=warning>0?'Q　护盾反弹':shots.length?(shots[0].reflected?'反弹追击':'X　'+elementName+'泡泡'):ttl>0?msg:elementName+'对决　 /　 自动试跑'
 }
 if(touring||mode==='menu')return

 $('alert').textContent=warning>0?(challenger.s>s?'前方　':'后方　')+(guard>=warning?'护盾反弹':lockedX!==null&&abs(u-lockedX)>2.12?'已离开落点':recharge>0?'变道避开红圈':'泡泡接近　Q 反弹')+' '+warning.toFixed(1)+' s':''
 $('alert').style.background=guard>=warning?'#006679ed':'#ba2048ed'
}
// World-space ballistic motion. Only the clearance calculation samples the road.
const gravity=28
let worldY=0,airPitch=0,spring=0,springV=0,heave=0,heaveV=0,landAge=1,landForce=0,landPending=false,spinDuration=0,landWasTrick=false

function resetFlight(){
 worldY=airPitch=spring=springV=heave=heaveV=landForce=spinDuration=0
 landAge=1;landPending=landWasTrick=false
}
function elevation(q){return curve.getPointAt(clamp(wrap(q)/L,0,1)).y+hill(wrap(q))}
function slopeAt(q){return (elevation(q+.18)-elevation(q-.18))/.36}
function launchSpeed(j,speed){
 return slopeAt(j)*speed+clamp(4.3+speed*.11,4.3,9.3)
}
function flightStep(old,q,dt){
 landAge+=dt
 const ds=wrap(q-old),speed=ds/dt
 let t=dt
 for(const j of jumps)if(old<j&&q>=j){
  t=dt*(q-j)/max(.00001,ds)
  ringPending=false;worldY=elevation(j)+2.05
  vy=launchSpeed(j,speed);jumpTime=.00001;mix31?.play('jump');trick=false;drift=0;airPitch=Math.atan(slopeAt(j)+.24)
 }
 if(jumpTime){
  jumpTime+=t
  worldY+=vy*t-.5*gravity*t*t;vy-=gravity*t
  air=worldY-elevation(q)
  const roadSlope=slopeAt(q)
  const nose=clamp(Math.atan2(vy,max(speed,21)),-.53,.34)
  const settle=clamp(1-air/1.35,0,1)
  airPitch=damp(airPitch,nose*(1-settle)+Math.atan(roadSlope)*settle,13,t)
  if((touring||readyJump)&&jumpTime>.16)doTrick()
  if(air<=0){
   landForce=clamp((speed*roadSlope-vy)/16,.32,1.23)
   landAge=0;landWasTrick=!!trick;landPending=true
   springV=-4.5*landForce;heaveV=-2.9*landForce
   air=jumpTime=vy=0
   if(trick){boost=max(boost,.89);charge=min(1,charge+.25);flash('落地喷射')}
   if(coast){if(trick&&ringPending)award();else chain=0;ringPending=false}
   readyJump=trick=false
  }
 }
 // Independent underdamped springs for suspension and camera.
 springV+=(-390*spring-18*springV)*dt;spring+=springV*dt
 heaveV+=(-162*heave-14*heaveV)*dt;heave+=heaveV*dt
}
function landingSound(){mix31?.play('land',landForce)}
function landBurst(){
 landPending=false;landingSound()
 for(const d of [-1,1])for(const axle of [-1,1]){
  for(let i=0;i<6;i++){
   const p=poolData[96+(mi++%40)]
   p.age=0;p.life=.22+randFx()*.2
   p.pos.set(d*1.22,.13,axle*1.16).applyMatrix4(kart.matrixWorld)
   p.vel.set(d*(2.5+randFx()*4)*landForce,.5+randFx(),axle*randFx()*2-1).applyQuaternion(kart.quaternion)
  }
  if(landWasTrick&&axle<0)for(let i=0;i<10;i++){
   burst(d,false,false);poolData[(si+95)%96].color=i%3?0x54f7ff:0xffffcb
  }
 }
}
function drivePose(a,height){
 const tilt=jumpTime?airPitch:Math.asin(a.f.y)+(height>0?.226*Math.sqrt(height/2.05):0)
 kart.rotation.x=-tilt
 body.position.y=spring
 body.rotation.x=-spring*.39
 const phase=trick?T.MathUtils.smoothstep(jumpTime,trick,trick+spinDuration):0
 body.rotation.y=-slip+(spinDuration>=.31?2*pi*phase:0)
 body.rotation.z=-steer*v*.0028+sin(pi*phase)*(spinDuration<.31?.45:.16)
 wheels.forEach((w,i)=>{
  w.position.y=tyreHome[i]-spring+body.rotation.x*w.position.z-.074*clamp(air,0,1)
  w.rotation.order='YXZ';w.rotation.y=w.position.z>0?-steer*.42:0;w.rotation.x=s/tyreHome[i]
 })
 const ground=jumpTime?at(s,u,.094):a
 shadow.position.copy(ground.p);if(!jumpTime)shadow.position.y+=.048
 shadow.rotation.set(-pi/2-(jumpTime?Math.asin(ground.f.y):tilt),ground.yaw,0,'YXZ')
 shadow.scale.setScalar(1+.083*air)
 shadow.material.opacity=1/(1+.39*air)
}
const podiumTags=[0,1,2].map(i=>$('badge'+i)),rankPoint=V()

let phase31=-1,finishCounter=0
function stage31(){
 return mode==='count'?(count>2?0:count>1?1:2):mode==='race'&&elapsed<.77&&!touring?3:-1
}
function chirp(n){mix31?.play('lamp',n)}
function signal31(){
 const n=stage31(),rack=$('lights')
 rack.hidden=n<0
 if(n!==phase31){
  if(n>=0&&phase31!==-2)chirp(n)
  phase31=n
  KartUI.signal(n)
 }
 if(n>=0)$('signalText').textContent=n===3?(launch&&boost?'完美起步':'出发！'):count<=.42?'现在按油门！':(3-n)+'　准备'
}
function label31(){
 signal31()
 const racers=[{i:-1,s,target:kart},...opponents].sort((a,b)=>((a.place31||4)-(b.place31||4))||b.s-a.s||a.i-b.i)
 const used=[]
 for(const [j,r] of racers.entries()){
  const own=r.i===-1,node=podiumTags[r.i+1],obj=own?kart:r.car
  node.hidden=true
  if(touring||!['race','count'].includes(mode)||r.done||!own&&(!obj.visible||r.ghost))continue
  rankPoint.copy(obj.position);rankPoint.y+=(own?3.64:3.98)
  if(cam.position.distanceToSquared(rankPoint)>95*95)continue
  rankPoint.project(cam)
  if(rankPoint.z>=1||rankPoint.z<0||abs(rankPoint.x)>.97||abs(rankPoint.y)>.98)continue
  const x=(rankPoint.x+1)*innerWidth*.5
  let y=(1-rankPoint.y)*innerHeight*.5
  for(let k=0;k<3;k++)if(used.some(p=>abs(p.x-x)<52&&abs(p.y-y)<43))y-=45
  if(y<40)continue
  used.push({x,y});node.hidden=false
  node.style.left=Math.round(x)+'px';node.style.top=Math.round(y)+'px'
  const pos=j+1
  if(node.textContent!==String(pos)){
   node.textContent=String(pos);node.className='rankBadge p'+pos+(own?' mine':'')
   node.animate?.([{scale:'1'},{scale:'1.25'},{scale:'1'}],{duration:290})
  }
 }
}
let chase31=false
function resetCup(){winter?.ruts.clear();clearChallenge();phase31=-1;finishCounter=0;chase31=false;resetFlight();
 resetDuel()
 high=lower=trick=readyJump=false;air=vy=jumpTime=rings=stunts=draft=burstTime=finishRank=0;bag=-1
 for(const r of opponents)Object.assign(r,{gateRun:0,place31:0,s:0,x:[-4.7,4.7][r.i],v:0,slow:0,high:false,done:false})
 for(const r of opponents){
  const p=(pilotId+r.i+1)%3,c=(carId+r.i+1)%3
  wear(r.car.children[0],p,c);r.pilot=p;r.kartId=c
 }
 layoutLap(0)
}
resetCup()
function rank(){return finishRank||1+opponents.filter(r=>r.done||r.s>s).length}
function activate(){
 if(bag<0){flash('暂无道具');return}
 if(bag===0){mix31?.play('nitro');boost=max(boost,1.65);flash('涡轮冲刺')}
 if(bag===1){
  const ahead=opponents.filter(r=>!r.done&&r.s>s).sort((a,b)=>a.s-b.s)[0]
  if(ahead){mix31?.play('pulse');ahead.fx.trigger('pop',{duration:.36});ahead.slow=2.15;flash('脉冲减速前车')}
  else{boost=max(boost,1.1);flash('领跑加速')}
  wave.position.copy(kart.position);wave.position.y+=.28;burstTime=.58
 }
 if(bag===2){mix31?.play("energy");const full=charge>=1;charge=min(1,charge+.5);boost=max(boost,full?.78:.52);flash(full?'能量已满　转为短喷':'蓄能 +1')}
 bag=-1
}
function doTrick(){
 if(jumpTime>.03&&jumpTime<.52&&air>1.1&&!trick){trick=jumpTime
 const down=vy-v*slopeAt(s)
 spinDuration=clamp((down+Math.sqrt(down*down+2*gravity*air))/gravity-.08,.12,.5)
 if(wrap(s)<400&&v>35)spinDuration=min(spinDuration,.32)
 stunts++;mix31?.play('trick');flash('空中特技！')}
}
function driveRivals(dt){
 let drafting=false
 for(const r of opponents){
  if(r.done)continue
  const q=wrap(r.s),i=r.i
  r.slow=max(0,r.slow-dt)
  const turn=at(q+17).f.dot(at(q).r)
  r.nitro=max(0,r.nitro-dt)
  if(expert&&elapsed>=r.turboAt&&abs(turn)<.39&&!r.slow&&r.lift===0){
   r.nitro=1.65;r.turboAt=elapsed+5.2+i*.36
  }
  if(r.slow)r.nitro=0
  const target=((expert?3.65:0)+(r.nitro?9:0)+[42.1,39.9,37.6][i]+2.2*sin(q*.027+i*2)-abs(turn)*6+(r.high?4:0))*(r.slow?.49:1)
  r.v+=clamp(target-r.v,-27*dt,(r.nitro?28:16.2-i*.65)*dt)
  r.prev=r.s;const prevQ=q
  r.s+=r.v*dt
  if(coast&&prevQ<fork&&wrap(r.s)>=fork)r.high=(i+Math.floor(r.s/L))%2===0
  if(wrap(r.s)>=merge&&q<merge+5)r.high=false
  for(const j of jumps)if(q<j&&wrap(r.s)>=j){r.lift=2.05;r.worldY=elevation(j)+2.05;r.liftSpeed=launchSpeed(j,r.v)}
  if(r.lift>0){r.worldY+=r.liftSpeed*dt-gravity*dt*dt*.5;r.liftSpeed-=gravity*dt;r.lift=max(0,r.worldY-elevation(r.s))}
  let goal=3.85*sin(q*.034+i*2.094)+turn*2
  if(canyon){
   const arc=turns.find(t=>q>=t.a-65&&q<t.b)
   if(arc){
    const risk=(turns.indexOf(arc)+i)%2===0
    goal=arc.d*(risk?4.6:-4.6)
    if(q<arc.a&&r.s>=arc.a)r.side=Math.sign(r.x)||1
    if(q<arc.a+18&&r.s>=arc.a+18&&r.side===arc.d&&!r.slow)r.nitro=max(r.nitro,2.25)
   }

  }
  if(frost&&r.s<3*L){
   const line=targets[Math.floor(r.s/L)]
   const k=flags.findIndex(g=>g.q>q&&g.q-q<(expert?48:39))
   if(k>=0){
    goal=line[k]+(i===0?-1.12:1.12)
    if(wrap(r.s)>=flags[k].q){
     r.gateRun=abs(r.x-line[k])<=3.12?r.gateRun+1:0
     if(r.gateRun&&r.gateRun%3===0&&!r.slow)r.nitro=max(r.nitro,1.4)
    }
   }
  }
  if(coast&&q>80&&q<merge+3)goal=(i+Math.floor(r.s/L))%2===0?lane:3.85
  if(r.s<18)goal=[-4.7,4.7][i]
  const gap=wrap(r.s-s+L*.5)-L*.5
  if(gap<0&&gap>-15&&abs(r.x-u)<3.35&&r.high===high)r.dodge=.5
  if(r.dodge&&(!coast||!(q>89&&q<fork)))goal=r.high?(u>lane?lane-1.85:lane+1.85):u>0?-4.6:4.6
  for(const other of opponents)if(other!==r&&!other.done&&other.high===r.high){
   const sep=other.s-r.s
   if(sep>0&&sep<11&&abs(r.x-other.x)<3.15&&(!coast||!(q>89&&q<fork)))
    goal=r.high?(other.x>lane?lane-1.85:lane+1.85):other.x>0?-4.8:4.8
  }
  r.x=roadClamp(r,damp(r.x,goal,4,dt))
  if(gap>4.5&&gap<18&&abs(r.x-u)<2.2&&high===r.high&&v>17)drafting=true
  
 }
 draft=drafting?draft+dt:max(0,draft-dt*1.5)
 if(draft>.7){boost=max(boost,.76);draft=0;flash('尾流超车');mix31?.play('draft');}
}
function afterMove(old,dt){
 const q=wrap(s)
 passRefill(old,q)
 if(frost)slalom(q,old)
 for(const t of turns){
  if(old<t.a&&q>=t.a){
   t.side=playerSlot.side=u<0?-1:1
   t.paid=t.side===t.d&&charge>=.5
   if(t.paid)charge-=.5
  }
  if(q<t.a||q>=t.b)continue
  const x=branchLimit(q,u,t.side)
  if(x!==u){angle=t.side*.06;iceVelocity=0;u=x}
  if(!t.done&&q>=t.a+18){
   t.done=true
   if(t.side!==t.d||t.paid)award(t.paid)
   else{chain=0;boost=0;v*=.52;flash('陷入流沙　下次预留半管氮气')}
  }
 }


 if(coast&&old<fork&&q>=fork){
  high=u< -1.25;lower=!high
  if(high){u=clamp(u,-6.55,-2.75);boost=max(boost,.77);flash('灯塔高架')}
  else{u=max(u,.58);flash(frost?'冰湖补给线':'海岸内湾')}
 }
 if(high){
  u=clamp(u,lane-1.95,lane+1.95)
  if(old<182&&q>=182){boost=max(boost,.93);charge=min(1,charge+.25);flash('高架冲刺')}
 }
 if(lower&&(q<147||q>217))u=max(.58,u)
 if(q>=merge&&(high||lower)){high=lower=false;angle*=.45}
 flightStep(old,q,dt)
 for(const o of hoops)if(o.g.visible&&old<o.j+14&&q>=o.j+14&&air>1&&Math.hypot(u-o.x,air+1.16-4.63)<2.34){
  o.g.visible=false;ringPending=true;charge=min(1,charge+.5);rings++;mix31?.play('ring');flash('穿环 +1')
 }
 for(const b of boxes)if(b.g.visible&&!b.touch&&old<b.q+1.2&&q>=b.q-2.65&&q>=old&&abs(u-b.x)<2.34&&air<1.88){
  take(b)
 }
 if(touring&&bag>=0)activate()
 burstTime=max(0,burstTime-dt)
}
function viewCup(){
 for(const r of refills)r.star.rotation.y=elapsed*3
 for(const r of opponents){
  const q=wrap(r.s),a=r.high?bridge(q,r.x-lane):at(q,r.x)
  const h=heightOf(r)
  r.car.position.copy(a.p);r.car.position.y+=.05+h
  r.car.rotation.set(-Math.asin(a.f.y),a.yaw,0,'YXZ')
  if(r.done)r.car.position.copy(at((canyon?L:0)+18+r.i*6,r.i%2?-5:5,.05).p)
  r.car.visible=mode!=='menu'&&(!r.done||s>(canyon?L:3*L)-50)
  r.pad.visible=r.car.visible;r.pad.position.copy(r.car.position)
  r.pad.position.y+=.06-r.lift
  r.pad.rotation.set(-pi/2-Math.asin(a.f.y),a.yaw,0,'YXZ')
  r.pad.material.opacity=.72/(1+.39*r.lift)
  if(r.lift>0)r.car.rotation.x=-clamp(Math.atan2(r.liftSpeed,max(r.v,21)),-.52,.27)
  const behind=wrap(r.s-s+L*.5)-L*.5
  const ghost=behind<0&&behind>-11&&abs(r.x-u)<2.92&&high===r.high
  if(ghost!==r.ghost){
   r.ghost=ghost
   r.car.children[0].traverse(m=>{
    if(m.isMesh){m.material.transparent=ghost;m.material.opacity=ghost?.19:1;m.material.depthWrite=!ghost;m.material.needsUpdate=true}
   })
  }
  r.tyres.forEach(w=>w.rotation.x=r.s/.44)
  r.car.children[1].material.color.setHex(r===challenger?0xff134c:r.slow?0xffffff:aiColors[r.i])
  r.car.children[1].visible=false;r.flames.visible=!!r.nitro&&!ghost&&!r.done;r.flames.scale.z=1+.045*sin(elapsed*41)
 }
 wave.visible=burstTime>0
 if(wave.visible){wave.scale.setScalar(1+(.58-burstTime)*32);wave.material.opacity=burstTime*1.52}
 for(const b of boxes){
  if(!coast&&mode==='menu')b.g.visible=false
  const y=1.24+.16*sin(elapsed*3+b.i)
  b.cube.position.y=y;b.cube.rotation.set(.24,elapsed*1.55+b.i,.19)
  b.tag.position.copy(cam.position).sub(b.g.position).normalize().multiplyScalar(1.13);b.tag.position.y+=y-.2
 }
}

body.traverse(m=>{if(m.isMesh)m.receiveShadow=true})
for(const d of [-1,1]){
 tube(body,0x243243,d*.39,.975,-2.085,.214,.31,.214,pi/2)
 tube(body,0xc1d9eb,d*.39,.975,-2.235,.191,.075,.191,pi/2)
 tube(body,0x071128,d*.39,.975,-2.277,.148,.022,.148,pi/2)
 const rim=new T.Mesh(new T.TorusGeometry(.119,.019,6,20),new T.MeshBasicMaterial({color:0x36dfff}))
 rim.position.set(d*.39,.975,-2.293);body.add(rim)
 box(body,0x213855,d*.81,.55,-2.225,.425,.136,.082)
 const lamp=box(body,0xff3224,d*.81,.55,-2.272,.338,.073,.023)
 lamp.material=new T.MeshBasicMaterial({color:0xff4028})
}
// One mesh per exhaust, with a hot inner plume and translucent sheath.
function makePlume(d){
 const pos=[],rgb=[],idx=[]
 for(const [z,r,c] of [[0,.136,0xffffff],[.14,.198,0xbaffff],[.38,.155,0x26ebff],[.74,.084,0x167aff],[1,.002,0x041549]]){
  const color=new T.Color(c)
  for(let i=0;i<12;i++){
   const a=i*pi/6,k=pos.length/3,j=i===11?k-11:k+1
   pos.push(cos(a)*r,sin(a)*r,-z);rgb.push(color.r,color.g,color.b)
   if(k>=12)idx.push(k-12,k,j,j,j-12,k-12)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(idx)
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 const jet=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide}))
 jet.name='BoostPlume';jet.position.set(d*.39,.975,-2.27)
 body.add(jet);jets.push(jet)
 const core=new T.Mesh(new T.ConeGeometry(.111,.64,12),new T.MeshBasicMaterial({color:0xeaffff}))
 core.rotation.x=-pi/2;core.position.z=-.32;jet.add(core)
}
for(const side of [-1,1])makePlume(side)
function softMap(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96
 const g=canvas.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48)
 r.addColorStop(0,'white');r.addColorStop(.4,'rgba(255,255,255,.58)');r.addColorStop(1,'rgba(255,255,255,0)')
 g.fillStyle=r;g.fillRect(0,0,96,96)
 return new T.CanvasTexture(canvas)
}
const bloom=softMap()
function pool(name,n,geo,params,parent=scene){
 const m=new T.InstancedMesh(geo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,...params}),n)
 m.name=name;m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
 parent.add(m);return m
}
const motes=pool('DriftSparks',96,cube,{blending:T.AdditiveBlending})
const smoke=pool('TyreMist',40,new T.PlaneGeometry(),{map:bloom,opacity:frost?.56:.33,color:canyon?0xffbf79:frost?0xf6fcff:0xe6f6ff})
scene.add(cam)
// A feathered tip and a wide, faint wake on a single instanced quad.
function rushTexture(){
 const w=128,h=32,rgba=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i/(w-1),y=abs(2*j/(h-1)-1),k=4*(i+j*w)
  const core=Math.exp(-Math.pow(y/(.058+.21*x),2))
  const glow=Math.exp(-y*y*4.6)
  const taper=Math.pow(x,.86)*T.MathUtils.smoothstep(1-x,0,.12)
  rgba[k]=132+123*core;rgba[k+1]=220+35*core;rgba[k+2]=255
  rgba[k+3]=Math.round(255*taper*(.82*core+.18*glow))
 }
 const map=new T.DataTexture(rgba,w,h)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
const lines=pool('Slipstream',32,new T.PlaneGeometry(),{depthTest:false,blending:T.AdditiveBlending,map:rushTexture(),fog:false},cam)
const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
const rush={age:0,punch:0,level:0,kick:0,strength:0,remaining:0,clock:0,offset:0}
function resetRush(){
 rush.punch=rush.age=rush.level=rush.kick=rush.strength=rush.remaining=rush.clock=rush.offset=0
 lines.count=0
}
function updateRush(dt){
 if(mode!=='race'||replay>=0){resetRush();return}
 const active=boost>0
 if(active&&boost>rush.remaining+.04){
  rush.age=0
  rush.strength=boost>1?1:boost>.65?.72:.46
  rush.kick=rush.strength
 }
 rush.remaining=boost
 rush.age+=dt
 // A single spring-like impulse peaks at 74 ms and settles into the sustained boost.
 const phase=rush.age/.074
 rush.punch=active?phase*Math.exp(1-phase)*rush.strength**2:0
 const target=active?rush.strength*(.46+.54*clamp(v/42,0,1)):0
 rush.level=damp(rush.level,target,active?22:10,dt)
 rush.kick*=Math.exp(-dt*8.6)
 rush.offset=damp(rush.offset,clamp(steer*.07+slip*.045,-.09,.09),7,dt)
 rush.clock+=dt*(.76+clamp(v/52,0,1)*.48)
 if(!active&&rush.level<.006)rush.level=rush.kick=0
}
function rushCamera(){
 if(reduceMotion?.matches||mode!=='race')return
 // Quasi-periodic vibration in camera space. No random jumps or accumulated roll.
 const t=rush.clock,amp=(.00178*rush.level+.0082*rush.punch**2)*(jumpTime?.38:1)
 cam.rotateX(amp*(sin(72*t)+.38*sin(107*t))-.005*rush.punch**2)
 cam.rotateY(.61*amp*(sin(57*t)+.36*sin(94*t)))
}
function rushLines(){
 lines.count=0
 if(rush.level<.012||reduceMotion?.matches)return
 const h=.3*Math.tan(cam.fov*pi/360),w=h*cam.aspect
 lines.material.opacity=min(1,.92*rush.level+.62*rush.punch)
 for(let i=0;i<32;i++){
  const a=i*2.399963,dx=cos(a),dy=sin(a),long=i%3===0
  const t=(rush.clock*(1.94+i%5*.21)+i*.618034)%1
  const size=long?1:.54+.09*(i%4)
  const reach=max(abs(dx),abs(dy)),x=w*(dx/reach-rush.offset),y=h*(dy/reach-.09)
  const r=.625+.57*t*t+.09*t-.055*rush.punch
  const len=(.132+.415*t)*size*(.66+.34*rush.level+.28*rush.punch)
  tmp.position.set(w*rush.offset+x*r,h*.09+y*r,-.3)
  tmp.rotation.set(0,0,Math.atan2(y,x))
  tmp.scale.set(Math.hypot(x,y)*len,h*(.018+.026*t)*size,1)
  tmp.updateMatrix();lines.setMatrixAt(i,tmp.matrix)
  lines.setColorAt(i,tint.setRGB(.62,.89,1).multiplyScalar(min(1,t*5)*size))
 }
 lines.count=32;lines.instanceMatrix.needsUpdate=true;lines.instanceColor.needsUpdate=true
}
lines.renderOrder=99
const poolData=Array.from({length:136},()=>({age:2,life:0,pos:V(),vel:V(),q:new T.Quaternion()}))
const tmp=new T.Object3D(),axis=V(0,0,1),tint=new T.Color(),exhaust=V()
let particleClock=0,si=0,mi=0,fxSeed=1234,fxTime=0,power=0,contact=0
function randFx(){fxSeed=fxSeed*16807%2147483647;return fxSeed/2147483647}
function clearFx(){
 for(const p of poolData)p.life=0
 resetRush();power=contact=particleClock=fxTime=si=mi=0
 lines.count=motes.count=smoke.count=0
}
function burst(side,mist,hit){
 const p=poolData[mist?96+(mi++%40):si++%96]
 p.age=0;p.life=mist?.45+randFx()*.14:.14+randFx()*.15
 p.pos.set(side*(hit?1.46:1.15),hit?.39:.105,hit?0:-1.21).applyMatrix4(body.matrixWorld)
 p.vel.set(side*(1+randFx()*3),mist?1.15:1.3+randFx()*3,-2-randFx()*5)
 p.vel.applyQuaternion(body.quaternion).applyQuaternion(kart.quaternion)
 p.q.setFromUnitVectors(axis,exhaust.copy(p.vel).normalize())
 p.color=hit?0xff7025:drift>.42?0x40eaff:randFx()>.5?0xffb426:0xffed97
}
function showFx(dt){
 if(mode==='pause'){lines.count=0;return}
 if(mode!=='race'){clearFx();jets.forEach(m=>m.visible=false);return}
 fxTime+=dt;power=damp(power,boost>0?1:0,boost>0?26:13,dt)
 jets.forEach((m,i)=>{
  m.visible=power>.035&&boost<=.38
  const r=.89+.12*sin(fxTime*49+i)
  m.scale.set(r,r,power*(1.66+.33*sin(fxTime*38+i)+.35*min(1,boost)))
 })
 body.updateWorldMatrix(true,false)
 if(landPending){landBurst();playerFx.trigger('touch',{duration:.14})}
 if(contact){playerFx.trigger('wall_scrape_impact',{duration:.14});for(let j=0;j<16;j++)burst(contact,false,true);contact=0}
 if(drift){
  particleClock+=dt
  while(particleClock>=.035){
   particleClock-=.035
   for(const side of [-1,1]){burst(side,true,false);for(let i=0;i<3;i++)burst(side,false,false)}
  }
 }else particleClock=0
 if((frost||canyon)&&!jumpTime&&!drift&&v>15&&!iceAt(wrap(s))&&!ramp(wrap(s))){
  const depth=canyon?.48:trackReceivers[0].userData.snowDepth
  powderClock+=dt
  if(powderClock>.11-.09*depth){
   powderClock=0
   for(const side of [-1,1]){
    burst(side,true,false)
    const flurry=poolData[96+(mi+39)%40]
    flurry.life=.18+.21*depth;flurry.vel.multiplyScalar(.57+.45*depth)
   }
  }
 }else powderClock=0
 motes.count=smoke.count=0
 for(let i=0;i<poolData.length;i++){
  const p=poolData[i]
  if(p.age>=p.life)continue
  const t=p.age/p.life,mist=i>=96,m=mist?smoke:motes
  tmp.position.copy(p.pos).addScaledVector(p.vel,p.age)
  if(!mist)tmp.position.y-=6*p.age*p.age
  tmp.quaternion.copy(mist?cam.quaternion:p.q)
  if(mist)tmp.scale.setScalar((.34+2.4*t)*(1-t*t))
  else{
   tmp.scale.set(.042*(1-t),.042*(1-t),.32*(1-t))
   m.setColorAt(m.count,tint.setHex(p.color).multiplyScalar(1.6-t))
  }
  tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix);p.age+=dt
 }
 for(const m of [motes,smoke])if(m.count)m.instanceMatrix.needsUpdate=true
 if(motes.instanceColor)motes.instanceColor.needsUpdate=true
 rushLines()
}
const shade=document.createElement('canvas');shade.width=shade.height=128
const pen=shade.getContext('2d'),fade=pen.createRadialGradient(64,64,10,64,64,64)
fade.addColorStop(0,'rgba(9,18,45,.78)');fade.addColorStop(.65,'rgba(9,18,45,.54)');fade.addColorStop(1,'rgba(9,18,45,0)')
pen.fillStyle=fade;pen.fillRect(0,0,128,128)
const shadeMap=new T.CanvasTexture(shade);shadeMap.colorSpace=T.SRGBColorSpace
const shadow=new T.Mesh(new T.PlaneGeometry(4.55,5.65),new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false}))
shadow.rotation.x=-pi/2;shadow.position.set(-.09,.047,-.11);shadow.name='TyreShadow';scene.add(shadow)

// Circular buffer for paired tyre marks in track coordinates.
const marks=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:frost?0x6286a8:0x263452,transparent:true,opacity:frost?.34:.52,depthWrite:false}),240)
marks.frustumCulled=false;marks.count=0;scene.add(marks)
for(const r of opponents){
 const patch=shadow.clone();patch.material=shadow.material.clone();patch.material.opacity=.72;patch.name="RivalShadow";r.pad=patch;scene.add(patch)
}
const stamp=new T.Object3D()
let powderClock=0
let launch=false,cursor=0,slip=0,lastMark=0
function skid(){
 if(!drift||s-lastMark<.6)return
 lastMark=s
 for(const d of [-1,1]){
  const a=at(s-1.18,u+d*1.19-1.18*sin(angle+slip),.055)
  stamp.position.copy(a.p);stamp.rotation.set(-Math.asin(a.f.y),a.yaw-angle,0,'YXZ')
  stamp.scale.set(.31,.007,.92);stamp.updateMatrix()
  marks.setMatrixAt(cursor,stamp.matrix);cursor=(cursor+1)%240;marks.count=min(marks.count+1,240)
 }
 marks.instanceMatrix.needsUpdate=true
}
let mode='menu',s=0,u=0,v=0,angle=0,steer=0,charge=0,boost=0,drift=0,elapsed=0,count=0,splits=[],best=Infinity,msg='',ttl=0,prev=0,audio,muted=false
let expert=false
function saveKey(){if(canyon)return expert?'canyon47Expert':'canyon47Standard';if(frost)return expert?'frost40Expert':'frost40Standard';return expert?'bay25Expert':'bay25Standard'}
function refreshBest(){
 best=Infinity
 try{best=Number(localStorage[saveKey()])||Infinity}catch{}
}
refreshBest()
KartUI.bindGarage({
 driver:id=>{if(mode==='menu')choose(id,carId)},
 kart:id=>{if(mode==='menu')choose(pilotId,id)},
 track:switchTrack,
 level:enabled=>{if(mode==='menu'){expert=enabled;refreshBest();KartUI.level(expert)}}
})
$('home').onclick=()=>{
 keys.clear();clearFx();resetCup();mode='menu'
 v=u=s=angle=steer=slip=charge=boost=drift=elapsed=count=ttl=prev=0
 marks.count=cursor=lastMark=0;splits=[];touring=false
 $('hud').hidden=$('panel').hidden=true;KartUI.hidePanel();$('menu').hidden=false;switchTrack(homeTrack)
}
const keys=new Set(),held=(...codes)=>codes.some(c=>keys.has(c))
let mix31=null
function sound(){
 try{if(!audio){audio=new AudioContext();mix31=window.makeBayAudio?.(audio);mix31?.mute(muted)}
 if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
}
if(typeof window.AudioContext==='function'&&typeof window.navigator!=='undefined')sound()
window.addEventListener?.('pointerdown',sound)
window.addEventListener?.('keydown',sound)
document.addEventListener?.('visibilitychange',()=>mix31?.mute(muted||document.hidden||held31))
document.addEventListener?.('click',e=>{if(e.target.closest?.('button')&&!muted){sound();mix31?.play('ui')}})
function start(){if(mode==='menu'&&track31===2)return;clearFx();resetCup();keys.clear();
 launch=false;marks.count=cursor=slip=lastMark=0;sound();mix31?.mute(muted);mode='count';count=3;s=u=v=angle=steer=charge=boost=drift=elapsed=ttl=prev=0;splits=[];if(canyon)charge=.5
 $('menu').hidden=$('panel').hidden=true;KartUI.hidePanel();$('hud').hidden=false
 $('call').textContent='3'
}
function panel(done){if(!done)mix31?.mute(true);
 mode=done?'done':'pause';$('panel').hidden=false
 const order=done?opponents.slice().sort((a,b)=>(a.place31||4)-(b.place31||4)||b.s-a.s):[]
 if(done)order.splice(rank()-1,0,{pilot:pilotId,kartId:carId,you:true})
 const lines=done?[challengeResult(),
   '泡泡命中 '+tideHits+'　反弹命中 '+returns+'　闪避 '+evades+' 次',
   ...splits.map((t,i)=>'第 '+(i+1)+(canyon?' 段　':' 圈　')+format(t))]:
   [scoreLine(),canyon?'金道补半管 +1，蓝道消耗半管冲沙 +2':frost?'蓝冰提前转向，连过三门自动加速':'穿金环并按 F 做特技，落地得分','R 重新开始　·　M 切换声音','Esc 继续比赛　·　F3 性能统计']
 KartUI.result(done,rank(),format(elapsed),lines,order.map((r,i)=>({
  rank:i+1,label:roster[r.pilot],detail:fleet[r.kartId],isLocal:r.you,
  media:'src/card-'+['driver','otter','bunny'][r.pilot]+'.png'
 })))
}
function resume(){mix31?.mute(muted);if(mode==='done')start();else{mode=count>0?'count':'race';$('panel').hidden=true;KartUI.hidePanel()}}
$('resume').onclick=resume;$('start').onclick=start
onkeydown=e=>{
 if(window.garageStatus54&&!ready54)return
 const c=e.code
 if(mode==='menu'&&e.target?.dataset?.air&&(c==='Enter'||c==='Space'))return
 if(mode==='menu'){
  if(c==='Escape'&&track31===2){switchTrack(homeTrack);return}
  if(c==='ArrowLeft'||c==='ArrowRight'){e.preventDefault();const order=[0,1,3,2];switchTrack(order[(order.indexOf(track31)+(c==='ArrowLeft'?3:1))%4]);return}
  if((c==='Enter'||c==='Space')&&/^(track|backToBay|sound31|filter31|start|tour|replay|level|kart|pilot)/.test(e.target?.id))return
 }
 if(c==='Enter'&&/^(pilot|kart)[0-2]$/.test(e.target?.id))return
 if(c==='Enter'&&(e.target===$('replay')||e.target===$('home')||e.target===$('level')||e.target===$('tour')))return
 if(touring&&c!=='F3'&&c!=='KeyM'&&c!=='KeyB'){if(c==='Enter'&&/^(again31|hold31|exitTour)$/.test(e.target?.id))return;if(c==='Space'&&!e.repeat){e.preventDefault();pauseTour();return}if(c==='Escape'||c==='Enter')endTour();return}
 if(c==='F3'){e.preventDefault();if(!e.repeat){showStats=!showStats;statsBox.hidden=!showStats;statsBox.textContent='正在采样…';sampleStart=0}return}
 if(['Space','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Enter'].includes(c))e.preventDefault()
 keys.add(c);if(e.repeat)return
 if(mode==='count'&&count<=.42&&(c==='ArrowUp'||c==='KeyW'))launch=true
 if(c==='Enter'&&e.target!==$('level')&&e.target!==$('tour')&&e.target!==$('home')){if(mode==='menu'&&!inspectShop)start();else if(! $('panel').hidden&&e.target!==$('home'))resume()}
 if(c==='Escape'){if(mode==='pause')resume();else if(mode==='race'||mode==='count')panel(false)}
 if(c==='KeyR'&&mode!=='menu')start()
 if(c==='KeyB'&&mix31?.toggleMusic)flash(mix31.toggleMusic()?'背景音乐开启':'背景音乐关闭')
 if(c==='KeyM'){muted=!muted;mix31?.mute(muted);audioLabel()}
 if(c==='KeyX')castTide()
 if(c==='KeyQ')protect()
 if(mode==='race'&&c==='KeyE'){activate();fullFor=prizeTime=0}
 if(mode==='race'&&c==='KeyF'){if(jumpTime){readyJump=true;doTrick()}else if(ramp(wrap(s))>0)readyJump=true}
 if(c==='Space'&&mode==='race'&&charge>=.5&&!boost){charge-=.5;mix31?.play('nitro');boost=1.45;flash('喷射！')}
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();if(touring){endTour();return}if(mode==='race'||mode==='count')panel(false)}
function flash(m){ttl=.84;msg=m}
function format(t){return Math.floor(Math.round(t*100)/6000)+':'+((Math.round(t*100)%6000)/100).toFixed(2).padStart(5,'0')}
let touring=false,nextSlide=0,slideEnd=0,direction=1
let replay=-1
function jumpShot(index){resetTide();
 resetFlight();clearFx()
 replay=index;s=jumps[index]-31;u=frost?(index?-2.8:1.9):index?3.4:0;v=index?48:36
 boost=charge=angle=slip=steer=drift=0;nextSlide=Infinity;slideEnd=0
 $('shot').hidden=false
 $('shot').textContent=canyon?(index?'02　红岩断崖　 /　飞跃慢放':'01　长风岭　 /　飞跃慢放'):frost?(index?'02　冰湖飞跃　 /　飞跃慢放':'01　雪岭速降　 /　飞跃慢放'):index?'02　海湾直道　 /　飞跃慢放':'01　山坡速降　 /　飞跃慢放'
}
$('replay').onclick=()=>{
 if(mode!=='menu'||track31===2)return
 beginTour();jumpShot(0)
}
let held31=false
function pauseTour(){
 if(!touring)return
 held31=!held31;mix31?.mute(muted||held31)
 KartUI.hold(held31)
}
$('hold31').onclick=pauseTour
$('again31').onclick=()=>{const recap=replay>=0;endTour();beginTour();if(recap)jumpShot(0)}
function beginTour(){if(track31===2)return;resetCup();
 if(mode!=='menu')return
 sound();keys.clear();clearFx()
 held31=false;KartUI.hold(false);$('controls31').hidden=false;touring=true;mode='race';s=u=angle=steer=slip=charge=drift=elapsed=count=ttl=prev=0
 splits=[];if(canyon)charge=.5;v=31;boost=.95;nextPulse=.12;for(const r of opponents){r.v=33;r.s+=12}nextSlide=1.85;slideEnd=0;marks.count=cursor=lastMark=0
 $('menu').hidden=true;$('exitTour').hidden=false
}
function endTour(){held31=false;$('controls31').hidden=true;replay=-1;$('shot').hidden=true;
 resetCup();touring=false;mode='menu';keys.clear();clearFx()
 $('menu').hidden=false;$('exitTour').hidden=true
 v=u=s=angle=steer=slip=charge=boost=drift=elapsed=count=ttl=prev=0
 marks.count=cursor=lastMark=0
}
$('tour').onclick=beginTour;$('exitTour').onclick=endTour
function autoDrive(){
 const a=at(s),turn=at(s+13).f.dot(a.r)
 keys.clear();keys.add('KeyW')
 if(canyon&&replay<0){
  const t=turns.find(t=>s>=t.a-70&&s<t.b)
  const aim=t?(t.side||t.d*(charge>=.5?1:-1))*4.6:0
  const cmd=.5*turn-angle-(u-aim)*.076
  if(abs(cmd)>.027)keys.add(cmd>0?'KeyD':'KeyA')

  return
 }
 if(!(frost&&s>668&&s<915)&&!jumpTime&&!high&&elapsed>=nextSlide&&abs(u)<2&&!(s>66&&s<250)&&!(s>jumps[1]-63&&s<jumps[1]+16)){
  direction=abs(turn)>.12?Math.sign(turn):-Math.sign(u+angle*6||1);nextSlide=elapsed+4.1;slideEnd=elapsed+.63
 }
 if(!high&&!jumpTime&&elapsed<slideEnd&&abs(u)<(frost?2.7:4.35)){
  if(direction*steer<.34+Math.min(.21,abs(turn)*.47))keys.add(direction>0?'KeyD':'KeyA');keys.add('ShiftLeft')
 }else{
  slideEnd=0
  const q=wrap(s),gate=nextGate(q),aim=gate?gate.x:coast&&q>74&&q<fork?-3.85:coast&&q>fork&&q<merge?lane:q>jumps[1]-56&&q<jumps[1]+16?(frost?-1.8:3.4):0
  const cmd=turn*(frost?.46:.66)-angle-(u-aim)*(frost?.074:.053)
  if(abs(cmd)>.025)keys.add(cmd>0?'KeyD':'KeyA')
 }
 if(charge>=.5&&!boost&&!slideEnd){boost=1.45;charge-=.5}
}
function step(dt){
 if(mode==='count'){count-=dt;if(count<=0){mode='race'
 if(launch&&held('ArrowUp','KeyW')){boost=.82;mix31?.play('perfect');playerFx.trigger('perfect_start',{duration:.48});flash('完美起步！')}else flash('GO!')}return}
 if(mode!=='race')return
 if(touring&&held31)return;if(touring)autoDrive();duelClock(dt);driveRivals(dt);elapsed+=dt;guarded=max(0,guarded-dt);prizeTime=max(0,prizeTime-dt);fullFor=max(0,fullFor-dt);ttl-=dt;boost=max(0,boost-dt)
 const input=Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft'))
 steer=damp(steer,input,12,dt)
 const slide=!jumpTime&&!high&&held('ShiftLeft','ShiftRight')&&v>12&&abs(steer)>.24
 slip=damp(slip,slide?steer*.44:0,slide?9:7,dt)
 const lead31=max(opponents[0].s,opponents[1].s)-s
 chase31=!touring&&rank()===3&&lead31>=(chase31?15:40)

 if(slide){drift+=dt;charge=min(1,charge+dt*(chase31?1.12:1)*(.24+.29*abs(steer))*min(1,v/24))}
 else{if(drift>.42){mix31?.play('mini',1,-slip);boost=max(boost,min(.65,.29+drift*.16));flash('出弯小喷')}drift=0}
 const throttle=held('ArrowUp','KeyW'),braking=held('ArrowDown','KeyS')
 v=clamp(v+dt*((boost?32:throttle?profiles[carId].engine:-5)-v*v*.0105-(profiles[carId].bend||0)*Math.abs(steer)-(braking?39:0)-(slide?5:0)),0,boost?54: max(profiles[carId].top,v-17*dt))
 const a=at(s),b=at(s+1),k=Math.atan2(b.f.dot(a.r),b.f.dot(a.f))
 // Heading relative to the road. Steering rotates the velocity vector.
 const ds=dt*v*cos(angle)/max(.62,1-k*u)
 angle=clamp(angle+(steer*profiles[carId].turn*(slide?2.12:1.48)*min(1,v/13)-angle*(slide?1.82:2.95))*dt-k*ds*.63,-1.12,1.12)
 const pos=wrap(s)
 if(high){
  angle=damp(angle,steer*.115,9,dt);u=damp(u,lane+steer*1.72,6,dt)
 }else{
  if(jumpTime)angle=damp(angle,steer*.2,6,dt)
  const lateral=v*sin(angle)
  iceVelocity=iceAt(pos)?damp(iceVelocity,lateral,braking?18:6.8,dt):lateral
  u+=iceVelocity*dt
  if(lower&&pos>191&&pos<merge)u=max(u,-7.7+8.4*clamp((pos-191)/26,0,1))
 }
 if(abs(u)>7.72){

 iceVelocity=0;mix31?.play('wall',clamp(v/32,.22,1.2),Math.sign(u)*.72);contact=-Math.sign(u);u=Math.sign(u)*7.71;angle=-Math.sign(u)*.13;v*=.76;drift=boost=slip=0;flash(canyon?'冲出路肩':'擦碰护栏')
 }
 const previous=s,old=wrap(s);
 const sand=turns.find(t=>old>=t.a+18&&old<t.b-10&&t.side===t.d)
 s+=ds*(sand?(sand.paid?1.17:.72):high?1.09:1)
 resolveField(previous)
 for(const r of opponents)if(!r.done&&r.s>=(canyon?L:3*L)){r.done=true;r.place31=++finishCounter}
 afterMove(old,dt);advanceTide(dt);if(winter){
  const tracks=winter.ruts
  tracks.record(0,s,u,angle+slip,wheels,!high&&!jumpTime&&air<.04&&ramp(wrap(s))<.04,drift)
  for(const r of opponents)tracks.record(r.i+1,r.s,r.x,0,r.tyres,!r.high&&!r.done&&heightOf(r)<.04,false)
  tracks.update(dt,winter.snowing)
 }else if(!high&&!jumpTime)skid()
 for(const [t,lane] of pads)if(old<t*L&&old+ds>=t*L&&abs(u-lane)<2.7){boost=max(boost,.88);mix31?.play('pad');playerFx.trigger('boost_pad_trigger',{duration:.32,palette:'cyan_nitro'});flash('加速带')}
 if(replay>=0&&landForce>0&&landAge>.59){
   if(replay===0)jumpShot(1);else endTour()
   return
 }
 if(touring&&s>=L){endTour();return}
 if(s>=(splits.length+1)*L/(canyon?3:1)){
 if(splits.length===2)finishRank=rank();else if(!canyon)layoutLap(splits.length+1)
 const split=elapsed-prev;prev=elapsed;splits.push(split);if(splits.length<3)mix31?.play('lap',splits.length);flash(format(split))
 const result=canyon?(splits.length===3?elapsed:Infinity):split
 if(result<best){best=result;try{localStorage[saveKey()]=best}catch{}}
 if(splits.length===3){mix31?.play('finish',finishRank);playerFx.trigger('finish_celebration',{duration:1.38});panel(true)}
 }
}
function coords(p){if(canyon)return [(p.x+260)/520,(p.z+285)/585];if(frost)return [(p.x+170)/345,(p.z+177)/302];return [(170+p.x*.91)/330,(120+p.z*.91)/245]}
function mapMarker(p,props){const [x,y]=coords(p);return {...props,x,y}}
const mapBranch=[]
if(coast)for(let i=fork;i<=merge;i+=3)mapBranch.push(coords(bridge(i).p))
KartUI.course([{points:Array.from({length:241},(_,i)=>coords(at(i*L/240).p)),closed:!canyon,},
 ...canyon?turns.flatMap(({a,b})=>[-1,1].map(d=>({points:Array.from({length:23},(_,i)=>coords(at(a+(b-a)*i/22,4*d).p)),branch:true}))):coast?[{points:mapBranch,branch:true}]:[]],
 [...jumps.map(j=>mapMarker(at(j).p,{kind:'jump'})),mapMarker(at(canyon?L:0).p,{kind:'finish'})])
KartUI.bindItems(index=>{
  if(mode!=='race'||touring)return
  if(index===0){activate();fullFor=prizeTime=0}
  else if(index===1)protect()
  else castTide()
})
function hud(){
 $('hud').className=(boost>0?'boosting':'')+(guarded>0?' blocked':impact>.01?' hit':'')
 KartUI.race(rank(),min(3,splits.length+1),format(canyon?elapsed:elapsed-prev),best===Infinity?'--:--.--':format(best),Math.round(v*3.6),charge,bag,guard,recharge,mode==='race',fullFor>0)
 $('airHud').hidden=!jumpTime
 if(jumpTime){
  $('hang').textContent=trick?'特技飞跃':'腾空　'+jumpTime.toFixed(2)+' s'
  $('altitude').textContent=air.toFixed(1)+' m'
 }
 $('call').textContent=stage31()>=0?'':ttl>0?msg:''
 $('hint').textContent=drift>.42?'松开 SHIFT  出弯小喷':charge>=1?'能量已满　SPACE ×2':charge>=.5?'SPACE  喷射 × '+Math.floor(charge*2):chase31?'追赶中 · 漂移蓄能 +12%':'SHIFT  漂移蓄能'

 const q=wrap(s)


 let prompt=q>12&&q<53?'撞上彩色箱拾取　·　E 使用':''
 if(coast&&q>65&&q<fork)prompt='左侧高架抄近路　 /　右侧海岸拿补给'
 if(high)prompt='灯塔高架　·　自动导向'
 if(lower)prompt=q<161?'右侧蓝门　补充喷射':q<205?'左侧蓝门　补充喷射':'前方汇合'
 if(draft>.15)prompt='保持跟车　'+Math.floor(draft/.7*100)+'%'
 for(const o of hoops)if(q>o.j-55&&q<o.j)prompt='金环在'+(o.x<0?'左侧':o.x>0?'右侧':'中间')+'　起跳后按 F'
 if(jumpTime)prompt=trick?'特技成功　落地加速':jumpTime<.52?'按 F　空中特技':'准备落地'
 if(canyon){
  const t=turns.find(t=>q>t.a-110&&q<t.b)
  if(jumpTime)prompt=trick?'特技成功　准备落地喷射':'青色灯柱标记落点　·　按 F 做特技'
  else if(t)prompt=q<t.a?(t.d<0?'左蓝冲沙　右金补给':'左金补给　右蓝冲沙')+'　'+Math.ceil(t.a-q)+' m　'+(charge>=.5?'蓝道耗半管':'氮气不足'):(t.side!==t.d?'金道补给 +1':t.paid?'流沙冲刺 +2':'流沙减速')
  else if(q>2030)prompt='终点　'+Math.ceil(max(0,L-q))+' m　·　全力冲刺'
  else if(!prompt)prompt=['赤岩高原','千层岩廊','长风谷底'][min(2,splits.length)]+'　·　'+scoreLine()


 }else if(frost){
  const target=nextGate(q)
  if(target)prompt=(target.x<0?'◀ 左门':'右门 ▶')+'　'+Math.ceil(target.q-q)+' m　·　'+(chain%3===2?'穿过即冲刺':'三连旗冲刺 '+chain%3+'/3')
  else if(iceAt(q))prompt='蓝冰路段　提前转向 · 轻刹恢复抓地'
  else if(jumps.some(j=>q>j-44&&q<j))prompt='飞跃前蓄力　起跳按 F'
 }else if(!jumpTime&&q>6&&q<51)prompt='穿金环 + 空中 F　落地连招'
 $('route').textContent=prompt||scoreLine()
 $('tide').style.backgroundSize=(100*clamp(1-tideCooldown/4.5,0,1))+'% 3px'
 KartUI.locate(mode==='done'?1:q/L,[
  ...opponents.map(r=>mapMarker(r.car.position,{color:['#00b89b','#9953ed','#e43470'][r.i]})),
  mapMarker(kart.position,{kind:'player',heading:pi/2-kart.rotation.y})])
}

const inspectHarbor=window.location?.hash==='#harbor'
const inspectLight=window.location?.hash==='#lighthouse'
let inspectShop=inspectHarbor||inspectLight||window.location?.hash==='#shops'
if(inspectShop){
 $('menu').hidden=true
 const back=document.createElement('button')
 back.textContent='返回主菜单'
 back.style.cssText='position:fixed;bottom:5%;left:4%;font-size:16px'
 back.onclick=()=>{inspectShop=false;back.remove();$('menu').hidden=false;history.replaceState(null,'',location.pathname)}
 document.body.append(back)
}
window.kartBytes=window.lighthouseBytes=null

const statsBox=document.getElementById('diagnostics')
let sampleStart=0,frameCount=0,showStats=false
function diagnostics(now){
 if(!showStats||!renderer.info)return
 if(!sampleStart||now-sampleStart>2500){sampleStart=now;frameCount=0;return}
 frameCount++
 const ms=now-sampleStart
 if(ms<650)return
 const r=renderer.info.render
 statsBox.textContent=(frameCount*1000/ms).toFixed(1)+' FPS　'+r.calls+' 次绘制　'+r.triangles.toLocaleString()+' 三角面　'+renderer.info.memory.textures+' 张纹理'
 frameCount=0;sampleStart=now
}
// Linear scene colour, quarter-resolution highlights, and radial light shafts.
// Keep the normal renderer on devices without filterable half-float targets.
let lensOn=true,lensReady=false
function coastalLens(){
 const plain=()=>renderer.render(scene,cam)
 if(!renderer.extensions?.has('EXT_color_buffer_float')||!renderer.setRenderTarget)return plain
 lensReady=true
 if(renderer.info)renderer.info.autoReset=false
 const hdr=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:0})
 const soft=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const dim=new T.Vector2(),sun=new T.Vector3(),pos=new T.Vector3()
 const uniforms={sourceMap:{value:hdr.texture},softMap:{value:soft.texture},pixel:{value:new T.Vector2()},sun:{value:sun},velocity:{value:new T.Vector2()}}
 function pass(code){
  return new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'varying vec2 q;uniform sampler2D sourceMap,softMap;uniform vec2 pixel;uniform vec3 sun;uniform vec2 velocity;void main(){\n'+code+'\n}'})
 }
 const bright=pass(`
 vec3 c=vec3(0.);
 for(int j=0;j<4;j++){
  vec2 d=vec2(j%2,j/2)*2.-1.;
  c+=min(texture2D(sourceMap,q+pixel*d).rgb,vec3(5.))*.25;
 }
 float l=dot(c,vec3(.25,.62,.13));
 gl_FragColor=vec4(c*smoothstep(.75,1.7,max(c.r,max(c.g,c.b))),smoothstep(.54,1.04,l));`)
 const composite=pass(`
 vec3 sceneCol=texture2D(sourceMap,q).rgb;
 // Radial blur runs only in the existing final pass. Leave the kart and road centre sharp.
 if(velocity.x>.008){
  vec2 rayUV=q-vec2(.5+.5*velocity.y,.545);
  float side=smoothstep(.225,.49,abs(rayUV.x));
  float sky=smoothstep(.27,.455,rayUV.y);
  float mask=max(side,sky*.65);
  if(mask>.001){
   vec2 stepUV=rayUV*(.012*velocity.x*mask);
   vec3 smear=sceneCol*2.;
   for(int k=1;k<=5;k++){
    smear+=texture2D(sourceMap,q-stepUV*float(k)).rgb;
   }
   sceneCol=mix(sceneCol,smear/7.,min(.92,velocity.x*mask));
  }
 }
 vec3 bloom=texture2D(softMap,q).rgb;
 for(int i=0;i<8;i++){
  float a=float(i)*2.4;
  bloom+=texture2D(softMap,q+pixel*vec2(cos(a),sin(a))*(4.+float(i)*1.8)).rgb;
 }
 vec2 ray=sun.xy-q;
 float scatter=0.;
 if(sun.z>0.){
  for(int j=0;j<14;j++){
   float t=(float(j)+.5)/14.;
   scatter+=texture2D(softMap,clamp(q+ray*t*.67,vec2(.002),vec2(.998))).a*(1.-t*.8);
  }
 }
 vec3 c=sceneCol+bloom*.019+vec3(1.,.76,.42)*(.018*scatter*sun.z*exp(-dot(ray,ray)*2.7));
 // Bay colour grade. Cooler shadows, soft amber highlights, slight edge falloff.
 float lum=dot(c,vec3(.2126,.7152,.0722));
 float hi=smoothstep(.22,1.12,lum);
 c=max(vec3(0.),mix(vec3(lum),c,1.055));
 c*=mix(vec3(.95,1.012,1.065),vec3(1.048,1.,.949),hi);
 c=c*.958+vec3(.004,.008,.014)*(1.-hi);
 vec2 edge=q*2.-1.;
 c*=1.-.13*smoothstep(.38,1.96,dot(edge,edge));
 vec3 shoulder=max(c-.79,vec3(0.));
 gl_FragColor=vec4(min(c,vec3(.79))+.21*(1.-exp(-shoulder/.21)),1.);
 #include <colorspace_fragment>
 `)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),bright);quad.frustumCulled=false;screen.add(quad)
 const dir=V(.77,.39,.57).normalize()
 let lastW=0,lastH=0
 return ()=>{
  renderer.info?.reset?.()
  if(!lensOn)return plain()
  uniforms.velocity.value.set(reduceMotion?.matches?0:min(1.18,rush.level+.58*rush.kick),rush.offset)
  renderer.getDrawingBufferSize(dim)
  if(lastW!==dim.x||lastH!==dim.y){
   lastW=dim.x;lastH=dim.y
   hdr.samples=dim.x*dim.y<=2200000?2:0
   hdr.setSize(dim.x,dim.y);soft.setSize(Math.ceil(dim.x/4),Math.ceil(dim.y/4))
   uniforms.pixel.value.set(1/dim.x,1/dim.y)
  }
  cam.updateMatrixWorld()
  pos.copy(cam.position).addScaledVector(dir,200).project(cam)
  sun.set(.5+.5*pos.x,.5+.5*pos.y,pos.z>1?0:clamp((1.9-max(abs(pos.x),abs(pos.y)))*1.6,0,1))
  renderer.setRenderTarget(hdr);renderer.render(scene,cam)
  quad.material=bright;renderer.setRenderTarget(soft);renderer.render(screen,ortho)
  quad.material=composite;renderer.setRenderTarget(null);renderer.render(screen,ortho)
 }
}
let last=performance.now()
const prism=window.PrismKart.attach({
 desert,environment:desert?.environment||winter?.environment||{id:"bay35",weather:"coast",puddles:true},frost:winter,renderer,scene,cam,body,at,L,bridge,fork,merge,panes,lanterns,light,rimLight,studioLight,vanilla:coastalLens(),supported:lensReady,
 surfaces:[...trackReceivers,rail,scene.getObjectByName('Skyway')],
 hero:[...costumes,...kits.slice(1),baseChassis],
 frame:()=>{
   const q=mode==='menu'?(canyon?125:frost?78:578):wrap(s),road=high?bridge(q,u-lane):at(q,u,ramp(q))
   return {speed:v,boost,drift,rush:min(1.52,rush.level+.89*rush.punch),punch:rush.punch,offset:rush.offset,chase:replay<0&&mode!=='menu',menu:mode==='menu',touring,
    time:mode==='menu'?last*.001:elapsed,center:road.p,right:road.r,ground:road.p.y,forward:road.f}
 }
})
const atlas=[
 ['灯塔湾','海岸巡回赛','803 m　·　3 圈　·　3 人'],
 ['霜松湖','雪线缆车','1074 m　·　3 圈　·　3 人'],
 ['霓虹港','夜港巡游','跨海大桥与港湾灯火'],
 ['落日峡谷','峡谷拉力','2283 m　·　3 段　·　3 人']
]
let track31=homeTrack
function switchTrack(i){
 if(mode!=='menu')return
 if(i!==2&&i!==homeTrack){
  window.Frost40.change(i,pilotId,carId,expert,muted)
  return
 }
 track31=i
 $('postcard').style.backgroundPosition='center '+[46,34,46,41][i]+'%'

 const preview=i===2
 $('postcard').hidden=!preview
 $('postcard').style.backgroundImage='url('+["assets/images/chart0.jpg","assets/images/chart1.jpg","assets/images/chart2.jpg","assets/images/chart47.jpg"][i]+')'
 $('mapName').textContent=atlas[i][0]
 $('mapDesc').textContent=atlas[i][2]
 KartUI.track(i,atlas[i][0],preview,discipline+' '+medal(record))
 $('start').disabled=preview
 KartUI.startLabel(preview)
 $('tour').disabled=$('replay').disabled=preview
}

$('backToBay').onclick=()=>switchTrack(homeTrack)
$('sound31').onclick=()=>{muted=!muted;mix31?.mute(muted);audioLabel()}
function audioLabel(){
 $('sound31').textContent=muted?'声音　关':'声音　开'
 $('sound31').setAttribute?.('aria-pressed',String(!muted))
}
audioLabel()

let orbit31=0,drag31=null
const pad31=$('inspect31')
pad31.onpointerdown=e=>{if(track31===2)return;drag31=e.clientX;pad31.setPointerCapture?.(e.pointerId)}
pad31.onpointermove=e=>{if(drag31!==null){orbit31-=(e.clientX-drag31)*.009;drag31=e.clientX}}
pad31.onlostpointercapture=pad31.onpointercancel=pad31.onpointerup=()=>drag31=null
pad31.ondblclick=()=>orbit31=0
function draw(now){if(held31){last=now;prism.render(true);requestAnimationFrame(draw);return}
 const slow=replay>=0&&s>jumps[replay]-9&&landAge>.36&&landForce===0
 const delta=held31?0:clamp((now-last)/1000,0,.08)*(slow||replay>=0&&landAge<.36?.28:1);last=now
 const n=max(1,Math.ceil(delta*120))
 for(let i=0;i<n;i++)step(delta/n)
 if(touring){
  const progress=replay<0?clamp(s/L,0,1):.5*(replay+clamp((s-jumps[replay]+31)/124,0,1))
  $('tourFill').style.width=progress*100+'%'
 }
 updateRush(delta)
 const menu=mode==='menu',height=menu?0:max(air,ramp(wrap(s)))
 showDetail52(menu)
 const a=high?bridge(wrap(s),u-lane,.05):at(menu?(inspectShop&&inspectHarbor?-12:canyon?125:frost?78:578):s,u,.05+height)
 kart.position.copy(a.p);kart.rotation.order='YXZ';kart.rotation.set(-Math.asin(a.f.y),a.yaw-angle,0)
 drivePose(a,height)
 leanPilot(.085*sin(now*.004)-steer)
 if(pilotId){
  const h=costumes[pilotId].children[0]
  h.rotation.set(-spring*.18,.046*steer+.009*sin(now*.0017),-.048*steer+.007*sin(now*.0023))
 }
 const focus=a.p.clone()
 if(menu&&inspectShop){
 if(inspectHarbor){
  const time=now*.00016
  cam.position.copy(at(-54,3*sin(time),7.4).p);focus.copy(at(-11,0,3).p)
 }else if(inspectLight){
  const orbit=-1.09+.55*sin(now*.00035)
  cam.position.set(108+49*sin(orbit),16.5,37+49*cos(orbit));focus.set(108,12.1,37)
 }else{cam.position.set(24,6.7,89);focus.set(39,6.6,104)}
 }else if(menu){
 const orbit=.621+orbit31
 cam.position.copy(a.p).addScaledVector(a.f,8.59*cos(orbit)).addScaledVector(a.r,8.59*sin(orbit));cam.position.y+=3.07
 const off=min(2.54,cam.aspect*1.46)
 focus.addScaledVector(a.r,off*cos(orbit)).addScaledVector(a.f,-off*sin(orbit));focus.y+=.57
 }else{
 const behind=high?bridge(wrap(s)-7.65,(u-lane)*.6,4.05):at(s-7.35-v*.009,u*.81,3.65+v*.006+height*.64+heave)
 cam.position.copy(behind.p).addScaledVector(a.r,-angle*2)
 if(!reduceMotion?.matches)cam.position.addScaledVector(a.f,-.61*rush.level-.81*rush.punch)
 const intro=T.MathUtils.smoothstep(count,1.05,2.94)
 if(intro>0)cam.position.lerp(at(-22,-2,6.4).p,intro)
 focus.lerp((high?bridge(wrap(s)+10,0,1.6):at(s+10,u,1.6+height*.44)).p,.57).addScaledVector(a.r,angle*3.4+slip*.88)
 if(intro>0)focus.lerp(at(0,0,3.9).p,intro)
 if(replay>=0){
  const lateral=replay?-6.85:6.7
  cam.position.copy(at(s-5.2,lateral,3.16+.58*height+heave).p)
  focus.copy(a.p).addScaledVector(a.f,1.12);focus.y+=1.12
 }
 if(!touring)hud()
 }
 cam.fov=damp(cam.fov,menu?43:replay>=0?48:56+v*.16+(reduceMotion?.matches?2*rush.level:11.4*rush.level+6.8*rush.punch)+min(3,air)+landForce*2.7*Math.exp(-landAge*10),!reduceMotion?.matches&&rush.punch>.12?24:8,delta);cam.updateProjectionMatrix();cam.lookAt(focus);rushCamera();cam.rotateZ(menu?0:slip*.062+impact*.045*sin(elapsed*68))
 viewCup();displayPickup();duelView();spinWheel(now*.001);showFx(delta);tideFrame(delta);updateEvent(now*.001)
 mix31?.frame({mode,lap:splits.length+1,v,slip,boost,jump:jumpTime,off:!!(muted||document.hidden||held31||replay>=0||mode==='pause'),id:carId,
  gas:touring||held('KeyW','ArrowUp'),brake:held('KeyS','ArrowDown'),drift,charge,draft,
  near:opponents.map(r=>({dx:r.x-u,dz:wrap(r.s-s+L*.5)-L*.5,v:r.v,active:!r.done&&r.high===high}))})
 lanterns.forEach((g,i)=>{g.material.opacity=.34+.61*Math.pow(.5+.5*cos(now*.002+i*pi),5)})
 studioLight.position.copy(cam.position);studioLight.position.y+=3;studioLight.target.position.copy(kart.position);studioLight.intensity=menu?.75:.25;scene.fog.far=menu?352:298;updateBay(cam,now*.001);winter?.tick(now*.001,cam);harbor.update(now*.001);cam.updateMatrixWorld();// Rebuild a static sunlight map from all casters, including those behind the camera.
 const view=canyon&&light.castShadow&&light.shadow.needsUpdate?null:cam
 desert?.tick(now*.001,view);dressing?.tick(view);label31();prism.render();diagnostics(now);requestAnimationFrame(draw)
}
function firstFrame54(){
 last=performance.now()
 cam.fov=43;draw(last)
}
if(window.garageStatus54)window.garageReady54=prepare54(window.garageStatus54).then(firstFrame54)
else firstFrame54()
if(new URLSearchParams(window.location?.search).get('tour')==='1'){
 const loader=$('webLoader')
 const launchDemo=()=>{if(mode==='menu'&&track31!==2)beginTour()}
 if(loader){
   const ready=new MutationObserver(()=>{if(!loader.isConnected){ready.disconnect();launchDemo()}})
   ready.observe(loader.parentElement,{childList:true})
 }else launchDemo()
}
if(window.Frost40?.selection){
 const [pilot,car,hard,quiet]=window.Frost40.selection
 choose(pilot,car);expert=!!hard;muted=!!quiet;refreshBest();KartUI.level(expert);audioLabel()
}
$('start').disabled=false;switchTrack(homeTrack)
})()


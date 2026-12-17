// Sunset Canyon. World coordinates are metres. One GPU context per course.
window.Canyon45={
 active:new URLSearchParams(window.location?.search).get('course')==='canyon',
 points:[[-225,36,260],[-152,36,260],[-68,34,260],[14,28,226],[97,25,240],[180,21,219],[202,18,168],[157,14,124],[83,12,122],[10,11,148],[-72,10,138],[-161,11,93],[-195,11,34],[-151,10,-9],[-57,6,4],[15,5,-25],[109,6,-11],[179,5,-51],[158,4,-110],[85,3,-133],[8,2,-115],[-70,2,-136],[-155,3,-128],[-196,4,-175],[-160,3,-232],[-64,1,-245],[34,1,-222],[116,1,-247],[220,1,-247]],
 forks:[[258,380,-1],[688,822,1],[1114,1246,-1],[1904,2030,1]],
 spread(q){
  for(const [a,b] of this.forks)if(q>a&&q<b)return 8*Math.sin(Math.PI*(q-a)/(b-a))**2
  return 0
 },

 build({dressing,T,scene,at,L,mesh,rnd,prop,surface,finishCoast,turns,harbor}){
 const {sin,cos,PI,abs,min,max,hypot}=Math,TAU=PI*2
 const environment={id:'canyon45',weather:'desert',puddles:false}
 const sky=scene.getObjectByName('Panorama').material.uniforms
 const path=Array.from({length:Math.ceil(L)},(_,q)=>this.spread(q)?[at(q,2).p,at(q,-2).p]:[at(q).p]).flat()
 const safe=(x,z,r)=>!path.some(p=>(x-p.x)**2+(z-p.z)**2<(10.8+r)**2)
 const sites=[]
 function reserve(x,z,r){
  if(!safe(x,z,r)||sites.some(([a,b,w])=>(a-x)**2+(b-z)**2<(w+r)**2))return false
  sites.push([x,z,r]);return true
 }
 const kit={}
 for(const [name,[points,palette]] of Object.entries(window.flora45)){
  const geo=new T.BufferGeometry(),tint=new T.Color()
  geo.name='Kit_Desert_'+name
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(palette.flatMap(c=>tint.setHex(c).toArray()),3))
  geo.computeVertexNormals();kit[name]=geo

 }
 const put=(name,x,y,z,w,h,d,yaw,tint=0xffffff)=>{
  const m=mesh(null,kit[name],tint,x,y,z,w,h,d)
  m.rotation.y=yaw;m.updateMatrix()
 }
 for(const side of [-1,1]){
  let prev
  for(let i=-24;i<=984;i++){
   const q=i*L/960,w=sin(q*.14)+.6*cos(q*.26)
   const row=[[8.85,-.06,0xd88952],[10,.03,0xe8a65b],[12+w*.34,.04,0xf6bb69],[16+w,.5+w*.4,0xe9984f],[22+w*1.4,-1+w,0xcd6634],[25+w,-3,0xb95032],[27+w,-at(q).p.y-6,0x9a4434]].map(([u,h,c])=>[...at(q,side*u,h).p.toArray(),c])
   if(prev)for(let j=0;j<row.length-1;j++){
    const v=[prev[j],row[j],row[j+1],prev[j+1]]
    surface(side<0?v.reverse():v,.95+.04*cos(q*.06))
   }
   prev=row
  }
 }
 // Local artist models, packed without changing texture coordinates.
 const models={},batches={},baskets=[],windows=[]
 for(const [id,encoded] of Object.entries(window.landmarks45||{})){
  const m=window.readPackedMeshes(T,encoded).meshes[0],geo=m.geometry
  geo.computeBoundingBox()
  const size=geo.boundingBox.getSize(new T.Vector3()),c=geo.boundingBox.getCenter(new T.Vector3())
  geo.translate(-c.x,-geo.boundingBox.min.y,-c.z);geo.computeBoundingSphere()
  m.name='HY45_'+id
  models[id]={mesh:m,size}
  if(id==='villa'||id==='balloon'){
   m.material.emissiveMap=m.material.map
   m.material.customProgramCacheKey=()=>id+'45'
   m.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    #ifdef USE_EMISSIVEMAP
     vec3 a45=emissiveColor.rgb;
     totalEmissiveRadiance*=smoothstep(.08,.31,a45.r-a45.b)*smoothstep(.19,.55,a45.g);
    #endif`)
   }
   windows.push(m.material)
  }
 }
 const sources=models
﻿ // Reuse the approved HY arch. Keep UV islands, tangent frames and baked textures together.
 const stone=models.arch.mesh,src=stone.geometry,dim=models.arch.size
 function section(name,side){
  const pos=src.attributes.position,ids=[],used=new Map(),idx=src.index.array
  const include=i=>side ? pos.getY(i)<dim.y*.594 && (pos.getX(i)/dim.x+.055)*side>0 : pos.getY(i)>dim.y*.65
  for(let i=0;i<idx.length;i+=3){
   if(!include(idx[i])&&!include(idx[i+1])&&!include(idx[i+2]))continue
   for(let j=i;j<i+3;j++){
    if(!used.has(idx[j]))used.set(idx[j],used.size)
    ids.push(used.get(idx[j]))
   }
  }
  const g=new T.BufferGeometry()
  for(const [key,attr] of Object.entries(src.attributes)){
   const n=attr.itemSize,data=new Float32Array(used.size*n)
   for(const [from,to] of used)for(let k=0;k<n;k++)data[to*n+k]=attr.array[from*n+k]
   g.setAttribute(key,new T.BufferAttribute(data,n))
  }
  g.setIndex(ids);g.computeBoundingBox()
  const center=g.boundingBox.getCenter(new T.Vector3()),span=g.boundingBox.getSize(new T.Vector3())
  g.translate(-center.x,-g.boundingBox.min.y,-center.z)
  // Bring the hidden cut edge inside the overlapping crown, below its outer lip.
  const a=g.attributes.position
  for(let i=0;i<a.count;i++){
   const y=a.getY(i)/span.y
   const f=side?max(0,min(1,(y-.78)/.108)):max(0,min(1,(.26-y)/.16))
   if(f)a.setXYZ(i,a.getX(i)*(1-f),side?min(a.getY(i),span.y*.88):a.getY(i),a.getZ(i)*(1-f))
  }
  g.computeBoundingBox();g.computeBoundingSphere()
  return {name,g,span,poses:[]}
 }
 const west=section('West',-1),east=section('East',1),cap=section('Crown',0)
 const pose=new T.Object3D()
 function piece(part,x,y,z,w,h,d,yaw){
  const {span,poses}=part
  pose.position.set(x,y,z);pose.scale.set(w/span.x,h/span.y,d/span.z)
  pose.rotation.y=yaw;pose.updateMatrix()
  poses.push(pose.matrix.clone())
 }
 function outcrop(x,z,bottom,top,r,phase){
  const h=top-bottom,rot=phase*2.39996,wide=1.9+.12*cos(phase),depth=1.78+.14*sin(phase)
  const base=cos(phase*56)>0?west:east
  const lip=min(.56*h,r*(1.01+.24*sin(phase)))
  const layers=h>r*3.15&&r>9?2:1
  const seam=layers===1?bottom:bottom+h*(.29+.12*sin(phase))
  if(layers>1)piece(base===west?east:west,x,bottom,z,r*2.15,(seam-bottom+h*.23)/.82,r*2.06,rot+1.57)
  piece(base,x,seam,z,r*wide,(top-seam-lip*.50)/.88,r*depth,rot)
  piece(cap,x,top-lip,z,r*(1.24+.15*cos(phase)),lip,r*1.1,rot+.3*sin(phase))
 }
 // Distant ridges and the playable cliffs use the same sandstone.
 for(let i=-6;i<=6;i++)for(const side of [-1,1]){
  outcrop(i*60,side*(365+20*sin(i)),-9,64+28*cos(i*7+side),44,i+side*.63)
  outcrop(side*(341+15*cos(i)),i*55,-9,63+34*sin(i*8),39,i+side*.32)
 }
 const stoneCells=[],clip=new T.Frustum(),vp=new T.Matrix4()
 function placeStone(){
  for(const part of [west,east,cap]){
   const {g,poses}=part
   const cluster=new T.InstancedMesh(g,stone.material,poses.length)
   cluster.name='HY48_'+part.name
   const bounds=poses.map((m,i)=>{
    cluster.setMatrixAt(i,m)
    return g.boundingBox.clone().applyMatrix4(m).getBoundingSphere(new T.Sphere())
   })
   cluster.computeBoundingSphere()
   cluster.instanceMatrix.setUsage(T.DynamicDrawUsage)
   scene.add(cluster);stoneCells.push({cluster,poses,bounds})
  }
 }
 // Keep a margin outside the view so shadow casters stay visible on turns.
 function visibleStone(cam){
  if(cam)clip.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  for(const {cluster,poses,bounds} of stoneCells){
   let n=0
   for(let i=0;i<poses.length;i++){
    const b=bounds[i]
    if(cam){
     const dist=b.distanceToPoint(cam.position)
     if(dist>scene.fog.far+12)continue
     if(dist>40&&clip.planes.some(p=>p.distanceToPoint(b.center)<-b.radius-15))continue
    }
    cluster.setMatrixAt(n++,poses[i])
   }
   cluster.count=n;cluster.instanceMatrix.needsUpdate=true
  }
 }




 // Thin suspension cords do not survive voxel reduction. Anchor them to actual rim vertices.
 function rigBalloon(o,h){
  const positions=o.geometry.attributes.position
  const anchor=(angle,y,r)=>{
   const target=new T.Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r).multiplyScalar(h)
   const result=new T.Vector3(),p=new T.Vector3()
   let best=Infinity
   for(let i=0;i<positions.count;i++){
    p.fromBufferAttribute(positions,i)
    const e=p.distanceToSquared(target)
    if(e<best){best=e;result.copy(p)}
   }
   return result
  }
  const cords=new T.InstancedMesh(new T.CylinderGeometry(.0034*h,.0034*h,1,7),new T.MeshStandardMaterial({color:0x773621,roughness:.85}),8)
  cords.name='BasketTethers'
  const transform=new T.Object3D()
  for(let i=0;i<8;i++){
   const a=i*PI/4+PI/8,bottom=anchor(a,.17,.112),top=anchor(a,.355,.164)
   transform.position.lerpVectors(bottom,top,.5)
   transform.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),top.clone().sub(bottom).normalize())
   transform.scale.y=bottom.distanceTo(top)+h*.007
   transform.updateMatrix();cords.setMatrixAt(i,transform.matrix)
  }
  o.add(cords)
 }
 function place(id,x,y,z,yaw,w,h,d){
  if(!sources[id])return
  const {mesh:m,size}=sources[id],s=min(w/size.x,h/size.y,d/size.z)
  const o=m.clone();o.position.set(x,y,z);o.rotation.y=yaw;o.scale.setScalar(s);o.updateMatrix()
  if(id==='balloon'){
   const tint=[0xffffff,0xffdf9a,0xffaac1,0xfff4cd,0xfbd2a9][baskets.length]
   o.material=m.material.clone();o.material.color.setHex(tint)
   o.material.onBeforeCompile=m.material.onBeforeCompile
   o.material.customProgramCacheKey=m.material.customProgramCacheKey
   rigBalloon(o,size.y);scene.add(o);baskets.push([o,y]);return
  }
  ;(batches[id]??=[]).push(o.matrix.clone())
 }
 if(models.arch){
  const arch=models.arch.mesh.clone(),{size}=models.arch
  const a=at(73,-2.6)
  arch.position.copy(a.p);arch.position.y=a.p.y-13.1
  arch.rotation.y=a.yaw
  arch.scale.set(102/size.x,56/size.y,18/size.z)
  scene.add(arch)
  for(const side of [-1,1]){
   const p=at(73,side*31).p
   outcrop(p.x,p.z,-6,p.y+2,16,side);sites.push([p.x,p.z,16])
  }
 }
 for(const [q,u,h] of [[157,-33,36],[535,49,48],[1040,-55,60],[1550,36,42],[2238,-35,26]]){
  const p=at(q,u).p
  place('balloon',p.x,p.y+h,p.z,q,26,32,26)
 }
 for(const {a,b} of turns){
  let prior
  for(let q=a+1;q<b;q++){
   const k=this.spread(q)
   const row=[[-1.55,-.06,0xe99645],[-1.13,.19*k,0xffce72],[0,.29*k,0xf6a44f],[1.13,.19*k,0xffce72],[1.55,-.06,0xe99645]].map(([u,h,c])=>[...at(q,u*min(1,k*.45),h*min(1,k*.45)).p.toArray(),c])
   if(prior)for(let i=0;i<4;i++)surface([prior[i],row[i],row[i+1],prior[i+1]],1)
   prior=row
  }
  for(let j=-2;j<=2;j++){
   const q=(a+b)/2+j*10,p=at(q).p
   if(j%2)dressing.put(j<0?'desert-saguaro-cactus':'prickly-pear-cactus',p.clone().add(new T.Vector3(0,1.72,0)),j<0?6:3.75,q)
   else outcrop(p.x,p.z,p.y-1,p.y+8+4*cos(j),3.45,q)
  }
 }
 // Reserve clearings before the rock scatter. Local +Z is the front.
 for(const [q,d,kind] of [[37,1,0],[105,-1,1],[144,1,0],[188,1,1],[630,1,0],[667,1,0],[855,-1,1],[897,-1,0],[1060,1,0],[1270,-1,1],[1570,1,0],[1610,1,1],[1653,1,0],[2090,-1,0],[2132,-1,1],[2170,1,0],[2225,1,1]]){
  const {p,yaw}=at(q,24*d)
  if(!reserve(p.x,p.z,11.8))continue
  const face=yaw+d*PI/2+.09*sin(q)
  // Descent shoulders are above the valley floor. Seat the buildings on sandstone.

  const deck=p.y+.97
  const pad=[[-9,-9],[9,-9],[9,9],[-9,9]].map(([u,v])=>[p.x+cos(face)*u+sin(face)*v,deck,p.z-sin(face)*u+cos(face)*v,0xe69955])
  surface(pad.slice().reverse(),1)
  for(let j=0;j<4;j++){
   const a=pad[j],b=pad[(j+1)%4],base=v=>[v[0],-4,v[2],0xa0472b]
   surface([a,b,base(b),base(a)],1)
  }
  const loc=(u,v)=>new T.Vector3(p.x+cos(face)*u+sin(face)*v,deck-.04,p.z-sin(face)*u+cos(face)*v)
  dressing.put(kind?'wild-west-saloon':'desert-adobe-house',loc(0,-1.5),kind?13.6+sin(q):7.9+.53*cos(q),face,kind?0xffebc5:0xffeed2)
  for(const u of [-5,5])dressing.put('cartoon-cactus',loc(u,5.9),2.05,face+u*.06)
  if(!kind&&q!==667)dressing.put('cartoon-camel',loc(-1,6.72),4.5,face+.95)
 }
 for(const [q,d] of [[172,-1],[397,1],[605,-1],[894,1],[1210,1],[1478,-1],[1730,-1],[2130,1]]){
  const {p,yaw}=at(q,d*43)
  if(!reserve(p.x,p.z,20))continue
  // The wide skirt of this mesh must sit inside the broad part of the
  // sandstone, not on the narrow crown. Anchor the plinth below the lowest dune.
  const foot=p.y-5,bed=-7
  piece(cos(q)>0?west:east,p.x,bed,p.z,49,(foot+2.8-bed)/.88,48,yaw+.36)
  // Bank loose sand around the irregular bottom rim so it cannot overhang the cliff.
  let last
  for(let i=0;i<=32;i++){
   const a=i*TAU/32,t=.65*sin(3*a+q)+.35*cos(7*a-q)
   const row=[[0,foot+2.8,0xc56a38],[14+t,foot+3.9+t,0xe1914c],[18+t,foot+2.1+t*.75,0xe9964c],[19+t,foot-.5+t,0xc76639],[15+t,bed,0x9a4128]].map(([r,y,c])=>[p.x+cos(a)*r,y,p.z+sin(a)*r,c])
   if(last)for(let k=0;k<row.length-1;k++)surface([last[k],row[k],row[k+1],last[k+1]],.96+.04*t)
   last=row
  }
  // Break up the edge of the sand bank with partially buried rock shelves.
  for(let j=0;j<7;j++){
   const a=q+j*TAU/7,x=p.x+17*cos(a),z=p.z+17*sin(a)
   if(!safe(x,z,7.5)||cos(a*3)<-.73)continue
   const crest=foot+3.5+1.6*sin(4*a)
   piece(j%2?west:east,x,bed,z,12,(crest-bed)/.88,11,a)
   piece(cap,x,crest-3.5,z,10,4.6,9,a)
  }
  const anchor=p.clone();anchor.y=foot
  dressing.put('desert-rock-spire',anchor,43,yaw,0xffd899)
 }
 for(const {a,b,d} of turns){
  for(const [q,side] of [[a-44,-d],[a-19,d],[b+8,d]]){
   const {p,yaw}=at(q,side*11.85,-.15)
   dressing.put('wooden-arrow-signpost',p,4.5,yaw+PI+side*.25)
  }
 }
 const count=2*Math.ceil(L/62)
 for(let i=0;i<count;i++){
  let q=(i+.52)*L/count
  const side=i%2?1:-1
  if(turns.some(t=>abs(t.a-44-q)<4||abs(t.a-19-q)<4||abs(t.b+8-q)<4))q+=6
  const {p,yaw}=at(q,side*11.41,-.15)
  dressing.put('victorian-street-lamp',p,5.28,yaw,0xffe4bb)
  dressing.lamps.push(p.clone().add(new T.Vector3(0,4.23,0)))
 }
 for(let q=116;q<L-45;q+=18){
  const narrow=[450,953,1360,1810].some(x=>abs(q-x)<103)
  for(const side of [-1,1]){
   if(!narrow&&rnd()<.62)continue
   const p=at(q,side*(narrow?30+rnd()*8:42+rnd()*13)).p
   if(!reserve(p.x,p.z,14))continue
   const h=p.y+13+32*rnd()
   const radius=12+3*rnd()
   outcrop(p.x,p.z,-6,h,radius,q+side*.387)
   if(narrow){
    const root=at(q,side*22).p
    piece(cap,root.x,p.y-7,root.z,18,11+3*cos(q),15,q)
   }
   if(rnd()<.46){
    const angle=rnd()*TAU
    outcrop(p.x+cos(angle)*8,p.z+sin(angle)*8,-6,h*(.65+.27*sin(q)),radius*.76,q+.67)
   }
  }
 }

 for(let i=0;i<350;i++){
  const q=rnd()*L,d=i%2?1:-1,{p,yaw}=at(q,d*(15.5+rnd()*18))
  if(!reserve(p.x,p.z,6.1))continue
  const y=p.y-.52-rnd()*min(5,p.y)
  if(y>1.1){
   piece(cos(i)>0?east:west,p.x,-5,p.z,11,(y+4)/.88,11,i)
   piece(cap,p.x,y-4.1,p.z,10.5,5.1,10.3,i)
  }
  else piece(cap,p.x,y-4.1,p.z,11.5,5.1,10.3,i)
  if(i%3===0)outcrop(p.x,p.z,y-2,y+6+4*rnd(),3.6,q)
  else{

   const cactus=new T.Vector3(p.x,y-.15,p.z)
   dressing.put(i%2?'desert-saguaro-cactus':'prickly-pear-cactus',cactus,i%2?5.2+sin(q):3.3+.45*cos(q),yaw+q)
  }
  for(let j=0;j<3;j++){
   const a=j*2.1+i
   put('plant_bushDetailed',p.x+2.4*cos(a),y-.14,p.z+2.4*sin(a),2,1.46,2,a)
  }
 }
 for(let q=1;q<L;q+=3.1){
  const d=sin(17*q)>0?1:-1,{p}=at(q,11.49*d)
  if(q<10||q> L-10)continue
  if(Math.floor(q/3.1)%15===2&&![450,953,1360,1810].some(v=>abs(v-q)<58)&&!turns.some(t=>abs(q-t.a)<52||abs(q-t.b)<13)){
   const plant=at(q,13.68*d,-.18)
   dressing.put(q%2<1?'desert-saguaro-cactus':'prickly-pear-cactus',plant.p,q%2<1?4.5:2.8,plant.yaw+q)
  }
  const h=.42+.45*rnd()
  put('plant_bushDetailed',p.x,p.y-.12,p.z,h,h,h,q)
  for(let j=0;j<3;j++)put((j+Math.floor(q))%2?'flower_redB':'flower_yellowA',p.x+.39*cos(2*j),p.y,p.z+.42*sin(2*j),h*1.15,h*1.16,h*1.15,j+q)
 }
 placeStone()
 for(const [id,poses] of Object.entries(batches)){
  const {mesh:m}=sources[id],inst=new T.InstancedMesh(m.geometry,m.material,poses.length)
  poses.forEach((mat,i)=>inst.setMatrixAt(i,mat))
  inst.name=m.name;inst.computeBoundingSphere();scene.add(inst)
 }
 let prev
 for(let z=-630;z<=630;z+=15){
  const row=[]
  for(let x=-630;x<=630;x+=15)row.push([x,-3+.65*sin(x*.07+z*.04)+.45*cos(z*.09),z,0xe89753])
  if(prev)for(let i=0;i<row.length-1;i++)surface([prev[i],row[i],row[i+1],prev[i+1]],1)
  prev=row
 }

 finishCoast()
 // Reflective chevrons and landing lamps retain a cool outline in the orange landscape.
 const markers=[],helper=new T.Object3D(),lights=[]
 function marker(a,x,y,z,w,h,d,roll,c,lit=false){
  helper.position.set(x,y,z);helper.rotation.set(0,0,roll);helper.scale.set(w,h,d);helper.updateMatrix()
  const tr=new T.Matrix4().makeRotationY(a.yaw+PI).setPosition(a.p).multiply(helper.matrix)
  ;(lit?lights:markers).push([tr,c])
 }
 for(const [a,b,d] of [[405,511,-1],[914,1002,1],[1337,1421,-1],[1785,1870,1]])for(let j=a-9;j<b;j+=11){
  const pose=at(j,-d*10.14)
  marker(pose,0,2.63,0,3.65,2.18,.32,0,0x28254a)
  marker(pose,0,1.32,0,.21,3,.24,0,0x32243b)
  for(const x of [-.69,.69])for(const sign of [-1,1])marker(pose,x,2.65+sign*.36,.19,.37,1.15,.085,sign*d*.86,0xffe375,true)
  for(const v of [-1,1])marker(pose,0,2.63+v*.98,.19,3.62,.095,.07,0,0x64ffff,true)
 }
 for(const q of [570,1470])for(let i=0;i<7;i++)for(const d of [-1,1])marker(at(q+18+i*4,d*9.13),0,1.24,0,.18,1.36,.22,0,0x70ffff,true)
 for(const items of [markers,lights]){
  const lit=items===lights,obj=new T.InstancedMesh(new T.BoxGeometry(),lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial(),items.length)
  items.forEach(([mat,c],i)=>{obj.setMatrixAt(i,mat);obj.setColorAt(i,new T.Color(c).multiplyScalar(lit?1.65:1))})
  obj.name=lit?'CanyonReflectors':'CanyonSigns';scene.add(obj)
 }
 const dustGeo=new T.BufferGeometry()
 dustGeo.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:3*1700},rnd),3))
 const dust=new T.Points(dustGeo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{time:{value:0}},
  vertexShader:`uniform float time;varying float opacity;
  void main(){
   vec3 span=vec3(60.,21.,60.);
   vec3 offset=vec3(time*(3.+position.z*4.),.5*sin(time+position.x*31.),time*1.2);
   vec3 l=(fract(position+(offset-cameraPosition)/span)-.5)*span;
   vec4 v=viewMatrix*vec4(cameraPosition+l,1.);
   gl_Position=projectionMatrix*v;
   float x=abs(gl_Position.x)/max(1.,gl_Position.w);
   opacity=smoothstep(3.,9.,length(l))*(1.-smoothstep(17.,29.,length(l)))*(.09+.47*smoothstep(.15,.78,x));
   gl_PointSize=clamp((24.+position.y*99.)/max(1.,-v.z),1.,9.);
  }`,fragmentShader:`varying float opacity;
   void main(){gl_FragColor=vec4(1.,.79,.46,opacity*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`
 }))
 dust.name='CanyonWind';dust.frustumCulled=false;dust.visible=false;scene.add(dust)
 return {lamps:dressing.lamps,environment,models:Object.keys(models),counts:Object.fromEntries(Object.entries(batches).map(([id,list])=>[id,list.length])),
 weather(key){
  environment.night=key==='night';dressing.weather(environment.night)

  environment.storm=key==='wind'
  dust.visible=environment.storm
  sky.sand.value=dust.visible?1:0
  for(const m of windows)m.emissive.setScalar(key==='night'?1.82:.06)
 },
 visibleStone,
 tick(time,cam){
  visibleStone(cam)
  dust.material.uniforms.time.value=time
  for(const [o,y] of baskets){o.position.y=y+2.2*sin(time*.39+y);o.rotation.z=.039*cos(time*.48+y);o.material.emissive.setScalar(environment.night?1.55+.72*sin(time*1.6+y):.05)}
 }}
 }
}


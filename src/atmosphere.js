// Lighting and lens values for the three playable versions of Lighthouse Bay.
window.BayAtmosphere = function(host){
 const T=window.THREE,{scene,body,at,L,light,rimLight,studioLight}=host
 const profiles={
  sun:{rain:0,wet:0,cloud:44,beam:74,heat:0,flare:52,bloom:93,threshold:1.02,spread:.44,dirt:0,
    sky:0xfff5e3,floor:0x91b7dc,fill:1.48,key:0xffe4bf,power:2.62,rim:0xaddbff,rimPower:1,fog:0xd5e8f6,far:302},
  rain:{rain:83,wet:90,cloud:111,beam:0,heat:0,flare:0,bloom:76,threshold:1,spread:.46,dirt:0,
    sky:0xdfefff,floor:0x8399bf,fill:1.48,key:0xc4ddff,power:1.42,rim:0x92ccff,rimPower:.92,fog:0x96afc7,far:216},
  night:{rain:0,wet:96,cloud:0,beam:0,heat:0,flare:0,bloom:162,threshold:.79,spread:.61,dirt:0,
    sky:0x91adff,floor:0x655589,fill:.67,key:0x789df5,power:.71,rim:0x76eaff,rimPower:.84,fog:0x283862,far:226}
 }
 const ambient=scene.children.find(m=>m.isHemisphereLight)
 const sky=scene.getObjectByName('Panorama').material.uniforms
 const lamps=new T.Group();lamps.name='Night promenade';scene.add(lamps)
// Use linear HDR colours. The five-level Prism pass spreads highlights into the wet road.
 const {bridge,fork,merge,lanterns,panes}=host
 const pi=Math.PI,pose=new T.Object3D(),part=new T.Object3D(),batches=new Map()
 const warm=[5.3,2.86,.81],ice=[.22,2.38,4.85],rose=[4.8,.48,.29],brass=[.96,.48,.119],iron=[.09,.19,.32]
 const shapes={rod:new T.CylinderGeometry(.5,.5,1,10),roof:new T.CylinderGeometry(.11,.5,1,8),box:new T.BoxGeometry(),orb:new T.SphereGeometry(.5,10,7)}
 const solid=new T.MeshStandardMaterial({metalness:.32,roughness:.42}),lit=new T.MeshBasicMaterial()
 const mat=new T.Matrix4(),tmp=new T.Object3D(),pool=new T.PlaneGeometry(1,1)
 function anchor(p,yaw=0){pose.position.copy(p);pose.rotation.set(0,yaw,0);pose.updateMatrix()}
 function add(shape,color,x,y,z,w,h,d,roll=0){
  const hdr=Math.max(...color)>1,key=shape+Number(hdr)
  if(!batches.has(key))batches.set(key,{shape,hdr,entries:[]})
  part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.z=roll;part.updateMatrix()
  batches.get(key).entries.push([mat.multiplyMatrices(pose.matrix,part.matrix).clone(),new T.Color(...color)])
 }
 const count=2*Math.ceil(L/42),sources=[]
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96
 const pen=canvas.getContext('2d'),gradient=pen.createRadialGradient(48,48,0,48,48,48)
 for(const [a,c] of [[0,'#fffbe4'],[.19,'#ffcd78a6'],[.53,'#ff973642'],[1,'#ff9f3800']])gradient.addColorStop(a,c)
 pen.fillStyle=gradient;pen.fillRect(0,0,96,96)
 const glow=new T.CanvasTexture(canvas)
 const reflections=new T.InstancedMesh(pool,new T.MeshBasicMaterial({map:glow,depthWrite:false,blending:T.AdditiveBlending,transparent:true,opacity:.46}),count)
 for(let i=0;i<count;i++){
  const q=(i+.52)*L/count,side=i%2?1:-1
  const a=at(q,side*9.55),b=at(q,side*6.55,.087)
  anchor(a.p,a.yaw+(side<0?pi:0))
  // Fluted pedestal, enamel shaft, diagonal bracket and hanging marine lantern.
  add('rod',iron,0,.35,0,.52,1.22,.52)
  add('roof',iron,0,1.05,0,.52,.45,.52)
  add('rod',iron,0,3.04,0,.183,4.12,.183)
  for(const [y,r] of [[.28,.56],[.92,.56],[1.34,.25],[4.08,.26],[5,.29]])add('rod',brass,0,y,0,r,.11,r)
  add('orb',brass,0,5.27,0,.32,.4,.32)
  add('rod',iron,.77,4.91,0,.142,1.81,.142,pi/2)
  add('rod',iron,.49,4.51,0,.09,1.24,.09,-.87)
  add('rod',brass,1.46,4.68,0,.12,.52,.12)
  add('roof',iron,1.46,4.36,0,1.13,.36,1.13)
  add('rod',brass,1.46,4.19,0,1.14,.082,1.14)
  add('rod',warm,1.46,3.87,0,.655,.584,.655)
  for(let j=0;j<4;j++)add('rod',iron,1.46+.335*Math.cos(j*pi/2),3.87,.335*Math.sin(j*pi/2),.042,.62,.042)
  add('rod',iron,1.46,3.54,0,.82,.098,.82)
  add('orb',brass,1.46,3.42,0,.22,.21,.22)
  sources.push(new T.Vector3(1.46,3.83,0).applyMatrix4(pose.matrix))
  tmp.position.copy(b.p);tmp.rotation.set(-pi/2-Math.asin(b.f.y),b.yaw,0,'YXZ')
  tmp.scale.set(6.7,10.5,1);tmp.updateMatrix();reflections.setMatrixAt(i,tmp.matrix)
 }
 lamps.add(reflections)
 // Windows share their exact coordinates with the recessed panes built in bay.js.
 anchor(new T.Vector3())
 panes.forEach(([x,y,z,side],i)=>{
  if((i*37+Math.floor(y)*3)%11<3)return
  const c=[[2.32,1.29,.43],[1.38,.58,.19],[.46,1.25,1.64],[2.7,1.82,.79]][(i*7+Math.floor(x+110))%4]
  if(side)add('box',c,x+.038*side,y,z,.016,1.025,1.535)
  else add('box',c,x,y,z-.061,1.64,1.38,.016)
 })
 for(let j=0;j<17;j++){
  const x=(j-8)*12,z=112+2.7*Math.cos(j*.76)
  for(let i=-5;i<=5;i++)add('orb',i%4===0?ice:warm,x+i*.82,3.13,z-5.63,.135,.155,.135)
  for(const d of [-1,1])add('orb',warm,x+d*5.85,2.31,100.5,.255,.33,.255)
 }
 for(const q of [-57,-32,28,58,.45*L-18,.45*L+18]){
  const a=at(q);anchor(a.p,a.yaw)
  for(let j=-10;j<=10;j++)add('orb',[warm,ice,warm,rose][(j+12)%4],j*1.055,8.72+1.17*(j/10)**2,0,.198,.198,.198)
 }
 for(const q of [0,.45*L]){
  const a=at(q);anchor(a.p,a.yaw)
  for(const d of [-1,1]){
   add('box',ice,0,7.4+d*1.194,-.404,20,.097,.108)
   for(let i=0;i<5;i++)add('box',warm,d*(8.28+.4*i),7.4,-.44,.16,1.94,.1)
  }
 }
 for(let q=fork+3;q<merge-2;q+=3.6)for(const d of [-1,1]){
  const a=bridge(q,d*3.5,.807);anchor(a.p,a.yaw)
  add('box',q>merge-22?warm:ice,0,0,0,.174,.103,1.04)
 }
 // Bulbs rotate with the existing Ferris wheel.
 const wheel=scene.getObjectByName('WheelFrame').parent
 const bulbs=new T.InstancedMesh(shapes.orb,lit,192)
 wheel.add(bulbs)
 for(let i=0;i<192;i++){
  const angle=i*pi/48
  bulbs.setMatrixAt(i,mat.makeScale(.29,.29,.29).setPosition(14*Math.cos(angle),14*Math.sin(angle),i<96?1.48:-1.48))
  bulbs.setColorAt(i,new T.Color(...[rose,warm,ice,warm][Math.floor(i/6)%4]))
 }
 for(const [key,{shape,hdr,entries}] of batches){
  const batch=new T.InstancedMesh(shapes[shape],hdr?lit:solid,entries.length)
  batch.name='BayFixture_'+key
  entries.forEach(([matrix,c],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,c)})
  lamps.add(batch)
 }
 // Keep a fixed light count and fade the two closest lanterns in separate lanes.
 const local=[0,1].map(()=>new T.PointLight(0xffbc65,0,13,1.48))
 scene.add(...local)
 const beams=lanterns.map(sprite=>{
  const shaft=new T.Mesh(new T.CylinderGeometry(4.1,.32,65,24,1,true),new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:'varying float t;varying float edge;void main(){t=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);edge=abs(dot(normalMatrix*normal,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
   fragmentShader:'varying float t;varying float edge;void main(){gl_FragColor=vec4(1.,.82,.5,.29*edge*pow(clamp(1.-t,0.,1.),1.65));}'
  }))
  const pivot=new T.Group()
  pivot.position.copy(sprite.getWorldPosition(new T.Vector3()))
  shaft.rotation.z=-pi/2;shaft.position.x=32.5
  pivot.add(shaft);lamps.add(pivot)
  return pivot
 })
 function illuminate(state,night){
  bulbs.visible=night
  for(let k=0;k<2;k++){
   const lamp=local[k]
   lamp.intensity=0
   if(!night)continue
   let near=Infinity
   for(let j=k;j<count;j+=2){
    const r=state.center.distanceToSquared(sources[j])
    if(r<near){near=r;lamp.position.copy(sources[j])}
   }
   lamp.intensity=39*(1-T.MathUtils.smoothstep(Math.sqrt(near),10,19))
  }
  if(!night)return
  beams.forEach((beam,i)=>{beam.rotation.y=state.time*.46+pi*i;beam.rotation.z=-.067})
  lanterns.forEach(s=>{s.material.opacity=.96})
 }
 const front=new T.SpotLight(0xffebbb,110,23,.53,.62,1.36)
 front.position.set(0,1.32,2.2);front.target.position.set(0,-.35,12)
 body.add(front,front.target)
 const settings={},buttons=[...document.querySelectorAll('#atmosphere button')]
 let current='sun'
 function choose(key){
  if(!Object.hasOwn(profiles,key))return
  current=key;Object.assign(settings,profiles[key])
  const night=key==='night'
  sky.night.value=night?1:0
  lamps.visible=bulbs.visible=night
  ambient.color.setHex(settings.sky);ambient.groundColor.setHex(settings.floor);ambient.intensity=settings.fill
  light.color.setHex(settings.key);light.intensity=settings.power
  light.shadow.intensity=night?.35:key==='rain'?.27:.74
  rimLight.color.setHex(settings.rim);rimLight.intensity=settings.rimPower
  scene.background.setHex(settings.fog);scene.fog.color.setHex(settings.fog)
  studioLight.color.setHex(night?0xffd1ae:0xffefdf)
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.air===key))
  try{localStorage.setItem('bay35.air',key)}catch{}
 }
 for(const b of buttons)b.onclick=()=>{choose(b.dataset.air);b.blur()}
 let saved
 try{saved=localStorage.getItem('bay35.air')}catch{}
 choose(Object.hasOwn(profiles,saved)?saved:'sun')
 return {settings,apply(state){
  const night=current==='night'
  illuminate(state,night)
  scene.fog.far=settings.far+(state.menu?36:0)
  studioLight.intensity=night?(state.menu?1.55:.73):state.menu?.75:.25
  front.intensity=night&&!state.menu?110:0
 }}
}

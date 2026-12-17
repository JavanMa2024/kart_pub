// Lighting and lens values for the three playable versions of Lighthouse Bay.
window.BayAtmosphere = function(host){
 const T=window.THREE,{scene,body,at,L,light,rimLight,studioLight}=host
 const coast={
  sun:{rain:0,wet:0,cloud:44,beam:74,heat:0,flare:52,bloom:93,threshold:1.02,spread:.44,dirt:0,
    sky:0xfff5e3,floor:0x91b7dc,fill:1.48,key:0xffe4bf,power:2.62,rim:0xaddbff,rimPower:1,fog:0xd5e8f6,far:302},
  rain:{rain:83,wet:90,cloud:111,beam:0,heat:0,flare:0,bloom:76,threshold:1,spread:.46,dirt:0,
    sky:0xdfefff,floor:0x8399bf,fill:1.48,key:0xc4ddff,power:1.42,rim:0x92ccff,rimPower:.92,fog:0x96afc7,far:216},
  night:{rain:0,wet:96,cloud:0,beam:0,heat:0,flare:0,bloom:162,threshold:.79,spread:.61,dirt:0,
    sky:0x91adff,floor:0x655589,fill:.67,key:0x789df5,power:.71,rim:0x76eaff,rimPower:.84,fog:0x283862,far:226}
 }
 // Each course owns its weather keys, menu and optical response.
 const alpine={
  sun:{label:'雪原晴日',rain:0,wet:0,snow:0,cloud:22,beam:57,heat:0,flare:29,bloom:72,threshold:1.15,spread:.38,dirt:0,
   sky:0xe5f4ff,floor:0xb1cdf1,fill:1.16,key:0xffe9c2,power:2.54,rim:0xb3daff,rimPower:.86,fog:0xcddef1,far:373},
  snow:{label:'漫天飞雪',rain:0,wet:0,snow:1,cloud:0,beam:0,heat:0,flare:0,bloom:49,threshold:1.14,spread:.42,dirt:0,
   sky:0xe2edff,floor:0xb5cbe4,fill:1.66,key:0xcde2ff,power:.77,rim:0xc4dcff,rimPower:.55,fog:0xc2d4e5,far:181},
  night:{label:'雪后夜晚',rain:0,wet:0,snow:0,cloud:0,beam:0,heat:0,flare:0,bloom:117,threshold:.91,spread:.49,dirt:0,
   sky:0x97baff,floor:0x859fd7,fill:.76,key:0x98bdff,power:.69,rim:0x99daff,rimPower:.81,fog:0x354d79,far:295}
 }
 const desert={
  sun:{label:'金色落霞',rain:0,wet:0,cloud:25,beam:128,heat:6,flare:32,bloom:86,threshold:1.09,spread:.47,dirt:0,
   sky:0xffe3ce,floor:0xd99265,fill:1.26,key:0xffcf8c,power:2.94,rim:0xff996f,rimPower:1.08,fog:0xffbd8d,far:389},
  wind:{label:'峡谷风沙',rain:0,wet:0,cloud:0,beam:0,heat:0,flare:0,bloom:49,threshold:1.15,spread:.41,dirt:0,
   sky:0xffdfb5,floor:0xab6546,fill:1.24,key:0xffd2a1,power:1.06,rim:0xffc189,rimPower:.73,fog:0xda9454,far:225},
  night:{label:'荒原星夜',rain:0,wet:0,cloud:0,beam:0,heat:0,flare:0,bloom:124,threshold:.88,spread:.48,dirt:0,
   sky:0xb0b6ff,floor:0xab7387,fill:.78,key:0xc2c9ff,power:.85,rim:0x70bcff,rimPower:.92,fog:0x493e6d,far:306}
 }
 const environment=host.environment||{id:'bay35',weather:'coast',puddles:true}
 const profiles={coast,alpine,desert}[environment.weather]
 const storageKey=environment.id+'.air'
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
 const count=host.desert?.lamps?.length||2*Math.ceil(L/42),sources=[]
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
  if(host.desert?.lamps){sources.push(host.desert.lamps[i]);continue}
  if(environment.weather==='desert'){
   add('rod',iron,0,1.06,0,.28,2.18,.28)
   add('rod',brass,0,.27,0,.5,.55,.5)
   for(const y of [1.6,2.7])add('rod',iron,0,y,0,.55,.15,.55)
   add('rod',side>0?warm:ice,0,2.14,0,.39,.96,.39)
   sources.push(new T.Vector3(0,2.15,0).applyMatrix4(pose.matrix))
   continue
  }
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
 reflections.name='WetLampStreaks';if(environment.puddles)lamps.add(reflections)
 // Windows share their exact coordinates with the recessed panes built in bay.js.
 anchor(new T.Vector3())
 panes.forEach(([x,y,z,side],i)=>{
  if((i*37+Math.floor(y)*3)%11<3)return
  const c=[[2.32,1.29,.43],[1.38,.58,.19],[.46,1.25,1.64],[2.7,1.82,.79]][(i*7+Math.floor(x+110))%4]
  if(side)add('box',c,x+.038*side,y,z,.016,1.025,1.535)
  else add('box',c,x,y,z-.061,1.64,1.38,.016)
 })
 if(environment.puddles)for(let j=0;j<17;j++){
  const x=(j-8)*12,z=112+2.7*Math.cos(j*.76)
  for(let i=-5;i<=5;i++)add('orb',i%4===0?ice:warm,x+i*.82,3.13,z-5.63,.135,.155,.135)
  for(const d of [-1,1])add('orb',warm,x+d*5.85,2.31,100.5,.255,.33,.255)
 }
 if(environment.weather!=="desert")for(const q of [-57,-32,28,58,.45*L-18,.45*L+18]){
  const a=at(q);anchor(a.p,a.yaw)
  for(let j=-10;j<=10;j++)add('orb',[warm,ice,warm,rose][(j+12)%4],j*1.055,8.72+1.17*(j/10)**2,0,.198,.198,.198)
 }
 for(const q of [0,environment.weather==="desert"?L:.45*L]){
  const a=at(q);anchor(a.p,a.yaw)
  for(const d of [-1,1]){
   add('box',ice,0,7.4+d*1.194,-.404,20,.097,.108)
   for(let i=0;i<5;i++)add('box',warm,d*(8.28+.4*i),7.4,-.44,.16,1.94,.1)
  }
 }
 if(environment.puddles)for(let q=fork+3;q<merge-2;q+=3.6)for(const d of [-1,1]){
  const a=bridge(q,d*3.5,.807);anchor(a.p,a.yaw)
  add('box',q>merge-22?warm:ice,0,0,0,.174,.103,1.04)
 }
 // Bulbs rotate with the existing Ferris wheel.
 const wheel=scene.getObjectByName('WheelFrame')?.parent
 const bulbs=new T.InstancedMesh(shapes.orb,lit,192)
 wheel?.add(bulbs)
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
 const settings={puddles:environment.puddles},buttons=[...document.querySelectorAll('#atmosphere button')]
 const originalLight=light.position.clone()
 const sunsetDirection=new T.Vector3(.95,.23,-.21).normalize()
 if(host.desert)sky.skySun.value.copy(sunsetDirection)
 let current='sun'
 function choose(key){
  if(!Object.hasOwn(profiles,key))return
  current=key;Object.assign(settings,profiles[key])
  if(!environment.puddles){settings.rain=0;settings.wet=0}
  const night=key==='night'
  if(host.desert){
   const golden=key==='sun'
   light.position.copy(originalLight)
   if(golden)light.position.copy(sunsetDirection).multiplyScalar(560)
   Object.assign(light.shadow.camera,golden?
    {left:-400,right:400,bottom:-160,top:160,near:1,far:1120}:
    {left:-194,right:194,bottom:-160,top:160,near:1,far:510})
   light.shadow.camera.updateProjectionMatrix()
   light.shadow.needsUpdate=true
  }
  if(host.frost){
   light.position.copy(originalLight)
   if(key==='sun')light.position.set(.94,.255,.34).normalize().multiplyScalar(285)
   light.shadow.needsUpdate=true
  }
  sky.night.value=night?1:0
  lamps.visible=bulbs.visible=night
  if(sky.overcast)sky.overcast.value=settings.snow||0
  if(host.frost)host.frost.weather(key)
  host.desert?.weather(key)
  ambient.color.setHex(settings.sky);ambient.groundColor.setHex(settings.floor);ambient.intensity=settings.fill
  light.color.setHex(settings.key);light.intensity=settings.power
  light.shadow.intensity=night?.35:settings.snow?.17:key==='rain'?.27:.74
  rimLight.color.setHex(settings.rim);rimLight.intensity=settings.rimPower
  scene.background.setHex(settings.fog);scene.fog.color.setHex(settings.fog)
  studioLight.color.setHex(night?0xffd1ae:0xffefdf)
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.air===key))
  try{localStorage.setItem(storageKey,key)}catch{}
 }
 for(const b of buttons){
  if(profiles.snow&&b.dataset.air==='rain')b.dataset.air='snow'
  if(profiles.wind&&b.dataset.air==='rain'){
   b.dataset.air='wind'
   const svg=b.querySelector?.('svg')
   if(svg)svg.innerHTML='<path d="M2 8h12a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M3 16h10a3 3 0 1 1-3 3"/>'
  }
  const label=profiles[b.dataset.air]?.label
  if(label){
   b.setAttribute('aria-label',label)
   if(b.lastChild)b.lastChild.textContent=label
   if(b.dataset.air==='snow'){
    const svg=b.querySelector?.('svg')
    if(svg)svg.innerHTML='<path d="M12 2v20M3.34 7l17.32 10M3.34 17l17.32-10M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1"/>'
   }
  }
 }
 for(const b of buttons)b.onclick=()=>{choose(b.dataset.air);b.blur()}
 let saved
 try{saved=localStorage.getItem(storageKey)}catch{}
 choose(Object.hasOwn(profiles,saved)?saved:'sun')
 return {settings,apply(state){
  const night=current==='night'
  illuminate(state,night)
  if(host.desert)scene.fog.near=current==='wind'?43:current==='sun'?67:61
  scene.fog.far=settings.far+(state.menu?36:0)
  studioLight.intensity=night?(state.menu?1.55:.73):state.menu?.75:.25
  front.intensity=night&&!state.menu?110:0
 }}
}

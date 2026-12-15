// Offline fixed cockpit pose. Blend the neck into the helmet without a seam.
window.mountPilot=function(T,body){
 const [count,upper,lower,encoded]=window.pilotData
 const bytes=window.decodeGameData(encoded)
 window.pilotData=null
 const geo=new T.BufferGeometry()
 let offset=0
 function read(Type,n){const a=new Type(bytes.buffer,offset,n);offset+=n*4;return a}
 const pos=read(Float32Array,count*3),norm=read(Float32Array,count*3)
 geo.setAttribute('position',new T.BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.BufferAttribute(norm,3))
 geo.setAttribute('uv',new T.BufferAttribute(read(Float32Array,count*2),2))
 geo.setIndex(new T.BufferAttribute(read(Uint32Array,upper+lower),1))
 const url=URL.createObjectURL(new Blob([bytes.subarray(offset)],{type:'image/jpeg'}))
 const release=()=>URL.revokeObjectURL(url)
 const map=new T.TextureLoader().load(url,release,undefined,()=>{release();console.error('Pilot texture failed')})
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 geo.morphTargetsRelative=true
 geo.morphAttributes.position=[];geo.morphAttributes.normal=[]
 for(const sign of [-1,1]){
  const dp=new Float32Array(pos.length),dn=new Float32Array(pos.length)
  for(let i=0;i<pos.length;i+=3){
   const w=T.MathUtils.smoothstep(pos[i+1],1.55,1.73)
   const q=new T.Quaternion().setFromEuler(new T.Euler(0,sign*.14*w,sign*.085*w))
   for(const [a,d,h,z] of [[pos,dp,1.65,-.21],[norm,dn,0,0]]){
    const v=new T.Vector3(a[i],a[i+1]-h,a[i+2]-z)
    v.clone().applyQuaternion(q).sub(v).toArray(d,i)
   }
  }
  geo.morphAttributes.position.push(new T.BufferAttribute(dp,3))
  geo.morphAttributes.normal.push(new T.BufferAttribute(dn,3))
 }
 const pilot=new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:.64}))
 pilot.name='Ali';body.add(pilot)
 return angle=>{
  pilot.morphTargetInfluences[0]=Math.min(1,Math.max(0,-angle))
  pilot.morphTargetInfluences[1]=Math.min(1,Math.max(0,angle))
 }
}

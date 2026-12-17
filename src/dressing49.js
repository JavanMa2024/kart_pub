// CC0 sources and file hashes in licenses/Mint49.json. One shared geometry per independent asset.
window.dress49=function(T,scene,at,L){
 const groups=new Map(),pose=new T.Object3D(),frustum=new T.Frustum(),vp=new T.Matrix4()
 const lamps=[]
 for(const [id,b64] of Object.entries(window.mint49)){
  const m=window.readPackedMeshes(T,b64,true).meshes[0],g=m.geometry
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new T.Vector3()),c=g.boundingBox.getCenter(new T.Vector3())
  g.translate(-c.x,-g.boundingBox.min.y,-c.z);g.computeBoundingSphere()
  const mat=m.material
  mat.metalness=.05;mat.roughness=.9
  if(mat.normalMap)mat.normalScale.set(.64,.64)
  if(id==='victorian-street-lamp'){
   mat.emissiveMap=mat.map
   mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
     '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.12,0.35,diffuseColor.r);')
   }
   mat.customProgramCacheKey=()=>'lantern49'
  }
  groups.set(id,{id,g,mat,size,instances:[]})
 }
 window.mint49=null
 function put(id,p,h,yaw,tint=0xffffff){
  const group=groups.get(id),{g,size}=group
  pose.position.copy(p);pose.rotation.y=yaw
  pose.scale.setScalar(h/size.y);pose.updateMatrix()
  const matrix=pose.matrix.clone(),sphere=g.boundingSphere.clone().applyMatrix4(matrix)
  group.instances.push({matrix,sphere,color:new T.Color(tint)})
 }
 function finish(){
  for(const group of groups.values()){
   const {g,mat,instances,id}=group
   if(!instances.length)throw Error('Missing placement '+id)
   const m=group.mesh=new T.InstancedMesh(g,mat,instances.length)
   m.name='Mint49_'+id
   instances.forEach(({matrix,color},i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)})
   m.computeBoundingSphere();m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage)
   scene.add(m)
  }
 }
 function tick(cam){
  if(cam)frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  for(const {mesh:m,instances} of groups.values()){
   let n=0
   for(const {matrix,sphere:b,color} of instances){
    if(cam){
     const d=b.distanceToPoint(cam.position)
     if(d>scene.fog.far+8||d>26&&frustum.planes.some(p=>p.distanceToPoint(b.center)<-b.radius-6))continue
    }
    m.setMatrixAt(n,matrix);m.setColorAt(n++,color)
   }
   m.count=n;m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
  }
 }
 function weather(night){
  const lamp=groups.get('victorian-street-lamp')
  if(lamp)lamp.mat.emissive.setRGB(...(night?[6,3.2,.9]:[.23,.13,.03]))
 }
 return {put,finish,tick,weather,lamps,groups}
}

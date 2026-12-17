// HY landmark coordinates are Y-up, with the reference facade facing local +Z.
window.mountHarbor=function(T,scene,at,L,box,tube,gateOnly=false){
 const sources={},assets=window.harborAssets||{}
 for(const [id,encoded] of Object.entries(assets)){
  if(gateOnly&&!window.Canyon45?.active&&id!=='gate')continue
  const mesh=window.readPackedMeshes(T,encoded).meshes[0]
  delete assets[id]
  mesh.geometry.computeBoundingBox()
  const bounds=mesh.geometry.boundingBox,size=bounds.getSize(new T.Vector3())
  if(!Number.isFinite(size.length())||Math.min(size.x,size.y,size.z)<.001)continue
  const center=bounds.getCenter(new T.Vector3())
  mesh.geometry.translate(-center.x,-bounds.min.y,-center.z)
  mesh.geometry.computeBoundingSphere()
  mesh.name='Harbor_'+id
  sources[id]={mesh,size}
 }
 function place(id,parent,x,y,z,yaw,width,height,depth,stretch=false){
  if(!sources[id])return null
  const {mesh,size}=sources[id],item=mesh.clone()
  const k=Math.min(width/size.x,height/size.y,depth/size.z)
  item.scale.set(k,stretch?height/size.y:k,k)
  item.rotation.y=yaw;item.position.set(x,y,z)
  parent.add(item)
  return item
 }
 const {PI,cos,sin}=Math
 const skip=[]
 // The grandstand faces the approach to the line, with the stalls opposite.
 function deck(id,s,u,width,height,depth){
  if(!sources[id])return
  const {p,yaw}=at(s,u)
  skip.push([p.x,p.z,width*.5+3])
  box(null,0x244c67,p.x,p.y-2,p.z,width+1,4.6,depth+1,0,yaw+PI/2)
  box(null,0xffeab7,p.x,p.y+.4,p.z,width+1.25,.24,depth+1.25,0,yaw+PI/2)
  place(id,scene,p.x,p.y+.5,p.z,yaw+Math.sign(u)*PI/2,width,height,depth)
 }
 if(!window.Canyon45?.active){
 deck('stand',-29,-16,18,9,8)
 deck('stand',-50,-16,18,9,8)
 for(const s of [-47,-37,-27])deck('stall',s,14.6,7,5.5,5.6)
 for(const [x,z,r] of [[96,37,6],[112,24,7],[118,44,5],[-118,46,6],[-134,34,7],[-139,50,5]]){
  place('reef',scene,x,-3.36,z,x*.17,r,4.3,r)
 }
 }
 // Keep real geometry near the camera and cheap scenery on distant islands.
 function palm(i,x,y,z){
  return place('palm',scene,x,y,z,i*.73,7.9+1.4*sin(i*2.1),9,8.9)
 }
 function gate(g,start){
  if(!sources.gate)return false
  for(const d of [-1,1]){
   place('gate',g,d*10.6,-.35,0,start?PI:0,2.6,8.8,2.9,true)
   box(g,0x17395f,d*10.6,8.38,0,2.68,.48,2.53)
   box(g,0xffbc32,d*10.6,8.7,0,2.36,.2,2.26)
  }
  return true
 }
 const boats=[]
 function boat(i,x,z){
  if(!sources.sail)return false
  const m=place('sail',scene,x,-3.21,z,.35*sin(i),7.6,9,5.2)
  boats.push(m)
  return true
 }
 function update(t){
  boats.forEach((m,i)=>{m.position.y=-3.21+.088*sin(t*1.35+i);m.rotation.z=.036*cos(t+i)})
 }
 return {sources,place,palm,boat,gate,update,occupied:p=>skip.some(([x,z,r])=>Math.hypot(x-p.x,z-p.z)<r)}
}


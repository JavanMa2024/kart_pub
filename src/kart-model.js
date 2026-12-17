window.decodeGameData=function(encoded){
 if(encoded instanceof Uint8Array)return encoded
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded)
 const text=atob(encoded),bytes=new Uint8Array(text.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=text.charCodeAt(i)
 return bytes
}
// Offline reader for our packed single-material GLB primitives.
window.readPackedMeshes=function(T,encoded,deriveTangents=false){
 const bytes=window.decodeGameData(encoded),view=new DataView(bytes.buffer)
 const end=20+view.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))
 function attr(i,size){
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
  return new T.BufferAttribute(new Type(bytes.buffer,end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*size),size)
 }
 const meshes=doc.meshes.map(m=>{
  const p=m.primitives[0],geom=new T.BufferGeometry(),mat=doc.materials[p.material].pbrMetallicRoughness
  geom.setAttribute('position',attr(p.attributes.POSITION,3))
  geom.setAttribute('normal',attr(p.attributes.NORMAL,3))
  geom.setAttribute('uv',attr(p.attributes.TEXCOORD_0,2))
  geom.setIndex(attr(p.indices,1))

  function tex(ref,color=false){
   const im=doc.images[doc.textures[ref.index].source],v=doc.bufferViews[im.bufferView],start=end+8+(v.byteOffset||0)
   const url=URL.createObjectURL(new Blob([bytes.subarray(start,start+v.byteLength)],{type:im.mimeType}))
   const release=()=>URL.revokeObjectURL(url)
   const map=new T.TextureLoader().load(url,release,undefined,()=>{release();console.error('Packed texture failed')})
   map.flipY=false;if(color)map.colorSpace=T.SRGBColorSpace;map.anisotropy=color?4:2
   return map
  }
  const opts={map:tex(mat.baseColorTexture,true),roughness:mat.roughnessFactor??1,metalness:mat.metallicFactor??1}
  if((deriveTangents||p.attributes.TANGENT!=null)&&doc.materials[p.material].normalTexture){
   if(p.attributes.TANGENT!=null)geom.setAttribute('tangent',attr(p.attributes.TANGENT,4))
   opts.normalMap=tex(doc.materials[p.material].normalTexture)
   if(mat.metallicRoughnessTexture)opts.metalnessMap=opts.roughnessMap=tex(mat.metallicRoughnessTexture)
  }
  return new T.Mesh(geom,new T.MeshStandardMaterial(opts))
 })
 return {doc,meshes}
}
window.mountKart=function(T,body,wheels){
 const {doc,meshes}=window.readPackedMeshes(T,window.kartBytes)
 for(const n of doc.nodes){
  const part=new T.Group();part.name=n.name;body.add(part)
  if(n.translation)part.position.fromArray(n.translation)
  if(n.name.startsWith('Wheel_'))wheels.push(part)
  const mesh=meshes[n.mesh].clone()
  if(n.rotation)mesh.quaternion.fromArray(n.rotation)
  if(n.scale)mesh.scale.fromArray(n.scale)
  part.add(mesh)
 }
}

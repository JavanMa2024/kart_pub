/* Fixed-seed coastal scenery. All static props use the track's instance batches. */
window.buildBay=function({frost=false,panes=[],headland,island,finishCoast,harbor,T,scene,at,L,box,mesh,tube,low,rnd,white,dark,gold,orange,aqua}){
 const canyon=window.Canyon45?.active
 const {PI:pi,sin,cos,abs}=Math
﻿ const panorama=new T.TextureLoader().load(window.routeKit.sky,()=>{})
 panorama.colorSpace=T.SRGBColorSpace;panorama.wrapS=T.RepeatWrapping
 const sky=new T.Mesh(new T.SphereGeometry(490,72,48),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{sunset:{value:canyon?1:0},sand:{value:0},overcast:{value:0},night:{value:0},cloudMap:{value:panorama},skySun:{value:new T.Vector3(.77,.39,.57)}},
 vertexShader:`
 varying vec2 st; varying vec3 eyeRay;
 void main(){st=uv;eyeRay=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 uniform float sunset,sand;uniform float overcast; uniform sampler2D cloudMap; uniform vec3 skySun; uniform float night;
 varying vec2 st; varying vec3 eyeRay;
 void main(){
 float y=max(0.,st.y-.5);
 vec3 photo=texture2D(cloudMap,vec2(st.x,.553+.865*y)).rgb;
 float light=smoothstep(.42,.94,photo.r);
 vec3 blue=mix(vec3(.18,.66,1.),vec3(.035,.3,.89),smoothstep(.0,.25,y));
 vec3 cloud=mix(blue,vec3(1.,.99,.955),light);
 vec3 rgb=mix(vec3(.65,.91,1.),mix(cloud,photo,.32),smoothstep(.0,.061,y));
 float sunDot=max(0.,dot(normalize(eyeRay),normalize(skySun)));
 rgb=mix(vec3(.68,.814,.926),rgb,smoothstep(.0,.056,y));
 rgb+=vec3(1.,.74,.38)*( .24*pow(sunDot,12.)+.68*pow(sunDot,180.)+1.4*pow(sunDot,3200.));
 if(sunset>.5){
   float high=smoothstep(0.,.31,y);
   vec3 dusk=mix(vec3(1.,.48,.236),vec3(.18,.34,.74),high);
   rgb=mix(dusk,vec3(1.,.77,.56),light*.7);
   float sun=clamp(dot(normalize(eyeRay),normalize(skySun)),0.,1.);
   float disc=smoothstep(.9983,.9989,sun);
   float glow=sand>.5 ? .41*pow(sun,28.)+1.91*disc : .36*pow(sun,28.)+.72*pow(sun,250.)+2.6*disc;
   rgb+=vec3(1.,.62,.25)*glow;
   rgb=mix(rgb,mix(vec3(.91,.551,.283),vec3(.54,.395,.324),high),sand*.87);
 }
 if(overcast>.5){
   float layer=smoothstep(.013,.23,y);
   rgb=mix(vec3(.54,.658,.783),mix(vec3(.28,.375,.51),vec3(.69,.78,.88),light),layer);
 }
 if(night>.5){
   vec3 viewRay=normalize(eyeRay);
   float skyHeight=smoothstep(.0,.45,viewRay.y);
   rgb=mix(vec3(.058,.087,.21),vec3(.004,.008,.048),skyHeight);
   rgb+=vec3(.055,.032,.105)*light*(.45+.55*skyHeight);
   float lunar=clamp(dot(viewRay,normalize(vec3(.64,.32,.7))),0.,1.);
   rgb+=vec3(.48,.68,1.)*(pow(lunar,58.)*.36+smoothstep(.9985,.9989,lunar)*2.4);
   vec2 grid=st*vec2(640.,320.);
   float star=fract(sin(dot(floor(grid),vec2(57.17,133.31)))*43758.545);
   rgb+=vec3(.73,.86,1.)*smoothstep(.989,1.,star)*(1.-smoothstep(.0,.21,length(fract(grid)-.5)))*skyHeight;
 }
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
 }`}))
 sky.name='Panorama'


 sky.renderOrder=-2;scene.add(sky)
 if(canyon)return cam=>sky.position.copy(cam.position)
 const sea=new T.Mesh(new T.PlaneGeometry(950,950),frost?window.Frost40.environment.lakeMaterial(T):new T.ShaderMaterial({
 uniforms:{night:sky.material.uniforms.night,time:{value:0},skySun:sky.material.uniforms.skySun},vertexShader:`
 varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
 `,fragmentShader:`
 uniform float time; uniform vec3 skySun; uniform float night;
 varying vec3 world;
 void main(){
 vec2 p=world.xz;
 float d=distance(cameraPosition,world);
 float h=sin(p.y*2.3+sin(p.x*.54+time)+time*1.9)+sin(p.x*1.34+p.y*3.1-time);
 float swell=sin(p.x*.26+p.y*.47+time*.75+sin(p.y*.36));
 h+=.32*swell;
 vec3 c=mix(vec3(.005,.67,.65),vec3(.005,.29,.69),smoothstep(10.,95.,d));
 c+=vec3(.012,.04,.035)*swell;
 vec3 sight=normalize(cameraPosition-world);
 vec3 n=normalize(vec3(.087*sin(p.x*1.55+time*1.47+swell),1.,.12*cos(p.y*2.25-time+h*.45)));
 float spec=pow(max(0.,dot(reflect(-sight,n),normalize(skySun))),65.);
 float fresnel=pow(1.-max(sight.y,0.),4.);
 c=mix(c,vec3(.12,.61,.88),.37*fresnel);
 c+=vec3(1.,.95,.72)*spec*(1.-smoothstep(40.,105.,d));
 c+=vec3(.55,.64,.62)*smoothstep(1.65,1.99,h)*(1.-smoothstep(35.,110.,d));
 gl_FragColor=vec4(mix(c*mix(vec3(1.),vec3(.09,.115,.28),night),mix(vec3(.68,.814,.926),vec3(.043,.062,.15),night),smoothstep(100.,245.,d)),1.);
 #include <colorspace_fragment>
 }`}))

 if(frost){
  sea.name='GlacierLake'
  sea.receiveShadow=true
 }
 sea.rotation.x=-pi/2;sea.position.y=-2.8;scene.add(sea)
﻿ if(frost)return (cam,t)=>{sky.rotation.y=1.4+t*.00065;sky.position.copy(cam.position)}

 // The houses sit on a shared waterfront promenade. Each bay is recessed.
 const trim=0xfff0d4,navy=0x215575,slate=0x347fa1
 const bevel=new T.BoxGeometry(1,1,1,3,3,3)
 const attr=bevel.attributes.position,norm=bevel.attributes.normal
 for(let i=0;i<attr.count;i++){
  const q=new T.Vector3().fromBufferAttribute(attr,i),c=q.clone()
  for(const k of ['x','y','z'])c[k]=Math.sign(c[k])*(abs(c[k])>.4?.5:.43)
  const core=c.clone().clampScalar(-.43,.43),n=c.sub(core).normalize()
  core.addScaledVector(n,.07);attr.setXYZ(i,...core.toArray());norm.setXYZ(i,...n.toArray())
 }
 function rounded(c,x,y,z,w,h,d,a=0,b=0,f=0){return mesh(null,bevel,c,x,y,z,w,h,d,a,b,f)}
 const roofs=[0xe85f32,0x1b9d9a,0xf69732,0x247fba,0xe85340]
 const darkWood=0x9c5738
 for(let i=0;i<17;i++){
  const x=(i-8)*12,z=112+2.7*cos(i*.76),t=roofs[i%5],wall=[0xffdfac,0xfff4df,0xffcb98,0xffedc7][i%4],levels=[2,3,2,2,3][i%5],h=levels*3.48+.78
  box(null,0xbc835c,x,-1.7,113,12.03,4.75,25)
  box(null,0xffda92,x,.66,113,12.04,.34,25.5)
  for(let j=-2;j<=2;j++){
   box(null,0xe5ad75,x+2.4*j,-.68,100.32,2.37,2.62,.65)
   rounded(trim,x+2.4*j,.73,100.14,2.39,.34,1.03)
  }
  for(const d of [-1,1]){
   tube(null,navy,x+5.85*d,.9,100.5,.14,2.35,.14)
   tube(null,gold,x+5.85*d,2.11,100.5,.19,.16,.19)
  }
  box(null,navy,x,1.85,100.5,11.75,.085,.085)
  box(null,navy,x,1.38,100.5,11.75,.075,.075)
  rounded(wall,x,.82+h/2,z,9,h,7.8)
  box(null,wall,x,.82+h/2,z,8.84,h,7.72)
  for(let level=0;level<levels;level++){
   const y=2.53+3.48*level
   rounded(trim,x,y-1.55,z,9.45,.39,8.45)
   for(const d of [-1,1]){
    for(const dz of [-1.67,1.67]){
     const X=x+4.5*d,Z=z+dz
     box(null,trim,X,y,Z,.24,2.3,2.06)
     box(null,navy,X+.14*d,y,Z,.11,1.98,1.73)
     box(null,slate,X+.206*d,y+.36,Z,.06,1.07,1.59);panes.push([X+.206*d,y+.36,Z,d])
     box(null,trim,X+.25*d,y,Z,.09,2,.1)
     box(null,trim,X+.25*d,y+.15,Z,.09,.1,1.78)
     rounded(t,X+.3*d,y-1.12,Z,.65,.22,2.28)
    }
   }
   for(let j=-1;j<=1;j++){
    const X=x+2.86*j,Z=z-3.91,door=!level&&!j
    rounded(wall,X-1.3,y,Z, .36,3.16,.81)
    box(null,trim,X,y,Z,2.22,2.89,.28)
    box(null,door?t:navy,X,y,Z-.18,1.93,2.63,.15)
    box(null,door?navy:slate,X,y+.41,Z-.27,1.7,1.43,.1);panes.push([X,y+.41,Z-.27,0])
    box(null,trim,X,y+.39,Z-.37,.115,1.62,.15)
    box(null,trim,X,y-.32,Z-.37,1.96,.12,.16)
    if(door){
     rounded(darkWood,X+.64,y-.56,Z-.43,.16,.35,.13)
     for(let k=0;k<3;k++)box(null,trim,X,.88+.1*k,Z-1.05+.32*k,2.44,.14,.76)
    }else if(level){
     rounded(trim,X,y-1.24,Z-.6,2.53,.24,1.48)
     for(let k=-2;k<=2;k++)box(null,navy,X+.48*k,y-.69,Z-1.21,.071,1,.082)
     rounded(t,X,y-.19,Z-1.21,2.38,.16,.2)
     for(const side of [-1,1])box(null,t,X+side*1.11,y-.2,Z-.72,.14,.15,1)
     if((i+j+level)%3===0){
      rounded(0xcf643c,X,y-.51,Z-1.42,1.8,.49,.45)
      for(let k=-2;k<=2;k++)mesh(null,low,k%2?0xffbd21:0x78c745,X+k*.31,y-.21,Z-1.41,.28,.29,.24)
     }
    }
    if(!level)for(let k=-3;k<=3;k++){
     rounded(k%2?t:trim,X+k*.397,y+1.23,Z-.86,.405,.16,1.67,-.36)
     rounded(k%2?t:trim,X+k*.397,y+.83,Z-1.63,.401,.38,.17)
    }
   }
   rounded(wall,x+4.22,y,z-3.91,.36,3.16,.81)
  }

  // Raised shutters and three styles of roofline.
  if(i%3!==1)for(const side of [-1,1])for(const f of [-1,1]){
   const X=x+side*2.86+f*1.13
   rounded(t,X,6.12,z-4.32,.39,2.42,.18)
   for(let j=0;j<7;j++)box(null,trim,X,5.28+j*.28,z-4.43,.31,.05,.045)
  }
  const e=h+.84
  rounded(trim,x,e,z,9.78,.46,8.76)
  for(const d of [-1,1]){
   rounded(t,x,e+1.1,z+2.27*d,10.23,.37,5.19,.42*d)
   for(let j=-8;j<=8;j++)rounded(t,x+.587*j,e+1.285,z+2.27*d,.16,.14,5.2,.42*d)
   for(const f of [-1,1])rounded(trim,x+4.99*f,e+1.09,z+2.27*d,.24,.49,5.22,.42*d)
  }
  for(let k=0;k<8;k++)box(null,wall,x,e+.12+.24*k,z,8.98,.27,8.56-k*1.07)
  rounded(t,x,e+2.24,z,10.38,.4,.48)

  if(i%4===1){
   rounded(trim,x,e+1.52,z-2.6,3.08,2.89,2.8)
   rounded(t,x,e+3.03,z-2.6,3.45,.43,3.11)
   mesh(null,new T.ConeGeometry(2.43,1.88,4),t,x,e+4.11,z-2.6,1,1,1,0,pi/4)
   tube(null,navy,x,e+1.7,z-4.04,1.04,.23,1.04,pi/2)
   tube(null,trim,x,e+1.7,z-4.19,.84,.12,.84,pi/2)
   box(null,navy,x,e+1.95,z-4.29,.11,.62,.09)
   box(null,navy,x+.22,e+1.6,z-4.29,.55,.1,.09,0,0,-.42)
  }else if(i%4===2)for(const dx of [-2.62,0,2.62]){
   rounded(trim,x+dx,e+1.08,z-3.13,1.7,1.74,1.75)
   rounded(navy,x+dx,e+1.14,z-4.04,1.13,1.19,.14)
   rounded(t,x+dx,e+2.01,z-3.19,2.04,.34,2.2,-.16)
  }
  rounded(trim,x+3,e+2.33,z+1,1.04,2.31,1.06)
  rounded(t,x+3,e+3.48,z+1,1.34,.38,1.39)
  if(i%2===0)harbor.palm(i+81,x+5.5,.8,104)
 }
 // Profiled headlands with ledges, seams and rounded grassy crowns.

 for(let i=0;i<19;i++){
  const a=i*2*pi/19+.08*rnd()
  if(i%5===2||i===0)continue
  let x=260*sin(a),z=218*cos(a),h=20+38*rnd(),r=32+14*rnd()
  for(let j=0;j<(i%3===1?1:2);j++)headland(x+cos(a)*j*r*.84,z-sin(a)*j*r*.84,r*(1-.14*j),h*(1-.14*j),i+j*.72)
 }
 for(let i=0;i<9;i++)harbor.boat(i,-42+10*i,12+19*sin(i*2.1))
 finishCoast()
 for(let i=0;i<74;i++){
  const s=i*L/74,here=at(s),turn=at(s+22).f.dot(here.r)
  if(abs(turn)>.39){
   const d=Math.sign(turn),{p,yaw}=at(s+10,-d*10.45,2.05)
   const y=yaw+d*.52
   box(null,dark,p.x,p.y,p.z,3,1.9,.26,0,y)
   tube(null,dark,p.x,p.y-1,p.z,.1,2,.1)
   for(let i=-3;i<=3;i++)for(let k=-1;k<=1;k++){
    if((i+k)%2)continue
    box(null,k===0?gold:white,p.x+.4*i*cos(y)+.15*sin(y),p.y+k*.42,p.z-.4*i*sin(y)+.15*cos(y),.399,.42,.046,0,y)
   }
   for(const j of [-1,1])for(const k of [-1,1]){
    const u=j*.66
    box(null,gold,p.x-u*cos(y)-.17*sin(y),p.y+k*.32,p.z+u*sin(y)-.17*cos(y),.96,.31,.11,0,y,k*d*.78)
   }
  }else if(i%2===0){
   for(const d of [-1,1]){
    if(s<61||s>L-65)continue
    const {p,yaw}=at(s,d*10.2)
    tube(null,white,p.x,p.y+2.55,p.z,.064,5.2,.064)
    box(null,i%4?orange:aqua,p.x,p.y+4,p.z,.085,2.1,1.16,0,yaw+.56)
    box(null,white,p.x,p.y+3.55,p.z,.092,.23,1.18,0,yaw+.56)
   }
  }
 }
 return (cam,t)=>{sky.rotation.y=1.4+t*.00065;sky.position.copy(cam.position);sea.material.uniforms.time.value=t}
}


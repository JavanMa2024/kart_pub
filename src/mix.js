// Lighthouse Bay • offline audio. Build seamless firing cycles once per context.
window.makeBayAudio=function(c){
 const now=()=>c.currentTime,clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v))
 const master=c.createGain(),lim=c.createDynamicsCompressor(),bed=c.createGain()
 lim.threshold.value=-12;lim.ratio.value=4;lim.attack.value=.004;lim.release.value=.14
 master.gain.value=.82;bed.connect(master);master.connect(lim).connect(c.destination)
 const score=window.makeScore38?.(c,master)
 let seed=1837
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function buffer(n,fill){
  const b=c.createBuffer(1,n,24000),a=b.getChannelData(0)
  for(let i=0;i<n;i++)a[i]=fill(i)
  return b
 }
 const noise=buffer(48000,()=>2*rand()-1)

 // Decode once locally. Different exhaust roll-offs for the three karts.
 const {rate,pcm}=window.BayMotor37,raw=atob(pcm)
 const samples=new DataView(Uint8Array.from(raw,ch=>ch.charCodeAt(0)).buffer)
 function engine(id){
  const b=c.createBuffer(1,raw.length/2,rate),a=b.getChannelData(0)
  const k=1-Math.exp(-2*Math.PI*[840,1280,540][id]/rate)
  let y=0
  for(let i=-256;i<a.length;i++){
   y+=k*(samples.getInt16(2*((i+a.length)%a.length),true)/32768-y)
   if(i>=0)a[i]=y
  }
  return b
 }
 const motors=[0,1,2].map(engine)
 function voice(src,bus,pan=0,q=1){
  const g=c.createGain(),o=typeof src==='string'?c.createOscillator():c.createBufferSource()
  let pitch
  if(typeof src==='string'){o.type=src;pitch=o.frequency;o.connect(g)}
  else if(src===noise){
   const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=q;pitch=f.frequency;o.buffer=noise;o.connect(f).connect(g)
  }else{o.buffer=src;pitch=o.playbackRate;o.connect(g)}
  g.gain.value=0
  const p=c.createStereoPanner?.()
  if(p){p.pan.value=pan;g.connect(p).connect(bus)}else g.connect(bus)
  return {o,pitch,g:g.gain,pan:p?.pan}
 }
 const loops=[]
 function loop(src,q){
  const a=voice(src,bed,0,q);loops.push(a)
  if(a.o.buffer)a.o.loop=true
  a.pitch.value=src===noise?800:1
  a.o.start(0,a.o.buffer?rand()*.4:0)
  return (v,f,p=0,t=.045)=>{
   a.g.setTargetAtTime(v,now(),t);a.pitch.setTargetAtTime(f,now(),t)
   a.pan?.setTargetAtTime(clamp(p,-1,1),now(),.045)
  }
 }
 const engines=motors.map(b=>loop(b)),rivals=[loop(motors[1]),loop(motors[2])]
 const road=loop(noise,.72),wind=loop(noise,.48),intake=loop(noise,1.6),rubber=loop(noise,4),squeal=loop(noise,7),jet=loop(noise,1.18)
 const playing=new Set(),last=new Map()
 let quiet=false,boosting=false,gear=0,previous='',ready=false
 function fx(f,end,d,v,type='sine',delay=0,pan=0,attack=.006){
  if(!v||playing.size>=48)return
  const {o,g,pitch}=voice(type,master,pan),t=now()+delay
  pitch.setValueAtTime(f,t);pitch.exponentialRampToValueAtTime(end,t+d)
  g.setValueAtTime(0,t);g.linearRampToValueAtTime(v,t+attack);g.exponentialRampToValueAtTime(.0001,t+d)
  playing.add(o);o.onended=()=>playing.delete(o);o.start(t,type===noise?rand():0);o.stop(t+d+.01)
 }
 function bell(notes,v=.092,step=.073,length=.39){
  notes.forEach((f,i)=>{
   fx(f*1.008,f,length,v*.72,'sine',i*step)
   fx(f*2.01,f*2,length*.47,v*.11,'sine',i*step)
  })
 }
 function air(a,b,d,v,t=0,p=0){fx(a,b,d,v,noise,t,p,Math.min(.065,d*.16))}
 function thud(v,p=0,t=0){fx(164,48,.24,v,'triangle',t,p);air(510,125,.19,v*1.3,t,p)}
 function duck(){
  score?.duck()
  bed.gain.cancelScheduledValues(now());bed.gain.setTargetAtTime(.48,now(),.012);bed.gain.setTargetAtTime(1,now()+.14,.105)
 }

 // Turbulent exhaust with a transient pressure wave and two staggered outlets.
 let low=0,body=0,flutter=0
 const plume=buffer(24000,i=>{
  low+=.027*(2*rand()-1-low)
  body+=.31*(2*rand()-1-body)
  flutter+=.003*(2*rand()-1-flutter)
  return (.96*low+.37*body)*(.86+2*flutter)*Math.min(1,i/180,(24000-i)/650)
 })
 function ignite(power,pan=0){
  score?.duck()
  fx(136,51,.18,.076*power,'sine',0,pan,.009)
  fx(.78,1.36,.58*power,.31*power,plume,0,pan-.32,.026)
  fx(.7,1.17,.69*power,.24*power,plume,.035,pan+.32,.058)
  air(390,1250,.29*power,.074*power,.017,pan)
 }
 function play(k,x=1,p=0){
  if(quiet)return
  const gap=({wall:.27,bump:.22,ui:.065,jet:.23,charge:.45,shift:.22})[k]??.04
  if(now()-(last.get(k)??-5)<gap)return
  last.set(k,now())
  if(['finish','lamp','alert','gift','lap','reflect','hurt','lock'].includes(k))duck()
  switch(k){
   case 'ui':fx(650,890,.078,.054);air(2600,1200,.048,.064);break
   case 'lamp':bell(x===3?[988,1976]:[494],.145,.036,x===3?.55:.21);break
   case 'perfect':ignite(.76);bell([784,1175,1568]);break
   case 'shift':air(340,145,.11,.034);fx(108,66,.095,.026);break
   case 'mini':ignite(.52,p*.5);break
   case 'nitro':ignite(1);break
   case 'jet':ignite(.73);break
   case 'pad':ignite(.68);break
   case 'draft':air(340,1470,.42,.18,0,-.76);air(1470,780,.35,.19,.116,.76);break
   case 'charge':bell([1047,1568],.064);break
   case 'ring':bell([988,1480,1976],.105,.04);break
   case 'gift':air(1150,3000,.18,.095);fx(316,800,.11,.103);bell([[659,831,988],[740,587,880],[784,1175,1568]][x],.115);break
   case 'convert':bell([1319,1047],.075);break
   case 'energy':bell([523,784,1047]);break
   case 'pulse':fx(1440,175,.35,.127,'triangle');air(1900,280,.33,.165);break
   case 'cast':fx(245,1140,.21,.14);fx(445,1760,.15,.07,'sine',.057);air(860,2400,.23,.13);break
   case 'hit':fx(1020,220,.115,.125);air(1600,330,.19,.185);bell([784,1175],.062);break
   case 'hurt':thud(.19);fx(520,106,.38,.106,'triangle');break
   case 'alert':bell([740,622],.095,.12,.17);break
   case 'lock':bell([932,932],.105,.089,.115);break
   case 'evade':air(1500,410,.265,.185,0,p);break
   case 'shield':fx(310,1175,.4,.117);bell([587,880,1175],.072);break
   case 'reflect':air(4500,800,.26,.155);bell([1175,1568,2349],.114,.047);break
   case 'wall':thud(.15*x,p);air(2300,480,.38,.19*x,0,p);air(2420,1120,.22,.13*x,.086,p);break
   case 'bump':thud(.157*x,p);fx(420,170,.132,.078*x,'triangle',.024,p);break
   case 'jump':air(490,2100,.42,.179);fx(138,310,.19,.063);break
   case 'trick':air(1360,390,.32,.19,0,-.7);air(510,2110,.3,.21,.12,.7);bell([784,988,1175],.063,.055);break
   case 'land':thud(.208*x);thud(.083*x,0,.073);air(2300,410,.265,.205*x);break
   case 'lap':bell(x===2?[784,988,1175,1568]:[659,988,1319],.11,.106,.55);break
   case 'finish':bell(x===1?[523,659,784,1047,1319,1568,2093]:[587,740,880,1175],.132,.113,.72)
    for(let i=0;i<7;i++)air(1400+rand()*1600,410,.48,.096,.11*i,rand()*2-1);break
  }
 }
 function mute(m){
  if(m)score?.stop(false)
  quiet=m;master.gain.setTargetAtTime(m?0:.84,now(),.009)
  if(m)for(const o of playing)o.stop(now()+.04)
 }
 let lastV=0,stamp=0,load=0,shiftAt=-1,jetAt=-1
 function frame({mode,lap=1,v,slip,boost,jump,off,id,gas,brake,drift,charge,draft,near}){
  score?.update(mode,off,lap)
  if(quiet!==off)mute(off)
  const race=mode==='race',run=race||mode==='count',speed=clamp(v/51),hot=race&&boost>0
  if(!run||off){
   if(previous==='run')for(const a of loops)a.g.setTargetAtTime(0,now(),.022)
   previous='off';boosting=false;return
  }

  const t=now(),points=[0,15,27,38,49,65]
  if(previous!=='run'){
   gear=0;ready=charge>=.5;lastV=v;stamp=t;load=0;shiftAt=-1
   while(gear<4&&v>=points[gear+1])gear++
  }
  previous='run'
  const dt=clamp(t-stamp,.001,.12),pull=gas&&!brake
  const demand=pull?clamp((v-lastV)/dt/9):0
  load+=(demand-load)*(1-Math.exp(-dt/(demand>load?.09:.42)))
  lastV=v;stamp=t
  if(!jump){
   if(gear<4&&v>=points[gear+1]){
    gear++
    if(pull&&!hot){shiftAt=t;play('shift')}
   }
   while(gear&&v<points[gear]-2.8)gear--
  }
  const rev=clamp((v-points[gear])/(points[gear+1]-points[gear]))
  const cut=clamp(1-(t-shiftAt)/.16)
  const pitch=(gear?1.92+.58*rev:1.16+1.26*rev)+(pull?.13:0)+(hot?.15:0)+(jump&&pull?.24:0)+(mode==='count'&&pull?.58:0)
  const level=(hot?.103:pull?.115+.064*load:.058)*(1-.42*cut)*(jump?.8:1)
  engines.forEach((drive,i)=>drive(i===id?level:0,pitch*[1,1.082,.915][i],0,pull?.064:.105))
  intake(pull?.004+.012*load:0,155+pitch*95)
  road(jump?0:speed*.021,170+speed*310)
  wind(speed*speed*.018+(jump?.025:0)+draft*.017,300+speed*470)
  const skid=jump?0:clamp((drift?Math.abs(slip)*2.7:0)+(brake?.64:0))*clamp(v/20)
  rubber(skid*.102,650+speed*380+skid*125,-slip)
  squeal(skid*skid*.055,980+speed*360+skid*175,-slip)
  if(hot&&!boosting)jetAt=t
  if(hot&&!boosting&&['mini','nitro','perfect','pad','draft'].every(k=>now()-(last.get(k)??-1)>.09))play('jet')
  if(boosting&&!hot&&t-jetAt>.18){
   fx(1.08,.46,.285,.125,plume,0,0,.015)
   air(830,210,.22,.044,.012)
  }
  boosting=hot
  jet(hot?(.042+.032*Math.exp(-(t-jetAt)*6))*clamp(boost*7):0,205+speed*195,0,.055)
  if(drift&&!ready&&charge>=.5)play('charge')
  ready=charge>=.5
  rivals.forEach((drive,i)=>{
   const r=near[i],dist=Math.hypot(r.dx,r.dz)
   const approach=-r.dz*(r.v-v)/Math.max(1,dist)
   drive(r.active?.036*clamp(1-dist/19)**2:0,(1.15+r.v*.027)*clamp(1+approach/190,.81,1.2),r.dx/Math.max(4,dist*.55))
  })
 }
 return {master,play,frame,mute,toggleMusic:score?.toggle}
}

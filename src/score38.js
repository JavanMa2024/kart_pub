// Local playback on the same audio clock as the engines.
window.makeScore38=function(c,master){
 const focus=c.createGain()
 focus.connect(master)
 let buffer,source,gain,offset=0,started=0,rate=1,ramp=0,enabled=true
 try{enabled=localStorage.getItem('bayMusic38')!=='off'}catch{}
 const tracks={}
 let current=''
 function decode(name,data){
  if(!data)return
  if(typeof data==='string'&&data.startsWith('assets/')){
   fetch(data,{cache:'default'}).then(r=>r.arrayBuffer()).then(buf=>c.decodeAudioData(buf)).then(b=>{tracks[name]=b}).catch(e=>console.warn('Music',name,e))
   return
  }
  const raw=atob(data),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  c.decodeAudioData(bytes.buffer).then(b=>{tracks[name]=b}).catch(e=>console.warn('Music',name,e))
 }
 if(window.menuData39)decode('menu',window.menuData39)
 decode('race',window.scoreData38)
 function position(t){
  const dt=t-started
  // Integrate the exponential tempo transition for accurately timed resumes.
  return (offset+dt*rate-ramp*.3*(1-Math.exp(-dt/.3)))%buffer.duration
 }
 function stop(reset,fade=.035){
  if(source){
   const t=c.currentTime
   offset=position(t)
   gain.gain.setTargetAtTime(0,t,fade)
   source.stop(t+fade*5);source=null
  }
  if(reset)offset=0
 }
 function update(mode,off,lap){
  const menu=mode==='menu'
  if(menu)lap=1
  const reset=!menu&&mode!=='race'&&mode!=='pause'
  if(mode!=='pause'&&current!==mode){
   stop(true,current==='menu'?.105:.055)
   current=mode
  }
  buffer=tracks[current]
  if(reset||mode==='pause'||off||!enabled||!buffer){stop(reset);return}
  const t=c.currentTime
  if(!source){
   gain=c.createGain();gain.gain.value=0;gain.connect(focus)
   source=c.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(gain)
   started=t;ramp=0;rate=lap>=3?180/165:1;source.playbackRate.value=rate
   source.start(t,offset);gain.gain.setTargetAtTime(menu?.119:.128,t,menu?.42:.23)
  }else if(lap>=3&&rate===1){
   offset=position(t);started=t;rate=180/165;ramp=rate-1
   source.playbackRate.setTargetAtTime(rate,t,.3)
  }
 }
 function duck(){
  const t=c.currentTime
  focus.gain.cancelScheduledValues(t);focus.gain.setTargetAtTime(.52,t,.024)
  focus.gain.setTargetAtTime(1,t+.21,.19)
 }
 function toggle(){
  enabled=!enabled
  try{localStorage.setItem('bayMusic38',enabled?'on':'off')}catch{}
  return enabled
 }
 return {update,stop,duck,toggle}
}

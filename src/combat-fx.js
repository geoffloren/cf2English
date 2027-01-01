import * as T from './three.module.js';
import { createGunfire } from './gunfire.js';
import { createCoinBurst } from './coins.js';
import { createLevelEffects } from './weapon-levels.js';

const particleColors = {
  spark: [0xffe29a,0xffa143,0xff7327],
  claw: [0xf2ffad,0xbdfb64,0x6bc14d],
  infect: [0xc7ff65,0x74d543,0x457d39],
  returnGhost: [0xd8ffe3,0x6de2a3,0x318564],
  returnMother: [0xffe6bf,0xfa9254,0xba4828]
};

export function createCombatEffects(scene, viewScene) {
  const sprites = new T.BufferGeometry();
  const capacity = 160;
  const positions = new Float32Array(capacity*3);
  const colors = new Float32Array(capacity*3);
  sprites.setAttribute('position', new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  sprites.setAttribute('color', new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));
  const glowCanvas=document.createElement('canvas');
  glowCanvas.width=glowCanvas.height=32;
  const glowContext=glowCanvas.getContext('2d');
  const gradient=glowContext.createRadialGradient(16,16,0,16,16,16);
  gradient.addColorStop(0,'#fff'); gradient.addColorStop(.27,'#fffd'); gradient.addColorStop(1,'#fff0');
  glowContext.fillStyle=gradient;
  glowContext.fillRect(0,0,32,32);
  const points = new T.Points(sprites,new T.PointsMaterial({
    size:.16,map:new T.CanvasTexture(glowCanvas),vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  points.frustumCulled=false;
  scene.add(points);
  const particles=[];
  sprites.setDrawRange(0,0);
  const gunfire=createGunfire(scene,viewScene);
  const coins=createCoinBurst(scene);
  const upgrades=createLevelEffects(scene,gunfire);
  const ringMesh=new T.RingGeometry(.87,1,40);
  const beamMesh=new T.CylinderGeometry(.055,.19,1.65,14,1,true);
  const resurrections=Array.from({length:8},()=>{
    const group=new T.Group();
    group.name='respawn-effect';
    group.visible=false;
    scene.add(group);
    const material=()=>new T.MeshBasicMaterial({
      transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,
      blending:T.AdditiveBlending,toneMapped:false
    });
    const ring=new T.Mesh(ringMesh,material());
    ring.rotation.x=-Math.PI/2;
    ring.position.y=.025;
    group.add(ring);
    const beam=new T.Mesh(beamMesh,material());
    beam.position.y=.85;
    group.add(beam);
    return {group,ring,beam,age:0};
  });
  let nextResurrection=0;

  function resurrection(position,isMother){
    const effect=resurrections[nextResurrection++%resurrections.length];
    const color=isMother?0xff9d56:0x82e6a1;
    effect.group.position.copy(position);
    effect.group.visible=true;
    effect.age=0;
    effect.ring.material.color.setHex(color);
    effect.beam.material.color.setHex(color);
    effect.ring.scale.setScalar(.3);
    effect.ring.material.opacity=.8;
    effect.beam.material.opacity=.22;
    burst(position.clone().add(new T.Vector3(0,.34,0)),isMother?'returnMother':'returnGhost');
  }
  function burst(position,kind,normal=new T.Vector3(0,1,0)) {
    const returning=kind.startsWith('return');
    const count=returning?34:kind==='infect'?44:kind==='spark'?19:17;
    for(let i=0;i<count;i++){
      if(particles.length>=capacity) particles.shift();
      const direction=new T.Vector3(Math.random()-.5,Math.random()-.4,Math.random()-.5);
      direction.addScaledVector(normal,kind==='spark'?.65:.25).normalize();
      if(returning)direction.y=Math.abs(direction.y)+.65;
      const life=returning||kind==='infect'?.48+Math.random()*.5:.09+Math.random()*.35;
      const speed=kind==='spark'?2+Math.random()*7:1+Math.random()*3;
      particles.push({position:position.clone(), velocity:direction.multiplyScalar(speed),
        color:new T.Color(particleColors[kind][i%3]),life,max:life,gravity:kind==='spark'?-10:1});
    }
  }
  function update(dt) {
    gunfire.update(dt);
    coins.update(dt);
    upgrades.update(dt);
    for(const effect of resurrections){
      if(!effect.group.visible)continue;
      effect.age+=dt;
      const progress=effect.age/.9;
      if(progress>=1){effect.group.visible=false;continue;}
      effect.ring.scale.setScalar(.3+progress*1.84);
      effect.ring.material.opacity=.82*(1-progress)**1.25;
      effect.beam.material.opacity=.37*(1-progress)**1.6;
      effect.beam.scale.y=.66+progress*.44;
    }
    if(!particles.length)return;
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i]; p.life-=dt;
      if(p.life<=0){particles.splice(i,1);continue;}
      p.velocity.y+=p.gravity*dt;
      p.position.addScaledVector(p.velocity,dt);
    }
    particles.forEach((p,i)=>{
      const fade=Math.sqrt(p.life/p.max);
      p.position.toArray(positions,i*3);
      colors.set([p.color.r*fade,p.color.g*fade,p.color.b*fade],i*3);
    });
    sprites.setDrawRange(0,particles.length);
    sprites.attributes.position.needsUpdate=true;
    sprites.attributes.color.needsUpdate=true;
  }
  update(0);
  return {burst,resurrection,coins:coins.emit,upgrades,fire:gunfire.fire,tracer:gunfire.tracer,npcShot:gunfire.npcShot,impact:gunfire.impact,update};
}

let audio, noise, master;
const zombieVoices=[];
export function enableCombatAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if(!Audio) return;
  if(!audio){
    audio=new Audio();
    noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*1.2),audio.sampleRate);
    const channel=noise.getChannelData(0);
    for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
    master=audio.createDynamicsCompressor();
    master.connect(audio.destination);
    // Media elements also support MP3s rejected by decodeAudioData in Edge.
    for(let i=0;i<4;i++){
      const clip=new window.Audio('/assets/jizhong.mp3');
      clip.preload='auto';
      zombieVoices.push({clip,node:audio.createMediaElementSource(clip)});
    }
  }
  if(audio.state==='suspended') audio.resume().catch(()=>{});
}
// Duration, noise cutoff and level, pitch sweep and tone level.
const sounds={
    shot:[.21,1100,.49,145,42,.19],
    shotLight:[.13,1730,.37,200,61,.13],
    shotSniper:[.56,1260,.68,148,29,.36],
    shotHeavy:[.28,870,.59,112,33,.27],
    shotScatter:[.23,1210,.56,116,35,.22],
    shotRotary:[.21,1590,.42,176,66,.20],
    shotFlame:[.24,725,.44,167,48,.085],
    blast:[.38,820,.55,89,27,.29],
    claw:[.24,740,.27,480,107,.11],
    impact:[.105,3100,.18,820,210,.06],
    infect:[.57,440,.26,85,30,.24],
    respawn:[.53,1550,.12,168,417,.20],
    coin:[.105,4340,.024,1360,1990,.19],
    tick:[.11,880,.013,680,420,.15],
    tickUrgent:[.18,1250,.025,810,535,.21],
    roundStart:[.28,970,.03,440,880,.24],
    step:[.145,960,.34,124,49,.095],
    stepMetal:[.2,1650,.26,135,64,.12],
    stomp:[.2,850,.35,107,37,.18],
    jump:[.18,2100,.18,104,113,.032],
    land:[.21,1050,.43,125,39,.19],
    reload:[.14,3200,.19,440,261,.04],
    loaded:[.084,4350,.33,716,389,.03],
    metalImpact:[.17,5060,.18,1930,1260,.092],
    select:[.066,2300,.11,620,385,.08],
    letter:[.125,1800,.012,840,1160,.16],
    correct:[.31,1600,.01,660,1320,.21],
    wrong:[.32,870,.035,320,137,.19]
};

function textureLayer(output,when,center,resonance,level,duration){
  const source=audio.createBufferSource();
  source.buffer=noise;
  const band=audio.createBiquadFilter();
  band.type='bandpass';
  band.frequency.value=center;
  band.Q.value=resonance;
  const envelope=audio.createGain();
  envelope.gain.setValueAtTime(.0001,when);
  envelope.gain.linearRampToValueAtTime(level,when+.006);
  envelope.gain.exponentialRampToValueAtTime(.0001,when+duration);
  source.connect(band).connect(envelope).connect(output);
  source.start(when,Math.random()*.6,duration);
}

export function combatSound(kind, volume=1,{pan=0,muffled=false}={}) {
  if(!audio || audio.state!=='running'||volume<=0)return;
  const now=audio.currentTime;

  const gunshot=kind.startsWith('shot');
  const output=audio.createGain();
  if(pan!==0&&audio.createStereoPanner){
    const stereo=audio.createStereoPanner();
    stereo.pan.value=pan;
    output.connect(stereo).connect(master);
  }else output.connect(master);
  if((kind==='respawn'||kind==='zombieHit') && zombieVoices[0]?.clip.readyState>=2){
    const voice=zombieVoices.shift();
    zombieVoices.push(voice);
    const {clip,node}=voice;
    node.disconnect();
    output.gain.value=volume;
    node.connect(output);
    clip.currentTime=0;
    clip.play().catch(error=>console.warn('Zombie sound failed',error));
    return;
  }
  const [duration,cutoff,noiseGain,startHz,endHz,toneGain]=sounds[kind==='zombieHit'?'impact':kind];
  const source=audio.createBufferSource(), filter=audio.createBiquadFilter(), gain=audio.createGain();
  source.buffer=noise;
  filter.type='lowpass';
  const footstep=kind.startsWith('step')||kind==='stomp'||kind==='land';
  const variation=(gunshot||footstep) ? .94+Math.random()*.12 : 1;
  if(!muffled && footstep){
    const metal=kind==='stepMetal';
    const delay=.042+Math.random()*.024;
    textureLayer(output,now+delay,metal ? 1620 : 930,metal ? 13 : .75,volume*.26,metal ? .26 : .145);
  }
  if(kind==='reload'){
    textureLayer(output,now+.056,3800,1.1,volume*.22,.16);
    textureLayer(output,now+.17,1930,3.4,volume*.39,.092);
  }else if(kind==='loaded'){
    textureLayer(output,now+.052,2180,2.4,volume*.37,.12);
  }
  const adjusted=cutoff*variation*(muffled?.47:gunshot?2.55:1);
  filter.frequency.setValueAtTime(adjusted,now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(130,adjusted*.29),now+duration);
  gain.gain.setValueAtTime(.001,now);
  gain.gain.linearRampToValueAtTime(noiseGain*volume,now+(gunshot?.002:.008));
  if(kind==='shotRotary'){
    gain.gain.linearRampToValueAtTime(noiseGain*volume*.28,now+.024);
    gain.gain.linearRampToValueAtTime(noiseGain*volume*.76,now+.029);
    gain.gain.linearRampToValueAtTime(noiseGain*volume*.24,now+.052);
    gain.gain.linearRampToValueAtTime(noiseGain*volume*.55,now+.058);
  }
  gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  source.connect(filter).connect(gain).connect(output);
  source.start(now,Math.random()*.5,duration+.01);
  const tone=audio.createOscillator(), envelope=audio.createGain();
  tone.type=kind==='infect'?'sawtooth':'triangle';
  tone.frequency.setValueAtTime(startHz*variation,now);
  tone.frequency.exponentialRampToValueAtTime(endHz*variation,now+duration);
  envelope.gain.setValueAtTime(.0001,now);
  envelope.gain.linearRampToValueAtTime(toneGain*volume,now+.003);
  envelope.gain.exponentialRampToValueAtTime(.001,now+duration);
  tone.connect(envelope).connect(output);
  tone.start(now); tone.stop(now+duration+.01);
  if(gunshot&&!muffled){
    const reflections=audio.createDelay(.15), echo=audio.createGain();
    reflections.delayTime.value=.046+Math.abs(pan)*.032;
    echo.gain.value=.16;
    gain.connect(reflections).connect(echo).connect(output);
  }
}


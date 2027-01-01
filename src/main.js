import * as THREE from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';
import { createWeaponModel, equippedWeapon, weapons } from './weapons.js';
import { mountArmory } from './armory.js';
import { clone as cloneSkeleton } from './SkeletonUtils.js';
import { actorSize, characterClips, fitCharacter, addAimedWalk } from './character-fit.js';
import { createEnglishChallenge } from './english-challenge.js';
import { adjustWeaponLevel, weaponLevels } from './weapon-levels.js';
import { buildMercenary, mercenaries } from './mercenary.js';
import { createDetailedWeapon, detailedActor, loadRefinedArt, makeStudioLighting, protectRefinedResources, zombieAppearances } from './refined-art.js';
import {boxArenaRoute} from './arena-routing.js';
import { importedMaps, loadImportedArena, buildImportedArena } from './imported-arenas.js';
const assets={}; const loader=new GLTFLoader();
async function loadRoundAssets(){
  await loadImportedArena(selectedMap);
  const fallback=await loadRefinedArt(selectedMap,equippedWeapon());
  await Promise.all(fallback.filter(key=>!assets[key]).map(async key=>{
    try{assets[key]=await loader.loadAsync('/assets/'+key+'-animated.glb');}
    catch(error){console.warn('备用模型加载失败',key,error);}
  }));
}
let selectedMap='excavation';

const app=document.querySelector('#app');
const names=['你','猎鹰','铁壁','夜行者','灰狼','零点','渡鸦','火线'];
app.innerHTML=`<main class="station hidden" id="lobby">
  <header class="top">
    <div class="brand">代号<span>隔离区</span><small>PROJECT QUARANTINE</small></div>
    <nav class="station-nav">
      <span aria-current="page">作战大厅</span>
      <button id="open-armory">个人仓库</button>
      <button id="rules">行动规则</button>
    </nav>
    <div class="status"></div>
  </header>
  <div class="station-layout">
    <aside class="station-side">
      <section class="steel-panel room-info">
        <h2>房间信息 <small>ROOM 01</small></h2>
        <div class="preview"><strong class="mapname"></strong></div>
        <div class="map-picker">
          <button class="map-choice" data-map="depot">仓储区</button>
          <button class="map-choice" data-map="ruins">遗迹基地</button>
          <button class="map-choice" data-map="excavation">深井转运站</button>
          ${Object.entries(importedMaps).map(([id,name])=>`<button class="map-choice" data-map="${id}">${name}</button>`).join('')}
        </div>
        <div id="map-description"></div>
        <dl class="room-config">
          <div><dt>比赛模式</dt><dd>经典感染</dd></div>
          <div><dt>初始母体</dt><dd>随机 2 人</dd></div>
          <div><dt>感染倒计时</dt><dd>15 秒</dd></div>
          <div><dt>回合时间</dt><dd>3 分钟</dd></div>
        </dl>
      </section>
      <section class="steel-panel backpack">
        <h2>我的背包 <small>主武器</small></h2>
        <button id="loadout"><img alt=""><strong id="room-weapon"></strong><span>更换装备 ›</span></button>
      </section>
    </aside>
    <section class="room-board">
      <div class="room-heading"><h1>生化行动 <span>/ 训练房间</span></h1><b>●　准备就绪　8 / 8</b></div>
      <div class="teams">
        ${['先锋小队','支援小队'].map((team,index)=>`
          <section class="squad">
            <h2><i aria-hidden="true">${index?'B':'A'}</i>${team}<small>4 / 4</small></h2>
            ${names.slice(index*4,index*4+4).map((name,row)=>{
              const slot=index*4+row;
              const portrait=slot?'member-'+(slot-1):'local';
              return `<div class="member ${slot?'':'self'}">
                <img src="/assets/roster/${portrait}.webp" alt="">
                <div><strong>${name}</strong><small>${slot?mercenaries[slot-1].role:'房主'}</small></div>
                <em>${slot?'电脑':'玩家'}</em>
              </div>`;
            }).join('')}
          </section>`).join('')}
      </div>
      <div class="room-controls">
        <span>开局 15 秒后，随机抽取两名母体</span>
        <button class="start" id="start">开始行动　»</button>
      </div>
      <section class="transcript">
        <h2>房间消息</h2>
        <div role="log">
          <p><b>[系统]</b> 已进入 01 号训练房间，7 名电脑队员已就位。</p>
          <p><b>[学习]</b> 击倒幽灵后答对题目可阻止复活，遭到感染时可答题自救。</p>
          <p><b>[规则]</b> 词义选择 10 秒，单词拼写 20 秒。拼写正确可提升两级。</p>
        </div>
      </section>
    </section>
  </div>
  <footer>本地训练　/　单人模式 <a href="/credits.html" target="_blank" rel="noopener">素材署名</a></footer>
</main><div class="game hidden" id="game"><div class="hud"><div class="hudtop"><strong id="time">03:00</strong><div id="count">佣兵 8　 /　 幽灵 0</div></div><div class="scoreboard"><span>本局得分</span><strong id="score-total">0</strong><output class="score-gain" aria-live="polite"></output></div><div class="cross">+</div><div class="infection-vignette"></div><div class="damage-direction" aria-hidden="true"></div><div class="round-intro hidden" aria-hidden="true"><span>感染倒计时</span><strong></strong><div><i></i></div></div><div class="respawn-hud hidden" aria-live="polite"><span>幽灵复活</span><strong></strong></div><div class="respawn-pulse" aria-hidden="true"></div><div class="slash-fx"><i></i><i></i><i></i></div><div class="mutation-alert" role="status"></div><div class="feed" id="feed"></div><div class="hudbottom"><div class="stat"><span id="role">佣兵</span>　 HP <strong id="hp">100</strong></div><div class="stat" id="ammo">步枪　<strong>30</strong> / ∞</div></div><div class="overlay" id="overlay"><div><div class="sub">OPERATION QUARANTINE</div><h2 id="overlayTitle">准备进入战场</h2><p id="overlayText">W A S D 移动 · 鼠标瞄准 · 左键射击 / 攻击<br>空格跳跃 · R 换弹 · ESC 释放鼠标</p><button class="start" id="resume">进入战场　›</button><p><button class="metal" id="back">返回房间</button></p></div></div></div></div>`;
const maps = {
  depot: {title:'废弃仓储区',subtitle:'露天装卸场 · 双向栈道', background:0x7a8d96, sky:0xe0ecf3, bounce:0x605852, ambient:1.50, sun:0xffe2c3, direct:2.42, sunPosition:[-19,17,14], fog:[30,74]},
  ruins: {title:'沙漠遗迹基地',subtitle:'砂岩街巷 · 中央高台', background:0xb6a997, sky:0xe7eaf0, bounce:0xa0947e, ambient:1.62, sun:0xffe8cc, direct:2.62, sunPosition:[-22,19,10], fog:[26,74]},
  excavation: {title:'深井转运站',subtitle:'三层装卸台 · 横向铁桥 · 桥下通道', background:0x3d4343, sky:0xd6deea, bounce:0x66615c, ambient:1.42, sun:0xe0e6ed, direct:1.13, sunPosition:[-9,19,10], fog:[20,59]}
};
for(const [id,title] of Object.entries(importedMaps)){
  maps[id]={...maps.depot,title,subtitle:'经典感染 · '+title,fog:[45,110]};
}
document.querySelectorAll('.map-choice').forEach(button => button.onclick=()=>{
  selectedMap=button.dataset.map;
  const map=maps[selectedMap];
  document.querySelectorAll('.map-choice').forEach(option=>{
    option.classList.toggle('selected',option===button);
    option.setAttribute('aria-pressed',String(option===button));
  });
  document.querySelector('.mapname').textContent=map.title;
  document.querySelector('.preview').dataset.map=selectedMap;
  document.querySelector('.preview').style.backgroundImage=importedMaps[selectedMap]?'linear-gradient(0deg,#080c0eaa,transparent 60%),url(/assets/imported/'+selectedMap+'/preview.jpg)':'';
  document.querySelector('#map-description').textContent=map.subtitle;
});
document.querySelector('[data-map="excavation"].map-choice').click();
mountArmory(document.querySelector('#lobby'));
document.querySelector('#rules').onclick=()=>alert('倒计时结束后随机出现母体。佣兵坚持到时间结束获胜；幽灵感染全部佣兵获胜。被感染后可用左键近战攻击。');
import { buildArena } from './arena.js';
import { combatSound, createCombatEffects, enableCombatAudio } from './combat-fx.js';
import { makeClaws } from './infected-view.js';

const game = document.querySelector('#game');
const overlay = document.querySelector('#overlay');
const hud = game.querySelector('.hud');
const byId = id => document.getElementById(id);
const startButton = byId('start');
const resumeButton = byId('resume');
const originalInstructions = byId('overlayText').innerHTML;
const stepHeight = .255;
const prepareSeconds=15, respawnSeconds=3, initialMothers=2, pointsPerHit=10;
const study={correct:0,total:0};
const quiz=createEnglishChallenge(hud,{
  onOpen(){
    setScope(false);
    keys.clear();
    mouseDown=false;
    hud.classList.add('quiz-active');
  },
  onShot(){combatSound('select',.57);},
  onLetter(){combatSound('letter',.6);},
  onUrgent(){combatSound('tickUrgent',.4);},
  onResult(correct,question){
    study.total++;
    if(correct)study.correct++;
    combatSound(correct?'correct':'wrong',.7);
    if(!player?.human)return '';
    const before=weaponLevel;
    weaponLevel=adjustWeaponLevel(before,correct,question.spelling);
    const prefix=before===weaponLevel?(correct?'已达最高等级':'已是基础等级'):(correct?'武器升级 ↑ '+(weaponLevel-before)+' 级':'武器降级 ↓ 1 级');
    return prefix+' · Lv.'+(weaponLevel+1)+' '+weaponLevels[weaponLevel].label;
  }
});
const roundIntro=hud.querySelector('.round-intro');
const introNumber=roundIntro.querySelector('strong');
const respawnHUD=hud.querySelector('.respawn-hud');
const respawnNumber=respawnHUD.querySelector('strong');
const keys = new Set();
const aim = new THREE.Vector3();
const hitRay = new THREE.Ray();
const point = new THREE.Vector3();
const actorBounds = new THREE.Box3();
let scene, viewScene, camera, viewCamera, renderer, arena, effects, gun, claws, clawVariants;
let roundWeapon, muzzleAnchor, botRifleTemplate, studioLight, gunHome;
const music = new Audio('/assets/bgm.mp3');
music.loop = true;
music.volume = .26;
const unlockMusic = new AbortController();
function playMusic(){
  if(music.paused) music.play().catch(error=>{
    if(error.name!=='NotAllowedError') console.warn('Music playback failed',error);
  });
}
for(const event of ['pointerdown','keydown','click']){
  document.addEventListener(event,playMusic,{capture:true,signal:unlockMusic.signal});
}
music.addEventListener('playing',()=>unlockMusic.abort(),{once:true});
playMusic();

let player, actors, active = false, ended = false, mouseDown = false, starting = false, animation;
let yaw, pitch, phase, timer, ammo, reload, cooldown, recoil, slashTime, slashSide, feedTime, lastFrame, stride;
let attackSide = 1, shotsFired=0, mutationTime=0, hitKick=0;
let lastCountdown=-1, startPulse=0, hitScore=0, remainingAppearances=[], weaponLevel=0;

let scoped=false, bolt=null, casing=null;
function setScope(enabled){
  if(scoped===enabled)return;
  scoped=enabled;
  hud.classList.toggle('scoped',enabled);
  camera.fov=enabled?THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(69/2))/roundWeapon.zoom)):69;
  camera.updateProjectionMatrix();
}

function cycleBolt(previous){
  const time=roundWeapon.interval-cooldown;
  const prior=roundWeapon.interval-previous;
  const pull=THREE.MathUtils.clamp((time-.22)/.28,0,1);
  const push=THREE.MathUtils.clamp((time-.64)/.32,0,1);
  bolt.position.z=(pull-push)*.084;
  if(prior<.34&&time>=.34)combatSound('reload',.83);
  if(prior<.96&&time>=.96)combatSound('loaded',.74);
  const t=time-.41;
  casing.visible=t>=0&&t<.57;
  if(casing.visible){
    casing.position.set(.035+t*1.25,.08+1.22*t-3.6*t*t,.03-t*.36);
    casing.rotation.set(12*t,0,1+17*t);
  }
}

function actorAt(name, position, local = false) {
  const actor = {
    name, position, human: true, hp: local ? 100 : 300, local,
    cooldown: 0, down: 0, vertical: 0, grounded: true, stepDistance:0, floorSurface:'concrete',
    pushX:0,pushZ:0,hitStun:0,grace:0,eliminated:false,awaitingQuiz:false,
    patrol: Math.random()*Math.PI*2, rethink: 0, attackTime: 0, aimTime: 0
  };
  if(!local){
    actor.model = new THREE.Group();
    actor.model.position.copy(position);
    scene.add(actor.model);
    setModel(actor,'soldier');
  }
  return actor;
}

function setModel(actor, key) {
  const source = assets[key];
  actor.mixer?.stopAllAction();
  actor.mixer=null;
  actor.model.visible=true;
  actor.model.rotation.z=0;
  actor.model.traverse(part=>part.skeleton?.dispose());
  actor.mercenary?.dispose();
  actor.detailed?.dispose();
  actor.detailed=null;
  actor.mercenary=null;
  actor.driver=null;
  actor.model.clear();
  actor.weapon=null;
  actor.fist=null;
  actor.actions = {};
  actor.current = null;
  actor.attackTime = 0;
  const detail=detailedActor(names.indexOf(actor.name)-1,key==='soldier',actor.mother,actorSize(actor).height,actor.zombieAppearance);
  if(detail){
    actor.detailed=detail;
    actor.mixer=detail.mixer;
    actor.actions=detail.actions;
    actor.current=detail.actions.Idle;
    actor.fist=detail.fist;
    actor.model.add(detail.fit);
    if(key==='soldier')attachBotWeapon(actor);
    return;
  }
  if(!source){
    const color=key==='zombie'?(actor.mother?0xa14b35:0x82965b):0x526765;
    const material = new THREE.MeshStandardMaterial({color});
    const size=actorSize(actor);
    const fallback = new THREE.Mesh(new THREE.CapsuleGeometry(size.radius,size.height-2*size.radius,6,12),material);
    fallback.position.y=size.height/2;
    actor.model.add(fallback);
    return;
  }
  const model = cloneSkeleton(source.scene);
  actor.mixer = new THREE.AnimationMixer(model);
  for(const clip of characterClips(source))actor.actions[clip.name]=actor.mixer.clipAction(clip);
  actor.current=actor.actions.Idle??null;
  if(key==='soldier'){
    addAimedWalk(actor.mixer,actor.actions);
    const profile=mercenaries[names.indexOf(actor.name)-1]??mercenaries[0];
    actor.mercenary=buildMercenary(profile,actorSize(actor).height);
    actor.driver=model;
    model.visible=false;
    actor.model.add(model,actor.mercenary.group);
    actor.current?.play();
    actor.mixer.update(0);
    actor.mercenary.track(model,actor.model,false);
    actor.fist=actor.mercenary.anchor;
    attachBotWeapon(actor);
    return;
  }
  const fit=fitCharacter(source,model,actor.mixer,actor.actions,actorSize(actor));
  const infectedMaterials=new Map();
  function opaqueSkin(original){
    if(infectedMaterials.has(original))return infectedMaterials.get(original);
    const material=original.clone();
    material.transparent=false;
    material.opacity=1;
    material.alphaTest=0;
    material.depthWrite=true;
    material.color?.multiply(new THREE.Color(actor.mother?0xffb89d:0xe1f0cc));
    material.emissive?.setHex(actor.mother?0x5a2415:0x344017);
    material.emissiveIntensity=actor.mother?.46:.32;
    infectedMaterials.set(original,material);
    return material;
  }
  model.traverse(part=>{
    if(!part.isMesh)return;
    part.castShadow=true;
    part.receiveShadow=true;
    if(key==='zombie'){
      part.visible=true;
      part.frustumCulled=false;
      part.material=Array.isArray(part.material)?part.material.map(opaqueSkin):opaqueSkin(part.material);
    }
  });
  actor.model.add(fit);
  animateActor(actor,'Idle');
}

function animateActor(actor, name, speed=1) {
  const action=actor.actions[name] || actor.actions.Idle;
  if(!action) return;
  action.setEffectiveTimeScale(speed);
  if(actor.current===action) return;
  actor.current?.fadeOut(.13);
  const death=name==='Death';
  action.reset().setLoop(death?THREE.LoopOnce:THREE.LoopRepeat,death?1:Infinity);
  if(speed<0)action.time=action.getClip().duration;
  action.clampWhenFinished=death;
  action.fadeIn(death?.05:.13).play();
  actor.current=action;
}

function setLabel(id,value){
  const element=byId(id);
  if(element.textContent!==value)element.textContent=value;
}

function refreshHUD() {
  const humanCount=actors.filter(a=>a.human).length;
  const ghosts=actors.filter(a=>!a.human&&!a.eliminated).length;
  setLabel('count','佣兵 '+humanCount+'　 /　 幽灵 '+ghosts);
  const seconds=Math.max(0,Math.ceil(timer));
  setLabel('time',phase===0?'感染倒计时 '+seconds:
    String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'));
  setLabel('role',player.human?'佣兵':player.mother?'感染母体':'感染体');
  setLabel('hp',String(Math.max(0,player.hp)));
  const effectLabel='<small class="weapon-level" data-level="'+weaponLevel+'">Lv.'+(weaponLevel+1)+' · '+weaponLevels[weaponLevel].label+'</small>';
  const ammoLabel=player.human?(reload>0?'换弹中':roundWeapon.name+'　<strong>'+ammo+'</strong> / ∞')+effectLabel:'近战感染　<strong>利爪</strong>';
  if(byId('ammo').innerHTML!==ammoLabel) byId('ammo').innerHTML=ammoLabel;
  respawnHUD.classList.toggle('hidden',player.down<=0);
  if(player.down>0){
    const seconds=String(Math.ceil(player.down));
    if(respawnNumber.textContent!==seconds)respawnNumber.textContent=seconds;
  }
}

function updateIntro(dt){
  if(phase!==0){
    startPulse=Math.max(0,startPulse-dt);
    if(startPulse===0)roundIntro.classList.add('hidden');
    return;
  }
  const seconds=Math.ceil(Math.max(0,timer));
  roundIntro.classList.toggle('urgent',seconds<=5);
  roundIntro.classList.remove('hidden');
  roundIntro.style.setProperty('--countdown-progress',String(timer/prepareSeconds));
  if(seconds===lastCountdown)return;
  lastCountdown=seconds;
  introNumber.textContent=String(seconds);
  replayEffect('.round-intro');
  if(seconds===prepareSeconds||seconds<=5)combatSound(seconds<=3?'tickUrgent':'tick',.9);
}

function beginInfection(){
  phase=1;
  timer=180;
  startPulse=1.12;
  roundIntro.classList.remove('urgent','hidden');
  roundIntro.classList.add('go');
  introNumber.textContent='感染开始';
  replayEffect('.round-intro');
  combatSound('roundStart',.94);
  const candidates=actors.filter(actor=>actor.human&&!actor.down);
  const mothers=[];
  for(let i=0;i<initialMothers&&candidates.length;i++){
    mothers.push(candidates.splice(Math.floor(Math.random()*candidates.length),1)[0]);
  }
  for(const mother of mothers)infect(mother,true);
  message('初始母体 · '+mothers.map(actor=>actor.name).join('、'));
}

function message(label) {
  byId('feed').textContent=label;
  feedTime=3;
}

function replayEffect(selector) {
  const element=hud.querySelector(selector);
  element.classList.remove('playing');
  void element.offsetWidth;
  element.classList.add('playing');
  return element;
}

function nextZombieAppearance(){
  if(remainingAppearances.length===0)remainingAppearances=[...zombieAppearances];
  return remainingAppearances.splice(Math.floor(Math.random()*remainingAppearances.length),1)[0];
}

function infect(actor, isMother=false) {
  if(!actor.human||actor.awaitingQuiz||actor.grace>0)return;
  if(!isMother){
    if(actor.local)combatSound('zombieHit',.95);
    else worldSound('zombieHit',aimAt(actor),.45);
  }
  if(actor.local&&!isMother){
    actor.awaitingQuiz=true;
    quiz.enqueue({
      kind:'rescue',
      resolve(correct){
        actor.awaitingQuiz=false;
        if(!correct){convertToZombie(actor,false);return;}
        actor.hp=100;
        actor.position.copy(chooseSpawn(actor));
        actor.vertical=0;
        actor.grounded=true;
        actor.grace=2.5;
        actor.pushX=actor.pushZ=actor.hitStun=0;
        hitKick=0;
        effects.resurrection(actor.position,false);
        replayEffect('.respawn-pulse');
        message('英语自救成功 · 已恢复佣兵身份');
      }
    });
    return;
  }
  convertToZombie(actor,isMother);
}

function convertToZombie(actor,isMother) {
  actor.human=false;
  actor.mother=isMother;
  actor.zombieAppearance=isMother?'brute':nextZombieAppearance();
  actor.hp=isMother?900:600;
  const origin=actor.position.clone().add(new THREE.Vector3(0,.75,0));
  effects.burst(origin,'infect');
  if(actor.local){
    reload=0;
    cooldown=.32;
    recoil=0;
    setScope(false);
    gun.visible=false;
    claws=actor.mother?clawVariants.mother:clawVariants.standard;
    claws.arms.visible=true;
    mutationTime=.78;
    hud.classList.add('mutated');
    hud.classList.toggle('mother',isMother);
    hud.querySelector('.mutation-alert').textContent=isMother?'你成为了感染母体':'感染完成 · 你已变成幽灵';
    replayEffect('.mutation-alert');
    replayEffect('.infection-vignette');
    combatSound('infect');
  }else{
    setModel(actor,'zombie');
    worldSound('infect',aimAt(actor),.42);
  }
  message(isMother?(actor.local?'你成为了感染母体！':actor.name+' 成为了感染母体！'):
    (actor.local?'感染完成，用利爪感染佣兵':actor.name+' 已变成幽灵'));
  refreshHUD();
}

function overlapsFootprint(x,z,box,r){
  return x+r>box.min.x && x-r<box.max.x && z+r>box.min.z && z-r<box.max.z;
}

function nearbyBoxes(x,z,r){
  return arena.queryBoxes?.(x-r,z-r,x+r,z+r)??arena.colliders;
}

function openAt(actor,x,y,z) {
  const size=actorSize(actor);
  if(arena.geometry&&!arena.geometry.clear(x,y,z,size.radius,size.height))return false;
  if(!arena.geometry&&nearbyBoxes(x,z,size.radius).some(box=>overlapsFootprint(x,z,box,size.radius) && y<box.max.y-.001 && y+size.height>box.min.y+.001))return false;
  return !actors.some(other=>{
    if(other===actor||other.down||other.eliminated)return false;
    const otherSize=actorSize(other);
    const overlapsHeight=y<other.position.y+otherSize.height && y+size.height>other.position.y;
    return overlapsHeight && Math.hypot(other.position.x-x,other.position.z-z)<size.radius+otherSize.radius;
  });
}

function walk(actor,dx,dz){
  const pos=actor.position;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.13));
  const {radius}=actorSize(actor);
  for(let i=0;i<steps;i++){
    for(const [sx,sz] of [[dx/steps,0],[0,dz/steps]]){
      if(!sx&&!sz)continue;
      const x=pos.x+sx, z=pos.z+sz;
      if(arena.geometry&&actor.grounded){
        const top=arena.geometry.foothold(x,z,pos.y+.48,pos.y-.52,radius);
        if(Number.isFinite(top)&&openAt(actor,x,top,z)){pos.set(x,top,z);continue;}
      }
      if(openAt(actor,x,pos.y,z)){pos.x=x;pos.z=z;continue;}
      if(!actor.grounded)continue;
      let top=pos.y;
      for(const box of nearbyBoxes(x,z,radius)){
        if(box.max.y<=pos.y+stepHeight && overlapsFootprint(x,z,box,radius)) top=Math.max(top,box.max.y);
      }
      if(top>pos.y+.002 && openAt(actor,x,top,z))pos.set(x,top,z);
    }
  }
}

function applyKnockback(actor,dt){
  if(actor.down)return;
  if(Math.hypot(actor.pushX,actor.pushZ)>.035){
    const remaining=Math.exp(-12.5*dt);
    const travel=(1-remaining)/12.5;
    walk(actor,actor.pushX*travel,actor.pushZ*travel);
    actor.pushX*=remaining;
    actor.pushZ*=remaining;
  }else{
    actor.pushX=0;
    actor.pushZ=0;
  }
  actor.hitStun=Math.max(0,actor.hitStun-dt);
}

function gravity(actor,dt){
  const pos=actor.position;
  const {height,radius}=actorSize(actor);
  actor.vertical-=19*dt;
  let next=pos.y+actor.vertical*dt;
  actor.grounded=false;
  if(actor.vertical<=0){
    let floor=arena.geometry?arena.geometry.foothold(pos.x,pos.z,pos.y+.006,next-.01,radius):0;
    actor.floorSurface='concrete';
    for(const box of nearbyBoxes(pos.x,pos.z,radius)){
      if(box.max.y>floor && box.max.y<=pos.y+.002 && overlapsFootprint(pos.x,pos.z,box,radius)){
        floor=box.max.y;
        actor.floorSurface=box.surface;
      }
    }
    if(arena.geometry&&next< -12){pos.copy(chooseSpawn(actor));actor.vertical=0;actor.grounded=true;return;}
    if(next<=floor){
      if(actor.vertical < -3.5 && !actor.down)movementSound(actor,'land',.72);
      next=floor;actor.vertical=0;actor.grounded=true;
    }
  }else{
    if(arena.geometry){
      const roof=arena.geometry.ceiling(pos.x,pos.z,pos.y+height-.001,next+height,radius);
      if(Number.isFinite(roof)){next=roof-height-.002;actor.vertical=0;}
    }
    for(const box of nearbyBoxes(pos.x,pos.z,radius)){
      const ceiling=box.min.y-height;
      if(ceiling>=pos.y-.001 && next>=ceiling && overlapsFootprint(pos.x,pos.z,box,radius)){
        next=ceiling;actor.vertical=0;
      }
    }
  }
  pos.y=next;
}

function aimAt(actor,height=1.25){
  return actor.position.clone().add(new THREE.Vector3(0,height*actorSize(actor).height/1.75,0));
}

function mapHit(origin,direction,maxDistance){
  if(arena.geometry)return arena.geometry.trace(origin,direction,maxDistance);
  hitRay.set(origin,direction);
  let best=null, range=maxDistance;
  const endX=origin.x+direction.x*maxDistance,endZ=origin.z+direction.z*maxDistance;
  const candidates=arena.queryBoxes?.(Math.min(origin.x,endX),Math.min(origin.z,endZ),Math.max(origin.x,endX),Math.max(origin.z,endZ))??arena.colliders;
  for(const box of candidates){
    const hit=hitRay.intersectBox(box,point);
    if(!hit)continue;
    const distance=hit.distanceTo(origin);
    if(distance<range){range=distance;best={position:hit.clone(),box,distance};}
  }
  if(direction.y<-.0001){
    const distance=-origin.y/direction.y;
    if(distance>=0&&distance<range)best={position:hitRay.at(distance,new THREE.Vector3()),distance};
  }
  return best;
}

function surfaceNormal(impact){
  if(impact.normal)return impact.normal;
  const normal=new THREE.Vector3();
  if(!impact.box)return normal.set(0,1,0);
  let nearest=Infinity;
  for(const axis of ['x','y','z']){
    for(const side of ['min','max']){
      const distance=Math.abs(impact.position[axis]-impact.box[side][axis]);
      if(distance>=nearest)continue;
      nearest=distance;
      normal.set(0,0,0);
      normal[axis]=side==='min'?-1:1;
    }
  }
  return normal;
}

function lineClear(origin, target){
  const direction=target.clone().sub(origin), distance=direction.length();
  return distance>0 && !mapHit(origin,direction.divideScalar(distance),distance-.025);
}

function shotTarget(origin,direction,range){
  hitRay.set(origin,direction);
  let closest=null;
  for(const actor of actors){
    if(actor.local||actor.down||actor.human||actor.eliminated)continue;
    const {radius,height}=actorSize(actor);
    actorBounds.min.set(actor.position.x-radius,actor.position.y+.04,actor.position.z-radius);
    actorBounds.max.set(actor.position.x+radius,actor.position.y+height,actor.position.z+radius);
    const hit=hitRay.intersectBox(actorBounds,point);
    if(!hit)continue;
    const distance=hit.distanceTo(origin);
    if(distance<range){range=distance;closest={actor,position:hit.clone(),distance};}
  }
  return closest;
}

function hurt(actor,damage,direction,source,fromPlayer=false) {
  if(actor.down||actor.eliminated)return;
  if(actor.local&&source){
    const offset=source.clone().sub(actor.position);
    const angle=Math.atan2(offset.x,-offset.z)+yaw;
    const indicator=hud.querySelector('.damage-direction');
    indicator.style.setProperty('--incoming-angle',angle+'rad');
    replayEffect('.damage-direction');
    hitKick=.018;
  }
  actor.hp=Math.max(0,actor.hp-damage);
  if(direction&&!actor.human&&actor.hp>0){
    const horizontal=Math.hypot(direction.x,direction.z);
    if(horizontal>.001){
      const shove=THREE.MathUtils.clamp(2.7+damage*.014,3.1,7.0)*(actor.mother?.84:1);
      actor.pushX+=direction.x/horizontal*shove;
      actor.pushZ+=direction.z/horizontal*shove;
      const speed=Math.hypot(actor.pushX,actor.pushZ);
      if(speed>7){
        actor.pushX*=7/speed;
        actor.pushZ*=7/speed;
      }
      actor.hitStun=Math.max(actor.hitStun,.19);
    }
  }
  if(actor.hp>0)return;
  actor.pushX=actor.pushZ=actor.hitStun=0;
  actor.down=respawnSeconds;
  if(actor.model){
    actor.model.position.copy(actor.position);
    if(actor.actions.Death)animateActor(actor,'Death');
    else actor.model.rotation.z=Math.PI/2;
  }
  if(fromPlayer&&player.human&&!actor.human&&phase===1){
    actor.awaitingQuiz=true;
    quiz.enqueue({
      kind:'finish',target:actor.name,
      resolve(correct){
        actor.awaitingQuiz=false;
        if(correct){
          actor.eliminated=true;
          actor.down=0;
          message(actor.name+' 已净化 · 无法复活');
        }else respawn(actor);
      }
    });
  }else message(actor.local?'倒下了 · 即将以幽灵身份复活':'击倒了 '+actor.name);
}

function awardHitScore(hits) {
  if(!hits.size)return;
  const earned=hits.size*pointsPerHit;
  hitScore+=earned;
  byId('score-total').textContent=String(hitScore);
  hud.querySelector('.score-gain').textContent='+'+earned;
  replayEffect('.score-gain');
  replayEffect('.scoreboard');
  combatSound('coin',.40);
}

function playAttack() {
  if(!active||player.down||cooldown>0||reload>0||quiz.active)return;
  camera.getWorldDirection(aim);
  if(player.human){
    if(!ammo){if(mouseDown)startReload();return;}
    const precision=scoped;
    setScope(false);
    ammo--;
    cooldown=roundWeapon.interval;
    recoil=roundWeapon.recoil;
    const style=weaponLevels[weaponLevel];
    const muzzle=effects.fire(camera,muzzleAnchor.getWorldPosition(new THREE.Vector3()),roundWeapon.recoil,style.tint??roundWeapon.flash);
    const showTracer=shotsFired++%3===0||!roundWeapon.auto;
    const sound=roundWeapon.type==='冲锋枪'?'shotLight':roundWeapon.recoil>1.2?'shotHeavy':'shot';
    combatSound(style.sound??(roundWeapon.zoom?'shotSniper':sound),.83);
    const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
    const up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion);
    const hits=new Map();
    let wallImpact=null, trail=null;
    const pellets=roundWeapon.pellets??1;
    for(let i=0;i<pellets;i++){
      const spread=precision||(pellets>1&&i===0)?0:roundWeapon.spread;
      const angle=Math.random()*Math.PI*2;
      const radius=Math.sqrt(Math.random())*spread;
      const direction=aim.clone().addScaledVector(right,Math.cos(angle)*radius)
        .addScaledVector(up,Math.sin(angle)*radius).normalize();
      const wall=mapHit(camera.position,direction,roundWeapon.range);
      const target=shotTarget(camera.position,direction,wall?.distance??roundWeapon.range);
      if(i===0){
        const endpoint=target?.position??wall?.position??camera.position.clone().addScaledVector(direction,roundWeapon.range);
        trail={direction,endpoint};
        if(showTracer&&style.kind==='standard')effects.tracer(muzzle,endpoint,roundWeapon.recoil);
      }
      if(target){
        const falloff=pellets>1?Math.max(.3,1-target.distance/(roundWeapon.range*1.6)):1;
        const damage=Math.round(roundWeapon.damage*falloff)+(hits.get(target.actor)?.damage??0);
        hits.set(target.actor,{...target,damage,direction});
      }else if(wall&&!wallImpact){
        wallImpact=wall;
      }
    }
    if(trail&&style.kind!=='standard'){
      const clip=(origin,direction,distance)=>mapHit(origin,direction,distance)?.position??
        origin.clone().addScaledVector(direction,distance);
      effects.upgrades.fire(style.kind,muzzle,trail.direction,right,up,trail.endpoint,clip);
    }
    for(const hit of hits.values()){
      hurt(hit.actor,hit.damage,hit.direction,undefined,true);
      effects.burst(hit.position,'claw',hit.direction.clone().negate());
      effects.coins(hit.position,hit.actor.position.y);
      effects.upgrades.impact(style.kind,hit.position,hit.direction.clone().negate());
    }
    awardHitScore(hits);
    if(wallImpact){
      const normal=surfaceNormal(wallImpact);
      effects.impact(wallImpact.position,normal,wallImpact.box?.surface);
      effects.upgrades.impact(style.kind,wallImpact.position,normal);
    }
    const blastCenter=hits.values().next().value?.position??wallImpact?.position;
    if(style.kind==='blast'&&blastCenter)worldSound('blast',blastCenter,.83);
    if(hits.size)combatSound('impact',.35);
    else if(wallImpact)worldSound(wallImpact.box?.surface==='metal'?'metalImpact':'impact',wallImpact.position,.48);
  }else{
    cooldown=.63;
    slashTime=.43;
    slashSide=attackSide;
    attackSide*=-1;
    hud.querySelector('.slash-fx').classList.toggle('reverse',slashSide<0);
    replayEffect('.slash-fx');
    combatSound('claw');
    let target=null, closest=2.48;
    for(const actor of actors){
      if(!actor.human||actor.down)continue;
      const center=aimAt(actor,1.1), offset=center.clone().sub(camera.position);
      const distance=offset.length();
      if(distance<closest && aim.dot(offset.normalize())>.56 && lineClear(camera.position,center)){
        target=actor; closest=distance;
      }
    }
    if(target){
      effects.burst(aimAt(target,1),'claw');
      infect(target);
    }else{
      const hit=mapHit(camera.position,aim,2.15);
      if(hit)effects.burst(hit.position,'claw',aim.clone().negate());
    }
  }
  refreshHUD();
}

function startReload(){
  if(active && player.human && ammo<roundWeapon.capacity && reload===0){
    setScope(false);
    reload=roundWeapon.reload;
    combatSound('reload',.64);
  }
}

function respawn(actor) {
  actor.down=0;
  actor.stepDistance=0;
  const safe = chooseSpawn(actor);
  actor.position.copy(safe);
  actor.vertical=0;
  actor.grounded=true;
  actor.hp=actor.mother?900:600;
  if(actor.model){
    actor.model.visible=true;
    actor.model.position.copy(actor.position);
    actor.model.rotation.z=0;
    actor.mixer?.stopAllAction();
    actor.current=null;
    if(actor.actions.Idle){
      actor.current=actor.actions.Idle.reset().play();
      actor.mixer.update(0);
    }
  }
  actor.pushX=actor.pushZ=actor.hitStun=0;
  if(actor.human)return;
  effects.resurrection(actor.position,actor.mother);
  if(actor.local){
    replayEffect('.respawn-pulse');
    combatSound('respawn',.94);
    message('你已复活');
  }else{
    worldSound('respawn',aimAt(actor,.46),.62);
    message(actor.name+' 已复活');
  }
}

function chooseSpawn(actor){
  const candidates=arena.spawns.map(p=>p.length===3?new THREE.Vector3(...p):new THREE.Vector3(p[0],0,p[1]));
  candidates.sort((a,b)=>nearestActor(b,actor)-nearestActor(a,actor));
  const safe=candidates.find(p=>openAt(actor,p.x,p.y,p.z));
  return safe || arena.start;
}
function nearestActor(point,actor){
  return actors.reduce((distance,other)=>other===actor||other.down||other.eliminated?distance:Math.min(distance,other.position.distanceToSquared(point)),Infinity);
}

function attachBotWeapon(actor){
  actor.weapon=botRifleTemplate.clone(true);
  actor.model.add(actor.weapon);
  actor.muzzle=actor.weapon.getObjectByName('muzzle');
  positionBotWeapon(actor);
}

function positionBotWeapon(actor,enemy){
  if(!actor.weapon)return;
  const facing=actor.model.rotation.y;
  const hand=actor.fist?.getWorldPosition(new THREE.Vector3())??aimAt(actor,1.08);
  const direction=enemy?aimAt(enemy,1.19).sub(hand).normalize():
    new THREE.Vector3(Math.sin(facing),-.72,Math.cos(facing)).normalize();
  actor.weapon.position.copy(actor.model.worldToLocal(hand.clone().addScaledVector(direction,botRifleTemplate.userData.detailed?.018:.08)));
  direction.applyAxisAngle(new THREE.Vector3(0,1,0),-facing);
  actor.weapon.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),direction.normalize());
}

function worldSound(kind,source,power=1){
  const offset=source.clone().sub(camera.position);
  const distance=offset.length();
  const horizontal=Math.hypot(offset.x,offset.z);
  const right=offset.x*Math.cos(yaw)-offset.z*Math.sin(yaw);
  const pan=horizontal>.01?THREE.MathUtils.clamp(right/horizontal,-.82,.82):0;
  const muffled=distance>.45&&!lineClear(camera.position,source);
  const level=power*(muffled?.55:1)/(1+(distance/9)**1.36);
  combatSound(kind,level,{pan,muffled});
}

function movementSound(actor,kind,volume){
  if(actor.local)combatSound(kind,volume);
  else if(actor.position.distanceToSquared(player.position)<196){
    worldSound(kind,aimAt(actor,.2),volume*.68);
  }
}

function footsteps(actor,distance){
  if(!actor.grounded || actor.down || actor.hitStun>0 || actor.awaitingQuiz)return;
  actor.stepDistance+=distance;
  const interval=actor.local ? 1.85 : actor.human ? .88 : 1.23;
  if(actor.stepDistance<interval)return;
  actor.stepDistance%=interval;
  const kind=actor.floorSurface==='metal'?'stepMetal':actor.human?'step':'stomp';
  movementSound(actor,kind,actor.human ? .45 : .57);
}

function botFire(actor,enemy,distance){
  const chest=aimAt(actor,1.29);
  const targetPoint=aimAt(enemy,1.19);
  const forward=targetPoint.clone().sub(chest).normalize();
  const muzzle=actor.muzzle&&actor.weapon?actor.muzzle.getWorldPosition(new THREE.Vector3()):
    chest.clone().addScaledVector(forward,.42);
  if(!lineClear(chest,muzzle))return;
  const hitChance=THREE.MathUtils.clamp(.91-distance*.019,.47,.89);
  let hits=Math.random()<hitChance;
  if(!hits){
    const side=new THREE.Vector3(-forward.z,0,forward.x).normalize();
    targetPoint.addScaledVector(side,(Math.random()<.5?-1:1)*(.45+distance*.029));
    targetPoint.y+=.15+Math.random()*.48;
  }
  const direction=targetPoint.clone().sub(muzzle).normalize();
  const maxDistance=hits?muzzle.distanceTo(targetPoint):Math.min(24,distance+6);
  const impact=mapHit(muzzle,direction,maxDistance);
  effects.npcShot(muzzle,impact?.position??muzzle.clone().addScaledVector(direction,maxDistance));
  worldSound('shot',muzzle);
  if(impact){
    effects.impact(impact.position,surfaceNormal(impact),impact.box?.surface);
    hits=false;
  }
  if(hits)hurt(enemy,34,direction,actor.position);
}

function botStep(actor,dt,elapsed){
  const pos=actor.position, oldX=pos.x, oldZ=pos.z;
  applyKnockback(actor,dt);
  actor.cooldown=Math.max(0,actor.cooldown-elapsed);
  actor.attackTime=Math.max(0,actor.attackTime-dt);
  actor.rethink-=dt;
  let enemy=null, distance=Infinity, threat=Infinity, visible=false, fires=false;
  if(phase===1){
    for(const other of actors){
      if(other.human===actor.human||other.down||other.eliminated||(!actor.human&&other.grace>0))continue;
      const gap=pos.distanceTo(other.position);
      const inSight=gap<(actor.human?22:15)&&lineClear(aimAt(actor),aimAt(other));
      const score=gap*(other.mother&&actor.human?.73:1)+(inSight?0:24);
      if(score<threat){enemy=other;distance=gap;visible=inSight;threat=score;}
    }
  }

  let speed=1.35, heading=actor.patrol, angleToEnemy;
  if(enemy){
    angleToEnemy=Math.atan2(enemy.position.x-pos.x,enemy.position.z-pos.z);
    if(actor.human){
      actor.aimTime=visible?Math.min(.25,actor.aimTime+dt):0;
      if(visible)actor.attackTime=Math.max(actor.attackTime,.12);
      heading=visible?angleToEnemy+Math.PI:angleToEnemy;
      speed=!visible?2.25:distance<5.7?1.5:0;
      if(visible&&actor.aimTime>=.12&&actor.cooldown===0){
        actor.cooldown=.54+Math.random()*.26;
        actor.attackTime=.26;
        fires=true;
      }
    }else{
      heading=angleToEnemy;
      speed=distance>1.5||!visible?3.55:0;
      if(distance<1.75&&visible&&actor.cooldown===0&&actor.hitStun===0){
        actor.cooldown=.9;
        actor.attackTime=.56;
        worldSound('claw',aimAt(actor),.55);
        effects.burst(aimAt(enemy,1),'claw');
        infect(enemy);
      }
    }
  }else if(actor.rethink<=0){
    actor.aimTime=0;
    actor.patrol=heading+(Math.random()-.5)*2.1;
    heading=actor.patrol;
    actor.rethink=2+Math.random()*2;
  }

  // Keep following the stairs even when the target becomes visible through the railing.
  const differentLevel=enemy&&Math.abs(pos.y-enemy.position.y)>.63;
  const pursue=enemy&&speed>0&&(!visible||(!actor.human&&(differentLevel||actor.path?.length&&distance>2)));
  if(pursue){
    actor.routeTime=(actor.routeTime??0)-elapsed;
    const movedGoal=!actor.routeGoal||actor.routeGoal.distanceToSquared(enemy.position)>1.4;
    if(actor.routeEnemy!==enemy||!actor.path||actor.routeTime<=0&&(movedGoal||!actor.path.length||actor.routeBlocked)){
      actor.path=arena.route(pos,enemy.position);
      actor.routeGoal=enemy.position.clone();
      actor.routeEnemy=enemy;
      actor.routeTime=.8;
      actor.routeBlocked=false;
    }
    while(actor.path.length){
      const [x,y,z]=actor.path[0];
      if(Math.hypot(x-pos.x,z-pos.z)>.13||Math.abs(y-pos.y)>.44)break;
      actor.path.shift();
    }
    if(actor.path.length){
      const [x,,z]=actor.path[0];
      heading=Math.atan2(x-pos.x,z-pos.z);
      speed=Math.min(speed,Math.hypot(x-pos.x,z-pos.z)/Math.max(.001,dt));
    }
  }else{
    actor.path=null;
    actor.routeEnemy=null;
  }
  if(actor.hitStun>0)speed*=.19;
  if(speed>0){
    const trying=actor.detourTime>0?heading+actor.detour:heading;
    walk(actor,Math.sin(trying)*speed*dt,Math.cos(trying)*speed*dt);
    actor.detourTime=Math.max(0,(actor.detourTime||0)-dt);
    if(Math.hypot(pos.x-oldX,pos.z-oldZ)<speed*dt*.22 && actor.detourTime===0){
      actor.routeBlocked=true;
      actor.detour=(Math.random()<.5?-1:1)*(1.05+Math.random()*.9);
      actor.detourTime=.55+Math.random()*.85;
      if(!enemy)actor.patrol+=actor.detour;
    }
  }
  gravity(actor,dt);
  const moved=Math.hypot(pos.x-oldX,pos.z-oldZ);
  footsteps(actor,moved);
  const aiming=actor.human&&actor.attackTime>0&&angleToEnemy!==undefined;
  const moving=moved>.002;
  const facing=aiming?angleToEnemy:moving?Math.atan2(pos.x-oldX,pos.z-oldZ):angleToEnemy??heading;
  const turn=Math.atan2(Math.sin(facing-actor.model.rotation.y),Math.cos(facing-actor.model.rotation.y));
  actor.model.rotation.y+=turn*Math.min(1,dt*12);
  actor.model.position.copy(pos);
  const reaction=actor.actions.Hit?'Hit':actor.actions.HitReact?'HitReact':null;
  let motion='Idle', pace=1;
  if(actor.hitStun>0&&reaction)motion=reaction;
  else if(actor.human&&moving){
    motion=aiming&&actor.actions.AimedWalk?'AimedWalk':'Walk';
    const backwards=aiming&&((pos.x-oldX)*Math.sin(facing)+(pos.z-oldZ)*Math.cos(facing))<0;
    pace=(backwards?-1:1)*THREE.MathUtils.clamp(moved/(dt*1.75),.35,1.3);
  }else if(actor.attackTime>0)motion=actor.human?'Shoot_OneHanded':'Idle_Attack';
  else if(moving)motion='Run';
  animateActor(actor,motion,pace);
  actor.mixer?.update(dt);
  actor.mercenary?.track(actor.driver,actor.model,false);
  if(actor.human)positionBotWeapon(actor,actor.attackTime>0&&visible?enemy:null);
  if(fires)botFire(actor,enemy,distance);
}

function updatePlayer(dt){
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const speed=(player.human?5.3:5.8)*(player.hitStun>0?.38:1)*dt/Math.max(1,Math.hypot(forward,side));
  const oldX=player.position.x,oldZ=player.position.z;
  applyKnockback(player,dt);
  if(!player.down)walk(player,(side*Math.cos(yaw)-forward*Math.sin(yaw))*speed,
    (-side*Math.sin(yaw)-forward*Math.cos(yaw))*speed);
  gravity(player,dt);
  const distance=Math.hypot(player.position.x-oldX,player.position.z-oldZ);
  footsteps(player,distance);
  stride+=distance*2;
  camera.position.copy(player.position);
  camera.position.y+=player.down?.69:actorSize(player).eye+(player.grounded?Math.sin(stride*2)*.017:0);
  hitKick=Math.max(0,hitKick-dt*.18);
  mutationTime=Math.max(0,mutationTime-dt);
  const change=mutationTime/.78;
  camera.rotation.set(pitch+(player.human?recoil*.012:0)-hitKick,yaw,change*.022,'YXZ');

  recoil=Math.max(0,recoil-dt*10);
  slashTime=Math.max(0,slashTime-dt);
  gun.position.z=gunHome.z+recoil*.071;
  gun.position.y=gunHome.y-(reload>0?Math.sin(Math.PI*reload/roundWeapon.reload)*.26:0);
  gun.rotation.x=recoil*.10;
  for(const {hand,side:handSide} of claws.joints){
    const time=slashSide===handSide&&slashTime>0?1-slashTime/.43:0;
    const swing=time>0?Math.sin(Math.PI*time)**.84:0;
    const sweep=swing*(.54+.46*Math.sin(time*Math.PI*1.5));
    const breath=Math.sin(lastFrame/410+handSide*.45)*.008;
    const baseX=claws.isMother?.365:.35;
    hand.position.set(handSide*(baseX-.38*sweep),-.285+breath+Math.sin(stride)*.015+.31*sweep-.39*change,
      -.49-.20*swing+.12*change);
    hand.rotation.set(-.13-.79*swing+change*.52,handSide*(.23-.87*sweep),handSide*(-.17+.89*sweep));
  
  }
  if(mouseDown && player.human && roundWeapon.auto)playAttack();
}

function render(){
  renderer.clear();
  renderer.render(scene,camera);
  renderer.clearDepth();
  if(!player.down&&!scoped)renderer.render(viewScene,viewCamera);
}

// Keep the target clamped even between frames so reversing at the limit is immediate.
let targetYaw=0, targetPitch=0, lastMotion=0;
function resetLook(){
  targetYaw=yaw;
  targetPitch=pitch;
  lastMotion=0;
}
function updateLook(dt){
  const blend=1-Math.exp(-dt/.008);
  yaw+=(targetYaw-yaw)*blend;
  pitch+=(targetPitch-pitch)*blend;
}
function frame(now){
  if(!active)return;
  animation=requestAnimationFrame(frame);
  const elapsed=Math.max(0,(now-lastFrame)/1000);
  const dt=Math.min(.05,elapsed);
  lastFrame=now;
  if(quiz.active){
    resetLook();
    for(const actor of actors)if(actor.awaitingQuiz&&actor.down)actor.mixer?.update(dt);
    quiz.step(elapsed);
    if(!quiz.active)hud.classList.remove('quiz-active');
    effects.update(dt);
    refreshHUD();
    render();
    return;
  }
  updateLook(dt);
  timer-=elapsed;
  const previousCooldown=cooldown;
  cooldown=Math.max(0,cooldown-elapsed);
  if(bolt&&player.human&&previousCooldown>0)cycleBolt(previousCooldown);
  if(reload>0){
    reload=Math.max(0,reload-elapsed);
    if(reload===0){
      ammo=roundWeapon.capacity;
      combatSound('loaded',.59);
    }
  }

  if(phase===0&&timer<=0){
    beginInfection();
  }else if(phase===1&&timer<=0){
    finish('佣兵胜利');return;
  }

  updateIntro(dt);
  for(const actor of actors){
    if(quiz.active)break;
    actor.grace=Math.max(0,actor.grace-elapsed);
    if(actor.eliminated){
      if(actor.actions.Death?.isRunning())actor.mixer.update(dt);
      continue;
    }
    if(actor.down){
      actor.down=Math.max(0,actor.down-elapsed);
      if(actor.down===0)respawn(actor);
      else{
        actor.mixer?.update(dt);
        actor.mercenary?.track(actor.driver,actor.model,true);
      }
      continue;
    }
    if(!actor.local)botStep(actor,dt,elapsed);
  }
  if(!quiz.active)updatePlayer(dt);
  effects.update(dt);
  if(feedTime>0){
    feedTime-=elapsed;
    if(feedTime<=0)byId('feed').textContent='';
  }
  if(phase===1&&!quiz.active){
    if(actors.every(actor=>!actor.human)){finish('幽灵胜利');return;}
    if(actors.every(actor=>actor.human||actor.eliminated)){finish('佣兵胜利');return;}
  }
  refreshHUD();
  render();
}

function finish(label){
  ended=true;
  active=false;
  mouseDown=false;
  document.exitPointerLock?.();
  byId('overlayTitle').textContent=label;
  byId('overlayText').textContent=study.total?'本回合英语挑战 · 答对 '+study.correct+' / '+study.total+' 题':'本回合结束';
  resumeButton.textContent='再来一局　›';
  overlay.classList.remove('hidden');
}

function releaseRound(){
  setScope(false);
  bolt=casing=null;
  cancelAnimationFrame(animation);
  quiz.reset();
  hud.classList.remove('quiz-active');
  if(!renderer)return;
  const geometries=new Set(), materials=new Set(), textures=new Set();
  for(const root of [scene,viewScene,botRifleTemplate].filter(Boolean)){
    root.traverse(obj=>{
      if(obj.geometry)geometries.add(obj.geometry);
      if(obj.material){
        for(const material of [obj.material].flat())materials.add(material);
      }
      if(obj.skeleton)obj.skeleton.dispose();
      obj.shadow?.dispose();
    });
  }
  for(const material of materials){
    for(const property of Object.values(material))if(property?.isTexture)textures.add(property);
  }
  protectRefinedResources(geometries,materials,textures);
  // Imported meshes and the opaque variants share the original model textures.
  for(const source of Object.values(assets)){
    source.scene.traverse(obj=>{
      geometries.delete(obj.geometry);
      for(const material of [obj.material].flat()){
        for(const property of Object.values(material??{}))if(property?.isTexture)textures.delete(property);
        materials.delete(material);
      }
    });
  }
  for(const geometry of geometries)geometry.dispose();
  for(const material of materials)material.dispose();
  for(const texture of textures)texture.dispose();
  studioLight?.dispose();
  studioLight=null;
  renderer.dispose();
  renderer.domElement.remove();
  renderer.forceContextLoss();
  renderer=null;
  // Drop the previous round's scene graph while the room is open.
  scene=viewScene=arena=effects=null;
  player=actors=gun=claws=clawVariants=null;
  botRifleTemplate=muzzleAnchor=null;
}

function reset(){
  releaseRound();
  scene=new THREE.Scene();
  const map=maps[selectedMap]; scene.background=new THREE.Color(map.background);
  scene.fog=new THREE.Fog(scene.background,...map.fog);
  viewScene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(69,innerWidth/innerHeight,.06,110);
  viewCamera=new THREE.PerspectiveCamera(64,innerWidth/innerHeight,.055,12);
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.autoClear=false;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(renderScale());
  renderer.setSize(innerWidth,innerHeight);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.19;
  game.prepend(renderer.domElement);
  studioLight=makeStudioLighting(renderer);
  viewScene.environment=studioLight.texture;
  viewScene.environmentIntensity=.82;
  scene.environment=studioLight.texture;
  scene.environmentIntensity=.27;

  
  scene.add(new THREE.HemisphereLight(map.sky,map.bounce,map.ambient));
  const directional=new THREE.DirectionalLight(map.sun,map.direct);
  directional.position.set(...map.sunPosition);
  directional.castShadow=true;
  directional.shadow.mapSize.set(1024,1024);
  Object.assign(directional.shadow.camera,{left:-25,right:25,top:24,bottom:-24,near:.5,far:57});
  directional.shadow.camera.updateProjectionMatrix();
  directional.shadow.normalBias=.045;
  directional.shadow.bias=-.00023;
  scene.add(directional);
  viewScene.add(new THREE.HemisphereLight(0xe5f8ed,0x71605a,2.55));
  const weaponKey=new THREE.DirectionalLight(0xc9e5ff,.66);
  weaponKey.position.set(-2,3,1);
  viewScene.add(weaponKey);
  arena=importedMaps[selectedMap]?buildImportedArena(scene,selectedMap):buildArena(scene,renderer,selectedMap);
  if(!arena.route)arena.route=boxArenaRoute(arena.colliders);
  effects=createCombatEffects(scene,viewScene);

  gun=new THREE.Group();
  roundWeapon=equippedWeapon();
  botRifleTemplate=createDetailedWeapon(weapons[0],false);
  if(botRifleTemplate)botRifleTemplate.userData.detailed=true;
  else{
    botRifleTemplate=createWeaponModel(weapons[0]);
    botRifleTemplate.scale.setScalar(.62);
  }
  const detailedWeapon=createDetailedWeapon(roundWeapon,true);
  const weaponModel=detailedWeapon??createWeaponModel(roundWeapon);
  if(!detailedWeapon){
    const bounds=new THREE.Box3().setFromObject(weaponModel);
    weaponModel.scale.setScalar(.91/Math.max(.98,bounds.max.x-bounds.min.x));
    weaponModel.rotation.y=Math.PI/2;
  }
  gunHome=new THREE.Vector3(...(weaponModel.userData.viewPosition??[.32,-.31,-.65]));
  gun.position.copy(gunHome);
  gun.add(weaponModel);
  bolt=weaponModel.getObjectByName('awp-bolt');
  casing=weaponModel.getObjectByName('awp-case');
  muzzleAnchor=weaponModel.getObjectByName('muzzle');
  clawVariants={standard:makeClaws(),mother:makeClaws(true)};
  claws=clawVariants.standard;
  for(const variant of Object.values(clawVariants))variant.arms.visible=false;
  viewScene.add(gun,clawVariants.standard.arms,clawVariants.mother.arms);
  actors=[];
  player=actorAt('你',arena.start.clone(),true);
  actors.push(player);
  for(const name of names.slice(1))actors.push(actorAt(name,chooseSpawn().clone()));

  timer=prepareSeconds; phase=0; ammo=roundWeapon.capacity; reload=0; cooldown=0; recoil=0; feedTime=0; shotsFired=0; mutationTime=0; hitKick=0;
  yaw=arena.facing??0; pitch=0; stride=0; slashTime=0; slashSide=0; ended=false;
  keys.clear();
  mouseDown=false;
  hud.classList.remove('mutated','mother');
  lastCountdown=-1;
  startPulse=0;
  hitScore=0;
  study.correct=study.total=0;
  weaponLevel=0;
  remainingAppearances=[];
  byId('score-total').textContent='0';
  hud.querySelector('.score-gain').textContent='';
  hud.querySelector('.scoreboard').classList.remove('playing');
  hud.querySelector('.score-gain').classList.remove('playing');
  roundIntro.classList.remove('go','urgent','playing');
  roundIntro.classList.add('hidden');
  for(const selector of ['.infection-vignette','.slash-fx','.mutation-alert','.damage-direction','.respawn-pulse'])hud.querySelector(selector).classList.remove('playing');
  byId('feed').textContent='';
  camera.position.copy(player.position).add(new THREE.Vector3(0,actorSize(player).eye,0));
  camera.rotation.set(0,yaw,0,'YXZ');
  byId('overlayTitle').textContent='准备进入战场';
  byId('overlayText').innerHTML=originalInstructions+(roundWeapon.zoom?'<br>AWP · 右键切换 4 倍镜 · 开火自动退镜':'');
  resumeButton.textContent='进入战场　›';
  lastFrame=performance.now();
  refreshHUD();
  render();
}

startButton.onclick=async()=>{
  if(starting)return;
  starting=true;
  startButton.disabled=true;
  const lobby=byId('lobby');
  const label=startButton.textContent;
  startButton.textContent='加载战场…';
  lobby.inert=true;
  try{
    await loadRoundAssets();
    reset();
    byId('lobby').classList.add('hidden');
    game.classList.remove('hidden');
    overlay.classList.remove('hidden');
  }catch(error){
    releaseRound();
    console.error(error);
    alert('无法启动 3D 战场，请检查浏览器是否支持 WebGL。');
  }finally{
    starting=false;
    lobby.inert=false;
    startButton.textContent=label;
    startButton.disabled=false;
  }
};
resumeButton.onclick=()=>{
  enableCombatAudio();
  if(ended)reset();
  try{
    const canvas=renderer.domElement;
    const pending=canvas.requestPointerLock({unadjustedMovement:true});
    pending?.catch(error=>{
      if(error.name==='NotSupportedError')return canvas.requestPointerLock();
      throw error;
    }).catch(()=>{byId('overlayText').textContent='鼠标锁定失败，请点击重试。';});
  }catch{
    byId('overlayText').textContent='鼠标锁定失败，请点击重试。';
  }
};
byId('back').onclick=()=>{
  active=false;
  releaseRound();
  document.exitPointerLock?.();
  game.classList.add('hidden');
  byId('lobby').classList.remove('hidden');
};
document.addEventListener('pointerlockchange',()=>{
  cancelAnimationFrame(animation);
  active=!!renderer && document.pointerLockElement===renderer.domElement;
  resetLook();
  if(!active)setScope(false);
  music.volume=active ? .10 : .26;
  keys.clear();
  mouseDown=false;
  if(active){
    overlay.classList.add('hidden');
    lastFrame=performance.now();
    animation=requestAnimationFrame(frame);
  }
  else if(renderer&&!ended&&!game.classList.contains('hidden')){
    overlay.classList.remove('hidden');
    byId('overlayTitle').textContent='行动暂停';
    resumeButton.textContent='继续行动　›';
  }
});
document.addEventListener('pointermove',event=>{
  if(!active)return;
  if(quiz.active){quiz.move(event.movementX,event.movementY);return;}
  // Check individual samples, not the total distance of a fast sweep.
  const samples=event.getCoalescedEvents?.();
  for(const sample of samples?.length?samples:[event]){
    const {movementX:dx,movementY:dy,timeStamp}=sample;
    const gap=lastMotion?Math.max(0,timeStamp-lastMotion):0;
    lastMotion=timeStamp;
    const limit=Math.min(560,180+gap*22);
    if(!Number.isFinite(dx+dy)||Math.max(Math.abs(dx),Math.abs(dy))>limit)continue;
    const sensitivity=scoped ? .002/roundWeapon.zoom : .002;
    targetYaw-=dx*sensitivity;
    targetPitch=THREE.MathUtils.clamp(targetPitch-dy*sensitivity,-1.45,1.45);
  }
});
document.addEventListener('keydown',event=>{
  if(!active||quiz.active)return;
  keys.add(event.code);
  if(event.code==='Space'){
    event.preventDefault();
    if(!event.repeat && player.grounded && !player.down){
      player.vertical=arena.geometry?8:6.7;
      player.grounded=false;
      combatSound('jump',.44);
    }
  }
  if(event.code==='KeyR')startReload();
});
document.addEventListener('keyup',event=>keys.delete(event.code));
game.addEventListener('contextmenu',event=>{if(active)event.preventDefault();});
document.addEventListener('mousedown',event=>{
  if(event.button===2&&active&&roundWeapon.zoom&&player.human&&!quiz.active&&!player.down&&!reload&&!cooldown){
    setScope(!scoped);
    combatSound('select',.42);
    return;
  }
  if(event.button!==0||!active)return;
  if(quiz.active){quiz.shoot();return;}
  mouseDown=true;playAttack();
});
document.addEventListener('mouseup',event=>{if(event.button===0)mouseDown=false;});
window.addEventListener('blur',()=>{
  keys.clear();
  mouseDown=false;
  if(active)document.exitPointerLock?.();
});
function renderScale(){
  return Math.min(devicePixelRatio,1.65,Math.sqrt(2560000/Math.max(1,innerWidth*innerHeight)));
}
window.addEventListener('resize',()=>{
  if(!renderer)return;
  for(const lens of [camera,viewCamera]){
    lens.aspect=innerWidth/innerHeight;
    lens.updateProjectionMatrix();
  }
  renderer.setDrawingBufferSize(innerWidth,innerHeight,renderScale());
  renderer.domElement.style.width=innerWidth+'px';
  renderer.domElement.style.height=innerHeight+'px';
  if(!active)render();
});
import('./login.js');






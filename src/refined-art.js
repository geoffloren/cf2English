import * as T from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';
import { MeshoptDecoder } from './meshopt_decoder.module.js';
import { clone as cloneSkeleton } from './SkeletonUtils.js';
import { addAimedWalk } from './character-fit.js';

import { prepareImportedZombie } from './imported-zombies.js';
const models={};
export const zombieAppearances=['zombie-walker','zombie-runner','zombie-rotten','zombie-shambler','zombie-hollow'];
export const refinedTextures={};
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const textureLoader=new T.TextureLoader();
const mapFinishes={depot:['brick'],ruins:['paving','sandstone'],excavation:['rock']};

export async function loadRefinedArt(mapId,weapon){
  const rigs=new Set(tuning.map(profile=>profile.rig));
  const files=new Set([...rigs,'brute',...zombieAppearances,'carbine',gunFamilies[weapon.shape]]);
  if(weapon.id==='awp')files.add('awp');
  const finishes=['concrete','metal','wood',...(mapFinishes[mapId]??[])];
  const textures=finishes.flatMap(name=>{
    const channels=['color','normal'];
    if(name==='sandstone'||name==='rock')channels.push('roughness');
    return channels.map(channel=>name+'-'+channel);
  });
  const jobs=[];
  for(const id of files){
    if(!models[id])jobs.push(loader.loadAsync('/assets/refined/'+id+'.glb').then(asset=>{if(id==='zombie-hollow'||id==='zombie-shambler')prepareImportedZombie(asset,id);
      models[id]=asset;}));
  }
  for(const id of textures){
    if(refinedTextures[id])continue;
    jobs.push(textureLoader.loadAsync('/assets/refined/'+id+'.webp').then(texture=>{
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=8;
      if(id.endsWith('color'))texture.colorSpace=T.SRGBColorSpace;
      refinedTextures[id]=texture;
    }));
  }
  for(const result of await Promise.allSettled(jobs)){
    if(result.status==='rejected')console.warn('写实素材加载失败，使用备用模型',result.reason);
  }
  if(weapon.id==='awp'&&!models.awp)throw Error('AWP 模型加载失败');
  const fallback=[];
  if([...rigs].some(id=>!models[id]))fallback.push('soldier');
  if(!models.brute||zombieAppearances.some(id=>!models[id]))fallback.push('zombie');
  return fallback;
}

export function protectRefinedResources(geometries,materials,textures){
  for(const texture of Object.values(refinedTextures))textures.delete(texture);
  for(const asset of Object.values(models)){
    asset.scene.traverse(part=>{
      if(!part.isMesh)return;
      geometries.delete(part.geometry);
      for(const material of [part.material].flat()){
        materials.delete(material);
        for(const property of Object.values(material))if(property?.isTexture)textures.delete(property);
      }
    });
  }
}

const gunFamilies={
  carbine:'carbine',marksman:'bullpup',bullpup:'bullpup',
  compact:'compact',pdw:'compact',pump:'shotgun',support:'support',long:'marksman'
};
const collectionColors={
  wave:[0xb2c3d7,0x3ccdf1],lacquer:[0x8b2732,0xcb822e],
  reactor:[0x807456,0xfa651e],hive:[0x9b762a,0x32d3a8]
};

function weaponTint(source,weapon){
  const material=source.clone();
  const scheme=collectionColors[weapon.collection];
  if(scheme){
    material.color.lerp(new T.Color(scheme[0]),.64);
    material.metalness=T.MathUtils.lerp(material.metalness??0,.48,.5);
    material.roughness=T.MathUtils.lerp(material.roughness??.6,.36,.36);
    // The source's wear, color and normal maps remain active.
    if(material.map){
      const [base,accent]=scheme;
      const pattern=weapon.collection;
      material.onBeforeCompile=shader=>{
        shader.uniforms.finishAccent={value:new T.Color(accent)};
        shader.fragmentShader='uniform vec3 finishAccent;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
          #ifdef USE_MAP
          vec2 tape=vMapUv;
          float panel=0.0;
          ${pattern==='hive'?`
            vec2 st=tape*vec2(45.0,32.0);
            st.x+=mod(floor(st.y),2.0)*0.5;
            vec2 hex=abs(fract(st)-0.5);
            float outline=max(hex.x,hex.x*0.46+hex.y*0.83);
            panel=smoothstep(0.375,0.414,outline)*(1.0-smoothstep(0.445,0.476,outline))*0.55;
            panel*=smoothstep(0.06,0.32,fract(tape.x*2.77));`:
          `float path=tape.y*${pattern==='reactor'?'20.0':'12.0'}+tape.x*4.0 + sin(tape.x*29.0)*0.28;
            float bend=abs(fract(path)-0.48);
            panel=(1.0-smoothstep(0.025,0.084,bend))*smoothstep(0.28,0.58,tape.x)*0.44;`}
          diffuseColor.rgb=mix(diffuseColor.rgb,finishAccent*0.74,panel);
          #endif`);
      };
      material.customProgramCacheKey=()=>pattern+String(base);
    }
  }else if(weapon.shape==='bullpup'||weapon.shape==='pdw'){
    material.color.lerp(new T.Color(weapon.shell),.28);
  }
  return material;
}

export function createDetailedWeapon(weapon,firstPerson){
  if(weapon.id==='awp'){
    // Keep the existing sniper hand rig, replacing its rifle at the grip.
    const arms=firstPerson&&models.marksman?createDetailedWeapon({...weapon,id:'marksman'},true):null;
    const root=arms||new T.Group();
    root.name='awp';
    root.getObjectByName('Gun_m24')?.removeFromParent();
    const body=models.awp.scene.clone();
    const mount=new T.Group();
    mount.scale.setScalar(.0062);
    mount.position.set(.0155,.076,0);
    mount.add(body);
    root.add(mount);
    const tip=new T.Object3D();
    tip.name='muzzle';
    tip.position.set(-2.505,.93,-168);
    mount.add(tip);
    const bolt=new T.Group();
    bolt.name='awp-bolt';
    root.add(bolt);
    // The original GLB stores the bolt and handle under node 24.
    const action=body.getObjectByName('AWP_Action');
    if(action)bolt.attach(action);
    const shell=new T.Mesh(new T.CylinderGeometry(.006,.007,.046,12),new T.MeshStandardMaterial({color:0xeaba54,metalness:.75,roughness:.32}));
    shell.name='awp-case';
    shell.visible=false;
    root.add(shell);
    root.userData.viewPosition=[.19,-.285,-.43];
    return root;
  }
  const asset=models[gunFamilies[weapon.shape]];
  if(!asset)return null;
  const source=cloneSkeleton(asset.scene);
  let gun;
  source.traverse(part=>{if(!gun&&part.name.startsWith('Gun_'))gun=part;});
  if(!gun)return null;
  const root=new T.Group();
  root.name=weapon.id;
  const materials=new Map();
  gun.traverse(part=>{
    if(!part.isMesh)return;
    const finish=mat=>{
      if(!materials.has(mat))materials.set(mat,weaponTint(mat,weapon));
      return materials.get(mat);
    };
    part.material=Array.isArray(part.material)?part.material.map(finish):finish(part.material);
    if(part.name.startsWith('SpareMagazine'))part.visible=false;
  });
  source.updateMatrixWorld(true);
  const grip=source.getObjectByName('GripR')?.getWorldPosition(new T.Vector3())??new T.Vector3(0,0,.25);
  const muzzle=source.getObjectByName('MuzzleDeviceTip')??source.getObjectByName('MuzzleSocket');
  if(!muzzle)return null;
  muzzle.name='muzzle';
  if(firstPerson){
    source.traverse(part=>{if(part.isSkinnedMesh)part.frustumCulled=false;});
    source.scale.multiplyScalar(.59);
    source.position.set(-grip.x*.59,-grip.y*.59,-grip.z*.59);
    root.add(source);
    root.userData.viewPosition=[.17,-.32,-.42];
  }else{
    gun.removeFromParent();
    const pivot=new T.Group();
    pivot.rotation.y=-Math.PI/2;
    pivot.add(gun);
    gun.position.sub(grip);
    pivot.scale.setScalar(.60);
    root.add(pivot);
  }
  return root;
}

const clipAliases={
  Idle:'ready_idle',Walk:'ready_walk',Run:'ready_run',Shoot_OneHanded:'aim_idle',Death:'death'
};
const tuning=[
  {rig:'field-officer',cloth:0x364252,armor:0x536476},
  {rig:'operator-rig',cloth:0x536857,armor:0x928266},
  {rig:'tactical',cloth:0x485c76,armor:0x657991},
  {rig:'desert-soldier',cloth:0xa47c63,armor:0xae9469},
  {rig:'radio-operator',cloth:0x7a9363,armor:0x9a9a63},
  {rig:'operator-rig',cloth:0x665b4b,armor:0x88683e},
  {rig:'combat-medic',cloth:0x67939c,armor:0x91a9a3}
];
const remapped=new WeakMap();
const cachedBounds=new WeakMap();
const title=bone=>bone.replace(/^mixamorig:?/i,'').replace(/_\d+$/,'');
function indexBones(scene){
  const result=new Map();
  scene.traverse(part=>{if(part.isBone)result.set(title(part.name),part);});
  return result;
}

// Translate between the two Mixamo bind skeletons without carrying source bone lengths.
function tacticalClips(source,destination){
  if(remapped.has(destination))return remapped.get(destination);
  const from=indexBones(source.scene),to=indexBones(destination.scene);
  const a=from.get('Hips'),b=to.get('Hips');
  if(!a||!b||!from.get('LeftFoot')||!to.get('LeftFoot'))return [];
  source.scene.updateMatrixWorld(true);
  destination.scene.updateMatrixWorld(true);
  const worldY=bone=>bone.getWorldPosition(new T.Vector3()).y;
  const ratio=(worldY(b)-worldY(to.get('LeftFoot')))/(worldY(a)-worldY(from.get('LeftFoot')));
  const parentRotation=b.parent.getWorldQuaternion(new T.Quaternion()).invert()
    .multiply(a.parent.getWorldQuaternion(new T.Quaternion()));
  const inverseParent=b.parent.matrixWorld.clone().invert();
  const clips=source.animations.filter(clip=>Object.values(clipAliases).includes(clip.name)).map(clip=>{
    const tracks=[];
    for(const track of clip.tracks){
      const [name,property]=track.name.split('.');
      const key=title(name), target=to.get(key);
      if(!target)continue;
      const output=target.name+'.'+property;
      if(property==='quaternion'){
        const rotation=track.clone();
        rotation.name=output;
        if(key==='Hips'){
          const q=new T.Quaternion(),v=rotation.values;
          for(let i=0;i<v.length;i+=4)q.fromArray(v,i).premultiply(parentRotation).toArray(v,i);
        }
        tracks.push(rotation);
      }else if(property==='position'&&key==='Hips'){
        const translation=track.clone(),v=translation.values,p=new T.Vector3();
        translation.name=output;
        for(let i=0;i<v.length;i+=3)p.fromArray(v,i).applyMatrix4(a.parent.matrixWorld)
          .multiplyScalar(ratio).applyMatrix4(inverseParent).toArray(v,i);
        tracks.push(translation);
      }
    }
    return new T.AnimationClip(clip.name,clip.duration,tracks);
  });
  remapped.set(destination,clips);
  return clips;
}

function tintActor(model,palette,isMother,kind){
  const materials=new Map();
  const get=src=>{
    if(materials.has(src))return materials.get(src);
    const material=src.clone();
    if(palette){
      const id=src.name.toLowerCase();
      if(/clothes|^mil_suit_r5$|greencap/.test(id))material.color.lerp(new T.Color(palette.cloth),src.map?.58:.84);
      if(/armor|fabric|plate|puch/.test(id))material.color.lerp(new T.Color(palette.armor),src.map?.51:.80);
      material.roughness=Math.max(.46,material.roughness);
    }else if(kind==='infected'||isMother){
      if(/skin/.test(src.name.toLowerCase()))material.color.lerp(new T.Color(isMother?0xb36755:0x9ca486),.29);
      material.transparent=false;
      material.opacity=1;
      material.depthWrite=true;
    }
    materials.set(src,material);
    return material;
  };
  model.traverse(part=>{
    if(!part.isMesh)return;
    if(/[Hh]eadphones/.test(part.material?.name??''))part.visible=false;
    part.frustumCulled=false;
    part.castShadow=true;
    part.receiveShadow=true;
    part.material=Array.isArray(part.material)?part.material.map(get):get(part.material);
  });
  return materials;
}

function readyPose(model,idle){
  const upper=model.getObjectByName('UpperArm_R'),hand=model.getObjectByName('Hand_R');
  if(!upper||!hand)return null;
  const start=upper.getWorldPosition(new T.Vector3());
  const original=hand.getWorldPosition(new T.Vector3()).sub(start).normalize();
  const desired=new T.Vector3(.045,-.12,1).normalize();
  const swing=new T.Quaternion().setFromUnitVectors(original,desired);
  const pose=upper.parent.getWorldQuaternion(new T.Quaternion()).invert()
    .multiply(swing).multiply(upper.getWorldQuaternion(new T.Quaternion()));
  const binding=upper.name+'.quaternion';
  const tracks=idle.tracks.filter(track=>track.name!==binding);
  tracks.push(new T.QuaternionKeyframeTrack(binding,[0,idle.duration],[...pose.toArray(),...pose.toArray()]));
  return new T.AnimationClip('raise-weapon',idle.duration,tracks);
}

export function detailedActor(index,isHuman,isMother,height,zombieAppearance){
  const palette=tuning[Math.max(0,index)%tuning.length];
  const base=models['operator-rig'];
  const appearance=isMother?'brute':zombieAppearance;
  const zombie=models[appearance]??zombieAppearances.map(id=>models[id]).find(Boolean);
  const source=isHuman?(models[palette.rig]??base):zombie;
  if(!source||(isHuman&&!base))return null;
  const tactical=isHuman&&source===models.tactical;
  const authored=isHuman&&!tactical&&source!==base;
  const clips=tactical?tacticalClips(base,source):source.animations;
  if(!clips.length)return null;
  const model=cloneSkeleton(source.scene);
  const mixer=new T.AnimationMixer(model);
  const actions={};
  for(const [key,alias] of Object.entries(clipAliases)){
    const clip=clips.find(animation=>animation.name===(isHuman&&!authored?alias:key));
    if(clip)actions[key]=mixer.clipAction(clip);
  }
  if(!isHuman){
    const attack=clips.find(clip=>clip.name==='Attack');
    if(attack)actions.Idle_Attack=mixer.clipAction(attack);
    const hit=clips.find(clip=>clip.name==='Hit');
    if(hit)actions.Hit=mixer.clipAction(hit);
  }
  if(!actions.Idle)return null;
  actions.Idle.play();
  mixer.update(0);
  model.updateMatrixWorld(true);
  if(authored){
    const pose=readyPose(model,actions.Idle.getClip());
    if(pose)actions.Shoot_OneHanded=mixer.clipAction(pose);
  }
  if(isHuman)addAimedWalk(mixer,actions);
  if(!cachedBounds.has(source))cachedBounds.set(source,new T.Box3().setFromObject(model,true));
  const bounds=cachedBounds.get(source),size=bounds.getSize(new T.Vector3());
  if(size.y<=.01||!Number.isFinite(size.y))return null;
  const center=bounds.getCenter(new T.Vector3());
  const fit=new T.Group();
  fit.name=isHuman?(source===base?'operator-rig':palette.rig):source===models.brute?'brute':zombieAppearances.find(id=>models[id]===source);
  const antenna=isHuman&&palette.rig==='radio-operator'?.28:0;
  const scale=(isHuman?height:height*.96)/Math.max(.001,size.y-antenna);
  fit.scale.setScalar(scale);
  fit.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  fit.add(model);
  const materials=tintActor(model,isHuman?palette:null,isMother,isMother?'brute':'infected');
  const fist=model.getObjectByName('Hand_R')??indexBones(model).get('RightHand');
  function dispose(){
    for(const material of materials.values())material.dispose();
  }
  return {fit,mixer,actions,fist,dispose};
}

export function makeStudioLighting(renderer){
  const scene=new T.Scene();
  scene.background=new T.Color(0x5a666c);
  const geometry=new T.PlaneGeometry(1,1);
  const panels=[];
  for(const [x,y,z,width,height,hex,power] of [
    [-2,3,2,4,3,0xe3edf7,2.3],[3,1,-2,2,3,0xbbd6ee,1.06],[0,3,-4,5,2,0xe5c8a0,1.36]
  ]){
    const material=new T.MeshBasicMaterial({color:new T.Color(hex).multiplyScalar(power),side:T.DoubleSide});
    const panel=new T.Mesh(geometry,material);
    panel.position.set(x,y,z); panel.scale.set(width,height,1); panel.lookAt(0,0,0);
    scene.add(panel);panels.push(material);
  }
  const generator=new T.PMREMGenerator(renderer);
  const target=generator.fromScene(scene,.038,.05,20,{size:128});
  generator.dispose();
  geometry.dispose();
  for(const material of panels)material.dispose();
  return target;
}


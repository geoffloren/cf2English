import {createRoutes} from './arena-routing.js';
import {addStadiumPlatform} from './stadium-platform.js';
import {importedCollision} from './imported-collision.js';
import * as T from './three.module.js';
import { GLTFLoader } from './GLTFLoader.js';

export const importedMaps={
  ring:'环形基地',canal:'战时运河城',
  stadium:'欧陆球场'
};

let current;
export async function loadImportedArena(id){
  if(!importedMaps[id]){current=null;return;}
  if(current?.id===id)return;
  const path='/assets/imported/'+id+'/';
  const [model,layout,buffer,routes,panorama]=await Promise.all([
    new GLTFLoader().loadAsync(path+'scene.glb'),
    fetch(path+'arena.json').then(response=>{
      if(!response.ok)throw Error('无法读取地图碰撞数据');
      return response.json();
    }),
    fetch(path+'collision.bin').then(r=>{if(!r.ok)throw Error('地图几何加载失败');return r.arrayBuffer();}),
    fetch(path+'routes.json').then(r=>{if(!r.ok)throw Error('出生点加载失败');return r.json();}),
    new T.TextureLoader().loadAsync('/assets/surroundings/'+surroundings[id].photo+'.webp')
  ]);
  panorama.colorSpace=T.SRGBColorSpace;
  panorama.mapping=T.EquirectangularReflectionMapping;
  current={id,panorama,model:model.scene,layout,geometry:importedCollision(buffer,layout),routes};
}

export function buildImportedArena(scene,id){
  const {model,layout,geometry,routes}=current;
  const world=new T.Group();
  scene.add(world);
  world.add(model);
  model.scale.setScalar(layout.scale);
  model.position.fromArray(layout.offset);
  const {nodes,spawns}=routes;
  const {nearest,route}=createRoutes(nodes);
  const start=new T.Vector3(...spawns[0]),eye=start.clone();
  eye.y+=1.57;
  let facing=0,bestView=-1;
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12;
    let clearance=0;
    for(const offset of [-.3,0,.3]){
      const dir=new T.Vector3(-Math.sin(angle+offset),0,-Math.cos(angle+offset));
      clearance+=geometry.trace(eye,dir,24)?.distance??24;
    }
    const ahead=start.clone().add(new T.Vector3(-Math.sin(angle)*4,0,-Math.cos(angle)*4));
    const node=nodes[nearest(ahead)];
    clearance-=3*Math.hypot(node[0]-ahead.x,node[2]-ahead.z);
    if(clearance>bestView){bestView=clearance;facing=angle;}
  }
  if(id==='stadium'){
    model.traverse(part=>{if(part.isMesh)part.receiveShadow=true;});
    addStadiumPlatform(world);
  }
  addEnvironment(scene,id,current.panorama);
  return {world,geometry,route,start,facing,spawns,colliders:[]};
}

// Match the direction and softness of the key light to each photograph.
const surroundings={
  ring:{photo:'overcast_industrial_courtyard',angle:1.7,sun:0xfff1d9,sky:0xd8e3e7,fog:0xaab6b7,key:1.05},
  canal:{photo:'venice_dawn_2',angle:2.6,sun:0xffdfb7,sky:0xdde2e8,fog:0xc4bbb1,key:1.65},
  stadium:{photo:'kloofendal_48d_partly_cloudy',angle:2.3,sun:0xffedd8,sky:0xd9e8f2,fog:0xcbd6db,key:1.65}
};
function addEnvironment(scene,id,texture){
  const look=surroundings[id];
  scene.background=texture;
  scene.backgroundRotation.y=look.angle;
  scene.environment=texture;
  scene.environmentRotation.y=look.angle;
  scene.environmentIntensity=.58;
  scene.backgroundIntensity=.85;
  scene.fog=new T.Fog(look.fog,35,125);
  for(const light of scene.children){
    if(light.isHemisphereLight){light.color.setHex(look.sky);light.intensity=1.12;}
    if(light.isDirectionalLight){light.color.setHex(look.sun);light.intensity=look.key;}
  }
}

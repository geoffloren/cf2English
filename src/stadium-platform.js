import * as T from './three.module.js';
import {refinedTextures} from './refined-art.js';

// Positions use the pitch centre as origin. The same solid parts supply the collision mesh.
export function stadiumParts(){
  const parts=[];
  function box(material,x,y,z,w,h,d,solid=true,angle=0){
    parts.push({material,x,y,z,w,h,d,solid,angle});
  }
  const deck=3.52;
  function post(x,z){
    box('iron',x,deck/2,z,.18,deck,.18);
    box('base',x,.06,z,.46,.12,.46);
    box('rail',x,deck-.35,z,.32,.14,.32,false);
  }
  function guard(x,z,length,alongZ=false){
    for(const h of [.48,.97])box('rail',x,deck+h,z,alongZ?.065:length,.065,alongZ?length:.065);
    const count=Math.ceil(length/1.55);
    for(let i=0;i<=count;i++){
      const t=length*(i/count-.5);
      box('iron',x+(alongZ?0:t),deck+.49,z+(alongZ?t:0),.075,.98,.075);
    }
  }
  box('deck',0,deck-.12,0,13.4,.24,3.6);
  for(const z of [-1.68,1.68]){
    box('iron',0,deck-.38,z,13.4,.28,.19);
    guard(0,z,6.2);
    for(const x of [-6.3,-3.8,3.8,6.3])post(x,z);
    for(const x of [-5.7,-3.7,-1.7,.3,2.3,4.3,6.3])
      box('rail',x,deck-.34,z+.102*Math.sign(z),.48,.09,.04,false);
  }
  for(const z of [-1.63,1.63]){
    box('iron',0,deck-.7,z,13,.09,.1,false);
    for(let i=-6;i<6;i++){
      box('alloy',i+.5,deck-.52,z,1.08,.065,.075,false);
      parts.at(-1).roll=(i%2?1:-1)*.32;
    }
  }
  for(const side of [-1,1]){
    const x=side*5,zDir=side;
    guard(side*6.57,0,3.36,true);
    guard(x,-zDir*1.68,3.1);
    for(let i=0;i<16;i++){
      const z=zDir*(1.8+(15.5-i)*.5),h=(i+1)*.22;
      box('deck',x,h-.085,z,2.84,.17,.5);
      box('edge',x,h-.025,z+zDir*.237,2.79,.05,.027,false);
      for(const offset of [-1.45,1.45]){
        box('iron',x+offset,h-.29,z,.13,.61,.5);
        if(i%3===0)box('iron',x+offset,h+.43,z,.07,.86,.07);
      }
    }
    for(const offset of [-1.45,1.45]){
      box('rail',x+offset,deck*.5+.98,zDir*5.8,.075,.08,8.72,true,zDir*Math.atan(.44));
    }
  }
  // Broadcast equipment cases on opposite flanks, with crossing lanes between clusters.
  function flightCase(x,z,w,d,h){
    box('case',x,h/2,z,w,h,d);
    for(const side of [-1,1]){
      for(const y of [.12,h-.09])box('alloy',x,y,z+side*d/2,w,.065,.045,false);
      for(const ex of [-1,1])box('alloy',x+ex*(w/2-.04),h/2,z+side*d/2,.08,h,.04,false);
      box('dark',x,h*.57,z+side*(d/2+.024),.47,.17,.03,false);
      box('alloy',x,h*.59,z+side*(d/2+.046),.32,.045,.024,false);
      for(const ex of [-1,1])box('rail',x+ex*w*.35,h*.78,z+side*(d/2+.04),.1,.14,.04,false);
    }
  }
  for(const side of [-1,1]){
    flightCase(side*9.4,-side*5.2,2.7,1.35,1.34);
    flightCase(side*11.6,-side*4.4,1.45,1.18,.82);
    flightCase(side*2.1,side*12.3,2.35,1.2,1.03);
    flightCase(side*.15,side*13.2,1.3,1,.65);
  }
  return parts;
}

export function addStadiumPlatform(world){
  const finishes={iron:[0x37454b,.6],base:[0x747878,.2],rail:[0xc79943,.48],deck:[0x697578,.64],edge:[0xe2bb60,.35],case:[0x3c5159,.33],alloy:[0x9ba9a7,.78],dark:[0x202728,.42]};
  const parts=stadiumParts(),unit=new T.BoxGeometry(),tmp=new T.Object3D();
  for(const [key,[color,metalness]] of Object.entries(finishes)){
    const set=parts.filter(p=>p.material===key);
    const mesh=new T.InstancedMesh(unit,new T.MeshStandardMaterial({color,metalness,roughness:.62,normalMap:refinedTextures['metal-normal']??null,normalScale:new T.Vector2(.18,.18)}),set.length);
    set.forEach((p,i)=>{
      tmp.position.set(p.x,p.y,p.z);tmp.scale.set(p.w,p.h,p.d);tmp.rotation.set(p.angle,0,p.roll??0);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);
    });
    mesh.castShadow=true;mesh.receiveShadow=true;world.add(mesh);
  }
}

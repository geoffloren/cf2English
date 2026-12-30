import * as T from './three.module.js';

const limit=72;
export function createCoinBurst(scene){
  const bodyGeometry=new T.CylinderGeometry(.056,.056,.015,14);
  bodyGeometry.rotateX(Math.PI/2);
  const faceGeometry=new T.CylinderGeometry(.041,.041,.017,10);
  faceGeometry.rotateX(Math.PI/2);
  const edge=new T.MeshStandardMaterial({
    color:0xe0a238,metalness:.66,roughness:.32,emissive:0x573107,emissiveIntensity:.65
  });
  const face=new T.MeshStandardMaterial({
    color:0xffd778,metalness:.55,roughness:.34,emissive:0x78430f,emissiveIntensity:.64
  });
  const stacks=[new T.InstancedMesh(bodyGeometry,edge,limit),new T.InstancedMesh(faceGeometry,face,limit)];
  for(const [index,coins] of stacks.entries()){
    coins.count=0;
    coins.name=index===0?'hit-gold-coins':'hit-gold-coin-inlays';
    coins.instanceMatrix.setUsage(T.DynamicDrawUsage);
    coins.frustumCulled=false;
    scene.add(coins);
  }
  const coins=[],pose=new T.Object3D();
  function emit(position,floor){
    for(let index=0;index<7;index++){
      if(coins.length===limit)coins.shift();
      const angle=index*Math.PI*2/7+Math.random()*.42;
      const radius=.65+Math.random()*1.7;
      coins.push({
        pos:position.clone(),
        velocity:new T.Vector3(Math.sin(angle)*radius,1.75+Math.random()*1.65,Math.cos(angle)*radius),
        floor:floor+.065, age:0,life:.60+Math.random()*.15, angle,
        spin:9+Math.random()*12
      });
    }
  }
  function update(dt){
    if(!coins.length)return;
    for(let i=coins.length-1;i>=0;i--){
      const coin=coins[i];
      coin.age+=dt;
      if(coin.age>=coin.life){coins.splice(i,1);continue;}
      coin.velocity.y-=9.5*dt;
      coin.pos.addScaledVector(coin.velocity,dt);
      if(coin.pos.y<coin.floor){
        coin.pos.y=coin.floor;
        if(coin.velocity.y<0)coin.velocity.y*=-.34;
        coin.velocity.x*=.64;
        coin.velocity.z*=.64;
      }
    }
    coins.forEach((coin,i)=>{
      pose.position.copy(coin.pos);
      pose.rotation.set(coin.angle+coin.age*coin.spin,.3+coin.angle+coin.age*5,coin.age*4);
      pose.scale.setScalar(Math.min(1,(coin.life-coin.age)*7));
      pose.updateMatrix();
      for(const stack of stacks)stack.setMatrixAt(i,pose.matrix);
    });
    for(const stack of stacks){
      stack.count=coins.length;
      stack.instanceMatrix.needsUpdate=true;
    }
  }
  return {emit,update};
}

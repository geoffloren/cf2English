import * as T from './three.module.js';

const CAPACITY=192;
const BRASS_COUNT=18;
const SCAR_COUNT=30;
const Z_AXIS=new T.Vector3(0,0,1);
const X_AXIS=new T.Vector3(1,0,0);

function texture(size, paint){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const context=canvas.getContext('2d');
  const image=context.createImageData(size,size);
  for(let row=0;row<size;row++){
    for(let col=0;col<size;col++){
      const x=(col+.5)/size*2-1,y=(row+.5)/size*2-1;
      image.data.set(paint(x,y),(row*size+col)*4);
    }
  }
  context.putImageData(image,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function flameTexture(elongated){
  return texture(128,(x,y)=>{
    const r=Math.hypot(x,y), angle=Math.atan2(y,x);
    const turbulence=.82+.16*Math.sin(32*x+11*y)*Math.cos(25*y-9*x);
    const jet=(Math.max(0,Math.cos(angle)))**13*.85;
    const tongues=(.56+.44*Math.cos(angle*5+.4*Math.sin(r*12)))**3;
    const rays=(.5+.5*Math.cos(angle*9+1.18))**7;
    const extent=elongated?.31+jet+.17*tongues:.32+.35*tongues+.23*rays;
    const flame=Math.max(0,1-r/extent)*turbulence;
    const core=Math.exp(-r*r*40);
    const alpha=Math.min(1,flame*1.41+core*.51)*Math.max(0,1-r)**.52;
    return [255,Math.min(255,119+175*core+105*flame),Math.min(235,40+205*core+65*flame),alpha*255];
  });
}

function dustTexture(){
  return texture(64,(x,y)=>{
    const rim=Math.max(0,1-Math.hypot(x*1.08,y));
    const wisps=.56+.23*Math.sin(11*x+4*y)*Math.cos(9*y)+.11*Math.cos(17*x-10*y);
    return [210,203,186,rim**1.55*wisps*255];
  });
}

function scarTexture(){
  return texture(64,(x,y)=>{
    const angle=Math.atan2(y,x);
    const rim=Math.hypot(x,y)*(1+.14*Math.cos(angle*9)+.11*Math.sin(angle*17));
    const alpha=Math.max(0,1-rim)*(.77+.2*Math.sin(41*x)*Math.cos(33*y));
    return [33,28,23,alpha*245];
  });
}

function makeStreaks(scene){
  const geometry=new T.BufferGeometry();
  const coords=new Float32Array(CAPACITY*6), colors=new Float32Array(CAPACITY*6);
  geometry.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));
  geometry.setDrawRange(0,0);
  const streaks=new T.LineSegments(geometry,new T.LineBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  }));
  streaks.name='shot-streaks';
  streaks.frustumCulled=false;
  scene.add(streaks);
  return {geometry,coords,colors};
}

export function createGunfire(scene,viewScene){
  const coreTexture=flameTexture(false);
  const plumeTexture=flameTexture(true);
  const smokeMap=dustTexture();
  const sootMap=scarTexture();
  const flash=new T.Group();
  flash.name='muzzle-flash';
  const core=new T.Sprite(new T.SpriteMaterial({
    map:coreTexture,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  }));
  const plume=new T.PlaneGeometry(1,1);
  for(const rotation of [0,Math.PI/2]){
    const jet=new T.Mesh(plume,new T.MeshBasicMaterial({
      map:plumeTexture,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
    }));
    jet.rotation.y=Math.PI/2;
    jet.rotateX(rotation);
    jet.position.z=-.042;
    flash.add(jet);
  }
  flash.add(core);
  flash.visible=false;
  viewScene.add(flash);
  const worldLight=new T.PointLight(0xffad57,0,9,2);
  worldLight.name='shot-light';
  scene.add(worldLight);
  const gunLight=new T.PointLight(0xffb668,0,3,2);
  viewScene.add(gunLight);
  const botFlashes=Array.from({length:8},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({
      map:coreTexture,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
    }));
    sprite.name='bot-muzzle';
    sprite.visible=false;
    scene.add(sprite);
    return {sprite,remaining:0};
  });
  let botFlashIndex=0;
  const streaks=makeStreaks(scene);
  const sparks=[],rays=[];
  const hotColor=new T.Color(0xffa653);
  const paleColor=new T.Color(0xffe2aa);
  const zeroColor=new T.Color(0);
  const tail=new T.Vector3();
  const tint=new T.Color();
  const velocity=new T.Vector3();
  const puffs=Array.from({length:28},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false}));
    sprite.visible=false;
    scene.add(sprite);
    return {sprite,age:0,life:0,drift:new T.Vector3()};
  });
  const scarGeo=new T.PlaneGeometry(1,1);
  const scarMat=new T.MeshBasicMaterial({map:sootMap,transparent:true,depthWrite:false,opacity:.73,polygonOffset:true,polygonOffsetFactor:-1});
  const scars=Array.from({length:SCAR_COUNT},()=>{
    const scar=new T.Mesh(scarGeo,scarMat);
    scar.name='impact-mark';
    scar.visible=false;
    scene.add(scar);
    return scar;
  });
  const brassGeo=new T.CylinderGeometry(.013,.014,.061,9);
  const brassMat=new T.MeshStandardMaterial({color:0xb48b50,metalness:.47,roughness:.36});
  const casings=Array.from({length:BRASS_COUNT},()=>{
    const mesh=new T.Mesh(brassGeo,brassMat);
    mesh.name='ejected-casing';
    mesh.visible=false;
    mesh.frustumCulled=false;
    viewScene.add(mesh);
    return {mesh,age:0,drift:new T.Vector3()};
  });
  let flashAge=Infinity,weight=1,casingIndex=0,puffIndex=0,scarIndex=0;

  function smoke(position,direction,isMuzzle){
    const puff=puffs[puffIndex++%puffs.length];
    puff.age=0;
    puff.life=isMuzzle?.42+Math.random()*.19:.44+Math.random()*.35;
    puff.size=isMuzzle?.22:.29+Math.random()*.09;
    puff.density=isMuzzle?.24:.32;
    puff.drift.copy(direction).multiplyScalar(isMuzzle?1.3:.62);
    puff.drift.y+=.43+Math.random()*.18;
    puff.sprite.position.copy(position);
    puff.sprite.scale.setScalar(puff.size);
    puff.sprite.material.rotation=Math.random()*6.28;
    puff.sprite.material.opacity=puff.density;
    puff.sprite.visible=true;
  }

  function fire(camera,anchor,power,tint){
    flashAge=0;
    weight=power;
    worldLight.color.setHex(tint??0xffad57);
    gunLight.color.setHex(tint??0xffb668);
    flash.position.copy(anchor);
    flash.visible=true;
    core.material.rotation=Math.random()*6.28;
    core.scale.setScalar(.57*power);
    const muzzle=camera.localToWorld(anchor.clone());
    const direction=camera.getWorldDirection(new T.Vector3());
    worldLight.position.copy(muzzle).addScaledVector(direction,.25);
    gunLight.position.copy(anchor).add(new T.Vector3(0,.07,-.13));
    smoke(muzzle.clone().addScaledVector(direction,.10),direction,true);

    const casing=casings[casingIndex++%casings.length];
    casing.age=0;
    casing.mesh.position.set(.36,-.24,-.54);
    casing.mesh.rotation.set(.2,.78,1.05);
    casing.mesh.visible=true;
    casing.drift.set(.95+Math.random()*.36,.61+Math.random()*.22,.24);
    return muzzle;
  }

  function tracer(origin,endpoint,power,color){
    const vector=endpoint.clone().sub(origin);
    const distance=vector.length();
    if(distance<1.2)return;
    if(rays.length>=14)rays.shift();
    rays.push({origin:origin.clone(),direction:vector.divideScalar(distance),distance,age:0,power,color:color?new T.Color(color):null});
  }

  function npcShot(muzzle,endpoint){
    const flash=botFlashes[botFlashIndex++%botFlashes.length];
    flash.remaining=.062;
    flash.sprite.position.copy(muzzle);
    flash.sprite.scale.setScalar(.57);
    flash.sprite.material.rotation=Math.random()*6.28;
    flash.sprite.material.opacity=1;
    flash.sprite.visible=true;
    tracer(muzzle,endpoint,.86);
  }

  function impact(position,normal,material='concrete'){
    const metal=material==='metal', offset=position.clone().addScaledVector(normal,.016);
    const count=metal?20:10;
    for(let i=0;i<count;i++){
      if(sparks.length>=CAPACITY-20)sparks.shift();
      const drift=new T.Vector3(Math.random()-.5,Math.random()-.36,Math.random()-.5);
      drift.addScaledVector(normal,.49+Math.random()*.72).normalize().multiplyScalar(3+Math.random()*9);
      const life=.095+Math.random()*(metal?.26:.17);
      sparks.push({position:offset.clone(),drift,age:0,life,hot:Math.random()>.34});
    }
    smoke(offset,normal,false);
    const mark=scars[scarIndex++%scars.length];
    mark.visible=true;
    mark.position.copy(offset).addScaledVector(normal,-.009);
    mark.quaternion.setFromUnitVectors(Z_AXIS,normal);
    mark.rotateZ(Math.random()*6.28);
    mark.scale.setScalar(metal?.067:.09+Math.random()*.065);
  }

  function update(dt){
    for(const burst of botFlashes){
      burst.remaining=Math.max(0,burst.remaining-Math.min(dt,.032));
      burst.sprite.visible=burst.remaining>0;
      burst.sprite.material.opacity=burst.remaining/.062;
    }
    flashAge+=Math.min(dt,.032);
    const pulse=Math.max(0,1-flashAge/(.045+weight*.008));
    flash.visible=pulse>0;
    const scale=.58+.34*weight;
    core.scale.setScalar((.37+.22*pulse)*scale);
    core.material.opacity=.94*pulse;
    for(const jet of flash.children.slice(0,2)){
      jet.scale.set((.72+.23*pulse)*scale,.42*scale,1);
      jet.material.opacity=.98*pulse;
    }
    worldLight.intensity=pulse*31*weight;
    gunLight.intensity=pulse*4.4*weight;
    for(const casing of casings){
      if(!casing.mesh.visible)continue;
      casing.age+=dt;
      if(casing.age>.47){casing.mesh.visible=false;continue;}
      casing.drift.y-=3.9*dt;
      casing.mesh.position.addScaledVector(casing.drift,dt);
      casing.mesh.rotateOnAxis(X_AXIS,dt*14);
      casing.mesh.rotateZ(dt*10);
    }
    for(const puff of puffs){
      if(!puff.sprite.visible)continue;
      puff.age+=dt;
      if(puff.age>=puff.life){puff.sprite.visible=false;continue;}
      const age=puff.age/puff.life;
      puff.sprite.position.addScaledVector(puff.drift,dt);
      puff.sprite.scale.setScalar(puff.size*(1+age*2.4));
      puff.sprite.material.opacity=puff.density*(1-age)**1.8;
      puff.sprite.material.rotation+=dt*.34;
    }

    let used=0;
    function line(a,b,head,foot){
      a.toArray(streaks.coords,used*6); b.toArray(streaks.coords,used*6+3);
      head.toArray(streaks.colors,used*6); foot.toArray(streaks.colors,used*6+3);
      used++;
    }
    for(let i=sparks.length-1;i>=0;i--){
      const spark=sparks[i];
      spark.age+=dt;
      if(spark.age>=spark.life){sparks.splice(i,1);continue;}
      spark.drift.y-=dt*13;
      spark.position.addScaledVector(spark.drift,dt);
      tail.copy(spark.position).addScaledVector(spark.drift,-Math.min(.022,spark.age+.008));
      tint.copy(spark.hot?paleColor:hotColor).multiplyScalar((1-spark.age/spark.life)**.65);
      line(spark.position,tail,tint,zeroColor);
    }
    for(let i=rays.length-1;i>=0;i--){
      const ray=rays[i];
      const duration=Math.max(.054,Math.min(.11,ray.distance/310));
      ray.age+=Math.min(dt,.025);
      if(ray.age>duration){rays.splice(i,1);continue;}
      const progress=ray.age/duration;
      const end=Math.min(ray.distance,ray.distance*(progress+.29));
      const start=Math.max(.6,end-(1+ray.power*.85));
      velocity.copy(ray.origin).addScaledVector(ray.direction,end);
      tail.copy(ray.origin).addScaledVector(ray.direction,start);
      tint.copy(ray.color??paleColor).multiplyScalar(.97-progress*.58);
      line(velocity,tail,tint,zeroColor);
    }
    streaks.geometry.setDrawRange(0,used*2);
    streaks.geometry.attributes.position.needsUpdate=true;
    streaks.geometry.attributes.color.needsUpdate=true;
  }
  return {fire,tracer,npcShot,impact,update};
}

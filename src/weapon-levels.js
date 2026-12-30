import * as T from './three.module.js';

export const weaponLevels=[
  {label:'标准火力',kind:'standard',tint:null},
  {label:'霰弹散射',kind:'scatter',tint:0xffcf8b,sound:'shotScatter'},
  {label:'机关枪火线',kind:'rotary',tint:0x6aceff,sound:'shotRotary'},
  {label:'火焰喷流',kind:'flame',tint:0xff893e,sound:'shotFlame'},
  {label:'爆破弹',kind:'blast',tint:0xff783f,sound:'shotHeavy'}
];

export function adjustWeaponLevel(level,correct,spelling=false){
  const change=correct?(spelling?2:1):-1;
  return Math.max(0,Math.min(weaponLevels.length-1,level+change));
}

const capacity=150;
const normalZ=new T.Vector3(0,0,1);

export function createLevelEffects(scene,gunfire){
  const positions=new Float32Array(capacity*3);
  const colors=new Float32Array(capacity*3);
  const sizes=new Float32Array(capacity);
  const fades=new Float32Array(capacity);
  const geometry=new T.BufferGeometry();
  for(const [name,array,components] of [
    ['position',positions,3],['tone',colors,3],['radius',sizes,1],['fade',fades,1]
  ])geometry.setAttribute(name,new T.BufferAttribute(array,components).setUsage(T.DynamicDrawUsage));
  geometry.setDrawRange(0,0);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{perspectiveScale:{value:600}},
    vertexShader:`
      attribute vec3 tone;
      attribute float radius;
      attribute float fade;
      uniform float perspectiveScale;
      varying vec3 tint;
      varying float intensity;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(radius*perspectiveScale/max(0.08,-eye.z),2.0,115.0);
        tint=tone;
        intensity=fade;
      }
    `,
    fragmentShader:`
      varying vec3 tint;
      varying float intensity;
      void main(){
        vec2 p=gl_PointCoord*2.0-1.0;
        float r=length(p);
        float w=.84+.16*cos(p.x*11.0-p.y*9.0)*sin(p.y*12.0);
        float a=(1.0-smoothstep(.13,1.0,r))*w;
        gl_FragColor=vec4(tint,a*intensity);
      }
    `
  });
  const cloud=new T.Points(geometry,material);
  cloud.name='upgraded-fire-particles';
  cloud.frustumCulled=false;
  scene.add(cloud);

  const ringGeometry=new T.RingGeometry(.82,1,36);
  const shockwaves=Array.from({length:8},()=>{
    const ring=new T.Mesh(ringGeometry,new T.MeshBasicMaterial({
      color:0xff9863,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,
      blending:T.AdditiveBlending,toneMapped:false
    }));
    ring.name='upgraded-shockwave';
    ring.visible=false;
    scene.add(ring);
    return {ring,age:0};
  });
  const fireLight=new T.PointLight(0xff8345,0,6,2);
  scene.add(fireLight);
  let nextWave=0,lightAge=0;
  const particles=[];
  const hot=new T.Color(0xffe6a9), cooled=new T.Color(0xdf481d), shade=new T.Color();
  function ember(position,velocity,size,life,heat,buoyancy=.7){
    if(particles.length===capacity)particles.shift();
    particles.push({position,velocity,size,life,heat,buoyancy,age:0});
  }

  function fire(kind,origin,direction,right,up,end,clip){
    if(kind==='standard')return;
    if(kind==='scatter'||kind==='rotary'){
      const scatter=kind==='scatter', count=scatter?6:3;
      for(let i=0;i<count;i++){
        const angle=2*Math.PI*i/count;
        const width=scatter?.047:.012;
        const spray=direction.clone().addScaledVector(right,Math.cos(angle)*width)
          .addScaledVector(up,Math.sin(angle)*width*.73).normalize();
        const start=origin.clone().addScaledVector(right,scatter?0:Math.cos(angle)*.1);
        gunfire.tracer(start,clip(start,spray,scatter?16:32),scatter?.53:1.37,scatter?0xffdb99:0x8cdfff);
      }
      return;
    }
    if(kind==='blast'){
      gunfire.tracer(origin,end,1.65,0xffb75f);
      return;
    }

    const length=Math.min(6.9,origin.distanceTo(end));
    for(let i=0;i<13;i++){
      const t=(i+.4)/13, angle=i*2.4;
      const size=.11+t*.32;
      const position=origin.clone().addScaledVector(direction,.48+Math.max(0,length-.48)*t)
        .addScaledVector(right,Math.cos(angle)*t*.23).addScaledVector(up,Math.sin(angle)*t*.2);
      const velocity=direction.clone().multiplyScalar(.47).addScaledVector(up,.13+t*.8);
      ember(position,velocity,size,.26+t*.17,.65+t*.27);
    }
  }

  function impact(kind,position,normal){
    if(kind!=='blast'&&kind!=='flame')return;
    const explosive=kind==='blast';
    const origin=position.clone().addScaledVector(normal,.055);
    const count=explosive?24:10;
    for(let i=0;i<count;i++){
      const velocity=new T.Vector3(Math.random()-.5,Math.random()-.43,Math.random()-.5)
        .addScaledVector(normal,.42).normalize().multiplyScalar(explosive?2.2+Math.random()*6:1+Math.random()*2.2);
      ember(origin.clone(),velocity,explosive?.23+Math.random()*.4:.14+Math.random()*.19,
        explosive?.31+Math.random()*.32:.20+Math.random()*.20,1,explosive?-2.8:1.4);
    }
    if(!explosive)return;
    const wave=shockwaves[nextWave++%shockwaves.length];
    wave.age=0;
    wave.ring.position.copy(origin);
    wave.ring.quaternion.setFromUnitVectors(normalZ,normal);
    wave.ring.scale.setScalar(.16);
    wave.ring.material.opacity=.9;
    wave.ring.visible=true;
    fireLight.position.copy(origin);
    lightAge=.23;
  }

  function update(dt){
    material.uniforms.perspectiveScale.value=window.innerHeight*.82;
    lightAge=Math.max(0,lightAge-dt);
    fireLight.intensity=lightAge*133;
    for(const wave of shockwaves){
      if(!wave.ring.visible)continue;
      wave.age+=dt;
      const t=wave.age/.44;
      if(t>=1){wave.ring.visible=false;continue;}
      wave.ring.scale.setScalar(.16+Math.sqrt(t)*1.43);
      wave.ring.material.opacity=(1-t)**1.6*.76;
    }
    if(!particles.length)return;
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];p.age+=dt;
      if(p.age>=p.life){particles.splice(i,1);continue;}
      p.velocity.y+=p.buoyancy*dt;
      p.position.addScaledVector(p.velocity,dt);
    }
    particles.forEach((p,i)=>{
      const t=p.age/p.life;
      p.position.toArray(positions,i*3);
      shade.copy(hot).lerp(cooled,Math.min(1,t+.21*(1-p.heat)));
      shade.toArray(colors,i*3);
      sizes[i]=p.size*(.44+Math.sin(t*2.45)*.91);
      fades[i]=(1-t)**1.28*.87;
    });
    geometry.setDrawRange(0,particles.length);
    for(const attribute of Object.values(geometry.attributes))attribute.needsUpdate=true;
  }
  return {fire,impact,update};
}


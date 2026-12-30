import * as T from './three.module.js';
import { buildExcavation } from './excavation.js';
import { refinedTextures } from './refined-art.js';
import { decorateArena } from './arena-scenery.js';

const grain = [
  ['concrete', '#797c72', 4, 2], ['floor', '#676c64', 2, 2],
  ['sandstone', '#a99270', 4, 2], ['paving', '#a18b6a', 3, 3],
  ['green', '#455d56', 12, 1], ['rust', '#80543d', 12, 1],
  ['steel', '#3c494b', 1, 1], ['wood', '#716349', 5, 1],
  ['brick', '#935d47', 5, 10], ['asphalt', '#393b37', 1, 1]
];

function surface(renderer, name, color, columns, rows) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const paint = canvas.getContext('2d');
  paint.fillStyle = color;
  paint.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9500; i++) {
    paint.fillStyle = Math.random() > .49 ? '#e4dfcd12' : '#090e1215';
    paint.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 5, 1 + Math.random() * 3);
  }
  for (let row = 0; row < rows; row++) {
    const height = 256 / rows, width = 256 / columns;
    const offset = row % 2 && ['brick','sandstone'].includes(name) ? -width / 2 : 0;
    paint.fillStyle = '#1a181765';
    if (rows > 1) paint.fillRect(0, row * height, 256, 2);
    for (let col = 0; col <= columns; col++) {
      const x = col * width + offset;
      if(name==='sandstone'){
        const tone=(Math.sin((row+24)*(col+3)*19.1)+1)*.09;
        paint.fillStyle='rgba(239,218,176,'+tone+')';
        paint.fillRect(x+2,row*height+2,width-2,height-2);
      }
      paint.fillStyle = '#18181378';
      paint.fillRect(x, row * height, 2, height);
      paint.fillStyle = '#ded0ac27';
      paint.fillRect(x + 2, row * height, 2, height);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return new T.MeshStandardMaterial({map, bumpMap: map, bumpScale: name==='sandstone'?.057:.035, roughness: .87});
}

function slabMaterial(renderer, concrete) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const paint=canvas.getContext('2d');
  paint.fillStyle='#51514c';
  paint.fillRect(0,0,512,512);
  for(let row=0;row<2;row++){
    for(let column=0;column<2;column++){
      const x=column*256+2, y=row*256+2;
      paint.fillStyle='#aead9f';
      paint.fillRect(x,y,252,252);
      if(concrete.map){
        paint.globalAlpha=.84;
        const image=concrete.map.image;
        const half=image.width/2;
        paint.drawImage(image,column*half,row*half,half,half,x,y,252,252);
        paint.globalAlpha=1;
      }
      paint.fillStyle=row===column?'#d1d2cd16':'#524a391c';
      paint.fillRect(x,y,252,252);
      paint.strokeStyle='#fffbec48';
      paint.strokeRect(x+.5,y+.5,251,251);
      paint.fillStyle='#23272350';
      paint.fillRect(x+1,y+249,250,2);
      for(let i=0;i<36;i++){
        paint.fillStyle=i%3?'#3b39363b':'#c8c8b853';
        paint.fillRect(x+1+((i*139)%245),y+((i*131)%9),2+i%6,1+i%3);
      }
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.055,roughness:.83});
}

export function buildArena(scene, renderer, id) {
  const depot = id === 'depot';
  const materials = {};
  for(const [key,finish,color,roughness,metalness] of [
    ['concrete','concrete',0xd6d0bd,.85,.06],['floor','concrete',0x848e84,.86,.04],
    ['steel','metal',0x84989e,.64,.41],['brick','brick',0xf9e7d7,.88,0],
    ['paving','paving',0xc2b396,.88,0],['wood','wood',0xc2aa88,.81,0],
    ['asphalt','concrete',0x414541,.91,0],['sandstone','sandstone',0xe9d6be,.96,0]
  ]){
    const map=refinedTextures[finish+'-color'],normalMap=refinedTextures[finish+'-normal'];
    if(!map||!normalMap)continue;
    materials[key]=new T.MeshStandardMaterial({
      color,map,normalMap,normalScale:new T.Vector2(.64,.64),roughness,metalness,
      roughnessMap:refinedTextures[finish+'-roughness']??null
    });
    if(key==='steel')materials[key].color.multiplyScalar(2.5);
  }
  const unused={depot:['paving','asphalt'],ruins:['brick','asphalt','floor','rust','green'],excavation:['floor','sandstone','paving','brick']};
  for(const args of grain){
    const key=args[0];
    if(!materials[key]&&!unused[id].includes(key))materials[key]=surface(renderer,...args);
  }
  const solidColor = (color, emissive = 0) => new T.MeshStandardMaterial({color, emissive, roughness: .75});
  Object.assign(materials, {
    trim: solidColor(0x344344), dark: solidColor(0x1d2628), yellow: solidColor(0xd5a344),
    light: solidColor(0xcaffff, 0xb4fbff), orange: solidColor(0xf6a449, 0xcc500e),
    copper: solidColor(0x5e493c)
  });
  const world = new T.Group();
  scene.add(world);
  const colliders = [];
  function block(x, y, z, width, height, depth, skin, solid = false, tiling = 3) {
    const geo = new T.BoxGeometry(width, height, depth);
    const uv = geo.attributes.uv;
    const sizes = [[depth,height],[depth,height],[width,depth],[width,depth],[width,height],[width,height]];
    sizes.forEach(([w,h], face) => {
      for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * Math.max(1,w/tiling), uv.getY(i) * Math.max(1,h/tiling));
    });
    const mesh = new T.Mesh(geo, materials[skin]);
    mesh.position.set(x,y+height/2,z);
    world.add(mesh);
    mesh.receiveShadow=true;
    if(height>=.45&&Math.max(width,depth)<24)mesh.castShadow=true;
    if(solid){
      const collider=new T.Box3(
        new T.Vector3(x-width/2,y,z-depth/2), new T.Vector3(x+width/2,y+height,z+depth/2)
      );
      collider.surface=['green','rust','steel','trim','dark','copper'].includes(skin)?'metal':'concrete';
      colliders.push(collider);
    }
    return mesh;
  }
  function pipe(x,y,z,r,length,axis,skin='copper') {
    const mesh = new T.Mesh(new T.CylinderGeometry(r,r,length,12),materials[skin]);
    if(axis==='x') mesh.rotation.z=Math.PI/2;
    if(axis==='z') mesh.rotation.x=Math.PI/2;
    mesh.position.set(x,y,z);
    world.add(mesh);
    return mesh;
  }
  function strut(a,b,thickness,skin) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const distance=start.distanceTo(end);
    const beam=new T.Mesh(new T.BoxGeometry(thickness,distance,thickness),materials[skin]);
    beam.position.copy(start).lerp(end,.5);
    beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
    world.add(beam);
  }
  function arch(x,y,z,radius) {
    materials.archStone??=materials.concrete.clone();
    materials.archStone.color.setHex(0xc5a477);
    for(let i=0;i<11;i++){
      const start=i*Math.PI/11+.021, end=(i+1)*Math.PI/11-.021;
      const shape=new T.Shape();
      shape.absarc(0,0,radius+.46,start,end,false);
      shape.lineTo(Math.cos(end)*radius,Math.sin(end)*radius);
      shape.absarc(0,0,radius,end,start,true);
      shape.closePath();
      const stone=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.55,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:1,curveSegments:2}),materials.archStone);
      stone.position.set(x,y,z-.275);
      stone.castShadow=true; stone.receiveShadow=true;
      world.add(stone);
      colliders.push(new T.Box3().setFromObject(stone));
    }
  }
  function sign(x,y,z, label, subtitle, rotation=0) {
    const canvas = document.createElement('canvas');
    canvas.width=512; canvas.height=128;
    const p=canvas.getContext('2d');
    p.fillStyle='#212628';
    p.fillRect(0,0,512,128);
    p.strokeStyle='#bd9858'; p.lineWidth=5; p.strokeRect(5,5,502,118);
    p.fillStyle='#edcf8d'; p.font='bold 47px Arial'; p.fillText(label,24,60);
    p.fillStyle='#d4e4de'; p.font='25px Arial'; p.fillText(subtitle,24,99);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(3.7,.925),new T.MeshBasicMaterial({map}));
    mesh.position.set(x,y,z); mesh.rotation.y=rotation; world.add(mesh); return mesh;
  }
  function stairs(x,z,width,count,direction,skin) {
    for(let i=0;i<count;i++){
      const height=(i+1)*.24, stepZ=z+i*direction*.57;
      block(x,0,stepZ,width,height,.57,skin,true);
      block(x,height,stepZ-direction*.265,width,.018,.043,depot?'yellow':'sandstone');
    }
  }
  function rail(x,y,z,length) {
    for (let i=-length/2+.1;i<length/2;i+=1.65) block(x,y,z+i,.09,.91,.09,'trim');
    block(x,y+.89,z,.10,.11,length,'yellow',true);
    // Leave the open rail visible while using its full height for movement.
    const top=colliders.pop();
    top.min.y=y;
    colliders.push(top);
    block(x,y+.38,z,.065,.055,length,'trim');
  }
  const kit = {scene,world,materials,colliders,block,pipe,strut,sign};
  if(id === 'excavation') {
    materials.slab=slabMaterial(renderer,materials.concrete);
    const arena = buildExcavation(kit);
    decorateArena(kit,id);
    return arena;
  }
  const walls = depot ? 'brick' : 'sandstone';
  block(0,-.35,0,46,.35,44,depot?'floor':'paving',false,depot?4.2:2.65);
  for (const z of [-22,22]) block(0,0,z,46,depot?9:5.5,1,walls,true);
  for (const x of [-23,23]) block(x,0,0,1,depot?5.4:5.5,44,walls,true);
  if(depot) {
    for(const x of [-18,18]) block(x,8.7,0,10,.35,44,'steel',true);
    for (const z of [-18,-12,-6,0,6,12,18]) {
      block(0,7.7,z,45,.24,.23,'trim');
      block(0,8.37,z,45,.15,.2,'trim');
      for(let x=-20;x<20;x+=2.8)strut([x,7.83,z],[x+1.4,8.43,z],.105,'trim');
      for (const x of [-21.5,21.5]) {
        block(x,0,z,.58,8.5,.62,'steel',true);
        block(x,0,z,.82,.72,.85,'yellow');
      }
    }
    for (const x of [-15,-6,6,15]) {
      pipe(x,7.1,0,.14,42,'z');
      for(const z of [-13,1,13]) {
        block(x,7.23,z,.8,.15,2.9,'dark');
        block(x,7.20,z,.55,.05,2.72,'light');
      }
    }
    const serviceLight=new T.PointLight(0x86d8ff,78,27); serviceLight.position.set(10,5.5,4); scene.add(serviceLight);
    const loadingLight=new T.PointLight(0xffa14a,85,23); loadingLight.position.set(-11,5,-12); scene.add(loadingLight);
    for (const [x,z,skin] of [[-10,3,'green'],[-12,-6,'rust'],[3,-12,'green'],[11,-10,'rust']]) {
      block(x,0,z,4.5,2.75,6,skin,true,4);
      block(x,2.75,z,4.6,.17,6.1,'steel',true);
      for(const side of [-1,1]) {
        for(const end of [-1,1]) block(x+side*2.2,0,z+end*2.97,.14,2.75,.15,'trim');
        for(let rib=-2.5;rib<2.55;rib+=.5) block(x+side*2.27,.16,z+rib,.085,2.36,.092,skin);
        pipe(x+side*.83,1.41,z+3.03,.046,2.48,'y','trim');
      }
      sign(x,1.66,z+3.07,skin==='green'?'CARGO':'HAZMAT','DEPOT',0).scale.setScalar(.55);

    }
    block(15,0,0,5,2.4,10,'steel',true);
    block(15,2.4,0,5,.12,10,'concrete',true);
    stairs(15,10.415,4.2,10,-1,'steel');
    stairs(15,-10.415,4.2,10,1,'steel');
    rail(12.48,2.52,0,9.7); rail(17.52,2.52,0,9.7);
    sign(15,1.38,5.012,'CATWALK','NORTH / SOUTH');
    block(0,0,-21.42,9,4.4,.25,'trim',true);
    for(let row=0;row<12;row++) block(0,.17+row*.35,-21.25,8.8,.08,.11,'steel');
    sign(0,5.15,-21.25,'LOADING 01','AUTHORIZED PERSONNEL');
    for(const x of [-17,-7]) {
      block(x,0,10,1.18,1.36,1.2,'wood',true);
      block(x,.17,10.615,1.13,.12,.04,'trim');
      block(x,1.07,10.615,1.13,.12,.04,'trim');
    }
    for(const x of [-4.5,4.5]) block(x,.006,6,.085,.013,17,'yellow');
  } else {
    for(const side of [-1,1]){
      for(let i=0;i<7;i++){
        const ridge=new T.Mesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:i%2?0x9e8267:0x846c58,roughness:1}));
        ridge.position.set(side*(31.5+i*4.5),2.1+i%3,-18-i*3);
        ridge.rotation.set(.15*i,.34*i,.18*i);
        ridge.scale.set(5.5,5+i%4,8.1);
        world.add(ridge);
      }
    }
    const entryLight=new T.PointLight(0xffb965,45,15); entryLight.position.set(0,4,-7); scene.add(entryLight);
    for(const x of [-19,-8,8,19]){
      for(const z of [-16,16]) {
        block(x,0,z,2.1,.45,2.1,'sandstone',true);
        block(x,.45,z,1.25,5.15,1.25,'sandstone',true);
        block(x,5.6,z,1.85,.4,1.85,'sandstone',true);
      }
    }
    for(const x of [-13.5,13.5]) {
      for(const z of [-16,16]){
        block(x,4.95,z,10.1,.99,1.38,'sandstone',true);
        arch(x,2.0,z,2.53);
        for(const offset of [-2.72,2.72]) block(x+offset,0,z,.78,2.24,1.12,'sandstone',true);
      }
      for(const z of [-7,5]) {
        block(x,0,z,5.15,2.65,1.85,'sandstone',true);
        block(x,2.65,z,5.35,.22,2.05,'sandstone',true);
        for(let k=-2;k<=2;k++) block(x+k,.25,z+.95,.46,.12,.06,'copper');
      }
    }
    block(0,0,0,12,2.4,10,'sandstone',true);
    block(0,2.4,0,12,.18,10,'paving',true);
    stairs(0,10.415,4.8,10,-1,'sandstone');
    stairs(0,-10.415,4.8,10,1,'sandstone');
    for(const x of [-5.4,5.4]){
      block(x,2.58,0,1.15,.7,9.7,'sandstone',true);
      for(const z of [-3.8,3.8]) block(x,3.28,z,1.01,.45,1,'sandstone',true);
    }
    for(const x of [-3.6,3.6]) block(x,2.58,-1.5,.85,2.9,1,'sandstone',true);
    block(0,5.48,-1.5,8.2,.4,1.32,'sandstone',true);
    arch(0,3.0,-1.5,2.44);
    sign(0,5.67,-.824,'RELAY STATION','SOUTH APPROACH');
    for(const x of [-1.4,1.4]){
      block(x,0,-17,1.6,1.16,1.42,'wood',true);
      block(x,1.16,-17,1.7,.12,1.5,'copper',true);
    }
    for(const x of [-8,8]){
      block(x,0,8,2,.56,1.8,'sandstone',true);
      block(x,.56,8,.77,1.88,.76,'sandstone',true);
      block(x,2.44,8,.95,.11,.91,'copper',true);
      block(x,2.55,8,.38,.22,.34,'orange');
    }
  }
  decorateArena(kit,id);
  return {
    world, colliders,
    start: new T.Vector3(depot?2.8:0,0,17.1),
    spawns: depot ? [[-7,13],[7,14],[10,7],[-5,5],[1,-7],[-15,-12],[15,-14],[-6,-17],[20,4]]
      : [[-6,12],[6,12],[-10,4],[10,4],[4,-12],[-10,-11],[11,-11],[0,-19],[16,11]]
  };
}





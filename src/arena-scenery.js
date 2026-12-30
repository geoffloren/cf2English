import * as T from './three.module.js';
import { mergeGeometries } from './BufferGeometryUtils.js';

function sky(world, dusty) {
  const sky = new T.Mesh(new T.SphereGeometry(93, 28, 16), new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: {value: new T.Color(dusty ? 0x668ea9 : 0x4081ba)},
      horizon: {value: new T.Color(dusty ? 0xe2c8a3 : 0xa8c1cc)}
    },
    vertexShader: 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: [
      'varying vec3 ray; uniform vec3 zenith, horizon;',
      'float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
      'float grain(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
      'return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),',
      'mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}',
      'void main(){ vec3 d=normalize(ray); vec3 p=d*vec3(7.,12.,7.)+vec3(7.,2.,4.);',
      'float n=grain(p)*.53+grain(p*2.13)*.26+grain(p*4.47)*.14+grain(p*9.02)*.07;',
      'float cloud=smoothstep(.46,.71,n)*smoothstep(0.,.3,d.y);',
      'vec3 color=mix(horizon,zenith,smoothstep(-.06,.78,d.y));',
      'float sun=pow(max(0.,dot(d,normalize(vec3(-.58,.53,.36)))),11.);',
      'gl_FragColor=vec4(mix(color,vec3(.76,.79,.81),cloud*.82)+vec3(.16,.102,.039)*sun,1.);',
      '#include <tonemapping_fragment>',
      '#include <colorspace_fragment>',
      '}'
    ].join('\n')
  }));
  sky.renderOrder = -100;
  world.add(sky);
}

function sceneryMaterials(materials) {
  const metal = (color, roughness = .61) => new T.MeshStandardMaterial({color, roughness, metalness:.37});
  const painted = (color, source) => new T.MeshStandardMaterial({
    color, map:source.map, normalMap:source.normalMap, normalScale:new T.Vector2(.3,.3), roughness:.82, metalness:.08
  });
  Object.assign(materials, {
    sheet: painted(0xbaaea0, materials.concrete),
    plaster: painted(0xdfcba7, materials.concrete),
    oxidized: painted(0x9c5232, materials.concrete),
    framework: metal(0x3d494d),
    galvanized: metal(0x899a9d),
    gasket: metal(0x141e23,.9),
    blueGlass: metal(0x3b5d69,.24),
    sandstoneEdge: painted(0xc1a57e, materials.concrete),
    ochre: painted(0xa26a41, materials.concrete),
    aqua: new T.MeshStandardMaterial({color:0x70ffed, emissive:0x0feada, emissiveIntensity:2.25}),
    warmLamp: new T.MeshStandardMaterial({color:0xffedbe, emissive:0xffc881, emissiveIntensity:1.7})
  });
}

// Wall decorations use coordinates measured across and out from the wall.
function wall(block, x, z, angle = 0) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return (u,y,offset,width,height,depth,skin,tile) => {
    const mesh = block(x+u*cos+offset*sin,y,z-u*sin+offset*cos,width,height,depth,skin,false,tile);
    mesh.rotation.y = angle;
    return mesh;
  };
}

function framedWindow(face, x, y, width, height, type) {
  const stone = type === 'stone';
  face(x,y-.055,.145,width+.24,height+.18,.25,stone?'sandstoneEdge':'framework');
  face(x,y,.268,width,height,.035,'gasket');
  face(x,y+.085,.282,width-.14,height-.16,.035,stone?'framework':'blueGlass');
  face(x,y+height*.49,.312,width,.056,.053,stone?'sandstoneEdge':'framework');
  const bars = stone ? 4 : 3;
  for(let i=1;i<bars;i++) face(x+width*(i/bars-.5),y+.08,.314,.035,height-.15,.052,'framework');
  face(x,y-.098,.202,width+.39,.105,.38,stone?'sandstoneEdge':'galvanized');
}

function floorDecal(world, x, z, width, depth, paint, y=.043) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  paint(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const decal = new T.Mesh(new T.PlaneGeometry(width,depth), new T.MeshBasicMaterial({
    map, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1
  }));
  decal.rotation.x = -Math.PI/2;
  decal.position.set(x,y,z);
  world.add(decal);
}

function marking(ctx, label, code, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 77px Arial';
  ctx.fillText(label,256,125);
  ctx.font = 'bold 36px monospace';
  ctx.fillText(code,256,173);
  ctx.fillRect(83,196,346,4);
  ctx.globalCompositeOperation = 'destination-out';
  for(let i=0;i<370;i++){
    ctx.globalAlpha = .26+(i%5)*.12;
    ctx.fillRect((i*137)%509,(i*113)%253,2+i%12,1+i%3);
  }
}

function drain(kit, x, z, length) {
  const {block}=kit;
  block(x,.005,z,.42,.02,length,'galvanized');
  block(x,.024,z,.32,.006,length-.06,'gasket');
  for(let offset=-length/2+.12;offset<length/2-.06;offset+=.11){
    block(x,.03,z+offset,.317,.007,.023,'framework');
  }
}

function shippingHardware(kit,x,z,w,h,d) {
  const {block,strut}=kit;
  for(const side of [-1,1]){
    const end = z+side*(d/2+.05);
    for(const y of [.09,h-.2]) block(x,y,end,w,.103,.11,'galvanized');
    for(const edge of [-1,1]){
      block(x+edge*(w/2-.09),.1,end,.088,h-.19,.122,'framework');
      block(x+edge*w*.25,.16,end,.105,h-.37,.071,'framework');
      for(const y of [.42,h-.48]) block(x+edge*w*.25,y,end+side*.05,.21,.105,.07,'galvanized');
      block(x+edge*w*.19,h*.47,end+side*.046,.285,.08,.075,'galvanized');
    }
    for(const endZ of [-1,1]){
      const xx=x+side*(w/2+.02), zz=z+endZ*(d/2-.16);
      block(xx,.014,zz,.076,.245,.26,'galvanized');
      block(xx,h-.25,zz,.076,.245,.26,'galvanized');
    }
    const xx=x+side*(w/2+.03);
    for(const y of [.165,h-.18]) block(xx,y,z,.066,.09,d-.24,'framework');
  }
  strut([x+.36,h-.08,z-d*.36],[x+.36,h-.08,z+d*.36],.03,'framework');
}

function warehouse(kit) {
  const {world,block,pipe,sign}=kit;
  sky(world,false);
  const north = wall(block,0,-21.51);
  north(0,4.62,.08,45.7,4.43,.14,'sheet',3.3);
  north(0,4.49,.14,45.7,.14,.21,'galvanized');
  north(0,8.89,.14,45.7,.18,.32,'framework');
  for(let x=-22.5;x<23;x+=.23){
    north(x,4.78,.155,.052,4.06,.055,'galvanized');
  }
  for(const x of [-15.5,-8.5,8.5,15.5]) framedWindow(north,x,6.53,2.5,1,'steel');
  for(const x of [-19.2,-5.35,5.35,19.2]){
    north(x,.08,.12,.22,8.82,.26,'framework');
    pipe(x+.22,4.3,-21.12,.072,8.18,'y','oxidized');
  }
  for(const x of [-14.3,13.3]) {
    const roof = new T.Shape();
    roof.moveTo(-5.8,0); roof.lineTo(5.8,0); roof.lineTo(0,1.83); roof.closePath();
    const gable = new T.Mesh(new T.ExtrudeGeometry(roof,{depth:.42,bevelEnabled:false}),kit.materials.sheet);
    gable.position.set(x,8.95,-22.33);
    gable.receiveShadow = true;
    world.add(gable);
    for(const side of [-1,1]) {
      const eave = block(x+side*2.89,9.82,-22.25,6.2,.16,.92,'framework');
      eave.rotation.z = -side*.305;
    }
  }
  for(const side of [-1,1]){
    const fence = wall(block,side*22.5,0,-side*Math.PI/2);
    fence(0,0,.048,43,.53,.105,'concrete');
    fence(0,5.26,0,43.5,.2,.43,'sandstoneEdge');
    fence(0,4.6,.01,43.5,.085,.16,'galvanized');
    for(let z=-19.5;z<=20;z+=4.9){
      fence(z,.47,.09,.23,4.78,.19,'sandstoneEdge');
      fence(z,4.75,.122,.29,.084,.18,'gasket');
    }
    for(const z of [-16,-4,8,18]) {
      const beam = block(side*17.75,8.55,z,10.4,.12,.13,'galvanized');
      beam.castShadow = true;
    }
    drain(kit,side*20.1,-12.5,4.35);
  }
  for(const x of [-4.6,4.6]){
    north(x,0,.52,.19,4.49,.24,'galvanized');
    north(x,4.39,.52,1.15,.32,.38,'framework');
    north(x,4.46,.734,.69,.106,.07,'warmLamp');
  }
  north(0,4.36,.51,9.45,.16,.26,'framework');
  north(0,4.29,.672,9.25,.081,.078,'yellow');
  sign(-12,3.71,-21.25,'WAREHOUSE 04','WEST LOADING YARD').scale.setScalar(.8);
  for(const [x,z] of [[-10,3],[-12,-6],[3,-12],[11,-10]]) shippingHardware(kit,x,z,4.5,2.75,6);
  floorDecal(world,0,14.2,6.5,3.25,ctx=>marking(ctx,'04','LOADING ONLY','#d9d2b67d'));
}

function village(kit) {
  const {world,block,pipe,strut}=kit;
  sky(world,true);
  const buildings = [
    [-19.4,-23.55,6.1,7.55],[-12.9,-23.7,6.75,6.35],[-4.9,-25,7.05,8.6],
    [2.6,-26,6.8,6.9],[9.5,-24,5.7,8.05],[16.7,-23.62,8.25,6.8],
    [-24.6,-10,4.3,7.35],[-24.85,.6,4.6,6.85],[24.5,-5.8,4.35,7.72],[24.6,6.6,3.85,6.45]
  ];
  for(const [x,z,w,h] of buildings){
    block(x,0,z,w,h,3.7,'plaster',false,2.5);
    block(x,h-.14,z,w+.23,.18,4,'sandstoneEdge');
    block(x,h+.04,z,w-.1,.41,3.87,'sandstone',false,2.5);
    const exterior = wall(block,x,z+1.84);
    exterior(0,h-.81,.08,w,.066,.16,'ochre');
    for(const u of [-w*.27,w*.27]) framedWindow(exterior,u,h-1.98,.77,1.03,'stone');
    if(w>6) {
      for(const u of [-w*.32,0,w*.32]) exterior(u,h+.42,0,.31,.25,.21,'sandstoneEdge');
    }
  }
  const north = wall(block,0,-21.51);
  for(const x of [-18.6,-9.2,8.3,18.9]){
    north(x,0,.035,5.5,5.4,.075,'plaster',2.6);
    for(const side of [-1,1]){
      north(x+side*2.58,.05,.061,.45,5.35,.20,'sandstone',2.7);
      north(x+side*.77,.05,.112,.185,2.27,.2,'sandstoneEdge');
    }
    north(x,.18,.117,1.5,2.15,.17,'gasket');
    north(x,.18,.213,1.26,2.04,.055,'wood');
    north(x,2.15,.152,1.95,.255,.25,'sandstoneEdge');
    north(x,.95,.255,1.25,.067,.066,'framework');
    framedWindow(north,x,3.13,1.35,1.06,'stone');
  }
  for(const z of [-21.22,21.22]) block(0,5.43,z,46,.11,.48,'sandstoneEdge');
  for(const x of [-22.14,22.14]){
    const street = wall(block,x,0,-Math.sign(x)*Math.PI/2);
    street(0,.01,-.17,43,.31,.34,'sandstoneEdge');
    street(0,5.42,-.12,43.5,.13,.48,'sandstoneEdge');
    for(const u of [-15,-7,3,13]){
      street(u,3.1,-.22,3.9,2.31,.16,'plaster');
      framedWindow(street,u,3.55,1.3,.99,'stone');
    }
  }
  for(const [x,z] of [[-11.4,-21.5],[15.4,-21.5]]){
    const awning=block(x,2.45,z+.54,2.35,.072,1.05,'ochre');
    awning.rotation.x=.23;
    for(const side of [-1,1]) strut([x+side*.92,2.03,z+.13],[x+side*.92,2.44,z+.99],.062,'framework');
  }
  for(const [x,z,h] of [[-3.85,-24.2,8.6],[15.5,-24,6.85],[-17.7,-24.25,7.6]]){
    pipe(x,h+.42,z,.48,.87,'y','galvanized');
    pipe(x,h+.9,z,.54,.12,'y','framework');
    pipe(x+.71,h+.41,z,.06,.86,'y','oxidized');
  }
  for(const x of [-1.4,1.4]){
    for(const bx of [-.66,.66]) block(x+bx,.03,-16.277,.09,1.07,.04,'framework');
    for(const y of [.15,.93]) block(x,y,-16.27,1.49,.095,.042,'sandstoneEdge');
    strut([x-.61,.26,-16.245],[x+.61,.92,-16.245],.079,'wood');
  }
  for(const x of [-5.85,5.85]) {
    block(x,3.25,0,.31,.082,9.65,'sandstoneEdge');
    block(x,.09,0,.13,.19,9.88,'sandstoneEdge');
  }
  drain(kit,8.7,13.6,2.35);
  drain(kit,-8.7,13.6,2.35);
}

function transferStation(kit) {
  const {scene,world,block,pipe,sign}=kit;
  const north=wall(block,0,-21.26);
  for(const side of [-1,1]){
    const lining=wall(block,side*22.18,0,-side*Math.PI/2);
    lining(0,.06,.01,43.4,.27,.11,'gasket');
    lining(0,.33,.026,43.4,.205,.13,'galvanized');
    lining(0,5.83,.19,43.4,.11,.35,'gasket');
    lining(0,5.72,.34,43.4,.055,.045,'aqua');
    for(let u=-19;u<=19;u+=3.45){
      lining(u,.58,.025,3.36,2.78,.09,'framework');
      lining(u,.68,.071,3.18,2.56,.04,'sheet',1.23);
      lining(u,1.04,.097,2.99,.062,.033,'galvanized');
      lining(u,2.95,.099,2.98,.063,.036,'galvanized');
      for(const edge of [-1,1]) lining(u+edge*1.46,2.22,.096,.072,.72,.035,'gasket');
      lining(u,3.76,.015,3.36,1.82,.09,'framework');
      lining(u,3.81,.06,3.17,1.72,.05,'sheet',1.34);
      lining(u,5.28,.093,3.12,.055,.048,'galvanized');
      lining(u,6.6,.137,.22,.89,.32,'galvanized');
      lining(u,6.75,.295,.12,.36,.038,'gasket');
    }
    pipe(side*21.79,6.61,0,.13,43.21,'z','oxidized');
    pipe(side*21.75,7.08,0,.186,43.21,'z','oxidized');
    for(let z=-18;z<=19;z+=3.4){
      pipe(side*21.75,7.08,z,.211,.135,'z','framework');
      pipe(side*21.79,6.61,z,.158,.113,'z','galvanized');
    }
    for(const z of [-7,4.6,14.4]){
      block(side*18.6,8.8,z,4.4,.23,2.6,'framework');
      block(side*18.6,8.776,z,3.98,.043,.26,'warmLamp');
      block(side*17.25,8.72,z,.28,.14,2.54,'galvanized');
      block(side*19.95,8.72,z,.28,.14,2.54,'galvanized');
    }
  }
  for(const x of [-17.6,-12.5,-7.4,9.7,14.8,19.9]){
    north(x,.34,.044,4.85,2.55,.13,'framework');
    north(x,.42,.118,4.65,2.37,.035,'sheet',1.6);
    north(x,2.59,.148,4.59,.045,.04,'galvanized');
    north(x,4.55,.06,4.68,1.48,.24,'framework');
    north(x,4.64,.19,4.32,1.31,.038,'sheet',1.54);
    north(x,4.74,.22,4.12,.052,.036,'galvanized');
  }
  north(1.65,4.48,.21,5.5,.24,.42,'framework');
  north(1.65,4.51,.443,4.85,.06,.065,'aqua');
  north(1.65,.02,.28,4.11,.14,.4,'galvanized');
  for(const side of [-1,1]){
    north(1.65+side*2.9,0,.21,.52,4.71,.42,'framework');
    north(1.65+side*2.9,1.02,.447,.13,2.35,.065,'aqua');
  }
  for(const [x,z,w,h,d] of [[7.6,-12,4.45,2.62,5.2],[18.8,5.2,2.9,2.37,4.72],[-17.3,-5,3.6,2.56,5.25]]) {
    shippingHardware(kit,x,z,w,h,d);
  }
  north(1.65,4.94,.2,1.95,.64,.38,'framework');
  sign(1.65,5.25,-20.848,'03','CARGO GATE').scale.setScalar(.49);
  for(const x of [-10,14]){
    const z=x<0?3.55:-.50;
    for(const side of [-1,1]){
      block(x+side*(x<0?2.7:2.3),2.405,z,.98,.16,.11,'framework');
      block(x+side*(x<0?2.7:2.3),2.45,z+.08,.8,.041,.055,'aqua');
    }
  }
  block(2.5,2.48,-3.46,16.88,.086,.045,'framework');
  block(2.5,2.501,-3.428,16.7,.024,.023,'aqua');
  for(const x of [-2.47,1.81,6.09]){
    block(x,2.475,-3.404,.085,.11,.043,'galvanized');
  }
  for(const [x,z,d] of [[-3.28,9.2,3.45],[6,3.9,2.6],[16.6,12,3.45]]) drain(kit,x,z,d);
  floorDecal(world,1.7,12.5,4.3,2.15,ctx=>marking(ctx,'03','TRANSFER','#adcec2a3'));
  floorDecal(world,1.7,-2.65,3.4,1.7,ctx=>marking(ctx,'C','LOW CLEARANCE','#d0ae7187'));
  for(const [x,y,z,power] of [[1.65,2.42,-19.9,54],[1.9,2.31,-3.05,24]]){
    const glow = new T.PointLight(0x43e1db,power,8,2);
    glow.position.set(x,y,z);
    scene.add(glow);
  }
}

// Combine repeated opaque trim within each sector to limit draw calls.
function batchTrim(world) {
  const buckets = new Map();
  for(const mesh of world.children){
    if(!mesh.isMesh || mesh.isInstancedMesh || mesh.geometry.type!=='BoxGeometry') continue;
    const material=mesh.material;
    const {x,z}=mesh.position;
    const sector=[Math.floor(x/16),Math.floor(z/16),mesh.castShadow,mesh.receiveShadow].join(',');
    if(!buckets.has(material)) buckets.set(material,new Map());
    const zones=buckets.get(material);
    if(!zones.has(sector)) zones.set(sector,[]);
    zones.get(sector).push(mesh);
  }
  for(const [material,zones] of buckets){
    for(const meshes of zones.values()){
      if(meshes.length<3) continue;
      const parts=meshes.map(mesh=>{
        mesh.updateMatrix();
        return mesh.geometry.applyMatrix4(mesh.matrix);
      });
      const trimmed=new T.Mesh(mergeGeometries(parts),material);
      trimmed.castShadow=meshes[0].castShadow;
      trimmed.receiveShadow=meshes[0].receiveShadow;
      world.add(trimmed);
      for(const mesh of meshes) {
        world.remove(mesh);
        mesh.geometry.dispose();
      }
    }
  }
}

export function decorateArena(kit,id) {
  sceneryMaterials(kit.materials);
  ({depot:warehouse,ruins:village,excavation:transferStation})[id](kit);
  batchTrim(kit.world);
}

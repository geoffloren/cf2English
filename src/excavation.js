import * as T from './three.module.js';
import { refinedTextures } from './refined-art.js';

function rockMaterial() {
  const map=refinedTextures['rock-color'];
  if(map) return new T.MeshStandardMaterial({
    color:0xb4aaa3,map,normalMap:refinedTextures['rock-normal'],normalScale:new T.Vector2(.69,.69),
    roughness:1,roughnessMap:refinedTextures['rock-roughness'],side:T.DoubleSide
  });
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size,size);
  const rand = (x,y) => {
    const value = Math.sin(x*127.1+y*311.7)*43758.5453;
    return value-Math.floor(value);
  };
  function noise(x,y,period) {
    const a = Math.floor(x), b = Math.floor(y);
    const wrap = n => ((n%period)+period)%period;
    const u = x-a, v = y-b;
    const smooth = t => t*t*(3-2*t);
    const mix = (p,q,t) => p+(q-p)*t;
    return mix(mix(rand(wrap(a),wrap(b)),rand(wrap(a+1),wrap(b)),smooth(u)),
      mix(rand(wrap(a),wrap(b+1)),rand(wrap(a+1),wrap(b+1)),smooth(u)),smooth(v));
  }
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const u=x/size, v=y/size;
      const broad=noise(u*5,v*5,5), medium=noise(u*14,v*14,14);
      const fine=noise(u*52,v*52,52);
      const strata=(.5+.5*Math.sin(2*Math.PI*(v*7+u*2+broad*1.1)))**10;
      const shade=57+broad*63+medium*26+fine*18-strata*24;
      const i=(y*size+x)*4;
      image.data.set([shade*1.14,shade*1.03,shade*.88,255],i);
    }
  }
  context.putImageData(image,0,0);
  const fallback=new T.CanvasTexture(canvas);
  fallback.colorSpace=T.SRGBColorSpace;
  fallback.wrapS=fallback.wrapT=T.RepeatWrapping;
  return new T.MeshStandardMaterial({map:fallback,bumpMap:fallback,bumpScale:.26,roughness:.95,side:T.DoubleSide});
}

export function buildExcavation({scene,world,materials,colliders,block,pipe,strut,sign}) {
  const startIndex=world.children.length;
  const deck=.24*11;
  const upper=deck+.24*7;
  const rock=rockMaterial();
  function repeatRock(geometry,x,y) {
    const uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*x,uv.getY(i)*y);
  }
  function collider(x,y,z,w,h,d){
    colliders.push(new T.Box3(
      new T.Vector3(x-w/2,y,z-d/2),
      new T.Vector3(x+w/2,y+h,z+d/2)
    ));
  }

  // The rock surfaces recede behind the retaining walls, outside the playable floor.
  const caveGeometry=new T.PlaneGeometry(50,49,24,24);
  caveGeometry.rotateX(-Math.PI/2);
  repeatRock(caveGeometry,5.4,5.2);
  const vertices=caveGeometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i), z=vertices.getZ(i);
    const top=13.4-2.8*(Math.abs(x)/25)**2.2;
    vertices.setY(i,top+Math.sin(x*.51+z*.39)*.76+Math.cos(z*.77-x*.27)*.63);
  }
  caveGeometry.computeVertexNormals();
  const roof=new T.Mesh(caveGeometry,rock);
  roof.receiveShadow=true;
  world.add(roof);
  for(const side of [-1,1]){
    const wallGeometry=new T.PlaneGeometry(47,12.5,25,12);
    repeatRock(wallGeometry,5.05,1.45);
    const positions=wallGeometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i);
      positions.setZ(i,Math.sin(x*.67+y*.83)*.65+Math.cos(x*.33-y*1.1)*.6);
    }
    wallGeometry.computeVertexNormals();
    const sideWall=new T.Mesh(wallGeometry,rock);
    sideWall.position.set(side*24,6,0);
    sideWall.rotation.y=Math.PI/2;
    world.add(sideWall);
    const endWall=sideWall.clone();
    endWall.position.set(0,6,side*22.5);
    endWall.rotation.y=0;
    world.add(endWall);
  }

  block(0,-.3,0,46,.3,44,'slab',false,2.87);
  block(1.7,.003,5,5.2,.012,32,'asphalt',false,3.2);
  for(const x of [-.95,4.35])block(x,.019,5,.08,.018,32,'yellow');
  for(const z of [-21.7,21.7])block(0,0,z,46,11.5,.8,'concrete',true);
  for(const x of [-22.6,22.6]){
    block(x,0,0,.8,10.5,44,'concrete',true);
    // Recessed structural rhythm and raised utility lines.
    for(const z of [-18,-12,-6,0,6,12,18]){
      block(x*.965,0,z,.52,7.6,.7,'steel',true);
      block(x*.961,.05,z,.62,.43,.94,'trim',true);
    }
    for(const y of [3.05,6.75])pipe(x*.98,y,0,.12,43,'z','copper');
    block(x*.986,6.25,0,.35,.21,43,'trim');
  }

  function crate(x,y,z,w,h,d,skin='green'){
    block(x,y,z,w,h,d,skin,true,4.4);
    for(const side of [-1,1]){
      block(x+side*(w/2+.015),y+.045,z,.065,.12,d+.04,'trim');
      block(x+side*(w/2+.015),y+h-.19,z,.065,.13,d+.04,'trim');
      for(const end of [-1,1]){
        block(x+side*(w/2-.13),y,z+end*(d/2-.08),.2,h,.23,'steel');
      }
    }
    for(const edge of [-1,1]){
      block(x,y+h-.105,z+edge*(d/2-.08),w,.11,.17,'steel');
      block(x,y+.06,z+edge*(d/2-.08),w,.11,.17,'steel');
    }
    for(let rib=-w/2+.37;rib<w/2-.2;rib+=.36)block(x+rib,y+.22,z+d/2+.013,.045,h-.44,.04,'trim');
    for(const side of [-1,1])pipe(x+side*w*.23,y+h*.5,z+d/2+.07,.045,h*.74,'y','steel');
    const label=skin==='wood'?'TOOLING':skin==='rust'?'FILTERS':'ORE SUPPLY';
    sign(x,y+h*.55,z+d/2+.12,label,'EXCAVATION').scale.setScalar(Math.min(.72,w/4.1));
  }

  function stairs(x,firstZ,width,count,baseY){
    for(let i=0;i<count;i++){
      const z=firstZ-i*.57;
      const rise=(i+1)*.24;
      block(x,baseY,z,width,rise,.57,'steel',true);
      block(x,baseY+rise,z+.25,width,.018,.065,'yellow');
    }
  }

  function platform(x,top,z,width,depth,skin='steel'){
    block(x,top-.28,z,width,.28,depth,skin,true);
    block(x,top-.27,z+depth/2-.04,width,.045,.083,'yellow');
  }

  function rail(x,y,z,length,axis='x'){
    const alongX=axis==='x';
    const w=alongX?length:.08,d=alongX?.08:length;
    block(x,y+.82,z,w,.09,d,'yellow');
    block(x,y+.36,z,w,.063,d,'steel');
    for(let i=-length*.5+.08;i<length/2;i+=1.15)block(x+(alongX?i:0),y,z+(alongX?0:i),.065,.86,.065,'trim');
    collider(x,y,z,w,.92,d);
  }

  function grate(x,y,z,length,height){
    const wire=new T.InstancedMesh(new T.BoxGeometry(1,1,1),materials.steel,Math.ceil(length/.23)+Math.ceil(height/.17));
    const dummy=new T.Object3D();
    let index=0;
    for(let offset=.12;offset<length;offset+=.23){
      dummy.position.set(x-length/2+offset,y+height/2,z);
      dummy.scale.set(.028,height,.035);
      dummy.updateMatrix();
      wire.setMatrixAt(index++,dummy.matrix);
    }
    for(let offset=.085;offset<height;offset+=.17){
      dummy.position.set(x,y+offset,z);
      dummy.scale.set(length,.032,.045);
      dummy.updateMatrix();
      wire.setMatrixAt(index++,dummy.matrix);
    }
    wire.count=index;
    wire.instanceMatrix.needsUpdate=true;
    world.add(wire);
    for(const end of [-1,1])block(x+end*length/2,y,z,.13,height+.05,.18,'trim');
    block(x,y+height,z,length,.09,.16,'trim');
    collider(x,y,z,length+.13,height,.18);
  }

  function lamp(x,y,z,color,intensity){
    pipe(x,y+.7,z,.045,1.4,'y','dark');
    block(x,y,z,.84,.11,.52,'dark');
    block(x,y-.032,z,.61,.035,.365,'light');
    const light=new T.PointLight(color,intensity,19,2);
    light.position.set(x,y-.26,z);
    scene.add(light);
  }

  // The southwest stair climbs beside the loading deck, with an open lane below.
  stairs(-10,8.985,3.5,11,0);
  platform(-10,deck,-2.5,8,12);
  for(const [x,z] of [[-13.2,-7.6],[-13.2,1.1],[-6.8,-6.9],[-6.8,-.7]]){
    block(x,0,z,.82,deck-.28,.82,'concrete',true);
    block(x,deck-.64,z,1.04,.27,1.04,'steel');
  }
  rail(-13.95,deck,-2.5,12,'z');
  rail(-6.05,deck,.25,6.5,'z');
  rail(-6.85,deck,3.45,1.46);
  rail(-13.15,deck,3.45,1.46);

  // A narrow bridge joins the east loading deck and leaves a clear ground route below.
  platform(2.5,deck,-5,17,3);
  for(const x of [-4.5,0,4.5,9]){
    strut([x-1,deck-.28,-6.43],[x+.8,deck-.69,-6.43],.08,'copper');
    strut([x+.8,deck-.69,-6.43],[x+2.1,deck-.28,-6.43],.08,'copper');
  }
  rail(2.5,deck,-6.44,17);
  rail(2.5,deck,-3.56,17);
  platform(14,deck,-4,6,7);
  stairs(14,5.485,3.3,11,0);
  rail(16.93,deck,-4,7,'z');
  rail(11.07,deck,-2,2.8,'z');
  grate(14,deck,-7.32,5.65,1.65);
  crate(15.3,deck,-5,.98,1.07,1.12,'wood');

  // The upper winch deck can be reached from the loading deck by a second flight.
  stairs(-10,-6.505,2.9,7,deck);
  platform(-10,upper,-13.25,8,6.1,'concrete');
  for(const x of [-13,-7]){
    block(x,0,-14.7,1.05,upper-.28,1.0,'concrete',true);
    block(x,.12,-14.7,1.3,.22,1.26,'steel');
  }
  rail(-13.94,upper,-13.25,6.1,'z');
  rail(-6.06,upper,-13.25,6.1,'z');
  rail(-10,upper,-16.22,8);
  for(const x of [-12.75,-7.25])rail(x,upper,-10.25,2.4);
  crate(-12,upper,-13.8,1.48,1.35,1.6,'wood');

  crate(-17.3,0,-5,3.6,2.56,5.25);
  crate(-17.3,2.56,-5,3.36,2.48,5.1,'rust');
  crate(7.6,0,-12,4.45,2.62,5.2);
  crate(7.6,2.62,-12.27,4.02,2.46,4.65);
  crate(18.8,0,5.2,2.9,2.37,4.72,'rust');
  crate(-4.9,0,12,2.6,1.28,1.75,'wood');
  crate(7.5,0,11.8,2.25,1.36,2.05,'wood');
  for(const x of [-20,-2,20])crate(x,0,-17.2,2.2,1.4,2.17,'wood');

  // The east service lane and the west loading lane loop around the central floor.
  for(const [x,z,w,d] of [[-2.15,9,.55,5.05],[5.2,5.5,.55,4.1],[18.9,-6,3.95,.61],[-16.7,8,.58,4.7]]){
    block(x,0,z,w,1.32,d,'concrete',true);
    block(x,1.32,z,w+.07,.11,d+.07,'steel',true);
    block(x,.04,z,w+.038,.16,d+.038,'trim');
    for(const side of [-1,1]){
      const band=block(x+side*(w-.16)/2,1.31,z+side*(d-.16)/2,.154,.13,.154,'yellow');
      band.castShadow=false;
    }
  }
  grate(19.75,0,-11.7,4.45,2.32);
  grate(-18.85,0,13.1,4.8,2.32);
  sign(1.65,6.14,-20.97,'DEEP TRANSFER','SUBLEVEL  /  EXCAVATION');
  block(1.65,0,-21.1,4.45,4.1,.58,'dark',true);
  const bulkhead=new T.Mesh(new T.TorusGeometry(2.14,.16,8,32),materials.steel);
  bulkhead.position.set(1.65,2.05,-20.77);
  world.add(bulkhead);
  for(let y=.31;y<4;y+=.28)block(1.65,y,-20.77,4.13,.05,.07,'steel');
  sign(-10,1.95,2.85,'LOADING DECK','WEST ACCESS').scale.setScalar(.76);

  for(const z of [-14,-3,9]){
    block(0,10.2,z,43,.21,.29,'steel');
    block(0,10.98,z,43,.18,.24,'trim');
    for(let x=-20;x<19;x+=2.75){
      strut([x,10.3,z],[x+1.37,11,z],.10,'steel');
      strut([x+1.37,11,z],[x+2.75,10.3,z],.10,'steel');
    }
  }
  for(const x of [-18.5,-12.5,-6.5,8.4,14.3,20.1]){
    block(x,0,-20.98,.5,8.4,.52,'steel',true);
    block(x,.04,-20.67,.78,.39,.37,'trim',true);
    block(x,7.04,-20.71,2.65,.85,.29,'dark');
    for(let row=0;row<5;row++)block(x,7.15+row*.13,-20.54,2.46,.034,.055,'steel');
  }
  for(const y of [3.2,5.3,8.23])pipe(0,y,-20.83,.1,43,'x');
  for(const x of [-16.8,15.7]){
    block(x,4.32,-20.9,6.3,.22,.7,'steel');
    block(x,4.09,-20.75,5.6,.075,.56,'yellow');
  }

  function bollard(x,z){
    block(x,.01,z,1.9,.15,1.75,'steel',true);
    const casing=new T.Mesh(new T.CylinderGeometry(.72,.98,1.35,10),materials.concrete);
    casing.position.set(x,.835,z);
    world.add(casing);
    pipe(x,1.54,z,.75,.13,'y','steel');
    pipe(x,1.44,z,.76,.065,'y','yellow');
    collider(x,.14,z,1.72,1.46,1.72);
  }
  bollard(-3.95,-1.25);
  bollard(7.2,2.2);
  crate(-17.7,0,4.6,2.42,1.32,2.4,'wood');
  crate(6.8,0,-7.9,1.95,1.29,1.5,'wood');

  for(const x of [-11.9,-7.95]){
    for(const offset of [-.17,.17])pipe(x+offset,7.2,-10.45,.045,5.75,'y','copper');
    const wheel=new T.Mesh(new T.CylinderGeometry(.4,.4,.23,16),materials.steel);
    wheel.rotation.z=Math.PI/2;
    wheel.position.set(x,9.92,-10.45);
    world.add(wheel);
    block(x,9.66,-10.45,.68,.52,.56,'dark');
  }
  for(let z=-16;z<18;z+=3.4){
    block(1.7,.022,z,.09,.01,1.16,'concrete');
  }
  lamp(-9,7.6,5,0xffd49a,162);
  lamp(1.7,7.9,-4.6,0xffe2b1,205);
  lamp(13.6,6.9,-4.7,0x95d5d4,156);
  lamp(5.6,6.3,17.8,0xc4dcca,156);
  lamp(-12,7.5,-12,0xffc786,127);
  lamp(0,2.29,-5,0xa8d9cc,38);

  for(const mesh of world.children.slice(startIndex)){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.material===rock)continue;
    mesh.receiveShadow=true;
    mesh.geometry.computeBoundingBox();
    const size=mesh.geometry.boundingBox.getSize(new T.Vector3());
    mesh.castShadow=size.y>.3&&size.x<25&&size.z<25&&Math.max(size.x,size.z)>.3;
  }
  return {
    world,colliders,start:new T.Vector3(2,0,17.8),
    spawns:[[-11,12],[10,12],[-5,6],[8,1],[0,-10],[-18,-12],[16,-15],[-8,-18],[20,12]]
  };
}



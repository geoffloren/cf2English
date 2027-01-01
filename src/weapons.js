import * as T from './three.module.js';
import { decorateWeapon } from './weapon-finishes.js';

export const weapons = [
  {id:'sentinel',name:'哨兵 AR-30',type:'步枪',role:'均衡突击',capacity:30,damage:120,interval:.115,reload:1.18,recoil:1,spread:.011,range:60,auto:true,shape:'carbine',shell:0x577064,accent:0xb2ab88,finish:'阳极灰绿'},
  {id:'raven',name:'黑隼 BR-24',type:'步枪',role:'中距压制',capacity:24,damage:174,interval:.22,reload:1.38,recoil:1.24,spread:.007,range:72,auto:true,shape:'marksman',shell:0x464f54,accent:0x8a9da5,finish:'石墨灰'},
  {id:'dune',name:'沙脊 AR-36',type:'步枪',role:'持续火力',capacity:36,damage:102,interval:.096,reload:1.31,recoil:.9,spread:.014,range:53,auto:true,shape:'bullpup',shell:0x9d8054,accent:0xaea28a,finish:'消光沙色'},
  {id:'viper',name:'游蝰 SM-32',type:'冲锋枪',role:'近距机动',capacity:32,damage:77,interval:.072,reload:.92,recoil:.69,spread:.026,range:33,auto:true,shape:'compact',shell:0x4e626f,accent:0x649f9f,finish:'蓝灰合金'},
  {id:'wasp',name:'胡蜂 SM-42',type:'冲锋枪',role:'高射速扫射',capacity:42,damage:66,interval:.061,reload:1.05,recoil:.75,spread:.032,range:29,auto:true,shape:'pdw',shell:0x71674b,accent:0xc0944f,finish:'深橄榄色'},
  {id:'hammer',name:'破门 SG-8',type:'霰弹枪',role:'近距离击退',capacity:8,damage:47,pellets:7,interval:.61,reload:1.58,recoil:1.56,spread:.115,range:20,auto:false,shape:'pump',shell:0x63483b,accent:0xa27848,finish:'棕铁'},
  {id:'anvil',name:'铁砧 MG-60',type:'轻机枪',role:'据点火力',capacity:60,damage:95,interval:.087,reload:2.18,recoil:1.12,spread:.021,range:52,auto:true,shape:'support',shell:0x66715b,accent:0xaa9c63,finish:'军绿'},
  {id:'awp',name:'AWP 狙击枪',type:'精确步枪',role:'右键开镜 · 单发拉栓',capacity:5,damage:480,interval:1.35,reload:2.65,recoil:1.85,spread:.019,range:105,auto:false,shape:'long',shell:0x505841,accent:0x929b82,finish:'消音型',zoom:4},
  {id:'watcher',name:'望塔 MR-12',type:'精确步枪',role:'远距单发',capacity:12,damage:238,interval:.41,reload:1.51,recoil:1.45,spread:.002,range:89,auto:false,shape:'long',shell:0x67737a,accent:0xa2bfc1,finish:'灰蓝'}
];

const collection = [
  {base:'sentinel',id:'tidal-crown',name:'雪汐 AR-30',collection:'wave',shell:0xc2cbd3,accent:0xbb943f,finish:'冰银甲片 · 蓝晶嵌线',flash:0x9cdfff},
  {base:'viper',id:'red-seal',name:'赤印 SM-32',collection:'lacquer',shell:0x91222c,accent:0xd8ac61,finish:'朱漆枪身 · 鎏金纹饰',flash:0xffad63},
  {base:'anvil',id:'furnace-heart',name:'炉心 MG-60',collection:'reactor',shell:0x333b43,accent:0xc69b54,finish:'枪灰鳍片 · 橙红反应芯',flash:0xff9750},
  {base:'dune',id:'hive-signal',name:'巢信 AR-36',collection:'hive',shell:0x253232,accent:0xc5a843,finish:'深色底壳 · 荧光蜂巢',flash:0x6cf2d8}
];
for(const appearance of collection){
  const parent=weapons.find(weapon=>weapon.id===appearance.base);
  weapons.push({...parent,...appearance});
}

const storageKey='quarantine.primaryWeapon';
let loadout=weapons[0];
try{
  loadout=weapons.find(weapon=>weapon.id===localStorage.getItem(storageKey))??loadout;
}catch{}
export const equippedWeapon=()=>loadout;
export function equipWeapon(weapon){
  loadout=weapon;
  try{localStorage.setItem(storageKey,weapon.id);}catch{}
}

function brushedFinish(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const context=canvas.getContext('2d');
  const pixels=context.createImageData(128,128);
  for(let i=0;i<128*128;i++){
    const row=Math.floor(i/128), col=i%128;
    const grain=Math.sin(row*137.02+col*64.5)*.5+.5;
    const score=Math.sin(row*.43+Math.sin(col*.073)*.74)*.5+.5;
    const value=Math.round(202+grain*27+score*25);
    pixels.data.set([value,value,value,255],i*4);
  }
  context.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  return texture;
}

// These meshes share a coordinate convention: +X points toward the muzzle.
export function createWeaponModel(weapon){
  const root=new T.Group();
  root.name=weapon.id;
  const finish=brushedFinish();
  const metal=new T.MeshStandardMaterial({color:0x343d42,map:finish,metalness:.42,roughness:.48});
  const edge=new T.MeshStandardMaterial({color:0x788589,map:finish,metalness:.38,roughness:.4});
  const grip=new T.MeshStandardMaterial({color:0x1f2424,roughness:.86});
  const housing=new T.MeshStandardMaterial({color:new T.Color(weapon.shell).multiplyScalar(.64),map:finish,metalness:.29,roughness:.57});
  const accent=new T.MeshStandardMaterial({color:weapon.accent,metalness:.22,roughness:.49});
  const optic=new T.MeshStandardMaterial({color:0x255a59,emissive:0x173e3b,metalness:.32,roughness:.16});
  const parts=weapon.shape;
  const shotgun=parts==='pump', bullpup=parts==='bullpup', support=parts==='support';
  const smg=parts==='compact'||parts==='pdw';
  const scope=parts==='long'||parts==='marksman';
  const front=shotgun?.72:parts==='long'?.81:support?.68:smg?.39:bullpup?.57:.61;
  const forend=shotgun?.49:smg?.26:support?.40:bullpup?.40:.37;

  function profile(points,depth,material,bevel=.008){
    const outline=new T.Shape();
    outline.moveTo(...points[0]);
    for(const point of points.slice(1))outline.lineTo(...point);
    outline.closePath();
    const geometry=new T.ExtrudeGeometry(outline,{
      depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:1
    });
    geometry.translate(0,0,-depth/2);
    const mesh=new T.Mesh(geometry,material); root.add(mesh);return mesh;
  }
  function block(x,y,z,w,h,d,material){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }
  function cylinder(x,y,z,length,radius,material,radius2=radius){
    const mesh=new T.Mesh(new T.CylinderGeometry(radius2,radius,length,12),material);
    mesh.rotation.z=-Math.PI/2;mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }

  const rear=bullpup?-.51:-.25;
  profile([[rear,.07],[rear+.055,.112],[.12,.112],[.18,.074],[.15,-.047],[rear+.03,-.063]],.12,housing);
  profile([[rear+.058,.113],[.1,.113],[.155,.091],[.143,.061],[rear+.03,.061]],.087,edge,.004);
  profile([[-.145,-.043],[-.06,-.046],[-.103,-.205],[-.179,-.206],[-.184,-.183]],.071,grip);
  profile([[-.09,-.05],[.045,-.05],[.019,-.121],[-.103,-.12]],
    .033,metal,.002);
  block(-.015,-.082,.025,.073,.031,.014,grip);

  // Interrupted rails, inset fasteners, grip ribs and receiver seams catch the shot light.
  for(let i=0;i<(smg?7:11);i++){
    const x=-.172+i*.033;
    block(x,.12,0,.021,.022,.071,metal);
    block(x,.132,0,.013,.005,.064,edge);
  }
  for(const side of [-1,1]){
    const ventZ=side*.066;
    block(rear+.14,.072,ventZ,.155,.011,.014,edge);
    block(rear+.15,-.035,ventZ,.184,.009,.008,metal);
    for(const x of [rear+.051,.079,.125]){
      const fastener=new T.Mesh(new T.CylinderGeometry(.009,.009,.008,6),edge);
      fastener.rotation.x=Math.PI/2;
      fastener.position.set(x,.012,ventZ);
      root.add(fastener);
    }
    for(let rib=0;rib<5;rib++){
      const part=block(-.155+rib*.005,-.177+rib*.022,side*.038,.056,.008,.005,metal);
      part.rotation.z=.11;
    }
  }

  if(!bullpup){
    if(parts==='compact') {
      cylinder(-.365,.035,0,.265,.018,edge);
      cylinder(-.355,-.024,0,.248,.014,edge);
      block(-.515,.005,0,.047,.126,.095,grip);
    }else{
      profile([[-.25,.059],[-.49,.059],[-.55,.011],[-.565,-.09],[-.50,-.11],[-.36,-.037],[-.25,-.035]],
        .077,shotgun?accent:housing);
      block(-.55,-.025,0,.042,.17,.086,grip);
    }
  }else{
    block(-.524,.008,0,.035,.15,.117,grip);
    block(-.24,-.066,0,.24,.029,.085,accent);
  }

  const frontWidth=forend-.09;
  profile([[.09,.075],[forend-.022,.075],[forend,.053],[forend,-.044],[.099,-.053]],
    shotgun?.126:.101,shotgun?accent:housing);
  for(let i=0;i<(shotgun?8:5);i++){
    const x=.115+(frontWidth-.042)*i/(shotgun?7:4);
    for(const side of [-1,1]){
      const z=side*(shotgun?.067:.054);
      block(x,-.016,z,.018,shotgun?.078:.025,.009,metal);
      if(!shotgun)block(x,.035,z,.024,.007,.007,edge);
    }
  }
  cylinder((forend+front)/2,.039,0,front-forend,.024,metal);
  if(shotgun)cylinder((forend+front-.055)/2,-.018,0,front-forend-.055,.022,metal);
  cylinder(front-.022,.039,0,.061,smg?.037:.034,edge);
  cylinder(front+.009,.039,0,.009,smg?.021:.019,grip);
  for(const side of [-1,1]){
    block(front-.024,.04,side*.033,.022,.014,.006,metal);
    block(rear+.095,-.013,side*.064,.026,.029,.007,accent);
    block(-.035,.038,side*.067,.087,.018,.012,metal);
    block(-.02,.039,side*.076,.035,.013,.011,edge);
  }

  if(support){
    profile([[-.01,-.034],[.165,-.033],[.178,-.182],[-.033,-.182]],.14,accent);
    for(let i=0;i<3;i++)block(.02+i*.045,-.104,.077,.017,.11,.012,housing);
    for(const side of [-1,1]){
      const foot=block(.42,-.073,side*.051,.21,.019,.024,edge);
      foot.rotation.x=side*.29;
    }
  }else if(parts==='pdw'){
    const drum=cylinder(.038,-.134,0,.108,.078,grip);
    drum.rotation.set(Math.PI/2,0,0);
    const cap=cylinder(.038,-.134,.061,.022,.055,accent);
    cap.rotation.set(Math.PI/2,0,0);
  }else if(!shotgun){
    const magX=bullpup?-.314:.064;
    profile([[magX-.041,-.044],[magX+.046,-.044],[magX+.07,-.174],[magX+.034,-.197],[magX-.037,-.181]],.072,metal);
    for(let i=0;i<3;i++)block(magX+.022,-.091-i*.027,.04,.056,.008,.009,accent);
  }

  if(scope){
    block(-.074,.124,0,.20,.023,.078,metal);
    cylinder(-.075,.164,0,.203,.038,grip);
    cylinder(.047,.164,0,.055,.045,edge);
    cylinder(.076,.164,0,.005,.033,optic);
    cylinder(-.179,.164,0,.061,.052,edge);
    cylinder(-.213,.164,0,.005,.039,optic);
    block(-.067,.207,0,.042,.029,.039,metal);
  }else{
    block(-.133,.113,0,.12,.021,.072,metal);
    block(-.112,.143,0,.036,.052,.062,housing);
    block(-.085,.148,0,.011,.018,.022,optic);
    block(forend-.052,.095,0,.022,.046,.052,metal);
    block(forend-.052,.126,0,.014,.012,.016,accent);
  }

  decorateWeapon(root,weapon,front,forend,finish);
  const marker=new T.Object3D();
  marker.name='muzzle';
  marker.position.set(front+.033,.039,0);
  root.add(marker);
  return root;
}

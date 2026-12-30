import * as T from './three.module.js';
import { mergeGeometries } from './BufferGeometryUtils.js';

export const mercenaries=[
  {role:'行动指挥',kit:'officer',uniform:0x282d39,vest:0x3d4353,detail:0xd0ad68,skin:0xc39179,hair:0x342126,frame:.88},
  {role:'危化突入',kit:'hazmat',uniform:0x35403e,vest:0x6c6b55,detail:0xb8aa78,skin:0xa47958,hair:0x292325,frame:1.05},
  {role:'夜间侦察',kit:'night',uniform:0x253745,vest:0x364b58,detail:0x8bcac8,skin:0xa97358,hair:0x252223,frame:.91},
  {role:'野外追踪',kit:'ranger',uniform:0x654e40,vest:0x545f42,detail:0xb0a473,skin:0xad795e,hair:0x4c3930,frame:1.0},
  {role:'通信支援',kit:'signal',uniform:0x4d5449,vest:0x747657,detail:0xccc7a7,skin:0x97664b,hair:0x362c29,frame:.93},
  {role:'重装护卫',kit:'heavy',uniform:0x4c4d4a,vest:0x555248,detail:0xd1904d,skin:0xb88665,hair:0x332a27,frame:1.12},
  {role:'前线医护',kit:'medic',uniform:0x465c5d,vest:0x6b766f,detail:0xdd7955,skin:0xd39a7f,hair:0x583a2d,frame:.9}
];

const Y=new T.Vector3(0,1,0);
const DOWN=new T.Vector3(0,-1,0);

function clothPattern(camo){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const pen=canvas.getContext('2d');
  pen.fillStyle=camo?'#c1c0b8':'#e3e0d7'; pen.fillRect(0,0,128,128);
  let state=6463;
  const random=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
  if(camo){
    for(let i=0;i<37;i++){
      pen.fillStyle=['#72756b','#9da092','#e3e0cf','#b4ad99'][i%4];
      const x=random()*128,y=random()*128;
      for(let j=0;j<4;j++)pen.fillRect(x+random()*17-8,y+random()*17-8,4+random()*14,4+random()*14);
    }
  }
  for(let i=0;i<3000;i++){
    pen.fillStyle=i%2?'#00000021':'#ffffff26';
    pen.fillRect(random()*128,random()*128,1+random()*2,1);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

function add(parent,geometry,material,x=0,y=0,z=0){
  const object=new T.Mesh(geometry,material);
  object.position.set(x,y,z);
  parent.add(object);
  return object;
}
function box(parent,material,x,y,z,w,h,d,bevel=.006){
  const shape=new T.Shape();
  shape.moveTo(-w/2,-h/2);shape.lineTo(w/2,-h/2);shape.lineTo(w/2,h/2);shape.lineTo(-w/2,h/2);shape.closePath();
  const geometry=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:bevel>0,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,steps:1});
  geometry.translate(0,0,-d/2);
  return add(parent,geometry,material,x,y,z);
}
function oval(parent,material,x,y,z,w,h,d){
  const object=add(parent,new T.SphereGeometry(1,13,9),material,x,y,z);
  object.scale.set(w,h,d);
  return object;
}
function ringForm(parent,material,rings,segments=16){
  const positions=[],uv=[],indices=[];
  const ascending=rings.at(-1)[0]>rings[0][0];
  for(let i=0;i<rings.length;i++){
    const [y,width,depth,shift=0]=rings[i];
    for(let j=0;j<=segments;j++){
      const angle=j/segments*Math.PI*2;
      positions.push(Math.sin(angle)*width,y,shift+Math.cos(angle)*depth);
      uv.push(j/segments,i/(rings.length-1));
      if(i&&j<segments){
        const a=(i-1)*(segments+1)+j,b=i*(segments+1)+j;
        if(ascending)indices.push(a,a+1,b,b,a+1,b+1);
        else indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return add(parent,geometry,material);
}
function cord(parent,material,coords,radius=.006){
  const curve=new T.CatmullRomCurve3(coords.map(position=>new T.Vector3(...position)));
  return add(parent,new T.TubeGeometry(curve,10,radius,6,false),material);
}

function batch(group){
  const groups=new Map();
  for(const part of [...group.children]){
    if(!part.isMesh)continue;
    part.updateMatrix();
    const geometry=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
    geometry.applyMatrix4(part.matrix);
    if(!groups.has(part.material))groups.set(part.material,[]);
    groups.get(part.material).push(geometry);
    part.geometry.dispose();
    group.remove(part);
  }
  for(const [material,geometries] of groups){
    const geometry=mergeGeometries(geometries);
    for(const item of geometries)item.dispose();
    const mesh=add(group,geometry,material);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
  }
}

export function buildMercenary(profile, height){
  const group=new T.Group();
  group.name=profile.kit;
  const cloth=clothPattern(['ranger','signal','heavy'].includes(profile.kit));
  const surface=(color,roughness=.8,options={})=>new T.MeshStandardMaterial({color,roughness,...options});
  const uniform=surface(profile.uniform,.9,{map:cloth});
  const vest=surface(profile.vest,.84,{map:cloth});
  const detail=surface(profile.detail,.56);
  const dark=surface(0x1d2429,.76);
  const rubber=surface(0x292c2b);
  const skin=surface(profile.skin,.82);
  const hair=surface(profile.hair,.9);
  const glass=surface(profile.kit==='night'?0x5fbab7:0x719b9d,.24,{metalness:.19});
  const stitch=surface(new T.Color(profile.vest).multiplyScalar(1.46),.9);
  function pivot(){const result=new T.Group();group.add(result);return result;}
  const torso=pivot(), pelvis=pivot(), head=pivot();
  const officer=profile.kit==='officer', medic=profile.kit==='medic';
  const breadth=profile.frame;
  const shoulder=(officer?.181:.202)*breadth;
  const hip=(officer?.108:.11)*breadth;
  const neckHeight=.58;

  ringForm(torso,uniform,[[.0,0,0],[.012,.137*breadth,.088],[.16,.128*breadth,.096],[.32,.158*breadth,.102],[.46,shoulder,.102],[.52,shoulder*.7,.084],[.56,.059,.055],[.565,0,0]]);
  ringForm(pelvis,uniform,[[-.13,0,0],[-.114,.146*breadth,.085],[.022,.136*breadth,.086],[.053,.125*breadth,.088],[.06,0,0]]);
  box(pelvis,dark,0,.015,0,.257*breadth,.041,.177);
  box(pelvis,detail,0,.013,.098,.044,.027,.009);
  oval(torso,skin,0,.557,.01,.049,.068,.047);

  if(officer){
    const collar=surface(0xb6b8ad,.8);
    box(torso,collar,0,.44,.094,.076,.17,.014);
    for(const side of [-1,1]){
      const lapel=box(torso,vest,side*.068,.412,.102,.058,.19,.019);
      lapel.rotation.z=side*.36;
      cord(torso,detail,[[side*.084,.492,.112],[side*.046,.409,.128],[side*.031,.337,.123]],.0038);
      box(torso,detail,side*.128,.281,.09,.038,.008,.014);
      box(torso,detail,side*.14,.477,.058,.058,.009,.065);
    }
    box(torso,dark,0,.414,.113,.022,.114,.012);
    for(let i=0;i<3;i++)oval(torso,detail,0,.285-i*.043,.104,.008,.008,.006);
    box(torso,detail,-.104,.399,.11,.044,.018,.012);
    for(const side of [-1,1]){
      const tail=box(pelvis,uniform,side*.099,-.111,-.036,.099,.207,.111,.011);
      tail.rotation.z=side*-.19;
      cord(pelvis,detail,[[side*.076,-.16,.03],[side*.101,-.201,.021],[side*.135,-.213,-.003]],.0035);
    }
  }else{
    box(torso,vest,0,.285,.084,.242*breadth,.325,.074,.018);
    box(torso,profile.kit==='heavy'?dark:uniform,0,.316,.133,.183*breadth,.148,.015);
    for(const side of [-1,1]){
      const strap=box(torso,vest,side*.104*breadth,.435,.109,.044,.148,.027);
      strap.rotation.z=side*-.14;
      box(torso,detail,side*.105*breadth,.414,.131,.033,.024,.006);
      box(torso,dark,side*.152*breadth,.17,0,.058,.085,.118);
    }
    for(let i=0;i<(profile.kit==='night'?2:3);i++){
      const x=(i-(profile.kit==='night'?.5:1))*.066;
      box(torso,vest,x,.184,.151,.055,.105,.055);
      box(torso,stitch,x,.227,.17,.049,.019,.037);
      box(torso,dark,x,.203,.185,.013,.018,.006);
    }
    for(let i=0;i<3;i++)box(torso,stitch,0,.29+i*.027,.145,.155*breadth,.007,.004,.001);
    if(profile.kit==='hazmat'||profile.kit==='signal'||profile.kit==='heavy'){
      box(torso,dark,.133,.342,-.015,.053,.118,.064);
      cord(torso,dark,[[.137,.39,-.011],[.146,.465,-.026],[.153,.526,-.04]],.0045);
      box(torso,vest,0,.298,-.132,.233*breadth,.31,.102,.018);
      box(torso,dark,0,.224,-.192,.146,.105,.026);
    }
    if(profile.kit==='ranger'){
      ringForm(torso,vest,[[.465,.089,.077],[.504,.105,.086],[.533,.087,.074]],16);
      box(torso,hair,.024,.394,.153,.046,.151,.018);
    }
    if(profile.kit==='signal'){
      box(torso,dark,.163,.369,.039,.058,.174,.067,.012);
      box(torso,detail,.166,.39,.076,.033,.023,.008,.002);
      cord(torso,rubber,[[.167,.452,.048],[.179,.555,.051],[.174,.652,.027],[.168,.716,.008]],.0053);
      const harness=box(torso,detail,-.045,.315,.159,.027,.252,.013,.004);
      harness.rotation.z=-.35;
    }
    if(profile.kit==='heavy'){
      box(torso,vest,0,.343,.132,.295,.231,.058,.019);
      for(let row=0;row<3;row++)box(torso,dark,0,.285+row*.062,.168,.246-row*.013,.039,.027,.007);
      box(torso,detail,-.055,.413,.182,.084,.019,.008,.002);
    }
    if(medic){
      box(torso,detail,-.108,.343,.146,.051,.046,.008);
      box(torso,dark,-.108,.343,.155,.030,.008,.003,.001);
      box(torso,dark,-.108,.343,.156,.008,.030,.003,.001);
      box(torso,vest,0,.223,-.139,.22,.209,.098);
      box(torso,detail,0,.223,-.195,.125,.026,.009);
      box(torso,surface(0x9baea9,.88),.101,.256,.159,.093,.126,.062,.011);
      box(torso,detail,.103,.286,.198,.067,.021,.008,.002);
    }
  }

  // Eyes, jaw and cheek planes are modeled as geometry so the silhouettes differ in profile.
  const hw=(officer?.077:.082)*(profile.kit==='heavy'?1.11:1);
  ringForm(head,skin,[[-.055,0,0],[-.048,hw*.65,.035,.005],[-.015,hw*.83,.058,.006],[.032,hw,.066],[.078,hw*.97,.068],[.115,hw*.84,.062],[.147,hw*.57,.042],[.16,0,0]],21);
  for(const side of [-1,1]){
    oval(head,skin,side*hw,.037,0,.014,.024,.014);
    const eye=oval(head,dark,side*.032,.061,.058,.017,.005,.007);
    eye.rotation.y=side*.21;
    const brow=box(head,hair,side*.034,.077,.058,.034,.005,.007,.001);
    brow.rotation.z=side*.08;
  }
  oval(head,skin,0,.038,.066,.014,.022,.021);
  box(head,surface(new T.Color(profile.skin).multiplyScalar(.63)),0,-.016,.06,.037,.006,.005,.001);
  if(officer||medic){
    oval(head,hair,0,.097,-.025,.082,.079,.064);
    oval(head,hair,officer?.018:-.041,.05,-.068,.049,.057,.038);
    for(const side of [-1,1])oval(head,hair,side*.064,.075,.006,.011,.061,.021);
  }
  if(officer){
    const cap=ringForm(head,uniform,[[.097,.071,.059],[.109,.076,.062],[.139,.068,.064],[.151,.048,.057],[.15,0,0]],12);
    cap.rotation.z=-.13;
    box(head,dark,0,.11,.054,.116,.012,.070);
    cord(head,detail,[[-.066,.116,.059],[0,.112,.079],[.066,.117,.059]],.004);
    oval(head,detail,0,.134,.065,.015,.011,.005);
  }else if(profile.kit==='hazmat'){
    oval(head,uniform,0,.049,-.022,.093,.119,.073);
    box(head,dark,0,.018,.06,.121,.111,.046,.019);
    for(const side of [-1,1]){
      const lens=box(head,glass,side*.038,.066,.081,.054,.035,.022,.005);
      lens.rotation.y=side*.13;
      const filter=add(head,new T.CylinderGeometry(.031,.033,.026,10),rubber,side*.046,-.022,.092);
      filter.rotation.x=Math.PI/2;
      oval(head,detail,side*.046,-.021,.106,.02,.021,.005);
    }
  }else if(profile.kit==='ranger'){
    ringForm(head,uniform,[[.07,.082,.066],[.085,.092,.075],[.135,.087,.072],[.165,.063,.056],[.171,0,0]],16);
    ringForm(head,vest,[[.079,.085,.069],[.086,.092,.077],[.102,.091,.077]],16);
    oval(head,hair,0,-.013,.034,.068,.041,.038);
    box(head,skin,0,.001,.072,.043,.010,.008,.001);
  }else{
    ringForm(head,vest,[[.072,.088,.075],[.086,.096,.078],[.127,.095,.079],[.159,.081,.073],[.177,.045,.049],[.182,0,0]],16);
    box(head,dark,0,.083,.066,.135,.019,.045);
    for(const side of [-1,1])box(head,rubber,side*.088,.062,-.013,.032,.064,.039);
    cord(head,dark,[[-.086,.046,.012],[-.08,.015,.059],[-.033,.011,.08]],.0048);
    if(profile.kit==='night'||profile.kit==='heavy'){
      box(head,dark,0,.118,.083,.071,.056,.027);
      for(const side of [-1,1]){
        const scope=add(head,new T.CylinderGeometry(.017,.019,.061,10),dark,side*.023,.121,.112);
        scope.rotation.x=Math.PI/2;
        oval(head,glass,side*.023,.121,.145,.012,.012,.004);
      }
      if(profile.kit==='night')oval(head,dark,0,-.015,.038,.072,.055,.053);
      if(profile.kit==='heavy'){
        const shield=box(head,glass,0,.048,.077,.147,.036,.019,.007);
        shield.rotation.x=.09;
        box(head,dark,0,-.015,.07,.107,.047,.026,.01);
      }
    }else if(profile.kit==='signal')box(head,glass,0,.07,.084,.125,.029,.012);
    else box(head,detail,0,.133,.083,.059,.022,.008);
  }

  const arms=[], legs=[];
  for(const side of [-1,1]){
    const upper=pivot(),lower=pivot(),hand=pivot();
    const sleeve=officer?.244:profile.kit==='ranger'?.176:.28;
    ringForm(upper,uniform,[[0,0,0],[-.025,.071*breadth,.068],[-.118,.066*breadth,.057],[-sleeve,.05,.05],[-sleeve-.02,0,0]],12);
    if(sleeve<.28)ringForm(upper,skin,[[-sleeve,.048,.044],[-.28,.047,.04]],12);
    if(profile.kit==='heavy'){
      oval(upper,vest,side*.038,-.052,.014,.082,.105,.086);
      box(upper,detail,side*.067,-.061,.076,.075,.016,.012);
    }else if(profile.kit==='night')oval(upper,vest,side*.028,-.063,.014,.051,.075,.061);
    if(medic)box(upper,surface(0xc5c9be,.86),side*.041,-.156,.043,.054,.026,.012);
    box(upper,detail,side*.052,-.10,.043,.033,.039,.009);
    ringForm(lower,officer||profile.kit==='ranger'?skin:uniform,[[0,.045,.043],[-.075,.045,.038],[-.235,.031,.027],[-.255,0,0]],12);
    ringForm(lower,detail,[[-.20,.033,.03],[-.22,.032,.028]],12);
    oval(hand,dark,0,-.043,.004,.039,.060,.027);
    oval(hand,dark,-side*.026,-.03,.024,.019,.042,.018);
    arms.push({side,upper,lower,hand});
    const thigh=pivot(),shin=pivot(),boot=pivot();
    ringForm(thigh,uniform,[[.035,0,0],[.013,.083*breadth,.074],[-.126,.08*breadth,.074],[-.343,.061,.059],[-.405,.048,.048]],12);
    if(!officer)box(thigh,vest,side*.047,-.18,.057,.070,.118,.039);
    ringForm(shin,uniform,[[.012,.053,.055],[-.069,.058,.056],[-.239,.045,.044],[-.39,.036,.036]],12);
    if(!officer)oval(shin,dark,0,-.018,.046,.052,.065,.026);
    box(boot,rubber,0,-.038,.045,.087,.046,.193,.009);
    oval(boot,dark,0,-.014,.049,.054,.04,.104);
    ringForm(boot,dark,[[-.027,.044,.054],[.099,.039,.038],[.105,.038,.037]],12);
    legs.push({side,thigh,shin,boot});
  }
  for(const part of [...group.children])batch(part);
  const anchor=arms[0].hand;
  const stature=height/1.75;
  group.scale.setScalar(stature);
  const joints=['Hips','Neck','Head','UpperArmR','LowerArmR','FistR','UpperArmL','LowerArmL','FistL',
    'UpperLegR','LowerLegR','FootR','UpperLegL','LowerLegL','FootL'];
  const positions=Object.fromEntries(joints.map(name=>[name,new T.Vector3()]));
  const hips=new T.Vector3(),axis=new T.Vector3();
  const inv=new T.Matrix4();
  let bones;

  function track(rig, actorRoot, down){
    if(!bones)bones=Object.fromEntries(joints.map(name=>[name,rig.getObjectByName(name)]));
    actorRoot.updateMatrixWorld(true);
    inv.copy(actorRoot.matrixWorld).invert();
    for(const name of joints)positions[name].setFromMatrixPosition(bones[name].matrixWorld).applyMatrix4(inv);
    const pose=positions;
    hips.set((pose.Hips.x-.047)*.78,(down?.88:.90)+(pose.Hips.y-.547)*(down?1.48:.82),(pose.Hips.z+.17)*.65);
    torso.position.copy(hips);
    torso.quaternion.setFromUnitVectors(Y,axis.subVectors(pose.Neck,pose.Hips).normalize());
    pelvis.position.copy(hips);
    pelvis.quaternion.copy(torso.quaternion);
    head.position.set(0,neckHeight+.022,.005).applyQuaternion(torso.quaternion).add(hips);
    head.quaternion.copy(torso.quaternion);
    let floor=Infinity;
    for(const {side,thigh,shin,boot} of legs){
      const suffix=side<0?'R':'L';
      thigh.position.set(side*hip,-.055,0).applyQuaternion(torso.quaternion).add(hips);
      axis.subVectors(pose['LowerLeg'+suffix],pose['UpperLeg'+suffix]).normalize();
      thigh.quaternion.setFromUnitVectors(DOWN,axis);
      shin.position.copy(thigh.position).addScaledVector(axis,.408);
      axis.subVectors(pose['Foot'+suffix],pose['LowerLeg'+suffix]).normalize();
      shin.quaternion.setFromUnitVectors(DOWN,axis);
      boot.position.copy(shin.position).addScaledVector(axis,.389);
      floor=Math.min(floor,boot.position.y-.068);
      boot.rotation.x=down?.85:T.MathUtils.clamp(-axis.z*.29,-.39,.42);
    }
    for(const {side,upper,lower,hand} of arms){
      const suffix=side<0?'R':'L';
      upper.position.set(side*shoulder,.447,0).applyQuaternion(torso.quaternion).add(hips);
      axis.subVectors(pose['LowerArm'+suffix],pose['UpperArm'+suffix]).normalize();
      upper.quaternion.setFromUnitVectors(DOWN,axis);
      lower.position.copy(upper.position).addScaledVector(axis,.28);
      axis.subVectors(pose['Fist'+suffix],pose['LowerArm'+suffix]).normalize();
      lower.quaternion.setFromUnitVectors(DOWN,axis);
      hand.position.copy(lower.position).addScaledVector(axis,.244);
      hand.quaternion.copy(lower.quaternion);
    }
    group.position.y=Number.isFinite(floor)?T.MathUtils.clamp(-floor*stature,down?0:-.16,.21):0;
  }
  function dispose(){
    const materials=new Set();
    group.traverse(part=>{
      if(!part.isMesh)return;
      part.geometry.dispose();
      materials.add(part.material);
    });
    for(const material of materials)material.dispose();
    cloth.dispose();
  }
  return {group,anchor,track,dispose};
}

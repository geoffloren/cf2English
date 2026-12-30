import * as T from './three.module.js';

function limb(parent, points, widths, material, verticalScale=1, segments=18){
  const curve=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
  const frames=curve.computeFrenetFrames(segments,false);
  const sides=10;
  const vertices=[],indices=[],uv=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments, position=curve.getPointAt(t);
    const section=t*(widths.length-1), index=Math.min(widths.length-2,Math.floor(section));
    const radius=T.MathUtils.lerp(widths[index],widths[index+1],section-index);
    for(let j=0;j<=sides;j++){
      const angle=j*2*Math.PI/sides;
      const vertex=position.clone()
        .addScaledVector(frames.normals[i],Math.cos(angle)*radius)
        .addScaledVector(frames.binormals[i],Math.sin(angle)*radius*verticalScale);
      vertices.push(vertex.x,vertex.y,vertex.z);
      uv.push(j/sides,t);
      if(i<segments&&j<sides){
        const p=i*(sides+1)+j;
        indices.push(p,p+1,p+sides+1,p+1,p+sides+2,p+sides+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  parent.add(mesh);
  return mesh;
}

function shell(group, position, scale, material, angle=0){
  const mesh=new T.Mesh(new T.IcosahedronGeometry(1,2),material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.y=angle;
  group.add(mesh);
}

export function makeClaws(isMother=false){
  const arms=new T.Group();
  arms.name=isMother?'mother-claws':'infected-claws';
  const skin=new T.MeshStandardMaterial({color:isMother?0x4d2826:0x485148,roughness:.76,side:T.DoubleSide});
  const chitin=new T.MeshStandardMaterial({color:isMother?0x2b1f22:0x333d38,roughness:.48,metalness:.22,side:T.DoubleSide});
  const bone=new T.MeshStandardMaterial({color:isMother?0xb1947e:0xa59e83,roughness:.47,metalness:.17,side:T.DoubleSide});
  const sinew=new T.MeshStandardMaterial({
    color:isMother?0x883c2d:0x687b57,emissive:isMother?0x62270e:0x2e4019,
    emissiveIntensity:.42,roughness:.58,side:T.DoubleSide
  });

  const joints=[];
  for(const side of [-1,1]){
    const hand=new T.Group();
    arms.add(hand);
    joints.push({hand,side});
    limb(hand,[[side*.17,-.31,.31],[side*.09,-.19,.23],[side*.032,-.065,.12],[0,0,0]],
      [.147,.128,.093,.069],skin,.83);
    shell(hand,[side*.065,-.058,.085],[.105,.083,.14],chitin,side*.18);
    shell(hand,[0,.007,-.068],[.099,.064,.113],skin);
    for(let i=0;i<3;i++){
      const z=.21-i*.073;
      shell(hand,[side*(.088-i*.026),-.077+i*.033,z],[.105-i*.01,.062,.066],chitin,side*.16);
      limb(hand,[[side*(.147-i*.021),-.11+i*.029,z+.028],
        [side*(.088-i*.025),-.026+i*.016,z-.009],
        [side*(.050-i*.018),-.011+i*.017,z-.038]],[.014,.011,.005],sinew);
    }
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.043;
      const length=(isMother?[.20,.29,.26,.19]:[.12,.17,.15,.11])[i];
      const bend=(i-1.5)*.024;
      limb(hand,[[x,.001,-.127],[x+bend*.25,.031,-.198],[x+bend*.52,.045,-.245]],
        [.026,.024,.014],skin,.88);
      shell(hand,[x+bend*.24,.036,-.186],[.021,.023,.043],chitin);
      limb(hand,[[x+bend*.50,.039,-.224],[x+bend,.083,-.204-length*.46],
        [x+bend*1.25,.075,-.224-length*.74],[x+bend*.89,.031,-.224-length]],
        [.021,.020,.012,.0018],bone,.72,16);
      if(isMother){
        limb(hand,[[x,.05,-.168],[x+bend*.4,.064,-.21],[x+bend*.6,.054,-.262]],
          [.007,.009,.0025],sinew,1,9);
      }
    }
    limb(hand,[[-side*.065,-.018,-.053],[-side*.121,.043,-.095],[-side*.142,.064,-.162]],
      [.032,.024,.015],skin,.8);
    limb(hand,[[-side*.132,.059,-.144],[-side*.15,.084,-.185],[-side*.144,.046,-(isMother?.252:.220)]],
      [.02,.016,.0019],bone,.8);
    if(isMother){
      limb(hand,[[side*.131,-.072,.196],[side*.206,-.013,.168],[side*.240,.051,.104],
        [side*.229,.098,.063]],[.052,.042,.022,.002],chitin,.71);
      limb(hand,[[side*.077,-.005,.069],[side*.132,.062,.043],[side*.156,.095,-.012]],[.03,.023,.002],bone,.78);
    }
  }
  return {arms,joints,isMother};
}

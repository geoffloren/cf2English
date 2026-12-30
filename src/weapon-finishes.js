import * as T from './three.module.js';

const themes={
  wave:{metal:0xe0ecf6,trim:0xd4a656,glow:0x69dbff,shade:0x153650},
  lacquer:{metal:0x7d121c,trim:0xe5b553,glow:0xf88836,shade:0x351621},
  reactor:{metal:0x607787,trim:0xd4a346,glow:0xff7727,shade:0x221e24},
  hive:{metal:0xa38422,trim:0x859396,glow:0x39ead9,shade:0x172a2e}
};

export function decorateWeapon(root, weapon, barrelEnd, handguardEnd, finishTexture){
  const theme=themes[weapon.collection];
  if(!theme)return;
  const steel=new T.MeshStandardMaterial({color:theme.metal,map:finishTexture,metalness:.45,roughness:.33});
  const gold=new T.MeshStandardMaterial({color:theme.trim,metalness:.48,roughness:.30});
  const shadow=new T.MeshStandardMaterial({color:theme.shade,metalness:.24,roughness:.47});
  const glow=new T.MeshStandardMaterial({
    name:'finish-glow',color:theme.glow,emissive:theme.glow,emissiveIntensity:.7,roughness:.39
  });

  function plate(points,z,depth,material,bevel=.005){
    const shape=new T.Shape();
    shape.moveTo(...points[0]);
    for(const point of points.slice(1))shape.lineTo(...point);
    shape.closePath();
    const geometry=new T.ExtrudeGeometry(shape,{
      depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:1
    });
    geometry.translate(0,0,z-depth/2);
    root.add(new T.Mesh(geometry,material));
  }
  function wire(points,z,radius,material,closed=false){
    const path=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,z)),closed);
    root.add(new T.Mesh(new T.TubeGeometry(path,Math.max(10,points.length*4),radius,5,closed),material));
  }
  function inset(x,y,z,r,material,points=8){
    const button=new T.Mesh(new T.CylinderGeometry(r,r,.012,points),material);
    button.rotation.x=Math.PI/2;
    button.position.set(x,y,z);
    root.add(button);
  }
  function collar(x,r,width,material){
    const ring=new T.Mesh(new T.TorusGeometry(r,width,7,18),material);
    ring.rotation.y=Math.PI/2;
    ring.position.set(x,.039,0);
    root.add(ring);
  }
  function hex(cx,cy,r){
    return Array.from({length:6},(_,index)=>{
      const angle=index*Math.PI/3;
      return [cx+Math.cos(angle)*r,cy+Math.sin(angle)*r];
    });
  }

  if(weapon.collection==='wave'){
    for(const side of [-1,1]){
      const z=side*.074;
      plate([[-.51,.036],[-.42,.075],[-.23,.055],[-.32,-.02],[-.49,-.047]],side*.043,.016,steel);
      plate([[-.22,-.051],[-.18,.075],[-.108,.101],[.13,.077],[.092,-.019]],z,.026,steel);
      plate([[.11,-.061],[.17,.049],[.235,.102],[.33,.068],[.41,.021],[.35,-.018],[.205,-.076]],z,.023,steel);
      wire([[-.495,-.023],[-.40,.033],[-.235,.009]],side*.058,.006,gold);
      wire([[-.215,-.015],[-.115,.054],[-.043,.019],[.023,.044],[.118,.055]],side*.093,.005,gold);
      wire([[.15,-.047],[.205,-.019],[.26,.027],[.329,.033],[.388,.017]],side*.093,.006,glow);
      wire([[-.068,-.164],[-.029,-.125],[-.021,-.087],[.001,-.068]],side*.041,.005,glow);
      for(const [x,y] of [[-.167,.032],[-.06,.058],[.088,.016],[.24,.06],[.31,-.013]]){
        inset(x,y,side*.092,.018,shadow,6);
        inset(x,y,side*.1,.0085,glow,6);
      }
    }
    for(const x of [handguardEnd+.025,barrelEnd-.1,barrelEnd-.036])collar(x,.026,.006,gold);
  }else if(weapon.collection==='lacquer'){
    for(const side of [-1,1]){
      const z=side*.071;
      plate([[-.52,.046],[-.47,.052],[-.27,.02],[-.295,-.019],[-.497,-.095]],side*.045,.02,steel);
      plate([[-.21,-.038],[-.22,.067],[.106,.084],[.145,.054],[.105,-.042]],z,.024,steel);
      wire([[-.514,-.048],[-.45,-.025],[-.401,-.035],[-.36,-.014],[-.301,.021]],side*.058,.007,gold);
      wire([[-.205,-.023],[-.147,.004],[-.109,-.011],[-.05,.048],[.032,.034],[.105,.068]],side*.09,.006,gold);
      for(let i=0;i<4;i++){
        const x=-.165+i*.063;
        wire([[x,-.023],[x+.032,-.011],[x+.043,.035],[x+.06,.058]],side*.09,.0045,gold);
      }
      plate([[.005,-.048],[.046,-.049],[.076,-.175],[.043,-.187],[.007,-.152]],side*.041,.011,steel);
      wire([[.01,-.076],[.041,-.094],[.048,-.147],[.066,-.171]],side*.054,.005,gold);
      inset(-.194,.035,side*.095,.022,gold,8);
      inset(-.193,.035,side*.104,.011,glow,6);
    }
    for(const x of [handguardEnd+.018,barrelEnd-.07,barrelEnd-.031])collar(x,.025,.005,gold);
  }else if(weapon.collection==='reactor'){
    for(const side of [-1,1]){
      const z=side*.079;
      plate([[-.48,.034],[-.39,.074],[-.231,.065],[-.18,.015],[-.31,-.04],[-.465,-.06]],side*.054,.021,shadow);
      plate([[-.253,-.064],[-.242,.073],[-.127,.111],[.10,.093],[.164,.056],[.132,-.077]],z,.027,steel);
      plate([[.139,-.058],[.166,.057],[.41,.071],[.445,.024],[.382,-.05]],z,.024,shadow);
      for(const [x,y,r] of [[-.144,.019,.055],[.047,.042,.039],[.223,.006,.024]]){
        inset(x,y,side*.099,r,gold,10);
        inset(x,y,side*.109,r*.76,shadow,10);
        inset(x,y,side*.116,r*.49,glow,10);
      }
      for(let i=0;i<6;i++){
        const x=.165+i*.042;
        plate([[x,-.037],[x+.021,-.032],[x+.051,.05],[x+.028,.052]],side*.103,.006,i%2?gold:steel,.002);
        wire([[x+.01,-.019],[x+.022,.008],[x+.032,.035]],side*.112,.0038,glow);
      }
      wire([[-.47,.011],[-.36,.041],[-.298,.021],[-.236,.034],[-.18,.012]],side*.072,.007,gold);
    }
    for(let i=0;i<4;i++){
      const x=.15+i*.059;
      plate([[x,.083],[x+.024,.148+i*.007],[x+.054,.126],[x+.049,.077]],0,.078,i%2?gold:steel);
    }
    for(const x of [handguardEnd+.044,barrelEnd-.065])collar(x,.029,.007,gold);
  }else{
    for(const side of [-1,1]){
      const z=side*.074;
      plate([[-.52,.06],[-.138,.068],[-.125,-.007],[-.48,-.045]],side*.063,.017,shadow);
      plate([[-.14,-.042],[-.129,.065],[.083,.078],[.207,.062],[.212,-.036]],z,.024,steel);
      plate([[.178,.022],[.312,.055],[.42,.041],[.405,-.026],[.201,-.042]],z,.019,shadow);
      for(let col=0;col<10;col++){
        for(let row=0;row<2;row++){
          const x=-.46+col*.076+row*.038,y=row===0?.002:.043;
          const contour=hex(x,y,.024);
          if((row+col)%4===0)plate(contour,side*.084,.005,(col%2?gold:steel),.001);
          wire(contour,side*.093,.0025,(col+row)%5===0?glow:steel,true);
        }
      }
      wire([[-.472,.072],[-.299,.076],[-.102,.079],[.147,.082],[.321,.062],[.405,.049]],side*.087,.0048,glow);
      const mag=-.314;
      plate([[mag-.034,-.069],[mag+.05,-.067],[mag+.063,-.141],[mag+.022,-.158]],side*.044,.014,shadow);
      wire([[mag-.014,-.081],[mag+.031,-.099],[mag+.042,-.145]],side*.056,.008,glow);
    }
    collar(barrelEnd-.041,.027,.004,glow);
  }
}

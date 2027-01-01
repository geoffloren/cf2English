import {Box3,Triangle,Vector3,Ray} from './three.module.js';

// Vertices are stored in centimetres in game coordinates. Only nearby faces
// participate in movement; thin railings and doorways keep their real width.
export function importedCollision(buffer,layout){
  const vertices=new Int16Array(buffer),tiles=new Map(),size=2;
  const triangle=new Triangle(),box=new Box3(),ray=new Ray(),hit=new Vector3();
  const limits=new Int16Array(vertices.length/9*2);
  const key=(x,z)=>x*128+z;
  function face(i){
    triangle.a.fromArray(vertices,i).multiplyScalar(.01);
    triangle.b.fromArray(vertices,i+3).multiplyScalar(.01);
    triangle.c.fromArray(vertices,i+6).multiplyScalar(.01);
    return triangle;
  }
  for(let i=0;i<vertices.length;i+=9){
    const {a,b,c}=face(i);
    limits[i/9*2]=Math.min(vertices[i+1],vertices[i+4],vertices[i+7]);
    limits[i/9*2+1]=Math.max(vertices[i+1],vertices[i+4],vertices[i+7]);
    for(let x=Math.max(-16,Math.floor(Math.min(a.x,b.x,c.x)/size));x<=Math.min(16,Math.floor(Math.max(a.x,b.x,c.x)/size));x++){
      for(let z=Math.max(-16,Math.floor(Math.min(a.z,b.z,c.z)/size));z<=Math.min(16,Math.floor(Math.max(a.z,b.z,c.z)/size));z++){
        const k=key(x,z);
        if(!tiles.has(k))tiles.set(k,[]);
        tiles.get(k).push(i);
      }
    }
  }
  const down=new Vector3(0,-1,0);
  function surface(x,z,top,bottom){
    ray.origin.set(x,top+.001,z);ray.direction.copy(down);
    let best=-Infinity;
    for(const i of tiles.get(key(Math.floor(x/size),Math.floor(z/size)))??[]){
      if(limits[i/9*2]>top*100+.1||limits[i/9*2+1]<Math.max(best,bottom)*100-.1)continue;
      const {a,b,c}=face(i);
      if(ray.intersectTriangle(a,b,c,false,hit)&&hit.y>=bottom-.001)best=Math.max(best,hit.y);
    }
    return best;
  }
  function clear(x,y,z,r,h){
    if(Math.abs(x)+r>layout.width||Math.abs(z)+r>layout.depth)return false;
    // Inscribed box leaves room for the rounded shoulder at an outside corner.
    const w=r*.8,low=y+.075,high=y+h-.025;
    box.min.set(x-w,low,z-w);box.max.set(x+w,high,z+w);
    for(let a=Math.floor(box.min.x/size);a<=Math.floor(box.max.x/size);a++){
      for(let b=Math.floor(box.min.z/size);b<=Math.floor(box.max.z/size);b++){
        for(const i of tiles.get(key(a,b))??[]){
          if(limits[i/9*2]>=high*100||limits[i/9*2+1]<=low*100)continue;
          if(face(i).intersectsBox(box))return false;
        }
      }
    }
    return true;
  }
  function foothold(x,z,top,bottom,r){
    const w=r*.8;
    return Math.max(surface(x,z,top,bottom),surface(x-w,z-w,top,bottom),surface(x+w,z-w,top,bottom),surface(x-w,z+w,top,bottom),surface(x+w,z+w,top,bottom));
  }
  function ceiling(x,z,low,high,r){
    // Looking down from the next head position finds surfaces crossed this frame.
    const y=foothold(x,z,high,low,r);
    return Number.isFinite(y)?y:Infinity;
  }
  const visited=new Uint32Array(vertices.length/9);
  let stamp=0;
  function trace(origin,direction,range){
    ray.set(origin,direction);
    let best=null;
    ++stamp;
    // Visit tiles in ray order, ending at the first confirmed obstruction.
    const sx=Math.sign(direction.x),sz=Math.sign(direction.z);
    let x=Math.floor(origin.x/size),z=Math.floor(origin.z/size);
    const dx=sx?size/Math.abs(direction.x):Infinity,dz=sz?size/Math.abs(direction.z):Infinity;
    let tx=sx?((x+(sx>0?1:0))*size-origin.x)/direction.x:Infinity;
    let tz=sz?((z+(sz>0?1:0))*size-origin.z)/direction.z:Infinity;
    while(Math.abs(x)<=16&&Math.abs(z)<=16){
      for(const i of tiles.get(key(x,z))??[]){
        if(visited[i/9]===stamp)continue;
        visited[i/9]=stamp;
        const {a,b,c}=face(i);
        if(!ray.intersectTriangle(a,b,c,false,hit))continue;
        const distance=origin.distanceTo(hit);
        if(distance<range){range=distance;best={distance,position:hit.clone(),normal:triangle.getNormal(new Vector3())};}
      }
      if(Math.min(tx,tz)>range)break;
      if(tx<tz){x+=sx;tx+=dx;}else{z+=sz;tz+=dz;}
    }
    return best;
  }
  return {surface,foothold,clear,ceiling,trace};
}

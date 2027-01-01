export function createRoutes(nodes){
  function nearest(pos){
    let best=0,min=Infinity;
    nodes.forEach(([x,y,z],i)=>{
      const d=(pos.x-x)**2+5*(pos.y-y)**2+(pos.z-z)**2;
      if(d<min){best=i;min=d;}
    });
    return best;
  }
  function route(from,to){
    const start=nearest(from),goal=nearest(to);
    const previous=new Int32Array(nodes.length).fill(-1),queue=[start];
    previous[start]=start;
    for(let k=0;k<queue.length&&previous[goal]<0;k++){
      const i=queue[k];
      for(let edge=3;edge<nodes[i].length;edge++){
        const next=nodes[i][edge];
        if(previous[next]!==-1)continue;
        previous[next]=i;queue.push(next);
      }
    }
    if(previous[goal]===-1)return [];
    const path=[];
    for(let i=goal;i!==start&&previous[i]>=0;i=previous[i])path.push(nodes[i]);
    return path.reverse();
  }
  return {nearest,route};
}

// Each column may contain the ground, a bridge deck, and higher landings.
export function boxArenaRoute(boxes){
  const nodes=[],columns=new Map();
  const key=(x,z)=>x+','+z;
  function nearby(x,z){
    return boxes.filter(b=>x+.36>b.min.x&&x-.36<b.max.x&&z+.36>b.min.z&&z-.36<b.max.z);
  }
  function clear(y,local){
    return !local.some(b=>y<b.max.y-.001&&y+1.86>b.min.y+.001);
  }
  for(let x=-22;x<=22;x++){
    for(let z=-21;z<=21;z++){
      const local=nearby(x,z),ids=[];
      const support=local.filter(b=>b.max.z-b.min.z>1||x>b.min.x+.1&&x<b.max.x-.1);
      for(const y of new Set([0,...support.map(b=>b.max.y)])){
        if(y<0||y>8||!clear(y,local))continue;
        ids.push(nodes.length);nodes.push([x,y,z]);
      }
      columns.set(key(x,z),ids);
    }
  }
  function canWalk(a,b){
    let y=a[1];
    for(let step=1;step<=10;step++){
      const t=step/10,local=nearby(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t);
      const floor=Math.max(0,...local.map(v=>v.max.y).filter(h=>h<=y+.2551));
      if(floor<y-.5||!clear(floor,local))return false;
      y=floor;
    }
    return Math.abs(y-b[1])<.01;
  }
  nodes.forEach((a,i)=>{
    for(const [dx,dz] of [[0,1],[1,0]]){
      for(const j of columns.get(key(a[0]+dx,a[2]+dz))??[]){
        const b=nodes[j];
        if(Math.abs(a[1]-b[1])>.73)continue;
        if(canWalk(a,b)&&canWalk(b,a)){a.push(j);b.push(i);}
      }
    }
  });
  const seen=new Set();let largest=[];
  for(let i=0;i<nodes.length;i++){
    if(seen.has(i))continue;
    const component=[i];seen.add(i);
    for(const n of component)for(const next of nodes[n].slice(3)){
      if(!seen.has(next)){seen.add(next);component.push(next);}
    }
    if(component.length>largest.length)largest=component;
  }
  const ids=new Map(largest.map((n,i)=>[n,i]));
  return createRoutes(largest.map(i=>[...nodes[i].slice(0,3),...nodes[i].slice(3).map(n=>ids.get(n))])).route;
}

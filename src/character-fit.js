import * as T from './three.module.js';

const soldier={height:1.75,radius:.32,eye:1.57,width:.94};
const ghost={height:1.77,radius:.34,eye:1.59,width:.91};
const mother={height:1.86,radius:.36,eye:1.67,width:.94};
export const actorSize=actor=>!actor||actor.human?soldier:actor.mother?mother:ghost;

export function addAimedWalk(mixer,actions){
  const walk=actions.Walk?.getClip(), aim=actions.Shoot_OneHanded?.getClip();
  if(!walk||!aim||aim.duration<=0)return;
  const lowerBody=track=>/hip|leg|foot|toe/i.test(track.name.split('.')[0]);
  const steps=walk.tracks.filter(lowerBody);
  if(!steps.length)return;
  const upperBody=aim.tracks.filter(track=>!lowerBody(track))
    .map(track=>track.clone().scale(walk.duration/aim.duration));
  actions.AimedWalk=mixer.clipAction(new T.AnimationClip('aimed-walk',walk.duration,[...steps,...upperBody]));
}

const metricsByAsset=new WeakMap();
const clipsByAsset=new WeakMap();

export function characterClips(source){
  if(!clipsByAsset.has(source)){
    // Keep the fitted head scale while preserving every other animated channel.
    const clips=source.animations.map(clip=>{
      const tracks=clip.tracks.filter(track=>track.name!=='Head.scale');
      return tracks.length===clip.tracks.length?clip:new T.AnimationClip(clip.name,clip.duration,tracks,clip.blendMode);
    });
    clipsByAsset.set(source,clips);
  }
  return clipsByAsset.get(source);
}

export function fitCharacter(source,model,mixer,actions,size){
  const head=model.getObjectByName('Head');
  if(head)head.scale.multiplyScalar(.76);
  if(!metricsByAsset.has(source)){
    const sample=new T.Box3();
    const idleBounds=new T.Box3();
    let tallest=0,highest=-Infinity;
    for(const name of ['Idle','Walk','Run','Shoot_OneHanded','Idle_Attack']){
      const action=actions[name];
      if(!action)continue;
      for(const fraction of [0,.12,.24,.36,.48,.60,.72,.84,.96]){
        mixer.stopAllAction();
        action.reset().play();
        action.time=action.getClip().duration*fraction;
        mixer.update(0);
        model.updateMatrixWorld(true);
        sample.setFromObject(model,true);
        if(sample.isEmpty())continue;
        tallest=Math.max(tallest,sample.max.y-sample.min.y);
        highest=Math.max(highest,sample.max.y);
        if(name==='Idle')idleBounds.union(sample);
      }
    }
    if(idleBounds.isEmpty()){
      model.updateMatrixWorld(true);
      idleBounds.setFromObject(model,true);
    }
    const center=idleBounds.getCenter(new T.Vector3());
    const height=Math.max(.001,tallest,highest-idleBounds.min.y,idleBounds.max.y-idleBounds.min.y);
    metricsByAsset.set(source,{center,floor:idleBounds.min.y,height});
    mixer.stopAllAction();
  }
  const metrics=metricsByAsset.get(source);
  const scale=size.height/metrics.height;
  const fit=new T.Group();
  fit.scale.set(scale*size.width,scale,scale*size.width);
  fit.position.set(-metrics.center.x*fit.scale.x,-metrics.floor*scale,-metrics.center.z*fit.scale.z);
  fit.add(model);
  if(actions.Idle){
    actions.Idle.reset().play();
    mixer.update(0);
  }
  return fit;
}


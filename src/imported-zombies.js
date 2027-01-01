import * as T from './three.module.js';

export function prepareImportedZombie(asset,id){
  const pose=new T.Group();
  pose.name='InfectedPose';
  pose.add(asset.scene);
  asset.scene=pose;
  pose.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(pose,true);
  const center=bounds.getCenter(new T.Vector3()),height=bounds.max.y-bounds.min.y;
  const clips=asset.animations;
  if(id==='zombie-shambler'){
    for(const clip of clips)clip.name=({Idle1:'Idle',Walk1:'Walk'})[clip.name]??clip.name;
    const run=clips.find(c=>c.name==='Walk').clone();
    run.name='Run';
    for(const track of run.tracks)track.scale(.72);
    run.resetDuration();
    clips.push(run);
  }else{
    const tracks=[];
    pose.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const geometry=mesh.geometry,pos=geometry.attributes.position;
      const delta=new Float32Array(3*pos.count);
      const local=new T.Matrix3().setFromMatrix4(mesh.matrixWorld).invert();
      const point=new T.Vector3(),offset=new T.Vector3();
      for(let i=0;i<pos.count;i++){
        point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
        const y=(point.y-bounds.min.y)/height;
        const sway=Math.max(0,1-y/.53)*Math.sign(point.x-center.x);
        offset.set(0,0,sway*height*.14).applyMatrix3(local);
        offset.toArray(delta,i*3);
      }
      geometry.morphTargetsRelative=true;
      geometry.morphAttributes.position=[new T.BufferAttribute(delta,3)];
      mesh.updateMorphTargets();
      tracks.push(new T.NumberKeyframeTrack(mesh.name+'.morphTargetInfluences[0]',[0,.25,.75,1],[0,1,-1,0]));
    });
    clips.push(new T.AnimationClip('Walk',1,tracks),new T.AnimationClip('Run',.7,tracks.map(t=>t.clone().scale(.7))));
    clips.push(new T.AnimationClip('Idle',2,[new T.NumberKeyframeTrack('InfectedPose.rotation[z]',[0,1,2],[0,.024,0])]));
  }
  for(const [name,times,angles] of [['Attack',[0,.13,.26,.5],[0,-.16,.27,0]],['Hit',[0,.12,.3],[0,-.18,0]],['Death',[0,.28,.75],[0,-.49,-1.51]]]){
    clips.push(new T.AnimationClip(name,-1,[new T.NumberKeyframeTrack('InfectedPose.rotation[x]',times,angles)]));
  }
}

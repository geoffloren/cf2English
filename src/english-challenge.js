import { words } from './english-words.js';

function shuffle(items,random){
  const copies=[...items];
  for(let index=copies.length-1;index>0;index--){
    const other=Math.floor(random()*(index+1));
    [copies[other],copies[index]]=[copies[index],copies[other]];
  }
  return copies;
}

const progressKey='quarantine.english.v1';

export function questionDeck(random=Math.random){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(progressKey));}catch{}
  const history=new Map();
  for(const {en} of words){
    const entry=saved?.words?.[en];
    if(Number.isSafeInteger(entry?.due)&&entry.due>=0&&[0,1,2,3].includes(entry.streak)){
      history.set(en,entry);
    }
  }
  let round=Number.isSafeInteger(saved?.round)&&saved.round>=0?saved.round:0;
  const recent=Array.isArray(saved?.recent)?saved.recent.slice(-12):[];
  function save(){
    try{
      localStorage.setItem(progressKey,JSON.stringify({round,recent,words:Object.fromEntries(history)}));
    }catch{
      // Private browsing or full storage: keep the current session in memory.
    }
  }
  function next(){
    // Share the draw pool across both modes. Advance past empty review rounds.
    const due=word=>history.get(word.en)?.due??0;
    const fresh=words.filter(word=>!recent.includes(word.en));
    const candidates=fresh.length?fresh:words;
    round=Math.max(round,Math.min(...candidates.map(due)));
    const pool=candidates.filter(word=>due(word)<=round);
    const word=pool[Math.floor(random()*pool.length)];
    const spelling=!!word.spell&&random()<.5;
    const values=spelling?[...word.en]:[word.zh,...word.wrong];
    const streak=history.get(word.en)?.streak??0;
    history.set(word.en,{streak,due:round+1});
    recent.push(word.en);
    if(recent.length>12)recent.shift();
    save();
    return {spelling,word,targets:shuffle(values.map((value,index)=>({value,id:index})),random)};
  }
  function record(question,correct){
    const key=question.word.en;
    const streak=correct?Math.min(3,history.get(key).streak+1):0;
    history.set(key,{streak,due:round+(streak===3?3:1)});
    save();
  }
  return {next,record};
}

const meaningSeconds=10, spellingSeconds=20;
const contextCopy={
  finish:{label:'净化挑战',instruction:'答对可阻止这只僵尸复活',success:'净化成功 · 僵尸已被永久击败',failure:'净化失败 · 僵尸将复活'},
  rescue:{label:'抗感染挑战',instruction:'答对可恢复佣兵身份',success:'解除感染 · 保留佣兵身份',failure:'解除失败 · 你将变成僵尸'}
};

export function createEnglishChallenge(hud,{onShot,onResult,onOpen,onLetter,onUrgent}={}){
  const board=document.createElement('section');
  board.className='english-challenge hidden';
  board.setAttribute('aria-label','英语射击挑战');
  board.innerHTML=`
    <div class="english-header">
      <div class="english-context"></div>
      <div class="english-question"></div>
      <div class="english-task"></div>
      <div class="english-timer"><strong></strong><span>秒</span><i></i></div>
    </div>
    <div class="english-progress"></div>
    <div class="english-answer-area">
      <div class="english-targets" role="group" aria-label="射击选项"></div>
      <div class="english-correct-order hidden">
        <span>正确顺序</span><ol></ol>
      </div>
      <div class="english-result hidden" role="status" aria-live="polite">
        <strong></strong><p></p><div class="english-weapon-change"></div>
      </div>
    </div>
    <div class="english-reticle" aria-hidden="true"></div>
  `;
  hud.append(board);
  const query=selector=>board.querySelector(selector);
  const pool=query('.english-targets');
  const prompt=query('.english-question');
  const purpose=query('.english-context');
  const hint=query('.english-task');
  const seconds=query('.english-timer strong');
  const meter=query('.english-timer i');
  const progress=query('.english-progress');
  const correctOrder=query('.english-correct-order');
  const orderedLetters=correctOrder.querySelector('ol');
  const result=query('.english-result');
  const reticle=query('.english-reticle');
  const deck=questionDeck();
  const queued=[];
  let stage=null;

  function moveReticle(){
    reticle.style.left=stage.x*100+'%';
    reticle.style.top=stage.y*100+'%';
  }
  function atReticle(){
    const bounds=board.getBoundingClientRect();
    const x=bounds.left+stage.x*bounds.width,y=bounds.top+stage.y*bounds.height;
    return stage.targets.find(target=>{
      if(target.used)return false;
      const rect=target.element.getBoundingClientRect();
      return rect.width>0&&x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;
    });
  }
  function displayProgress(){
    if(!stage.question.spelling){progress.textContent='';return;}
    const limit=stage.question.word.en.length;
    progress.innerHTML=Array.from({length:limit},(_,index)=>
      `<span class="${index===stage.step?'next':''}">${stage.letters[index]??'_'}</span>`).join('');
  }
  function updateTime(){
    const count=String(Math.ceil(stage.remaining));
    if(seconds.textContent!==count){
      seconds.textContent=count;
      if(stage.remaining>0&&stage.remaining<=3)onUrgent?.();
    }
    meter.style.transform='scaleX('+stage.remaining/stage.duration+')';
    board.classList.toggle('urgent',stage.remaining<=3);
  }
  function open(request){
    const question=deck.next(), copy=contextCopy[request.kind];
    const duration=question.spelling?spellingSeconds:meaningSeconds;
    stage={question,copy,request,duration,remaining:duration,step:0,letters:[],x:.5,y:.5,targets:[],result:null};
    board.classList.remove('hidden','settled','urgent','fired');
    purpose.textContent=copy.label+(request.target?' · '+request.target:'');
    prompt.textContent=question.spelling?`按顺序拼出「${question.word.zh}」`:`「${question.word.en}」是什么意思？`;
    hint.textContent=copy.instruction+' · 移动准星，左键射击'+(question.spelling?'字母':'答案');
    result.classList.add('hidden');
    correctOrder.classList.add('hidden');
    orderedLetters.replaceChildren();
    pool.classList.toggle('spelling',question.spelling);
    pool.replaceChildren();
    for(const [index,target] of question.targets.entries()){
      const tile=document.createElement('div');
      tile.className='english-target';
      tile.textContent=target.value;
      tile.dataset.choice=String(target.id);
      tile.style.setProperty('--float-delay',String(-index*.23)+'s');
      pool.append(tile);
      stage.targets.push({...target,element:tile,used:false});
    }
    displayProgress();
    moveReticle();
    updateTime();
    onOpen?.();
  }
  function enqueue(request){
    if(stage)queued.push(request);
    else open(request);
  }
  function finish(correct,reason){
    if(!stage||stage.result)return;
    const {question,copy}=stage;
    deck.record(question,correct);
    const revealOrder=question.spelling&&!correct;
    stage.result={correct,remaining:correct?1.30:revealOrder?3.4:2.15};
    board.classList.add('settled');
    board.classList.toggle('succeeded',correct);
    result.classList.remove('hidden');
    result.querySelector('strong').textContent=(reason==='timeout'?'超时 · ':'')+(correct?copy.success:copy.failure);
    result.querySelector('p').textContent='正确答案  '+question.word.en+' = '+question.word.zh;
    if(revealOrder){
      for(const letter of question.word.en){
        const cell=document.createElement('li');
        cell.textContent=letter;
        orderedLetters.append(cell);
      }
      correctOrder.classList.remove('hidden');
    }
    if(!question.spelling){
      const answer=stage.targets.find(target=>target.value===question.word.zh);
      answer?.element.classList.add('correct');
    }
    const change=result.querySelector('.english-weapon-change');
    change.textContent=onResult?.(correct,question,reason)??'';
    change.classList.toggle('hidden',!change.textContent);
  }
  function step(elapsed){
    if(!stage)return;
    if(stage.result){
      stage.result.remaining-=elapsed;
      if(stage.result.remaining<=0){
        const {request,result:resolved}=stage;
        stage=null;
        board.classList.add('hidden');
        board.classList.remove('succeeded');
        request.resolve(resolved.correct);
        if(!stage&&queued.length)open(queued.shift());
      }
      return;
    }
    stage.remaining=Math.max(0,stage.remaining-elapsed);
    updateTime();
    if(stage.remaining===0){finish(false,'timeout');return;}
    const hovered=atReticle();
    for(const target of stage.targets)target.element.classList.toggle('aimed',target===hovered);
  }
  function move(dx,dy){
    if(!stage||stage.result)return;
    const bounds=board.getBoundingClientRect();
    stage.x=Math.max(.025,Math.min(.975,stage.x+dx/Math.max(bounds.width,1)));
    stage.y=Math.max(.045,Math.min(.955,stage.y+dy/Math.max(bounds.height,1)));
    moveReticle();
  }
  function shoot(){
    if(!stage||stage.result)return;
    onShot?.();
    board.classList.remove('fired');
    void reticle.offsetWidth;
    board.classList.add('fired');
    const target=atReticle();
    if(!target)return;
    const {question}=stage;
    if(!question.spelling){
      const correct=target.value===question.word.zh;
      if(!correct)target.element.classList.add('wrong');
      finish(correct,'answer');
      return;
    }
    const expected=question.word.en[stage.step];
    if(target.value!==expected){
      target.element.classList.add('wrong');
      finish(false,'answer');
      return;
    }
    target.used=true;
    target.element.classList.add('used');
    stage.letters.push(target.value);
    stage.step++;
    displayProgress();
    if(stage.step===question.word.en.length)finish(true,'answer');
    else onLetter?.();
  }
  function reset(){
    stage=null;
    queued.length=0;
    board.classList.add('hidden');
    board.classList.remove('succeeded');
  }
  return {enqueue,step,move,shoot,reset,get active(){return stage!==null;}};
}


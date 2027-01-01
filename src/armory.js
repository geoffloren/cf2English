import { weapons, equippedWeapon, equipWeapon } from './weapons.js';

const groups=['全部','典藏','步枪','冲锋枪','霰弹枪','轻机枪','精确步枪'];
const thumbnail=weapon=>'/assets/armory/'+weapon.id+'.webp';
const rpm=weapon=>Math.round(60/weapon.interval);
const inCategory=(weapon,category)=>category==='全部'||weapon.type===category||
  (category==='典藏'&&!!weapon.collection);

export function mountArmory(lobby){
  const trigger=lobby.querySelector('#open-armory');
  const status=lobby.querySelector('#room-weapon');
  const dialog=document.createElement('dialog');
  dialog.className='armory';
  dialog.setAttribute('aria-labelledby','armory-title');
  dialog.innerHTML=`
    <header class="armory-header">
      <div><h2 id="armory-title">个人仓库</h2></div>
      <button class="metal armory-close" type="button" aria-label="关闭个人仓库">返回房间 <span aria-hidden="true">×</span></button>
    </header>
    <div class="armory-layout">
      <section class="armory-loadout" aria-label="当前选择">
        <div class="armory-strip"><span>角色预览</span><strong class="armory-mounted"></strong></div>
        <div class="armory-render"><img alt="" class="armory-hero"><img class="weapon-inset" alt=""></div>
        <div class="armory-details">
          <div class="armory-spec-title"><h3></h3><span></span></div>
          <p class="armory-role"></p>
          <dl class="armory-specs">
            <div><dt>伤害</dt><dd data-spec="damage"></dd></div>
            <div><dt>弹匣</dt><dd data-spec="capacity"></dd></div>
            <div><dt>射速</dt><dd data-spec="rpm"></dd></div>
            <div><dt>换弹</dt><dd data-spec="reload"></dd></div>
            <div><dt>射程</dt><dd data-spec="range"></dd></div>
            <div><dt>射击模式</dt><dd data-spec="mode"></dd></div>
          </dl>
          <button class="start armory-equip" type="button">装备武器</button>
          <div class="armory-confirm" role="status"></div>
        </div>
      </section>
      <section class="armory-catalog" aria-label="武器列表">
        <div class="armory-strip"><span>主武器</span><input type="search" placeholder="搜索武器" aria-label="搜索武器"><span class="armory-count"></span></div>
        <div class="armory-filters" aria-label="武器类别">
          ${groups.map(group=>`<button type="button" data-filter="${group}">${group}</button>`).join('')}
        </div>
        <div class="armory-grid"></div>
      </section>
    </div>`;
  document.body.append(dialog);
  const grid=dialog.querySelector('.armory-grid');
  const equip=dialog.querySelector('.armory-equip');
  const confirm=dialog.querySelector('.armory-confirm');
  const hero=dialog.querySelector('.armory-hero');
  const search=dialog.querySelector('input');
  const loadout=lobby.querySelector('#loadout');
  const log=lobby.querySelector('[role="log"]');
  function announce(text){
    const line=document.createElement('p');
    line.textContent='[系统] '+text;
    log.append(line);
    if(log.children.length>30)log.firstElementChild.remove();
    log.scrollTop=log.scrollHeight;
  }
  for(const button of lobby.querySelectorAll('.map-choice')){
    button.addEventListener('click',()=>announce('当前地图 · '+lobby.querySelector('.mapname').textContent));
  }
  let preview=equippedWeapon(), filter='全部';

  function refreshRoom(){
    status.textContent=equippedWeapon().name;
    loadout.querySelector('img').src=thumbnail(equippedWeapon());
  }
  function refreshDetails(){
    const mounted=equippedWeapon();
    dialog.querySelector('.armory-mounted').textContent='已装备 · '+mounted.name;
    dialog.querySelector('.armory-spec-title h3').textContent=preview.name;
    dialog.querySelector('.armory-spec-title span').textContent=preview.collection?'典藏 / '+preview.type:preview.type;
    dialog.querySelector('.armory-role').textContent=preview.role+' · '+preview.finish;
    dialog.querySelector('.armory-loadout .armory-strip span').textContent=preview.id==='awp'?'武器预览':'角色预览';
    hero.src='/assets/roster/'+preview.id+'.webp';
    hero.alt=(preview.id==='awp'?'武器预览':'角色手持')+preview.name;
    dialog.querySelector('.weapon-inset').src=thumbnail(preview);
    const stats={
      damage:preview.pellets?preview.damage+' × '+preview.pellets:preview.damage,
      capacity:preview.capacity+' 发',
      rpm:rpm(preview)+' 发/分',
      reload:preview.reload.toFixed(2)+' 秒',
      range:preview.range+' 米',
      mode:preview.auto?'全自动':'单发'
    };
    for(const [name,value] of Object.entries(stats))dialog.querySelector('[data-spec="'+name+'"]').textContent=value;
    equip.disabled=preview===mounted;
    equip.textContent=equip.disabled?'已装备':'装备武器';
    for(const card of grid.querySelectorAll('[data-weapon]')){
      card.setAttribute('aria-pressed',String(card.dataset.weapon===preview.id));
      card.querySelector('.armory-card-status').hidden=card.dataset.weapon!==mounted.id;
    }
  }
  function refreshGrid(){
    const keyword=search.value.trim().toLowerCase();
    const visible=weapons.filter(weapon=>inCategory(weapon,filter)&&weapon.name.toLowerCase().includes(keyword));
    if(visible.length&&!visible.includes(preview))preview=visible[0];
    dialog.querySelector('.armory-count').textContent=visible.length+' 把可用';
    for(const button of dialog.querySelectorAll('[data-filter]')){
      button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
    }
    grid.innerHTML=visible.map(weapon=>`
      <button class="armory-card" type="button" data-weapon="${weapon.id}" data-collection="${weapon.collection??''}">
        <span class="armory-card-type">${weapon.collection?'典藏':weapon.type}</span>
        <span class="armory-card-status" hidden>已装备</span>
        <img src="${thumbnail(weapon)}" alt="">
        <strong>${weapon.name}</strong><small>${weapon.capacity} 发 / ${weapon.role}</small>
      </button>`).join('');
    if(!visible.length)grid.textContent='没有找到匹配的武器';
    grid.scrollTop=0;
    refreshDetails();
  }
  search.oninput=refreshGrid;
  dialog.querySelector('.armory-close').onclick=()=>dialog.close();
  dialog.querySelector('.armory-filters').onclick=event=>{
    const button=event.target.closest('[data-filter]');
    if(!button||button.dataset.filter===filter)return;
    filter=button.dataset.filter;
    confirm.textContent='';
    refreshGrid();
  };
  grid.onclick=event=>{
    const card=event.target.closest('[data-weapon]');
    if(!card)return;
    preview=weapons.find(weapon=>weapon.id===card.dataset.weapon);
    confirm.textContent='';
    refreshDetails();
  };
  equip.onclick=()=>{
    equipWeapon(preview);
    refreshRoom();
    refreshDetails();
    confirm.textContent=preview.name+' 已加入当前背包';
    announce('已装备 '+preview.name);
  };
  trigger.onclick=()=>{
    preview=equippedWeapon();
    filter='全部';
    search.value='';
    confirm.textContent='';
    refreshGrid();
    dialog.showModal();
    grid.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  };
  loadout.onclick=()=>trigger.click();
  refreshRoom();
}

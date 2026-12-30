const regions = {
  '电信': ['广东一区','广东二区','广东三区','广东四区','湖南一区','湖南二区','湖北一区','湖北二区','江西一区','广西一区','南方大区','四川一区','四川二区','重庆一区','陕西一区','云南一区','上海一区','上海二区','江苏一区','江苏二区','浙江一区','浙江二区','福建一区','安徽一区','河南一区','贵州一区','海南一区','新疆一区'],
  '网通': ['北京一区','北京二区','天津一区','河北一区','河北二区','山东一区','山东二区','山东三区','山西一区','山西二区','辽宁一区','辽宁二区','吉林一区','黑龙江一区','内蒙古一区','东北大区'],
  '其他': ['怀旧一区','怀旧二区','新兵训练营','自由战区','体验专区','经典战区','生化专区','休闲专区']
};
const lobby=document.querySelector('#lobby');
lobby.classList.add('hidden');
const screen=document.createElement('main');
screen.className='server-screen';
screen.innerHTML=`<div class="server-frame"><header class="server-header"><div class="server-logo">代号：隔离区<small>PROJECT QUARANTINE</small></div><div class="server-tabs"><span>行动首页</span><span>作战指南</span><span>经典模式</span><span>训练中心</span></div><div class="server-close">●</div></header><div class="server-content"><aside class="region-panel"><div class="server-heading">选择大区<small>AREA SELECT</small></div><div class="region-buttons">${Object.keys(regions).map((name,i)=>`<button class="region-button ${i===0?'selected':''}" data-region="${name}">${name}</button>`).join('')}</div><div class="promo"><div class="promo-icon">☣</div><div class="promo-kicker">LOCAL TRAINING</div><strong>生化<br>行动</strong><span>集结队伍 · 坚守到底</span></div></aside><section class="server-panel"><div class="server-heading">选择服务器<small>SERVER SELECT</small></div><div class="server-scroll" tabindex="0" aria-label="服务器列表，可滚动"><div class="server-grid"></div></div><div class="server-legend"><span>● 服务器正常</span><span>● 本地模拟</span></div><div class="server-actions"><button class="server-secondary" id="reset-server">重新选择</button><div class="selection"><span>当前选择</span><div><b id="selection-name"></b><em>● 准备就绪</em></div></div><button class="server-enter" id="enter-server">进入游戏　›</button></div></section></div><footer class="server-footer"><span class="footer-mark">◈</span><span>PROJECT QUARANTINE <i> / </i> LOCAL TRAINING BUILD</span><span>本地单机体验 · 区服仅为模拟选择</span></footer></div>`;
document.body.append(screen);
let currentRegion='电信', currentServer=regions['电信'][0];
const grid=screen.querySelector('.server-grid'), scroll=screen.querySelector('.server-scroll'), selectedName=screen.querySelector('#selection-name');
function renderServers(animate=true){
 grid.innerHTML=regions[currentRegion].map(name=>`<button class="server-option ${name===currentServer?'selected':''}" data-server="${name}"><span class="server-light"></span><span>${name}</span><small>1.0</small></button>`).join('');
 selectedName.textContent=currentServer+'　1.0';
 if(animate){grid.classList.remove('slide-in');void grid.offsetWidth;grid.classList.add('slide-in')}
}
screen.querySelector('.region-buttons').addEventListener('click',e=>{const button=e.target.closest('[data-region]');if(!button)return;currentRegion=button.dataset.region;currentServer=regions[currentRegion][0];screen.querySelectorAll('.region-button').forEach(el=>el.classList.toggle('selected',el===button));scroll.scrollTop=0;renderServers()});
grid.addEventListener('click',e=>{const button=e.target.closest('[data-server]');if(!button)return;currentServer=button.dataset.server;grid.querySelectorAll('.server-option').forEach(el=>el.classList.toggle('selected',el===button));selectedName.textContent=currentServer+'　1.0'});
screen.querySelector('#reset-server').onclick=()=>{currentRegion='电信';currentServer=regions['电信'][0];screen.querySelectorAll('.region-button').forEach(el=>el.classList.toggle('selected',el.dataset.region==='电信'));scroll.scrollTop=0;renderServers()};
screen.querySelector('#enter-server').onclick=()=>{screen.classList.add('leaving');setTimeout(()=>{screen.classList.add('hidden');screen.classList.remove('leaving');lobby.classList.remove('hidden');lobby.querySelector('.status').innerHTML='<b>●</b> '+currentServer+'　 /　 单人模式'},280)};
const back=document.createElement('button');back.className='metal change-server';back.textContent='切换区服';back.onclick=()=>{lobby.classList.add('hidden');screen.classList.remove('hidden')};lobby.querySelector('.top').append(back);
renderServers(false);

const MODEL_SLUGS = LB._model_slugs||{};
const DOMAIN_CN = {"manipulation": "操作", "navigation": "导航", "long-horizon": "长程", "humanoid": "人形", "safety": "安全", "affordance": "可供性", "cross-embodiment": "跨本体", "embodied household": "家务", "embodied LLM agents": "具身LLM", "embodied VLM": "具身VLM", "real-robot": "真机", "representation": "表征", "world model": "世界模型"};

const isZh=()=>document.documentElement.classList.contains('lang-zh');
let ddDomain='',ddSort='year-desc';
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function bmLink(b){return 'benchmarks/'+(b._slug||b.name.toLowerCase().replace(/[^a-z0-9]+/g,'-'))+'.html'}
function mlLink(m){return 'models/'+(MODEL_SLUGS[m]||String(m).toLowerCase().replace(/[^a-z0-9]+/g,'-'))+'.html'}

function makeDropdown(mountId,cfg){
  const mount=document.getElementById(mountId);
  const val=()=>cfg.value();
  const st={open:false,active:-1};
  mount.innerHTML='<button type="button" class="dd-btn menu-trigger" aria-haspopup="listbox" aria-expanded="false"><span class="dd-label"></span><span class="dd-value"></span><svg class="dd-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button><div class="dd-menu menu-panel" role="listbox"></div>';
  const btn=mount.querySelector('.dd-btn'),menu=mount.querySelector('.dd-menu'),labelEl=mount.querySelector('.dd-label'),valueEl=mount.querySelector('.dd-value');
  menu.id=mountId+'-options';btn.setAttribute('aria-controls',menu.id);menu.inert=true;const opts=()=>cfg.options();
  function paintMenu(){
    const list=opts();
    const sel=val();menu.innerHTML=list.map((o,i)=>'<button type="button" tabindex="-1" class="menu-item dd-opt'+(o.v===sel?' selected':'')+(i===st.active?' active':'')+'" role="option" aria-selected="'+(o.v===sel)+'" data-v="'+esc(o.v)+'">'+esc(o.t)+(o.count!=null?'<span class="dd-count">'+o.count+'</span>':'')+'<svg class="dd-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></button>').join('');
    menu.querySelectorAll('.dd-opt').forEach(el=>{
      el.onclick=()=>select(el.dataset.v);
      el.onmouseenter=()=>{st.active=opts().findIndex(o=>o.v===el.dataset.v)};
    });
  }
  function paint(){
    const cur=opts().find(o=>o.v===val())||opts()[0];
    btn.setAttribute('aria-label',cfg.label()+': '+(cur?cur.t:''));labelEl.textContent=cfg.label();
    valueEl.textContent=cur?cur.t:'';
    paintMenu();
  }
  function setOpen(v){
    st.open=v;mount.classList.toggle('open',v);btn.setAttribute('aria-expanded',String(v));menu.classList.toggle('open',v);menu.inert=!v;
    if(v){st.active=Math.max(0,opts().findIndex(o=>o.v===val()));paintMenu();const a=menu.querySelector('.dd-opt.active');a&&a.scrollIntoView({block:'nearest'})}
  }
  function select(v){setOpen(false);cfg.onChange(v);paint()}
  btn.onclick=()=>setOpen(!st.open);
  btn.onkeydown=ev=>{
    const list=opts();
    if(ev.key==='ArrowDown'||ev.key==='ArrowUp'||ev.key==='Enter'||ev.key===' '){
      ev.preventDefault();
      if(!st.open){setOpen(true);return}
      if(ev.key==='ArrowDown')st.active=Math.min(list.length-1,st.active<0?0:st.active+1);
      else if(ev.key==='ArrowUp')st.active=Math.max(0,st.active<0?0:st.active-1);
      else if(ev.key==='Enter'||ev.key===' '){if(st.active>=0)select(list[st.active].v);return}
      paintMenu();
      const a=menu.querySelectorAll('.dd-opt')[st.active];a&&a.scrollIntoView({block:'nearest'});
    }else if(ev.key==='Escape'){setOpen(false);btn.focus()}else if(ev.key==='Tab')setOpen(false);
  };
  mount.addEventListener('focusout',e=>{if(!mount.contains(e.relatedTarget))setOpen(false)});
  document.addEventListener('click',e=>{if(st.open&&!mount.contains(e.target))setOpen(false)});
  paint();
  return {repaint:paint};
}

const dropdowns=[];
function init(){
  const counts={};LB.benchmarks.forEach(b=>counts[b.domain]=(counts[b.domain]||0)+1);
  const domains=Object.keys(counts).sort();
  dropdowns.push(makeDropdown('ddDomain',{
    label:()=>isZh()?'领域':'Domain',
    value:()=>ddDomain,
    options:()=>[{v:'',t:isZh()?'全部领域':'All domains',count:LB.benchmarks.length},...domains.map(d=>({v:d,t:isZh()&&DOMAIN_CN[d]?DOMAIN_CN[d]:d,count:counts[d]}))],
    onChange:v=>{ddDomain=v;render()}
  }));
  dropdowns.push(makeDropdown('ddSort',{
    label:()=>isZh()?'排序':'Sort',
    value:()=>ddSort,
    options:()=>[{v:'year-desc',t:isZh()?'最新优先':'Newest first'},{v:'year-asc',t:isZh()?'最早优先':'Oldest first'},{v:'name',t:isZh()?'名称 A–Z':'Name A–Z'},{v:'name-desc',t:isZh()?'名称 Z–A':'Name Z–A'},{v:'has-sota',t:isZh()?'SOTA 条目最多':'Most entries'}],
    onChange:v=>{ddSort=v;render()}
  }));
  render();
}

function sortBy(k){
  if(k==='name')ddSort=ddSort==='name'?'name-desc':'name';
  else if(k==='year')ddSort=ddSort==='year-desc'?'year-asc':'year-desc';
  render();
}

function render(){
  const q=(document.getElementById('lbSearch').value||'').toLowerCase();
  const isZ=isZh();
  document.getElementById('lbSearch').placeholder=isZ?'搜索基准、模型、分数…':'Search benchmarks, models, scores…';

  let rows=LB.benchmarks.filter(b=>{
    if(ddDomain&&b.domain!==ddDomain)return false;
    if(q){
      const hay=[b.name,b.domain,b.metric,...(b.entries||[]).map(e=>(e.model||'')+' '+(e.score||''))].join(' ').toLowerCase();
      if(!hay.includes(q))return false;
    }
    return true;
  });

  if(ddSort==='year-desc')rows.sort((a,b)=>(b.year||0)-(a.year||0));
  else if(ddSort==='year-asc')rows.sort((a,b)=>(a.year||0)-(b.year||0));
  else if(ddSort==='has-sota')rows.sort((a,b)=>((b.entries&&b.entries.length)||0)-((a.entries&&a.entries.length)||0));
  else if(ddSort==='name-desc')rows.sort((a,b)=>(b.name||'').localeCompare(a.name||''));
  else rows.sort((a,b)=>(a.name||'').localeCompare(b.name||''));

  document.querySelectorAll('.sort').forEach(s=>s.textContent='');
  if(ddSort==='name'||ddSort==='name-desc')document.getElementById('s-name').textContent=ddSort==='name'?'↑':'↓';
  if(ddSort==='year-asc'||ddSort==='year-desc')document.getElementById('s-year').textContent=ddSort==='year-asc'?'↑':'↓';
  document.getElementById('lbCount').textContent=rows.length+' / '+LB.benchmarks.length;

  const tb=document.getElementById('lbBody');
  if(!rows.length){tb.innerHTML='<tr><td colspan="6" class="empty-cell">'+(isZ?'无结果':'No results')+'</td></tr>';return}
  tb.innerHTML=rows.map((b,idx)=>{
    const e=(b.entries&&b.entries[0])||null;
    const domain=isZ&&DOMAIN_CN[b.domain]?DOMAIN_CN[b.domain]:esc(b.domain);
    const sota=e?'<a class="sota-model" href="'+mlinkSafe(e.model)+'">'+esc(e.model)+'</a>':'<span class="empty-cell">'+(isZ?'待补充':'—')+'</span>';
    let score=e?esc(e.score||'—'):'—';
    if(e){
      const source=e.source?'<a href="'+esc(e.source)+'" target="_blank" rel="noopener">'+(isZ?'来源':'Source')+' ↗</a>':'';
      score+='<span class="score-source">'+source+esc(e.date||(isZ?'未记录日期':'Date not recorded'))+'</span>';
    }
    const typ=e&&e.type?'<span class="type-tag '+e.type.toLowerCase().replace(/\+/g,'-')+'">'+esc(e.type)+'</span>':'—';
    return '<tr><td class="num-cell"><span class="row-num">'+(idx+1)+'</span></td><td><a class="bm-name" href="'+bmLink(b)+'">'+esc(b.name)+'</a><div style="margin-top:4px"><span class="tag">'+domain+'</span></div></td><td>'+(b.year||'—')+'</td><td style="min-width:120px">'+sota+'</td><td>'+score+'</td><td>'+typ+'</td></tr>';
  }).join('');
  dropdowns.forEach(d=>d.repaint());
}

function mlinkSafe(m){
  try{return mlLink(m)}catch(e){return '#'}
}

document.addEventListener('roban:languagechange',render);
init();

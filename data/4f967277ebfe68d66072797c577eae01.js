(()=>{'use strict';

const $=s=>document.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));

const D=window.landmarkReportData, P=window.landmarkAssetIndex; delete window.landmarkReportData; delete window.landmarkAssetIndex;


const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function reportPeriod(){return document.documentElement.dataset.theme==='dark'?'night':'day';}
const districtGalleries = $$('[data-district-gallery]');
function setDistrictPeriod(gallery, period) {
  for (const slide of gallery.querySelectorAll('button.photo[data-period]')) {
    slide.hidden = slide.dataset.period !== period;
  }
  gallery.dataset.period = period;
  gallery.querySelector('[data-district-toggle]').setAttribute('aria-pressed', String(period === 'night'));
}
for (const gallery of districtGalleries) {
  gallery.querySelector('[data-district-toggle]').addEventListener('click', () => {
    setDistrictPeriod(gallery, gallery.dataset.period === 'day' ? 'night' : 'day');
  });
}

function syncThemePeriods(){
  const period=reportPeriod(), label=period==='night'?'夜间':'日间';
  for (const gallery of districtGalleries) setDistrictPeriod(gallery, period);
  showStreetTypes(period);
  if (modelState.period !== period) setModelComparison(modelState.site,period);
  for (const select of $$('#bench-period')) {
    if (select.value===period) continue;
    select.value=period;
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  for (const [attribute,value] of [
    ['data-comp-mode',label],['data-effect-mode',label],['data-pair-period',period],
    ['data-vs-period',period],['data-proposal-time',period],['data-case-time',period]
  ]) {
    const target=document.querySelector('button['+attribute+'="'+value+'"]');
    if (target && target.getAttribute('aria-pressed')!=='true') target.click();
  }
  const night=wandaCase.querySelector('[data-photo]').dataset.photo==='wanda-ordinary-render-night';
  if (night!==(period==='night')) showWandaPeriod();
}

function applyTheme(theme,persist=true){
  const changed = document.documentElement.dataset.theme !== theme;
  document.documentElement.dataset.theme=theme;
  if (changed) {
    for (const img of document.querySelectorAll('img[data-img][src]')) {
      if (P.map['light/' + img.dataset.img]) img.src = imageURL(img.dataset.img);
    }
    if (persist) syncThemePeriods();
    if (document.querySelector('#viewer[open]') && P.map['light/' + gallery[index]?.key]) updateViewer();
  }
  $$('button[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===theme)));if(persist)try{localStorage.setItem('landmark-report-theme',theme)}catch(e){}}

$$('button[data-theme]').forEach(b=>b.onclick=()=>applyTheme(b.dataset.theme));applyTheme(document.documentElement.dataset.theme==='dark'?'dark':'light',false);

function imageURL(key) {
  const light=document.documentElement.dataset.theme==='light' && P.map['light/'+key];
  const entry=P.blobs[light || P.map[key]];
  if (!entry) throw Error('缺少图片：'+key);
  return entry.file;
}
const posters=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
  if (isIntersecting) { target.poster=target.dataset.poster; posters.unobserve(target); }
}), {rootMargin:'600px'});
document.querySelectorAll('video[data-poster]').forEach(video=>posters.observe(video));
const imgObserver=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){loadImage(e.target);imgObserver.unobserve(e.target);}}),{rootMargin:'600px'});

function loadImage(img){if(img.complete&&img.naturalWidth){img.classList.add('loaded');return;}img.addEventListener('load',()=>img.classList.add('loaded'),{once:true});if(!img.getAttribute('src'))img.src=imageURL(img.dataset.img);}

function hydrate(root=document){$$('img[data-img]',root).forEach(img=>{const a=P.blobs[P.map[img.dataset.img]];if(a){img.width=a.width;img.height=a.height;}imgObserver.observe(img);});}

function photo(key,title,group,note='',cls=''){return `<button class="photo ${cls}" data-photo="${E(key)}" data-title="${E(title)}" data-group="${E(group)}" data-note="${E(note)}" aria-label="放大：${E(title)}"><img data-img="${E(key)}" alt="${E(title)}" loading="lazy" decoding="async"></button>`;}

function external(url,text){return `<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(text)}</a>`;}

function download(key,title=key){const a=P.blobs[P.map[key]],ext={'image/webp':'webp','image/png':'png','image/jpeg':'jpg','image/svg+xml':'svg'}[a.mime]||'img';const el=document.createElement('a');el.href=imageURL(key);el.download=title.replace(/[<>:"/\\|?*]/g,'_')+'.'+ext;document.body.append(el);el.click();el.remove();}

const dialog=$('#viewer'),stage=$('#viewer-stage'),fullImage=$('#viewer-image');
let viewerMarkers = null;
let gallery=[],index=0,opener,scale=1,fit=1,offsetX=0,offsetY=0,priorOverflow='',hideTimer;
const touches=new Map();
let dragStart=null,swipe=false;
const selectScale=[.125,.25,.5,.75,1,1.25,1.5,2,3,4,6,8];
function entry(el){
  const img=el.matches('img')?el:el.querySelector('img');
  let key=el.dataset.photo||img?.dataset.img;
  if(key?.startsWith('thumb-')&&P.map[key.slice(6)+'-model'])key=key.slice(6)+'-model';
  return {el,key,title:el.dataset.title||img?.alt||'报告配图',note:el.dataset.note||''};
}
function showControls(){
  dialog.classList.remove('quiet');clearTimeout(hideTimer);
  hideTimer=setTimeout(()=>dialog.classList.add('quiet'),2400);
}
function draw(){
  const asset=P.blobs[P.map[gallery[index].key]];
  const w=asset.width*scale,h=asset.height*scale;
  const maxX=Math.max(0,(w-stage.clientWidth)/2),maxY=Math.max(0,(h-stage.clientHeight)/2);
  offsetX=Math.min(maxX,Math.max(-maxX,offsetX));offsetY=Math.min(maxY,Math.max(-maxY,offsetY));
  fullImage.style.width=w+'px';fullImage.style.height=h+'px';
  fullImage.style.transform='translate('+(-w/2+offsetX)+'px,'+(-h/2+offsetY)+'px)';
  if (viewerMarkers) viewerMarkers.style.cssText = fullImage.style.cssText;
  stage.classList.toggle('pannable',maxX>0||maxY>0);
  $('#viewer-zoom').textContent=Math.round(scale*100)+'%';
  $('#viewer-in').disabled=scale>=8;$('#viewer-out').disabled=scale<=fit+.00001;
}
function fitImage(){
  const a=P.blobs[P.map[gallery[index].key]];
  fit=Math.min(1,stage.clientWidth/a.width,stage.clientHeight/a.height);
  scale=fit;offsetX=offsetY=0;draw();
}
function zoomTo(n,x=stage.clientWidth/2,y=stage.clientHeight/2){
  const next=Math.max(fit,Math.min(8,n)),r=next/scale;
  offsetX=offsetX*r+(x-stage.clientWidth/2)*(1-r);
  offsetY=offsetY*r+(y-stage.clientHeight/2)*(1-r);
  scale=next;draw();showControls();
}
function zoomStep(direction){
  const steps=[fit,...selectScale.filter(s=>s>fit+.00001)];
  zoomTo(direction>0?(steps.find(s=>s>scale+.00001)??8):([...steps].reverse().find(s=>s<scale-.00001)??fit));
}
function updateViewer(){
  const item=gallery[index];
  viewerMarkers?.remove();
  viewerMarkers=item.el.querySelector('.harmony-overlay')?.cloneNode(true) ?? null;
  if (viewerMarkers) fullImage.after(viewerMarkers);
  fullImage.src=imageURL(item.key);fullImage.alt=item.title;dialog.setAttribute('aria-label',item.title);
  $('#viewer-prev').disabled=$('#viewer-next').disabled=gallery.length<2;
  touches.clear();dragStart=null;swipe=false;fitImage();showControls();
}
function openViewer(el){
  const candidates=$$('[data-photo],img[data-img]').filter(n=>!n.closest('#viewer')&&n.getClientRects().length&&(!n.matches('img')||!n.closest('[data-photo]')));
  const chapter=el.closest('.pick-rail, #position-in-market, #performance, #ordinary-style, .district-harmony');
  const group=el.closest('[data-group]')?.dataset.group;
  const items=chapter && group ? candidates.filter(n=>chapter.contains(n) && n.dataset.group===group) : candidates;
  gallery=items.map(entry).filter(n=>P.map[n.key]);index=gallery.findIndex(n=>n.el===el);
  if(index<0)return;
  opener=el.closest('button,a,[tabindex]')||el;priorOverflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow='hidden';updateViewer();stage.focus({preventScroll:true});
}
function advance(d){index=(index+d+gallery.length)%gallery.length;updateViewer();}
$('#viewer-prev').onclick=()=>advance(-1);$('#viewer-next').onclick=()=>advance(1);
$('#viewer-close').onclick=()=>dialog.close();
$('#viewer-download').onclick=()=>download(gallery[index].key,gallery[index].title);
$('#viewer-in').onclick=()=>zoomStep(1);$('#viewer-out').onclick=()=>zoomStep(-1);
$('#viewer-zoom').onclick=()=>zoomTo(Math.abs(scale-fit)<.00001?1:fit);
dialog.addEventListener('close',()=>{clearTimeout(hideTimer);touches.clear();document.body.style.overflow=priorOverflow;opener?.focus({preventScroll:true})});
dialog.addEventListener('keydown',e=>{
  switch(e.key){case 'ArrowUp':case '+':case '=':zoomStep(1);break;case 'ArrowDown':case '-':zoomStep(-1);break;case 'ArrowLeft':advance(-1);break;case 'ArrowRight':advance(1);break;case '0':zoomTo(fit);break;case 'Tab':showControls();return;default:return;}e.preventDefault();
});
dialog.addEventListener('wheel',e=>{e.preventDefault();const unit=e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1;zoomTo(scale*Math.exp(-e.deltaY*unit/330),e.clientX,e.clientY)},{passive:false});
dialog.addEventListener('pointermove',showControls);dialog.addEventListener('focusin',showControls);
function pinch(){const [a,b]=touches.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)};}
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;showControls();stage.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(touches.size===1){dragStart={x:e.clientX,y:e.clientY,back:e.target===stage};swipe=true}else{dragStart=null;swipe=false}
});
stage.addEventListener('pointermove',e=>{
  const last=touches.get(e.pointerId);if(!last)return;const before=touches.size===2?pinch():null;
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(before){const after=pinch();zoomTo(scale*after.d/Math.max(1,before.d),before.x,before.y);offsetX+=after.x-before.x;offsetY+=after.y-before.y;draw();}
  else if(touches.size===1){offsetX+=e.clientX-last.x;offsetY+=e.clientY-last.y;draw();}
});
stage.addEventListener('pointerup',e=>{
  touches.delete(e.pointerId);if(!dragStart||touches.size)return;
  const dx=e.clientX-dragStart.x,dy=e.clientY-dragStart.y;
  if(swipe&&e.pointerType==='touch'&&Math.abs(scale-fit)<.00001&&Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4)advance(dx<0?1:-1);
  else if(dragStart?.back&&Math.hypot(dx,dy)<4)dialog.close();
  dragStart=null;swipe=false;
});
stage.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);dragStart=null;swipe=false});
new ResizeObserver(()=>{if(!dialog.open||!gallery.length)return;const a=P.blobs[P.map[gallery[index].key]],next=Math.min(1,stage.clientWidth/a.width,stage.clientHeight/a.height);if(Math.abs(scale-fit)<.00001){fitImage()}else{fit=next;scale=Math.max(fit,scale);draw()}}).observe(stage);
document.addEventListener('click',e=>{const img=e.target.closest('img[data-img]');if(img&&!img.closest('[data-photo],#viewer')){e.preventDefault();e.stopPropagation();openViewer(img)}},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-photo]');if(b){openViewer(b);return;}const a=e.target.closest('[data-download]');if(a){download(a.dataset.download,a.dataset.filename||a.dataset.download.replace('style_',''));}});

function selectButtons(selector,attribute,value){$$(selector).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attribute]===value)));}

function initRail(rail){if(!rail||rail.dataset.ready)return;rail.dataset.ready='true';

 const controls=$$('[data-rail="'+rail.id+'"]');

 const update=()=>controls.forEach(b=>b.disabled=b.classList.contains('rail-prev')?rail.scrollLeft<2:rail.scrollLeft>=rail.scrollWidth-rail.clientWidth-2);

 controls.forEach(b=>b.onclick=()=>rail.scrollBy({left:(b.classList.contains('rail-prev')?-1:1)*(rail.firstElementChild.getBoundingClientRect().width+20),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));

 rail.addEventListener('scroll',update,{passive:true});const observer=new ResizeObserver(update);observer.observe(rail);rail.releaseRail=()=>observer.disconnect();

 rail.addEventListener('keydown',e=>{if(e.target!==rail)return;let x;
 const step=rail.classList.contains('pick-rail')?rail.firstElementChild.getBoundingClientRect().width+20:320;if(e.key==='ArrowRight')x=rail.scrollLeft+step;if(e.key==='ArrowLeft')x=rail.scrollLeft-step;if(e.key==='Home')x=0;if(e.key==='End')x=rail.scrollWidth;if(x!==undefined){e.preventDefault();rail.scrollTo({left:x,behavior:'auto'});}});

 let drag=null,suppress=false;

 rail.addEventListener('dragstart',e=>e.preventDefault());

 rail.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('a,summary'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rail.scrollLeft,active:false};suppress=false;});

 rail.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x;if(!drag.active&&Math.abs(dx)>7&&Math.abs(dx)>Math.abs(e.clientY-drag.y)){drag.active=true;rail.setPointerCapture(e.pointerId);rail.classList.add('dragging');}if(drag.active){e.preventDefault();rail.scrollLeft=drag.left-dx;}});

 const end=()=>{if(drag?.active){suppress=true;setTimeout(()=>suppress=false,200);}drag=null;rail.classList.remove('dragging');};rail.addEventListener('pointerup',end);rail.addEventListener('pointercancel',end);rail.addEventListener('lostpointercapture',()=>{drag=null;rail.classList.remove('dragging');});

 rail.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});update();}

function initVoices(){

 const tabs=$$('[data-voice]'),names=tabs.map(b=>b.firstChild.textContent.trim());

 const total=D.voices.reduce((n,v)=>n+v.cases.length,0);

 $('#voice-content').innerHTML=`<div class="voice-head" aria-live="polite" aria-atomic="true"></div><div class="rail-tools"><span class="small">五类 · ${total} 条代表发言 · 连续左右滑动查看</span><div><button class="btn rail-prev" data-rail="voice-rail" aria-label="上一条评论">←</button><button class="btn rail-next" data-rail="voice-rail" aria-label="下一条评论">→</button></div></div><div class="quotes evidence-rail" id="voice-rail" tabindex="0" role="region" aria-label="五类用户评论，连续左右滑动或使用左右方向键浏览">${D.voices.map((v,i)=>v.cases.map((c,j)=>`<article class="quote" data-voice-group="${i}" ${j===0?`id="voice-group-${i}"`:''}><span class="voice-category">${E(names[i])} · ${j+1}/${v.cases.length}</span><p class="small">${E(c.tag)} · ${E(c.product)}</p><blockquote>${E(c.quote)}</blockquote><div class="evidence-pair">${c.images.map((key,j)=>`<figure>${photo(key,c.id+(j===0?' · 帖子画面':' · 原发言'),'voice-'+c.id,c.source+'；'+c.note)}<figcaption>${j===0?'帖子画面':'原发言'}</figcaption></figure>`).join('')}</div><details class="quote-note"><summary>画面说明</summary><p class="small">${E(c.note)}</p></details><p class="quote-source small">${external(c.url,'查看原帖')} · ${E(c.source.replace(/^原帖：/,''))}</p></article>`).join('')).join('')}</div>`;

 const rail=$('#voice-rail'),tabRail=$('#voice-tabs'),starts=D.voices.map((_,i)=>$('#voice-group-'+i));let active=-1,frame=0;

 const startAt=i=>starts[i].getBoundingClientRect().left-rail.getBoundingClientRect().left+rail.scrollLeft-2;

 function activate(i){if(i===active)return;active=i;const v=D.voices[i];tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));$('.voice-head').innerHTML=`<p class="voice-decision">${E(v.decision)}</p><div class="stance">${v.stances.map(s=>`<span>${E(s.label)} ${E(s.count)}</span>`).join('')}</div>`;

  const b=tabs[i].getBoundingClientRect(),r=tabRail.getBoundingClientRect();if(b.left<r.left)tabRail.scrollLeft+=b.left-r.left;else if(b.right>r.right)tabRail.scrollLeft+=b.right-r.right;

 }

 // The category at the leading edge owns the summary; at the end, select the final group.

 function sync(){frame=0;let i=0;if(rail.scrollLeft>=rail.scrollWidth-rail.clientWidth-3)i=starts.length-1;else starts.forEach((_,j)=>{if(startAt(j)<=rail.scrollLeft+12)i=j;});activate(i);}

 rail.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(sync);},{passive:true});new ResizeObserver(sync).observe(rail);

 tabs.forEach((b,i)=>{b.setAttribute('aria-controls','voice-rail');b.onclick=()=>rail.scrollTo({left:startAt(i),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});

 hydrate($('#voice-content'));initRail(rail);sync();

}

initVoices();initRail($('#study-rail'));

const comp={scope:'all',region:'INT',view:'compare',mode:reportPeriod()==='night'?'夜间':'日间',excluded:true,selected:{},list:[]};
const brands=['百度','高德','腾讯','苹果'];
const landmarkMenu=$('#comp-landmark'), searchLandmarks=$('#comp-search');
function pendingCard(lm,brand,mode){
 return `<article class="screen-card" data-pending="true">
  <div class="screen-head"><h4>${E(brand)}地图</h4><span class="small">${E(mode)}</span></div>
  <div class="placeholder pending-shot"><svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="26" height="22" rx="3"/><circle cx="11" cy="12" r="2.25"/><path d="m4 24 7-6 4 3 6-7 8 9"/></svg><span>暂未采集</span></div>
  <div class="screen-copy"><p class="landmark-name">${E(lm.name)}</p></div>
 </article>`;
}
function sampleCard(s,pick){const excluded=!s.eligible,show=!excluded||comp.excluded,key='comp_'+s.key;return `<article class="screen-card"><div class="screen-head"><h4>${E(s.brand)}地图</h4><span class="small">${pick?E((caseById.get(s.id).region==="CN"?"国内":"国外")+" · "+caseById.get(s.id).city):E(s.mode)}</span></div>${show?photo(key,s.name+' · '+s.brand+' · '+s.mode,'comp-'+s.mode+(pick?'_'+pick.rating:''),pick?pick.verdict+' '+pick.reason:s.file+'；'+s.note):`<div class="placeholder"><strong>不纳入精模评价</strong><span>${E(s.status||'白模 / 未呈现模型')}</span><span class="small">勾选上方选项可查看原图</span></div>`}<div class="screen-copy"><p class="landmark-name">${E(s.name)}</p>${pick?`<p class="verdict ${pick.rating==='好'?'good':'bad'}">${E(pick.verdict)}</p><p>${E(pick.reason)}</p>`:`<p class="small">${E(s.status||'已采集')}</p>`}${show?`<details><summary>采集备注</summary><p class="small">${E(s.note)}<br>原文件：${E(s.file)}</p></details>`:''}</div></article>`;}


const caseById=new Map(D.comp.landmarks.map(l=>[l.id,l]));
function pickRow(mode,rating){
 const list=D.comp.picks.filter(p=>{
  const sample=D.comp.samples[p.key];
  return p.rating===rating&&sample.mode===mode&&(comp.scope==='all'||caseById.get(sample.id).region===comp.scope);
 });
 if(!list.length)return '';
 const good=rating==='好',id='picks-'+(mode==='日间'?'day':'night')+(good?'-good':'-poor');
 const title=mode+' · 整体效果较'+(good?'好':'差');
 return `<div class="pick-row">
  <div class="rail-tools">
   <h4 id="${id}-title">${title}</h4>
   <div><span class="small" data-pos-for="${id}">共 ${list.length} 张</span>
    <button type="button" class="btn rail-prev" data-rail="${id}" aria-controls="${id}" aria-label="${title}，上一张">←</button>
    <button type="button" class="btn rail-next" data-rail="${id}" aria-controls="${id}" aria-label="${title}，下一张">→</button>
   </div>
  </div>
  <div id="${id}" class="evidence-rail pick-rail" role="region" aria-labelledby="${id}-title" tabindex="0">${list.map(p=>sampleCard(D.comp.samples[p.key],p)).join('')}</div>
 </div>`;
}
function updatePickPosition(rail){
 const card=rail.firstElementChild;
 if(!card||!rail.clientWidth)return;
 const width=card.getBoundingClientRect().width+20;
 const count=rail.childElementCount,visible=Math.max(1,Math.round((rail.clientWidth+20)/width));
 const first=Math.min(Math.max(0,count-visible),Math.round(rail.scrollLeft/width))+1;
 const last=Math.min(count,first+visible-1);
 const label=rail.previousElementSibling.querySelector('[data-pos-for]');
 const text=(first===last?first:first+'–'+last)+' / '+count+' 张';
 if(label.textContent!==text)label.textContent=text;
}
const pickSizes=new ResizeObserver(entries=>entries.forEach(e=>updatePickPosition(e.target)));
function setupPickRows(area){
 for(const rail of $$('.pick-rail',area)){
  initRail(rail);
  rail.addEventListener('scroll',()=>updatePickPosition(rail),{passive:true});
  pickSizes.observe(rail);updatePickPosition(rail);
 }
}


function renderComp(){
 const compare=comp.view==='compare', area=$('#comp-content'),meta=$('#comp-meta');
 selectButtons('[data-comp-region]','compRegion',comp.region);
 selectButtons('[data-comp-view]','compView',comp.view);
 selectButtons('[data-comp-mode]','compMode',comp.mode);
 $('#comp-filters').hidden=meta.hidden=$('#compare-region').hidden=!compare;
 $('#pick-scope').hidden=compare;
 selectButtons('[data-scope-pick]','scopePick',comp.scope);
 const modes=comp.mode==='both'?['日间','夜间']:[comp.mode];
 const lm=comp.list[landmarkMenu.selectedIndex];
 let html='';
 if(compare){
   const pos=landmarkMenu.selectedIndex;
   $('#landmark-count').textContent=(pos+1)+' / '+comp.list.length;
   $('#landmark-prev').disabled=$('#landmark-next').disabled=comp.list.length<2;
   meta.textContent='';
   if(!lm){
     html='<p class="observation">本组没有匹配的地标，请更换关键词或清空搜索。</p>';
   }else{
     comp.selected[comp.region]=lm.id;
     meta.innerHTML='<strong>'+E(lm.name)+'</strong>'+(lm.city?'<span>'+E([...new Set([lm.country||lm.area,lm.city,lm.kind].filter(Boolean))].join(' · '))+'</span>'+'<span>观察重点　'+E(lm.focus)+'</span>':'');
     for(const mode of modes){
       const list=brands.map(b=>D.comp.samples[lm.id+'_'+b+'_'+mode]);
       const note=D.comp.notes[lm.id]?.[mode==='日间'?0:1];
       if(modes.length>1)html+='<div class="mode-line"><h4>'+mode+'</h4></div>';
       html+='<div class="screen-grid">'+list.map((s,i)=>s?sampleCard(s):pendingCard(lm,brands[i],mode)).join('')+'</div>';
       if(note)html+='<p class="observation"><strong>画面观察　</strong>'+E(note)+'</p>';
     }
   }
 }else{
   html='<p class="picks-intro">从国内外两份榜单中选取有明确建筑细节的截图，比较轮廓、主次、配色和夜间照明。评价只针对当前画面，取景和标注遮挡也会影响判断。</p>';
   for(const mode of modes)for(const rating of ['好','差'])html+=pickRow(mode,rating);
 }
 pickSizes.disconnect();
 $$('.pick-rail',area).forEach(rail=>rail.releaseRail?.());
 $$('img[data-img]',area).forEach(img=>imgObserver.unobserve(img));
 area.innerHTML=html;hydrate(area);
 if(!compare)setupPickRows(area);
}
$$('[data-scope-pick]').forEach(b=>b.onclick=()=>{comp.scope=b.dataset.scopePick;renderComp();});
function filterLandmarks(){
 const q=searchLandmarks.value.trim().toLowerCase();
 comp.list=D.comp.landmarks.filter(l=>l.region===comp.region&&(!q||(/^\d+$/.test(q)?l.rank===Number(q):[l.name,l.en,l.country,l.city,l.kind,l.area,l.alias].join(' ').toLowerCase().includes(q))));
 const selected=comp.selected[comp.region];
 landmarkMenu.replaceChildren(...comp.list.map(l=>new Option(l.rank+' · '+l.name,l.id)));
 landmarkMenu.disabled=!comp.list.length;
 if(comp.list.some(l=>l.id===selected))landmarkMenu.value=selected;
 renderComp();
}
function resetLandmarks(){searchLandmarks.value='';filterLandmarks();}
searchLandmarks.oninput=filterLandmarks;
searchLandmarks.onkeydown=e=>{
 if(!e.isComposing&&(e.key==='Escape'||(e.key==='Enter'&&comp.list.length))){
  e.preventDefault();resetLandmarks();if(e.key==='Enter')landmarkMenu.focus({preventScroll:true});
 }
};
$$('[data-comp-region]').forEach(b=>b.onclick=event=>{
 comp.region=b.dataset.compRegion;
 
 resetLandmarks();
 if(event.isTrusted&&comp.view==='compare'&&landmarkMenu.showPicker){
   try{landmarkMenu.showPicker();}catch{landmarkMenu.focus({preventScroll:true});}
 }
});
$$('[data-comp-view]').forEach(b=>b.onclick=()=>{comp.view=b.dataset.compView;renderComp();});
$$('[data-comp-mode]').forEach(b=>b.onclick=()=>{comp.mode=b.dataset.compMode;renderComp();});
$('#comp-excluded').onchange=e=>{comp.excluded=e.target.checked;renderComp();};
landmarkMenu.onchange=renderComp;
function bindSteps(menu,prev,next){
 const step=delta=>{
  if(menu.length<2||menu.disabled)return;
  menu.selectedIndex=(menu.selectedIndex+delta+menu.length)%menu.length;
  menu.dispatchEvent(new Event('change',{bubbles:true}));
 };
 prev.onclick=()=>step(-1);next.onclick=()=>step(1);
}
bindSteps(landmarkMenu,$('#landmark-prev'),$('#landmark-next'));
resetLandmarks();



$$('[data-effect-mode]').filter(b=>b.tagName==='BUTTON').forEach(b=>b.onclick=()=>{$$('[data-effect-mode]').forEach(x=>{if(x.tagName==='BUTTON')x.setAttribute('aria-pressed',String(x===b));else x.hidden=b.dataset.effectMode!=='both'&&x.dataset.effectMode!==b.dataset.effectMode;});});

function setOriginalComparison(show){

 $$('.effect-grid>figure').forEach(figure=>{

  const mode=figure.closest('[data-effect-mode]').dataset.effectMode;

  const key=show?'style_原图_'+mode:figure.dataset.effectAsset;

  const title=figure.dataset.effectTitle+' · '+mode+(show?' · 原地图':'');

  const note=show?'百度地图原始截图；取消“与原地图对照”可恢复方案效果。':'悉尼歌剧院 · 地图效果图';

  const button=figure.querySelector('.effect-photo'),img=button.querySelector('img');

  button.dataset.photo=key;button.dataset.title=title;button.dataset.note=note;button.setAttribute('aria-label','放大：'+title);

  img.onload=()=>img.classList.add('loaded');

  img.dataset.img=key;img.alt=title;img.src=imageURL(key);

  if(img.complete&&img.naturalWidth)img.classList.add('loaded');

  const asset=P.blobs[P.map[key]];img.width=asset.width;img.height=asset.height;

  

  

 });

}

$('#show-original').onchange=e=>setOriginalComparison(e.target.checked);



// Shared controls keep both proposals on the same scene and time of day.
const proposalState={scene:'opera',mode:reportPeriod(),original:false};
function renderProposals(){
 const scene=D.proposalScenes.find(s=>s.id===proposalState.scene);
 $('#proposal-site').value=scene.id;
 selectButtons('[data-proposal-time]','proposalTime',proposalState.mode);
 $('#proposal-original-label').textContent='查看'+scene.originalLabel;
 $('#proposal-scene-note').textContent=proposalState.original?scene.originalNote:scene.note;
 const modes=proposalState.mode==='both'?['day','night']:[proposalState.mode];
 D.proposalPlans.forEach((plan,i)=>{
  const target=document.querySelector('#'+plan.id+' .proposal-media'),variant=i===0?'hard':'soft';
  // Stop observing removed nodes when switching repeatedly.
  $$('img',target).forEach(img=>imgObserver.unobserve(img));
  target.dataset.format=scene.format;
  target.innerHTML=modes.map(mode=>{
   const time=mode==='day'?'日间':'夜间',key=proposalState.original?scene.originals[mode]:scene.variants[variant][mode];
   const title=scene.label+' · '+plan.name+' · '+time+(proposalState.original?' · '+scene.originalLabel:'');
   const asset=P.blobs[P.map[key]],size=asset?asset.width+' × '+asset.height:'';
   const note=proposalState.original?scene.originalNote:'AI 生成的方向示意，非最终模型或引擎实测。'+scene.note;
   return `<figure class="proposal-reference" data-proposal-image-mode="${mode}"><div class="proposal-image-heading"><h5>${time}${proposalState.original?' · '+E(scene.originalLabel):'效果'}</h5><button class="text-link" data-download="${E(key)}" data-filename="${E(title)}">下载原图</button></div>${photo(key,title,'proposal-'+scene.id+'-'+mode,note)}<figcaption>${E(size)} · ${proposalState.original?E(scene.originalLabel):'方案示意'}</figcaption></figure>`;
  }).join('');
  hydrate(target);
 });
 $('#proposal-status').textContent=scene.label+' · '+(proposalState.mode==='both'?'日夜对照':proposalState.mode==='day'?'日间':'夜间')+' · '+(proposalState.original?scene.originalLabel:'两套方案');
}
const sceneMenu=$('#proposal-site');
sceneMenu.replaceChildren(...D.proposalScenes.map(s=>new Option(s.label,s.id)));
sceneMenu.onchange=()=>{proposalState.scene=sceneMenu.value;renderProposals();};
bindSteps(sceneMenu,$('#proposal-prev'),$('#proposal-next'));
$$('[data-proposal-time]').forEach(b=>b.onclick=()=>{proposalState.mode=b.dataset.proposalTime;renderProposals();});
$('#proposal-original').onchange=e=>{proposalState.original=e.target.checked;renderProposals();};
renderProposals();

// Overview groups by style; the detail panel compares one landmark.
let caseMode=reportPeriod(),selectedCase=null,caseOpener=null;
const caseStyleName=v=>v==='hard'?'硬朗':'圆润';
function renderCaseDetail(){
 const target=$('#case-detail');
 $$('img',target).forEach(img=>imgObserver.unobserve(img));
 target.hidden=!selectedCase;
 if(!selectedCase){target.innerHTML='';return;}
 const c=D.caseStudies.find(c=>c.id===selectedCase),time=caseMode==='day'?'日间':'夜间';
 target.innerHTML=`<div class="case-detail-top"><div><span class="label">单案例对比 · ${time}</span><h4 id="case-detail-title" tabindex="-1">${E(c.name)}</h4></div><button class="btn" data-case-close>收起对比 ↑</button></div><div class="toolbar"><div class="case-picker"><label for="case-detail-select">切换案例</label><div class="case-picker-controls"><button type="button" class="btn arrow-btn" id="case-prev" aria-label="上一个案例" title="上一个案例">←</button><select id="case-detail-select">${D.caseStudies.map(x=>`<option value="${x.id}" ${x.id===c.id?'selected':''}>${E(x.name)}</option>`).join('')}</select><button type="button" class="btn arrow-btn" id="case-next" aria-label="下一个案例" title="下一个案例">→</button><span class="picker-count">${D.caseStudies.indexOf(c)+1} / ${D.caseStudies.length}</span></div></div><div class="seg" role="group" aria-label="对比时间">${['day','night'].map(m=>`<button data-case-detail-time="${m}" aria-pressed="${m===caseMode}">${m==='day'?'日间':'夜间'}</button>`).join('')}</div><a href="${E(c.source)}" target="_blank" rel="noopener noreferrer">地标资料 ↗</a></div><p class="small">${E(c.type)} · 观察重点：${E(c.focus)}</p><div class="case-pair">${['hard','soft'].map(variant=>{
  const key=`case_${c.id}_${variant}_${caseMode}`,title=c.name+' · '+caseStyleName(variant)+' · '+time,a=P.blobs[P.map[key]];
  return `<article><h5>${caseStyleName(variant)}</h5><figure class="case-figure"><div class="proposal-image-heading"><span>${time}</span><button class="text-link" data-download="${key}" data-filename="${E(title)}">下载原图</button></div>${photo(key,title,'case-detail','风格方向示意。观察重点：'+c.focus)}<figcaption>${a.width} × ${a.height} · 方案效果图</figcaption></figure></article>`;
 }).join('')}</div>`;
 const picker = $('#case-detail-select');
 function chooseCase(id, focusSelector) {
  selectedCase = id;
  renderCaseStudies();
  const nextFocus = $(focusSelector);
  (nextFocus.disabled ? $('#case-detail-select') : nextFocus).focus({preventScroll:true});
 }
 picker.onchange = () => chooseCase(picker.value, '#case-detail-select');
 for (const [selector, step] of [['#case-prev', -1], ['#case-next', 1]]) {
  const neighbor = D.caseStudies[(picker.selectedIndex+step+picker.length)%picker.length];
  const button = $(selector);
  button.disabled = !neighbor;
  if (neighbor) button.onclick = () => chooseCase(neighbor.id, selector);
 }
 hydrate(target);
}
function renderCaseStudies(){
 const target=$('#case-overview');
 target.dataset.time=caseMode;
 $$('img',target).forEach(img=>imgObserver.unobserve(img));
 selectButtons('[data-case-time]','caseTime',caseMode);
 target.innerHTML=['hard','soft'].map((variant,i)=>`<section class="case-style-row" aria-labelledby="case-style-${variant}"><div class="case-row-heading"><h4 id="case-style-${variant}">${caseStyleName(variant)}</h4><span class="small">${caseMode==='day'?'日间':'夜间'}</span></div><div class="case-matrix-row">${D.caseStudies.map((c,index)=>{
  const key=`case_${c.id}_${variant}_${caseMode}`;
  return `<button class="case-tile" data-case-open="${c.id}" data-variant="${variant}" aria-controls="case-detail" aria-expanded="${selectedCase===c.id}" aria-label="对比${E(c.name)}的硬朗与圆润"><span class="case-thumb"><img data-img="${key}" alt="${E(c.name)} · ${caseStyleName(variant)} · ${caseMode==='day'?'日间':'夜间'}" loading="lazy" decoding="async"></span><span class="case-tile-caption">${E(c.name)}</span></button>`;
 }).join('')}</div></section>`).join('');
 hydrate(target);
 renderCaseDetail();
}
$('#case-gallery').innerHTML='<div id="case-overview"></div><section id="case-detail" hidden aria-labelledby="case-detail-title"></section>';
$('#case-gallery').addEventListener('click',e=>{
 const open=e.target.closest('[data-case-open]'),close=e.target.closest('[data-case-close]'),time=e.target.closest('[data-case-detail-time]');
 if(open){selectedCase=open.dataset.caseOpen;caseOpener={id:selectedCase,variant:open.dataset.variant};renderCaseStudies();$('#case-detail-title').focus({preventScroll:true});$('#case-detail').scrollIntoView({block:'start',behavior:'auto'});}
 if(close){selectedCase=null;renderCaseStudies();document.querySelector(`[data-case-open="${caseOpener?.id}"][data-variant="${caseOpener?.variant}"]`)?.focus();}
 if(time){caseMode=time.dataset.caseDetailTime;renderCaseStudies();document.querySelector(`[data-case-detail-time="${caseMode}"]`)?.focus({preventScroll:true});}
});
$$('[data-case-time]').forEach(b=>b.onclick=()=>{caseMode=b.dataset.caseTime;renderCaseStudies();});
renderCaseStudies();

let page=0,filtered=D.records;const pageSize=15;

function renderRecords(reset=false){if(reset)page=0;const q=$('#record-search').value.trim().toLocaleLowerCase(),theme=$('#record-theme').value;filtered=D.records.filter(r=>(!theme||r.themeName===theme)&&(!q||[r.id,r.summary,r.quote,r.product,r.title,r.platform].join(' ').toLocaleLowerCase().includes(q)));let pages=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.min(page,pages-1);$('#record-status').textContent=`筛选结果 ${filtered.length} 条 / 全部 ${D.records.length} 条`;

$('#records').innerHTML=filtered.length?filtered.slice(page*pageSize,(page+1)*pageSize).map(r=>`<article class="record"><h4>${E(r.id)} · ${E(r.themeName)} · ${E(r.product)}</h4><p class="small">${E(r.platform)} · ${E(r.date)} · ${E(r.stance)} · ${E(r.kind)}</p><p>${E(r.summary)}</p><details><summary>引文与出处</summary><p>原记录引文：${E(r.quote)}</p><p class="small">${E(r.note)}</p><p class="small">${E(r.author)} · ${external(r.url,r.title||'原帖来源')}</p></details></article>`).join(''):'<p class="empty">没有匹配的记录，请换一个关键词或主题。</p>';$('#records-page').textContent=`${page+1} / ${pages}`;$('#records-prev').disabled=page===0;$('#records-next').disabled=page>=pages-1;}

$('#record-search').oninput=()=>renderRecords(true);$('#record-theme').onchange=()=>renderRecords(true);$('#records-prev').onclick=()=>{page--;renderRecords();$('#record-status').scrollIntoView({block:'start'});};$('#records-next').onclick=()=>{page++;renderRecords();$('#record-status').scrollIntoView({block:'start'});};renderRecords();

$('#export-csv').onclick=()=>{const fields=['id','themeName','stance','product','platform','date','summary','quote','title','url','note'];const cell=x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';const text='\ufeff'+[fields,...D.records.map(r=>fields.map(f=>r[f]))].map(r=>r.map(cell).join(',')).join('\r\n');const u=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='地标精模_公开发言明细_215条.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};

const mobileMenu = matchMedia('(max-width:850px)');
const sidebarState = {desktop:true, mobile:false, presentation:true};
const sidebarPrefs = 'landmark-report.toc.';
for (const mode of ['desktop', 'mobile']) {
 try {
  const saved = localStorage.getItem(sidebarPrefs + mode);
  if (saved === 'open' || saved === 'closed') sidebarState[mode] = saved === 'open';
 } catch {}
}
function sidebarContext() {
 if (document.documentElement.classList.contains('presenting')) return 'presentation';
 return mobileMenu.matches ? 'mobile' : 'desktop';
}
function syncSidebar() {
 const context = sidebarContext();
 const open = sidebarState[context];
 const drawerOpen = mobileMenu.matches && open;
 const sidebar = $('#sidebar');
 sidebar.hidden = !open;
 sidebar.inert = !open;
 sidebar.classList.toggle('open', drawerOpen);
 $('#veil').classList.toggle('open', drawerOpen);
 document.documentElement.classList.toggle('toc-collapsed', !open);
 $('#toc-expand').hidden = open || context === 'mobile';
 const menu = $('#menu');
 const action = open ? '收起' : '展开';
 for (const button of [menu, $('#toc-collapse'), $('#toc-expand')]) button.setAttribute('aria-expanded', String(open));
 menu.setAttribute('aria-label', action + '章节目录');
 menu.title = action + '章节目录';
 const icon = menu.querySelector('.ui-icon'), label = menu.querySelector('.ui-label');
 if (label.textContent !== action) {
  label.textContent = action;
  icon.querySelector('path').setAttribute('d', open ? 'M12 4.5 6.5 10l5.5 5.5' : 'M8 4.5 13.5 10 8 15.5');
  if (open) menu.prepend(icon); else menu.append(icon);
 }
 $('#main').inert = drawerOpen;
 $('.page-jump').inert = drawerOpen;
}
function setMenu(open) {
 const context = sidebarContext();
 sidebarState[context] = open;
 if (context !== 'presentation') {
  try { localStorage.setItem(sidebarPrefs + context, open ? 'open' : 'closed'); } catch {}
 }
 syncSidebar();
 if (open) $('#toc-collapse').focus({preventScroll:true});
 else (sidebarContext() === 'mobile' ? $('#menu') : $('#toc-expand')).focus({preventScroll:true});
}
$('#toc-collapse').onclick = () => setMenu(false);
$('#toc-expand').onclick = () => setMenu(true);
mobileMenu.addEventListener('change', syncSidebar);
syncSidebar();
const presentationRoot = document.documentElement;
const presentButton = document.querySelector('#present');
const exitTools = document.querySelector('#present-tools');
const notice = document.querySelector('#present-notice');
function applyPresentation(active) {
 if (presentationRoot.classList.contains('presenting') === active) return;
 const main = document.querySelector('#main');
 const headerHeight = document.querySelector('.topbar').getBoundingClientRect().height;
 const rect = main.getBoundingClientRect();
 const target = document.elementFromPoint(rect.left + rect.width * 0.42, headerHeight + 36);
 const anchor = target && main.contains(target) ? target.closest('figure,article,section,p,h1,h2,h3,h4,table,button') : null;
 const offset = anchor && scrollY > 0 ? anchor.getBoundingClientRect().top - headerHeight : null;
 if (active) sidebarState.presentation = true;
 presentationRoot.classList.toggle('presenting',active);
 presentButton.setAttribute('aria-pressed',String(active));
 syncSidebar();
 exitTools.hidden = !active;
 notice.hidden = true;
 if (offset !== null) {
  const newHeaderHeight = document.querySelector('.topbar').getBoundingClientRect().height;
  window.scrollBy({top:anchor.getBoundingClientRect().top - newHeaderHeight - offset,behavior:'instant'});
 }
 if (active) {
  main.tabIndex = -1;
  (main.inert ? $('#toc-collapse') : main).focus({preventScroll:true});
 } else {
  presentButton.focus({preventScroll:true});
 }
}
presentButton.addEventListener('click', async () => {
 try {
  await presentationRoot.requestFullscreen({navigationUI:'hide'});
 } catch {
  applyPresentation(true);
  notice.textContent = '已进入正文模式。可按 F11 隐藏浏览器工具栏。';
  notice.hidden = false;
  setTimeout(()=>{notice.hidden=true},6000);
 }
});
// Chrome normally handles Escape before the page. Reserve just this key in fullscreen.
async function capturePresentationEscape() {
 try {
  await navigator.keyboard.lock(['Escape']);
 } catch {
  if (document.fullscreenElement !== presentationRoot) return;
  notice.textContent = '浏览器未启用 Esc 接管。看图时请点 × 关图，以保持全屏。';
  notice.hidden = false;
  setTimeout(() => { notice.hidden = true; }, 6000);
 }
}
dialog.addEventListener('cancel',event=>{
 event.preventDefault();
 dialog.close();
});
document.addEventListener('fullscreenchange',()=>{
 const active = document.fullscreenElement === presentationRoot;
 if (active) {
  applyPresentation(true);
  capturePresentationEscape();
 } else {
  navigator.keyboard?.unlock?.();
  if (dialog.open) dialog.close();
  applyPresentation(false);
 }
});
function exitPresentation(){
 if (document.fullscreenElement === presentationRoot) {
  document.exitFullscreen().catch(()=>applyPresentation(document.fullscreenElement === presentationRoot));
 } else {
  applyPresentation(false);
 }
}
document.querySelector('#present-exit').addEventListener('click',exitPresentation);
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 if(!dialog.open && !presentationRoot.classList.contains('presenting'))return;
 event.preventDefault();
 event.stopImmediatePropagation();
 if(event.repeat)return;
 if(dialog.open){dialog.close();return;}
 exitPresentation();
},true);



function jumpPage(bottom){window.scrollTo({top:bottom?document.documentElement.scrollHeight:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}

const jumpTop = $('#jump-top'), jumpBottom = $('#jump-bottom');
let jumpFrame = 0;
function refreshJumpState() {
 jumpFrame = 0;
 const bottom = document.documentElement.scrollHeight - window.innerHeight;
 jumpTop.setAttribute('aria-disabled', String(window.scrollY <= 1));
 jumpBottom.setAttribute('aria-disabled', String(window.scrollY >= bottom - 1));
}
function queueJumpState() {
 if (!jumpFrame) jumpFrame = requestAnimationFrame(refreshJumpState);
}
window.addEventListener('scroll', queueJumpState, {passive:true});
window.addEventListener('resize', queueJumpState);
new ResizeObserver(queueJumpState).observe(document.body);
refreshJumpState();
jumpTop.onclick = () => { if (jumpTop.getAttribute('aria-disabled') !== 'true') jumpPage(false); };
jumpBottom.onclick = () => { if (jumpBottom.getAttribute('aria-disabled') !== 'true') jumpPage(true); };

$('#menu').onclick=()=>setMenu(!sidebarState[sidebarContext()]);$('#veil').onclick=()=>setMenu(false);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open&&!presentationRoot.classList.contains('presenting')&&$('#sidebar').classList.contains('open')){setMenu(false);$('#menu').focus();}});

function revealHash(hash){if(!hash||hash==='#')return;let el=document.getElementById(decodeURIComponent(hash.slice(1)));if(!el)return;let p=el.parentElement;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement;}if(el.tagName==='DETAILS')el.open=true;if(el.id==='competitors')el.querySelector('details').open=true;
 if(el.id==='comp-picks'){if(comp.view!=='picks')el.click();return $('#competitors');}if(el.classList.contains('appendix-section'))el.querySelector('.appendix-toggle').open=true;return el;}

document.addEventListener('click',e=>{let a=e.target.closest('a[href^="#"]');if(!a)return;const h=a.getAttribute('href'),el=revealHash(h);if(el){if(mobileMenu.matches && sidebarState[sidebarContext()])setMenu(false);e.preventDefault();history.pushState(null,'',h);el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});if(a.closest('.sidebar')){el.setAttribute('tabindex','-1');el.focus({preventScroll:true});}}});

window.addEventListener('hashchange',()=>{let e=revealHash(location.hash);e?.scrollIntoView({block:'start'});});

const tocTargets = $$('.toc a').map(a => ({a, el: document.getElementById(a.hash.slice(1))}));
let tick = false;
function updateToc() {
 const threshold = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 3;
 let active = null, best = -Infinity;
 for (const target of tocTargets) {
  const top = target.el.getBoundingClientRect().top;
  if (top > threshold) continue;
  if (top > best + 1 || (Math.abs(top - best) <= 1 && target.a.hash === location.hash)) {
   active = target;
   best = top;
  }
 }
 if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2 && !tocTargets.some(t=>t.a.hash===location.hash && t.el.getBoundingClientRect().top>=0)) active = tocTargets.at(-1);
 for (const target of tocTargets) {
  if (target === active) target.a.setAttribute('aria-current', 'location');
  else target.a.removeAttribute('aria-current');
 }
 tick = false;
}
function scheduleToc() {
 if (!tick) { tick = true; requestAnimationFrame(updateToc); }
}
window.addEventListener('scroll', scheduleToc, {passive:true});
window.addEventListener('resize', scheduleToc);
document.querySelector('.toc').addEventListener('click', scheduleToc);

$('#print').onclick=()=>window.print();let printState=[],printTheme='light';window.addEventListener('beforeprint',()=>{printTheme=document.documentElement.dataset.theme;applyTheme('light',false);printState=$$('details[open]').map(x=>x);$$('details').filter(x=>!['source-index','record-index'].includes(x.id)).forEach(x=>x.open=true);$$('img[data-img]').forEach(loadImage);});window.addEventListener('afterprint',()=>{applyTheme(printTheme,false);$$('details').forEach(x=>x.open=printState.includes(x));});

// The study uses the report's existing viewer, embedded image store and print support.
{
 const study=D.visualStudy;
 const styleNames={"paper": "纸艺风", "cast": "粘土风", "wood": "木雕风", "brick": "积木风", "poly": "Low Poly", "toon": "卡通风", "white": "毛玻璃", "flat": "三渲二", "fidelity": "高保真", "mini": "微缩风"};
 const caseNames={swfc:'上海环球金融中心',temple:'天坛祈年殿',dax:'北京大兴国际机场',gug:'纽约古根海姆博物馆',statue:'自由女神像'};
 const contexts={model:'单体',nav:'导航'};
 const caseIds=Object.keys(caseNames),styles=Object.keys(styleNames);

 const state={period:reportPeriod(),view:'model',site:'temple',kind:'all',page:0};
 const slot=id=>document.getElementById(id);
 const tile=(key,label,group,note='')=>photo(key,label,group,note,'vs-photo').replace('data-img="'+key+'"','data-img="'+(key.endsWith('-model')?'thumb-'+key.slice(0,-6):key)+'"');
 function renderLibrary(){
  const rows=study.refs.filter(x=>state.kind==='all'||x.k===state.kind);
  const pages=Math.ceil(rows.length/12);state.page=Math.max(0,Math.min(pages-1,state.page));
  slot('vs-ref-page').textContent=(state.page+1)+' / '+pages+' 页 · '+rows.length+' 张';
  slot('vs-ref-prev').disabled=state.page===0;slot('vs-ref-next').disabled=state.page>=pages-1;
  slot('vs-refs').innerHTML=rows.slice(state.page*12,state.page*12+12).map(x=>'<figure>'+tile(x.id,x.id+' · '+x.title,'study-lib',x.note)+'<figcaption><small>'+x.id+' · '+styleNames[x.k]+'</small><b>'+E(x.title)+'</b>'+(x.url?external(x.url,x.author+' ↗'):'<span>用户参考板 · 作者未核</span>')+'</figcaption></figure>').join('');
  hydrate(slot('vs-refs'));
 }
 slot('vs-kind').onchange=e=>{state.kind=e.target.value;state.page=0;renderLibrary()};
 slot('vs-ref-next').onclick=()=>{state.page++;renderLibrary()};slot('vs-ref-prev').onclick=()=>{state.page--;renderLibrary()};
 const panel=(k,c,v)=>[k,c,state.period,v].join('-');
 function renderCompare(){
  const t=state.period==='day'?'日间':'夜间', v=state.view;
  document.querySelectorAll('[data-vs-period]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vsPeriod===state.period)));
  document.querySelectorAll('[data-vs-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vsView===v)));
  slot('vs-site').value=state.site;

  slot('vs-detail-title').textContent=caseNames[state.site]+' · '+contexts[v]+' · '+t;
  slot('vs-detail').innerHTML=styles.map(k=>'<figure>'+tile(panel(k,state.site,v),styleNames[k]+' · '+caseNames[state.site]+' · '+t+' · '+contexts[v],'study-detail')+'<figcaption><b>'+styleNames[k]+'</b></figcaption></figure>').join('');
  slot('vs-detail').dataset.scene=v;
  slot('vs-overview').innerHTML=styles.map(k=>'<div class="vs-row"><h4>'+styleNames[k]+'</h4><div class="vs-five">'+caseIds.map(c=>'<button type="button" data-vs-case="'+c+'" aria-label="查看'+caseNames[c]+'十种风格对照"><img loading="lazy" alt="'+caseNames[c]+'" data-img="'+('thumb-'+[k,c,state.period].join('-'))+'"><span>'+caseNames[c]+'</span></button>').join('')+'</div></div>').join('');
  hydrate(slot('vs-detail'));hydrate(slot('vs-overview'));
 }
 slot('vs-controls').onclick=e=>{const v=e.target.closest('[data-vs-view]'),p=e.target.closest('[data-vs-period]');if(v)state.view=v.dataset.vsView;if(p)state.period=p.dataset.vsPeriod;if(v||p)renderCompare()};
 slot('vs-site').onchange=e=>{state.site=e.target.value;renderCompare()};
 function step(d){state.site=caseIds[(caseIds.indexOf(state.site)+d+caseIds.length)%caseIds.length];renderCompare()}
 slot('vs-prev').onclick=()=>step(-1);slot('vs-next').onclick=()=>step(1);
 slot('vs-overview').onclick=e=>{const b=e.target.closest('[data-vs-case]');if(b){state.site=b.dataset.vsCase;renderCompare();slot('vs-controls').scrollIntoView({block:'start'});slot('vs-site').focus({preventScroll:true})}};
 
 const bsite=slot('bench-site'),benchMode=slot('bench-period');
 const modelIds={swfc:'swfc',temple:'temple',statue:'liberty',gug:'guggenheim',dax:'daxing'};
const pairSite=slot('pair-site');
 const pairNotes={"empire": {"hard": ["竖向石肋之间保留较细的窗格，塔身退台、塔冠和台基以直角收边，哑光立面靠朝向区分明暗。", "对照裙房与下部退台上的外照光，小范围亮斑各自收住，周围保留暗面。"], "soft": ["保留塔身原有的窗列分组与逐级退台，组内细窗格归并成蓝灰色窗带。塔肩、窗洞和台基的圆角带出柔和高光。", "对照裙房与下部退台上的外照光，亮区沿相邻表面展开，向暗处逐渐过渡。"]}, "gug": {"hard": ["斜前方可同时看到螺旋主馆、入口和后方附馆。深色窗带嵌在硬边檐口之间。", "螺旋窗带透出暖光，后墙凹角、正面弧形基座和右侧转角以局部光斑交代体量。"], "soft": ["同一机位下，深色窗带沿米白色曲面连续展开，外挑檐缘更圆润。", "螺旋窗带与硬朗沿用同一套暖窗照明，后墙凹角、正面基座和右侧转角以宽幅柔光过渡。"]}, "swfc": {"hard": ["斜切塔身连接梯形通孔，连续幕墙按较细的窗带分组，洞口和塔肩以哑光硬边收住。", "对照塔脚上的外照光，小范围亮斑各自收住，周围保留暗面。"], "soft": ["保留相同的斜切面和塔冠通孔，合并重复窗带，洞口与塔身转角略微倒圆。", "对照塔脚上的外照光，亮区沿相邻表面展开，向暗处逐渐过渡。"]}, "temple": {"hard": ["三重曲檐下保留斗拱、梁枋与门窗层次，瓦垄和栏柱清楚可见，檐口以硬边收住。", "对照石台基上的外照光，小范围亮斑各自收住，周围保留暗面。"], "soft": ["保留三层圆台，逐圈归并望柱和栏板，檐口倒圆。", "对照石台基上的外照光，亮区沿相邻表面展开，向暗处逐渐过渡。"]}, "dax": {"hard": ["各翼沿原方向伸展，檐口利落，指廊边缘保留分段。", "对照大厅与指廊交接处上的外照光，小范围亮斑各自收住，周围保留暗面。"], "soft": ["沿用同一翼展，翼端与檐口连续倒圆，屋面细节并入较大的体块。", "对照大厅与指廊交接处上的外照光，亮区沿相邻表面展开，向暗处逐渐过渡。"]}, "statue": {"hard": ["书板、衣褶脊线与石台檐口保留清楚的折边。", "对照雕像的石座上的外照光，小范围亮斑各自收住，周围保留暗面。"], "soft": ["保留衣褶、台阶和基座开口，石台大面归为素面，边缘倒圆。", "暖色柔光从脚部沿衣褶照到面部、冠冕和举炬手臂，背光处保留铜绿色。"]}};
 let pairTime=reportPeriod();
 const detailView={
   empire:[['塔身窗组', 0.5, 0.52, 4.4, '密排窗格', '竖向宽窗带'],
     ['塔肩退台', 0.5, 0.35, 4.2, '退台折线', '转角柔边'],
     ['台基外照', 0.5, 0.81, 3.5, '分开的窄光斑', '连成一片的柔光'],
     ['塔身亮窗', 0.5, 0.51, 4.1, '小窗成排点亮', '宽窗分组点亮']],
   swfc:[['塔冠通孔', 0.5, 0.2, 3.6, '', ''],
     ['斜切立面', 0.5, 0.55, 4.0, '密排幕墙细线', '较疏的幕墙横线'],
     ['塔脚外照', 0.5, 0.79, 2.8, '墙脚窄光区', '墙面宽光区'],
     ['幕墙亮窗', 0.5, 0.47, 3.3, '', '']],
   gug:[['顶层与宽檐', 0.49, 0.38, 1.8, '檐口折边', '檐口圆边'],
     ['曲面檐缘', 0.63, 0.52, 2.7, '檐缘明暗分界', '檐缘柔和亮边'],
     ['基座外照', 0.55, 0.77, 1.9, '墙脚局部光斑', '沿弧墙铺开的柔光'],
     ['螺旋窗带', 0.62, 0.49, 2.5, '', '']],
   dax:[['航站楼翼展', 0.5, 0.48, 1.7, '屋面折线', '屋面渐变柔光'],
     ['指廊檐缘', 0.55, 0.65, 2.4, '檐口直边', '檐口柔和亮边'],
     ['指廊外照', 0.44, 0.68, 2.3, '端部窗光', '沿指廊延伸的柔光'],
     ['中心区受光', 0.49, 0.53, 2.3, '檐下亮窗', '檐下成片暖光']],
   statue:[['头冠与举炬', 0.48, 0.103, 2.2, '', ''],
     ['衣褶与台座', 0.5, 0.47, 3.2, '台座多层凸线', '台座平整宽面'],
     ['雕像受光', 0.48, 0.33, 2.1, '衣褶冷色阴影', '袍身暖光'],
     ['台座亮窗', 0.48, 0.59, 3.5, '窗间石面分缝', '窗间整块石面']]
 };
 let detailIndex=0;
 function drawPairDetail(){
   const site=pairSite.value,night=pairTime==='night',options=detailView[site].slice(night?2:0,night?4:2);
   const region=slot('model-crop-grid'),controls=slot('model-crop-tools');
   for(const b of controls.querySelectorAll('[data-crop]')){
     const i=Number(b.dataset.crop);
     b.textContent=options[i][0];b.setAttribute('aria-pressed',String(i===detailIndex));
   }
   const [focus,x,y,scale,hardNote,softNote]=options[detailIndex],group='crop-'+site+'-'+pairTime+'-'+detailIndex;
   region.innerHTML=['hard','soft'].map(k=>{
     const key=['style-relit',site,k,pairTime].join('-'),label=k==='hard'?'硬朗':'圆润';
     const caption=pairSite.selectedOptions[0].textContent+' · '+label+' · '+focus;
     return '<figure style="--detail-scale:'+(scale*100)+'%;--detail-x:'+(-x*100)+'%;--detail-y:'+(-y*100)+'%">'+photo(key,caption,group,'','model-detail-frame')+(hardNote?'<figcaption>'+(k==='hard'?hardNote:softNote)+'</figcaption>':'')+'</figure>';
   }).join('');
   hydrate(region);
 }
 slot('model-crop-tools').addEventListener('click',e=>{const b=e.target.closest('[data-crop]');if(b){detailIndex=Number(b.dataset.crop);drawPairDetail();}});
 
 function drawPair(){
  const site=pairSite.value,night=pairTime==='night',mode=night?'夜间':'日间',title=pairSite.selectedOptions[0].textContent,grid=slot('style-pairs');
  for(const b of document.querySelectorAll('[data-pair-period]')){
   const active=b.dataset.pairPeriod===pairTime;b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active);
  }
  grid.innerHTML=['hard','soft'].map(k=>{
   const label=k==='hard'?'硬朗':'圆润',note=pairNotes[site][k][night?1:0];
   return '<figure><figcaption><strong>'+label+'</strong></figcaption>'+photo(['style-relit',site,k,pairTime].join('-'),title+' · '+label+' · '+mode,'pair-'+site+'-'+pairTime,note,'pair-photo')+'</figure>';
  }).join('');
  hydrate(grid);detailIndex=0;drawPairDetail();
 }
 pairSite.onchange=drawPair;
 function stepPair(delta){pairSite.selectedIndex=(pairSite.selectedIndex+delta+pairSite.length)%pairSite.length;drawPair()}
 slot('pair-prev').onclick=()=>stepPair(-1);slot('pair-next').onclick=()=>stepPair(1);
 document.querySelectorAll('[data-pair-period]').forEach(b=>b.onclick=()=>{pairTime=b.dataset.pairPeriod;drawPair()});drawPair();

function renderBench(){
 const key=bsite.value,t=benchMode.value,title=bsite.selectedOptions[0].textContent,mode=t==='day'?'日间':'夜间';
 const group='market-five-'+key+'-'+t;
const templeNotes={
  day:{apple:'浅色圆殿与台基依靠层叠体量区分，建筑本色较弱。',amap:'蓝顶、台阶和红色院墙可辨，前部台阶被祈年门遮住一部分。',tencent:'俯视画面保留了圆形台基和蓝色屋面，地点标记遮住了宝顶。',baidu:'蓝顶与浅色台基给出主体位置，邻近标注遮挡部分建筑。'},
  night:{apple:'深色外观下仍以体块为主，截图里未见独立建筑灯光。',amap:'台基和柱廊有暖色照明，蓝色屋面仍能辨认。',tencent:'屋檐和圆台呈分层体量，周围树木和标注也进入画面。',baidu:'建筑与底图一同变暗，截图中未见独立建筑照明。'}
 };
 const samples={
  empire:{
   day:['苹果和腾讯的窗带能看出塔身的竖向分组。高德和百度保留了米灰色退台与细窗格，腾讯画面里的地点标注覆盖了部分立面。','保留细长塔尖与逐级退台，把重复窗格并为蓝灰窗带。缩小后检查塔尖与背后楼群能否分开。'],
   night:['苹果把暖白光集中在塔冠，腾讯的上部退台呈冷白色。高德、百度的深色截图中未见独立建筑照明。','用少量暖窗和低位灯交代楼层与塔脚，深蓝灰色塔身保留完整剪影。']},
  temple:{
   day:['苹果样本主要靠浅色层叠体块交代祈年殿；高德把蓝顶、台阶和红色院墙放在同一视野。腾讯从上方呈现圆形台基，地点标记与宝顶重叠。','保留三重圆檐和蓝、朱两种识别色，把细碎瓦垄归并。先让人看见殿，再看见它所处的院落；回图时检查宝顶是否被图标遮住。'],
   night:['高德样本的台基和柱廊有暖色照明；苹果和百度的深色样本主要靠体块辨形。腾讯仍可看到屋檐分层，周围信息也较丰富。','保留冷色屋面剪影，用局部亮区交代殿身。这张试作的暖色集中在殿身下层，屋顶保持冷暗。']},
  swfc:{
   day:['苹果样本中塔身接近邻楼颜色，高德画面里有楼群和地点标记，腾讯用蓝色立面与幕墙分格突出塔身。百度这张为室内图，可比较位置，难以比较外立面。','先保住收分和顶部通孔，用较柔的塔肩连接两个立面。银蓝材质保留明暗分面，让人缩小后仍能读出这座塔的形。'],
   night:['苹果样本里塔顶开口对比较弱，高德塔身与深色楼群相接，腾讯的蓝色塔身与环境更容易分开。百度截图仍是室内图。','让冷色塔冠靠洞口内外的明暗分开，在立面留少量暖窗，脚部用低位光轻洗，回图时检查塔冠与背后楼群的分界。']},
  dax:{
   day:['苹果样本以浅蓝轮廓交代指廊，高德有蓝色选区和地点标记叠在屋面，腾讯用暖色航站楼分出各翼，百度取景只包括部分分支。','铜色屋顶作为整体识别色，柔化翼根但保住各指廊的方向。缩小时，先看到中央大厅如何连到各翼。'],
   night:['苹果仍可读出指廊走向，高德选区比屋面显眼，腾讯深色样本可辨大厅与指廊，百度只呈现部分分支。','控制翼端亮点，把重点放在中央大厅和主要连接处。检查夜景缩小后能否沿轮廓读出分支。']},
  gug:{
   day:['苹果和高德样本可辨圆形主馆和屋顶；腾讯与百度的截图里，街道或简化楼块占主导，单凭建筑外形较难确认馆址。','留下外挑的螺旋层和后方矩形附馆，用暖白实体墙与层间暗缝交代前后。圆润感来自墙面转折，入口与层间凹槽用较暗的实体面概括。'],
   night:['苹果的屋顶亮部提示主馆位置，高德仍能看到屋顶结构。腾讯与百度的深色样本中，位置比螺旋层级更容易辨认。','选择入口及一段弧墙作局部外照，其余层间靠暗缝延续；重点检查相邻楼层有无连成一圈亮带。']},
  statue:{
   day:['苹果样本的人物、石台和星形基座分层清楚，高德可见绿色人物与石色基座。腾讯人物及石台颜色较浅，百度样本更依靠举炬剪影。','铜绿留给人物，暖灰留给石台；保住火炬、头冠与抬臂间的空隙，只在衣褶和基座边缘做柔和转折。'],
   night:['苹果把暖光集中在石台正面，高德的人物和基座整体较暗，腾讯台基层级仍可读，百度主要靠举炬姿势辨认。','在冷环境里保住举炬轮廓，以一段基座外照托起人物。回图时核对火炬与背景是否分离，以及台基亮部是否抢过人物。']}
 };
 const [observation,decision]=samples[key][t];
 slot('sample-reading').innerHTML='<h4>'+E(title)+' · '+mode+'</h4><div><p><strong>四家截图里看到什么</strong>'+E(observation)+'</p><p><strong>我们的取舍与回图重点</strong>'+E(decision)+'</p></div>';

 const root=slot('vs-bench'),asset=key==='temple'?'case_temple_soft_'+t:['style-relit',key,'soft',t].join('-');
 const note=pairNotes[key].soft[t==='night'?1:0];
 const own='<figure class="our-case">'+photo(asset,'圆润 · '+title+' · '+mode,group,note,'vs-photo')+'<figcaption>圆润 · 本案</figcaption><p>'+E(note)+'</p></figure>';
 const brands=[['apple','苹果地图'],['amap','高德地图'],['tencent','腾讯地图'],['baidu','百度地图']];
 root.innerHTML=own+brands.map(([id,brand])=>{
  const lookup='capture-'+key+'-'+id+'-'+t;
  const empireSample=key==='empire'?D.comp.samples['INT03_'+brand.replace('地图','')+'_'+mode]:null;
  const full=empireSample?'comp_'+empireSample.key:study.captures[lookup];
  const preview=empireSample?full:'preview-'+lookup;
  return '<figure>'+photo(full,brand+' · '+title+' · '+mode,group,'项目实机采集 · 完整截图','vs-photo')
    .replace('data-img="'+E(full)+'"','data-img="'+E(preview)+'"')+'<figcaption>'+E(brand)+'</figcaption><p>'+E((key==="temple"?templeNotes[t][id]:null)|| (empireSample?empireSample.note.replace(/^[^；]+；/,''):study.captureNotes[lookup]))+'</p></figure>';
 }).join('');
 hydrate(root);
 
}
benchMode.value=reportPeriod();
 bsite.onchange=benchMode.onchange=renderBench;

 function benchStep(d){bsite.selectedIndex=(bsite.selectedIndex+d+bsite.length)%bsite.length;renderBench()}
 slot('bench-prev').onclick=()=>benchStep(-1);slot('bench-next').onclick=()=>benchStep(1);renderBench();
 document.querySelectorAll('[data-library]').forEach(button=>button.onclick=()=>{slot('vs-library-fold').open=true;state.kind=button.dataset.library;state.page=0;slot('vs-kind').value=state.kind;renderLibrary();slot('vs-library-fold').scrollIntoView({block:'start'});slot('vs-kind').focus({preventScroll:true})});

document.querySelectorAll('#style-axis .axis-point').forEach(dot=>dot.onclick=()=>{
 const chart=dot.closest('figure'), output=chart.querySelector('.axis-reading'), name=document.createElement('strong');
 chart.querySelectorAll('.axis-point').forEach(p=>p.setAttribute('aria-pressed',String(p===dot)));
 name.textContent=dot.dataset.name;output.replaceChildren(name,document.createTextNode('　'+dot.dataset.why));
});
 renderLibrary();renderCompare();
}



const streetTypes=[
 ['退台办公楼','裙房、主楼和屋顶退台逐级收窄。'],
 ['板式住宅','横向展开，以竖向楼梯间划分单元。'],
 ['双塔商务楼','双塔共用裙房，用高差区分主次。'],
 ['庭院展馆','围合中庭，让入口从两翼之间退入。'],
 ['大跨体育馆','突出宽檐和大跨度屋顶，合并竖向窗格。']
];
function showStreetTypes(period){
  const root=$('#ordinary-method'),list=root.querySelector('.street-types');
  if(list.dataset.period===period)return;
  list.dataset.period=period;
  for(const el of root.querySelectorAll('[data-street-time]'))el.setAttribute('aria-pressed',String(period===el.dataset.streetTime));
  for(const img of list.querySelectorAll('img'))imgObserver.unobserve(img);
  list.innerHTML=streetTypes.map(([name,note],i)=>'<figure>'+photo('street-type-'+i+'-'+period,name+' · '+(period==='day'?'日间':'夜间'),'ordinary-types-'+period,note)+'<figcaption><strong>'+name+'</strong><p class="measure-note">'+note+'</p></figcaption></figure>').join('');
  hydrate(list);
}
for(const el of $$('#ordinary-method [data-street-time]'))el.onclick=()=>showStreetTypes(el.dataset.streetTime);
showStreetTypes(reportPeriod());

const comparisons = [...document.querySelectorAll('[data-model-comparison]')];
const modelState = {site:'empire', period:reportPeriod()};
const detailsBySite = {"empire":{"day":["塔身窗组","塔肩退台"],"night":["基座受光","塔身窗组"],"ordinary":{"day":["塔身凹槽","塔肩退台","基座窗组"],"night":["基座窗组","塔身凹槽"]}},"swfc":{"day":["塔冠开口","幕墙分格"],"night":["塔冠轮廓","塔脚受光"],"ordinary":{"day":["塔冠开口","塔身转折"],"night":["塔冠轮廓","塔脚窗光"]}},"gug":{"day":["层间窗带","入口与基座"],"night":["层间窗光","入口受光"],"ordinary":{"day":["主馆弧墙","入口与基座"],"night":["主馆弧墙","入口受光"]}},"dax":{"day":["中央屋盖","指廊翼端"],"night":["中央屋盖","指廊窗光"]},"statue":{"day":["举炬姿态","石座分层"],"night":["人物受光","台座窗光"],"ordinary":{"day":["举炬姿态","石座分层"],"night":["火炬与冠冕","台座窗光"]}}};
function renderModelComparison(root) {
  const {site,period}=modelState;
  const select=root.querySelector('select');
  select.value=site;
  const siteName=select.selectedOptions[0].textContent;
  const mode=root.dataset.modelComparison;
  const target=mode==='fine'?'精模表达':'普模表达';
  const otherKey=mode==='fine'?'style-relit-'+site+'-soft-'+period:'ordinary-'+site+'-'+period;
  const realKey='real-'+site+'-'+period;
  const title=siteName+' · '+(period==='day'?'日间':'夜间');
  const index=Number(root.dataset.detail||0);
  const siteDetails=detailsBySite[site];
  const items=(siteDetails[mode] || siteDetails)[period];
  const part=items[index];
  for(const button of root.querySelectorAll('[data-model-period]')){
    button.setAttribute('aria-pressed',String(button.dataset.modelPeriod===period));
  }
  const picker=root.querySelector('.model-detail-picker .seg');
  if(picker.children.length!==items.length){
    picker.replaceChildren(...items.map((_,i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.dataset.modelDetail=String(i);
      return button;
    }));
  }
  for(const [i,button] of [...picker.children].entries()){
    button.textContent=items[i];button.setAttribute('aria-pressed',String(i===index));
  }
  function plate(key,label,group,partName='') {
    return '<figure><figcaption>'+E(label)+'</figcaption>'+photo(key,title+' · '+label+(partName?' · '+partName:''),group)+'</figure>';
  }
  const group='compare-'+mode+'-'+site+'-'+period;
  const whole=root.querySelector('[data-model-whole]');
  if(whole.dataset.group!==group){
    whole.innerHTML=plate(realKey,'写实表达',group)+plate(otherKey,target,group);
    whole.dataset.group=group;
    hydrate(whole);
  }
  const detail=root.querySelector('[data-model-crops]');
  const cropGroup=group+'-crop-'+index;
  const modeCrop=realKey+'-'+mode+'-crop-'+index;
  const realCrop=P.map[modeCrop]?modeCrop:realKey+'-crop-'+index;
  detail.innerHTML=plate(realCrop,'写实局部',cropGroup,part)
    +plate(otherKey+'-crop-'+index,mode==='fine'?'精模局部':'普模局部',cropGroup,part);
  hydrate(detail);
}
function setModelComparison(site, period) {
  modelState.site=site;modelState.period=period;
  for(const root of comparisons){root.dataset.detail='0';renderModelComparison(root);}
}
for(const root of comparisons){
  const select=root.querySelector('select');
  select.addEventListener('change',()=>setModelComparison(select.value,modelState.period));
  root.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-model-step')){
      const i=(select.selectedIndex+Number(b.dataset.modelStep)+select.length)%select.length;
      setModelComparison(select.options[i].value,modelState.period);
    }else if(b.dataset.modelPeriod){
      if(b.dataset.modelPeriod!==modelState.period)setModelComparison(modelState.site,b.dataset.modelPeriod);
    }else if(b.hasAttribute('data-model-detail')){
      root.dataset.detail=b.dataset.modelDetail;renderModelComparison(root);
    }
  });
  renderModelComparison(root);
}
const wandaCase=document.getElementById('wanda-render-case');
function showWandaPeriod(){
 const night=wandaCase.querySelector('[data-photo]').dataset.photo==='wanda-ordinary-render', key=night?'wanda-ordinary-render-night':'wanda-ordinary-render';
 const button=document.querySelector('#wanda-render-case button[data-photo]'),img=button.querySelector('img');
 const title='万达广场 · 普模 · '+(night?'夜间':'日间'),note=night?"入口的三扇门窗中，两扇从室内透出暖光。墙面和地面沿用街区夜色。":"万达广场的裙房保留入口凹进和三扇玻璃门窗，日间随街区受光。";
 button.dataset.photo=key;button.dataset.title=title;button.dataset.note=note;button.setAttribute('aria-label','放大'+title);
 document.getElementById('wanda-current').textContent=night?'夜间':'日间';img.dataset.img=key;img.alt=note;img.src=imageURL(key);
}
wandaCase.querySelectorAll('.wanda-arrow').forEach(b=>b.addEventListener('click',showWandaPeriod));
wandaCase.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();showWandaPeriod();}});
syncThemePeriods();
hydrate();updateToc();if(location.hash)setTimeout(()=>revealHash(location.hash)?.scrollIntoView({block:'start'}),50);

// Keep the existing renderers, including the two linked model selectors.
const reportMenus=[];
function mountMenu(menu,index){
 const lab=menu.id==='lab-model',label=menu.closest('label');
 const holder=document.createElement('span');
 holder.className='report-picker';
 const count=document.createElement('span');
 count.className='picker-count';count.setAttribute('aria-live','polite');
 let prev,next;
 if(lab){
   menu.before(holder);
   prev=document.createElement('button');next=document.createElement('button');
   bindSteps(menu,prev,next);
 }else{
   menu.id||='model-case-'+index;
   label.htmlFor=menu.id;
   prev=label.nextElementSibling;next=prev.nextElementSibling;
   label.after(holder);
 }
 for(const [button,arrow,title] of [[prev,'←','上一个'],[next,'→','下一个']]){
   button.type='button';button.textContent=arrow;button.classList.add('btn','arrow-btn');
   button.title=title+(menu.id==='proposal-site'?'场景':'地标');button.setAttribute('aria-label',button.title);button.setAttribute('aria-controls',menu.id);
 }
 holder.append(prev,menu,next,count);
 reportMenus.push({menu,count});
}
$$('[data-model-comparison] .vs-controls select,#bench-site,#proposal-site,#pair-site,#vs-site,#lab-model').forEach(mountMenu);
const benchTime=$('#bench-period'),periodButtons=document.createElement('div');
periodButtons.className='seg';periodButtons.setAttribute('role','group');periodButtons.setAttribute('aria-label','对比时段');
benchTime.parentElement.after(periodButtons);benchTime.parentElement.style.display='none';
for(const option of benchTime.options){
 const button=document.createElement('button');button.type='button';button.textContent=option.text;
 button.onclick=()=>{benchTime.value=option.value;benchTime.dispatchEvent(new Event('change',{bubbles:true}));};
 periodButtons.append(button);
}
function syncMenus(){
 for(const {menu,count} of reportMenus){
   const pos=(menu.selectedIndex+1)+' / '+menu.length;
   if(count.textContent!==pos)count.textContent=pos;
 }
 Array.from(periodButtons.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(benchTime.selectedIndex===i)));
}
document.addEventListener('change',syncMenus);
document.addEventListener('click',e=>{if(e.target.closest('.report-picker,#vs-overview,.vs-controls'))syncMenus();});
syncMenus();

window.reportQA={imageKeys:Object.keys(P.map),imageCount:Object.keys(P.blobs).length,imageURL,counts:{records:D.records.length,landmarks:D.comp.landmarks.length,screenshots:Object.keys(D.comp.samples).length},validateImages:async()=>{const out=[];for(const key of Object.keys(P.map)){try{const img=new Image();img.src=imageURL(key);await img.decode();out.push({key,width:img.naturalWidth,height:img.naturalHeight});}catch(e){out.push({key,error:String(e)});}}return out;}};

})();


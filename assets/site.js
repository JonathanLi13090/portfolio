'use strict';
document.documentElement.classList.add('js');
const select = (s, context=document) => context.querySelector(s);
const all = (s, context=document) => Array.from(context.querySelectorAll(s));

const menu = select('.menu-toggle');
const nav = select('#nav');
function showMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) showMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key==='Escape' && nav.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('.sidebar')) showMenu(false);
});

function swipe(element, change) {
  let start;
  element.addEventListener('touchstart', e => { start=e.touches.length===1 && !e.target.closest('video')?e.touches[0]:null; },{passive:true});
  element.addEventListener('touchend', e => {
    if (!start) return;
    const x=e.changedTouches[0].clientX-start.clientX, y=e.changedTouches[0].clientY-start.clientY;
    if (Math.abs(x)>48 && Math.abs(x)>Math.abs(y)*1.5) change(x<0?1:-1);
    start=null;
  },{passive:true});
}
function arrows(box,change) {
  select('[data-prev]',box).addEventListener('click',()=>change(-1));
  select('[data-next]',box).addEventListener('click',()=>change(1));
  box.addEventListener('keydown', e=>{
    if (e.target.closest('video')) return;
    if (e.key==='ArrowRight' || e.key==='ArrowLeft') {
      e.preventDefault();
      change(e.key==='ArrowRight'?1:-1);
    }
  });
  swipe(box,change);
}
const drawings = select('.drawings');
if (drawings) {
  const cards=all('.drawing',drawings), label=select('.fig-label',drawings);
  let current=0;
  arrows(drawings,delta=>{
    const focused=cards[current]===document.activeElement;
    cards[current].hidden=true;
    current=(current+cards.length+delta)%cards.length;
    const item = cards[current];
    item.hidden=false;
    item.querySelector('img').loading='eager';
    label.href=item.href;
    label.firstElementChild.textContent='Fig. '+String(current+1).padStart(2,'0');
    label.lastChild.textContent=' '+item.dataset.name;
    if (focused) item.focus({preventScroll:true});
  });
}

const filters=all('[data-filter]');
if (filters.length) {
  const items=[...select('[data-results]').children];
  function filter(id) {
    if (!filters.some(b=>b.dataset.filter===id)) id='all';
    filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===id)));
    items.forEach(el=>{el.hidden=id!=='all' && el.dataset.group!==id});
    const studies=select('.more-designs');
    studies.hidden=id!=='all' && id!=='Independent';
    select('.filters [role="status"]').textContent=(items.filter(i=>!i.hidden).length+(studies.hidden?0:all('.card',studies).length))+' results';
  }
  function fromUrl() {filter(new URL(location.href).searchParams.get('filter'));}
  filters.forEach(b=>b.addEventListener('click',()=>{
    const id=b.dataset.filter;
    filter(id);
    const url=new URL(location.href);
    if(id==='all') url.searchParams.delete('filter'); else url.searchParams.set('filter',id);
    if(url.href!==location.href && location.protocol!=='file:') history.pushState(null,'',url);
  }));
  addEventListener('popstate',fromUrl);
  fromUrl();
  const credits=select('#image-credits');
  const revealCredits=()=>{if (credits && location.hash==='#image-credits') credits.open=true;};
  addEventListener('hashchange',revealCredits);
  revealCredits();
}

// Load a short, silent preview only when someone intentionally hovers a project.
for (const cover of all('.banner[data-preview]')) {
  const row=cover.closest('.row');
  let timer, video;
  const stop=()=>{
    clearTimeout(timer);
    if (!video) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    video=null;
  };
  row.addEventListener('pointerenter',e=>{
    if (e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer=setTimeout(()=>{
      video=document.createElement('video');
      video.setAttribute('aria-hidden','true');
      video.muted=true;
      video.playsInline=true;
      video.addEventListener('playing',()=>video?.classList.add('playing'),{once:true});
      video.addEventListener('timeupdate',()=>{if(video?.currentTime>=5)stop()});
      video.addEventListener('ended',stop,{once:true});
      video.src=cover.dataset.preview;
      cover.append(video);
      video.play().catch(()=>{});
    },350);
  });
  row.addEventListener('pointerleave',stop);
  window.addEventListener('pagehide',stop);
}

for(const button of all('.open-set')){
  button.addEventListener('click',()=>select('[data-zoom]',button.closest('[data-set]')).click());
}
const roster=select('.robot-index');
if (roster) {
  const buttons=all('[data-robot]',roster), panels=all('.robot-view',roster);
  function pick(id) {
    const active=buttons.find(b=>b.dataset.robot===id)||buttons[0];
    buttons.forEach(b=>{
      if(b===active)b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    });
    panels.forEach(p=>{p.hidden=p.id!==active.dataset.robot;});
  }
  for (const b of buttons) b.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    pick(b.dataset.robot);
    if(location.hash!==b.hash)history.replaceState(null,'',b.hash);
    if(matchMedia('(max-width: 760px)').matches)select('.robot-panels').scrollIntoView({block:'nearest'});
  });
  const fromHash=()=>pick(location.hash.slice(1));
  window.addEventListener('hashchange',fromHash);
  fromHash();
}

const albums=all('.album');
if (albums.length) {
  const buttons=all('.media-switch [data-type]');
  const project=select('[data-album]'), machine=select('[data-machine]');
  const empty=select('.gallery-empty');
  const expanded=new Set();
  let type='all';
  function render() {
    const one=project.value!=='all';
    const robots=project.value==='team-neet';
    machine.parentElement.hidden=!robots;
    if(!robots) machine.value='all';
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===type)));
    let total=0;
    for (const album of albums) {
      const items=all('[data-zoom]',album);
      for(const media of items) {
        media.hidden=(one && project.value!==album.id) ||
          (type!=='all' && media.dataset.kind!==type) ||
          (robots && machine.value!=='all' && media.dataset.machineId!==machine.value);
        media.classList.remove('folded');
      }
      const matches=items.filter(a=>!a.hidden);
      total+=matches.length;
      album.hidden=!matches.length;
      const button=select('.album-expand',album);
      const canFold=!one && type!=='video' && matches.length>3;
      const open=expanded.has(album.id);
      button.hidden=!canFold;
      button.setAttribute('aria-expanded',String(open));
      select('span',button).textContent=open?'Show less':'Show all '+matches.length;
      if(canFold && !open) {
        const leads=matches.filter(a=>a.hasAttribute('data-highlight'));
        const chosen=[...new Set([...leads,...matches])].slice(0,3);
        matches.forEach(a=>a.classList.toggle('folded',!chosen.includes(a)));
      }
    }
    empty.hidden=total!==0;
    select('.media-switch [role=status]').textContent=total+' matching gallery items';
  }
  for(const album of albums) {
    select('.album-expand',album).addEventListener('click',()=>{
      if(expanded.has(album.id))expanded.delete(album.id); else expanded.add(album.id);
      render();
    });
  }
  function apply() {
    expanded.clear();
    render();
    const url=new URL(location.href);
    url.searchParams.delete('filter');
    if(type==='all')url.searchParams.delete('type');else url.searchParams.set('type',type);
    if(machine.value==='all')url.searchParams.delete('robot');else url.searchParams.set('robot',machine.value);
    url.hash=project.value==='all'?'':project.value;
    if(url.href!==location.href && location.protocol!=='file:')history.pushState(null,'',url);
  }
  function readGalleryUrl() {
    const url=new URL(location.href);
    const id=url.hash.slice(1)||url.searchParams.get('filter');
    project.value=albums.some(a=>a.id===id)?id:'all';
    const robot=url.searchParams.get('robot');
    machine.value=[...machine.options].some(o=>o.value===robot)?robot:'all';
    type=['photo','video'].includes(url.searchParams.get('type'))?url.searchParams.get('type'):'all';
    expanded.clear();
    render();
  }
  project.addEventListener('change',()=>{machine.value='all';apply()});
  machine.addEventListener('change',apply);
  buttons.forEach(b=>b.addEventListener('click',()=>{type=b.dataset.type;apply()}));
  select('button',empty).addEventListener('click',()=>{type='all';apply()});
  window.addEventListener('popstate',readGalleryUrl);
  readGalleryUrl();
}

const viewer=select('.lightbox');
if (viewer && typeof viewer.showModal==='function') {
  const links=all('[data-zoom]'), image=select('.viewer-image',viewer);
  const video=select('.viewer-video',viewer);
  let visible=[],current=0;
  function stopVideo() {
    if (!video.hasAttribute('src')) return;
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.load();
    video.hidden=true;
  }
  const display=(delta,play=false)=>{
    const hadVideoFocus=document.activeElement===video;
    stopVideo();
    current=(current+delta+visible.length)%visible.length;
    const target=visible[current], data=target.dataset;
    const thumb=select('img',target);
    image.hidden=data.kind==='video';
    if (data.kind==='video') {
      video.poster=thumb.src;
      video.src=target.href;
      video.setAttribute('aria-label',data.caption);
      video.hidden=false;
      if (play) video.play().catch(()=>{ /* The native play button remains available. */ });
    } else {
      image.src=target.href;
      image.alt=thumb.alt;
    }
    if(hadVideoFocus) select('[data-close]',viewer).focus();
    const robot=target.closest('.robot-view');
    const group=robot?robot.getAttribute('aria-label'):data.group;
    select('.position',viewer).textContent=visible.length===1?group:group+'   ·   '+(current+1)+' / '+visible.length;
    select('.viewer-title',viewer).textContent=data.caption;
    all('[data-next],[data-prev]',viewer).forEach(b=>{b.disabled=visible.length<2;});
    const link=select('.viewer-link',viewer);
    if (target.hasAttribute('data-standalone')) {
      link.href='projects.html#image-credits';
      link.textContent='Image credits';
    } else if (select('.gallery')) {
      const silver=data.project==='flagship' && target.getAttribute('href')==='assets/videos/silver-chariot.mp4';
      const section=silver?'silver-chariot':data.machineId;
      link.href=data.project==='studies'?'projects.html#studies':data.project+'.html'+(section?'#'+section:'');
      link.textContent=silver?'View Silver Chariot':'View '+data.group;
    } else {
      link.href='gallery.html'+(robot?'?robot='+robot.id:'')+'#'+data.project;
      link.textContent=robot?'View '+group+' gallery':'View full gallery';
    }
  };
  links.forEach(link=>link.addEventListener('click', e=>{
    if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const set=link.closest('[data-set]');
    visible=links.filter(a=>a.dataset.project===link.dataset.project && !a.closest('[hidden]') && (!set || set.contains(a)));
    current=visible.indexOf(link);
    viewer.showModal();
    display(0,true);
  }));
  arrows(viewer,display);
  select('[data-close]',viewer).addEventListener('click',()=>viewer.close());
  viewer.addEventListener('close',stopVideo);
  viewer.addEventListener('click',e=>{if(e.target===viewer || e.target.matches('.viewer-stage')) viewer.close()});
}
const copy=select('[data-copy]');
if (copy) {
  let timer;
  copy.addEventListener('click',async()=>{
    const email=copy.dataset.copy;
    const status=copy.nextElementSibling;
    try {
      await navigator.clipboard.writeText(email);
      select('span',copy).textContent='Copied';
      status.textContent='Email address copied';
      clearTimeout(timer);
      timer=setTimeout(()=>{select('span',copy).textContent='Copy';status.textContent='';},2200);
    } catch {
      const range=document.createRange();
      range.selectNodeContents(select('a[href^="mailto:"]',copy.parentElement));
      const selection=getSelection();
      selection.removeAllRanges(); selection.addRange(range);
      status.classList.remove('sr');
      status.textContent='Email selected. Use Ctrl+C or ⌘C to copy.';
    }
  });
}

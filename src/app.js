const data = JSON.parse(document.querySelector('#pages').textContent);
const SHARED = '<style>' + data['__shared.css'] + '</style>';
const frame = document.querySelector('#site');
const themeBtns = [].slice.call(document.querySelectorAll('#themes button'));
const motionBtn = document.getElementById('motionBtn');
let loaded, quizDone = false, noMotion = false, theme = 'light', focusPending = false;
function readStore(k, d){ try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
function writeStore(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
/* Keep both players in the parent document. No autoplay permission is assumed. */
const soundtrack=(()=>{
  const web=document.getElementById('canopyAudio'),game=document.getElementById('dawnAudio');
  const control=document.getElementById('musicBtn');
  let enabled=readStore('echo-music','1')!=='0',playingGame=false,gameOn=true,blocked=false;
  const films=new Set();
  web.volume=.34;game.volume=.44;
  function update(){
    const on=enabled&&!blocked;
    control.setAttribute('aria-pressed',String(on));
    control.querySelector('span').textContent=on?'停止播放音乐':'播放音乐';
    control.title=playingGame?(on?'游戏结束后不恢复网站音乐':'游戏结束后恢复网站音乐'):(on?'停止播放网站音乐':'播放网站音乐');
    control.setAttribute('aria-description',playingGame?'仅控制网站音乐。游戏配乐由上方独立开关控制。':'仅控制网站背景音乐');
  }
  function sync(){
    const next=playingGame?(gameOn?game:null):(enabled&&!films.size?web:null);
    for(const track of [game,web])if(track!==next&&!track.paused)track.pause();
    if(next&&next.paused){
      const task=next.play();
      if(task)task.then(()=>{if(next===web){blocked=false;update()}}).catch(e=>{
        if(e.name==='AbortError')return;
        if(next===web){blocked=true;update()}
      });
    }
    update();
  }
  function unlock(e){
    if(!e.isTrusted||e.target.closest?.('#musicBtn,#gameMusic,.cause-card,video')||e.repeat)return;
    if((playingGame&&gameOn&&game.paused)||(!playingGame&&enabled&&web.paused&&!films.size))sync();
  }
  function observe(doc){
    doc.addEventListener('click',unlock,true);
    doc.addEventListener('keydown',unlock,true);
    if(doc===document)return;
    for(const v of doc.querySelectorAll('video')){
      v.addEventListener('play',()=>{if(doc===frame.contentDocument){films.add(v);sync()}});
      for(const type of ['pause','ended','error','emptied'])v.addEventListener(type,()=>{if(films.delete(v))sync()});
    }
  }
  control.addEventListener('click',()=>{
    enabled=blocked?true:!enabled;blocked=false;
    writeStore('echo-music',enabled?'1':'0');sync();
  });
  observe(document);
  return {
    observe,
    route(){playingGame=false;gameOn=true;films.clear();sync()},
    start(doc){
      if(doc!==frame.contentDocument||loaded!=='game.html')return;
      playingGame=true;gameOn=true;game.currentTime=0;sync()
    },
    stop(doc){if(doc===frame.contentDocument){playingGame=false;sync()}},
    muteGame(doc){if(doc!==frame.contentDocument)return;gameOn=!gameOn;sync();return gameOn}
  };
})();
window.echoGameAudio=soundtrack;
var motionPref = readStore('echo-no-motion', '');
noMotion = motionPref === '' ? !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) : motionPref === '1';
theme = readStore('echo-theme', 'light');
if (['light','dark'].indexOf(theme) < 0) theme = 'light';
function applyPrefs(){
  document.documentElement.setAttribute('data-theme', theme);
  const doc = frame.contentDocument;
  if (doc && doc.documentElement) {
    doc.documentElement.classList.toggle('no-motion', noMotion);
    doc.documentElement.setAttribute('data-theme', theme);
  }
  motionBtn.setAttribute('aria-pressed', String(noMotion));
  motionBtn.querySelector('span').textContent = noMotion ? '恢复动效' : '减少动效';
  motionBtn.title = noMotion ? '恢复全站动效' : '暂停全站动效';
  themeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-theme') === theme)); });
}
function focusFrame(){
  try { frame.contentWindow.focus(); } catch (e) {}
}
themeBtns.forEach(function (b) {
  b.addEventListener('click', function () {
    theme = b.getAttribute('data-theme');
    writeStore('echo-theme', theme);
    applyPrefs();
    try { b.blur(); } catch (e) {}
    focusFrame();
  });
});
motionBtn.addEventListener('click', function () {
  noMotion = !noMotion;
  writeStore('echo-no-motion', noMotion ? '1' : '0');
  applyPrefs();
  try { motionBtn.blur(); } catch (e) {}
  focusFrame();
});

addEventListener('message', function (event) {
  const d = event.data;
  if (d && d.type === 'quiz-done') {
    quizDone = true;
    try { frame.contentWindow.postMessage({ type: 'quiz-state', done: true }, '*'); } catch (e) {}
  }
});
/* Only Parts 0–2 continue automatically. The home and game pages have a true end. */
function observeEnd(doc,page){
  const section=doc.querySelector('.sm-sec[data-next]');
  if(!section)return;
  const win=doc.defaultView, route=section.querySelector('.down-route');
  const hint=route.querySelector('span'), idle=hint.textContent, delay=1550;
  route.style.setProperty('--wait',delay+'ms');
  let previous=win.scrollY,timer=0,lastTouch=0,hold=false;
  const atEnd=()=>Math.ceil(win.innerHeight+Math.max(0,win.scrollY))>=doc.scrollingElement.scrollHeight-2;
  const ready=()=>loaded===page&&frame.contentDocument===doc&& !doc.hidden && helpPanel.hidden &&
      !doc.querySelector('dialog[open]') && ![...doc.querySelectorAll('[aria-modal="true"]:not(dialog)')].some(el=>el.getClientRects().length&&win.getComputedStyle(el).visibility==='visible') &&
      !(doc.activeElement?.matches('input,textarea,[contenteditable="true"]') && doc.activeElement.getBoundingClientRect().bottom>0);
  function cancel(){
    if(timer)win.clearTimeout(timer);
    timer=0;
    route.classList.remove('arriving');
    if(hint.textContent!==idle)hint.textContent=idle;
  }
  function begin(){
    if(timer||hold||!ready()||!atEnd())return;
    route.classList.add('arriving');
    hint.textContent='即将自动进入，上滑可停留';
    timer=win.setTimeout(()=>{
      if(!ready()||!atEnd())return cancel();
      location.hash=section.dataset.next;
    },delay);
  }
  win.addEventListener('scroll',()=>{
    const y=win.scrollY;
    if(!atEnd()){cancel();hold=false}
    else if(y>previous && previous+win.innerHeight<doc.scrollingElement.scrollHeight)begin();
    previous=y;
  },{passive:true});
  function direction(dy){
    if(dy<0){hold=true;cancel()}
    else if(dy>0){hold=false;if(atEnd())begin()}
  }
  doc.addEventListener('wheel',e=>{if(!e.ctrlKey && Math.abs(e.deltaY)>Math.abs(e.deltaX))direction(e.deltaY)},{passive:true});
  doc.addEventListener('touchstart',e=>{lastTouch=e.touches[0].clientY},{passive:true});
  doc.addEventListener('touchmove',e=>{
    if(e.touches.length!==1)return;
    const y=e.touches[0].clientY;
    if(Math.abs(y-lastTouch)>3){direction(lastTouch-y);lastTouch=y}
  },{passive:true});
  doc.addEventListener('keydown',e=>{
    if(e.defaultPrevented)return;
    if(['PageUp','Home','ArrowUp','Escape','Tab'].includes(e.key)||e.shiftKey&&e.code==='Space')direction(-1);
    else if(['PageDown','ArrowDown','End'].includes(e.key)||e.code==='Space'&&!e.target.closest('button,a'))direction(1);
  });
  doc.addEventListener('pointerdown',e=>{if(e.target.closest('button,input,a,textarea,summary'))cancel()},true);
  doc.addEventListener('visibilitychange',cancel);
  win.addEventListener('pagehide',cancel);
}

function render(){
  const key = location.hash.slice(1) || 'index.html';
  const page = key.endsWith('.html') && Object.hasOwn(data, key) ? key : 'index.html';
  if (loaded === page) return;
  loaded = page;
  soundtrack.route();
  document.body.dataset.page = page;
  document.querySelector('#more').hidden = page !== 'index.html';
  frame.srcdoc = data[page].replace('<html lang="zh-CN"', '<html lang="zh-CN" data-theme="' + theme + '"' + (noMotion ? ' class="no-motion"' : '')).replace('<!--@shared-css@-->', SHARED);
}
frame.addEventListener('load', function () {
  const doc = frame.contentDocument;
  applyPrefs();
  soundtrack.observe(doc);
  observeEnd(doc,loaded);
  frame.contentWindow.addEventListener('scroll',()=>{document.getElementById('more').hidden = loaded !== 'index.html' || frame.contentWindow.scrollY > 40},{passive:true});
  doc.addEventListener('keydown',e=>{if(e.key==='Escape')setHelp(false)});
  doc.addEventListener('click', function (event) {
    const anchor = event.target.closest('a[href]');
    if (!anchor || event.defaultPrevented) return;
    const href = anchor.getAttribute('href');
    if (Object.hasOwn(data, href)) {
      event.preventDefault();
      if (loaded === href) frame.contentWindow.scrollTo(0, 0);
      else location.hash = href;
    }
  }, true);
  try { frame.contentWindow.postMessage({ type: 'quiz-state', done: quizDone }, '*'); } catch (e) {}
  document.title = doc.title || '走出回声';
  if (focusPending) {
    focusPending = false;
    var h = doc.querySelector('h1');
    if (h) { h.tabIndex = -1; try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } }
  }
});
window.addEventListener('hashchange', function () { focusPending = true; render(); });

/* ============ 危机入口：常驻按钮 + 就地展开（不弹窗） ============ */
const helpBtn = document.getElementById('helpBtn');
const helpPanel = document.getElementById('helpPanel');
function setHelp(open){
  if (!helpBtn || !helpPanel) return;
  helpPanel.hidden = !open;
  helpBtn.setAttribute('aria-expanded', String(open));
  if (open) { var first = helpPanel.querySelector('a'); if (first) { try { first.focus(); } catch (e) {} } }
}
if (helpBtn) {
  helpBtn.addEventListener('click', function () {
    setHelp(helpBtn.getAttribute('aria-expanded') !== 'true');
  });
}
var helpManual = document.getElementById('helpManual');
if (helpManual) {
  helpManual.addEventListener('click', function (e) {
    e.preventDefault();
    location.hash = 'manual.html';
    setHelp(false);
  });
}
addEventListener('keydown', function (e) { if (e.key === 'Escape') setHelp(false); });

document.getElementById('more').addEventListener('click', ()=>{
  const intro=frame.contentDocument.getElementById('reading');
  if(intro){intro.focus({preventScroll:true});intro.scrollIntoView({block:'start'})}
});
applyPrefs();
render();
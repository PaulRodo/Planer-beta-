/* Статьи с тестами для планера. Подключение: <script src="articles.js"></script> перед </body> в index.html. */
(function(){
var WORKER_URL="https://planer.p41286529.workers.dev";      // адрес Worker, например https://planer.xxx.workers.dev (пусто = без синхронизации «прочитано»)
var MIN_READ=0.5;       // минимальная доля расчётного времени чтения перед тестом
var XP_PER_CORRECT=6;   // XP за каждый правильный ответ
var items=[], loaded=false, cur=null, pending=null, bottom=false, t0=0;
// Предпросмотр включается кнопкой внутри вкладки «Статьи», без URL-параметров.
var previewEnabled=false, curPreview=false;
var scrollHost=null, progressRO=null, progressFrame=0, readObserver=null;
var page=document.createElement("div"); page.id="pageArt"; page.hidden=true;
$("pageChal").parentNode.insertBefore(page,$("pageChal"));
var btn=document.createElement("button"); btn.className="tab"; btn.id="tabArt"; btn.setAttribute("role","tab");
btn.setAttribute("aria-selected","false"); btn.textContent="Статьи";
$("tabChal").insertAdjacentElement("afterend",btn);
TABS.art=["tabArt","pageArt"];
btn.addEventListener("click",function(){ showTab("art"); });
try{ posInd(); }catch(e){}
var st=document.createElement("style");
st.textContent=".art-r{max-width:680px;margin:0 auto}.art-r h1{font-size:1.4rem;margin:.4em 0}.art-r h2{font-size:1.15rem;margin:1.6em 0 .4em}"
+".art-r h3{font-size:1.02rem}.art-r p,.art-r li{line-height:1.7}.art-r blockquote{margin:12px 0;padding:10px 14px;border-left:4px solid var(--accent);background:var(--soft);border-radius:8px}"
+".art-q{margin:14px 0}.art-q .chk{display:block;margin:6px 0}.art-e{color:var(--muted);font-size:.9rem;margin-top:4px}.art-c{margin-bottom:12px}"
+"#tabArt.hasnew::after{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--warn);margin-left:4px;vertical-align:super}";
st.textContent+=".art-ph{min-height:56px;margin:10px 0 8px}.art-top{display:flex;align-items:center;gap:10px;padding:8px 0}"
+".art-top.stuck{position:fixed;left:0;right:0;top:calc(var(--tg-safe-area-inset-top,env(safe-area-inset-top,0px)) + var(--tg-content-safe-area-inset-top,0px));z-index:50;padding:8px 16px;background:color-mix(in srgb,var(--surface) 94%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 2px 12px rgba(0,0,0,.12);animation:artIn .2s ease}"
+"@keyframes artIn{from{transform:translateY(-100%);opacity:0}to{transform:none;opacity:1}}"
+".art-b{width:40px;height:40px;border-radius:50%;border:1px solid var(--border);background:var(--surface);font-size:1.5rem;line-height:1;flex:none}"
+".art-t{flex:1;min-width:0;text-align:center}.art-t small{display:block;color:var(--accent);font-weight:800;letter-spacing:.05em;font-size:.7rem}"
+".art-t b{display:block;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
+".art-p{position:relative;width:40px;height:40px;flex:none}.art-p svg{width:100%;height:100%}.art-p circle{fill:none;stroke-width:3.2}.art-p .bg{stroke:var(--soft)}"
+".art-p .fg{stroke:var(--accent);stroke-linecap:round;stroke-dasharray:0 100;transition:stroke-dasharray .15s}"
+".art-p span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:.68rem;font-weight:800}";
st.textContent+=".art-fig{margin:16px 0;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--soft)}.art-fig img{max-width:100%;border-radius:8px;display:block;margin:0 auto}"
+".art-fig figcaption{margin-bottom:8px}.art-fig small{display:block;color:var(--muted);margin-top:8px;font-size:.78rem}"
+".art-preview-banner{padding:10px 12px;margin:8px 0 12px;border:1px solid var(--accent);border-radius:10px;background:var(--soft);font-size:.88rem;line-height:1.45}"
+".art-list-tools{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:10px 0 14px}"
+".art-preview-toggle{border:1px solid var(--accent);background:var(--soft);color:var(--text);border-radius:10px;padding:9px 12px;font-weight:700}"
+".art-preview-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.art-preview-actions .btn{font-size:.88rem}"
+".bc{display:grid;grid-template-columns:minmax(90px,36%) 1fr auto;gap:8px;align-items:center;margin:6px 0;font-size:.88rem}"
+".bt{height:12px;background:var(--border);border-radius:6px;overflow:hidden}.bt i{display:block;height:100%;background:var(--accent);border-radius:6px}"
+".fl{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.fs{padding:6px 10px;border-radius:999px;background:var(--surface);border:1px solid var(--border);font-size:.88rem}.fa{color:var(--accent)}";
document.head.appendChild(st);
var _show=showTab; showTab=function(n){ _show(n); if(n==="art") render(); };

function A(){ if(!S.g.art||typeof S.g.art!=="object") S.g.art={}; return S.g.art; }
function xp(){ var s=0,a=(S.g&&S.g.art)||{}; Object.keys(a).forEach(function(k){ s+=+(a[k]&&a[k][1])||0; }); return s; }
function fd(d){ var p=d.split("-"); return +p[2]+" "+MONTHS_GEN[p[1]-1]; }
function chart(j){
  var d=j.data||[], mx=j.max||Math.max.apply(null,d.map(function(r){ return +r[1]||0; }).concat([1])), u=j.unit||"";
  return '<figure class="art-fig">'+(j.title?'<figcaption><b>'+esc(j.title)+'</b></figcaption>':'')+d.map(function(r){
    return '<div class="bc"><span class="bl">'+esc(r[0])+'</span><span class="bt"><i style="width:'+Math.max(2,Math.min(100,100*r[1]/mx))+'%"></i></span><b class="bv">'+(+r[1])+esc(u)+'</b></div>';
  }).join("")+(j.src?'<small>'+esc(j.src)+'</small>':'')+'</figure>';
}
function flow(j){
  var s=(j.steps||[]).map(function(t,i){ return '<span class="fs">'+(i+1)+'. '+esc(t)+'</span>'; }).join('<b class="fa">→</b>');
  return '<figure class="art-fig">'+(j.title?'<figcaption><b>'+esc(j.title)+'</b></figcaption>':'')+'<div class="fl">'+s+(j.loop?'<b class="fa">↻</b>':'')+'</div>'+(j.src?'<small>'+esc(j.src)+'</small>':'')+'</figure>';
}
function image(j){
  var src=String(j.src||"");
  // Разрешаем локальные assets и HTTPS-изображения только с Wikimedia Commons.
  var localOK=/^\.\/content\/\d{4}-\d{2}\/assets\/[\w.-]+\.(?:png|jpe?g|webp|svg)$/i.test(src);
  var webOK=/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[\w./-]+\.(?:png|jpe?g|webp|svg)$/i.test(src)&&src.indexOf("..")<0;
  if(!localOK&&!webOK) return '<figure class="art-fig">⚠ Некорректный путь к изображению</figure>';
  return '<figure class="art-fig">'+(j.title?'<figcaption><b>'+esc(j.title)+'</b></figcaption>':'')
    +'<img loading="lazy" src="'+esc(src)+'" alt="'+esc(j.alt||j.title||"")+'">'
    +(j.credit?'<small>'+esc(j.credit)+'</small>':'')+'</figure>';
}
function widget(kind,txt){ try{ var j=JSON.parse(txt); return kind==="chart"?chart(j):kind==="flow"?flow(j):kind==="image"?image(j):'<figure class="art-fig">⚠ Неизвестный блок</figure>'; }catch(e){ return '<figure class="art-fig">⚠ Не удалось разобрать блок</figure>'; } }
function md(src,base){
  var out=[],list=null,para=[];
  function inl(s){ return esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g,"$1<i>$2</i>"); }
  function fp(){ if(para.length){ out.push("<p>"+inl(para.join(" "))+"</p>"); para=[]; } }
  function fl(){ if(list){ out.push("</"+list+">"); list=null; } }
  src.replace(/\r/g,"").split("\n").forEach(function(l){
    var m;
    if(!l.trim()){ fp(); fl(); return; }
    if((m=l.match(/^@@(chart|flow|image)\s+(.*)$/))){ fp(); fl(); out.push(widget(m[1],m[2])); return; }
    if((m=l.match(/^!\[([^\]]*)\]\(([^ )]+)\)$/))){
      var img=m[2], localImg=/^[\w.\/-]+$/.test(img)&&img.indexOf("..")<0;
      var remoteImg=/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[\w./-]+\.(?:png|jpe?g|webp|svg)$/i.test(img)&&img.indexOf("..")<0;
      if(localImg||remoteImg){ fp(); fl(); out.push('<figure class="art-fig"><img loading="lazy" src="'+(remoteImg?img:(base||"")+img)+'" alt="'+esc(m[1])+'"><figcaption>'+esc(m[1])+'</figcaption></figure>'); return; }
    }
    if((m=l.match(/^(#{2,3})\s+(.*)/))){ fp(); fl(); out.push("<h"+m[1].length+">"+inl(m[2])+"</h"+m[1].length+">"); return; }
    if((m=l.match(/^>\s?(.*)/))){ fp(); fl(); out.push("<blockquote>"+inl(m[1])+"</blockquote>"); return; }
    if((m=l.match(/^(?:-|\d+\.)\s+(.*)/))){ fp(); var t=/^\d/.test(l)?"ol":"ul"; if(list!==t){ fl(); out.push("<"+t+">"); list=t; } out.push("<li>"+inl(m[1])+"</li>"); return; }
    fl(); para.push(l.trim());
  });
  fp(); fl(); return out.join("");
}
function fetchAll(cb){
  if(loaded) return cb();
  var d=new Date(), ms=[];
  for(var i=0;i<3;i++){ ms.push(d.getFullYear()+"-"+pad(d.getMonth()+1)); d.setMonth(d.getMonth()-1,1); }
  Promise.all(ms.map(function(m){
    return fetch("content/"+m+"/manifest.json",{cache:"no-cache"}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; });
  })).then(function(js){
    items=[]; js.forEach(function(j){ if(j&&j.articles) j.articles.forEach(function(a){ a._m=j.month; items.push(a); }); });
    items.sort(function(a,b){ return a.date<b.date?1:-1; }); loaded=true; cb();
  });
}
function dot(){ btn.classList.toggle("hasnew",items.some(function(a){ return a.date<=todayKey&&!A()[a.id]; })); }
function render(){
  if(pending){ var p=pending; pending=null; return openArt(p,false); }
  if(cur) return openArt(cur.id,curPreview);
  fetchAll(function(){
    dot();
    var h='<div class="art-list-tools"><div class="sub">За прочтение и завершение теста — 40 XP, плюс 6 XP за каждый правильный ответ. Максимум — 100 XP.</div>'
      +'<button type="button" class="art-preview-toggle" id="artPreviewToggle">'+(previewEnabled?'Выключить предпросмотр':'Включить предпросмотр')+'</button></div>';
    if(previewEnabled) h+='<div class="art-preview-banner"><b>Режим предпросмотра включён.</b><br>Можно открыть любую загруженную статью до даты публикации. Тест доступен, но ответы, прогресс и XP не сохраняются.</div>';
    if(!items.length) h+='<div class="empty">Статей пока нет.</div>';
    items.forEach(function(a){
      var done=A()[a.id], lock=a.date>todayKey;
      h+='<section class="card art-c"><div class="head"><h2>'+esc(a.title)+'</h2><span class="gmuted">'
        +(lock?'🔒 '+fd(a.date):done?'✓ '+done[0]+'/'+a.quiz.length:'≈ '+a.readMin+' мин')+'</span></div>'
        +'<div class="gmuted" style="margin-bottom:8px">'+(done?'Получено '+done[1]+' XP':(lock?'Публикация: ':'До ')+(a.maxXP||((a.xp||40)+(a.quiz.length*XP_PER_CORRECT)))+' XP')+'</div>'
        +(lock?'': '<button class="btn" data-id="'+esc(a.id)+'">'+(done?'Перечитать':'Читать')+'</button>')
        +(previewEnabled?'<div class="art-preview-actions"><button type="button" class="btn" data-preview-id="'+esc(a.id)+'">Предпросмотр</button></div>':'')
        +'</section>';
    });
    page.innerHTML=h+'<p class="gmuted" style="text-align:center;margin-top:14px">Читалка v7 · предпросмотр и точный индикатор чтения</p>';
  });
}
page.addEventListener("click",function(e){
  var b=e.target.closest("button"); if(!b) return;
  if(b.id==="artPreviewToggle"){ previewEnabled=!previewEnabled; render(); return; }
  if(b.dataset.previewId){ openArt(b.dataset.previewId,true); return; }
  if(b.dataset.id){ openArt(b.dataset.id,false); return; }
  if(b.id==="artBack"){ cur=null; curPreview=false; detachProgress(); render(); }
});
function openArt(id,isPreview){
  isPreview=!!isPreview;
  fetchAll(function(){
    var a=items.filter(function(x){ return x.id===id; })[0];
    if(!a){ cur=null; curPreview=false; render(); return; }
    if(a.date>todayKey&&!isPreview){ cur=null; curPreview=false; return render(); }
    detachProgress();
    cur=a; curPreview=isPreview; bottom=false; t0=Date.now();
    var previewBanner=isPreview?'<div class="art-preview-banner"><b>Предпросмотр статьи</b><br>Дата публикации: '+esc(fd(a.date))+'. Тест доступен сразу, но ответы, прогресс и отметка о прочтении не сохраняются, XP не начисляются.</div>':'';
    page.innerHTML='<div class="art-r"><i id="artProbe" style="position:fixed;left:0;width:0;height:0;top:calc(var(--tg-safe-area-inset-top,env(safe-area-inset-top,0px)) + var(--tg-content-safe-area-inset-top,0px))"></i><div class="art-ph"><div class="art-top"><button class="art-b" id="artBack" aria-label="К списку">‹</button>'
      +'<div class="art-t"><small>'+esc((a.cat||"Статья").toUpperCase())+'</small><b>'+esc(a.title)+'</b></div>'
      +'<div class="art-p"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="15.9155"/><circle class="fg" id="artRing" cx="18" cy="18" r="15.9155" transform="rotate(-90 18 18)"/></svg><span id="artPct">0%</span></div></div></div>'
      +(isPreview?previewBanner:'<div class="gmuted">⏱ '+a.readMin+' мин чтения · до '+(a.maxXP||((a.xp||40)+(a.quiz.length*XP_PER_CORRECT)))+' XP</div>')
      +'<h1>'+esc(a.title)+'</h1><div id="artBody"><div id="artContent">Загрузка…</div><div id="artEnd"></div><div id="artQuiz"></div></div></div>';
    window.scrollTo(0,0);
    fetch("content/"+a._m+"/"+a.file,{cache:"no-cache"}).then(function(r){ if(!r.ok) throw 0; return r.text(); }).then(function(t){
      if(cur!==a) return;
      $("artContent").innerHTML=md(t,"content/"+a._m+"/");
      bindProgress();
      watch(a);
      scheduleProgress();
      setTimeout(scheduleProgress,250);
    }).catch(function(){ var c=$("artContent"); if(c) c.textContent="Не удалось загрузить статью."; });
  });
}
function isDocumentScroller(el){
  return !el || el===document.body || el===document.documentElement || el===document.scrollingElement;
}
function findScrollHost(el){
  var p=el&&el.parentElement;
  while(p&&p!==document.body&&p!==document.documentElement){
    var cs=window.getComputedStyle?window.getComputedStyle(p):null;
    var oy=cs?cs.overflowY:"";
    if((oy==="auto"||oy==="scroll"||oy==="overlay")&&p.scrollHeight>p.clientHeight+4) return p;
    p=p.parentElement;
  }
  return document.scrollingElement||document.documentElement;
}
function detachProgress(){
  if(readObserver){ try{readObserver.disconnect();}catch(e){} readObserver=null; }
  window.removeEventListener("scroll",scheduleProgress);
  window.removeEventListener("resize",scheduleProgress);
  if(window.visualViewport) window.visualViewport.removeEventListener("resize",scheduleProgress);
  if(scrollHost&&!isDocumentScroller(scrollHost)) scrollHost.removeEventListener("scroll",scheduleProgress);
  if(progressRO){ try{progressRO.disconnect();}catch(e){} progressRO=null; }
  if(progressFrame){ (window.cancelAnimationFrame||clearTimeout)(progressFrame); progressFrame=0; }
  scrollHost=null;
}
function bindProgress(){
  detachProgress();
  var content=$("artContent"); if(!content) return;
  scrollHost=findScrollHost(content);
  // На случай, если приложение прокручивает внутренний контейнер, начинаем статью с его верха.
  if(scrollHost&&!isDocumentScroller(scrollHost)) scrollHost.scrollTop=0;
  window.addEventListener("scroll",scheduleProgress,{passive:true});
  window.addEventListener("resize",scheduleProgress,{passive:true});
  if(scrollHost&&!isDocumentScroller(scrollHost)) scrollHost.addEventListener("scroll",scheduleProgress,{passive:true});
  if(window.visualViewport){ window.visualViewport.addEventListener("resize",scheduleProgress,{passive:true}); }
  if("ResizeObserver" in window){
    progressRO=new ResizeObserver(scheduleProgress);
    progressRO.observe(content);
    if(scrollHost&&!isDocumentScroller(scrollHost)) progressRO.observe(scrollHost);
  }
  content.querySelectorAll("img").forEach(function(img){
    if(!img.complete){ img.addEventListener("load",scheduleProgress,{once:true}); img.addEventListener("error",scheduleProgress,{once:true}); }
  });
}
function scheduleProgress(){
  if(progressFrame) return;
  var raf=window.requestAnimationFrame||function(fn){ return setTimeout(fn,16); };
  progressFrame=raf(function(){ progressFrame=0; prog(); });
}
function prog(){
  var content=$("artContent"), pctEl=$("artPct"), ring=$("artRing");
  if(!content||!cur||!pctEl||!ring) return;
  var ph=document.querySelector(".art-ph"), tp=document.querySelector(".art-top"), pr=$("artProbe");
  if(ph&&tp&&pr) tp.classList.toggle("stuck",ph.getBoundingClientRect().top<pr.getBoundingClientRect().top);

  var rect=content.getBoundingClientRect();
  var host=scrollHost||document.scrollingElement||document.documentElement;
  var doc=isDocumentScroller(host);
  var topNow=doc?(window.scrollY||document.documentElement.scrollTop||document.body.scrollTop||0):host.scrollTop;
  var viewport=doc?window.innerHeight:host.clientHeight;
  var contentTop=doc?(rect.top+topNow):(rect.top-host.getBoundingClientRect().top+topNow);
  var travel=Math.max(0,content.scrollHeight-viewport);
  var value=travel<=2?100:Math.max(0,Math.min(100,Math.round(((topNow-contentTop)/travel)*100)));
  pctEl.textContent=value+"%";
  ring.setAttribute("stroke-dasharray",value+" 100");
}
function watch(a){
  if(curPreview){ bottom=true; quiz(a); scheduleProgress(); return; }
  var need=a.readMin*60*MIN_READ*1000;
  if("IntersectionObserver" in window){
    var root=(scrollHost&&!isDocumentScroller(scrollHost))?scrollHost:null;
    readObserver=new IntersectionObserver(function(es,o){
      if(es.some(function(x){return x.isIntersecting;})){ bottom=true; o.disconnect(); readObserver=null; }
    },{root:root,threshold:0});
    readObserver.observe($("artEnd"));
  }else{
    var end=$("artEnd");
    if(end){
      var er=end.getBoundingClientRect();
      var vh=isDocumentScroller(scrollHost)?window.innerHeight:scrollHost.clientHeight;
      bottom=er.top<=vh&&er.bottom>=0;
    }
  }
  (function tick(){
    if(cur!==a||!$("artQuiz")) return;
    var left=need-(Date.now()-t0);
    if(bottom&&left<=0){ quiz(a); markRead(a); return; }
    $("artQuiz").innerHTML='<p class="gmuted">'+(bottom?"Тест откроется через "+Math.ceil(left/1000)+" с. Пока можно перечитать ключевые места.":"Дочитай статью до конца, чтобы открыть тест.")+'</p>';
    setTimeout(tick,1000);
  })();
}
function markRead(a){
  if(curPreview) return;
  var tg=window.Telegram&&Telegram.WebApp; if(!WORKER_URL||!tg||!tg.initData) return;
  fetch(WORKER_URL+"/read",{method:"POST",headers:{"Content-Type":"application/json","X-Init-Data":tg.initData},body:JSON.stringify({id:a.id})}).catch(function(){});
}
function quiz(a){
  var h='<h2>Проверь себя</h2><p class="gmuted">'+(curPreview?'Тест открыт в режиме предпросмотра. Ответы и результат не сохраняются, XP не начисляются.':'Ответь на все 10 вопросов. За чтение начисляется 40 XP, за каждый правильный ответ — ещё 6 XP. Максимум — 100 XP.')+'</p>';
  a.quiz.forEach(function(q,i){
    var ix=q.options.map(function(_,k){ return k; }).sort(function(){ return Math.random()-.5; });
    h+='<div class="art-q" data-i="'+i+'"><b>'+(i+1)+'. '+esc(q.q)+'</b>'+ix.map(function(k){
      return '<label class="chk"><input type="radio" name="q'+i+'" value="'+k+'"> '+esc(q.options[k])+'</label>'; }).join("")+'<div class="art-e"></div></div>';
  });
  $("artQuiz").innerHTML=h+'<button class="btn" id="artGo">Проверить</button><div id="artRes" style="margin-top:10px"></div>';
  $("artGo").onclick=function(){ grade(a); };
}
function grade(a){
  var n=a.quiz.length, ok=0, els=a.quiz.map(function(q,i){ return document.querySelector('.art-q[data-i="'+i+'"]'); });
  if(els.some(function(el){ return !el.querySelector("input:checked"); })){ $("artRes").textContent="Ответь на все вопросы, чтобы получить результат."; return; }
  a.quiz.forEach(function(q,i){
    var good=+els[i].querySelector("input:checked").value===q.correct; if(good) ok++;
    els[i].querySelector(".art-e").innerHTML=(good?"✅ ":"❌ ")+esc(q.explain);
  });
  var baseXP=typeof a.xp==="number"?a.xp:40;
  var perCorrect=typeof a.quizCorrectXP==="number"?a.quizCorrectXP:XP_PER_CORRECT;
  var maxXP=typeof a.maxXP==="number"?a.maxXP:(baseXP+n*perCorrect);
  // XP присуждаются после ответа на все вопросы: базовые за чтение + за правильные ответы.
  var total=Math.min(maxXP,baseXP+ok*perCorrect);
  if(curPreview){
    $("artRes").innerHTML="Результат проверки: "+ok+"/"+n+". Это предварительный просмотр: результат не сохранён, XP не начислены.";
    return;
  }
  var prev=A()[a.id], prevGain=prev?(+prev[1]||0):0, delta=Math.max(0,total-prevGain);
  if(delta>0){
    A()[a.id]=[ok,total]; save();
    try{ toast10("📖 +"+delta+" XP"); checkLevel(levelInfo()); if(window.renderGame) renderGame(); }catch(e){}
    dot();
    $("artRes").innerHTML="Результат: "+ok+"/"+n+". За чтение: "+baseXP+" XP; за правильные ответы: "+(ok*perCorrect)+" XP. Всего: "+total+"/"+maxXP+" XP. "+(prevGain?"Начислена разница за улучшение: +"+delta+" XP.":"Начислено: +"+delta+" XP.");
  }else{
    $("artRes").innerHTML="Результат: "+ok+"/"+n+". Лучший заработок за эту статью уже сохранён ("+prevGain+" XP); повторно XP не начисляются. Попробуй улучшить результат, чтобы получить разницу.";
  }
}
var m=(location.search+location.hash).match(/[?&#]article=([\w-]+)/);
if(m){ pending=m[1]; showTab("art"); }
else fetchAll(dot);
window.Art={xp:xp};
})();

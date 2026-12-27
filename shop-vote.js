/* DARTYFORLIFE merch vote. Loaded on shop.html only, after app.js (uses esc, TRACK, utrack).

   The grid is only the items (Aiden 2026-12-26: "I'd rather have them click the item. They'd have
   to put their size in. The more information we get, the better."). Tapping one opens it, and the
   check or the X lives in there. A check needs a size (or how many, for things without one).
   Nothing here is for sale yet: a design gets made when enough people check it. A vote is
   remembered in the browser and sent to the Command Center (/api/public/merch-votes).

   shop-catalog.json shape (built by the merch catalog script, never by hand):
   { "v":"20261226", "cats":["Hats", ...],
     "lines":["Desert Drinkers"],
     "items":[{ "id":"H01", "cat":"Hats", "line":"" (optional, its own filter button), "name":"DartyBars.", "sizes":"hat",
                "variants":[{ "id":"H01", "label":"Original" }, ...] }] }
   Pictures live in media/shop/items/<variant id>.jpg (tile) and <variant id>-lg.jpg (sheet). */
'use strict';
(function(){
  const grid=document.getElementById("shopGrid"), catsEl=document.getElementById("shopCats"),
        countEl=document.getElementById("shopCount"), intro=document.getElementById("shopVote");
  if(!grid||!catsEl) return;

  const VOTES_URL="https://social-command-center-lemon.vercel.app/api/public/merch-votes";
  const DIR="media/shop/items/";
  const SIZES={ apparel:["XS","S","M","L","XL","XXL"], swim:["XS","S","M","L","XL"], hat:["S/M","M/L","L/XL"], none:null };
  const QTY=["1","2","3","4+"];
  /* What would you pay: answers to choose from, not prices. Nothing on the store has a price yet. */
  const PAY={ "Hats":[25,30,35,40],"T shirts":[25,30,35,40],"Long sleeves":[30,35,40,50],"Sweatshirts and hoodies":[45,55,65,75],"Collared shirts":[35,45,55,65],"Sweatpants":[40,50,60,70],"Bikini tops":[25,30,35,45],"Flags":[20,25,30,40],"Throw blankets":[40,50,60,75],"Shot skis":[75,100,125,150],"Shot glasses":[8,10,12,15],"Funnels":[10,15,20,25] };
  const payOpts=p=>(PAY[p.cat]||[]).map((n,i,a)=>"$"+n+(i===a.length-1?"+":""));
  const K_WHO="dfl-merch-who", K_ASK="dfl-merch-asked-2";
  const K_VOTES="dfl-merch-votes", K_QUEUE="dfl-merch-votes-q", K_SIZE="dfl-merch-size";
  const CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const ARROW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  /* mem keeps the visit working when the browser blocks storage */
  const mem={};
  const read=(k,d)=>{ if(k in mem) return mem[k]==null?d:mem[k]; try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?d:v; }catch(_){ return d; } };
  const write=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); delete mem[k]; }catch(_){ mem[k]=v; } };
  const favHead=document.getElementById("shopFav");
  let votes=read(K_VOTES,{}), queue=read(K_QUEUE,[]), items=[], cat="", ver="";
  const validPair=(item,variant)=>items.some(p=>p.id===item&&p.variants.some(x=>x.id===variant));
  const saved=id=>validPair(id,votes[id]?.variant)?votes[id]:undefined;
  /* The id saved with their name wins, so a browser that drops the cookie never splits one
     person in two. */
  const vid=()=>{ const w=read(K_WHO,null); if(w&&w.vid) return w.vid; try{ return TRACK.vid||""; }catch(_){ return ""; } };

  /* 50% off for voting on any 20 (Aiden 2026-12-26, was every design). A check and an X both count. The
     Command Center decides who earned it, this only counts down. */
  const OFFER="50% off", K_DONE="dfl-merch-done", K_OFFER="dfl-merch-offer";
  let doneIds=new Set(read(K_DONE,[])), finishing=false;
  const answered=p=>!!saved(p.id)||doneIds.has(p.id);
  const GOAL=20;                                              // same as OFFER_GOAL in the Command Center
  const remaining=()=>items.filter(p=>!answered(p)).length;   // designs with no answer yet
  const goal=()=>Math.min(GOAL,items.length);
  const left=()=>Math.max(0,goal()-(items.length-remaining()));   // votes to go for the offer
  const won=()=>!!read(K_OFFER,0);
  function setDone(ids){ doneIds=new Set(ids); write(K_DONE,[...doneIds]); }
  function addDone(ids){ (ids||[]).forEach(i=>doneIds.add(i)); write(K_DONE,[...doneIds]); }
  function offerText(){
    const n=left();
    if(won()) return known()?`You got ${OFFER} when it drops. It is saved under ${read(K_WHO,{}).name||"your name"}.`:`You got ${OFFER} when it drops.`;
    if(n) return `${n} more to go for ${OFFER}`;
    return known()?`That is ${goal()}. Saving your ${OFFER}.`:`That is ${goal()}. Add your name and number to get your ${OFFER}.`;
  }
  const offerBar=()=>{ const t=goal(), d=t-left(), pc=won()?100:Math.floor(100*d/t);
    return `<div class="vo" data-won="${won()}"><p class="vo-t">${esc(offerText())}</p><i class="vo-b" aria-hidden="true"><b style="width:${pc}%"></b></i></div>`; };
  function paintOffer(){ if(!items.length) return;
    document.querySelectorAll("[data-offer]").forEach(e=>{ const b=e.querySelector(".vo-b b"); 
      if(!b){ e.innerHTML=offerBar(); return; }
      const n=document.createElement("div"); n.innerHTML=offerBar();
      e.querySelector(".vo-t").textContent=n.querySelector(".vo-t").textContent;
      e.querySelector(".vo").dataset.won=n.querySelector(".vo").dataset.won; b.style.width=n.querySelector("b").style.width; });
    const go=document.getElementById("shopGo"); if(go){ const r=remaining(), name=!left()&&!won()&&!known(); go.hidden=!r&&!name; go.dataset.name=name?"1":""; go.textContent=name?"Add my name":r===items.length?"Start":"Keep going"; }
  }
  /* Only after every pick has reached the server. */
  function finish(){
    if(finishing||won()||!known()||!items.length||left()||queue.some(q=>q&&validPair(q.item,q.variant))) return;
    finishing=true;
    ask({finish:true}).then(j=>{ finishing=false; if(!j.unlocked&&j.done){ setDone(j.done); Object.keys(votes).forEach(i=>{ if(!doneIds.has(i)) delete votes[i]; }); write(K_VOTES,votes); render(); count(); } if(j.unlocked){ write(K_OFFER,1); try{ utrack("merch-offer",{}); }catch(_){} } paintOffer(); }).catch(()=>{ finishing=false; });
  }
  const ask=b=>fetch(VOTES_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...b,visitor_id:vid()})}).then(r=>r.ok?r.json():Promise.reject());
  /* Somebody who already gave a name is never asked again, even when the browser forgot it. */
  function hello(){
    const w=read(K_WHO,null);
    if(w&&!w.vid&&vid()) write(K_WHO,{...w,vid:vid()});
    if(!vid()) return;
    const had=JSON.stringify(read(K_WHO,null));
    ask({hello:true}).then(j=>{
      /* a name kept by the first version of this page but never registered: ask again, once */
      if(!j.known){ if(w&&JSON.stringify(read(K_WHO,null))===had){ write(K_WHO,null); paintWho(); count(); } return; }
      if(!known()) write(K_WHO,{name:j.name,vid:vid()});
      addDone(j.done); if(j.unlocked) write(K_OFFER,1);
      paintWho(); if(sheet.open&&sheet.querySelector(".vw")) openCart(); count(); finish(); }).catch(()=>{});
  }

  /* Send one vote. A vote that cannot be delivered stays in the queue and goes out on the
     next vote or the next visit, so a dead connection never loses it. */
  function post(row){
    return fetch(VOTES_URL,{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify(row)})
      .then(r=>r.ok||r.status===400);   // a 400 will never succeed: drop it
  }
  let busy=false;
  function flush(){
    if(busy||!queue.length) return;
    // Leave retired or unrecognized picks in storage. Never replay them as a new design.
    const row=queue.find(q=>q&&validPair(q.item,q.variant));
    if(!row) return;
    busy=true;
    post(row).then(done=>{ busy=false; if(done){ queue=queue.filter(q=>q!==row); write(K_QUEUE,queue); if(queue.length) flush(); finish(); } }).catch(()=>{ busy=false; });
  }
  function send(item,variant,vote,o){
    o=o||{};
    queue=queue.filter(q=>!q||q.item!==item||!validPair(q.item,q.variant));
    queue.push({item,variant,vote,size:o.size||"",price:o.price||"",qty:o.qty||"",visitor_id:vid(),source_url:location.href.split("#")[0]});
    write(K_QUEUE,queue); flush();
  }
  function setVote(p,variant,vote,o){
    if(!validPair(p.id,variant)) return;
    if(vote===1&&o.size) write(K_SIZE,{...read(K_SIZE,{}),[p.sizes]:o.size});
    tileVar[p.id]=variant;
    votes[p.id]=vote===1?{v:1,variant,size:o.size||"",price:o.price||"",qty:o.qty||""}:{v:-1,variant};
    write(K_VOTES,votes);
    send(p.id,variant,vote,votes[p.id]);
    paint(p.id); count(); try{ dflCart(); }catch(_){}
  }

  const src=(id,lg)=>DIR+esc(id)+(lg?"-lg":"")+".jpg?v="+ver;
  /* Darty Favorites (Aiden 2026-12-26: "a star section of all the stuff that gets the most votes", shown as a
     star and never the word). Real votes only: the Command Center sends the ids, most checks first. */
  const FAV="favorites";
  const STAR='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.45 6.2 20.5l1.1-6.45-4.7-4.6 6.5-.95z"/></svg>';
  let favs=null, favFailed=false;
  const shown=()=>cat===FAV?(favs||[]).map(id=>items.find(p=>p.id===id)).filter(Boolean):items.filter(p=>!cat||p.cat===cat||p.line===cat);
  function loadFavs(){
    fetch(VOTES_URL).then(r=>r.ok?r.json():Promise.reject()).then(j=>{ if(!Array.isArray(j.favorites)) throw 0; const same=JSON.stringify(favs)===JSON.stringify(j.favorites); favs=j.favorites; favFailed=false; return !same; })
      .catch(()=>{ favFailed=true; return !favs; }).then(changed=>{ if(changed&&cat===FAV) render(); });
  }
  function count(){
    const done=items.length-remaining();
    countEl.textContent=done?`${done} of ${items.length} done`:`${items.length} designs`;
    paintOffer();
  }
  function paint(id){
    const pick=saved(id), v=pick?.v||0;
    const selected=pick && pick.variant===curVar && (v!==1 || ["size","price","qty"].every(k=>(pick[k]||"")===(ans[k]||"")));
    if(cur&&cur.id===id) sheet.querySelectorAll("[data-vote]").forEach(b=>b.setAttribute("aria-pressed",String(!!selected&&+b.dataset.vote===v)));
    if(cur&&cur.id===id){
      const yes=sheet.querySelector('[data-vote="1"]');
      if(yes){
        const pending=v===1&&!selected;
        const label=pending?"Save":"";
        if(yes.dataset.action!==label){
          yes.dataset.action=label;
          yes.innerHTML=pending?'<span>Save</span>':CHECK;
          yes.setAttribute("aria-label",pending?"Save changes to this pick":"Yes, make it");
        }
      }
    }
    const tile=grid.querySelector(`[data-tile="${CSS.escape(id)}"]`);
    if(tile) tile.dataset.voted=!pick||(tileVar[id]&&pick.variant!==tileVar[id])?"":v===1?"yes":"no";
  }
  /* Color cubes (Aiden 2026-12-26: "three color cubes at the bottom with rounded edges ... so they can
     click the colors and change the color of the hat"). One cube per color, on the tile and in the sheet. */
  const tileVar={};
  const bgOf=(p,id)=>backdrop((p.variants.find(x=>x.id===id)||{}).b);
  const backdrop=b=>{ const c=(b||"#f4f1ec").split(","); return esc(`linear-gradient(90deg,${c[0]} 45%,${c[1]||c[0]} 55%)`); };     // each photo's own backdrop, so no bars beside it
  const colorOf=p=>tileVar[p.id]||saved(p.id)?.variant||p.variants[0].id;
  const paintCube=c=>!c?"#888":c.length===1?c[0]:`linear-gradient(135deg,${c.map((x,i)=>`${x} ${Math.round(100*i/c.length)}% ${Math.round(100*(i+1)/c.length)}%`).join(",")})`;
  const cubes=(p,at,on)=>p.variants.length<2?"":`<div class="cubes" role="group" aria-label="Colors of ${esc(p.name)}">${p.variants.map(x=>`<button type="button" class="cube" data-${at}="${esc(x.id)}" aria-pressed="${x.id===on}" aria-label="${esc(x.label)}"><i style="background:${esc(paintCube(x.c))}"></i></button>`).join("")}</div>`;
  /* Change the photo without a blink: the new one is laid on top once it is decoded, then takes over. */
  function swapPhoto(img,url){
    img.dataset.want=url;
    const n=new Image(); n.src=url; n.className="swap"; n.alt="";
    (n.decode?n.decode():Promise.resolve()).then(()=>{ if(img.dataset.want!==url||!img.isConnected) return;
      img.parentNode.querySelectorAll(".swap").forEach(x=>x.remove()); img.after(n);
      img.src=url; (img.decode?img.decode():Promise.resolve()).catch(()=>{}).then(()=>requestAnimationFrame(()=>n.remove())); }).catch(()=>{ if(img.dataset.want===url) img.src=url; });
  }
  function setColor(p,id){
    tileVar[p.id]=id;
    const t=grid.querySelector(`[data-tile="${CSS.escape(p.id)}"]`);
    if(t){ swapPhoto(t.querySelector(".rt img"),src(id)); t.querySelectorAll("[data-cube]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.cube===id))); }
    paint(p.id);   // Browsing never replaces a confirmed vote.
    try{ utrack("merch-color",{item:p.id,color:id}); }catch(_){}
  }

  function render(){
    const list=shown();
    favHead.hidden=cat!==FAV;
    if(cat===FAV) favHead.querySelector("p").textContent=list.length?"What you all are voting for the most.":favs?"No favorites yet. Two people have to check the same thing.":favFailed?"Favorites did not load. Check your signal and tap the star again.":"";
    grid.innerHTML=list.map(p=>`<div class="vt" data-tile="${esc(p.id)}">
      <button type="button" class="rt" data-item="${esc(p.id)}" aria-haspopup="dialog">
        <span class="ph"><img src="${src(colorOf(p))}" alt="${esc(p.name)}, ${esc(p.cat)}" width="800" height="800" loading="lazy" decoding="async" />
        <i class="vt-mark" aria-hidden="true">${CHECK}</i></span>
        <span>${esc(p.name)}</span></button>${cubes(p,"cube",colorOf(p))}</div>`).join("");
    list.forEach(p=>paint(p.id));
    catsEl.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.cat||"")===cat)));
  }

  /* tap sheet: the picture, its colors, size, what they would pay, then the X and the check */
  const sheet=document.createElement("dialog");
  sheet.className="rs vs"; sheet.setAttribute("aria-labelledby","rsTitle");
  document.body.appendChild(sheet);
  let back=null, cur=null, curVar="", ans={};
  const chips=(name,legend,list,val)=>`<fieldset class="shop-sizes" data-q="${name}"><legend>${legend}</legend>${list.map(s=>`<label class="rq-chip"><input type="radio" name="${name}" value="${s}" ${s===val?"checked":""} /><span>${s}</span></label>`).join("")}</fieldset>`;
  const need=p=>SIZES[p.sizes]?"size":"qty";
  function questions(p){
    const list=SIZES[p.sizes], pay=payOpts(p);
    return (list?chips("size",p.sizes==="hat"?"What size hat do you wear?":"What size would you wear?",list,ans.size):chips("qty","How many would you want?",QTY,ans.qty))
      +`<p class="vs-err" id="vsErr" role="alert" hidden></p>`
      +(pay.length?chips("price","What would you pay? <small>Optional</small>",pay,ans.price):"");
  }
  /* Extra photos (Aiden 2026-12-26: "make sure that they have all the model photos"). An item with
     photos:[{ "t":"Back, on a model", "b":"left,right backdrop", "fill":1 (close ups) }, ...] swipes through <item id>-m1.jpg, -m2.jpg and so on after its own picture. */
  function gallery(p,first){
    const list=p.photos||[]; if(!list.length) return first;
    return `<div class="vs-track" tabindex="0" role="group" aria-label="Photos of ${esc(p.name)}"><div class="vs-slide">${first}</div>${list.map((t,i)=>`<div class="vs-slide" style="background:${backdrop(t.b)}"><img class="rs-photo vs-photo${t.fill?" vs-fill":""}" src="${src(p.id+"-m"+(i+1))}" alt="${esc(p.name)}. ${esc(t.t)}" decoding="async" /></div>`).join("")}</div>
      <button type="button" class="vs-arrow vs-prev" data-slide="-1" aria-label="Previous photo" hidden>${ARROW}</button><button type="button" class="vs-arrow" data-slide="1" aria-label="Next photo">${ARROW}</button>
      <span class="vs-at" id="vsAt" aria-live="polite">1 of ${list.length+1}</span>`;
  }
  sheet.addEventListener("scroll",e=>{ const t=e.target; if(!t.classList||!t.classList.contains("vs-track")) return;
    const n=t.children.length, i=Math.min(n-1,Math.max(0,Math.round(t.scrollLeft/t.clientWidth))), at=sheet.querySelector("#vsAt"), text=`${i+1} of ${n}`;
    if(at.textContent===text) return; at.textContent=text;
    const prev=sheet.querySelector("[data-slide='-1']"), next=sheet.querySelector("[data-slide='1']"), on=document.activeElement;
    prev.hidden=false; next.hidden=false;                        // hand focus over before an arrow goes away at either end
    if(i===0&&on===prev) next.focus({preventScroll:true}); if(i===n-1&&on===next) prev.focus({preventScroll:true});
    prev.hidden=i===0; next.hidden=i===n-1; },true);
  sheet.addEventListener("click",e=>{ const b=e.target.closest("[data-slide]"); if(!b) return;
    const t=sheet.querySelector(".vs-track"); t.scrollBy({left:+b.dataset.slide*t.clientWidth,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"}); });
  function open(p,keep){
    cur=p; const v=saved(p.id);
    curVar=colorOf(p); if(!p.variants.some(x=>x.id===curVar)) curVar=p.variants[0].id;
    ans=v&&v.v===1?{size:v.size,price:v.price,qty:v.qty}:{size:read(K_SIZE,{})[p.sizes]||""};   // the size they gave last time is already picked
    try{ utrack("merch-open",{item:p.id}); }catch(_){}
    const list=shown(), i=list.findIndex(x=>x.id===p.id), after=[...list.slice(i+1),...list.slice(0,i)],
      next=after.find(x=>!answered(x))||items.find(x=>x.id!==p.id&&!answered(x))||after[0];   // the next one they have not answered
    sheet.innerHTML=`<button type="button" class="rs-x" data-close aria-label="Close">${X}</button>
      <div class="vs-stage" style="background:${bgOf(p,curVar)}">${gallery(p,`<img class="rs-photo vs-photo" src="${src(curVar)}" alt="${esc(p.name)}" /><img class="rs-photo vs-photo vs-sharp" id="vsSharp" alt="" hidden />`)}</div>
      <div class="rs-body"><h2 id="rsTitle" tabindex="-1">${esc(p.name)}</h2>
        <p class="rs-model"><span id="vsVar">${esc(varLabel(p))}</span></p>
        ${cubes(p,"var",curVar)}
        ${questions(p)}
        <p class="rs-desc">Not for sale yet. Check it if you would buy it, X it if you would not.</p></div>
      <div class="rs-foot vs-foot"><div class="vs-offer" data-offer>${offerBar()}</div><div class="vt-row vt-row-lg" role="group" aria-label="Vote on ${esc(p.name)}">
        <button type="button" class="vt-btn vt-no" data-vote="-1" aria-pressed="false" aria-label="No, skip it">${X}</button>
        <button type="button" class="vt-btn vt-yes" data-vote="1" aria-pressed="false" aria-label="Yes, make it">${CHECK}</button></div>${next?`<button type="button" class="vs-next" data-next="${esc(next.id)}">Next</button>`:""}</div>`;
    paint(p.id); sharpen();
    if(!keep){ back=document.activeElement; document.documentElement.classList.add("rs-lock"); sheet.showModal(); }
    sheet.querySelector("#rsTitle").focus({preventScroll:true});
    sheet.scrollTop=0;
    try{ history.replaceState(null,"","#i="+encodeURIComponent(p.id)); }catch(_){}
  }
  const varLabel=p=>{ const x=p.variants.find(x=>x.id===curVar)||p.variants[0]; return p.cat+(p.variants.length>1?", "+x.label:""); };
  /* never swap src on a picture that is on screen: lay the sharp copy over it once decoded */
  function sharpen(){
    const sharp=sheet.querySelector("#vsSharp"); if(!sharp) return;
    const want=curVar, im=new Image(); im.src=src(want,true);
    (im.decode?im.decode():Promise.resolve()).then(()=>{ if(curVar!==want||!sharp.isConnected) return; sharp.src=im.src; sharp.hidden=false; }).catch(()=>{});
  }
  sheet.addEventListener("close",()=>{ document.documentElement.classList.remove("rs-lock");
    try{ history.replaceState(null,"",location.pathname+location.search+(cat?"#c="+encodeURIComponent(cat):"")); }catch(_){}
    if(back&&back.isConnected) back.focus(); });
  sheet.addEventListener("click",e=>{
    if(e.target===sheet||e.target.closest("[data-close]")){ sheet.close(); return; }
    const t=e.target.closest("[data-var]");
    if(t&&cur){ curVar=t.dataset.var;
      sheet.querySelectorAll("[data-var]").forEach(b=>b.setAttribute("aria-pressed",String(b===t)));
      const base=sheet.querySelector(".vs-photo"), sharp=sheet.querySelector("#vsSharp");
      sharp.hidden=true; base.src=src(curVar); sheet.querySelector(".vs-stage").style.background=bgOf(cur,curVar); sheet.querySelector("#vsVar").textContent=varLabel(cur); sharpen();
      setColor(cur,curVar);
      return; }
    const n=e.target.closest("[data-next]");
    if(n){ const p=items.find(x=>x.id===n.dataset.next); if(p) open(p,true); }
  });
  sheet.addEventListener("change",e=>{
    const k=e.target.name; if(!cur||!["size","qty","price"].includes(k)) return;
    ans[k]=e.target.value;
    if(k===need(cur)) sheet.querySelector("#vsErr").hidden=true;
    // A price added to an otherwise unchanged, confirmed pick is an explicit answer.
    // Never commit a preview color or a pending size or quantity edit this way.
    const prior=saved(cur.id);
    if(k==="price"&&prior?.v===1&&prior.variant===curVar&&
       (prior.size||"")===(ans.size||"")&&(prior.qty||"")===(ans.qty||"")&&prior.price!==ans.price){
      setVote(cur,curVar,1,ans);
    }else paint(cur.id);
  });
  sheet.addEventListener("click",e=>{
    const b=e.target.closest("[data-vote]"); if(!b||!cur) return;
    const vote=+b.dataset.vote, k=need(cur);
    if(vote===1&&!ans[k]){
      const er=sheet.querySelector("#vsErr"); er.textContent=k==="size"?"Pick your size first.":"Pick how many first."; er.hidden=false;
      const f=sheet.querySelector(`[data-q="${k}"]`); f.scrollIntoView({block:"center"}); f.querySelector("input").focus({preventScroll:true});
      return;
    }
    const first=vote===1&&!known()&&!read(K_ASK,0), before=left();
    setVote(cur,curVar,vote,ans);
    try{ utrack("merch-vote",{item:cur.id,vote:vote===1?"check":"x"}); }catch(_){}
    if(first||(!known()&&before&&!left())){ write(K_ASK,1); openCart(); }      // the first check asks who they are, and so does reaching the offer
  });
  grid.addEventListener("click",e=>{ const q=e.target.closest("[data-cube]"); if(q){ const p=items.find(x=>x.id===q.closest("[data-tile]").dataset.tile); if(p) setColor(p,q.dataset.cube); return; }
    const b=e.target.closest("[data-item]"); if(b){ const p=items.find(x=>x.id===b.dataset.item); if(p) open(p); } });
  catsEl.addEventListener("click",e=>{ const b=e.target.closest("button"); if(!b) return;
    cat=b.dataset.cat||""; if(cat===FAV){ favFailed=false; loadFavs(); } render();      // fresh votes every time the star is tapped
    try{ history.replaceState(null,"",location.pathname+location.search+(cat?"#c="+encodeURIComponent(cat):"")); }catch(_){} });

  /* Who picked it. Name and phone are saved against this browser's visitor id, so every pick,
     past and future, belongs to a person. The text box is separate and optional: only a tick
     writes a consent record (sms-optin), and nobody is texted without one. */
  const known=()=>!!read(K_WHO,null);
  const whoForm=id=>known()?`<p class="vs-note">You are signed in as ${esc(read(K_WHO,{}).name||"you")}. Every pick saves to your number.</p>`:`<form class="vw" id="${id}" novalidate>
      <p class="hp" aria-hidden="true"><label>Leave this empty <input name="bot-field" tabindex="-1" autocomplete="off" /></label></p>
      <input type="text" name="name" required maxlength="80" placeholder="Name" aria-label="Name" autocomplete="name" />
      <input type="tel" name="phone" required maxlength="24" placeholder="Phone" aria-label="Mobile number" autocomplete="tel" inputmode="tel" />
      <input type="email" name="email" maxlength="200" placeholder="Email (optional)" aria-label="Email, optional" autocomplete="email" />
      <input type="text" name="instagram" maxlength="31" placeholder="Instagram (optional)" aria-label="Instagram, optional" autocapitalize="none" autocorrect="off" spellcheck="false" />
      <label class="merch-consent"><input type="checkbox" name="consent" /><span>${esc(MERCH_DISCLOSURE)}</span></label>
      <button type="submit" class="btn btn-primary">Save my picks</button>
      <p class="vw-fine">We use this to match your picks to you. Tick the box if you want a text when they drop. <a href="privacy.html">Privacy</a></p>
      <p class="vw-err" role="alert" hidden></p></form>`;
  document.addEventListener("input",e=>{ if(e.target.closest(".vw")) e.target.setCustomValidity(""); });
  document.addEventListener("submit",e=>{
    const f=e.target.closest(".vw"); if(!f) return; e.preventDefault();
    const n=f.elements.name, ph=f.elements.phone, em=f.elements.email, er=f.querySelector(".vw-err"), b=f.querySelector("button");
    let d=ph.value.replace(/\D/g,""); if(d.length===11&&d[0]==="1") d=d.slice(1);
    n.setCustomValidity(n.value.trim()?"":"Enter your name.");
    ph.setCustomValidity(d.length===10&&!"01".includes(d[0])&&!"01".includes(d[3])?"":"Enter a 10 digit US mobile number.");
    if(em.validity.typeMismatch) em.setCustomValidity("Check the email, or leave it empty.");
    if(!f.reportValidity()) return;
    const name=n.value.trim(), yes=f.elements.consent.checked, bot=f.elements["bot-field"].value;
    const go=(u,b)=>fetch(u,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(r=>{ if(!r.ok) throw 0; return r.json(); });
    b.disabled=true; er.hidden=true;
    const id=vid(); let mine=[];
    go(VOTES_URL,{who:{name,phone:d,email:em.value.trim(),instagram:f.elements.instagram.value.trim()},visitor_id:id,"bot-field":bot})
      .then(j=>{ mine=j.done||[]; if(j.unlocked) write(K_OFFER,1);
        /* saved. The text signup is separate, so if it fails nobody has to type this twice. */
        write(K_WHO,{name:name.split(/\s+/)[0],vid:id}); addDone(mine);
        try{ track("Lead",{content_category:"merch"}); utrack("merch-who",{texts:yes?"yes":"no"}); }catch(_){}
        const inSheet=sheet.contains(f);
        paintWho(); count(); finish(); if(inSheet) openCart();
        if(yes) go(SMS_OPTIN_URL,{phone:d,name,consent:true,disclosure_key:"dfl-v1",brand:"dartyforlife",source_url:location.href.split("#")[0]+"#merch-picks","bot-field":bot})
          .then(()=>{ try{ localStorage.setItem("dfl-merch-wait","1"); }catch(_){} })
          .catch(()=>{ const t=(inSheet?sheet:document.getElementById("shopWho")).querySelector(".vs-note"); if(t) t.insertAdjacentHTML("afterend",`<p class="vw-err" role="alert">Your picks are saved. The text signup did not go through. <a href="texts.html">Sign up for texts here.</a></p>`); }); })
      .catch(()=>{ b.disabled=false; er.hidden=false; er.textContent="That did not save. Check your signal and try again."; });
  });
  function paintWho(){ const m=document.getElementById("shopWho"); if(m) m.innerHTML=whoForm("whoPage"); }

  /* Cart: everything the visitor checked. Nothing is charged; it is the list we text them about. */
  function openCart(){
    const picks=items.filter(p=>saved(p.id)?.v===1);
    cur=null;
    sheet.innerHTML=`<button type="button" class="rs-x" data-close aria-label="Close">${X}</button>
      <div class="rs-body vc"><h2 id="rsTitle" tabindex="-1">Cart</h2>
        <p class="rs-model">${picks.length?`${picks.length} ${picks.length===1?"pick":"picks"}`:"Nothing in here yet"}</p>
        <p class="rs-desc">${picks.length?"Nothing is charged yet. These are the designs you checked. The ones with the most checks get made first.":"Check a design and it lands here."}</p>
        <ul class="vc-list">${picks.map(p=>{ const v=votes[p.id], x=p.variants.find(x=>x.id===v.variant)||p.variants[0];
          return `<li data-pick="${esc(p.id)}"><button type="button" class="vc-open" data-cart-item="${esc(p.id)}"><img src="${src(x.id)}" alt="" /><span><b>${esc(p.name)}</b><small>${esc(p.cat)}${p.variants.length>1?", "+esc(x.label):""}${v.size?", size "+esc(v.size):v.qty?", "+esc(v.qty):""}</small></span></button>
            <button type="button" class="vc-x" data-cart-remove="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">${X}</button></li>`; }).join("")}</ul>
        <div data-offer>${offerBar()}</div>
        ${picks.length||!left()?whoForm("whoCart"):""}</div>
      ${(picks.length||!left())&&!known()?"":`<div class="rs-foot"><button type="button" class="btn btn-primary" data-close>Keep looking</button></div>`}`;
    if(!sheet.open){ back=document.activeElement; document.documentElement.classList.add("rs-lock"); sheet.showModal(); }
    sheet.querySelector("#rsTitle").focus({preventScroll:true});
    sheet.scrollTop=0;
    try{ history.replaceState(null,"","#cart"); }catch(_){}
  }
  sheet.addEventListener("click",e=>{
    const o=e.target.closest("[data-cart-item]"), r=e.target.closest("[data-cart-remove]");
    if(o){ const p=items.find(x=>x.id===o.dataset.cartItem); if(p&&saved(p.id)){ setColor(p,saved(p.id).variant); open(p,true); } }
    else if(r){ const p=items.find(x=>x.id===r.dataset.cartRemove); if(p&&saved(p.id)){ const id=saved(p.id).variant; delete votes[p.id]; write(K_VOTES,votes); doneIds.delete(p.id); setDone(doneIds); send(p.id,id,0); paint(p.id); count(); try{ dflCart(); }catch(_){} openCart(); } }
  });
  document.addEventListener("click",e=>{ if(!e.target.closest("#shopGo")) return;
    if(e.target.closest("#shopGo").dataset.name){ openCart(); return; }
    const p=shown().find(x=>!answered(x))||items.find(x=>!answered(x)); if(p) open(p); else openCart(); });
  document.addEventListener("click",e=>{ const c=e.target.closest("#cartBtn"); if(c&&items.length){ e.preventDefault(); openCart(); } });

  function fromHash(){
    if(location.hash==="#cart"){ openCart(); return; }
    const h=decodeURIComponent(location.hash.slice(1)), m=h.match(/^(i|c)=(.+)$/); if(!m) return;
    if(m[1]==="c"){ const c=items.length&&[FAV,...new Set(items.flatMap(p=>[p.cat,p.line]).filter(Boolean))].find(x=>x.toLowerCase()===m[2].toLowerCase()); if(c){ cat=c; render(); } }
    else { const p=items.find(x=>x.id===m[2]||x.legacyId===m[2]); if(p) open(p); }
  }

  fetch("shop-catalog.json",{cache:"no-cache"}).then(r=>r.ok?r.json():Promise.reject()).then(j=>{
    items=(j.items||[]).filter(p=>p.id&&p.name&&p.variants&&p.variants.length); ver=esc(j.v||"");
    if(!items.length) return;                    // nothing real to show: the page stays as it was
    const cats=[...(j.lines||[]).filter(c=>items.some(p=>p.line===c)),...(j.cats||[]).filter(c=>items.some(p=>p.cat===c))];   // lines first, then types
    catsEl.innerHTML=`<button type="button" class="rq-chip fav-chip" data-cat="${FAV}" aria-pressed="false" aria-label="Darty Favorites" title="Darty Favorites">${STAR}</button><button type="button" class="rq-chip" data-cat="" aria-pressed="true">All</button>`+cats.map(c=>`<button type="button" class="rq-chip" data-cat="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join("");
    intro.hidden=false; grid.hidden=false; grid.classList.add("vt-grid");
    if(typeof dflUseCatalog==="function") dflUseCatalog(items);
    paintWho(); render(); count(); loadFavs(); fromHash(); flush(); hello();
  }).catch(()=>{ intro.hidden=false; intro.querySelector("p").textContent="The store did not load. Check your signal and pull down to refresh."; const w=document.querySelector(".shop-wait"); if(w) w.hidden=true; });
})();

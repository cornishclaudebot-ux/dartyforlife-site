/* DARTYFORLIFE merch. Loaded on shop.html only, after app.js (uses esc, sendLead, submitHonest).

   PRODUCTS stays empty until real stock exists. An item appears only when it has a
   real photo, a real price and a real checkout link, so nothing unfinished can show.

   Shape:
   { id:"desert-hat", name:"...", desc:"...", price:0,          // dollars
     imgs:["desert-hat-1.jpg"],                                 // in media/shop/
     variants:[{ label:"One size", url:"https://buy.stripe.com/...", soldOut:false }] } */
'use strict';
const PRODUCTS=[];

(function(){
  const DIR="media/shop/";
  const grid=document.getElementById("shopGrid"), form=document.getElementById("shopForm"), lede=document.getElementById("shopLede");
  if(!grid||!form) return;
  const okUrl=u=>/^https:\/\/(buy|checkout)\.stripe\.com\//.test(u||"");
  const ready=PRODUCTS.filter(p=>p.price>0&&p.imgs&&p.imgs.length&&p.variants&&p.variants.length&&p.variants.every(v=>v.soldOut||okUrl(v.url)));
  const money=n=>"$"+(Number.isInteger(n)?n:n.toFixed(2));
  const gone=p=>p.variants.every(v=>v.soldOut);
  const X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  form.addEventListener("submit",e=>{
    e.preventDefault();
    submitHonest(form,sendLead("list",form),"shopMsg","input, button[type=submit], .list-fine");
  });
  if(!ready.length) return;

  lede.hidden=true; form.hidden=true; grid.hidden=false;
  grid.innerHTML=ready.map(p=>`<button type="button" class="rt" data-item="${esc(p.id)}">
    <img src="${DIR}${esc(p.imgs[0])}" alt="" width="640" height="640" loading="lazy" decoding="async" />
    <span>${esc(p.name)}</span><span class="shop-price">${gone(p)?"Sold out":money(p.price)}</span></button>`).join("");

  const sheet=document.createElement("dialog");
  sheet.className="rs"; sheet.setAttribute("aria-labelledby","rsTitle");
  document.body.appendChild(sheet);
  let back=null;
  function open(p){
    const src=f=>DIR+esc(f), first=p.variants.findIndex(v=>!v.soldOut);
    sheet.innerHTML=`<button type="button" class="rs-x" data-close aria-label="Close">${X}</button>
      <img class="rs-photo" id="rsMain" src="${src(p.imgs[0])}" alt="${esc(p.name)}" />
      ${p.imgs.length>1?`<div class="rs-thumbs">${p.imgs.map((f,i)=>`<button type="button" data-thumb="${src(f)}" aria-label="Photo ${i+1}" aria-pressed="${i===0}"><img src="${src(f)}" alt="" /></button>`).join("")}</div>`:""}
      <div class="rs-body"><h2 id="rsTitle">${esc(p.name)}</h2><p class="rs-model">${money(p.price)}</p>
        ${p.desc?`<p class="rs-desc">${esc(p.desc)}</p>`:""}
        <fieldset class="shop-sizes"><legend>Size</legend>${p.variants.map((v,i)=>`<label class="rq-chip"><input type="radio" name="size" value="${i}" ${v.soldOut?"disabled":""} ${i===first?"checked":""} /><span>${esc(v.label)}</span></label>`).join("")}</fieldset></div>
      <div class="rs-foot"><a class="btn btn-primary" id="shopBuy">Buy now</a></div>`;
    const buy=sheet.querySelector("#shopBuy");
    if(first<0){ buy.textContent="Sold out"; buy.setAttribute("aria-disabled","true"); }
    else buy.href=p.variants[first].url;
    sheet.onchange=e=>{ if(e.target.name==="size") buy.href=p.variants[+e.target.value].url; };
    back=document.activeElement;
    document.documentElement.classList.add("rs-lock");
    sheet.showModal(); sheet.scrollTop=0;
  }
  sheet.addEventListener("close",()=>{ document.documentElement.classList.remove("rs-lock"); if(back&&back.isConnected) back.focus(); });
  sheet.addEventListener("click",e=>{
    if(e.target===sheet||e.target.closest("[data-close]")){ sheet.close(); return; }
    const t=e.target.closest("[data-thumb]");
    if(t){ sheet.querySelector("#rsMain").src=t.dataset.thumb;
      sheet.querySelectorAll("[data-thumb]").forEach(b=>b.setAttribute("aria-pressed",String(b===t))); }
  });
  grid.addEventListener("click",e=>{ const b=e.target.closest("[data-item]"); if(b) open(ready.find(p=>p.id===b.dataset.item)); });
})();

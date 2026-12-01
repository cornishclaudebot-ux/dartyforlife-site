/* DARTYFORLIFE rentals: gear data, photo grid, tap sheet and quote form.
   Loaded on rentals.html only, after app.js (uses esc, sendLead, submitHonest).
   Specs come from manufacturer and retailer pages. Photos: t/ = square tiles, s/ = sheet sizes. */
'use strict';
const GEAR_DIR="media/gallery/gear/";
const GEAR=[
 {"id":"truss","name":"30x40 ft Truss","model":"Global Truss F34 box truss, 30x40 ft","imgs":["truss-booth.jpg","truss-corner.jpg"],"desc":"A full 30-by-40-foot ground-support structure in Global Truss F34, the TUV-approved box truss behind professional stage rigs worldwide. Four-point square section means it spans, towers, and takes load from any side.","specs":[["System","Global Truss F34, 290mm square section"],["Material","EN-AW 6082 T6 aluminum"],["Certification","TUV-approved system"],["Connections","Conical couplers, pins, R-clips"],["Rating","Published load-span tables, spans to 18m"]]},
 {"id":"stage","name":"Stage Decks","model":"ARTFOX Easy Stage","imgs":["stage-lead.jpg","stage-joined.jpg","stage-folded.jpg"],"desc":"Forty 4 by 4 foot stage decks that lock together into whatever stage your event needs: one big headliner stage, a DJ riser, a runway, or an extension off a venue's existing stage. Legs adjust from 2 feet up to 3.3 feet tall, so it works as a low riser or a raised performance stage.","specs":[["Decks","40 in inventory"],["Deck size","4 x 4 ft (16 sq ft each)"],["Total surface","Up to 640 sq ft"],["Heights","2 ft to 3.3 ft, adjustable"],["Example sizes","16 x 40 ft, 20 x 32 ft, 24 x 24 ft"],["Service","Drop off, setup and teardown included by our crew"]]},
 {"id":"cdj","name":"Pioneer CDJ-3000","imgs":["cdj-o2.jpg","cdj-o1.jpg","cdj-o3.jpg","cdj-o4.jpg"],"desc":"The global club-standard professional player and the deck our own headliners play on. A 9-inch HD touchscreen, low-latency jog wheel, and 8 hot cues, playing straight off USB or SD prepared in rekordbox.","specs":[["Display","9\" HD touchscreen"],["Audio","96 kHz / 32-bit float DAC"],["Sources","USB-A, SD, USB-B, gigabit Pro DJ Link"],["Performance","8 hot cue keys, beat jump, key sync"],["Weight","12.1 lb"]]},
 {"id":"xdj","name":"Pioneer XDJ-XZ","imgs":["xdj-front-clean.jpg","xdj-o2.jpg","xdj-o4.jpg"],"desc":"Pioneer's flagship all-in-one: two club-style decks and a 4-channel DJM-style mixer in a single console. Full-size jogs with displays, a 7-inch touchscreen, and 16 performance pads. Standalone playback runs two channels; channels 3 and 4 take external players.","specs":[["Mixer","4-channel club layout (2 standalone)"],["Display","7\" touchscreen + on-jog displays"],["FX","6 Sound Color FX + 14 Beat FX, 16 pads"],["Software","rekordbox standalone · Serato DJ Pro"],["I/O","3 USB, XLR master, 2 mic inputs"],["Weight","28.7 lb"]]},
 {"id":"kspk","name":"QSC K-Series Speaker","model":"QSC K-Series powered top","imgs":["kspk-o1.jpg","kspk-o2.jpg","kspk-o4.jpg","kspk-o3.jpg"],"desc":"The powered speaker line you hear at pro events everywhere. A woofer and compression driver pushed by a built-in Class-D amplifier with onboard DSP, so one box on a pole delivers full club-level sound.","specs":[["Available","4"],["Amplifier","Class-D, up to 2,000W peak (K.2 line)"],["Design","Two-way: woofer + 1.4\" compression driver"],["DSP","Factory presets + savable scenes"],["Rigging","Pole mount + tilt-back angles"],["I/O","XLR combo in, XLR thru"]]},
 {"id":"ksub","name":"QSC KS118 Subwoofer","model":"QSC KS118 · 18\" · 3,600W","imgs":["ksub-o1.jpg","ksub-o2.jpg","ksub-o3.jpg","ksub-o4.jpg","ksub-o5.jpg","ksub-o6.jpg"],"desc":"The QSC KS118: an 18-inch powered subwoofer with 3,600 watts of peak Class-D power in a rolling birch cabinet. It fills in everything the tops don't reach. Rent one for warmth or four for a real dance floor.","specs":[["Available","4"],["Driver","18-inch long-excursion woofer"],["Amplifier","Class-D, 3,600W peak"],["Low end","Down to 35 Hz · 136 dB max SPL"],["Build","Birch cabinet, steel grille, casters"],["Rigging","M20 pole socket for a top"],["DSP","Crossover presets + savable scenes"]]},
 {"id":"haze","name":"Haze Machine","model":"ADJ Entourage","imgs":["haze-o2.jpg","haze-o1.jpg","haze-o3.jpg","haze-o4.jpg"],"desc":"A touring-grade faze machine built permanently into its own flight case, so it rolls in show-ready. It fills the room with a fine, even mist that hangs in the air and turns every light into a visible beam. Thicker than a hazer, thinner than a fogger.","specs":[["Output","15,000 CFM"],["Heater","1,400W (~1,500W total draw)"],["Warm-up","45 seconds"],["Tank","External 5.6L"],["Control","LED panel + 3-pin and 5-pin DMX"],["Build","47 lb, integrated flight case"],["Note","Haze fluid sold separately (water-based)"]]},
 {"id":"fog","name":"Fog Machine","model":"CHAUVET DJ Hurricane 1800 Flex","imgs":["fog-right.jpg","fog-o4.jpg","fog-left.jpg","fog-back.jpg"],"desc":"A high-output water-based fog machine whose nozzle pivots through 180 degrees: vertical bursts, angled stage cover, or floor-hugging fog. Built for clubs, big parties, and haunted-house-scale effects.","specs":[["Output","25,000 CFM"],["Tank","1 gal · 30 mL/min consumption"],["Power","1,190W @ 120V"],["Nozzle","180° adjustable angle"],["Control","1-ch DMX + wired timer remote"],["Weight","19.6 lb"],["Note","Fog fluid sold separately (water-based)"]]},
 {"id":"bubble","name":"Bubble Machine","model":"Jacmui 3-Nozzle Volcano Bubble Machine","imgs":["bubble-w1.jpg","bubble-w2.jpg","bubble-w3.jpg","bubble-action.jpg"],"desc":"A three-nozzle volcano bubble machine ringed with RGBW LEDs. Three bubble wheels fire continuous streams upward while the light ring colors them as they fly, and the no-leak fluid system keeps the floor dry.","specs":[["Design","3-nozzle volcano head"],["Lighting","Built-in RGBW LED ring"],["Aim","Adjustable air outlet angle"],["Fluid system","No-leak reservoir, keeps floors dry"],["Power","120V"],["Note","Bubble solution sold separately"]]},
 {"id":"gen","name":"Generator","model":"FIRMAN Tri Fuel 10,000/8,000W (T08072)","imgs":["gen-t08072.jpg"],"desc":"A tri-fuel workhorse that runs on gasoline, propane, or natural gas, with 10,000 starting watts and push-button electric start. Enough clean power to run our full rig, speakers, subs, decks, fog, and lights, completely off-grid, with CO Alert safety built in.","specs":[["Output (gas)","10,000 starting / 8,000 running watts"],["Output (LPG / NG)","7,250W / 5,500W running"],["Engine","439cc, electric + recoil start"],["Runtime","Up to 12 hrs at 25% load, 8-gal tank"],["Outlets","14-50R 50A, L14-30R 30A twist-lock, L5-30R 30A twist-lock, 20A 120V GFCI duplex"],["Safety","CO Alert auto-shutdown, low-oil shutoff"],["Noise / weight","74 dB at 1/4 load · 213 lb"]]},
 {"id":"foam1","name":"HD Pro Foam Cannon","model":"Foam Daddy HD Pro Stacker","imgs":["foam-o3.jpg","foam-o1.jpg","foam-o7-fit.jpg","foam-o6-fit.jpg"],"desc":"FoamDaddy's flagship professional cannon, the machine behind commercial foam parties. It throws dense, stackable foam up to 30 feet and blankets roughly a 30 by 30 foot party zone.","specs":[["Throw distance","Up to 30 ft"],["Coverage","~30 x 30 ft zone"],["Power","110V · ~9A with pump"],["Weight","42 lb"],["Includes","Wireless remote, pump, 10-ft hose, tripod"],["Runtime","~4 hrs per solution batch"],["Note","Foam solution sold separately"]]},
 {"id":"foam2","name":"Large Foam Cannon","imgs":["foam2-o1.jpg","foam2-o2.jpg","foam2-o3-fit.jpg","foam2-o4-fit.jpg"],"desc":"FoamDaddy's Large Foam Cannon on its swivel tripod mount. It pumps out volumes of foam from an elevated position, throwing 20 to 24 feet and blanketing a 30 by 30 foot zone up to 4 feet deep. Run it solo or cross-fire with the HD Pro Stacker for full-lot coverage.","specs":[["Throw distance","20 to 24 ft"],["Coverage","~30 x 30 ft zone, up to 4 ft deep"],["Output","5,500 CFM"],["Power","110V · 13A with pump"],["Size / weight","22 x 20 x 22 in · 39 lb"],["Includes","Submersible pump, tripod, hose, 22-ft cord"],["Note","Foam solution sold separately"]]}
];

(function(){
  const grid=document.getElementById("gearGrid"), form=document.getElementById("rentForm");
  if(!grid||!form) return;
  const picks=document.getElementById("gearChecks"), openBtn=document.getElementById("rentOpen");
  const X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  grid.innerHTML=GEAR.map(g=>`<button type="button" class="rt" data-gear="${g.id}">
    <img src="${GEAR_DIR}t/${g.id}.jpg" alt="" width="640" height="640" loading="lazy" decoding="async" />
    <span>${esc(g.name)}</span></button>`).join("");
  picks.insertAdjacentHTML("beforeend",GEAR.map(g=>
    `<label class="rq-chip"><input type="checkbox" name="equipment" value="${esc(g.name)}" /><span>${esc(g.name)}</span></label>`).join(""));

  /* quote form stays folded until asked for */
  form.classList.add("rq-closed");
  function openForm(pick){
    if(pick){ const box=picks.querySelector(`input[value="${CSS.escape(pick)}"]`); if(box) box.checked=true; }
    form.classList.remove("rq-closed"); if(openBtn) openBtn.hidden=true;
    form.scrollIntoView({behavior:"smooth",block:"start"});
    form.elements.name.focus({preventScroll:true});
  }
  if(openBtn) openBtn.addEventListener("click",e=>{ e.preventDefault(); openForm(); });
  if(location.hash==="#rentForm") openForm();

  /* tap sheet */
  const sheet=document.createElement("dialog");
  sheet.className="rs"; sheet.setAttribute("aria-labelledby","rsTitle");
  document.body.appendChild(sheet);
  let returnTo=null, pending=null;
  function openSheet(g){
    const src=f=>GEAR_DIR+"s/"+f;
    sheet.innerHTML=`<button type="button" class="rs-x" data-rs-close aria-label="Close">${X}</button>
      <img class="rs-photo" id="rsMain" src="${src(g.imgs[0])}" alt="${esc(g.model||g.name)}" />
      ${g.imgs.length>1?`<div class="rs-thumbs">${g.imgs.map((f,i)=>`<button type="button" data-rs-thumb="${src(f)}" aria-label="Photo ${i+1}" aria-pressed="${i===0}"><img src="${src(f)}" alt="" loading="lazy" /></button>`).join("")}</div>`:""}
      <div class="rs-body">
        <h2 id="rsTitle">${esc(g.name)}</h2>
        ${g.model?`<p class="rs-model">${esc(g.model)}</p>`:""}
        <p class="rs-desc">${esc(g.desc)}</p>
        <dl>${g.specs.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      </div>
      <div class="rs-foot"><button type="button" class="btn btn-primary" data-rs-quote="${esc(g.name)}">Request a quote</button></div>`;
    returnTo=document.activeElement;
    document.documentElement.classList.add("rs-lock");
    sheet.showModal(); sheet.scrollTop=0;
  }
  sheet.addEventListener("close",()=>{
    document.documentElement.classList.remove("rs-lock");
    if(pending){ const p=pending; pending=null; openForm(p); }
    else if(returnTo&&returnTo.isConnected) returnTo.focus();
  });
  sheet.addEventListener("click",e=>{
    if(e.target===sheet||e.target.closest("[data-rs-close]")){ sheet.close(); return; }
    const th=e.target.closest("[data-rs-thumb]");
    if(th){ document.getElementById("rsMain").src=th.dataset.rsThumb;
      sheet.querySelectorAll("[data-rs-thumb]").forEach(t=>t.setAttribute("aria-pressed",String(t===th))); return; }
    const q=e.target.closest("[data-rs-quote]");
    if(q){ pending=q.dataset.rsQuote; sheet.close(); }
  });
  grid.addEventListener("click",e=>{
    const t=e.target.closest("[data-gear]"); if(!t) return;
    const g=GEAR.find(x=>x.id===t.dataset.gear); if(g) openSheet(g);
  });

  /* submit: same leads endpoint and attribution as every other form on the site */
  const first=()=>picks.querySelector('input[name="equipment"]');
  picks.addEventListener("change",()=>first().setCustomValidity(""));
  form.addEventListener("submit",e=>{
    e.preventDefault();
    first().setCustomValidity(picks.querySelector("input:checked")?"":"Pick at least one item.");
    if(!form.reportValidity()) return;
    submitHonest(form,sendLead("rental",form,["equipment"]),"rentMsg",".rq-fields");
  });
})();

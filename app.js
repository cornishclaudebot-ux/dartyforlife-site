/* ============================================================
   DARTYFORLIFE — shared app logic + data (all pages)
   Chrome (nav/footer/modal) is JS-mounted like the44.live.
   Events auto-refresh daily: a GitHub Action rewrites events.json
   from the Posh API; this file fetches it at runtime and merges it
   over the baked-in fallback below. window.DFL exports the beat
   clock for the canvas FX modules.
   ============================================================ */
'use strict';

const CONFIG = {
  posh:    "https://posh.vip/g/dartyforlife",
  ig:      "https://instagram.com/dartyforlife",
  tt:      "https://tiktok.com/@dartyforlife",
  fb:      "https://facebook.com/dartyforlife",
  snap:    "https://www.snapchat.com/add/dartyforlife",
  email:   "contact@dartyforlife.com",
  bus:     "https://www.wildwestpartybus.com/",   // partner · Wild West Party Bus
  stratus: "4344 W Indian School Rd, Phoenix, AZ 85031",
  the44:   "4494 W Peoria Ave, Glendale, AZ 85302",
  ocho:    "715 S Rural Rd, Tempe, AZ 85281"
};
CONFIG.mapStratus      = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(CONFIG.stratus);
CONFIG.mapStratusApple = "https://maps.apple.com/?q=" + encodeURIComponent(CONFIG.stratus);
CONFIG.map44           = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(CONFIG.the44);
CONFIG.mapOcho         = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(CONFIG.ocho);

/* ---- Posh conversion tracking ----
   Every ticket link that leaves this site carries ?t=website. Posh reads that
   param and buckets the visit + any purchase under a "website" tracking link,
   visible per event at Team & tracking → Tracking links (page visits, tickets
   sold, conversion rate, revenue). Pure URL param: no webhook, no stored
   credentials, no third-party integration — it just rides the ticket URL. */
/* Source-aware: a landing URL with ?src=tiktok (the TikTok bio link points at
   dartyforlife.com/tiktok, which redirects here with that param) makes every
   Posh link carry t=site-tiktok instead of t=website, so Posh reports TikTok
   bio traffic and sales as their own tracking-link row. The source sticks for
   the session so later page views still tag correctly. Same for any ?src=. */
const TRK = (() => {
  const clean = (v) => (v || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
  let src = "";
  try { src = clean(new URLSearchParams(location.search).get("src")); } catch (e) {}
  try {
    if (src) sessionStorage.setItem("dfl_src", src);
    else src = clean(sessionStorage.getItem("dfl_src"));
  } catch (e) {}
  return src ? "site-" + src : "website";
})();
const withTrk = (u) => u + (u.includes("?") ? "&" : "?") + "t=" + TRK;
/* Static Posh links baked into the HTML carry t=website; retag them to the live source. */
if (TRK !== "website") {
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll('a[href*="posh.vip"]').forEach((a) => {
      a.href = a.href.replace(/([?&])t=website(?=&|$)/, "$1t=" + TRK);
    });
  });
}

/* ============================================================
   TRACKING — cookies, first-party attribution, Meta pixel.

   1. dfl_vid   a random visitor id, 1st-party, 2 years.
   2. dfl_first first-touch source (utm / referrer / t= tag) + landing page
                + timestamp, written ONCE and never overwritten, so a lead
                is credited to the ad that actually found them, not the
                last page they happened to be on.
   3. Meta pixel 1677287853642495 ("Club Pixel", the DartyForLife ad
      account's own — Foam Nation's pixel deliberately stays off this site
      per the audience-separation rule). It sets _fbp/_fbc, which is what
      makes site visitors retargetable and feeds the existing Custom
      Audiences + Lookalikes on act_1800256557597640.

   Honors Global Privacy Control and Do Not Track: if a visitor's browser
   sends either, the Meta pixel never loads and only the first-party id is
   kept. See privacy.html.
   ============================================================ */
const COOKIE_DAYS=730;
function setCookie(k,v,days){
  try{
    const d=new Date(Date.now()+days*864e5);
    document.cookie=`${k}=${encodeURIComponent(v)};expires=${d.toUTCString()};path=/;SameSite=Lax`+
      (location.protocol==="https:"?";Secure":"");
  }catch(_){}
}
function getCookie(k){
  try{
    return document.cookie.split("; ").reduce((a,c)=>{
      const i=c.indexOf("="); return c.slice(0,i)===k?decodeURIComponent(c.slice(i+1)):a;
    },"");
  }catch(_){ return ""; }
}
const privacyOptOut = (navigator.globalPrivacyControl===true) ||
                      navigator.doNotTrack==="1" || window.doNotTrack==="1";

const TRACK=(function(){
  let vid=getCookie("dfl_vid");
  if(!vid){
    vid=(crypto&&crypto.randomUUID)?crypto.randomUUID()
        :Date.now().toString(36)+Math.random().toString(36).slice(2,10);
  }
  setCookie("dfl_vid",vid,COOKIE_DAYS);                 // refresh the window on every visit

  /* First touch wins, but the cookie must be REWRITTEN every visit, not just
     created. Browsers cap JS-set cookies (400 days generally, 7 days under
     Safari ITP — which is exactly where Instagram in-app traffic lives), so a
     write-once cookie quietly expires and the next pageview re-derives first
     touch from document.referrer, i.e. our own hostname. That turns a real
     paid campaign into a self-referral while dfl_vid survives, so the damage
     is invisible downstream. Re-stamping the same value keeps it alive. */
  let first=getCookie("dfl_first");
  if(!first){
    const q=new URLSearchParams(location.search);
    const src=q.get("utm_source")||q.get("t")||
      (document.referrer?(function(){try{return new URL(document.referrer).hostname;}catch(_){return "";}})():"")||"direct";
    first=JSON.stringify({src,
      medium:q.get("utm_medium")||"",campaign:q.get("utm_campaign")||"",
      seg:q.get("v")||"",landing:location.pathname,ts:new Date().toISOString().slice(0,10)});
  }
  // dfl_first records which ad found you, so it is advertising attribution and
  // is suppressed under GPC / DNT. dfl_vid stays: it is a functional id only.
  if(!privacyOptOut) setCookie("dfl_first",first,COOKIE_DAYS);
  let firstObj={}; try{ firstObj=JSON.parse(first)||{}; }catch(_){}
  return { vid, first:privacyOptOut?{}:firstObj };
})();

(function metaPixel(){
  if(privacyOptOut) return;                       // respect GPC / DNT
  const ID="1677287853642495";
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
  n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}
  (window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  window.fbq('init',ID);
  window.fbq('track','PageView');
})();
// fbq is only present when tracking is allowed, so every call goes through this
function track(ev,params){ try{ if(window.fbq) window.fbq('track',ev,params||{}); }catch(_){} }

/* ---- HEAD COUNTS ("X going") — OFF ----
   Aiden's call 2026-08-03: no head counts anywhere on the site until he says
   to turn them on. This ONE switch controls all of them: the per-event card
   pills and the "Going to the next one" stat tile. Flip to true to restore
   both; the live per-sale pipeline keeps running either way, so the numbers
   are correct the moment it comes back on. */
const SHOW_GOING = false;

/* ---- inline SVG icons (no emojis) ---- */
const IC = {
  ig:'<svg viewBox="0 0 24 24"><path d="M12 2.2c3.2 0 3.6 0 4.9.07 3.3.15 4.8 1.7 5 5 .06 1.3.07 1.7.07 4.9s0 3.6-.07 4.9c-.2 3.3-1.7 4.8-5 5-1.3.06-1.7.07-4.9.07s-3.6 0-4.9-.07c-3.3-.2-4.8-1.7-5-5C2.04 15.6 2 15.2 2 12s0-3.6.07-4.9c.2-3.3 1.7-4.8 5-5C8.4 2.2 8.8 2.2 12 2.2zm0 4.8a5 5 0 100 10 5 5 0 000-10zm0 8.2a3.2 3.2 0 110-6.4 3.2 3.2 0 010 6.4zm5.2-9.4a1.2 1.2 0 100 2.4 1.2 1.2 0 000-2.4z"/></svg>',
  tt:'<svg viewBox="0 0 24 24"><path d="M16.5 5.8a4.8 4.8 0 01-3-1.3v8.8a5.5 5.5 0 11-5.5-5.5c.3 0 .6 0 .8.07v2.8a2.7 2.7 0 102 2.6V2h2.7a4.8 4.8 0 003 4.2z"/></svg>',
  fb:'<svg viewBox="0 0 24 24"><path d="M22 12a10 10 0 10-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.5 2.9h-2.3v7A10 10 0 0022 12z"/></svg>',
  snap:'<svg viewBox="0 0 24 24"><path d="M12 2.1c2.9 0 4.9 2.1 4.9 4.9 0 .8-.05 1.6-.1 2.3.42-.25.9-.4 1.35-.24.6.2.95.8.75 1.35-.22.6-.98.92-1.6 1.2-.5.23-.9.42-.9.72 0 .6 1.4 2.35 3.4 2.95.5.15.72.6.5 1-.3.6-1.3.9-2.2 1-.1.5-.2 1-.5 1.2-.4.3-1.1.1-1.9 0-.8-.1-1.5.2-2.2.7-.7.5-1.1.9-1.5.9s-.8-.4-1.5-.9c-.7-.5-1.4-.8-2.2-.7-.8.1-1.5.3-1.9 0-.3-.2-.4-.7-.5-1.2-.9-.1-1.9-.4-2.2-1-.22-.4 0-.85.5-1 2-.6 3.4-2.35 3.4-2.95 0-.3-.4-.49-.9-.72-.62-.28-1.38-.6-1.6-1.2-.2-.55.15-1.15.75-1.35.45-.16.93-.01 1.35.24-.05-.7-.1-1.5-.1-2.3 0-2.8 2-4.9 4.9-4.9z"/></svg>',
  pin:'<svg viewBox="0 0 24 24"><path d="M12 2C8 2 5 5 5 9c0 5 7 13 7 13s7-8 7-13c0-4-3-7-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z"/></svg>',
  cal:'<svg viewBox="0 0 24 24"><path d="M7 2v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2h-2V2h-2v2H9V2zm12 8v10H5V10z"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  chev:'<svg class="ic-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
};

/* ============================================================
   SERIES — the three lines of the brand
   major = monthly headliners · bar = Darty Bars weekly · tempe = DFL Tempe
   scottsdale = Scottsdale Darty Bars
   ============================================================ */
const SERIES = {
  major:{ label:"Headliner",  page:"majors.html" },
  bar:  { label:"Glendale",   page:"bars.html"   },
  tempe:{ label:"Tempe",      page:"tempe.html"  },
  scottsdale:{ label:"Scottsdale", page:"scottsdale.html" }
};
/* Bar Ocho is the ASU lane's home bar; "rack" stays so past Rack nights keep
   classifying. Matched on the VENUE field with a word boundary: a loose
   "rack" also matches "track" in a title or a Spotify link. */
const TEMPE_VENUE = /\brack\b|\bocho\b/;
function classify(ev){
  const hay = ((ev.venue||"") + " " + (ev.city||"") + " " + (ev.title||"")).toLowerCase();
  if(ev.series) return ev.series;                    // explicit wins
  if(hay.includes("stratus")) return "major";
  if(TEMPE_VENUE.test((ev.venue||"").toLowerCase())) return "tempe";
  // after the venue check, so past Rack (Old Town Scottsdale) nights stay Tempe
  if(hay.includes("scottsdale")) return "scottsdale";
  if(hay.includes("tempe"))   return "tempe";
  return "bar";
}

/* ============================================================
   SEGMENT — visitor personalization, privacy-light by design.
   The ONLY input is a ?v= tag we put on our own outbound links
   (segmented emails / ads): ?v=major | ?v=bar | ?v=tempe.
   No tracking, no PII — the tag is just a cohort name kept in
   localStorage so the next visit remembers. Effects: their
   series sorts first on the home grid + one cross-sell popup.
   ============================================================ */
const SEG_KEY="dfl-seg", XS_KEY="dfl-xs-last";
const store={
  get(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } },
  set(k,v){ try{ localStorage.setItem(k,v); }catch(_){} }
};
(function captureSeg(){
  const v=new URLSearchParams(location.search).get("v");
  if(v && SERIES[v]) store.set(SEG_KEY,v);
})();
function getSeg(){ const s=store.get(SEG_KEY); return s&&SERIES[s]?s:null; }

/* ============================================================
   FALLBACK EVENTS — used until events.json loads (and merged
   with it). Announced events not on Posh yet keep url:"" →
   ticket buttons open the storefront. Don't guess slugs.
   ============================================================ */
let EVENTS = [
  {
    "date": "2026-10-29",
    "time": "7:00 PM",
    "title": "FEAR FOREST",
    "url": "fear-forest",
    "pid": "6a46a605593de4e25f2a85f1",
    "venue": "Stratus Event Center",
    "city": "Phoenix, AZ 85031",
    "flyer": "https://images.posh.vip/originals/6aa2714bc0f389b8611c6757",
    "addr": "4344 W Indian School Rd Apt 32, Phoenix, AZ 85031, USA",
    "end": "2026-11-02T02:00",
    "desc": "Ages 18 & over",
    "age": 18,
    "series": "major",
    "sold": 740,
    "low": 20,
    "high": 90,
    "tiers": 14,
    "pricesVerified": true,
    "lat": 33.4961217,
    "lng": -112.1541374
  },
  {
    "date": "2026-10-31",
    "time": "8:00 PM",
    "title": "TY DOLLA $IGN HALLOWEEN",
    "url": "halloween-2026-2",
    "pid": "6a9b2ab6f855209bf6f4cd48",
    "venue": "Stratus Event Center",
    "city": "Phoenix, AZ 85031",
    "flyer": "https://images.posh.vip/originals/6ab2d32d93674e4d780e945b",
    "addr": "4344 W Indian School Rd Apt 32, Phoenix, AZ 85031, USA",
    "end": "2026-11-01T02:00",
    "desc": "AGES 18 & OVER",
    "age": 18,
    "series": "major",
    "sold": 349,
    "low": 49.99,
    "high": 1991.55,
    "tiers": 8,
    "pricesVerified": true,
    "lat": 33.4961217,
    "lng": -112.1541374
  }
];

/* ============================================================
   HELPERS
   ============================================================ */
const MONTHS=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
const WK=["SUN","MON","TUE","WED","THU","FRI","SAT"];
// All events are in Phoenix (UTC-07:00 year-round), regardless of visitor timezone.
function phoenixTimestamp(s){
  if(typeof s!=="string"||!s) return NaN;
  const stamp=/^\d{4}-\d{2}-\d{2}$/.test(s)?s+"T00:00:00":s;
  return Date.parse(stamp+(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(stamp)?"":"-07:00"));
}
function startOfToday(){
  const day=new Date(Date.now()-7*36e5).toISOString().slice(0,10);
  return new Date(phoenixTimestamp(day));
}
function eventStart(ev){
  const m=/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((ev.time||"").trim());
  if(!m||Number(m[1])<1||Number(m[1])>12||Number(m[2])>59) return NaN;
  const hour=Number(m[1])%12+(m[3].toUpperCase()==="PM"?12:0);
  return phoenixTimestamp(`${ev.date}T${String(hour).padStart(2,"0")}:${m[2]}:00`);
}
function parseDate(s){ if(!s) return null; const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); }
function isUpcoming(ev){
  const end=phoenixTimestamp(ev.end);
  if(Number.isFinite(end)) return end>Date.now();
  // Without an end time, retain the event through its stated Phoenix calendar day.
  const day=phoenixTimestamp(ev.date);
  return Number.isFinite(day)&&day>=startOfToday().getTime();
}
function eventDateLabel(ev){
  const start=ev.date;
  const end=phoenixTimestamp(ev.end);
  const last=Number.isFinite(end)?new Date(end-7*36e5-12*36e5).toISOString().slice(0,10):start;
  const fmt=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
  return last>start?`${fmt(start)} – ${fmt(last)}`:new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(start+'T12:00:00Z'));
}
function esc(s){ return String(s==null?"":s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function fmtGoing(n){ return Number(n).toLocaleString("en-US"); }  // big and drawn out, never a K

/* ============================================================
   CHROME — nav / footer / ticket modal (mounted on every page)
   ============================================================ */
const path = location.pathname.split('/').pop() || 'index.html';
const isHome = path === '' || path === 'index.html';
const home = isHome ? '' : 'index.html';

function buildNav(){
  const mount=document.getElementById('nav-mount'); if(!mount) return;
  const current=h=>h===path?' aria-current="page" class="active"':'';
  mount.outerHTML=`
  <a class="skip-link" href="#main-content">Skip to content</a>
  <header class="site" id="header"><nav class="nav" aria-label="Primary">
    <a href="index.html" class="brand" aria-label="DartyForLife home"><img src="media/brand/logo_real_h.png" alt="DartyForLife" width="430" height="40"></a>
    <div class="nav-links"><a href="index.html#upcoming">Events</a><a href="rentals.html"${current('rentals.html')}>Rentals</a></div>
    <div class="nav-right"><a class="btn btn-primary btn-sm nav-tickets" href="index.html#upcoming">Tickets</a>
      <button class="hamburger" id="hamburger" aria-label="Open menu" aria-expanded="false" aria-controls="mobileMenu"><span></span><span></span></button></div>
  </nav></header>
  <dialog class="mobile-menu" id="mobileMenu" aria-label="Site navigation">
    <div class="menu-top"><a href="index.html" aria-label="DartyForLife home">DartyForLife</a></div>
    <nav class="menu-links" aria-label="Explore DartyForLife">
      <a href="index.html#upcoming">All events</a>
      <a href="majors.html"${current('majors.html')}>Headliners</a>
      <a href="bars.html"${current('bars.html')}>Glendale</a>
      <a href="tempe.html"${current('tempe.html')}>Tempe</a>
      <a href="scottsdale.html"${current('scottsdale.html')}>Scottsdale</a>
      <a href="rentals.html"${current('rentals.html')}>Rentals</a>
    </nav>
  </dialog>`;
  const main=document.querySelector('main');if(main){ main.id=main.id||'main-content';document.querySelector('.skip-link').href='#'+main.id; }
}

function buildFooter(){
  const mount=document.getElementById('footer-mount'); if(!mount) return;
  mount.outerHTML = `
  <footer class="site">
    <div class="foot-inner">
      <div class="foot-brand">
        <img src="media/brand/logo_real_stack_dd.png" alt="DartyForLife · Desert Drinkers">
        <p class="motto">YOU WILL ALWAYS FEEL GOOD IF YOUR <b>INTENTIONS ARE GOOD</b>.</p>
        <div class="socials">
          <a href="${CONFIG.ig}" target="_blank" rel="noopener" aria-label="Instagram">${IC.ig}</a>
          <a href="${CONFIG.tt}" target="_blank" rel="noopener" aria-label="TikTok">${IC.tt}</a>
          <a href="${CONFIG.snap}" target="_blank" rel="noopener" aria-label="Snapchat">${IC.snap}</a>
          <a href="${CONFIG.fb}" target="_blank" rel="noopener" aria-label="Facebook">${IC.fb}</a>
        </div>
      </div>
      <div class="foot-col">
        <h5>The Nights</h5>
        <a href="majors.html">Monthly headliners</a>
        <a href="bars.html">Glendale · weekly</a>
        <a href="tempe.html">Tempe nights</a>
        <a href="scottsdale.html">Scottsdale nights</a>
        <a href="best-places-to-go-out-tempe.html">Best places to go out in Tempe</a>
      </div>
      <div class="foot-col">
        <h5>Get In</h5>
        <a data-tickets="org" href="${withTrk(CONFIG.posh)}" target="_blank" rel="noopener">Tickets · Posh</a>
        <a href="18-and-over-events-phoenix.html">18+ events in Phoenix</a>
        <a href="texts.html">Text alerts</a>
        <a href="rentals.html">Rent our gear</a>
        <a href="${CONFIG.ig}" target="_blank" rel="noopener">Instagram</a>
        <a href="${CONFIG.tt}" target="_blank" rel="noopener">TikTok</a>
        <a href="${CONFIG.snap}" target="_blank" rel="noopener">Snapchat</a>
        <a href="mailto:${CONFIG.email}">${CONFIG.email}</a>
      </div>
    </div>
    <div class="foot-bottom">
      <span>© <span id="year"></span> DartyForLife · Desert Drinkers · Phoenix, AZ · All rights reserved. Site design, content, and code are proprietary; copying or scraping is prohibited.</span>
      <span>Ages 18 &amp; over to enter · 21 &amp; over to drink · Please party responsibly. · <a href="privacy.html">Privacy &amp; cookies</a></span>
    </div>
  </footer>`;
  document.getElementById("year").textContent=new Date().getFullYear();
}

function buildModal(){
  if(document.getElementById('tkModal')) return;
  const d=document.createElement('div');
  d.innerHTML = `
  <div class="tk" id="tkModal" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Buy tickets on Posh">
    <div class="tk-backdrop" data-close></div>
    <div class="tk-dialog" role="document">
      <div class="tk-head">
        <div class="tk-head-l">
          <span class="tk-kicker">Posh · secure checkout</span>
          <h3 id="tkTitle">Tickets</h3>
        </div>
        <a class="tk-open" id="tkOpen" href="${withTrk(CONFIG.posh)}" target="_blank" rel="noopener">Open ↗</a>
        <button class="tk-close" data-close aria-label="Close checkout">✕</button>
      </div>
      <div class="tk-body" id="tkBody"></div>
    </div>
  </div>`;
  document.body.appendChild(d.firstElementChild);
}

/* ============================================================
   EVENT CARDS — real Posh flyer art
   ============================================================ */
/* Posh serves flyer ORIGINALS: 4 to 5 MB PNGs each (measured 2026-11-16). Its
   own Cloudflare resizer returns the same art as ~250 KB WebP, so every flyer
   goes through it. If the resizer ever refuses, onerror swaps the original in. */
const flyerSrc=(u,w)=>/^https:\/\/images\.posh\.vip\/originals\//.test(u||"")
  ? u.replace("https://images.posh.vip/","https://images.posh.vip/cdn-cgi/image/width="+(w||1100)+",quality=78,format=auto/") : (u||"");
/* umami custom events: the ticket tap is the last thing this site can see
   before Posh, so it is the funnel step that has to be counted. */
function utrack(name,data){ try{ if(window.umami&&window.umami.track) window.umami.track(name,data||{}); }catch(_){} }
function eventCard(ev,i){
  const d=parseDate(ev.date);
  const s=classify(ev);
  // first card loads right away (it is the first thing a buyer needs); the rest stay lazy
  const art=ev.flyer?`<img class="ev-art ev-flyer" src="${esc(flyerSrc(ev.flyer))}" data-full="${esc(ev.flyer)}" onerror="if(this.dataset.full){this.src=this.dataset.full;delete this.dataset.full}" alt="${esc(ev.title)} flyer" loading="${i===0?"eager":"lazy"}" ${i===0?'fetchpriority="high" ':""}decoding="async" />`:`<div class="ev-art"></div>`;
  // bar-nights tab stays clean: no green free-entry pill there (his call)
  const pill = (ev.free && !document.body.classList.contains("theme-bars"))
    ? `<span class="pill pill-free">Free entry</span>`
    : `<span class="pill pill-${s}">${SERIES[s].label}</span>`;
  const going = (SHOW_GOING && typeof ev.sold==="number" && ev.sold>0)
    ? `<span class="ev-going"><span class="dot"></span>${fmtGoing(ev.sold)} going</span>` : "";
  // Announced but not on sale yet (no Posh slug) → capture intent instead of a dead ticket link
  const cta = ev.url
    ? `<a class="ev-cta" href="${esc(withTrk(`https://posh.vip/e/${encodeURIComponent(ev.url)}`))}" data-tickets="ev" data-ev-url="${esc(ev.url)}" data-ev-title="${esc(ev.title)}" aria-label="Get tickets for ${esc(ev.title)}">${ev.free?"Free · RSVP":"Get Tickets"} ${IC.arrow}</a>`
    : `<button class="ev-cta" data-notify="${esc(ev.title)}" aria-label="Get notified about ${esc(ev.title)}">Get Notified ${IC.arrow}</button>`;
  // announced but not on sale -> a soft Coming Soon watermark in the middle of the card
  const soon = ev.url ? "" : `<div class="ev-soon" aria-hidden="true">Coming Soon</div>`;
  return `
  <article class="ev reveal${ev.flyer?"":" noart"}" data-series="${s}">
    ${art}
    <div class="ev-veil"></div>
    ${soon}
    <div class="ev-top">
      ${pill}
      ${d?`<div class="date-chip"><span class="mo">${MONTHS[d.getMonth()]}</span><span class="dy">${d.getDate()}</span><span class="wd">${WK[d.getDay()]}</span></div>`:""}
    </div>
    <div class="ev-info">
      <h3>${esc(ev.title)}</h3>
      <div class="ev-meta"><span class="event-date">${esc(eventDateLabel(ev))}</span>
        <span class="loc">${IC.pin} ${esc(ev.venue||"")}</span>
        ${ev.time?`<span>Doors ${esc(ev.time)}</span>`:""}
      </div>
      ${typeof ev.age==="number"?`<span class="event-age">Ages ${ev.age} &amp; over</span>`:""}
      ${ev.pricesVerified&&typeof ev.low==="number"?`<span class="event-price">${ev.low===0?"Free entry available":`From $${ev.low.toFixed(2).replace(/\.00$/,"")}`}</span>`:""}
      ${going}
      <div>${cta}</div>
    </div>
  </article>`;
}

/* render any [data-events] grid: data-series="major|bar|tempe|scottsdale|all" data-limit="N" */
function renderGrids(){
  document.querySelectorAll("[data-events]").forEach(grid=>{
    const want=grid.dataset.series||"all";
    const limit=parseInt(grid.dataset.limit||"0",10);
    let list=EVENTS.filter(isUpcoming);
    if(want!=="all") list=list.filter(e=>classify(e)===want);
    /* data-age="18" -> only nights an 18 year old can actually get into.
       An event with no stated age is EXCLUDED, never assumed 18+: putting a
       21+ door on an 18+ page sends kids to a door that turns them away. */
    const maxAge=parseInt(grid.dataset.age||"0",10);
    if(maxAge) list=list.filter(e=>typeof e.age==="number"&&e.age<=maxAge);
    list.sort((a,b)=>(a.date||"").localeCompare(b.date||""));
    // returning buyers see their own series first; sort is stable, so date
    // order holds within each group. Mixed "all" grids only — never filters.
    // Event discovery remains chronological for every visitor.
    if(limit) list=list.slice(0,limit);
    // no mockups, ever: an empty calendar gets an honest note + a Get Notified path
    const label=want==="bar"?"Glendale":want==="tempe"?"Tempe":want==="scottsdale"?"Scottsdale":"DartyForLife";
    const btnClass=document.body.classList.contains("theme-bars")?"btn btn-bars"
      :document.body.classList.contains("theme-tempe")?"btn btn-asu":"btn btn-primary";
    grid.innerHTML=list.length?list.map(eventCard).join("")
      :`<div class="empty-note"><p style="margin:0 0 16px">Nothing on the calendar yet.</p>
         <button class="${btnClass}" data-notify="${label}">Get notified</button>${want!=="all"?`<a class="empty-alternative" href="index.html#upcoming">Explore upcoming events ${IC.arrow}</a>`:""}</div>`;
    observeReveals();
  });
}

/* ============================================================
   NEXT MAJOR — hero line + countdown card + going counter
   ============================================================ */
// Featured by Aiden on 2026-09-22. Expiration restores chronological selection.
const FEATURED_HEADLINER_PID = "6a9b2ab6f855209bf6f4cd48";
function nextMajor(){
  const upcoming = EVENTS.filter(e=>classify(e)==="major"&&isUpcoming(e));
  return upcoming.find(e=>e.pid===FEATURED_HEADLINER_PID)
    || upcoming.sort((a,b)=>(a.date||"").localeCompare(b.date||""))[0] || null;
}
let cdTimer=null;
function renderNext(){
  const ev=nextMajor();
  const line=document.getElementById("nextline");
  const card=document.getElementById("nextCard");
  // The BIG countdown lives above the card, between the marquee and the
  // headliner spot. Pages without the strip keep the countdown inside the card.
  const strip=document.getElementById("cdStrip");
  // Hero "Get Tickets" points straight at the on-sale headliner (1-tap to that
  // event's Posh checkout); falls back to the storefront when nothing's slugged.
  const heroBtn=document.getElementById("heroTickets");
  if(heroBtn){
    if(ev&&ev.url){
      heroBtn.setAttribute("data-tickets","ev");
      heroBtn.setAttribute("data-ev-url",ev.url);
      heroBtn.setAttribute("data-ev-title",ev.title);
    } else {
      heroBtn.setAttribute("data-tickets","org");
      heroBtn.removeAttribute("data-ev-url");
    }
  }
  /* No headliner on sale but nights ARE on the calendar: the "Season loading,
     the next one drops soon" card told every Instagram visitor nothing was
     coming, one screen above three live events. It only shows when the
     calendar is empty too. */
  const nextSec=document.getElementById("next");
  if(nextSec) nextSec.style.display=(!ev&&document.getElementById("upcoming")&&EVENTS.some(isUpcoming))?"none":"";
  if(!ev){
    if(line) line.innerHTML="";
    if(strip){ strip.hidden=true; strip.innerHTML=""; }
    if(card){ card.classList.add("in");
      // between headliners the card is NOT a button — its Join The List link handles itself
      ["data-tickets","data-ev-url","data-ev-title","data-notify","role","tabindex","aria-label"]
        .forEach(a=>card.removeAttribute(a));
      card.innerHTML=`<div class="nm-body"><span class="eyebrow">Between headliners</span><div class="nm-name">Season loading</div><p class="nm-empty">The next one drops soon. Get on The List so you hear it first.</p><div class="nm-actions"><a class="btn btn-primary" href="${home}#list" data-notify="the next headliner">Join The List</a></div></div>`;
    }
    return;
  }
  const d=parseDate(ev.date);
  if(line) line.innerHTML=`<a class="nl-tag" href="#next"><span class="k">Next headliner</span><span class="sep">·</span><b>${esc(ev.title)}</b><span class="sep">·</span><span class="nl-date">${esc(eventDateLabel(ev))}</span></a>`;
  if(card){
    const going=""; // his call: the countdown card doesn't need the head count (it lives on the event cards)
    const cdCells=["Days","Hours","Mins","Secs"].map(l=>`<div class="cds-cell"><div class="num" data-k="${l}">--</div><div class="cds-lab">${l}</div></div>`).join("");
    if(strip){
      strip.innerHTML=`<span class="cds-k">Next headliner in</span><div class="cds-row" role="group" aria-label="Countdown to ${esc(ev.title)}">${cdCells}</div>`;
      strip.hidden=false; strip.classList.add("in");
    }
    // The WHOLE card is the ticket button (his call: no inner Get Tickets, the
    // entire tab clicks through). Attributes live on the card so the one
    // delegated [data-tickets] handler catches any tap inside it; date and
    // venue are plain text so nothing competes with the money tap.
    if(ev.url){
      card.setAttribute("data-tickets","ev");
      card.setAttribute("data-ev-url",ev.url);
      card.setAttribute("data-ev-title",ev.title);
      card.removeAttribute("data-notify");
      card.setAttribute("aria-label",`Get tickets for ${ev.title}`);
    } else {
      card.setAttribute("data-notify",ev.title);
      card.removeAttribute("data-tickets");
      card.removeAttribute("data-ev-url");
      card.removeAttribute("data-ev-title");
      card.setAttribute("aria-label",`Get notified about ${ev.title}`);
    }
    card.setAttribute("role","button");
    card.setAttribute("tabindex","0");
    card.innerHTML=`
      <div class="nm-flyer" ${ev.flyer?`style="background-image:url('${esc(flyerSrc(ev.flyer))}'),url('${esc(ev.flyer)}')"`:""}></div>
      <div class="nm-body">
        <span class="eyebrow">Next headliner</span>
        <div class="nm-name">${esc(ev.title)}</div>
        <p class="sr-only">${esc(ev.title)}, ${WK[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()}${ev.time?`, doors ${esc(ev.time)}`:""}${ev.venue?`, at ${esc(ev.venue)}`:""}.</p>
        <div class="nm-meta">
          <span class="mrow">${IC.cal}<b>${esc(eventDateLabel(ev))}</b></span>
          ${ev.venue?`<span class="mrow">${IC.pin}${esc(ev.venue)}</span>`:""}
          ${ev.time?`<span class="mrow">Doors ${esc(ev.time)}</span>`:""}${typeof ev.age==="number"?`<span class="mrow">Ages ${ev.age} &amp; over</span>`:""}
        </div>
        ${strip?"":`<div class="countdown" aria-hidden="true">${["Days","Hours","Mins","Secs"].map(l=>`<div class="cd-cell"><div class="num" data-k="${l}">--</div><div class="lab">${l}</div></div>`).join("")}</div>`}
        <span class="feature-action">${ev.url?"Get tickets":"Get notified"} ${IC.arrow}</span>
        ${going}
      </div>`;
    const target=eventStart(ev);
    const cells=(strip||card).querySelectorAll(".num");
    const set=(k,v)=>cells.forEach(c=>{ if(c.dataset.k===k) c.textContent=String(v).padStart(2,"0"); });
    function tick(){
      let diff=Math.max(0,target-Date.now());
      if(diff===0&&strip){strip.innerHTML='<span class="cds-k">Happening now</span>';clearInterval(cdTimer);return;}
      const day=864e5,hr=36e5,mn=6e4;
      const dd=Math.floor(diff/day);diff-=dd*day;
      const hh=Math.floor(diff/hr);diff-=hh*hr;
      const mm=Math.floor(diff/mn);diff-=mm*mn;
      set("Days",dd);set("Hours",hh);set("Mins",mm);set("Secs",Math.floor(diff/1e3));
    }
    clearInterval(cdTimer);cdTimer=null;
    if(Number.isFinite(target)){ tick();if(target>Date.now())cdTimer=setInterval(tick,1000); }
    else if(strip) strip.hidden=true; // no invented countdown when start time is missing
    card.querySelectorAll("[data-count]").forEach(countUp);
    card.classList.add("in");
  }
}

/* ============================================================
   LIVE DATA — events.json refreshed from Posh by the local updater
   ============================================================ */
fetch("events.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(j=>{
  if(!j||!Array.isArray(j.events)||!j.events.length) return;
  const fresh=j.events.filter(e=>e&&e.date&&e.title);
  if(!fresh.length) return;
  // live Posh data wins; keep announced fallback events Posh doesn't know yet
  const liveKeys=new Set(fresh.map(e=>(e.url||e.title).toLowerCase()));
  const keep=EVENTS.filter(e=>!liveKeys.has((e.url||e.title).toLowerCase())
    && !fresh.some(f=>f.title.toLowerCase()===e.title.toLowerCase()));
  EVENTS=fresh.concat(keep);
  renderGrids(); renderNext();
  document.dispatchEvent(new CustomEvent("dfl:events"));  // map rebuilds its tour
  maybeXsell();   // live data may add the pitched series' first on-sale event
}).catch(()=>{});

/* ============================================================
   LIVE GOING COUNTS — anchored to Posh's own number, per sale.
   The endpoint returns Posh's public totalTicketsSold per event
   (refunds/comps/transfers included), falling back to our
   webhook pipeline; polled every 60s. Numbers are authoritative
   in BOTH directions — a refund may lower a count. Zero/missing
   means "no data" and never wipes a shown number. Events match
   by Posh id (pid) first; name is the fallback.
   ============================================================ */
const LIVE_GOING_URL="https://social-command-center-lemon.vercel.app/api/public/going";
function applyLiveCounts(){
  fetch(LIVE_GOING_URL,{cache:"no-store"}).then(r=>r.ok?r.json():null).then(j=>{
    if(!j||!Array.isArray(j.events)) return;
    const byPid=new Map(j.events.filter(e=>e.pid).map(e=>[String(e.pid),Number(e.going)||0]));
    const byName=new Map(j.events.map(e=>[String(e.name).trim().toLowerCase(),Number(e.going)||0]));
    let changed=false;
    EVENTS.forEach(ev=>{
      const live=byPid.get(String(ev.pid||""))??byName.get(String(ev.title).trim().toLowerCase());
      if(typeof live==="number"&&live>0&&live!==(ev.sold||0)){ ev.sold=live; changed=true; }
    });
    // ev.sold stays current even while head counts are off, so flipping
    // SHOW_GOING back on shows real numbers immediately with no re-render.
    if(changed && SHOW_GOING) renderGrids();
    // live lifetime totals -> stats row (always-accurate numbers, his rule)
    if(j.totals){
      const set=(id,v)=>{const el=document.getElementById(id);if(el&&typeof v==="number"&&v>0){el.dataset.count=v;if(el._done)el.textContent=Number(v).toLocaleString("en-US");}};
      set("statNights",j.totals.nights);
      set("statTickets",j.totals.tickets);
      if(SHOW_GOING) set("statGoing",EVENTS.filter(isUpcoming).reduce((s,e)=>s+(Number(e.sold)||0),0));
    }
  }).catch(()=>{});
}
applyLiveCounts();
setInterval(applyLiveCounts,60000);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) applyLiveCounts(); });

/* ============================================================
   SCROLL REVEAL + COUNT-UP
   ============================================================ */
const io=new IntersectionObserver(entries=>{
  entries.forEach(en=>{
    if(!en.isIntersecting) return;
    en.target.classList.add("in");io.unobserve(en.target);
    if(en.target.dataset&&en.target.dataset.count!==undefined) countUp(en.target);
    en.target.querySelectorAll&&en.target.querySelectorAll("[data-count]").forEach(countUp);
  });
},{threshold:.14,rootMargin:"0px 0px -6% 0px"});
function observeReveals(){ document.querySelectorAll(".reveal:not(.in)").forEach(el=>io.observe(el)); }
function countUp(el){
  if(el._done) return; el._done=true;
  const target=parseFloat(el.dataset.count),dec=parseInt(el.dataset.decimals||"0",10),suffix=el.dataset.suffix||"";
  const dur=1400,t0=performance.now();
  (function step(t){
    const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3),val=target*e;
    el.textContent=(dec?val.toFixed(dec):Math.round(val).toLocaleString("en-US"))+suffix;
    if(p<1) requestAnimationFrame(step);
    else el.textContent=(dec?target.toFixed(dec):Math.round(target).toLocaleString("en-US"))+suffix;
  })(t0);
}

/* ============================================================
   INIT CHROME + PAGE BEHAVIOUR
   ============================================================ */
if(SHOW_GOING) document.documentElement.classList.add("show-going");  // reveals the stat tile
buildNav(); buildFooter(); buildModal();

// resolve data-cfg links + inject social icons where empty
document.querySelectorAll("[data-cfg]").forEach(el=>{
  const k=el.getAttribute("data-cfg");
  const map={ig:CONFIG.ig,tt:CONFIG.tt,fb:CONFIG.fb,snap:CONFIG.snap,posh:CONFIG.posh,
    mapStratus:CONFIG.mapStratus,mapStratusApple:CONFIG.mapStratusApple,map44:CONFIG.map44,
    mapOcho:CONFIG.mapOcho};
  if(k in map) el.href=map[k];
  if((k==="ig"||k==="tt"||k==="fb"||k==="snap")&&!el.innerHTML.trim()) el.innerHTML=IC[k];
});

const header=document.getElementById("header");
if(header) addEventListener("scroll",()=>header.classList.toggle("scrolled",scrollY>40),{passive:true});

const ham=document.getElementById("hamburger"),mm=document.getElementById("mobileMenu");
if(ham&&mm){
  let scrollStyle="";
  ham.addEventListener("click",()=>{
    scrollStyle=document.body.style.overflow;mm.showModal();
    document.body.style.overflow="hidden";ham.setAttribute("aria-expanded","true");
  });
  mm.addEventListener('click',event=>{
    if(event.target.closest('a, .menu-links')) return;
    window.location.assign('index.html');
  });
  mm.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>mm.close()));
  mm.addEventListener('close',()=>{document.body.style.overflow=scrollStyle;ham.setAttribute('aria-expanded','false');ham.focus();});
}

const spot=document.querySelector(".spotlight");
if(spot&&matchMedia("(pointer:fine)").matches){
  addEventListener("mousemove",e=>{spot.classList.add("on");spot.style.transform=`translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`;},{passive:true});
  addEventListener("mouseleave",()=>spot.classList.remove("on"));
}

/* marquees — every phrase that names a real destination is a link.
   The strip is duplicated to loop seamlessly; only the first copy is
   exposed to screen readers so nothing is announced twice. */
const MQ=[
  { t:"Glendale Weekly",     href:"bars.html"    },
  { t:"Headliners Monthly",   href:"majors.html"  },
  { t:"Tempe Thursdays",     href:"tempe.html"   },
  { t:"Free Events Monthly",  href:"index.html#upcoming" },
  { t:"Phoenix AZ" },
  { t:"Tickets on Posh",      href:withTrk(CONFIG.posh), ext:true },
  { t:"Good Intentions" },
  { t:"DartyForLife",         href:"index.html"   }
];
function fillMarquee(id,items){
  const t=document.getElementById(id); if(!t) return;
  // dupe=true marks the looping copy: hidden from screen readers and skipped
  // by the tab key, so the same 8 links aren't announced or tabbed twice
  const render=dupe=>items.map(x=>{
    const hid=dupe?' aria-hidden="true" tabindex="-1"':'';
    return x.href
      ? `<a href="${x.href}"${x.ext?' target="_blank" rel="noopener"':''}${hid}>${esc(x.t)}</a>`
      : `<span${hid}>${esc(x.t)}</span>`;
  }).join("");
  t.innerHTML = render(false) + render(true);
}
fillMarquee("mq1",MQ); fillMarquee("mq2",MQ);
// phones have no hover: pause the scroll on touch so a strip can be tapped
document.querySelectorAll(".marquee").forEach(m=>{
  m.addEventListener("touchstart",()=>{
    m.classList.add("paused");
    clearTimeout(m._mqT); m._mqT=setTimeout(()=>m.classList.remove("paused"),2500);
  },{passive:true});
});

// equalizer scroll cue
document.querySelectorAll(".eq").forEach(eq=>{
  eq.innerHTML="";
  for(let i=0;i<26;i++){ const s=document.createElement("span");
    s.style.animationDelay=(-Math.random()*1.2).toFixed(2)+"s";
    s.style.animationDuration=(0.6+Math.random()*0.7).toFixed(2)+"s"; eq.appendChild(s); }
});

/* ============================================================
   POSH TICKETS — inline checkout modal (slug-aware)
   ============================================================ */
const tkModal=document.getElementById("tkModal"),tkBody=document.getElementById("tkBody"),
      tkTitle=document.getElementById("tkTitle"),tkOpen=document.getElementById("tkOpen");
let tkReturnTo=null;
function openTickets(title,slug){
  const url=withTrk(slug?`https://posh.vip/e/${encodeURIComponent(slug)}`:CONFIG.posh);
  tkTitle.textContent=title||"All events";
  tkOpen.href=url;
  tkBody.innerHTML=`<div class="tk-load">Loading secure checkout…</div>`;
  const f=document.createElement("iframe");
  f.title="Posh checkout";
  f.setAttribute("allow","payment *; clipboard-write; web-share; accelerometer; encrypted-media");
  f.addEventListener("load",()=>{const l=tkBody.querySelector(".tk-load");if(l)l.remove();});
  f.src=url; tkBody.appendChild(f);
  tkModal.classList.add("open");tkModal.setAttribute("aria-hidden","false");
  document.body.style.overflow="hidden";tkReturnTo=document.activeElement;
  tkModal.querySelector(".tk-close").focus();
}
function closeTickets(){
  tkModal.classList.remove("open");tkModal.setAttribute("aria-hidden","true");
  tkBody.innerHTML="";document.body.style.overflow="";
  if(tkReturnTo&&tkReturnTo.focus)tkReturnTo.focus();
}
tkModal.addEventListener("click",e=>{ if(e.target.hasAttribute("data-close")) closeTickets(); });
addEventListener("keydown",e=>{ if(e.key==="Escape"&&tkModal.classList.contains("open")) closeTickets(); });

// one handler powers every ticket trigger.
// Native event links and direct navigation avoid blocked checkout popups.
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-tickets]"); if(!t) return;
  // Keep native link navigation, including long-press and open-in-new-tab.
  const spot=t.closest(".ev")?"card":(t.id==="nextCard"||t.closest("#nextCard"))?"headliner":"storefront";
  utrack("ticket-tap",{event:t.getAttribute("data-ev-title")||"storefront",spot,page:location.pathname});
  if(t.tagName==="A"&&t.href){
    track("InitiateCheckout",{content_name:t.getAttribute("data-ev-title")||"storefront",content_category:"tickets"});
    return;
  }
  e.preventDefault();
  const slug=t.getAttribute("data-ev-url")||"";
  // Posh checkout can't be iframed — its CloudFront/WAF blocks embedding and
  // returns a 403, so the old inline modal showed a dead "Request blocked"
  // page on every event. Open the real Posh page in a new tab instead:
  // the specific event when we have a slug, the storefront otherwise.
  let url;
  if(t.getAttribute("data-tickets")==="ev"&&slug){
    url=`https://posh.vip/e/${encodeURIComponent(slug)}`;
  } else {
    // Storefront buttons (nav/footer/CTA band): send buyers straight to the
    // on-sale headliner when there is one so "Get Tickets" always means the
    // same thing, instead of dumping them on the 104-event box office to
    // re-hunt. Fall back to the full storefront only when nothing's on sale.
    const nm=(typeof nextMajor==="function")?nextMajor():null;
    url=(nm&&nm.url)?`https://posh.vip/e/${encodeURIComponent(nm.url)}`:CONFIG.posh;
  }
  // Posh checkout happens off-site, so this click is the last thing we can
  // observe. Fire it as the conversion signal Meta optimises against.
  track("InitiateCheckout",{content_name:t.getAttribute("data-ev-title")||"storefront",
                            content_category:"tickets"});
  location.assign(withTrk(url));   // direct navigation works without popup permission
});

/* Header "Tickets": the link is index.html#upcoming, which from "/" is a
   different URL, so the tap RELOADED the whole page (hero video and all) before
   scrolling. 1,953 of 15,425 visits did that in 30 days. Now it scrolls in
   place: to this page's own nights when it has some, else on to the calendar. */
document.addEventListener("click",e=>{
  const a=e.target.closest(".nav-tickets"); if(!a) return;
  const own=document.getElementById("upcoming")||(document.querySelector("#events .ev")?document.getElementById("events"):null);
  utrack("tickets-nav",{page:location.pathname,stayed:!!own});
  if(!own) return;
  e.preventDefault();
  const calm=matchMedia("(prefers-reduced-motion:reduce)").matches;
  own.scrollIntoView({behavior:calm?"auto":"smooth",block:"start"});
});
/* funnel step two: did the visitor ever lay eyes on a ticketable night */
(function(){
  if(!("IntersectionObserver" in window)) return;
  let done=false;
  const io=new IntersectionObserver(es=>{
    if(done||!es.some(x=>x.isIntersecting)) return;
    done=true; io.disconnect(); utrack("calendar-seen",{page:location.pathname});
  },{threshold:.4});
  const arm=()=>{ if(done) return; const c=document.querySelector("[data-events] .ev"); if(c) io.observe(c); };
  arm(); document.addEventListener("dfl:events",()=>{ io.disconnect(); arm(); });
})();

// the whole event card is one big tap target — anywhere on it acts like its CTA
document.addEventListener("click",e=>{
  const card=e.target.closest(".ev"); if(!card) return;
  if(e.target.closest(".ev-cta")) return;          // the button handles itself
  const cta=card.querySelector(".ev-cta");
  if(cta) cta.click();
});

// the headliner card is a whole-card button (role=button, no inner CTA) —
// Enter/Space must activate it like a real one for keyboard users
document.addEventListener("keydown",e=>{
  if(e.key!=="Enter"&&e.key!==" ") return;
  const t=e.target&&e.target.closest
    ? e.target.closest('[role="button"][data-tickets],[role="button"][data-notify]') : null;
  if(!t) return;
  e.preventDefault(); t.click();
});

/* ============================================================
   THE LIST + RENTALS — lead capture straight into our own DB
   (SCC /api/public/leads on Vercel; replaced Netlify Forms when
   hosting moved to GitHub Pages). "Get Notified" buttons tag the
   signup with the event so the drop automation knows who to text.
   ============================================================ */
/* ============================================================
   LIGHT ANTI-SCRAPE — pairs with robots.txt + noai meta.
   Blocks casual save/drag/right-click on our media without
   touching text selection or accessibility.
   ============================================================ */
document.addEventListener("contextmenu",e=>{ if(e.target.closest("img,video")) e.preventDefault(); });
document.addEventListener("dragstart",e=>{ if(e.target.closest("img")) e.preventDefault(); });
console.log("%cDARTYFORLIFE","font-size:28px;font-weight:900;color:#ff2bd6",
  "\nThis site's design, content, and code are proprietary. Don't clone it. Want to build with us instead? contact@dartyforlife.com");

/* ============================================================
   GEAR CATALOG — every piece listed separately, real specs,
   real sourced review data, honest "unverified" gaps left out.
   Facts sourced from manufacturer + retailer pages (Jul 2026).
   ============================================================ */
const GEAR=[
 { id:"foam1", name:"HD Pro Stacker Foam Cannon", model:"Foam Daddy HD Pro Stacker", qty:1, img:"media/gallery/gear/foam-o3.jpg?v=3", imgs:["media/gallery/gear/foam-o3.jpg?v=3","media/gallery/gear/foam-o1.jpg?v=3","media/gallery/gear/foam-o7-fit.jpg?v=5","media/gallery/gear/foam-o6-fit.jpg?v=5"], note:"Foam solution sold separately",
   tag:"Dense, stackable foam up to 30 feet out.",
   from:"FoamDaddy LLC · Phoenix, Arizona. The flagship cannon of the premier US foam party supplier, built in our own backyard.",
   desc:"FoamDaddy's flagship professional cannon, the machine behind commercial foam parties. It throws dense, stackable foam up to 30 feet and blankets roughly a 30 by 30 foot party zone.",
   works:"A submersible pump feeds water mixed with foam concentrate up the hose; a high-output blower forces air through a solution-soaked mesh at the barrel, jetting out a continuous stream of stacking foam.",
   use:["Mix the concentrate with water in a big reservoir per the dilution chart (2 gal of concentrate makes roughly 800 gallons of foam).","Drop the pump in, connect the 10-ft hose, and mount the cannon on its tripod.","Aim slightly upward over the pit and run it from the wireless remote. One batch runs about 4 hours.","Rinse the pump, hose, and mesh with clean water after the event."],
   specs:[["Throw distance","Up to 30 ft"],["Coverage","~30 x 30 ft zone"],["Power","110V · ~9A with pump"],["Weight","42 lb"],["Includes","Wireless remote, pump, 10-ft hose, tripod"],["Runtime","~4 hrs per solution batch"]],
   rev:{line:"550+ five-star reviews reported by Foam Daddy",src:"foamdaddy.com"} },
 { id:"foam2", name:"Large Foam Cannon", model:"Foam Daddy Large Foam Cannon", qty:1, img:"media/gallery/gear/foam2-o1.jpg?v=3", imgs:["media/gallery/gear/foam2-o1.jpg?v=3","media/gallery/gear/foam2-o2.jpg?v=3","media/gallery/gear/foam2-o3-fit.jpg?v=5","media/gallery/gear/foam2-o4-fit.jpg?v=5"], note:"Foam solution sold separately",
   tag:"Elevated foam volume, 20 to 24 feet out.",
   from:"FoamDaddy LLC · Phoenix, Arizona. Same hometown builder as our HD Pro Stacker.",
   desc:"FoamDaddy's Large Foam Cannon on its swivel tripod mount. It pumps out volumes of foam from an elevated position, throwing 20 to 24 feet and blanketing a 30 by 30 foot zone up to 4 feet deep. Run it solo or cross-fire with the HD Pro Stacker for full-lot coverage.",
   works:"A submersible pump feeds solution up the hose while the 5,500 CFM blower drives air through the foam mesh; the swivel mount lets you aim the stream anywhere over the pit.",
   use:["Mix the concentrate with water in your reservoir per the dilution chart.","Drop the pump in, connect the hose, and mount the cannon on its tripod.","Aim on the swivel and let it run; reposition as the pit builds.","Rinse the pump, hose, and mesh with clean water after the event."],
   specs:[["Throw distance","20 to 24 ft"],["Coverage","~30 x 30 ft zone, up to 4 ft deep"],["Output","5,500 CFM"],["Power","110V · 13A with pump"],["Size / weight","22 x 20 x 22 in · 39 lb"],["Includes","Submersible pump, tripod, hose, 22-ft cord"]],
   rev:{line:"550+ five-star reviews reported by Foam Daddy",src:"foamdaddy.com"} },
 { id:"kspk", name:"QSC K-Series Speaker", model:"QSC K-Series powered top", qty:4, img:"media/gallery/gear/kspk-o1.jpg?v=3", imgs:["media/gallery/gear/kspk-o1.jpg?v=3","media/gallery/gear/kspk-o2.jpg?v=3","media/gallery/gear/kspk-o4.jpg?v=3","media/gallery/gear/kspk-o3.jpg?v=3"],
   tag:"The industry-benchmark powered PA top.",
   from:"QSC · Costa Mesa, California. Building pro audio since 1968; the K Family is their global best-selling powered speaker line.",
   desc:"The powered speaker line you hear at pro events everywhere. A woofer and compression driver pushed by a built-in Class-D amplifier with onboard DSP, so one box on a pole delivers full club-level sound.",
   works:"Built-in Class-D amplification (the current K.2 line runs 2,000W peak) with internal DSP handling crossover, protection, and room presets automatically.",
   use:["Set it on a pole or tripod, or use the tilt-back angle as a floor monitor.","Run XLR from your mixer or DJ gear into the input.","Pick a DSP preset for the job: dance music, mic, monitor.","Set gain so the limit light only flicks on the loudest peaks. Pair with our KS subs for full-range dance floors."],
   specs:[["Amplifier","Class-D, up to 2,000W peak (K.2 line)"],["Design","Two-way: woofer + 1.4\" compression driver"],["DSP","Factory presets + savable scenes"],["Rigging","Pole mount + tilt-back angles"],["I/O","XLR combo in, XLR thru"]],
   rev:{stars:"4.5/5",count:"163 reviews",src:"Sweetwater (K12.2, flagship of the line)",line:"Reviewers report clear, powerful sound and years of reliability across bars, halls, and outdoor events."} },
 { id:"ksub", name:"QSC KS118 Subwoofer", model:"QSC KS118 · 18\" · 3,600W", qty:4, img:"media/gallery/gear/ksub-o1.jpg?v=4", imgs:["media/gallery/gear/ksub-o1.jpg?v=4","media/gallery/gear/ksub-o2.jpg?v=4","media/gallery/gear/ksub-o3.jpg?v=4","media/gallery/gear/ksub-o4.jpg?v=4","media/gallery/gear/ksub-o5.jpg?v=4","media/gallery/gear/ksub-o6.jpg?v=4"],
   tag:"Chest-punch low end on wheels.",
   from:"QSC · Costa Mesa, California. The matching sub line to the K Family, from a company building pro audio since 1968.",
   desc:"The QSC KS118: an 18-inch powered subwoofer with 3,600 watts of peak Class-D power in a rolling birch cabinet. It fills in everything the tops don't reach. Rent one for warmth or four for a real dance floor.",
   works:"A 3,600W peak Class-D module drives the long-excursion 18-inch woofer, with onboard DSP handling the crossover and a DEEP mode for extended lows.",
   use:["Roll it into place on its casters and connect power.","Run your mixer into the sub, then the sub's high-passed outputs up to the tops.","Thread a pole into the M20 socket to fly a K-Series top directly above.","Engage DEEP mode for extended lows when you have the headroom."],
   specs:[["Driver","18-inch long-excursion woofer"],["Amplifier","Class-D, 3,600W peak"],["Low end","Down to 35 Hz · 136 dB max SPL"],["Build","Birch cabinet, steel grille, casters"],["Rigging","M20 pole socket for a top"],["DSP","Crossover presets + savable scenes"]],
   rev:{stars:"5/5",count:"48 reviews",src:"Sweetwater (KS118)",line:"Reviewers describe tight, controlled, high-headroom bass that transformed their rigs."} },
 { id:"cdj", name:"Pioneer CDJ-3000", model:"Pioneer DJ CDJ-3000", qty:1, img:"media/gallery/gear/cdj-o2.jpg?v=3", imgs:["media/gallery/gear/cdj-o2.jpg?v=3","media/gallery/gear/cdj-o1.jpg?v=3","media/gallery/gear/cdj-o3.jpg?v=3","media/gallery/gear/cdj-o4.jpg?v=2"],
   tag:"The club-standard deck. Every festival booth has it.",
   from:"Pioneer DJ by AlphaTheta · Yokohama, Japan. The CDJ line has defined the professional DJ booth since 1994.",
   desc:"The global club-standard professional player and the deck our own headliners play on. A 9-inch HD touchscreen, low-latency jog wheel, and 8 hot cues, playing straight off USB or SD prepared in rekordbox.",
   works:"Tracks analyzed in rekordbox load from USB or SD (or over a Pro DJ Link network for up to 6 players), played through a 96 kHz / 32-bit float DAC.",
   use:["Export your library to USB with rekordbox so cues, loops, and grids travel with the drive.","Plug in, browse on the touchscreen, and load.","Link players over LAN for source sharing and beat sync.","Run the outputs into your mixer and only eject when the screen says it's safe."],
   specs:[["Display","9\" HD touchscreen"],["Audio","96 kHz / 32-bit float DAC"],["Sources","USB-A, SD, USB-B, gigabit Pro DJ Link"],["Performance","8 hot cue keys, beat jump, key sync"],["Weight","12.1 lb"]],
   rev:{stars:"4.5/5",count:"9 reviews",src:"Sweetwater",line:"Owners call it a clear step up in build, screen, and jog feel from every CDJ before it."} },
 { id:"xdj", name:"Pioneer XDJ-XZ", model:"Pioneer DJ XDJ-XZ", qty:1, img:"media/gallery/gear/xdj-front-clean.jpg?v=4", imgs:["media/gallery/gear/xdj-front-clean.jpg?v=4","media/gallery/gear/xdj-o2.jpg?v=2","media/gallery/gear/xdj-o4.jpg?v=2"],
   tag:"A full club booth in one console. No laptop needed.",
   from:"Pioneer DJ by AlphaTheta · Yokohama, Japan. The standard on touring DJ riders worldwide.",
   desc:"Pioneer's flagship all-in-one: two club-style decks and a 4-channel DJM-style mixer in a single console. Full-size jogs with displays, a 7-inch touchscreen, and 16 performance pads. Standalone playback runs two channels; channels 3 and 4 take external players.",
   works:"Plays rekordbox-exported USB drives standalone, or hooks to a laptop for rekordbox and Serato DJ Pro; Pro DJ Link adds CDJs on channels 3 and 4.",
   use:["Load a rekordbox USB into a top port and pick tracks from the 7\" touchscreen.","Mix on the club-layout mixer: 3-band EQs, 6 Color FX, 14 Beat FX.","Trigger hot cues from the 16 pads.","XLR master out to the PA, plus two mic inputs with their own EQ."],
   specs:[["Mixer","4-channel club layout (2 standalone)"],["Display","7\" touchscreen + on-jog displays"],["FX","6 Sound Color FX + 14 Beat FX, 16 pads"],["Software","rekordbox standalone · Serato DJ Pro"],["I/O","3 USB, XLR master, 2 mic inputs"],["Weight","28.7 lb"]],
   rev:{stars:"4.7/5",count:"106 ratings",src:"Amazon",line:"DJs praise it as a reliable, club-authentic workhorse; the two-channel standalone limit is the only common gripe."} },
 { id:"bubble", name:"Bubble Machine", model:"Jacmui 3-Nozzle Volcano Bubble Machine", qty:1, img:"media/gallery/gear/bubble-w1.jpg?v=3", imgs:["media/gallery/gear/bubble-w1.jpg?v=3","media/gallery/gear/bubble-w2.jpg?v=3","media/gallery/gear/bubble-w3.jpg?v=3","media/gallery/gear/bubble-action.jpg"], note:"Bubble solution sold separately",
   tag:"A bubble storm with built-in RGBW light.",
   from:"Jacmui. A volcano-style professional bubble machine: three nozzles firing upward like an eruption.",
   desc:"A three-nozzle volcano bubble machine ringed with RGBW LEDs. Three bubble wheels fire continuous streams upward while the light ring colors them as they fly, and the no-leak fluid system keeps the floor dry.",
   works:"Three motorized bubble wheels rotate through the fluid reservoir while fans blast the bubbles out of the adjustable-angle outlets; the RGBW LED ring lights the storm.",
   use:["Fill the reservoir with bubble solution.","Aim the outlets with the adjustable angle, from straight up to across the floor.","Set the RGBW lighting to match the night.","Drain and wipe it down after the event."],
   specs:[["Design","3-nozzle volcano head"],["Lighting","Built-in RGBW LED ring"],["Aim","Adjustable air outlet angle"],["Fluid system","No-leak reservoir, keeps floors dry"],["Power","120V"]] },
 { id:"haze", name:"Haze Machine", model:"ADJ Entourage", qty:1, img:"media/gallery/gear/haze-o2.jpg?v=3", imgs:["media/gallery/gear/haze-o2.jpg?v=3","media/gallery/gear/haze-o1.jpg?v=3","media/gallery/gear/haze-o3.jpg?v=3","media/gallery/gear/haze-o4.jpg?v=2"], note:"Haze fluid sold separately (water-based)",
   tag:"The mist that makes every light beam visible.",
   from:"ADJ · Los Angeles, California. Lighting and effects for DJs since 1985.",
   desc:"A touring-grade faze machine built permanently into its own flight case, so it rolls in show-ready. It fills the room with a fine, even mist that hangs in the air and turns every light into a visible beam. Thicker than a hazer, thinner than a fogger.",
   works:"A pump feeds water-based fluid onto a 1,400W heater block where it vaporizes; a fan disperses it as a fine continuous mist. Warm-up is 45 seconds.",
   use:["Open the case, connect the 5.6L fluid tank, and fill with water-based fluid.","Power up and give it its 45-second warm-up.","Set timer, continuous, or manual output on the LED panel, or run it from DMX.","Dial output from a subtle beam-enhancer to heavy atmosphere."],
   specs:[["Output","15,000 CFM"],["Heater","1,400W (~1,500W total draw)"],["Warm-up","45 seconds"],["Tank","External 5.6L"],["Control","LED panel + 3-pin and 5-pin DMX"],["Build","47 lb, integrated flight case"]],
   rev:{stars:"4.5/5",count:"15 ratings",src:"Amazon",line:"Buyers praise the continuous fine mist and the tour-ready flight-case build."} },
 { id:"fog", name:"Fog Machine", model:"CHAUVET DJ Hurricane 1800 Flex", qty:1, img:"media/gallery/gear/fog-right.jpg?v=3", imgs:["media/gallery/gear/fog-right.jpg?v=3","media/gallery/gear/fog-o4.jpg?v=3","media/gallery/gear/fog-left.jpg?v=3","media/gallery/gear/fog-back.jpg?v=3"], note:"Fog fluid sold separately (water-based)",
   tag:"25,000 CFM of fog, aimed anywhere from flat to straight up.",
   from:"CHAUVET DJ · Sunrise, Florida. Family-founded in 1990, now a global entertainment lighting group.",
   desc:"A high-output water-based fog machine whose nozzle pivots through 180 degrees: vertical bursts, angled stage cover, or floor-hugging fog. Built for clubs, big parties, and haunted-house-scale effects.",
   works:"An electric pump pushes water-based fog fluid onto a heat-exchanger block where it flash-vaporizes into dense fog. Always Ready tech keeps the heater in range so fog is available on demand instead of cycling offline to reheat.",
   use:["Fill the 1-gallon tank with water-based fog fluid only.","Power on and allow the ~5-minute heat-up.","Aim the nozzle anywhere in its 180-degree range and lock it.","Trigger from the included wired timer remote or DMX; it auto-shuts the pump when fluid runs low."],
   specs:[["Output","25,000 CFM"],["Tank","1 gal · 30 mL/min consumption"],["Power","1,190W @ 120V"],["Nozzle","180° adjustable angle"],["Control","1-ch DMX + wired timer remote"],["Weight","19.6 lb"]],
   rev:{stars:"5/5",count:"4 reviews",src:"Sweetwater",line:"Reviewers say it fills large venues, even outdoor streets, fast, while sipping fluid."} },
 { id:"gen", name:"Generator", model:"FIRMAN Tri Fuel 10,000/8,000W (T08072)", qty:1, img:"media/gallery/gear/gen-t08072.jpg?v=5", imgs:["media/gallery/gear/gen-t08072.jpg?v=5"],
   tag:"Tri-fuel power anywhere. Desert lots, backyards, raw venues.",
   from:"FIRMAN Power Equipment · Peoria, Arizona. One of the largest portable generator makers in the world, headquartered right here in the Valley.",
   desc:"A tri-fuel workhorse that runs on gasoline, propane, or natural gas, with 10,000 starting watts and push-button electric start. Enough clean power to run our full rig, speakers, subs, decks, fog, and lights, completely off-grid, with CO Alert safety built in.",
   works:"A 439cc engine drives the alternator on your choice of fuel: gasoline (8,000W running), propane (7,250W), or natural gas (5,500W). CO Alert monitors carbon monoxide and shuts the unit down automatically if levels build.",
   use:["Tell us what you're powering and we'll confirm it fits the wattage on your fuel of choice.","Place it outdoors on level ground, away from doors, windows, and vents. Never inside.","Push-button start, let it stabilize, then connect gear one piece at a time.","Refuel only while it's off and cool; on propane, swap tanks with the engine off."],
   specs:[["Output (gas)","10,000 starting / 8,000 running watts"],["Output (LPG / NG)","7,250W / 5,500W running"],["Engine","439cc, electric + recoil start"],["Runtime","Up to 12 hrs at 25% load, 8-gal tank"],["Outlets","14-50R 50A, L14-30R 30A twist-lock, L5-30R 30A twist-lock, 20A 120V GFCI duplex"],["Safety","CO Alert auto-shutdown, low-oil shutoff"],["Noise / weight","74 dB at 1/4 load · 213 lb"]] },
 { id:"truss", name:"30x40 ft Global Truss System", model:"Global Truss F34 box truss", qty:1, img:"media/gallery/gear/truss-booth.jpg?v=3", imgs:["media/gallery/gear/truss-booth.jpg?v=3","media/gallery/gear/truss-corner.jpg?v=3"],
   tag:"Festival bones. The industry-standard box truss.",
   from:"Global Truss · Los Angeles, California and Karlsbad, Germany. Engineered to German TUV safety standards.",
   desc:"A full 30-by-40-foot ground-support structure in Global Truss F34, the TUV-approved box truss behind professional stage rigs worldwide. Four-point square section means it spans, towers, and takes load from any side.",
   works:"Precision aluminum segments join with conical couplers, pins, and R-clips into rigid beams; corner towers on base plates carry the horizontal spans, all rated by published load-span tables.",
   use:["Design the footprint and check every span against the F34 load tables.","Assemble segments on the ground: seat couplers, drive pins, clip them.","Raise the grid up the corner towers per your rigging plan.","Hang fixtures with rated clamps and steel safety cables, and inspect pins at every build."],
   specs:[["System","Global Truss F34, 290mm square section"],["Material","EN-AW 6082 T6 aluminum"],["Certification","TUV-approved system"],["Connections","Conical couplers, pins, R-clips"],["Rating","Published load-span tables, spans to 18m"]],
   rev:{line:"The TUV-approved industry standard for stage structures",src:"globaltruss.com"} },
 { id:"stage", name:"Stage Decks", model:"ARTFOX Easy Stage, 4x4 ft decks, 2 ft to 3.3 ft legs", qty:40, img:"media/gallery/gear/stage-lead.jpg", imgs:["media/gallery/gear/stage-lead.jpg","media/gallery/gear/stage-joined.jpg","media/gallery/gear/stage-folded.jpg"],
   from:"ARTFOX · aluminum frame stage decks with adjustable legs, sold from US stock.",
   tag:"Up to 640 square feet of stage. We deliver it, build it, and tear it down.",
   note:"Delivery, setup and teardown by our crew",
   desc:"Forty 4 by 4 foot stage decks that lock together into whatever stage your event needs: one big headliner stage, a DJ riser, a runway, or an extension off a venue's existing stage. Legs adjust from 2 feet up to 3.3 feet tall, so it works as a low riser or a raised performance stage.",
   works:"Each deck stands on its own legs and clamps to the decks around it, so the stage grows one 4 by 4 square at a time. Every deck added extends the stage in any direction you want, up to all 40 decks.",
   use:["Tell us the date, the venue, and the stage size and height you want.","We confirm the layout and how many decks it takes.","Our crew drops it off, builds it, and levels it before your doors open.","After the event our crew tears it down and hauls it out."],
   specs:[["Decks","40 in inventory"],["Deck size","4 x 4 ft (16 sq ft each)"],["Total surface","Up to 640 sq ft"],["Heights","2 ft to 3.3 ft, adjustable"],["Example sizes","16 x 40 ft, 20 x 32 ft, 24 x 24 ft"],["Service","Drop off, setup and teardown included by our crew"]] }
];

// Display order (Aiden 11/30): truss, stage and DJ decks first, Foam Daddy cannons last.
const GEAR_ORDER=["truss","stage","cdj","xdj","kspk","ksub","haze","fog","bubble","gen","foam1","foam2"];
GEAR.sort((a,b)=>GEAR_ORDER.indexOf(a.id)-GEAR_ORDER.indexOf(b.id));

function gearCard(g){
  const media = g.img
    ? `<div class="g-media"><img src="${g.img}" alt="${esc(g.model||g.name)}" loading="lazy" /></div>`
    : `<div class="g-media g-soon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M13 2 5 13h5l-1 9 8-11h-5z"/></svg><span>Photo coming soon</span></div>`;
  return `<button class="gear gear-btn" data-gear="${g.id}" aria-label="Details and specs for ${esc(g.name)}">
    ${media}
    <h3>${esc(g.name)}</h3>
  </button>`;
}
function renderGear(){
  const grid=document.getElementById("gearGrid"); if(!grid) return;
  grid.innerHTML=GEAR.map(gearCard).join("");
  const checks=document.getElementById("gearChecks");
  if(checks) checks.insertAdjacentHTML("beforeend",
    GEAR.map(g=>`<label class="check"><input type="checkbox" name="equipment" value="${esc(g.name)}" /><span>${esc(g.name)}</span></label>`).join(""));
}
function buildGearModal(){
  if(document.getElementById("gmModal")) return;
  const d=document.createElement("div");
  d.innerHTML=`<dialog class="gm" id="gmModal" aria-labelledby="gmTitle">
    <div class="gm-backdrop" data-gm-close></div>
    <div class="gm-dialog"><button class="gm-close" data-gm-close aria-label="Close">✕</button><div class="gm-body" id="gmBody"></div></div>
  </dialog>`;
  document.body.appendChild(d.firstElementChild);
  document.getElementById('gmModal').addEventListener('close',()=>{
    document.body.style.overflow=gearScrollStyle;
    if(gearRequestPending){
      gearRequestPending=false;
      const form=document.getElementById("rentForm");
      if(form){form.scrollIntoView({behavior:"smooth",block:"start"});form.querySelector('input[name="name"]').focus({preventScroll:true});}
    }else if(gearReturnTo&&gearReturnTo.isConnected) gearReturnTo.focus();
  });
}
let gearReturnTo=null,gearScrollStyle="",gearRequestPending=false;
function gearImgs(g){ return g.imgs || (g.img ? [g.img] : []); }
function openGear(id){
  const g=GEAR.find(x=>x.id===id); if(!g) return;
  const m=document.getElementById("gmModal"),b=document.getElementById("gmBody");
  const imgs=gearImgs(g);
  const gallery = imgs.length
    ? `<div class="gm-photo"><img id="gmMain" src="${imgs[0]}" alt="${esc(g.model||g.name)}" /></div>`+
      (imgs.length>1?`<div class="gm-thumbs">${imgs.map((s,i)=>`<button type="button" data-gm-thumb="${i}" aria-label="View ${i+1} of ${esc(g.name)}" aria-pressed="${i===0}" class="${i===0?"on":""}"><img src="${s}" alt="" /></button>`).join("")}</div>`:"")
    : "";
  b.innerHTML=`
    ${gallery}
    <div class="gm-head"><h3 id="gmTitle">${esc(g.name)}</h3>${g.model?`<div class="g-model">${esc(g.model)}</div>`:""}<span class="g-qty gm-qty">${g.qty} in inventory</span></div>
    ${g.from?`<p class="gm-from">${esc(g.from)}</p>`:""}
    <p class="gm-desc">${esc(g.desc)}</p>
    <h4>How it works</h4><p>${esc(g.works)}</p>
    <h4>How to use it</h4><ol>${g.use.map(u=>`<li>${esc(u)}</li>`).join("")}</ol>
    <h4>Specs</h4><dl class="gm-specs">${g.specs.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${g.rev?`<div class="gm-rev">${g.rev.stars?`<span class="gm-stars">${esc(g.rev.stars)}</span><span class="gm-count">${esc(g.rev.count)} · ${esc(g.rev.src)}</span><p>${esc(g.rev.line)}</p>`:`<p>${esc(g.rev.line)} <span class="gm-count">· ${esc(g.rev.src)}</span></p>`}</div>`:""}
    ${g.note?`<span class="g-note">${esc(g.note)}</span>`:""}
    <button class="btn btn-primary gm-request" data-gm-request="${esc(g.name)}">Request this item</button>`;
  gearReturnTo=document.activeElement;gearScrollStyle=document.body.style.overflow;
  m.showModal();document.body.style.overflow="hidden";m.querySelector(".gm-close").focus();
}
function closeGear(){
  const m=document.getElementById("gmModal"); if(!m) return;
  if(m.open) m.close();
}
renderGear();buildGearModal();
document.addEventListener("click",e=>{
  const card=e.target.closest("[data-gear]"); if(card){ openGear(card.getAttribute("data-gear")); return; }
  if(e.target.closest("[data-gm-close]")){ closeGear(); return; }
  const th=e.target.closest("[data-gm-thumb]");
  if(th){
    const main=document.getElementById("gmMain");
    if(main){ main.src=th.querySelector("img").src;
      document.querySelectorAll(".gm-thumbs button").forEach(t=>{t.classList.toggle("on",t===th);t.setAttribute("aria-pressed",String(t===th));}); }
    return;
  }
  const req=e.target.closest("[data-gm-request]");
  if(req){
    const val=req.getAttribute("data-gm-request");
    const box=document.querySelector(`#gearChecks input[value="${CSS.escape(val)}"]`);
    if(box) box.checked=true;
    gearRequestPending=true;
    closeGear();
  }
});
addEventListener("keydown",e=>{ if(e.key==="Escape") closeGear(); });

const LEADS_URL="https://social-command-center-lemon.vercel.app/api/public/leads";
/* arrayFields: names that must stay arrays even when one box is ticked.
   Without this the generic loop collapses a single checkbox to a string and
   the backend sees a different shape depending on how much was selected. */
function sendLead(kind,form,arrayFields){
  const fd=new FormData(form), data={kind}, arr=new Set(arrayFields||[]);
  for(const k of new Set(fd.keys())){
    const all=fd.getAll(k);
    data[k]=(arr.has(k)||all.length>1)?all:all[0];
  }
  // carry attribution so every signup is credited to the source that found them
  data.visitor_id   = TRACK.vid;
  data.first_source = TRACK.first.src || "";
  data.first_medium = TRACK.first.medium || "";
  data.first_campaign = TRACK.first.campaign || "";
  data.first_landing  = TRACK.first.landing || "";
  data.first_seen     = TRACK.first.ts || "";
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  return fetch(LEADS_URL,{method:"POST",signal:controller.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})
    .then(r=>{if(r.ok) track("Lead",{content_category:kind});return r;})
    .finally(()=>clearTimeout(timeout));
}
/* Honest submits: only show "you're in" when the request actually landed.
   If the endpoint is down, keep the form on screen and give the visitor a
   direct fallback instead of silently losing their lead. */
function submitHonest(form,promise,okId,hideSel){
  const btn=form.querySelector('button[type=submit]');
  const old=btn?btn.textContent:"";
  if(btn){btn.disabled=true;btn.textContent="Sending…";}
  promise.then(r=>{
    if(!r.ok) throw new Error("bad status "+r.status);
    form.querySelectorAll(hideSel).forEach(el=>el.style.display="none");
    const oldErr=form.querySelector(".submit-err"); if(oldErr) oldErr.remove();
    document.getElementById(okId).hidden=false;
  }).catch(()=>{
    if(btn){btn.disabled=false;btn.textContent=old;}
    let err=form.querySelector(".submit-err");
    if(!err){ err=document.createElement("p"); err.className="list-msg submit-err";
      err.style.color="#ff6a5e"; form.appendChild(err); }
    err.textContent="That didn't go through. Try again in a minute, or email contact@dartyforlife.com and we'll take care of you.";
  });
}
const listForm=document.getElementById("listForm");
if(listForm){
  listForm.addEventListener("submit",e=>{
    e.preventDefault();
    submitHonest(listForm,sendLead("list",listForm),"listMsg","input, button[type=submit], .list-fine");
  });
}
/* Ambassador application: name, phone, Instagram. Goes to the owner's inbox
   through the same leads endpoint (kind "ambassador"), never to the drop list. */
const ambForm=document.getElementById("ambForm");
if(ambForm){
  const ph=ambForm.elements.phone, ig=ambForm.elements.instagram;
  ph.addEventListener("input",()=>ph.setCustomValidity(""));
  ambForm.addEventListener("submit",e=>{
    e.preventDefault();
    const digits=ph.value.replace(/\D/g,"").replace(/^1(?=\d{10}$)/,"");
    ph.setCustomValidity(digits.length===10?"":"Enter a 10 digit phone number.");
    if(!ambForm.reportValidity()) return;
    // accept a pasted profile link or an @handle, store the bare username
    ig.value=ig.value.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i,"").replace(/[/?#].*$/,"").replace(/^@+/,"");
    submitHonest(ambForm,sendLead("ambassador",ambForm),"ambMsg","input, button[type=submit]");
  });
}
const rentForm=document.getElementById("rentForm");
if(rentForm){
  rentForm.addEventListener("submit",e=>{
    e.preventDefault();
    if(!rentForm.querySelector('input[name="equipment"]:checked')){
      alert("Pick at least one piece of gear."); return;
    }
    // goes through sendLead so a rental gets the same Meta Lead event and the
    // same first-touch attribution as The List; equipment stays an array
    submitHonest(rentForm,sendLead("rental",rentForm,["equipment"]),
                 "rentMsg",".field, .gf-set, button[type=submit]");
  });
}

let interestMemory="";
function getInterest(){
  try{ return sessionStorage.getItem("dfl-interest")||interestMemory; }
  catch(_){ return interestMemory; }
}
function setInterest(value){
  interestMemory=value;
  try{ sessionStorage.setItem("dfl-interest",value); }catch(_){}
}
function applyInterest(){
  const t=getInterest();
  const f=document.getElementById("interestField"), n=document.getElementById("listInterest");
  if(!t||!f) return;
  f.value=t;
  if(n){ n.innerHTML=`You'll be the first to know when <b>${esc(t)}</b> drops.`; n.hidden=false; }
  // the section shows ONE thing: the notify form after a Get Notified tap,
  // the ambassador pitch the rest of the time
  const nb=document.getElementById("notifyBlock"), ab=document.getElementById("ambBlock");
  if(nb&&ab){ nb.hidden=false; ab.hidden=true; }
}
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-notify]"); if(!t) return;
  e.preventDefault();
  setInterest(t.getAttribute("data-notify")||"");
  if(document.getElementById("listForm")){ applyInterest(); document.getElementById("list").scrollIntoView({behavior:"smooth"}); }
  else location.href="index.html#list";
});
// arriving from another page's Get Notified button lands on #list; a plain
// visit to the homepage keeps the ambassador pitch even if an interest is stored
if(location.hash==="#list") applyInterest();

/* ============================================================
   RELIVE THE NIGHTS — lazy muted loops (mobile-safe)
   ============================================================ */
(function(){
  const reels=document.querySelectorAll(".reel video, .acard video");
  if(!reels.length) return;
  if(matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const tryPlay=v=>{ const p=v.play(); if(p&&p.catch)p.catch(()=>{}); };
  const vio=new IntersectionObserver(entries=>{
    entries.forEach(en=>{
      const v=en.target;
      if(en.isIntersecting){
        if(!v.dataset.loaded){
          v.dataset.loaded="1";
          v.addEventListener("canplay",()=>{ if(v.dataset.inview==="1") tryPlay(v); },{once:true});
          v.src=v.dataset.src;
        }
        v.dataset.inview="1"; tryPlay(v);
      } else { v.dataset.inview="0"; v.pause(); }
    });
  },{threshold:.25});
  reels.forEach(v=>vio.observe(v));
})();

/* ============================================================
   HOME VENUE CARD — the whole card taps through to directions in
   whatever maps app fits the device. Same rule as the tour map:
   auto-pick the destination, never offer a choice of buttons.
   ============================================================ */
(function(){
  const cards=document.querySelectorAll("[data-venue]");
  if(!cards.length) return;
  const prefersApple=/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
  cards.forEach(card=>{
    const q=encodeURIComponent(card.getAttribute("data-venue"));
    const url=prefersApple ? `https://maps.apple.com/?q=${q}`
                           : `https://www.google.com/maps/search/?api=1&query=${q}`;
    const go=()=>window.open(url,"_blank","noopener");
    card.addEventListener("click",go);
    card.addEventListener("keydown",e=>{
      if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go(); }
    });
  });
})();

/* ============================================================
   VISIT MAP — touring fly-over of every upcoming venue.
   Starts at the NEXT event's venue, then flyTo (which
   zooms out and back in) to each other upcoming venue in date
   order, looping. The map card follows the current stop.
   Coords come from events.json (geocoded daily by the updater)
   with hardcoded fallbacks for the home venues.
   ============================================================ */
(function(){
  const VENUE_COORDS=[
    { match:"stratus", c:[33.4976074,-112.1528054] },
    { match:"the 44",  c:[33.5831282,-112.1552594] },
    { match:"ocho",    c:[33.4231680,-111.9258239] }
  ];
  const coordOf = m => (VENUE_COORDS.find(k=>k.match===m)||{}).c;
  function coordsFor(ev){
    if(typeof ev.lat==="number"&&typeof ev.lng==="number") return [ev.lat,ev.lng];
    const v=((ev.venue||"")+" "+(ev.city||"")).toLowerCase();
    const hit=VENUE_COORDS.find(k=>v.includes(k.match));
    return hit?hit.c:null;
  }
  /* Basemap = OpenFreeMap vector tiles drawn by MapLibre GL. No API key, no
     account, no request cap. (CARTO's raster tiles started returning an
     "API KEY REQUIRED" watermark in Nov 2026; do not go back to a keyed
     provider.) The library is loaded only when the map nears the screen. */
  const MAP_JS="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
  const MAP_CSS="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
  const MAP_STYLE="https://tiles.openfreemap.org/styles/dark";
  const ll = c => [c[1],c[0]];                       // [lat,lng] -> [lng,lat]
  function loadLib(){
    return new Promise((res,rej)=>{
      if(window.maplibregl) return res();
      const l=document.createElement("link"); l.rel="stylesheet"; l.href=MAP_CSS; document.head.appendChild(l);
      const sc=document.createElement("script"); sc.src=MAP_JS; sc.async=true;
      sc.onload=()=>res(); sc.onerror=rej; document.head.appendChild(sc);
    });
  }
  function pin(html,w,h){
    const outer=document.createElement("div"), inner=document.createElement("div");
    inner.style.width=w+"px"; inner.style.height=h+"px"; inner.innerHTML=html;
    outer.appendChild(inner); return {outer,inner};
  }
  function initMap(){
    const el=document.getElementById("themap"); if(!el) return;

    /* Tour stops: upcoming events with known coords, date order, unique venues.
       Rebuilt on dfl:events, because events.json merges asynchronously and a
       build-once list would tour the baked fallback and miss live Posh nights. */
    let stops=[];
    function buildStops(){
      const ups=EVENTS.filter(isUpcoming).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
      const out=[], seenV=new Set();
      ups.forEach(ev=>{
        const c=coordsFor(ev); if(!c) return;
        const key=(ev.venue||"").toLowerCase(); if(!key||key.includes("ocho")||seenV.has(key)) return;
        seenV.add(key);
        out.push({ c, venue:ev.venue, city:ev.city||"", ev });
      });
      // Keep Glendale on the tour even before the next weekly event is listed.
      if(![...seenV].some(v=>v.includes("44")))
        out.push({ c:coordOf("the 44"), venue:"The 44", city:"Glendale, AZ 85302", ev:null, label:"Glendale · every week" });
      if(!out.length) out.push({ c:coordOf("stratus"), venue:"Stratus Event Center", city:"Phoenix, AZ 85031", ev:null });
      return out;
    }

    let map=null, pins=[];
    const PIN='<span class="bm-ping"></span><svg viewBox="0 0 24 34" width="30" height="42"><path d="M12 0C5.9 0 1 4.9 1 11c0 7.7 9.6 21.3 10 21.9.2.3.6.3.8 0C12.4 32.3 23 18.7 23 11 23 4.9 18.1 0 12 0z" fill="#ff2bd6" stroke="#14040f" stroke-width="1.4"/><circle cx="12" cy="11" r="4" fill="#14040f"/></svg>';
    const PIN_PAST='<svg viewBox="0 0 24 34" width="20" height="28"><path d="M12 0C5.9 0 1 4.9 1 11c0 7.7 9.6 21.3 10 21.9.2.3.6.3.8 0C12.4 32.3 23 18.7 23 11 23 4.9 18.1 0 12 0z" fill="rgba(255,43,214,.4)" stroke="#14040f" stroke-width="1.4"/><circle cx="12" cy="11" r="4" fill="#14040f"/></svg>';
    // past host venues — dim pins that show the footprint without joining the tour
    const PAST_VENUES=[
      { name:"The Duce",                c:[33.4423306,-112.0736119] },
      { name:"The Pemberton",           c:[33.4608259,-112.0708149] },
      { name:"Dink & Dine Pickle Park", c:[33.4353888,-111.8661161] }
    ];
    function placeMarkers(){
      if(!map) return;
      pins.forEach(m=>m.remove()); pins=[];
      stops.forEach(s=>{
        const p=pin(PIN,30,42); p.inner.className="dfl-marker";
        pins.push(new maplibregl.Marker({element:p.outer,anchor:"bottom",offset:[0,2]}).setLngLat(ll(s.c)).addTo(map));
      });
      PAST_VENUES.forEach(v=>{
        if(stops.some(s=>(s.venue||"").toLowerCase().includes(v.name.toLowerCase().slice(0,8)))) return;
        const p=pin(PIN_PAST,20,28); p.inner.className="dfl-marker-past"; p.outer.title=v.name;
        pins.push(new maplibregl.Marker({element:p.outer,anchor:"bottom",offset:[0,2]}).setLngLat(ll(v.c)).addTo(map));
      });
    }

    const nameEl=document.querySelector(".map-card .mc-name");
    const addrEl=document.querySelector(".map-card .mc-addr");
    // one tap = directions in whatever maps app fits the device. No buttons.
    const prefersApple=/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
    let mapsUrl=CONFIG.mapStratus;
    function setCard(s){
      if(nameEl) nameEl.textContent=s.venue;
      if(addrEl){
        const d=s.ev?parseDate(s.ev.date):null;
        addrEl.textContent=(s.ev&&d)
          ? `${s.ev.title} · ${WK[d.getDay()]} ${MONTHS[d.getMonth()]} ${d.getDate()} · ${s.city}`
          : (s.label ? `${s.label} · ${s.city}` : s.city);
      }
      const q=encodeURIComponent(`${s.venue}, ${s.city}`);
      mapsUrl=prefersApple ? `https://maps.apple.com/?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
    }
    const mapWrap=document.getElementById("visit-map");
    if(mapWrap) mapWrap.addEventListener("click",()=>window.open(mapsUrl,"_blank","noopener"));

    let idx=-1, timer=null, started=false;
    function goTo(i){
      if(!stops.length) return;
      idx=((i%stops.length)+stops.length)%stops.length;
      const s=stops[idx];
      setCard(s);
      // flyTo zooms out and back in between distant points
      if(map) map.flyTo({center:ll(s.c),zoom:14,duration:3400,essential:true});
    }
    function refresh(){
      stops=buildStops();
      placeMarkers();
      if(started){ idx=-1; goTo(0); }
      else if(stops.length) setCard(stops[0]);
    }
    function startTour(){
      if(started||!map) return; started=true;
      map.resize();
      goTo(0);                                          // next event's venue first
      if(stops.length>1) timer=setInterval(()=>goTo(idx+1),9500);
    }
    refresh();                                       // card text from what we have now
    document.addEventListener("dfl:events",refresh); // and again once Posh data lands
    document.addEventListener("visibilitychange",()=>{ // don't burn the battery in a background tab
      if(document.hidden){ if(timer){clearInterval(timer);timer=null;} }
      else if(started&&stops.length>1&&!timer) timer=setInterval(()=>goTo(idx+1),9500);
    });

    /* Two triggers: fetch the library a screen early, start the tour once
       the map is really on screen. If the library or WebGL is unavailable the
       dark panel and the directions card still work on their own. */
    let inView=false, booting=false;
    function boot(){
      if(booting) return; booting=true;
      loadLib().then(()=>{
        map=new maplibregl.Map({container:el,style:MAP_STYLE,center:[-112.10,33.52],zoom:9,
          interactive:false,attributionControl:false,fadeDuration:0});
        map.on("load",()=>{ placeMarkers(); if(inView) startTour(); });
      }).catch(()=>{ booting=false; });
    }
    if("IntersectionObserver" in window&&mapWrap){
      const near=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){boot();near.disconnect();}}),{rootMargin:"900px 0px"});
      near.observe(mapWrap);
      const ob=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){inView=true;startTour();ob.disconnect();}}),{threshold:.3});
      ob.observe(mapWrap);
    } else { inView=true; setTimeout(boot,800); }
  }
  if(document.readyState==="complete") initMap();
  else addEventListener("load",initMap);
})();

/* ============================================================
   SHARED BEAT CLOCK + GLOBAL EXPORT
   ============================================================ */
const BEAT_MS=600;
function beatEnv(tMs){ const phase=(tMs%BEAT_MS)/BEAT_MS; return Math.pow(1-phase,2.2); }
document.querySelectorAll('.hero-video').forEach(v=>{
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection?.saveData){v.pause();v.removeAttribute('autoplay');v.style.display='none';}
});
window.DFL={CONFIG,get EVENTS(){return EVENTS;},IC,beatEnv,BEAT_MS};

/* ============================================================
   GOOGLE EVENT SCHEMA — structured data so events surface in
   Google Search / "things to do in Phoenix". Rebuilt from the
   live EVENTS list (real data only; skips undated entries).
   ============================================================ */
// Event JSON-LD is generated once by scripts/render-seo.mjs on relevant pages.

/* ============================================================
   CROSS-SELL — one popup, majors crowd <-> bar nights crowd.
   Shows only when ALL of these hold: the visitor has a segment,
   the pitched series has a REAL upcoming event, we're not already
   on the pitched page, the ticket modal isn't open, and it hasn't
   shown in the last 14 days. Copy pulls straight from the pages
   it points at — nothing invented.
   ============================================================ */
const XS={
  major:{ pitch:"bar", eyebrow:"You pull up to the big ones",
    h:'Every week is a <em>Darty</em>',
    body:"Headliners are once a month. Darty Bars is a themed bar night every week. Come early, get in cheap or free.",
    cta:"See bar nights", btn:"btn-bars" },
  bar:{ pitch:"major", eyebrow:"You pull up every week",
    h:'Once a month, <em>thousands</em> deep',
    body:"You know the weekly bar nights. The headliners are the full-production big ones at Stratus, and they are gone when they are gone.",
    cta:"See headliners", btn:"btn-primary" },
  tempe:{ pitch:"major", eyebrow:"Tempe knows the vibe",
    h:'Once a month, <em>thousands</em> deep',
    body:"The headliners are the full-production big ones at Stratus. One night, and gone when they are gone.",
    cta:"See headliners", btn:"btn-primary" },
  scottsdale:{ pitch:"major", eyebrow:"Scottsdale knows the vibe",
    h:'Once a month, <em>thousands</em> deep',
    body:"The headliners are the full-production big ones at Stratus. One night, and gone when they are gone.",
    cta:"See headliners", btn:"btn-primary" }
};
function maybeXsell(){
  if(document.getElementById("xsModal")) return;             // once per pageview
  const seg=getSeg(); if(!seg) return;
  const x=XS[seg]; if(!x) return;
  if(path===SERIES[x.pitch].page) return;                    // already exploring it
  if(!EVENTS.some(e=>isUpcoming(e)&&classify(e)===x.pitch)) return; // nothing on sale to pitch
  const last=Number(store.get(XS_KEY)||0);
  if(Date.now()-last < 14*24*3600*1000) return;              // frequency cap
  const d=document.createElement("div");
  d.innerHTML=`
  <div class="xs" id="xsModal" data-pitch="${x.pitch}" aria-hidden="true" role="dialog" aria-modal="true" aria-label="More DartyForLife nights">
    <div class="xs-backdrop" data-xs-close></div>
    <div class="xs-card">
      <button class="xs-close" data-xs-close aria-label="Close">✕</button>
      <span class="eyebrow">${x.eyebrow}</span>
      <h3 class="disp xs-h">${x.h}</h3>
      <p>${x.body}</p>
      <div class="xs-actions">
        <a class="btn ${x.btn}" href="${SERIES[x.pitch].page}">${x.cta} ${IC.arrow}</a>
        <button class="btn btn-ghost btn-sm" data-xs-close>Maybe later</button>
      </div>
    </div>
  </div>`;
  document.body.appendChild(d.firstElementChild);
  const m=document.getElementById("xsModal");
  let xsReturn=null;
  const close=()=>{ m.classList.remove("open"); m.setAttribute("aria-hidden","true");
    document.body.style.overflow=""; if(xsReturn&&xsReturn.focus)xsReturn.focus();
    setTimeout(()=>m.remove(),320); };
  m.addEventListener("click",e=>{ if(e.target.closest("[data-xs-close]")||e.target.classList.contains("xs-backdrop")) close(); });
  addEventListener("keydown",e=>{ if(e.key==="Escape"&&m.classList.contains("open")) close(); });
  const open=()=>{ m.classList.add("open"); m.setAttribute("aria-hidden","false");
    document.body.style.overflow="hidden"; xsReturn=document.activeElement;
    m.querySelector(".xs-close").focus(); store.set(XS_KEY,String(Date.now())); };
  let fired=false;
  const fire=()=>{
    if(fired) return;
    // never stack on top of an open checkout — wait and retry once
    if(tkModal&&tkModal.classList.contains("open")){ setTimeout(fire,10000); return; }
    fired=true; open();
  };
  // trigger: 35% scroll depth or 7s, whichever lands first
  const onScroll=()=>{ const sc=scrollY/(document.body.scrollHeight-innerHeight||1);
    if(sc>0.35){ removeEventListener("scroll",onScroll); fire(); } };
  addEventListener("scroll",onScroll,{passive:true});
  setTimeout(fire,7000);
}

/* ============================================================
   CONCIERGE ISLAND — the OpenClaw widget (chat + fan poll),
   embedded as a fully ISOLATED cross-origin iframe: sandboxed,
   different origin, so nothing inside it can ever read or touch
   this page's DOM, storage, or forms. Lazy-mounted: the iframe
   does not exist until the launcher is tapped. The only inbound
   channel is a postMessage close signal, origin-checked.
   ============================================================ */
const ISLAND_ORIGIN="https://openclaw-six-rho.vercel.app";
/* OFF until the concierge brain is actually answering. The backend moved to
   Vercel because Netlify deploys on this account are blocked by a credit
   paywall AND a Netlify env var never reaches an already-deployed function,
   so the key could not be picked up there. The Vercel endpoint is live and
   its origin allow-list is enforcing; it still answers {"error":"brain
   unavailable"} until ANTHROPIC_API_KEY is set on the Vercel project. The
   embed catches that and replies with its canned "check our Instagram"
   fallback, and a chat button that deflects every real question reads worse
   than no chat, so it stays hidden. Flip to true once
   `curl -X POST https://openclaw-six-rho.vercel.app/api/chat
    -H 'Content-Type: application/json' -H 'Origin: https://dartyforlife.com'
    -d '{"brand":"darty","message":"hi"}'`
   returns a `reply` field. */
const SHOW_CONCIERGE = false;
(function buildIsland(){
  if(!SHOW_CONCIERGE) return;
  const CHAT_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.6A8 8 0 1 1 21 12z"/></svg>';
  const btn=document.createElement("button");
  btn.id="islandBtn"; btn.type="button";
  btn.setAttribute("aria-label","Ask Darty: chat and fan poll");
  btn.setAttribute("aria-expanded","false");
  btn.innerHTML=CHAT_IC+"<span>Ask Darty</span>";
  document.body.appendChild(btn);
  let panel=null;
  function close(){ if(panel){ panel.remove(); panel=null; btn.setAttribute("aria-expanded","false"); } }
  btn.addEventListener("click",()=>{
    if(panel) return close();
    panel=document.createElement("div");
    panel.id="islandPanel";
    const f=document.createElement("iframe");
    f.src=`${ISLAND_ORIGIN}/embed.html?brand=darty`;
    f.title="Darty Concierge: chat and fan poll";
    f.setAttribute("sandbox","allow-scripts allow-same-origin allow-popups");
    f.setAttribute("referrerpolicy","strict-origin");
    panel.appendChild(f);
    document.body.appendChild(panel);
    btn.setAttribute("aria-expanded","true");
  });
  addEventListener("message",e=>{
    if(e.origin===ISLAND_ORIGIN && e.data && e.data.type==="dfl-island-close") close();
  });
})();

/* boot */
renderGrids();
renderNext();

observeReveals();
maybeXsell();

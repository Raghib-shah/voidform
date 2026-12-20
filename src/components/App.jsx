import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
const ReactDOM = { createRoot, flushSync };
window.React = React;
window.ReactDOM = ReactDOM;

/* =====================================================================
   VOIDFORM PHANTOM X1 — React front-end (MERN front-end layer only; no
   backend or database yet). Same design, same CSS, same content and
   animation as the original static build — only the rendering layer
   changed. The page below is rendered by React components; the
   teardown film, configurator, reflex lab and order flow run in an
   effect exactly as before.

   Picture loading sequence (site-wide rule):
   - Hero picture loads first, immediately, at high priority.
   - As you scroll, the picture nearest the screen loads next.
   - Everything else loads strictly one-by-one in the background
     during idle time, so pictures never all load at once and the
     page never stutters.
   ===================================================================== */
if (!window.React || !window.ReactDOM) {
  document.getElementById('root').innerHTML =
    '<p style="padding:48px clamp(18px,4vw,48px);font-family:Sora,system-ui,sans-serif;color:#f4efff">' +
    'VOIDFORM is loading\u2026 if this stays, check your connection and refresh.</p>';
} else {

var h = React.createElement;
var useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;

/* ---------------- sequential picture loader ---------------- */
var ImageQueue = (function () {
  var PIXEL = '/assets/img-01.gif';
  var entries = [], loadedUrls = {}, inflight = 0, seq = 0;
  var idleReady = false, idleScheduled = false, scrollTick = false;

  function distance(e) {
    if (!e.el || !e.el.isConnected) return 1e9;
    var r = e.el.getBoundingClientRect(), vh = window.innerHeight || 800;
    if (r.bottom < 0) return -r.bottom;
    if (r.top > vh) return r.top - vh;
    return 0;
  }
  function urlLoading(url) {
    return entries.some(function (e) { return e.url === url && e.state === 'loading'; });
  }
  function scheduleIdle() {
    if (idleReady || idleScheduled) return;
    idleScheduled = true;
    var go = function () { idleReady = true; pump(); };
    if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 2000 });
    else setTimeout(go, 600);
  }
  function pump() {
    var vh = window.innerHeight || 800;
    var list = entries
      .filter(function (e) { return e.state === 'pending'; })
      .sort(function (a, b) {
        return (b.boost - a.boost) || (distance(a) - distance(b)) || (a.seq - b.seq);
      });
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (loadedUrls[e.url]) { finish(e); continue; }
      if (urlLoading(e.url)) continue;               /* duplicate: wait for the one copy */
      var near = e.boost > 0 || distance(e) <= vh * 1.5;
      if (near) {
        if (inflight < 2) start(e);                  /* near screen: load now, closest first */
      } else {
        if (!idleReady) { scheduleIdle(); break; }   /* far away: idle time only */
        if (inflight === 0) start(e);                /* background: strictly one-by-one */
        break;
      }
      if (inflight >= 2) break;
    }
  }
  function start(e) {
    e.state = 'loading';
    inflight++;
    var released = false;
    function release() { if (!released) { released = true; inflight--; } }
    /* one slow picture must never hold the whole queue hostage */
    var stall = setTimeout(function () { release(); pump(); }, 12000);
    var img = new Image();
    img.decoding = 'async';
    try { img.fetchPriority = (e.eager || e.boost > 0) ? 'high' : 'low'; } catch (err) {}
    img.onload = function () {
      clearTimeout(stall); release();
      var apply = function () { loadedUrls[e.url] = true; finishAll(e.url); pump(); };
      if (img.decode) img.decode().then(apply, apply); else apply();
    };
    img.onerror = function () {
      clearTimeout(stall); release();
      if (!e.retried) {                               /* one retry, then show it natively */
        e.retried = true; e.state = 'pending';
        setTimeout(pump, 800);
      } else { loadedUrls[e.url] = true; finishAll(e.url); }
      pump();
    };
    img.src = e.url;
  }
  function finish(e) { if (e.state !== 'done') { e.state = 'done'; e.onLoad(); } }
  function finishAll(url) {
    entries.forEach(function (e) { if (e.url === url) finish(e); });
  }
  window.addEventListener('scroll', function () {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(function () { scrollTick = false; pump(); });
  }, { passive: true });
  window.addEventListener('resize', pump);

  return {
    PIXEL: PIXEL,
    register: function (opts) {
      var e = { url: opts.url, el: opts.el, eager: !!opts.eager,
                boost: opts.boost || 0, onLoad: opts.onLoad,
                state: 'pending', seq: seq++, retried: false };
      entries.push(e);
      if (loadedUrls[e.url]) finish(e);
      else if (e.eager) start(e);                     /* hero: first, right away */
      else pump();
      return e;
    },
    setBoost: function (e, boost) { if (e && e.boost !== boost) { e.boost = boost; pump(); } },
    unregister: function (e) {
      var i = entries.indexOf(e);
      if (i >= 0) entries.splice(i, 1);
    }
  };
})();

/* <img> that only receives its real src when its turn in the queue comes.
   Every picture on this page sits in a fixed-size frame, so nothing
   shifts while it loads and the look is unchanged. */
function SeqImg(props) {
  var ref = useRef(null);
  var shownState = useState(false), shown = shownState[0], setShown = shownState[1];
  var entryRef = useRef(null);
  useEffect(function () {
    var entry = ImageQueue.register({
      url: props.src, el: ref.current, eager: props.eager, boost: props.boost || 0,
      onLoad: function () { setShown(true); }
    });
    entryRef.current = entry;
    return function () { ImageQueue.unregister(entry); };
  }, []);
  useEffect(function () {
    ImageQueue.setBoost(entryRef.current, props.boost || 0);
  }, [props.boost]);
  return h('img', {
    ref: function (el) { ref.current = el; if (props.imgRef) props.imgRef(el); },
    id: props.id, className: props.className, alt: props.alt,
    src: shown ? props.src : ImageQueue.PIXEL, style: props.style, decoding: 'async'
  });
}

/* ---------------- page (same markup as the original build) ---------------- */
function App() {
  useEffect(function () {

/* ================= CONTROLLER SVG BUILDER ================= */
var BODY = "M270 142 C345 118 555 118 630 142 C722 170 792 252 816 382 C833 472 814 546 758 554 " +
  "C698 562 648 472 598 412 C556 362 344 362 302 412 C252 472 202 562 142 554 " +
  "C86 546 67 472 84 382 C108 252 178 170 270 142 Z";

function stickSVG(cx, cy, p){
  return '<circle cx="'+cx+'" cy="'+cy+'" r="66" fill="#07080f" stroke="rgba(255,255,255,.10)" stroke-width="1.5"/>' +
    '<circle cx="'+cx+'" cy="'+cy+'" r="58" fill="none" stroke="rgba(0,0,0,.7)" stroke-width="7"/>';
}
function stickCapSVG(cx, cy, p){
  return '<g class="stick-cap">' +
    '<circle cx="'+cx+'" cy="'+(cy+7)+'" r="30" fill="#0b0c13"/>' +
    '<circle cx="'+cx+'" cy="'+cy+'" r="48" fill="url(#'+p+'-cap)"/>' +
    '<circle cx="'+cx+'" cy="'+cy+'" r="48" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="5" stroke-dasharray="3 5"/>' +
    '<circle cx="'+cx+'" cy="'+cy+'" r="34" fill="url(#'+p+'-dish)"/>' +
    '<path d="M '+(cx-30)+' '+(cy-30)+' A 42 42 0 0 1 '+(cx+26)+' '+(cy-34)+'" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="3" stroke-linecap="round"/>' +
    '</g>';
}
function faceBtn(cx, cy, letter, p, dx, dy, delay){
  return '<g class="part btn-face" data-dx="'+dx+'" data-dy="'+dy+'" data-rot="'+(dx>0?14:-14)+'" data-delay="'+delay+'">' +
    '<circle cx="'+cx+'" cy="'+(cy+5)+'" r="31" fill="rgba(0,0,0,.55)"/>' +
    '<circle class="btn-cap" cx="'+cx+'" cy="'+cy+'" r="31" fill="url(#'+p+'-btn)" stroke="var(--glow)" stroke-width="1.6"/>' +
    '<ellipse cx="'+(cx-10)+'" cy="'+(cy-13)+'" rx="13" ry="7" fill="rgba(255,255,255,.28)"/>' +
    '<text x="'+cx+'" y="'+(cy+8)+'" text-anchor="middle" font-family="Anton,sans-serif" font-size="23" fill="#fff">'+letter+'</text></g>';
}

function controllerSVG(p, withLabels){
  var traces = "";
  var tracePaths = [
    "M250 250 H380 V300 H450","M650 250 H540 V300 H480","M300 380 H400 V340",
    "M600 380 H510 V345","M450 210 V262","M340 200 H420 V240","M560 200 H490 V240",
    "M250 320 H330 V390","M650 320 H575 V390","M450 380 V430 H380","M450 430 H530"
  ];
  tracePaths.forEach(function(d,i){
    traces += '<path d="'+d+'" fill="none" stroke="'+(i%2?'var(--glow)':'var(--glow2)')+
      '" stroke-width="2" opacity=".55"/>';
  });
  var pads = "";
  [[250,250],[650,250],[300,380],[600,380],[450,210],[340,200],[560,200],[380,430],[530,430],[330,390],[575,390]]
    .forEach(function(c){ pads += '<circle cx="'+c[0]+'" cy="'+c[1]+'" r="5" fill="#e8c268"/>'; });
  var gripDotsL = "", gripDotsR = "";
  for(var r=0;r<6;r++) for(var c=0;c<5;c++){
    gripDotsL += '<circle cx="'+(128+c*26+(r%2)*12)+'" cy="'+(430+r*20)+'" r="3.4" fill="rgba(255,255,255,.13)"/>';
    gripDotsR += '<circle cx="'+(668+c*26+(r%2)*12)+'" cy="'+(430+r*20)+'" r="3.4" fill="rgba(255,255,255,.13)"/>';
  }
  var labels = "";
  if(withLabels){
    labels = '<g class="labels" opacity="0">' +
      '<line class="lbl-line" x1="392" y1="40" x2="392" y2="18"/><text class="lbl" x="330" y="12">FACEPLATE</text>' +
      '<line class="lbl-line" x1="96" y1="112" x2="118" y2="146"/><text class="lbl" x="8" y="172">HALL STICKS</text>' +
      '<line class="lbl-line" x1="788" y1="66" x2="800" y2="96"/><text class="lbl" x="688" y="122">OPTICAL BUTTONS</text>' +
      '<line class="lbl-line" x1="560" y1="300" x2="700" y2="330"/><text class="lbl" x="712" y="336">VOID-1 CORE</text>' +
      '<line class="lbl-line" x1="176" y1="500" x2="126" y2="578"/><text class="lbl" x="24" y="604">40H CELL</text>' +
      '<line class="lbl-line" x1="812" y1="548" x2="826" y2="592"/><text class="lbl" x="726" y="620">VOID GRIPS</text>' +
      '</g>' +
      '<g class="guides" opacity="0">' +
      '<line class="guide" x1="255" y1="30" x2="255" y2="580"/><line class="guide" x1="450" y1="20" x2="450" y2="580"/>' +
      '<line class="guide" x1="660" y1="30" x2="660" y2="580"/></g>';
  }
  return '<svg class="ctrl-svg" viewBox="0 0 900 640" role="img" aria-label="Phantom X1 controller">' +
  '<defs>' +
    '<linearGradient id="'+p+'-shell" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" style="stop-color:var(--shellA)"/><stop offset=".45" style="stop-color:var(--shellB)"/>' +
      '<stop offset="1" style="stop-color:var(--shellC)"/></linearGradient>' +
    '<linearGradient id="'+p+'-back" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#23232f"/><stop offset="1" stop-color="#06060b"/></linearGradient>' +
    '<radialGradient id="'+p+'-cap" cx=".35" cy=".3" r=".95">' +
      '<stop offset="0" stop-color="#565d73"/><stop offset=".55" stop-color="#232633"/><stop offset="1" stop-color="#0a0b12"/></radialGradient>' +
    '<radialGradient id="'+p+'-dish" cx=".5" cy=".42" r=".8">' +
      '<stop offset="0" stop-color="#10121c"/><stop offset="1" stop-color="#262b3d"/></radialGradient>' +
    '<radialGradient id="'+p+'-btn" cx=".35" cy=".28" r=".95">' +
      '<stop offset="0" stop-color="#4a5169"/><stop offset=".6" stop-color="#1b1e2b"/><stop offset="1" stop-color="#08090f"/></radialGradient>' +
    '<linearGradient id="'+p+'-pcb" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#0d1430"/><stop offset="1" stop-color="#05070f"/></linearGradient>' +
    '<linearGradient id="'+p+'-batt" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" stop-color="#2a1650"/><stop offset="1" stop-color="#12082a"/></linearGradient>' +
    '<radialGradient id="'+p+'-core" cx=".5" cy=".5" r=".5">' +
      '<stop offset="0" stop-color="#fff"/><stop offset=".35" style="stop-color:var(--glow2)"/>' +
      '<stop offset="1" style="stop-color:var(--glow)" stop-opacity="0"/></radialGradient>' +
    '<filter id="'+p+'-blur" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>' +
    '<filter id="'+p+'-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>' +
    '<clipPath id="'+p+'-clip"><path d="'+BODY+'"/></clipPath>' +
  '</defs>' +

  '<ellipse class="ctrl-shadow" cx="450" cy="588" rx="320" ry="34" fill="#000" opacity=".6" filter="url(#'+p+'-soft)"/>' +
  '<ellipse class="ctrl-glowfloor" cx="450" cy="584" rx="260" ry="26" style="fill:var(--glow)" opacity=".34" filter="url(#'+p+'-soft)"/>' +

  /* paddles (configurator extra) */
  '<g class="paddles" style="display:none">' +
    '<path d="M150 400 q-46 60 -30 128 q34 14 58 -34 q16 -58 -28 -94Z" fill="#171126" stroke="var(--glow)" stroke-width="2"/>' +
    '<path d="M750 400 q46 60 30 128 q-34 14 -58 -34 q-16 -58 28 -94Z" fill="#171126" stroke="var(--glow)" stroke-width="2"/>' +
  '</g>' +

  /* triggers */
  '<g class="part" data-dx="-70" data-dy="-86" data-rot="-10" data-delay=".06">' +
    '<rect x="196" y="76" width="150" height="74" rx="30" fill="url(#'+p+'-back)" stroke="rgba(255,255,255,.14)"/>' +
    '<rect x="216" y="88" width="110" height="9" rx="4.5" style="fill:var(--glow2)" opacity=".85"/>' +
    '<text x="271" y="126" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="15" letter-spacing="3" fill="#9d8fc4">LT</text></g>' +
  '<g class="part" data-dx="70" data-dy="-86" data-rot="10" data-delay=".06">' +
    '<rect x="554" y="76" width="150" height="74" rx="30" fill="url(#'+p+'-back)" stroke="rgba(255,255,255,.14)"/>' +
    '<rect x="574" y="88" width="110" height="9" rx="4.5" style="fill:var(--glow2)" opacity=".85"/>' +
    '<text x="629" y="126" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="15" letter-spacing="3" fill="#9d8fc4">RT</text></g>' +

  /* back shell */
  '<g class="part" data-dx="0" data-dy="62" data-rot="0" data-delay="0">' +
    '<path d="'+BODY+'" fill="url(#'+p+'-back)" stroke="rgba(255,255,255,.10)" stroke-width="1.5"/></g>' +

  /* PCB + core */
  '<g class="part" data-dx="0" data-dy="18" data-rot="0" data-delay=".02"><g transform="translate(450 348) scale(.925) translate(-450 -348)">' +
    '<path d="'+BODY+'" fill="url(#'+p+'-pcb)" style="stroke:var(--glow)" stroke-width="2" stroke-opacity=".55"/>' +
    traces + pads +
    '<rect x="392" y="262" width="116" height="80" rx="10" fill="#0a0a14" stroke="rgba(255,255,255,.22)"/>' +
    '<text x="450" y="298" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="17" font-weight="700" fill="#fff">VOID-1</text>' +
    '<text x="450" y="322" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="10.5" letter-spacing="2" fill="#9d8fc4">4000 HZ</text>' +
    '<rect x="300" y="196" width="64" height="38" rx="6" fill="#0a0a14" stroke="rgba(255,255,255,.16)"/>' +
    '<rect x="536" y="196" width="64" height="38" rx="6" fill="#0a0a14" stroke="rgba(255,255,255,.16)"/>' +
    '<circle cx="255" cy="255" r="34" fill="none" style="stroke:var(--glow2)" stroke-width="3" opacity=".8"/>' +
    '<circle cx="545" cy="372" r="34" fill="none" style="stroke:var(--glow2)" stroke-width="3" opacity=".8"/>' +
    '<circle cx="255" cy="255" r="9" fill="#e8c268"/><circle cx="545" cy="372" r="9" fill="#e8c268"/>' +
  '</g></g>' +

  /* battery */
  '<g class="part" data-dx="-232" data-dy="152" data-rot="-13" data-delay=".14">' +
    '<rect x="358" y="264" width="184" height="82" rx="18" fill="url(#'+p+'-batt)" style="stroke:var(--glow)" stroke-width="1.6"/>' +
    '<text x="450" y="300" text-anchor="middle" font-family="Anton,sans-serif" font-size="26" fill="#fff">40H CELL</text>' +
    '<rect x="394" y="314" width="112" height="9" rx="4.5" fill="rgba(255,255,255,.14)"/>' +
    '<rect x="394" y="314" width="88" height="9" rx="4.5" style="fill:var(--glow2)"/></g>' +

  /* faceplate */
  '<g class="part" data-dx="0" data-dy="-116" data-rot="0" data-delay=".1">' +
    '<path d="'+BODY+'" fill="url(#'+p+'-shell)"/>' +
    '<g clip-path="url(#'+p+'-clip)">' +
      '<ellipse cx="450" cy="128" rx="360" ry="90" fill="#fff" opacity=".08" filter="url(#'+p+'-soft)"/>' +
      '<ellipse cx="180" cy="300" rx="120" ry="240" style="fill:var(--glow)" opacity=".13" filter="url(#'+p+'-soft)"/>' +
      '<ellipse cx="730" cy="300" rx="120" ry="240" style="fill:var(--glow2)" opacity=".07" filter="url(#'+p+'-soft)"/>' +
      '<path d="M120 470 C240 400 660 400 780 470 L780 580 L120 580Z" fill="#000" opacity=".28"/>' +
    '</g>' +
    '<path d="'+BODY+'" fill="none" style="stroke:var(--glow)" stroke-width="3" opacity=".5" filter="url(#'+p+'-blur)"/>' +
    '<path d="'+BODY+'" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1.4"/>' +
    /* touchpad */
    '<path d="M382 162 H518 L532 232 Q450 254 368 232Z" fill="rgba(0,0,0,.34)" stroke="rgba(255,255,255,.14)"/>' +
    '<path d="M382 162 H518" style="stroke:var(--glow2)" stroke-width="3" stroke-linecap="round" opacity=".9"/>' +
    '<rect x="424" y="132" width="52" height="13" rx="6.5" fill="#05060a" stroke="rgba(255,255,255,.2)"/>' +
    stickSVG(255,255,p) + stickSVG(545,372,p) +
    '<circle cx="660" cy="255" r="86" fill="rgba(0,0,0,.20)"/>' +
    '<circle cx="362" cy="372" r="72" fill="rgba(0,0,0,.20)"/>' +
    '<circle cx="332" cy="196" r="11" fill="#0c0e16" stroke="rgba(255,255,255,.22)"/>' +
    '<circle cx="568" cy="196" r="11" fill="#0c0e16" stroke="rgba(255,255,255,.22)"/>' +
    '<g fill="rgba(255,255,255,.30)">' +
      '<circle cx="398" cy="272" r="3"/><circle cx="398" cy="286" r="3"/><circle cx="398" cy="300" r="3"/>' +
      '<circle cx="502" cy="272" r="3"/><circle cx="502" cy="286" r="3"/><circle cx="502" cy="300" r="3"/></g>' +
    '<rect x="414" y="326" width="72" height="7" rx="3.5" style="fill:var(--glow2)" opacity=".95"/>' +
    '<text class="engrave-txt" x="466" y="358" text-anchor="middle" font-family="JetBrains Mono,monospace" ' +
      'font-size="15" letter-spacing="4" fill="rgba(255,255,255,.85)"></text>' +
  '</g>' +

  /* grip texture shells */
  '<g class="part" data-dx="-88" data-dy="70" data-rot="-12" data-delay=".2"><g clip-path="url(#'+p+'-clip)">' +
    '<path d="M70 360 C150 420 250 430 320 400 C280 480 220 570 140 570 C70 570 55 450 70 360Z" fill="rgba(0,0,0,.24)"/>' +
    gripDotsL +
  '</g></g>' +
  '<g class="part" data-dx="88" data-dy="70" data-rot="12" data-delay=".2"><g clip-path="url(#'+p+'-clip)">' +
    '<path d="M830 360 C750 420 650 430 580 400 C620 480 680 570 760 570 C830 570 845 450 830 360Z" fill="rgba(0,0,0,.24)"/>' +
    gripDotsR +
  '</g></g>' +

  /* light core rings + logo */
  '<g class="part lightcore" data-dx="0" data-dy="-44" data-rot="0" data-delay=".26">' +
    '<circle class="glow-ring" cx="255" cy="255" r="66" fill="none" style="stroke:var(--glow)" stroke-width="4" filter="url(#'+p+'-blur)"/>' +
    '<circle cx="255" cy="255" r="66" fill="none" style="stroke:var(--glow2)" stroke-width="2.4"/>' +
    '<circle class="glow-ring" cx="545" cy="372" r="66" fill="none" style="stroke:var(--glow)" stroke-width="4" filter="url(#'+p+'-blur)"/>' +
    '<circle cx="545" cy="372" r="66" fill="none" style="stroke:var(--glow2)" stroke-width="2.4"/>' +
    '<circle cx="450" cy="282" r="42" fill="url(#'+p+'-core)" opacity=".8"/>' +
    '<path d="M450 258 L472 282 L450 306 L428 282Z" fill="#0a0a14" style="stroke:var(--glow2)" stroke-width="2.4"/>' +
    '<circle cx="450" cy="282" r="6" style="fill:var(--glow2)"/>' +
  '</g>' +

  /* sticks */
  '<g class="part" data-dx="-168" data-dy="-174" data-rot="-15" data-delay=".34">' + stickCapSVG(255,255,p) + '</g>' +
  '<g class="part" data-dx="168" data-dy="-174" data-rot="15" data-delay=".34">' + stickCapSVG(545,372,p) + '</g>' +

  /* d-pad */
  '<g class="part" data-dx="-260" data-dy="-40" data-rot="-22" data-delay=".4">' +
    '<path d="M340 318 h44 v32 h32 v44 h-32 v32 h-44 v-32 h-32 v-44 h32Z" fill="url(#'+p+'-btn)" ' +
      'style="stroke:var(--glow2)" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<circle cx="362" cy="372" r="11" fill="rgba(0,0,0,.5)"/>' +
    '<path d="M362 330 l7 10 h-14Z M362 414 l7 -10 h-14Z M320 372 l10 -7 v14Z M404 372 l-10 -7 v14Z" style="fill:var(--glow2)"/>' +
  '</g>' +

  /* face buttons */
  faceBtn(660,193,"Y",p,128,-158,.44) +
  faceBtn(598,255,"X",p,44,-124,.48) +
  faceBtn(722,255,"B",p,178,-108,.48) +
  faceBtn(660,317,"A",p,122,-44,.52) +

  '<circle class="burst" cx="450" cy="348" r="120" fill="none" style="stroke:var(--glow2)" stroke-width="3" opacity="0"/>' +
  labels +
  '</svg>';
}


document.querySelectorAll("[data-controller]").forEach(function(el){
  el.innerHTML = controllerSVG(el.getAttribute("data-controller"), el.getAttribute("data-controller")==="film");
});


/* ================= HELPERS ================= */
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
function money(n){return "$"+n.toLocaleString("en-US")}

/* header + reveal + counters */
addEventListener("scroll",function(){$("#hdr").classList.toggle("scrolled",scrollY>40)},{passive:true});
var io=new IntersectionObserver(function(es){es.forEach(function(e){
  if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}
})},{threshold:.14});
$$(".rv").forEach(function(el){io.observe(el)});
setTimeout(function(){$$(".rv").forEach(function(el){el.classList.add("in")})},3500);

var cio=new IntersectionObserver(function(es){es.forEach(function(e){
  if(!e.isIntersecting)return; cio.unobserve(e.target);
  var el=e.target,end=parseFloat(el.dataset.count),dec=parseInt(el.dataset.dec||"0"),t0=performance.now();
  (function tick(t){var k=clamp((t-t0)/1400,0,1),v=end*(1-Math.pow(1-k,3));
    el.textContent=dec?v.toFixed(dec):Math.round(v).toLocaleString("en-US");
    if(k<1)requestAnimationFrame(tick)})(t0);
})},{threshold:.5});
$$("[data-count]").forEach(function(el){cio.observe(el)});

/* marquee */
(function(){
  var items=["0.8 MS INPUT","ZERO DRIFT","HALL-EFFECT STICKS","OPTICAL BUTTONS","4,000 HZ","40-HOUR BATTERY","LIGHT CORE RGB","217 GRAMS"];
  var half=items.map(function(t){return "<span>"+t+" <i>◆</i></span>"}).join("");
  $("#mq").innerHTML=half+half;
})();

/* hero particles + tilt */
(function(){
  var cv=$("#stars"),ctx=cv.getContext("2d"),W,H,dots=[];
  function size(){W=cv.width=cv.offsetWidth;H=cv.height=cv.offsetHeight}
  size();addEventListener("resize",size);
  for(var i=0;i<90;i++)dots.push({x:Math.random(),y:Math.random(),r:Math.random()*1.8+.4,
    s:Math.random()*.00045+.00012,ph:Math.random()*6.28,acid:Math.random()<.22});
  (function draw(t){
    ctx.clearRect(0,0,W,H);
    dots.forEach(function(d){
      d.y-=d.s; if(d.y<0)d.y=1;
      var a=.35+.65*Math.abs(Math.sin(t/900+d.ph));
      ctx.beginPath();ctx.arc(d.x*W,d.y*H,d.r,0,6.28);
      ctx.fillStyle=d.acid?"rgba(182,255,46,"+(a*.85)+")":"rgba(192,132,255,"+(a*.8)+")";ctx.fill();
    });
    requestAnimationFrame(draw);
  })(0);
  var img=$("#heroImg"),hero=$(".hero");
  hero.addEventListener("mousemove",function(e){
    var r=hero.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    img.style.transform="scale(1.06) translate("+(-x*22)+"px,"+(-y*16)+"px)";
  });
})();

/* ================= FILM : explode -> float -> reassemble ================= */
(function(){
  var film=$("#film"),stage=$("#filmCtrl"),parts=$$(".part",stage),
      labels=$(".labels",stage),guides=$(".guides",stage),
      shadow=$(".ctrl-shadow",stage),floor=$(".ctrl-glowfloor",stage),
      burst=$(".burst",stage),title=$("#filmTitle"),sub=$("#filmSub"),
      bar=$("#progBar"),steps=$$(".film-steps b");
  var PHASES=[
    {t:'One <span class="hl">machine.</span>',s:"This is the Phantom X1, sealed. Keep scrolling — it opens itself up for you."},
    {t:'It <span class="hl">opens.</span>',s:"The shell lifts. Buttons and sticks float free. Nothing here is glued — every part is placed, balanced, deliberate."},
    {t:'Magnets. Light.<br><span class="hl">No wear.</span>',s:"Hall sensors read the sticks without touching them. Optical switches read the buttons with a beam of light. The VOID-1 core ties it together at 4,000 Hz."},
    {t:'And it comes<br><span class="hl">back together.</span>',s:"Every part returns to the exact micron it left. That is why it disappears in your hands — and why it never drifts."},
    {t:'Power <span style="color:var(--acid)">on.</span>',s:"0.8 milliseconds from thumb to screen. This is the Phantom X1. Now build yours."}
  ];
  var curPhase=-1,curE=0;
  function setPhase(i){
    if(i===curPhase)return;curPhase=i;
    title.innerHTML=PHASES[i].t;sub.textContent=PHASES[i].s;
    steps.forEach(function(b,j){b.classList.toggle("on",j===i)});
    [title,sub].forEach(function(el){el.animate(
      [{opacity:0,transform:"translateY(16px)"},{opacity:1,transform:"none"}],
      {duration:520,easing:"cubic-bezier(.2,.7,.2,1)"})});
  }
  function render(){
    var r=film.getBoundingClientRect(),total=film.offsetHeight-innerHeight;
    var p=clamp(-r.top/total,0,1);
    /* explode amount: up 0.10-0.40, hold, down 0.60-0.90 */
    var e;
    if(p<.10)e=0; else if(p<.40)e=ease((p-.10)/.30);
    else if(p<.60)e=1; else if(p<.90)e=1-ease((p-.60)/.30); else e=0;
    curE=e;
    parts.forEach(function(g){
      var d=parseFloat(g.dataset.delay||"0");
      var t=ease(clamp((e-d*.55)/(1-d*.55),0,1));
      g.style.transform="translate("+(g.dataset.dx*t)+"px,"+(g.dataset.dy*t)+"px) rotate("+(g.dataset.rot*t)+"deg)";
    });
    var lo=clamp((e-.5)/.5,0,1);
    if(labels)labels.setAttribute("opacity",lo.toFixed(2));
    if(guides)guides.setAttribute("opacity",(lo*.85).toFixed(2));
    shadow.setAttribute("opacity",(.6-.3*e).toFixed(2));
    floor.setAttribute("opacity",(.34+.3*e).toFixed(2));
    /* whole controller gentle float + slight turn while exploded */
    stage.style.transform="translateY("+(Math.sin(performance.now()/900)*7*(0.4+e))+"px) rotate("+(-1.6*e)+"deg)";
    /* power burst at the end */
    if(p>.90){var k=(p-.90)/.10;
      burst.setAttribute("opacity",(Math.sin(k*Math.PI)*.9).toFixed(2));
      burst.style.transform="scale("+(1+k*1.9)+")";burst.style.transformOrigin="450px 348px";
    }else burst.setAttribute("opacity","0");
    bar.style.width=(p*100)+"%";
    setPhase(p<.12?0:p<.40?1:p<.62?2:p<.90?3:4);
  }
  var ticking=false;
  function onScroll(){if(!ticking){ticking=true;requestAnimationFrame(function(){render();ticking=false})}}
  addEventListener("scroll",onScroll,{passive:true});
  addEventListener("resize",onScroll);
  /* idle float loop only while film on screen */
  (function loop(){
    var r=film.getBoundingClientRect();
    if(r.bottom>0&&r.top<innerHeight)render();
    requestAnimationFrame(loop);
  })();
  render();
})();

/* ================= CONFIGURATOR ================= */
var EDITIONS={
  core:{name:"Core",price:149,desc:"Essentials, perfected"},
  pro:{name:"Pro",price:189,desc:"The full Phantom"},
  elite:{name:"Elite",price:249,desc:"Tournament kit, dock + case included"}
};
var SHELLS=[
  {name:"Void Black",price:0,a:"#3a3f4d",b:"#14161f",c:"#05060a",sw:"linear-gradient(145deg,#454b5e,#0a0b12)"},
  {name:"Arctic White",price:10,a:"#ffffff",b:"#cfd4e2",c:"#878fa5",sw:"linear-gradient(145deg,#ffffff,#aab2c6)"},
  {name:"Crimson Reactor",price:10,a:"#ff5a6e",b:"#8f1024",c:"#2a020a",sw:"linear-gradient(145deg,#ff5a6e,#5c0a18)"},
  {name:"Ultraviolet",price:10,a:"#b07bff",b:"#5b21b6",c:"#1c0538",sw:"linear-gradient(145deg,#b07bff,#3b0f7a)"},
  {name:"Acid Venom",price:10,a:"#d8ff6a",b:"#65a30d",c:"#16240a",sw:"linear-gradient(145deg,#d8ff6a,#3f6212)"}
];
var GLOWS=[
  {name:"Ultraviolet",c:"#8b3dff"},{name:"Acid",c:"#b6ff2e"},{name:"Cyan Pulse",c:"#22d3ee"},
  {name:"Magenta Heat",c:"#ff2d78"},{name:"Amber Core",c:"#ffb02e"}
];
var STICKS=[
  {name:"Standard concave",price:0,scale:1,note:"All-round control"},
  {name:"Tall aim sticks",price:19,scale:1.24,note:"Finer aim, FPS favorite"},
  {name:"Domed FPS caps",price:19,scale:1.12,note:"Roll your thumb, flick faster"}
];
var EXTRAS=[
  {id:"paddles",name:"Back paddles ×2",price:29,note:"Remappable, no thumb lift"},
  {id:"dock",name:"Charging dock",price:39,note:"Drop it, it glows, it charges"},
  {id:"case",name:"Travel case",price:24,note:"Hard shell, cable pocket"},
  {id:"caps",name:"Extra caps kit",price:14,note:"6 caps, every height"}
];
var cfg={edition:"pro",shell:0,glow:0,sticks:0,extras:{},engrave:"",qty:1};

function pillHTML(label,note,price,on,attrs){
  return '<button class="pill'+(on?" on":"")+'" '+attrs+'>'+label+
    (price!=null?' <span class="pr">'+(price===0?"INCLUDED":"+$"+price)+'</span>':"")+
    (note?"<small>"+note+"</small>":"")+"</button>";
}
function renderOptions(){
  $("#optEdition").innerHTML=Object.keys(EDITIONS).map(function(k){
    var e=EDITIONS[k];
    return pillHTML(e.name+" — $"+e.price,e.desc,null,cfg.edition===k,'data-ed="'+k+'"');
  }).join("");
  $("#optShell").innerHTML=SHELLS.map(function(s,i){
    return '<button class="sw'+(cfg.shell===i?" on":"")+'" data-shell="'+i+'" title="'+s.name+
      (s.price?" +$"+s.price:"")+'" aria-label="'+s.name+'" style="background:'+s.sw+'"></button>';
  }).join("");
  $("#optGlow").innerHTML=GLOWS.map(function(g,i){
    return '<button class="sw'+(cfg.glow===i?" on":"")+'" data-glow="'+i+'" title="'+g.name+
      '" aria-label="'+g.name+' glow" style="background:radial-gradient(circle at 38% 34%,#fff,'+g.c+' 55%,#0a0616);box-shadow:0 0 18px '+g.c+'66"></button>';
  }).join("");
  $("#optSticks").innerHTML=STICKS.map(function(s,i){
    return pillHTML(s.name,s.note,s.price,cfg.sticks===i,'data-stick="'+i+'"');
  }).join("");
  $("#optExtras").innerHTML=EXTRAS.map(function(x){
    var included=cfg.edition==="elite"&&(x.id==="dock"||x.id==="case"||x.id==="paddles");
    var on=included||!!cfg.extras[x.id];
    return pillHTML(x.name,x.note,included?0:x.price,on,'data-extra="'+x.id+'"'+(included?" disabled style='opacity:.75'":""));
  }).join("");
}
function cfgTotals(){
  var base=EDITIONS[cfg.edition].price;
  var opts=SHELLS[cfg.shell].price+STICKS[cfg.sticks].price+(cfg.engrave?15:0);
  EXTRAS.forEach(function(x){
    var included=cfg.edition==="elite"&&(x.id==="dock"||x.id==="case"||x.id==="paddles");
    if(!included&&cfg.extras[x.id])opts+=x.price;
  });
  return{base:base,opts:opts,total:(base+opts)*cfg.qty};
}
function updateCfg(){
  renderOptions();
  var sh=SHELLS[cfg.shell],gl=GLOWS[cfg.glow],ed=EDITIONS[cfg.edition],t=cfgTotals();
  var stage=$("#stage");
  stage.style.setProperty("--shellA",sh.a);
  stage.style.setProperty("--shellB",sh.b);
  stage.style.setProperty("--shellC",sh.c);
  stage.style.setProperty("--glow",gl.c);
  $$("#cfgCtrl .stick-cap").forEach(function(c){
    c.style.transformBox="fill-box";c.style.transformOrigin="center";
    c.style.transform="scale("+STICKS[cfg.sticks].scale+")";
    c.style.transition="transform .45s cubic-bezier(.2,1.4,.4,1)";
  });
  var paddlesOn=cfg.edition==="elite"||!!cfg.extras.paddles;
  $$("#cfgCtrl .paddles").forEach(function(g){g.style.display=paddlesOn?"":"none"});
  $$("#cfgCtrl .engrave-txt").forEach(function(g){g.textContent=cfg.engrave});
  $("#cfgName").textContent="Phantom X1 "+ed.name;
  $("#cfgDesc").textContent=sh.name+" shell · "+gl.name+" glow · "+STICKS[cfg.sticks].name.toLowerCase();
  $("#vEdition").textContent=ed.name+" · "+money(ed.price);
  $("#vShell").textContent=sh.name+(sh.price?" · +$"+sh.price:" · included");
  $("#vGlow").textContent=gl.name;
  $("#vSticks").textContent=STICKS[cfg.sticks].name;
  var chosen=EXTRAS.filter(function(x){return cfg.extras[x.id]}).map(function(x){return x.name});
  $("#vExtras").textContent=cfg.edition==="elite"?"Elite kit included":(chosen.length?chosen.join(", "):"None yet");
  $("#vEngrave").textContent=cfg.engrave?'"'+cfg.engrave+'" · +$15':"Optional";
  $("#vQty").textContent=cfg.qty+(cfg.qty>1?" controllers":" controller");
  $("#qVal").textContent=cfg.qty;
  $("#rowBaseL").textContent="Phantom X1 "+ed.name+(cfg.qty>1?" × "+cfg.qty:"");
  $("#rowBase").textContent=money(t.base*cfg.qty);
  $("#rowOpts").textContent=money(t.opts*cfg.qty);
  $("#grandTotal").textContent=t.total.toLocaleString("en-US");
  $("#orderCapT").textContent="Phantom X1 "+ed.name;
  $("#orderCapS").textContent=sh.name+" · "+gl.name+" glow · ships in 48 hours";
  $("#orderSummary").innerHTML=
    "Your build: <b>Phantom X1 "+ed.name+"</b> — "+sh.name+" shell, "+gl.name+" glow, "+
    STICKS[cfg.sticks].name.toLowerCase()+
    (chosen.length?", "+chosen.join(", ").toLowerCase():"")+
    (cfg.engrave?', engraved "<b>'+cfg.engrave+'</b>"':"")+
    (cfg.qty>1?" · <b>× "+cfg.qty+"</b>":"")+
    "<br>Total due: <span class='amt'>"+money(t.total)+"</span> · free shipping · 2-year warranty";
}
document.addEventListener("click",function(e){
  var b=e.target.closest("button");if(!b)return;
  if(b.dataset.ed){cfg.edition=b.dataset.ed;updateCfg()}
  else if(b.dataset.shell!=null){cfg.shell=+b.dataset.shell;updateCfg();
    $("#cfgCtrl").animate([{transform:"rotate(-2deg) scale(.985)"},{transform:"none"}],{duration:450,easing:"ease-out"})}
  else if(b.dataset.glow!=null){cfg.glow=+b.dataset.glow;updateCfg()}
  else if(b.dataset.stick!=null){cfg.sticks=+b.dataset.stick;updateCfg()}
  else if(b.dataset.extra){var id=b.dataset.extra;cfg.extras[id]=!cfg.extras[id];updateCfg()}
  else if(b.dataset.edition){cfg.edition=b.dataset.edition;updateCfg();
    $("#build").scrollIntoView({behavior:"smooth"})}
});
$("#engrave").addEventListener("input",function(e){
  cfg.engrave=e.target.value.toUpperCase().replace(/[^A-Z0-9 _\-]/g,"").slice(0,14);
  e.target.value=cfg.engrave;updateCfg();
});
$("#qMinus").addEventListener("click",function(){cfg.qty=clamp(cfg.qty-1,1,4);updateCfg()});
$("#qPlus").addEventListener("click",function(){cfg.qty=clamp(cfg.qty+1,1,4);updateCfg()});
$("#toOrder").addEventListener("click",function(){$("#order").scrollIntoView({behavior:"smooth"})});
updateCfg();


/* ================= REFLEX LAB ================= */
(function(){
  var pad=$("#pad"),big=$("#padBig"),sub=$("#padSub"),bestEl=$("#padBest");
  var state="idle",timer=null,goAt=0,best=null,attempts=0;
  function rank(ms){
    if(ms<170)return "GODLIKE. Tournament scouts are watching.";
    if(ms<200)return "PRO TERRITORY. That wins gunfights.";
    if(ms<250)return "SHARP. Faster than most ranked lobbies.";
    if(ms<320)return "SOLID. The Phantom helps — practice helps more.";
    return "WARMING UP. Run it again, eyes on the pad.";
  }
  function press(){
    if(state==="idle"||state==="done"){
      state="wait";pad.className="pad wait";
      big.textContent="Wait for green…";
      sub.innerHTML="Don't jump the gun. The pad turns <b style='color:var(--acid)'>acid green</b> — then strike.";
      timer=setTimeout(function(){
        state="go";pad.className="pad go";goAt=performance.now();
        big.textContent="TAP!";sub.textContent="NOW NOW NOW";
      },1200+Math.random()*2200);
    }else if(state==="wait"){
      clearTimeout(timer);state="done";pad.className="pad";
      big.innerHTML="Too soon!";
      sub.textContent="You fired before the light. In a match, that's a wasted ult. Tap to run it back.";
    }else if(state==="go"){
      var ms=Math.round(performance.now()-goAt);
      attempts++;if(best===null||ms<best)best=ms;
      state="done";pad.className="pad";
      big.innerHTML=ms+"<em> ms</em>";
      sub.innerHTML="<b style='color:#fff'>"+rank(ms)+"</b><br>Tap to go again.";
      bestEl.textContent="BEST "+best+" MS · ATTEMPTS "+attempts;
    }
  }
  pad.addEventListener("pointerdown",press);
  pad.addEventListener("keydown",function(e){if(e.key===" "||e.key==="Enter"){e.preventDefault();press()}});
})();

/* button lab */
(function(){
  var count=0,times=[],actx=null;
  var freq={Y:660,X:520,B:780,A:440};
  function blip(k){
    try{
      actx=actx||new (window.AudioContext||window.webkitAudioContext)();
      if(actx.state==="suspended")actx.resume();
      var o=actx.createOscillator(),g=actx.createGain();
      o.type="triangle";o.frequency.value=freq[k];
      g.gain.setValueAtTime(.12,actx.currentTime);
      g.gain.exponentialRampToValueAtTime(.001,actx.currentTime+.14);
      o.connect(g).connect(actx.destination);o.start();o.stop(actx.currentTime+.15);
    }catch(e){}
  }
  function hit(k){
    var btn=document.querySelector('.fbtn[data-k="'+k+'"]');if(!btn)return;
    btn.classList.add("hit");setTimeout(function(){btn.classList.remove("hit")},140);
    count++;var now=performance.now();times.push(now);
    times=times.filter(function(t){return now-t<1000});
    $("#labCount").textContent=count;
    $("#labRate").textContent=times.length;
    $("#labLast").textContent=k;
    blip(k);
    if(count===25)$("#labLast").textContent=k+" 🔥";
  }
  $$(".fbtn").forEach(function(b){
    b.addEventListener("pointerdown",function(e){e.preventDefault();hit(b.dataset.k)});
  });
  var keymap={w:"Y",a:"X",s:"A",d:"B"};
  addEventListener("keydown",function(e){
    if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;
    var k=keymap[e.key.toLowerCase()];if(k&&!e.repeat)hit(k);
  });
  setInterval(function(){
    var now=performance.now();
    times=times.filter(function(t){return now-t<1000});
    $("#labRate").textContent=times.length;
  },300);
})();

/* ================= ORDER ================= */
$("#orderForm").addEventListener("submit",function(e){
  e.preventDefault();
  var name=$("#fName").value.trim(),email=$("#fEmail").value.trim(),err=$("#formErr");
  if(name.length<2){err.textContent="Add your name so we know whose build this is.";$("#fName").focus();return}
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){err.textContent="That email doesn't look right — check it and try again.";$("#fEmail").focus();return}
  err.textContent="";
  var t=cfgTotals(),ed=EDITIONS[cfg.edition];
  var ref="VF-X1-"+Math.random().toString(36).slice(2,6).toUpperCase();
  $("#confirmTx").innerHTML="<b style='color:#fff'>"+name.split(" ")[0]+"</b>, your Phantom X1 "+ed.name+
    " ("+SHELLS[cfg.shell].name+", "+GLOWS[cfg.glow].name+" glow"+(cfg.qty>1?", × "+cfg.qty:"")+
    ") is reserved for <b style='color:var(--acid)'>"+money(t.total)+"</b>. "+
    "Confirmation would land at <b style='color:#fff'>"+email+"</b> — build ships in 48 hours.";
  $("#confirmRef").textContent="RESERVATION · "+ref;
  $("#orderForm").style.display="none";
  $("#confirmBox").classList.add("show");
  $("#confirmBox").scrollIntoView({behavior:"smooth",block:"center"});
});
$("#againBtn").addEventListener("click",function(){
  $("#confirmBox").classList.remove("show");
  $("#orderForm").style.display="";
  $("#build").scrollIntoView({behavior:"smooth"});
});

  }, []);

  return h(React.Fragment, null,
      h("header", { id: "hdr" },
        h("div", { className: "wrap hbar" },
          h("a", { className: "logo", href: "#top" },
            h("i", null),
            "VOID",
            h("b", null,
              "FORM"
            )
          ),
          h("nav", null,
            h("a", { href: "#film" },
              "THE TEARDOWN"
            ),
            h("a", { href: "#tech" },
              "TECH"
            ),
            h("a", { href: "#build" },
              "BUILD YOURS"
            ),
            h("a", { href: "#reflex" },
              "REFLEX LAB"
            ),
            h("a", { href: "#editions" },
              "EDITIONS"
            )
          ),
          h("button", { className: "hcta", onClick: function () { document.getElementById('build').scrollIntoView({ behavior: 'smooth' }); } },
            "FROM $149"
          )
        )
      ),
      h("section", { className: "hero", id: "top" },
        h("canvas", { id: "stars" }),
        h(SeqImg, { className: "hero-img", id: "heroImg", src: "/assets/img-02.webp", alt: "Phantom X1 controller floating in a dark studio, purple neon orbit ring around it, acid-green buttons glowing", eager: true }),
        h("div", { className: "hero-shade" }),
        h("div", { className: "wrap hero-in" },
          h("div", { className: "eyebrow" },
            "VOIDFORM PHANTOM X1 · PRO SERIES"
          ),
          h("h1", null,
            "Built",
            h("br", null),
            "to ",
            h("span", { className: "x" },
              "vanish."
            ),
            h("br", null),
            h("span", { className: "acid" },
              "Felt"
            ),
            " in",
            h("br", null),
            "every win."
          ),
          h("p", { className: "hero-sub" },
            "Hall-effect sticks that ",
            h("b", null,
              "never drift"
            ),
            ". Optical buttons that fire before your thumb lands.\n      A light core that breathes with the game. Scroll — and watch it come apart, then become one machine."
          ),
          h("div", { className: "hero-cta" },
            h("a", { className: "btn btn-acid", href: "#build" },
              "BUILD YOURS — $149"
            ),
            h("a", { className: "btn btn-ghost", href: "#film" },
              "WATCH IT OPEN ↓"
            )
          ),
          h("div", { className: "hero-stats" },
            h("div", { className: "hstat" },
              h("div", { className: "n" },
                h("span", { "data-count": "0.8", "data-dec": "1" },
                  "0"
                ),
                h("em", null,
                  "ms"
                )
              ),
              h("div", { className: "l" },
                "Input latency"
              )
            ),
            h("div", { className: "hstat" },
              h("div", { className: "n" },
                h("span", { "data-count": "4000" },
                  "0"
                ),
                h("em", null,
                  "Hz"
                )
              ),
              h("div", { className: "l" },
                "Polling rate"
              )
            ),
            h("div", { className: "hstat" },
              h("div", { className: "n" },
                h("span", { "data-count": "40" },
                  "0"
                ),
                h("em", null,
                  "hrs"
                )
              ),
              h("div", { className: "l" },
                "Battery, lights on"
              )
            ),
            h("div", { className: "hstat" },
              h("div", { className: "n" },
                h("span", { "data-count": "0" },
                  "0"
                ),
                h("em", null,
                  "drift"
                )
              ),
              h("div", { className: "l" },
                "Ever. Hall-effect"
              )
            )
          )
        ),
        h("div", { className: "scroll-hint" },
          "SCROLL"
        )
      ),
      h("div", { className: "marquee", "aria-hidden": "true" },
        h("div", { className: "mq-track", id: "mq" })
      ),
      h("section", { className: "film", id: "film" },
        h("div", { className: "film-sticky" },
          h("div", { className: "film-grid" }),
          h("div", { className: "film-head" },
            h("div", { className: "k" },
              "THE TEARDOWN · KEEP SCROLLING"
            ),
            h("div", { id: "filmTitle" },
              "One machine."
            ),
            h("p", { id: "filmSub" },
              "This is the Phantom X1, sealed. Keep scrolling and it opens itself up for you."
            )
          ),
          h("div", { className: "film-stage" },
            h("div", { className: "film-ring" }),
            h("div", { id: "filmCtrl", "data-controller": "film" })
          ),
          h("div", { className: "film-prog" },
            h("div", { className: "film-steps" },
              h("b", { "data-step": "0" },
                "01 · Sealed"
              ),
              h("b", { "data-step": "1" },
                "02 · It opens"
              ),
              h("b", { "data-step": "2" },
                "03 · Inside"
              ),
              h("b", { "data-step": "3" },
                "04 · It returns"
              ),
              h("b", { "data-step": "4" },
                "05 · Power on"
              )
            ),
            h("div", { className: "prog" },
              h("i", { id: "progBar" })
            )
          )
        )
      ),
      h("section", { className: "sec", id: "tech" },
        h("div", { className: "wrap" },
          h("div", { className: "rv" },
            h("div", { className: "sec-k" },
              "Inside the Phantom"
            ),
            h("h2", null,
              "Every part earns",
              h("br", null),
              "its ",
              h("span", { className: "hl" },
                "place."
              )
            ),
            h("p", { className: "lead" },
              "No filler, no gimmicks. Magnets instead of potentiometers, light instead of contacts,\n      and a frame machined to disappear in your hands at hour six of a ranked grind."
            )
          ),
          h("div", { className: "tech-grid" },
            h("article", { className: "tcard wide rv" },
              h(SeqImg, { src: "/assets/img-03.jpg", alt: "Close-up of textured analog sticks lit red and blue in the dark" }),
              h("div", { className: "shade" }),
              h("div", { className: "tx" },
                h("div", { className: "tag" },
                  "HALL-EFFECT STICKS"
                ),
                h("div", { className: "big" },
                  "0",
                  h("em", null,
                    " drift"
                  )
                ),
                h("h3", null,
                  "Magnets read your aim. Nothing rubs, nothing wears."
                ),
                h("p", null,
                  "Contactless Hall sensors measure stick position with a magnetic field — so the deadzone\n             stays at zero and drift stays impossible, year after year. Swappable caps: concave, domed, tall."
                )
              )
            ),
            h("article", { className: "tcard rv" },
              h(SeqImg, { src: "/assets/img-04.jpg", alt: "Glossy face buttons glowing under magenta and blue neon light" }),
              h("div", { className: "shade" }),
              h("div", { className: "tx" },
                h("div", { className: "tag" },
                  "OPTICAL BUTTONS"
                ),
                h("h3", null,
                  "Fires at the speed of light. Literally."
                ),
                h("p", null,
                  "Each press breaks a beam of light — registered in 0.8 ms, rated for 100 million clicks."
                )
              )
            ),
            h("article", { className: "tcard rv" },
              h(SeqImg, { src: "/assets/img-05.jpg", alt: "Hands gripping a controller in a neon-lit gaming setup" }),
              h("div", { className: "shade" }),
              h("div", { className: "tx" },
                h("div", { className: "tag" },
                  "VOID GRIP SHELL"
                ),
                h("h3", null,
                  "217 grams. Zero hand fatigue."
                ),
                h("p", null,
                  "Micro-textured grips and a balanced core keep it planted through overtime, every time."
                )
              )
            ),
            h("article", { className: "tcard rv" },
              h(SeqImg, { src: "/assets/img-06.webp", alt: "Black Phantom controller front view on a reflective floor with purple and blue neon" }),
              h("div", { className: "shade" }),
              h("div", { className: "tx" },
                h("div", { className: "tag" },
                  "LIGHT CORE"
                ),
                h("h3", null,
                  "16.8M colors, synced to your game."
                ),
                h("p", null,
                  "Health low? It pulses red. Ult ready? It breathes acid. The ring around each stick is your HUD."
                )
              )
            ),
            h("article", { className: "tcard rv" },
              h("div", { className: "shade", style: {"background": "radial-gradient(420px 300px at 50% 30%,rgba(139,61,255,.4),transparent 70%)"} }),
              h("div", { className: "tx" },
                h("div", { className: "tag" },
                  "TRI-MODE LINK"
                ),
                h("div", { className: "big" },
                  "4,000",
                  h("em", null,
                    "Hz"
                  )
                ),
                h("h3", null,
                  "Wired, 2.4 GHz, Bluetooth — one switch."
                ),
                h("p", null,
                  "PC, console, phone, tablet. Four onboard profiles travel with the controller, not the app."
                )
              )
            )
          ),
          h("div", { className: "specs rv" },
            h("div", { className: "spec" },
              h("div", { className: "n" },
                h("span", { "data-count": "0.8", "data-dec": "1" },
                  "0"
                ),
                h("em", null,
                  "ms"
                )
              ),
              h("div", { className: "l" },
                "Button-to-screen latency"
              )
            ),
            h("div", { className: "spec" },
              h("div", { className: "n" },
                h("span", { "data-count": "100" },
                  "0"
                ),
                h("em", null,
                  "M"
                )
              ),
              h("div", { className: "l" },
                "Clicks rated, per button"
              )
            ),
            h("div", { className: "spec" },
              h("div", { className: "n" },
                h("span", { "data-count": "217" },
                  "0"
                ),
                h("em", null,
                  "g"
                )
              ),
              h("div", { className: "l" },
                "Total weight, balanced core"
              )
            ),
            h("div", { className: "spec" },
              h("div", { className: "n" },
                h("span", { "data-count": "40" },
                  "0"
                ),
                h("em", null,
                  "hrs"
                )
              ),
              h("div", { className: "l" },
                "Battery with light core on"
              )
            )
          )
        )
      ),
      h("section", { className: "sec build-sec", id: "build" },
        h("div", { className: "wrap" },
          h("div", { className: "rv" },
            h("div", { className: "sec-k" },
              "The configurator"
            ),
            h("h2", null,
              "Build yours.",
              h("br", null),
              h("span", { className: "acid" },
                "Watch it change."
              )
            ),
            h("p", { className: "lead" },
              "Shell, glow, sticks, paddles, your name laser-etched into the frame.\n      Every choice lands on the controller in front of you — and in the price."
            )
          ),
          h("div", { className: "build-grid" },
            h("div", { className: "stage rv", id: "stage" },
              h("div", { className: "now" },
                "NOW VIEWING · LIVE RENDER"
              ),
              h("div", { id: "cfgCtrl", className: "floaty", "data-controller": "cfg" }),
              h("div", { className: "cfg-name" },
                h("div", { className: "nm", id: "cfgName" },
                  "Phantom X1 Pro"
                ),
                h("div", { className: "ds", id: "cfgDesc" },
                  "Void Black shell · Ultraviolet glow"
                )
              )
            ),
            h("div", { className: "rv" },
              h("div", { className: "opt" },
                h("div", { className: "opt-h" },
                  h("span", { className: "t" },
                    "01 — Edition"
                  ),
                  h("span", { className: "v", id: "vEdition" },
                    "Pro"
                  )
                ),
                h("div", { className: "pills", id: "optEdition" })
              ),
              h("div", { className: "opt" },
                h("div", { className: "opt-h" },
                  h("span", { className: "t" },
                    "02 — Shell finish"
                  ),
                  h("span", { className: "v", id: "vShell" },
                    "Void Black"
                  )
                ),
                h("div", { className: "swatches", id: "optShell" })
              ),
              h("div", { className: "opt" },
                h("div", { className: "opt-h" },
                  h("span", { className: "t" },
                    "03 — Light core glow"
                  ),
                  h("span", { className: "v", id: "vGlow" },
                    "Ultraviolet"
                  )
                ),
                h("div", { className: "swatches", id: "optGlow" })
              ),
              h("div", { className: "opt" },
                h("div", { className: "opt-h" },
                  h("span", { className: "t" },
                    "04 — Stick caps"
                  ),
                  h("span", { className: "v", id: "vSticks" },
                    "Standard concave"
                  )
                ),
                h("div", { className: "pills", id: "optSticks" })
              ),
              h("div", { className: "opt" },
                h("div", { className: "opt-h" },
                  h("span", { className: "t" },
                    "05 — Extras"
                  ),
                  h("span", { className: "v", id: "vExtras" },
                    "None yet"
                  )
                ),
                h("div", { className: "pills", id: "optExtras" })
              ),
              h("div", { className: "opt" },
                h("div", { className: "opt-h" },
                  h("span", { className: "t" },
                    "06 — Laser engraving · +$15"
                  ),
                  h("span", { className: "v", id: "vEngrave" },
                    "Optional"
                  )
                ),
                h("input", { className: "engrave", id: "engrave", maxLength: 14, placeholder: "YOUR TAG — E.G. RAGHIB", autoComplete: "off" })
              ),
              h("div", { className: "opt" },
                h("div", { className: "opt-h" },
                  h("span", { className: "t" },
                    "07 — Quantity"
                  ),
                  h("span", { className: "v", id: "vQty" },
                    "1 controller"
                  )
                ),
                h("div", { className: "qtyrow" },
                  h("div", { className: "qty" },
                    h("button", { id: "qMinus", "aria-label": "Decrease quantity" },
                      "−"
                    ),
                    h("span", { className: "qv", id: "qVal" },
                      "1"
                    ),
                    h("button", { id: "qPlus", "aria-label": "Increase quantity" },
                      "+"
                    )
                  ),
                  h("span", { style: {"color": "var(--mut)", "fontSize": "13px"} },
                    "Ships in 48h · 2-year warranty · 30-day returns"
                  )
                )
              ),
              h("div", { className: "totalbar" },
                h("div", { className: "row" },
                  h("span", { id: "rowBaseL" },
                    "Phantom X1 Pro"
                  ),
                  h("b", { id: "rowBase" },
                    "$189"
                  )
                ),
                h("div", { className: "row" },
                  h("span", null,
                    "Options & extras"
                  ),
                  h("b", { id: "rowOpts" },
                    "$0"
                  )
                ),
                h("div", { className: "row" },
                  h("span", null,
                    "Shipping"
                  ),
                  h("b", { style: {"color": "var(--acid)"} },
                    "FREE"
                  )
                ),
                h("div", { className: "grand" },
                  h("span", { className: "l" },
                    "TOTAL"
                  ),
                  h("span", { className: "amt" },
                    h("em", null,
                      "$"
                    ),
                    h("span", { id: "grandTotal" },
                      "189"
                    )
                  )
                ),
                h("button", { className: "order-btn", id: "toOrder" },
                  "RESERVE THIS BUILD →"
                )
              )
            )
          )
        )
      ),
      h("section", { className: "sec", id: "reflex" },
        h("div", { className: "wrap" },
          h("div", { className: "rv" },
            h("div", { className: "sec-k" },
              "Reflex lab"
            ),
            h("h2", null,
              "Think you're fast?",
              h("br", null),
              h("span", { className: "hl" },
                "Prove it."
              )
            ),
            h("p", { className: "lead" },
              "The Phantom registers in 0.8 ms. The rest is on you. Two tests, right here —\n      the same ones our pro testers run before a tournament."
            )
          ),
          h("div", { className: "reflex-grid" },
            h("div", { className: "pad rv", id: "pad", role: "button", tabIndex: 0, "aria-label": "Reaction time test pad" },
              h("div", { className: "big", id: "padBig" },
                "Tap to start"
              ),
              h("p", { id: "padSub" },
                "Wait for the pad to turn ",
                h("b", { style: {"color": "var(--acid)"} },
                  "acid green"
                ),
                ", then tap as fast as humanly possible. Under 200 ms is pro territory."
              ),
              h("div", { className: "best", id: "padBest" },
                "BEST — · ATTEMPTS 0"
              )
            ),
            h("div", { className: "btnlab rv" },
              h("h3", null,
                "Button lab"
              ),
              h("p", null,
                "Smash the face buttons — or use your keyboard: ",
                h("b", { style: {"color": "#fff"} },
                  "W A S D"
                ),
                " map to Y X B A,\n           just like a thumb would. Feel that snap? That's the optical switch."
              ),
              h("div", { className: "facepad" },
                h("button", { className: "fbtn", "data-k": "Y" },
                  "Y",
                  h("small", null,
                    "W"
                  )
                ),
                h("button", { className: "fbtn", "data-k": "X" },
                  "X",
                  h("small", null,
                    "A"
                  )
                ),
                h("button", { className: "fbtn", "data-k": "B" },
                  "B",
                  h("small", null,
                    "D"
                  )
                ),
                h("button", { className: "fbtn", "data-k": "A" },
                  "A",
                  h("small", null,
                    "S"
                  )
                )
              ),
              h("div", { className: "lab-stats" },
                h("div", null,
                  h("div", { className: "n", id: "labCount" },
                    "0"
                  ),
                  h("div", { className: "l" },
                    "Presses"
                  )
                ),
                h("div", null,
                  h("div", { className: "n", id: "labRate" },
                    "0"
                  ),
                  h("div", { className: "l" },
                    "Presses / sec"
                  )
                ),
                h("div", null,
                  h("div", { className: "n", id: "labLast" },
                    "—"
                  ),
                  h("div", { className: "l" },
                    "Last input"
                  )
                )
              )
            )
          )
        )
      ),
      h("section", { className: "sec", id: "editions", style: {"paddingTop": "20px"} },
        h("div", { className: "wrap" },
          h("div", { className: "rv" },
            h("div", { className: "sec-k" },
              "Three ways in"
            ),
            h("h2", null,
              "Pick your ",
              h("span", { className: "acid" },
                "weapon."
              )
            )
          ),
          h("div", { className: "ed-grid" },
            h("article", { className: "ed rv" },
              h("div", { className: "nm" },
                "PHANTOM X1 · CORE"
              ),
              h("div", { className: "pr" },
                h("em", null,
                  "$"
                ),
                "149"
              ),
              h("p", { className: "ds" },
                "The essentials, done perfectly. For players who want drift gone and nothing else in the way."
              ),
              h("ul", null,
                h("li", null,
                  "Hall-effect sticks, zero drift"
                ),
                h("li", null,
                  "Optical buttons · 0.8 ms"
                ),
                h("li", null,
                  "Tri-mode: wired / 2.4 GHz / BT"
                ),
                h("li", null,
                  "40-hour battery"
                ),
                h("li", { className: "off" },
                  "Light core RGB rings"
                ),
                h("li", { className: "off" },
                  "Remappable back paddles"
                ),
                h("li", { className: "off" },
                  "Charging dock included"
                )
              ),
              h("button", { "data-edition": "core" },
                "BUILD THE CORE"
              )
            ),
            h("article", { className: "ed hot rv" },
              h("div", { className: "flag" },
                "MOST WANTED"
              ),
              h("div", { className: "nm" },
                "PHANTOM X1 · PRO"
              ),
              h("div", { className: "pr" },
                h("em", null,
                  "$"
                ),
                "189"
              ),
              h("p", { className: "ds" },
                "The full Phantom. Light core, paddles, profiles — the one in every photo on this page."
              ),
              h("ul", null,
                h("li", null,
                  "Hall-effect sticks, zero drift"
                ),
                h("li", null,
                  "Optical buttons · 0.8 ms"
                ),
                h("li", null,
                  "Tri-mode: wired / 2.4 GHz / BT"
                ),
                h("li", null,
                  "40-hour battery"
                ),
                h("li", null,
                  "Light core RGB rings, game-synced"
                ),
                h("li", null,
                  "2 remappable back paddles"
                ),
                h("li", { className: "off" },
                  "Charging dock included"
                )
              ),
              h("button", { "data-edition": "pro" },
                "BUILD THE PRO"
              )
            ),
            h("article", { className: "ed rv" },
              h("div", { className: "nm" },
                "PHANTOM X1 · ELITE"
              ),
              h("div", { className: "pr" },
                h("em", null,
                  "$"
                ),
                "249"
              ),
              h("p", { className: "ds" },
                "Tournament kit in one box. Every cap, every paddle, the dock, the case. Nothing left to buy."
              ),
              h("ul", null,
                h("li", null,
                  "Hall-effect sticks, zero drift"
                ),
                h("li", null,
                  "Optical buttons · 0.8 ms"
                ),
                h("li", null,
                  "Tri-mode: wired / 2.4 GHz / BT"
                ),
                h("li", null,
                  "40-hour battery"
                ),
                h("li", null,
                  "Light core RGB rings, game-synced"
                ),
                h("li", null,
                  "4 remappable back paddles"
                ),
                h("li", null,
                  "Charging dock + travel case"
                )
              ),
              h("button", { "data-edition": "elite" },
                "BUILD THE ELITE"
              )
            )
          )
        )
      ),
      h("section", { className: "sec order-sec", id: "order" },
        h("div", { className: "wrap" },
          h("div", { className: "rv" },
            h("div", { className: "sec-k" },
              "Reserve yours"
            ),
            h("h2", null,
              "Your build is",
              h("br", null),
              h("span", { className: "hl" },
                "waiting."
              )
            )
          ),
          h("div", { className: "order-grid" },
            h("div", { className: "order-img rv" },
              h(SeqImg, { src: "/assets/img-06.webp", alt: "Phantom X1 controller standing on a reflective studio floor under purple neon" }),
              h("div", { className: "cap" },
                h("div", { className: "t", id: "orderCapT" },
                  "Phantom X1 Pro"
                ),
                h("div", { className: "s", id: "orderCapS" },
                  "Void Black · Ultraviolet glow · ships in 48 hours"
                )
              )
            ),
            h("div", { className: "rv" },
              h("form", { id: "orderForm", noValidate: true },
                h("div", { className: "frow" },
                  h("div", { className: "field" },
                    h("label", { htmlFor: "fName" },
                      "Your name"
                    ),
                    h("input", { id: "fName", placeholder: "e.g. Alex Carter", autoComplete: "name" })
                  ),
                  h("div", { className: "field" },
                    h("label", { htmlFor: "fEmail" },
                      "Email"
                    ),
                    h("input", { id: "fEmail", type: "email", placeholder: "you@gg.gg", autoComplete: "email" })
                  )
                ),
                h("div", { className: "frow" },
                  h("div", { className: "field" },
                    h("label", { htmlFor: "fCity" },
                      "City"
                    ),
                    h("input", { id: "fCity", placeholder: "e.g. Austin, TX", autoComplete: "address-level2" })
                  ),
                  h("div", { className: "field" },
                    h("label", { htmlFor: "fPay" },
                      "Payment"
                    ),
                    h("select", { id: "fPay" },
                      h("option", null,
                        "Card — pay now"
                      ),
                      h("option", null,
                        "Pay in 4, interest-free"
                      ),
                      h("option", null,
                        "Cash on delivery"
                      )
                    )
                  )
                ),
                h("div", { className: "summary", id: "orderSummary" }),
                h("p", { id: "formErr", style: {"color": "#ff5d8f", "fontSize": "13px", "minHeight": "1.4em", "marginBottom": "8px"} }),
                h("button", { className: "order-btn", type: "submit", style: {"marginTop": "0"} },
                  "CONFIRM RESERVATION"
                ),
                h("p", { style: {"color": "#6f6196", "fontSize": "12px", "marginTop": "14px", "lineHeight": "1.7"} },
                  "\n            Demo storefront — confirming shows your reservation reference on this page. No card is charged here."
                )
              ),
              h("div", { className: "confirm", id: "confirmBox" },
                h("div", { className: "ring" },
                  "✓"
                ),
                h("h3", null,
                  "Locked in."
                ),
                h("p", { id: "confirmTx" }),
                h("div", { className: "ref", id: "confirmRef" }),
                h("button", { className: "btn btn-ghost", id: "againBtn", style: {"marginTop": "24px"} },
                  "BUILD ANOTHER"
                )
              )
            )
          )
        )
      ),
      h("footer", null,
        h("div", { className: "wrap" },
          h("div", { className: "foot" },
            h("div", null,
              h("div", { className: "big" },
                "VOID",
                h("span", null,
                  "FORM"
                )
              ),
              h("p", { style: {"marginTop": "14px"} },
                "Phantom X1 — designed in the dark, tested under tournament lights.\n           Hall-effect forever. Drift never."
              )
            ),
            h("p", null,
              "0.8 ms optical input · 4,000 Hz polling",
              h("br", null),
              "\n         40-hour battery · 217 g balanced core",
              h("br", null),
              "\n         PC · Console · Mobile · Cloud"
            ),
            h("p", null,
              "2-year warranty",
              h("br", null),
              "30-day no-questions returns",
              h("br", null),
              "Ships worldwide in 48 hours"
            )
          ),
          h("div", { className: "reveal-note" },
            "Voidform Phantom X1 — concept storefront demo"
          )
        )
      )
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(h(App));
}

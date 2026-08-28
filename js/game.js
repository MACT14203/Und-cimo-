(function(){
"use strict";

/* ---------- personajes ---------- */
const CHARS = [
  { id:"lemuel", name:"Lemuel",
    power:{ id:"fire", name:"Escudo de Fuego", short:"Rompe obst&aacute;culos", dur:5.0, color:"#ff8a2b" } },
  { id:"diego", name:"Diego",
    power:{ id:"turbo", name:"Modo Turbo", short:"C&aacute;mara lenta", dur:5.5, color:"#57c9ff" } },
  { id:"william", name:"William",
    power:{ id:"ghost", name:"Fantasma", short:"Atraviesa todo", dur:5.5, color:"#b78dff" } },
  { id:"pablo", name:"Pablo",
    power:{ id:"magnet", name:"Im&aacute;n de Puntos", short:"Puntos dobles", dur:6.0, color:"#ffd447" } }
];
const THEMES = [
  { id:"calle", name:"CALLE URBANA" },
  { id:"escuela", name:"ESCUELA" },
  { id:"backrooms", name:"BACKROOMS" },
  { id:"playa", name:"PLAYA" }
];

/* ============================================================
   AUDIO 8-BIT  (osciladores puros, sin archivos externos)
   ============================================================ */
const SND = (function(){
  let ac = null, master = null, mGain = null, sGain = null;
  let on = true, started = false;
  let timer = null, step = 0, nextTime = 0, track = "menu", bpm = 112;

  try{ on = localStorage.getItem("brincacrew.sound") !== "0"; }catch(e){}

  const NOTE = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
  function hz(n){ // "A4", "C#5"
    const m = /^([A-G])(#?)(-?\d)$/.exec(n);
    if(!m) return 440;
    const midi = 12*(parseInt(m[3],10)+1) + NOTE[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, (midi-69)/12);
  }
  function init(){
    if(ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination);
    mGain = ac.createGain(); mGain.gain.value = .26; mGain.connect(master);
    sGain = ac.createGain(); sGain.gain.value = .5;  sGain.connect(master);
  }
  function unlock(){
    init();
    if(!ac) return;
    if(ac.state === "suspended") ac.resume();
    started = true;
  }
  function tone(freq, t, dur, type, vol, dest, glide){
    if(!ac || !on) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, t);
    if(glide) o.frequency.exponentialRampToValueAtTime(Math.max(30,glide), t+dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t+0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o.connect(g); g.connect(dest || sGain);
    o.start(t); o.stop(t+dur+0.02);
  }
  let noiseBuf = null;
  function noise(t, dur, vol, dest, hp){
    if(!ac || !on) return;
    if(!noiseBuf){
      noiseBuf = ac.createBuffer(1, ac.sampleRate*0.5, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    }
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = hp ? "highpass" : "lowpass";
    f.frequency.value = hp || 900;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    s.connect(f); f.connect(g); g.connect(dest || sGain);
    s.start(t); s.stop(t+dur+0.02);
  }

  /* ---- secuenciador ---- */
  // 16 pasos por compás. Semitonos relativos a la raíz del compás.
  const BASS  = [0,null,null,0, null,null,12,null, 0,null,null,0, 7,null,null,null];
  const LEAD_A= [12,null,15,null, 19,null,15,null, 12,null,19,null, 22,null,19,null];
  const LEAD_B= [12,null,15,null, 19,null,22,null, 24,null,22,null, 19,null,15,null];
  const PROG  = [0,0,-2,-2,-4,-4,-5,-5];          // Am Am G G F F E E
  const HAT   = [0,2,4,6,8,10,12,14];
  const KICK  = [0,8,11];
  const SNARE = [4,12];

  function playStep(i, t){
    const bar = Math.floor(i/16) % PROG.length;
    const s = i % 16;
    const root = PROG[bar];
    const menu = track === "menu";
    const sub = menu ? 0.55 : 1;

    // bajo
    const b = BASS[s];
    if(b !== null) tone(hz("A1")*Math.pow(2,(root+b)/12), t, menu?0.20:0.13, "square", .28*sub, mGain);
    // melodía
    const L = (bar%4 < 2) ? LEAD_A : LEAD_B;
    const l = L[s];
    if(l !== null && (!menu || s%4===0))
      tone(hz("A3")*Math.pow(2,(root+l)/12), t, menu?0.34:0.12, menu?"triangle":"square", .18*sub, mGain);
    // percusión (solo en juego)
    if(!menu){
      if(KICK.indexOf(s)>=0) tone(90, t, 0.09, "sine", .5, mGain, 40);
      if(SNARE.indexOf(s)>=0) noise(t, 0.09, .16, mGain, 1400);
      if(HAT.indexOf(s)>=0) noise(t, 0.025, .05, mGain, 6000);
    } else if(s===0 || s===8){
      noise(t, 0.04, .04, mGain, 5000);
    }
  }
  function sched(){
    if(!ac) return;
    const spb = 60/bpm/4;
    while(nextTime < ac.currentTime + 0.12){
      playStep(step, nextTime);
      nextTime += spb; step++;
    }
  }
  function music(name){
    init();
    if(!ac) return;
    track = name; bpm = (name === "menu") ? 108 : 132;
    if(timer) clearInterval(timer);
    step = 0; nextTime = ac.currentTime + 0.06;
    timer = setInterval(sched, 25);
  }
  function stopMusic(){ if(timer){ clearInterval(timer); timer = null; } }
  function tempo(b){ bpm = b; }

  /* ---- efectos ---- */
  function fx(name){
    init();
    if(!ac || !on) return;
    const t = ac.currentTime;
    switch(name){
      case "jump":   tone(320, t, .16, "square", .35, sGain, 760); break;
      case "duck":   tone(300, t, .09, "triangle", .3, sGain, 150); break;
      case "coin":   tone(hz("E6"), t, .06, "square", .3); tone(hz("B6"), t+.06, .11, "square", .3); break;
      case "ready":  [0,3,7].forEach((n,i)=> tone(hz("A5")*Math.pow(2,n/12), t+i*.07, .1, "square", .26)); break;
      case "power":  tone(180, t, .45, "sawtooth", .3, sGain, 1500); noise(t, .35, .18, sGain, 800); break;
      case "smash":  noise(t, .16, .3, sGain, 500); tone(220, t, .16, "square", .3, sGain, 70); break;
      case "hit":    noise(t, .3, .3, sGain, 300); tone(400, t, .5, "square", .35, sGain, 60); break;
      case "over":   [0,-2,-5,-9].forEach((n,i)=> tone(hz("A4")*Math.pow(2,n/12), t+i*.14, .18, "square", .3)); break;
      case "move":   tone(700, t, .04, "square", .18); break;
      case "select": tone(hz("E5"), t, .07, "square", .28); tone(hz("A5"), t+.07, .12, "square", .28); break;
      case "start":  [0,4,7,12].forEach((n,i)=> tone(hz("A4")*Math.pow(2,n/12), t+i*.08, .12, "square", .3)); break;
    }
  }
  function toggle(){
    on = !on;
    try{ localStorage.setItem("brincacrew.sound", on ? "1":"0"); }catch(e){}
    if(!on) stopMusic();
    return on;
  }
  return { unlock, music, stopMusic, tempo, fx, toggle, isOn:()=>on, started:()=>started };
})();

/* ---------- lienzo ---------- */
const W = 640, H = 360, GROUND = 280, PLAYER_X = 88;
const FLY_TOP = GROUND - 112;
const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
ctx.imageSmoothingEnabled = false;

/* ---------- carga de imágenes ---------- */
const IMG = {};
let ready = false, toLoad = 0;
function load(key, src){
  toLoad++;
  const i = new Image();
  i.onload = ()=>{ if(--toLoad === 0) onAssetsReady(); };
  i.onerror = ()=>{ if(--toLoad === 0) onAssetsReady(); };
  i.src = src;
  IMG[key] = i;
}
Object.keys(ASSETS).forEach(k=> load(k, ASSETS[k]));

const BGL = {};   // capas preparadas por tema
function onAssetsReady(){
  THEMES.forEach(T=>{
    const im = IMG["bg_" + T.id];
    if(!im || !im.width) return;
    const top = document.createElement("canvas");
    top.width = im.width; top.height = GROUND;
    const tc = top.getContext("2d"); tc.imageSmoothingEnabled = false;
    tc.drawImage(im, 0, 0, im.width, GROUND, 0, 0, im.width, GROUND);

    const fh = Math.max(4, im.height - GROUND);
    const floor = document.createElement("canvas");
    floor.width = im.width; floor.height = H - GROUND;
    const fc = floor.getContext("2d"); fc.imageSmoothingEnabled = false;
    fc.drawImage(im, 0, GROUND, im.width, fh, 0, 0, im.width, H - GROUND);

    BGL[T.id] = { top, floor, w: im.width };
  });
  ready = true;
  renderCharCards(); renderThemeCards();
}

/* ---------- obstáculos (dibujo vectorial en pixeles, escala 2x) ---------- */
const OS = 2;
function O(w,h,fly,draw){ return {w,h,fly,draw}; }
const OBST = {
  calle:[
    O(16,20,false,(c)=>{ c.fillStyle="#e2601f"; c.fillRect(5,-20,6,8); c.fillRect(3,-12,10,7);
      c.fillStyle="#f6f2ea"; c.fillRect(4,-14,8,3); c.fillStyle="#3a3a48"; c.fillRect(0,-5,16,5); }),
    O(14,24,false,(c)=>{ c.fillStyle="#c62b3c"; c.fillRect(3,-22,8,20); c.fillStyle="#e2495a"; c.fillRect(4,-21,3,18);
      c.fillStyle="#8f1c2b"; c.fillRect(0,-16,14,4); c.fillRect(2,-24,10,3); c.fillStyle="#3a3a48"; c.fillRect(0,-3,14,3); }),
    O(26,17,false,(c)=>{ c.fillStyle="#3f6f4c"; c.fillRect(0,-17,26,17); c.fillStyle="#2d5238"; c.fillRect(0,-17,26,4);
      c.fillStyle="#548a5f"; c.fillRect(3,-11,20,2); c.fillRect(3,-7,20,2); }),
    O(28,12,false,(c)=>{ c.fillStyle="#b7b3c4"; for(let i=0;i<4;i++) c.fillRect(i*8,-12,3,12);
      c.fillStyle="#8f8ba0"; c.fillRect(0,-11,28,2); c.fillRect(0,-5,28,2); }),
    O(24,11,true,(c)=>{ c.fillStyle="#7d7a92"; c.fillRect(11,-8,2,8); c.fillStyle="#57c9ff"; c.fillRect(0,0,24,11);
      c.fillStyle="#0d1030"; c.fillRect(2,2,20,7); c.fillStyle="#57c9ff"; c.fillRect(4,4,4,2); c.fillRect(10,4,4,2); c.fillRect(16,4,3,2); })
  ],
  escuela:[
    O(28,20,false,(c)=>{ c.fillStyle="#b07a3c"; c.fillRect(0,-20,28,5); c.fillStyle="#8a5c27"; c.fillRect(0,-16,28,2);
      c.fillStyle="#6d7c8a"; c.fillRect(3,-15,3,15); c.fillRect(22,-15,3,15); c.fillStyle="#8a97a5"; c.fillRect(3,-8,22,2); }),
    O(18,22,false,(c)=>{ c.fillStyle="#2f4fa0"; c.fillRect(0,-20,18,20); c.fillStyle="#25408a"; c.fillRect(0,-10,18,6);
      c.fillStyle="#e2c04a"; c.fillRect(3,-8,12,3); c.fillStyle="#1c3070"; c.fillRect(4,-22,10,3); }),
    O(16,22,false,(c)=>{ c.fillStyle="#e5c400"; c.fillRect(4,-22,8,10); c.fillRect(1,-12,14,9);
      c.fillStyle="#2a2a30"; c.fillRect(3,-18,10,2); c.fillRect(2,-9,12,2); c.fillStyle="#3a3a48"; c.fillRect(0,-3,16,3); }),
    O(30,15,false,(c)=>{ const k=["#c1452f","#2f6fa1","#3f8a4a"];
      for(let i=0;i<3;i++){ c.fillStyle=k[i]; c.fillRect(i*2,-5-i*5,30-i*4,5); c.fillStyle="#f0ead8"; c.fillRect(i*2,-4-i*5,30-i*4,1);} }),
    O(20,10,true,(c)=>{ c.fillStyle="#f2eee2"; c.fillRect(0,3,20,4); c.fillRect(4,0,12,4);
      c.fillStyle="#c9c4b4"; c.fillRect(4,5,12,2); c.fillRect(14,0,6,3); })
  ],
  backrooms:[
    O(20,24,false,(c)=>{ c.fillStyle="#7d5a2a"; c.fillRect(2,-24,16,4); c.fillRect(2,-12,16,4);
      c.fillStyle="#5d431f"; c.fillRect(3,-20,3,20); c.fillRect(14,-20,3,20); }),
    O(22,16,false,(c)=>{ c.fillStyle="#a98c4a"; c.fillRect(0,-16,22,16); c.fillStyle="#8b7136"; c.fillRect(0,-16,22,3);
      c.fillRect(10,-16,2,16); c.fillStyle="#6f5a28"; c.fillRect(2,-6,18,4); }),
    O(14,26,false,(c)=>{ c.fillStyle="#b8a458"; c.fillRect(2,-26,10,26); c.fillStyle="#d6c377"; c.fillRect(3,-26,3,26);
      c.fillStyle="#8b7a34"; c.fillRect(0,-20,14,4); c.fillRect(0,-6,14,4); }),
    O(30,12,false,(c)=>{ c.fillStyle="#6d5f2c"; c.fillRect(0,-4,30,4); c.fillStyle="#e5c400"; c.fillRect(2,-12,26,4);
      c.fillStyle="#2a2a30"; for(let i=0;i<5;i++) c.fillRect(3+i*5,-12,2,4); }),
    O(26,8,true,(c)=>{ c.fillStyle="#8b7a34"; c.fillRect(12,-9,2,9); c.fillStyle="#efe6b4"; c.fillRect(0,0,26,6);
      c.fillStyle="#fffbd6"; c.fillRect(2,2,22,2); c.fillStyle="rgba(255,251,214,.18)"; c.fillRect(-4,6,34,22); })
  ],
  playa:[
    O(22,18,false,(c)=>{ c.fillStyle="#d9b96e"; c.fillRect(0,-12,22,12); c.fillStyle="#c7a659"; c.fillRect(2,-18,5,6);
      c.fillRect(15,-18,5,6); c.fillRect(8,-16,6,4); c.fillStyle="#c62b3c"; c.fillRect(10,-22,1,6); c.fillRect(11,-22,4,3); }),
    O(18,16,false,(c)=>{ c.fillStyle="#e9eef2"; c.fillRect(0,-14,18,14); c.fillStyle="#2f7fc0"; c.fillRect(-1,-16,20,4);
      c.fillStyle="#c3ccd4"; c.fillRect(2,-8,14,2); }),
    O(16,14,false,(c)=>{ c.fillStyle="#8d8f96"; c.fillRect(1,-11,14,11); c.fillRect(4,-14,8,4);
      c.fillStyle="#a9abb2"; c.fillRect(3,-10,4,6); c.fillStyle="#6d6f76"; c.fillRect(9,-8,5,8); }),
    O(20,12,false,(c)=>{ c.fillStyle="#e2542f"; c.fillRect(3,-8,14,7); c.fillStyle="#ff7a4f"; c.fillRect(5,-7,4,3);
      c.fillStyle="#c33f1f"; c.fillRect(0,-11,5,5); c.fillRect(15,-11,5,5);
      c.fillStyle="#2a2a30"; c.fillRect(6,-6,2,2); c.fillRect(12,-6,2,2); }),
    O(18,10,true,(c)=>{ c.fillStyle="#f4f6f8"; c.fillRect(5,3,9,5); c.fillStyle="#dfe4e8"; c.fillRect(0,0,7,4);
      c.fillRect(12,0,6,4); c.fillStyle="#f4b23a"; c.fillRect(14,4,4,2); c.fillStyle="#2a2a30"; c.fillRect(12,4,1,1); })
  ]
};
const COIN_COL = { calle:"#ffd447", escuela:"#e5c400", backrooms:"#fffbd6", playa:"#ff8a2b" };

/* ---------- UI ---------- */
const el = id => document.getElementById(id);
const ui = {
  hud:el("hud"), score:el("hudScore"), level:el("hudLevel"), best:el("hudBest"),
  bar:el("powerBar"), fill:el("powerFill"), plabel:el("powerLabel"),
  start:el("startScreen"), pause:el("pauseScreen"), over:el("overScreen"),
  charGrid:el("charGrid"), themeGrid:el("themeGrid"),
  finalScore:el("finalScore"), finalMeta:el("finalMeta"), overTitle:el("overTitle"),
  newRec:el("newRecBadge"), board:el("boardBody"), recordChip:el("recordChip"), hint:el("powerHint")
};

const STORE_KEY = "brincacrew.scores.v3";
function loadScores(){ try{ const r = localStorage.getItem(STORE_KEY); return r ? JSON.parse(r) : []; }catch(e){ return []; } }
function saveScores(l){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(l.slice(0,50))); }catch(e){} }
let scores = loadScores();
let charIndex = 0, themeIndex = 0, playerName = "JUGADOR";

/* ---------- estado ---------- */
const G = {
  running:false, paused:false, t:0, scroll:0, speed:240, score:0, level:1,
  py:0, vy:0, onGround:true, ducking:false, bob:0,
  obstacles:[], coins:[], parts:[],
  spawnX:0, coinX:0, charge:0, powerT:0, powerReady:false, shake:0, flash:0
};

const GRAV = 1600, JUMP_V = 660;
const STAND_HB = { w:32, h:100 }, DUCK_HB = { w:52, h:58 };

/* ---------- input ---------- */
const keys = {};
let audioStarted = false;
function firstTouch(){
  if(audioStarted) return;
  audioStarted = true;
  SND.unlock();
  if(!G.running) SND.music("menu");
}
window.addEventListener("pointerdown", firstTouch, {once:false});
window.addEventListener("keydown", firstTouch, {once:false});

window.addEventListener("keydown", e=>{
  const k = e.key.toLowerCase();
  if([" ","arrowup","arrowdown"].includes(k)) e.preventDefault();
  if(k === "m"){ setSound(SND.toggle()); return; }
  if(keys[k]) return;
  keys[k] = true;
  if(!G.running){
    if(k===" "||k==="enter"){ if(!ui.start.hidden || !ui.over.hidden) startGame(); }
    return;
  }
  if(k===" "||k==="arrowup"||k==="w") jump();
  if((k==="arrowdown"||k==="s") && G.onGround) SND.fx("duck");
  if(k==="x") usePower();
  if(k==="p"||k==="escape") togglePause();
});
window.addEventListener("keyup", e=>{ keys[e.key.toLowerCase()] = false; });
function bindHold(btn,on,off){
  const s=e=>{e.preventDefault();on();}, f=e=>{e.preventDefault();if(off)off();};
  btn.addEventListener("touchstart",s,{passive:false}); btn.addEventListener("touchend",f,{passive:false});
  btn.addEventListener("mousedown",s); btn.addEventListener("mouseup",f);
  btn.addEventListener("mouseleave",()=>{ if(off) off(); });
}
bindHold(el("tJump"), ()=>{ if(G.running) jump(); }, null);
bindHold(el("tDuck"), ()=>{ keys.arrowdown = true; }, ()=>{ keys.arrowdown = false; });
bindHold(el("tPow"),  ()=>{ if(G.running) usePower(); }, null);
cv.addEventListener("pointerdown", ()=>{ if(G.running && !G.paused) jump(); });

function jump(){ if(!G.paused && G.onGround){ G.vy = -JUMP_V; G.onGround = false; SND.fx("jump"); } }
function usePower(){
  if(!G.powerReady || G.powerT > 0) return;
  const P = CHARS[charIndex].power;
  G.powerT = P.dur; G.charge = 0; G.powerReady = false; G.flash = .35;
  SND.fx("power");
  for(let i=0;i<30;i++) burst(PLAYER_X+24, GROUND-50, P.color);
}

/* ---------- juego ---------- */
function resetGame(){
  Object.assign(G, { running:true, paused:false, t:0, scroll:0, speed:240, score:0, level:1,
    py:0, vy:0, onGround:true, ducking:false, bob:0, obstacles:[], coins:[], parts:[],
    spawnX:420, coinX:700, charge:0, powerT:0, powerReady:false, shake:0, flash:0 });
}
function bestFor(id){ const s = scores.filter(r=>!id || r.char===id); return s.length ? Math.max(...s.map(r=>r.score)) : 0; }

function startGame(){
  playerName = (el("playerName").value||"JUGADOR").trim().toUpperCase().slice(0,12) || "JUGADOR";
  resetGame();
  ui.start.hidden = ui.over.hidden = ui.pause.hidden = true;
  ui.hud.hidden = false;
  document.body.classList.add("playing");
  ui.best.textContent = fmt(bestFor(null));
  SND.unlock(); SND.fx("start"); SND.music("game");
  const P = CHARS[charIndex].power;
  ui.hint.innerHTML = "Poder de " + CHARS[charIndex].name + ": <b style='color:var(--amber)'>" + P.name + "</b> &mdash; " + P.short + ". Se activa con X cuando la barra est&eacute; llena.";
}
function togglePause(){
  if(!G.running) return;
  G.paused = !G.paused; ui.pause.hidden = !G.paused;
  if(G.paused) SND.stopMusic(); else SND.music("game");
}
el("resumeBtn").onclick = ()=>{ G.paused=false; ui.pause.hidden=true; SND.music("game"); };
el("quitBtn").onclick = ()=>{ G.running=false; G.paused=false; ui.pause.hidden=true; ui.hud.hidden=true;
  document.body.classList.remove("playing"); ui.start.hidden=false; SND.music("menu"); };

function spawnObstacle(){
  const list = OBST[THEMES[themeIndex].id];
  const canFly = G.score > 500;
  let d, guard = 0;
  do { d = list[(Math.random()*list.length)|0]; } while(d.fly && !canFly && ++guard < 20);
  if(d.fly && !canFly) d = list[0];
  G.obstacles.push({ def:d, x:W+20, w:d.w*OS, h:d.h*OS, fly:d.fly });
  if(!d.fly && G.level >= 4 && Math.random() < .22){
    const g = list.filter(o=>!o.fly);
    const d2 = g[(Math.random()*g.length)|0];
    G.obstacles.push({ def:d2, x:W+20+d.w*OS+26+Math.random()*18, w:d2.w*OS, h:d2.h*OS, fly:false });
  }
}
function spawnCoin(){
  const high = Math.random() < .45;
  G.coins.push({ x:W+20, y: high ? GROUND-150-Math.random()*30 : GROUND-56, ph:Math.random()*6 });
}
function burst(x,y,col){
  G.parts.push({ x, y, vx:(Math.random()-.5)*180, vy:(Math.random()-.9)*180, life:.5+Math.random()*.4, col });
}
function playerBox(){
  const duck = G.ducking && G.onGround;
  const hb = duck ? DUCK_HB : STAND_HB;
  return { x: PLAYER_X + (duck ? 4 : 12), y: GROUND - G.py - hb.h, w: hb.w, h: hb.h };
}
function hits(a,b){ return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }

function update(dt){
  const C = CHARS[charIndex], pw = C.power.id;
  const invul = G.powerT > 0;
  const slow = (invul && pw === "turbo") ? .55 : 1;

  G.t += dt;
  if(G.powerT > 0) G.powerT = Math.max(0, G.powerT - dt);

  G.speed = (240 + Math.min(320, G.score * .26)) * slow;
  const prevLevel = G.level;
  G.level = Math.min(20, 1 + Math.floor(G.score/450));
  if(G.level !== prevLevel){ SND.tempo(Math.min(176, 132 + G.level*3)); SND.fx("move"); }
  const dx = G.speed * dt;
  G.scroll += dx;
  G.score += dx * ((invul && pw === "magnet") ? .3 : .15);

  if(!invul && !G.powerReady){
    G.charge = Math.min(1, G.charge + dt/13);
    if(G.charge >= 1){ G.powerReady = true; SND.fx("ready"); }
  }

  // física
  G.vy += GRAV * dt;
  if(!G.onGround && (keys.arrowdown || keys.s)) G.vy += GRAV * .9 * dt;
  G.py -= G.vy * dt;
  if(G.py <= 0){ G.py = 0; G.vy = 0; G.onGround = true; }
  G.ducking = !!(keys.arrowdown || keys.s);
  G.bob = (Math.floor(G.t*11) % 2) ? 2 : 0;

  // aparición
  G.spawnX -= dx;
  if(G.spawnX <= 0){
    spawnObstacle();
    G.spawnX = Math.max(360, 620 - G.level*16) + Math.random() * Math.max(120, 300 - G.level*9);
  }
  G.coinX -= dx;
  if(G.coinX <= 0){ spawnCoin(); G.coinX = 700 + Math.random()*900; }

  const box = playerBox();
  const mult = (invul && pw === "magnet") ? 2 : 1;

  for(let i=G.obstacles.length-1;i>=0;i--){
    const o = G.obstacles[i];
    o.x -= dx;
    if(o.x + o.w < -40){ G.obstacles.splice(i,1); continue; }
    const oy = o.fly ? FLY_TOP : GROUND - o.h;
    const ob = { x:o.x+5, y:oy+3, w:o.w-10, h:o.h-6 };
    if(hits(box, ob)){
      if(invul && pw === "fire"){
        G.score += 60; G.shake = .22; SND.fx("smash");
        for(let k=0;k<18;k++) burst(o.x+o.w/2, oy+o.h/2, k%2 ? "#ff8a2b" : "#ffd447");
        G.obstacles.splice(i,1);
      } else if(invul){
        for(let k=0;k<3;k++) burst(o.x+o.w/2, oy+o.h/2, C.power.color);
      } else return gameOver();
    }
  }

  for(let i=G.coins.length-1;i>=0;i--){
    const c = G.coins[i];
    c.x -= dx;
    if(invul && pw === "magnet"){
      const ddx = (box.x+box.w/2)-c.x, ddy = (box.y+box.h/2)-c.y, d = Math.hypot(ddx,ddy) || 1;
      if(d < 190){ c.x += ddx/d*420*dt; c.y += ddy/d*420*dt; }
    }
    if(c.x < -30){ G.coins.splice(i,1); continue; }
    if(hits(box, {x:c.x, y:c.y, w:16, h:16})){
      G.coins.splice(i,1);
      G.score += 30*mult;
      SND.fx("coin");
      if(!G.powerReady && !invul){
        G.charge = Math.min(1, G.charge + .09);
        if(G.charge >= 1){ G.powerReady = true; SND.fx("ready"); }
      }
      for(let k=0;k<9;k++) burst(c.x+8, c.y+8, COIN_COL[THEMES[themeIndex].id]);
    }
  }

  for(let i=G.parts.length-1;i>=0;i--){
    const p = G.parts[i];
    p.x += p.vx*dt; p.y += p.vy*dt; p.vy += 520*dt; p.life -= dt;
    if(p.life <= 0) G.parts.splice(i,1);
  }
  if(G.shake > 0) G.shake = Math.max(0, G.shake - dt);
  if(G.flash > 0) G.flash = Math.max(0, G.flash - dt);

  ui.score.textContent = fmt(G.score);
  ui.level.textContent = G.level;
  ui.fill.style.width = (G.powerT>0 ? (G.powerT/C.power.dur*100) : G.charge*100) + "%";
  ui.bar.classList.toggle("ready", G.powerReady && G.powerT<=0);
  ui.bar.classList.toggle("active", G.powerT>0);
  if(G.powerT > 0) ui.plabel.innerHTML = "<b>"+C.power.name+"</b>";
  else if(G.powerReady) ui.plabel.innerHTML = "<b>LISTO &mdash; PULSA X</b>";
  else ui.plabel.textContent = "CARGANDO PODER";
}
function fmt(n){ return Math.floor(n).toLocaleString("es-PR"); }

/* ---------- dibujo ---------- */
function drawBG(themeId, scroll){
  const L = BGL[themeId];
  if(!L){ ctx.fillStyle = "#12101c"; ctx.fillRect(0,0,W,H); return; }
  const w = L.w;
  let x = -((scroll*0.45) % w);
  while(x < W){ ctx.drawImage(L.top, Math.floor(x), 0); x += w; }
  let fx = -(scroll % w);
  while(fx < W){ ctx.drawImage(L.floor, Math.floor(fx), GROUND); fx += w; }
}

function draw(){
  const C = CHARS[charIndex], theme = THEMES[themeIndex].id;
  const invul = G.powerT > 0, pw = C.power.id;

  ctx.save();
  if(G.shake > 0) ctx.translate((Math.random()-.5)*14*G.shake, (Math.random()-.5)*14*G.shake);
  drawBG(theme, G.scroll);

  // monedas
  const cc = COIN_COL[theme];
  G.coins.forEach(c=>{
    const b = Math.sin(G.t*5+c.ph)*3;
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect((c.x-1)|0, (c.y+b-1)|0, 18, 18);
    ctx.fillStyle = cc; ctx.fillRect(c.x|0, (c.y+b)|0, 16, 16);
    ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fillRect((c.x+3)|0, (c.y+b+3)|0, 3, 9);
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect((c.x+11)|0, (c.y+b+3)|0, 3, 9);
  });

  // obstáculos
  G.obstacles.forEach(o=>{
    if(!o.fly){ ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fillRect((o.x-4)|0, GROUND-2, o.w+8, 6); }
    ctx.save();
    ctx.translate(Math.round(o.x), o.fly ? FLY_TOP : GROUND);
    ctx.scale(OS, OS);
    o.def.draw(ctx);
    ctx.restore();
  });

  // jugador
  const duck = G.ducking && G.onGround;
  const pose = !G.onGround ? "run" : (duck ? "crouch" : "idle");
  const img = IMG[C.id + "_" + pose];
  const bob = (G.onGround && !duck) ? G.bob : 0;
  const px = PLAYER_X, py = GROUND - (img ? img.height : 100) - G.py + bob;

  ctx.fillStyle = "rgba(0,0,0,.3)";
  const sw = Math.max(18, 46 - G.py/8);
  ctx.fillRect((PLAYER_X+8)|0, GROUND-3, sw, 6);

  if(invul){
    const pulse = .32 + Math.sin(G.t*14)*.16;
    ctx.fillStyle = hexA(C.power.color, pulse*.45);
    ctx.fillRect(px-6, py-6, (img?img.width:50)+12, (img?img.height:100)+12);
    if(pw === "fire"){
      ctx.fillStyle = hexA("#ff8a2b", .8);
      for(let i=0;i<8;i++){ const a = G.t*7+i;
        ctx.fillRect((px+24+Math.cos(a)*34)|0, (py+52+Math.sin(a)*46)|0, 7, 9); }
    }
    if(pw === "turbo"){ ctx.fillStyle = hexA(C.power.color,.4);
      for(let i=1;i<=4;i++) ctx.fillRect((px-i*16)|0, (py+40)|0, 11, 4); }
    if(pw === "magnet"){ ctx.fillStyle = hexA(C.power.color,.6);
      const r = 54 + Math.sin(G.t*8)*6;
      ctx.fillRect((px+24-r)|0,(py+50)|0,5,5); ctx.fillRect((px+24+r)|0,(py+50)|0,5,5);
      ctx.fillRect((px+24)|0,(py+50-r)|0,5,5); ctx.fillRect((px+24)|0,(py+50+r)|0,5,5); }
  }

  if(img && img.width){
    ctx.save();
    if(invul && pw === "ghost") ctx.globalAlpha = .5 + Math.sin(G.t*10)*.12;
    ctx.drawImage(img, px|0, py|0);
    ctx.restore();
  }

  G.parts.forEach(p=>{
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life*2));
    ctx.fillStyle = p.col; ctx.fillRect(p.x|0, p.y|0, 5, 5);
    ctx.globalAlpha = 1;
  });

  if(G.flash > 0){ ctx.fillStyle = hexA(C.power.color, G.flash*.45); ctx.fillRect(0,0,W,H); }
  ctx.restore();
}
function hexA(h,a){
  const n = parseInt(h.slice(1),16);
  return "rgba("+((n>>16)&255)+","+((n>>8)&255)+","+(n&255)+","+Math.max(0,Math.min(1,a))+")";
}

function drawMenuScene(dt){
  G.t += dt; G.scroll += 130*dt;
  drawBG(THEMES[themeIndex].id, G.scroll);
  const C = CHARS[charIndex];
  const img = IMG[C.id + "_idle"];
  if(img && img.width){
    const bob = (Math.floor(G.t*9)%2) ? 2 : 0;
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(PLAYER_X+8, GROUND-3, 46, 6);
    ctx.drawImage(img, PLAYER_X, GROUND-img.height+bob);
  }
}

/* ---------- fin de partida y tabla ---------- */
function gameOver(){
  G.running = false; ui.hud.hidden = true;
  document.body.classList.remove("playing");
  SND.stopMusic(); SND.fx("hit"); setTimeout(()=>SND.fx("over"), 420);
  const final = Math.floor(G.score), C = CHARS[charIndex];
  const prevBest = bestFor(null);
  const entry = { name:playerName, char:C.id, charName:C.name, theme:THEMES[themeIndex].id,
                  themeName:THEMES[themeIndex].name, score:final, level:G.level, date:Date.now() };
  scores.push(entry);
  scores.sort((a,b)=>b.score-a.score);
  scores = scores.slice(0,50);
  saveScores(scores);

  const isRecord = final > prevBest && final > 0;
  ui.overTitle.innerHTML = isRecord ? "&iexcl;R&Eacute;CORD ROTO!" : "SE ACAB&Oacute;";
  ui.finalScore.textContent = fmt(final);
  ui.newRec.hidden = !isRecord;
  ui.finalMeta.innerHTML = "<b>"+C.name+"</b> en "+THEMES[themeIndex].name.toLowerCase()+
    "<br>Nivel alcanzado: <b>"+G.level+"</b><br>Mejor con "+C.name+": <b>"+fmt(bestFor(C.id))+"</b>";
  renderBoard(entry); updateRecordChip(); renderCharCards();
  ui.over.hidden = false;
}
function renderBoard(hl){
  const top = scores.slice(0,10);
  if(!top.length){ ui.board.innerHTML = '<tr><td colspan="6" class="empty-row">Todav&iacute;a no hay puntajes. &iexcl;S&eacute; el primero!</td></tr>'; return; }
  ui.board.innerHTML = top.map((r,i)=>{
    const me = hl && r.date === hl.date && r.score === hl.score;
    const cls = ((i===0?"top ":"") + (me?"me":"")).trim();
    return '<tr class="'+cls+'"><td class="pos">'+(i+1)+'</td><td>'+esc(r.name)+'</td><td>'+
      esc(r.charName||r.char)+'</td><td>'+esc((r.themeName||"").toLowerCase())+'</td><td>'+
      (r.level||1)+'</td><td class="pts">'+fmt(r.score)+'</td></tr>';
  }).join("");
}
function esc(s){ return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
function updateRecordChip(){
  if(!scores.length){ ui.recordChip.innerHTML = "R&Eacute;CORD <b>--</b>"; return; }
  const r = scores[0];
  ui.recordChip.innerHTML = "R&Eacute;CORD <b>"+fmt(r.score)+"</b> &middot; "+esc(r.name)+" ("+esc(r.charName||r.char)+")";
}

/* ---------- menú ---------- */
function renderCharCards(){
  ui.charGrid.innerHTML = "";
  CHARS.forEach((C,i)=>{
    const b = document.createElement("button");
    b.type = "button"; b.className = "char-btn";
    b.setAttribute("aria-pressed", i===charIndex ? "true":"false");
    b.style.setProperty("--pc", C.power.color);
    const im = document.createElement("img");
    im.src = ASSETS[C.id + "_idle"]; im.alt = C.name;
    const n = document.createElement("div"); n.className="char-name"; n.textContent = C.name.toUpperCase();
    const bd = document.createElement("div"); bd.className="pw-badge"; bd.innerHTML = C.power.name;
    const p = document.createElement("div"); p.className="char-power"; p.innerHTML = C.power.short;
    const bs = document.createElement("div"); bs.className="char-best"; bs.textContent = "Mejor: "+fmt(bestFor(C.id));
    b.append(im,n,bd,p,bs);
    b.onclick = ()=>{ charIndex = i; renderCharCards(); SND.unlock(); SND.fx("select"); };
    ui.charGrid.appendChild(b);
  });
}
function renderThemeCards(){
  ui.themeGrid.innerHTML = "";
  THEMES.forEach((T,i)=>{
    const b = document.createElement("button");
    b.type="button"; b.className="theme-btn";
    b.setAttribute("aria-pressed", i===themeIndex ? "true":"false");
    const im = document.createElement("img");
    im.src = ASSETS["bg_"+T.id]; im.alt = T.name;
    const s = document.createElement("span"); s.textContent = T.name;
    b.append(im,s);
    b.onclick = ()=>{ themeIndex = i; renderThemeCards(); SND.unlock(); SND.fx("move"); };
    ui.themeGrid.appendChild(b);
  });
}

/* ---------- sonido ---------- */
function setSound(isOn){
  const txt = isOn ? "&#9834; SONIDO" : "&#9834; MUDO";
  el("soundBtn").innerHTML = txt;
  el("soundBtn").dataset.off = isOn ? "0" : "1";
  el("soundHud").innerHTML = isOn ? "&#9834;" : "&#9834;&#10005;";
  if(isOn && audioStarted){ SND.unlock(); SND.music(G.running && !G.paused ? "game" : "menu"); }
}
el("soundBtn").onclick = ()=> setSound(SND.toggle());
el("soundHud").onclick = ()=> setSound(SND.toggle());

el("startBtn").onclick = startGame;
el("againBtn").onclick = startGame;
el("menuBtn").onclick = ()=>{ ui.over.hidden = true; renderCharCards(); renderThemeCards();
  ui.start.hidden = false; SND.music("menu"); };
el("showBoardBtn").onclick = ()=>{
  ui.overTitle.innerHTML = "TABLA DE LUGARES";
  ui.finalScore.textContent = scores.length ? fmt(scores[0].score) : "0";
  ui.finalMeta.innerHTML = scores.length
    ? "R&eacute;cord de <b>"+esc(scores[0].name)+"</b> con <b>"+esc(scores[0].charName||scores[0].char)+"</b>"
    : "A&uacute;n no hay partidas guardadas.";
  ui.newRec.hidden = true; renderBoard(null);
  ui.start.hidden = true; ui.over.hidden = false;
};
el("clearBoard").onclick = ()=>{ scores = []; saveScores(scores); renderBoard(null); updateRecordChip(); renderCharCards(); };
document.addEventListener("visibilitychange", ()=>{ if(document.hidden && G.running && !G.paused) togglePause(); });


/* ---------- móvil: modo táctil, pantalla completa, orientación ---------- */
const isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
if(isTouch) document.body.classList.add("touch-mode");

function isPortrait(){
  return window.matchMedia("(orientation: portrait)").matches;
}
function checkOrientation(){
  if(isTouch && isPortrait() && G.running && !G.paused) togglePause();
}
window.addEventListener("orientationchange", ()=> setTimeout(checkOrientation, 250));
window.addEventListener("resize", checkOrientation);

const fsBtn = el("fsBtn");
function inFullscreen(){ return !!(document.fullscreenElement || document.webkitFullscreenElement); }
async function toggleFullscreen(){
  try{
    if(!inFullscreen()){
      const r = document.documentElement;
      if(r.requestFullscreen) await r.requestFullscreen({navigationUI:"hide"});
      else if(r.webkitRequestFullscreen) r.webkitRequestFullscreen();
      if(screen.orientation && screen.orientation.lock){
        try{ await screen.orientation.lock("landscape"); }catch(e){}
      }
    } else {
      if(document.exitFullscreen) await document.exitFullscreen();
      else if(document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
  }catch(e){}
  fsBtn.innerHTML = inFullscreen() ? "&#10005;" : "&#9974;";
}
fsBtn.onclick = toggleFullscreen;
el("fsBtn2").onclick = toggleFullscreen;
document.addEventListener("fullscreenchange", ()=>{ fsBtn.innerHTML = inFullscreen() ? "&#10005;" : "&#9974;"; });
el("pauseHud").onclick = ()=>{ if(G.running) togglePause(); };

// evitar zoom por doble toque y menús contextuales sobre el juego
document.addEventListener("dblclick", e=>e.preventDefault(), {passive:false});
document.addEventListener("gesturestart", e=>e.preventDefault(), {passive:false});
cv.addEventListener("contextmenu", e=>e.preventDefault());

/* ---------- loop ---------- */
let last = performance.now();
function loop(now){
  let dt = (now-last)/1000; last = now;
  if(dt > .05) dt = .05;
  if(ready){
    if(G.running && !G.paused){ update(dt); draw(); }
    else if(!G.running) drawMenuScene(dt);
  } else {
    ctx.fillStyle = "#12101c"; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = "#f7a13a"; ctx.font = "16px monospace";
    ctx.fillText("Cargando...", 250, 180);
  }
  requestAnimationFrame(loop);
}
renderCharCards(); renderThemeCards(); updateRecordChip(); setSound(SND.isOn());
requestAnimationFrame(loop);
})();

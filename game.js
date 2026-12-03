/* Ludo engine: board, double dice, rules, dice modes, bots, teams, corner panels. Needs index.html globals: state, paint, $ */
(()=>{
const C0=["#c8374b","#d9a441","#1f9d7a","#2f6fde"],P0=["#f6d9dd","#f6e8c8","#d3eee4","#d6e3fa"],N0=["Red","Amber","Green","Blue"];let COL=C0,PAL=P0,NAMES=N0;
const rot=(a,m)=>a.slice(m).concat(a.slice(0,m)),setColors=m=>{COL=rot(C0,m);PAL=rot(P0,m);NAMES=rot(N0,m)},P=()=>window.PR||{};
const OFF=[0,13,26,39],QO=[[0,0],[9,0],[9,9],[0,9]],BS=[[1.6,1.6],[3.6,1.6],[1.6,3.6],[3.6,3.6]],SAFE=new Set([0,8,13,21,26,34,39,47]);
const HC=[k=>[1+k,7],k=>[7,1+k],k=>[13-k,7],k=>[7,13-k]];
const PATH="1,6 2,6 3,6 4,6 5,6 6,5 6,4 6,3 6,2 6,1 6,0 7,0 8,0 8,1 8,2 8,3 8,4 8,5 9,6 10,6 11,6 12,6 13,6 14,6 14,7 14,8 13,8 12,8 11,8 10,8 9,8 8,9 8,10 8,11 8,12 8,13 8,14 7,14 6,14 6,13 6,12 6,11 6,10 6,9 5,8 4,8 3,8 2,8 1,8 0,8 0,7 0,6".split(" ").map(s=>s.split(",").map(Number));
let G=null,animationSeq=0,remoteAnimationSeq=0;
const q=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),rnd=()=>1+Math.floor(Math.random()*6),pc=v=>v*100/15;
function toast(t){const e=q("#toast");e.textContent=t;e.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("show"),2400)}
const setMsg=t=>{q("#gMsg").textContent=t};
/* sound effects, synthesized in the browser (no audio files) */
let AC;const snd={on:true,vol:.6};
function tone(f,d,type="sine",t=0,gn=.2,slide){if(!snd.on)return;const pack=P().soundPack||"classic";if(pack==="soft"){f*=.84;gn*=.58;if(type==="square"||type==="sawtooth")type="sine";if(slide)slide*=.84}else if(pack==="arcade"){f*=1.12;gn*=.88;if(type==="sine")type="square";if(slide)slide*=1.12}AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==="suspended")AC.resume().catch(()=>{});const o=AC.createOscillator(),v=AC.createGain(),s=AC.currentTime+t;
  o.type=type;o.frequency.setValueAtTime(f,s);if(slide)o.frequency.exponentialRampToValueAtTime(slide,s+d);v.gain.setValueAtTime(gn*snd.vol,s);v.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(v);v.connect(AC.destination);o.start(s);o.stop(s+d)}
function noise(d,t=0,gn=.2,f=800){if(!snd.on)return;const pack=P().soundPack||"classic";if(pack==="soft")gn*=.55;else if(pack==="arcade"){gn*=1.1;f*=1.25}AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==="suspended")AC.resume().catch(()=>{});const n=Math.floor(AC.sampleRate*d),buf=AC.createBuffer(1,n,AC.sampleRate),a=buf.getChannelData(0);
  for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=AC.createBufferSource(),fl=AC.createBiquadFilter(),v=AC.createGain();fl.type="lowpass";fl.frequency.value=f;s.buffer=buf;v.gain.value=gn*snd.vol;s.connect(fl);fl.connect(v);v.connect(AC.destination);s.start(AC.currentTime+t)}
const SFX={sad:()=>{[311,294,277].forEach((f,i)=>tone(f,.4,"sawtooth",i*.38,.16));tone(247,1,"sawtooth",1.14,.18,190)},laugh:()=>{for(let i=0;i<5;i++)tone(430-i*28,.09,"square",i*.13,.11,300-i*20)},boom:()=>{noise(.5,0,.6,500);tone(70,.7,"sine",0,.5,35)},roll:()=>[0,1,2,3,4,5].forEach(i=>tone(180+Math.random()*220,.05,"square",i*.07,.08)),step:()=>tone(520,.06,"triangle",0,.14),enter:()=>{tone(400,.1,"triangle");tone(720,.15,"triangle",.08)},
  kill:()=>{noise(.28,0,.55,1800);tone(240,.2,"sawtooth",0,.28,60);tone(700,.3,"square",.04,.1,160);tone(110,.4,"sine",0,.35,40)},home:()=>{[523,659,784,1047,1319].forEach((f,i)=>{tone(f,.4,"triangle",i*.08,.22);tone(f*2,.28,"sine",i*.08+.02,.08)});[2093,2637,3136].forEach((f,i)=>tone(f,.16,"sine",.45+i*.07,.07))},bonus:()=>{tone(660,.1,"square",0,.1);tone(880,.15,"square",.1,.1)},win:()=>[523,659,784,1047,1319].forEach((f,i)=>tone(f,.3,"triangle",i*.12,.22))};
const SFX_GROUP={roll:"soundDice",step:"soundMove",enter:"soundMove",kill:"soundCapture",boom:"soundCapture",sad:"soundCapture",laugh:"soundCapture",home:"soundCelebration",bonus:"soundCelebration",win:"soundCelebration"};
const sfx=n=>{try{if(P()[SFX_GROUP[n]]===false)return;SFX[n]()}catch(e){}};
function burst(c,emoji){const e=document.createElement("span");e.className="fx";e.textContent=emoji;e.style.left=pc(c[0]+.5)+"%";e.style.top=pc(c[1]+.5)+"%";q("#board").appendChild(e);setTimeout(()=>e.remove(),950)}
function confetti(){for(let i=0;i<46;i++){const e=document.createElement("i");e.className="conf";e.style.left=Math.random()*100+"vw";e.style.background=C0[i%4];e.style.animationDelay=Math.random()*.8+"s";document.body.appendChild(e);setTimeout(()=>e.remove(),3600)}}

const css=document.createElement("style");
css.textContent=`
#game{max-width:var(--gw,760px);margin:0 auto;padding:20px 16px 70px;animation:rise .6s both}
.gtop{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-family:var(--display);font-weight:700;font-size:22px}
#gMsg{text-align:center;min-height:24px;margin-bottom:10px}
.arena{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.p0{grid-area:1/1}.p1{grid-area:1/2;justify-self:end}.p2{grid-area:3/2;justify-self:end}.p3{grid-area:3/1}
#board{grid-area:2/1/3/3;position:relative;width:100%;max-width:min(100%,calc(100vh - 250px));justify-self:center;aspect-ratio:1;background:var(--cell);border-radius:22px;box-shadow:var(--shadow);overflow:hidden;border:1px solid var(--line)}
#board .q,#board .cell,#board .qi,#board .dot,#board .ctr{position:absolute}
#board .q{width:40%;height:40%}#board .qi{width:26.667%;height:26.667%;background:var(--cell);border-radius:18%}
#board .dot{width:6.667%;height:6.667%;border-radius:50%}
#board .cell{width:6.667%;height:6.667%;border:1px solid var(--cellb);background:var(--cell);display:grid;place-items:center;font-size:clamp(11px,2.3vw,19px);color:var(--gold)}
#board .ctr{left:40%;top:40%;width:20%;height:20%;}
.pc{position:absolute;z-index:2;width:calc(5.6%*var(--ps,1));height:calc(5.6%*var(--ps,1));margin:calc(2.8%*(1 - var(--ps,1)));transition:left .14s ease,top .14s ease;filter:drop-shadow(0 0 1.2px #000) drop-shadow(0 2px 2px rgba(0,0,0,.4))}
.pc,.pv{--fill:radial-gradient(circle at 50% 44%,rgba(255,255,255,.95) 0 11%,transparent 13%),radial-gradient(circle at 32% 26%,rgba(255,255,255,.75),transparent 42%),var(--c)}
.pc::before,.pv::before{content:"";position:absolute;left:6%;right:6%;top:-12%;bottom:16%;background:var(--fill);clip-path:var(--clip,none);border-radius:var(--br,50%)}
.pc::after,.pv::after{content:"";position:absolute;left:-4%;right:-4%;bottom:-8%;height:38%;border-radius:50%;z-index:-1;background:radial-gradient(ellipse at 50% 30%,color-mix(in srgb,var(--c) 50%,#fff),var(--c) 45%,color-mix(in srgb,var(--c) 55%,#000));box-shadow:0 2px 3px rgba(0,0,0,.55),inset 0 1px 1px rgba(255,255,255,.6)}
.pc.new{animation:pop .55s cubic-bezier(.3,1.6,.5,1) both;animation-delay:calc(var(--n,0)*35ms)}
.pc.hop{animation:hop .13s ease-out}.pc.poof{animation:poof .4s ease-in forwards}
.pc.can{z-index:4;cursor:pointer;animation:pulse .8s ease-in-out infinite;filter:drop-shadow(0 0 3px var(--c)) drop-shadow(0 0 1px #000)}
@keyframes pop{from{transform:scale(0) rotate(-90deg)}}@keyframes hop{50%{transform:translateY(-40%) scale(1.25)}}
@keyframes poof{to{transform:scale(0) rotate(260deg);opacity:0}}@keyframes pulse{50%{transform:scale(1.25)}}
.corner{position:relative;display:flex;align-items:center;gap:10px;flex-wrap:nowrap;padding:8px 12px;border-radius:18px;border:1.5px solid var(--line);background:var(--panel);transition:.3s;min-height:74px}
.corner.on{border-color:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 18%,transparent)}
.corner b{display:flex;align-items:center;gap:6px;font-size:13px;line-height:1.2;max-width:104px}.corner b i{width:12px;height:12px;border-radius:50%;background:var(--c)}
.cd{display:flex;gap:10px}
.corner .die{width:52px;height:52px;padding:8px;border-radius:14px;animation:none;box-shadow:0 3px 0 #d9d3c8,0 8px 14px rgba(0,0,0,.22);transition:opacity .3s,box-shadow .3s}
.corner .die i{width:9px;height:9px}.corner .die.rolling{animation:tumble .6s cubic-bezier(.3,1.3,.5,1)}
.corner .die.idle{opacity:.45}.corner .die.used{opacity:.2}.corner .die.sel{box-shadow:0 0 0 3px var(--gold),0 8px 14px rgba(0,0,0,.22)}
.corner .btn{padding:10px 16px;font-size:14px}
.gwin{position:fixed;inset:0;background:var(--panel);backdrop-filter:blur(8px);display:grid;place-items:center;z-index:20;text-align:center}
.gwin>div{background:var(--panel);padding:36px 44px;border-radius:24px;box-shadow:var(--shadow);border:1px solid var(--line);animation:rise .6s both}.gwin .btn{margin:6px}
.ks{font-size:12px;font-weight:700;color:var(--muted);white-space:nowrap}
.rx{position:absolute;right:10px;top:-16px;font-size:32px;z-index:5;pointer-events:none;animation:rx 1.9s ease-out forwards}
@keyframes rx{0%{transform:scale(0)}15%{transform:scale(1.35)}70%{opacity:1}100%{opacity:0;transform:translateY(-16px)}}
@media(min-width:900px){#game{max-width:calc(var(--gw,760px) + 360px)}.arena{grid-template-columns:160px minmax(0,1fr) 160px;grid-template-rows:1fr 1fr}
 #board{grid-area:1/2/3/3;max-width:min(var(--gw,760px),calc(100vh - 150px))}
 .p0{grid-area:1/1;align-self:start}.p3{grid-area:2/1;align-self:end}.p1{grid-area:1/3;align-self:start}.p2{grid-area:2/3;align-self:end}
 .p0,.p1,.p2,.p3{justify-self:stretch}.corner{flex-direction:column;align-items:flex-start;gap:8px}.corner b{max-width:none}}
@media(max-width:480px){.corner{flex-wrap:wrap;justify-content:center}.ks{flex-basis:100%;text-align:center}}
.corner .die.ready{animation:readyp 1s ease-in-out infinite;cursor:pointer}@keyframes readyp{50%{transform:translateY(-6px) scale(1.08)}}
#board .cb{position:absolute;left:40%;top:40%;width:20%;height:20%;display:grid;place-items:center;font-size:clamp(18px,5vw,38px);pointer-events:none}
.fx{position:absolute;z-index:6;font-size:clamp(20px,5vw,36px);pointer-events:none;animation:fx .9s ease-out forwards;transform:translate(-50%,-50%)}
@keyframes fx{to{transform:translate(-50%,-190%) scale(1.7);opacity:0}}
.conf{position:fixed;top:-20px;width:10px;height:14px;z-index:25;pointer-events:none;animation:fall 2.6s linear forwards}@keyframes fall{to{transform:translateY(110vh) rotate(720deg)}}
@media(max-width:480px){.corner b{display:none}.corner .die{width:42px;height:42px;padding:6px}}
:fullscreen #game{max-width:98vw;padding-top:8px}
.av{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:color-mix(in srgb,var(--c) 22%,var(--panel));border:2px solid var(--c);font-size:18px}
.icon-action{width:42px;height:42px;padding:9px!important;display:grid;place-items:center}.icon-action svg{width:22px;height:22px}
.chat-toggle{position:relative;overflow:visible!important;display:grid;place-items:center;width:42px;height:42px;padding:8px!important}.chat-toggle svg{width:22px;height:22px}
.chat-unread{position:absolute;right:-5px;top:-5px;min-width:18px;height:18px;border-radius:9px;background:#d8374b;color:#fff;font:700 11px/18px var(--body);text-align:center;padding:0 4px;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.game-chat-drawer{position:fixed;right:18px;top:82px;z-index:19;width:min(360px,calc(100vw - 36px));height:min(520px,calc(100dvh - 110px));display:flex;flex-direction:column;gap:12px;background-color:var(--bg);background-image:var(--bgimg,none);color:var(--text);border:1px solid var(--line);border-radius:20px;padding:14px;box-shadow:0 18px 55px rgba(0,0,0,.3);backdrop-filter:blur(22px)}
.game-chat-drawer header{display:flex;align-items:center;justify-content:space-between}.game-chat-drawer .chat-messages{flex:1;height:auto;min-height:0;background:var(--bg);border-radius:14px;padding:10px}.game-chat-drawer .chat-message{background:var(--field);color:var(--text);box-shadow:0 3px 12px rgba(0,0,0,.08)}.game-chat-drawer .chat-message.mine{background:color-mix(in srgb,var(--bluep) 70%,var(--panel))}.chat-error{min-height:0;color:var(--red);font-size:12px}.chat-form button{display:grid;place-items:center;min-width:44px}.chat-form button svg{width:20px;height:20px}
@media(max-width:480px){.game-chat-drawer{left:10px;right:10px;top:auto;bottom:max(10px,env(safe-area-inset-bottom));width:auto;height:min(58dvh,440px);padding:12px;border-radius:22px;background-color:var(--bg);box-shadow:0 20px 70px rgba(0,0,0,.42)}.game-chat-drawer .chat-form input{min-height:44px;font-size:16px}.game-chat-drawer .chat-form button{min-width:48px}}
#board.bt-slate{--cell:#252338;--cellb:#3a3752}#board.bt-cream{--cell:#fbf3e4;--cellb:#e9dcc3}#board.bt-mint{--cell:#effaf5;--cellb:#cfe9de}`;
document.head.appendChild(css);
const S=document.createElement("section");S.id="game";S.className="hidden";
S.innerHTML=`<div class="gtop"><button class="btn ghost icon-action" id="gBack" aria-label="Back to menu" title="Back to menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7M8 12h12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span>Ludo</span><span style="display:flex;gap:8px"><button class="btn ghost chat-toggle" id="gChat" hidden style="padding:8px 12px;font-size:14px" aria-label="Open room chat" title="Room chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.8a2.5 2.5 0 0 1-1-1.7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg><span id="chatUnread" class="chat-unread hidden"></span></button><button class="btn ghost icon-action" id="gFs" aria-label="Toggle fullscreen" title="Toggle fullscreen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span></div>
<p class="hint" id="gMsg"></p><div style="text-align:center;margin-bottom:10px"><button class="btn ghost" id="gPair" hidden style="padding:8px 16px;font-size:14px"></button></div><div class="arena" id="arena"><div id="board"></div></div>
<aside id="gameChatDrawer" class="game-chat-drawer hidden"><header><b>Room chat</b><button id="closeGameChat" class="btn ghost icon-action" type="button" aria-label="Close chat" title="Close chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></button></header><div id="gameChatMessages" class="chat-messages" aria-live="polite"></div><form id="gameChatForm" class="chat-form"><input id="gameChatInput" type="text" maxlength="500" placeholder="Write a message…" autocomplete="off"><button class="btn" type="submit" aria-label="Send message" title="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-5 16-3-6-8-2Zm8 2 4-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button></form><small class="chat-error" role="alert"></small></aside>
<div class="gwin hidden" id="gWin"><div><h2 id="gWinT"></h2><button class="btn" id="gAgain">Play again</button><button class="btn ghost" id="gMenu">Menu</button></div></div>`;
document.body.appendChild(S);
const oneDieBtn=document.createElement("button");oneDieBtn.id="gOneDie";oneDieBtn.className="btn ghost";oneDieBtn.textContent="Use one die only";oneDieBtn.hidden=true;oneDieBtn.style.cssText="padding:8px 16px;font-size:14px;margin:0 6px";q("#gPair").parentElement.appendChild(oneDieBtn);

/* ---------- Rules ---------- */
const partner=(a,b)=>G.team&&a!==b&&a%2===b%2;
const done=s=>G.p[s].every(p=>p===56);
const seatInactive=s=>done(s)&&(!G.team||done((s+2)%4));
const rankKey=s=>G.team?"team-"+(s%2):"seat-"+s;
const rankText=s=>{const i=(G.finishOrder||[]).indexOf(rankKey(s));return i<0?"":" · "+(["1st","2nd","3rd"][i]||`${i+1}th`)};
const isHumanSeat=s=>G.online?s===G.mySeat:(G.humanSeats||[G.mySeat]).includes(s);
const label=s=>{const name=G.online?((s===G.mySeat?"You · ":"")+((G.team&&s!==G.mySeat&&partner(G.mySeat,s))?"Partner":Online.playerName(s))+(G.team?` (Team ${s%2?"B":"A"})`:"")):((s===0?"You":isHumanSeat(s)?"Player "+(s+1):"Bot "+NAMES[s])+(G.team?` (Team ${s%2?"B":"A"})`:""));const i=(G.finishOrder||[]).indexOf(rankKey(s));return name+(i<0?"":" · "+(["1st","2nd","3rd"][i]||`${i+1}th`))};
function enemyAt(o,t,loop,pair){
  if(t<0||(t>50&&!loop))return[];const a=(OFF[o]+t)%52;if(SAFE.has(a))return[];const r=[];
  for(const s of G.seats){if(s===o||partner(s,o))continue;const hit=[];
    G.p[s].forEach((x,i)=>{if(x>=0&&x<56&&(x<=50||G.k[s][i])&&(OFF[s]+x)%52===a)hit.push([s,i])});
    if(G.rules.stack&&hit.length>1&&!pair)continue;r.push(...hit)}
  return r;
}
function one(o,i,d){
  const p=G.p[o][i];
  if(p<0)return d===6?{o,i,t:0,cap:enemyAt(o,0,false,false)}:null;
  if(p===56)return null;
  let t=p+d,loop=false,enterHome=false;
  if(G.k[o][i]){if(G.killed[o]&&p+d>50&&p+d<=56)enterHome=true;else{t=(p+d)%52;loop=true}}
  else if(G.rules.killHome&&!G.killed[o]&&p+d>50){t=(p+d)%52;loop=true}
  else if(t>56)return null;
  return{o,i,t,loop,enterHome,cap:enemyAt(o,t,loop,false)};
}
function moves(seat,d){
  const out=[],owners=G.team&&done(seat)?[(seat+2)%4]:[seat];
  for(const o of owners){const P=G.p[o],ok=i=>G.lock!==o+"-"+i;
    P.forEach((p,i)=>{if(!ok(i))return;const m=one(o,i,d);if(m)out.push(m)});
    if(G.rules.pair&&d%2===0)for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
      if(P[i]>0&&P[i]<=50&&P[i]===P[j]&&!G.k[o][i]&&!G.k[o][j]&&ok(i)&&ok(j)){
        const m=one(o,i,d/2);if(m&&m.t<=50){m.pair=true;m.j=j;m.cap=enemyAt(o,m.t,false,true);out.push(m)}}}}
  return out;
}
function singleDieEligible(seat){if(!G.rules.double||G.dice.length<2)return true;const owners=G.team&&done(seat)?[(seat+2)%4]:[seat];return owners.every(o=>G.p[o].every(p=>p>=51&&p<=56))}
function canPlayOtherDie(seat,m,di,other){const old={p:G.p,k:G.k,killed:G.killed,lock:G.lock};G.p=G.p.map(a=>a.slice());G.k=G.k.map(a=>a.slice());G.killed=G.killed.slice();const arr=G.p[m.o],ids=m.pair?[m.i,m.j]:[m.i],d=G.dice[di];if(arr[m.i]<0)arr[m.i]=0;else for(let n=0;n<(m.pair?d/2:d);n++)ids.forEach(x=>{arr[x]=m.loop?(arr[x]+1)%52:arr[x]+1});if(m.loop)ids.forEach(x=>G.k[m.o][x]=true);if(m.enterHome)ids.forEach(x=>G.k[m.o][x]=false);if(m.cap?.length){m.cap.forEach(([s,i])=>{G.p[s][i]=-1;G.k[s][i]=false});if(!G.killed[m.o]){G.killed[m.o]=true;G.k[m.o].forEach((kk,x)=>{if(kk&&!ids.includes(x)){arr[x]=Math.min(arr[x],50);G.k[m.o][x]=false}})}if(G.rules.stay)G.lock=m.o+"-"+m.i}const ok=moves(seat,G.dice[other]).length>0;G.p=old.p;G.k=old.k;G.killed=old.killed;G.lock=old.lock;return ok}
function legalMoves(seat,di){const ms=moves(seat,G.dice[di]);if(!G.rules.double||G.dice.length<2||singleDieEligible(seat)||G.used.some(Boolean))return ms;const other=1-di;return ms.filter(m=>canPlayOtherDie(seat,m,di,other))}
const availDice=seat=>G.dice.map((d,i)=>i).filter(i=>!G.used[i]&&legalMoves(seat,i).length);
const capNums=seat=>[1,2,3,4,5,6].filter(d=>moves(seat,d).some(m=>m.cap.length));
function dieVal(seat){
  const md=G.rules.dmode;
  if(md==="furious"){if(Math.random()<.65)return 6;const c=capNums(seat);let v=rnd(),n=0;while(c.includes(v)&&n++<3)v=rnd();return v}
  if(md==="builder"){const c=capNums(seat);if(c.length&&Math.random()<.8)return c[Math.floor(Math.random()*c.length)];let v=rnd();if(v===6&&Math.random()<.5)v=rnd();return v}
  return rnd();
}

/* ---------- Board ---------- */
function draw(){
  let h="";
  QO.forEach((o,s)=>{h+=`<div class="q" style="left:${pc(o[0])}%;top:${pc(o[1])}%;background:${COL[s]};opacity:${G.seats.includes(s)?1:.3}"></div><div class="qi" style="left:${pc(o[0]+1)}%;top:${pc(o[1]+1)}%"></div>`;
    BS.forEach(c=>{h+=`<i class="dot" style="left:${pc(o[0]+c[0]-.1)}%;top:${pc(o[1]+c[1]-.1)}%;background:${PAL[s]}"></i>`})});
  PATH.forEach(([x,y],a)=>{const s=OFF.indexOf(a);h+=`<div class="cell" style="left:${pc(x)}%;top:${pc(y)}%;${s>=0?`background:${COL[s]}`:""}">${SAFE.has(a)&&s<0?"&#9733;":s>=0?'<span style="color:#fff">&#9733;</span>':""}</div>`});
  for(let s=0;s<4;s++)for(let k=0;k<5;k++){const[x,y]=HC[s](k);h+=`<div class="cell" style="left:${pc(x)}%;top:${pc(y)}%;background:${COL[s]};opacity:.85"></div>`}
  h+=`<div class="ctr" style="background:conic-gradient(from -45deg,${COL[1]} 0 25%,${COL[2]} 0 50%,${COL[3]} 0 75%,${COL[0]} 0)"></div><span class="cb">&#127922;</span>`;
  const b=q("#board");b.innerHTML=h;G.el=[[],[],[],[]];
  G.seats.forEach(s=>{for(let i=0;i<4;i++){const e=document.createElement("div");e.className="pc new";e.style.setProperty("--c",COL[s]);e.style.setProperty("--n",s*4+i);e.dataset.o=s;e.dataset.i=i;b.appendChild(e);G.el[s][i]=e;setTimeout(()=>e.classList.remove("new"),1500)}});
  const A=q("#arena");A.querySelectorAll(".corner").forEach(e=>e.remove());const area=["1/1","1/2","3/2","3/1"];
  G.seats.forEach(s=>{const c=document.createElement("div");c.className="corner p"+s;c.id="cn"+s;c.style.cssText=`--c:${COL[s]}`;
    c.innerHTML=`<span class="av">${s===G.mySeat?(P().avatar||"🙂"):["","🦊","🐼","🐯"][s]}</span><b>${label(s)}</b><small class="ks" id="ks${s}" title="Kills and times captured"></small><div class="cd"><button class="die red" data-s="${s}" data-k="0" id="gd${s}_0" aria-label="Die 1"></button><button class="die blue" data-s="${s}" data-k="1" id="gd${s}_1" aria-label="Die 2"></button></div>`
      ;A.appendChild(c)});stats();showRanks();
}
function showRanks(){if(!G?.finishOrder)return;G.seats.forEach(s=>{const c=q("#cn"+s);if(!c)return;const i=G.finishOrder.indexOf(rankKey(s));if(i<0)return;let b=c.querySelector(".rank-badge");if(!b){b=document.createElement("span");b.className="rank-badge";b.style.cssText="position:absolute;z-index:8;top:-9px;right:-8px;padding:4px 8px;border-radius:999px;background:linear-gradient(135deg,#fff2a8,#e8a928);color:#352100;font-size:11px;font-weight:900;box-shadow:0 3px 10px #0003;border:1px solid #fff";c.appendChild(b)}b.textContent=["1ST","2ND","3RD"][i]||`${i+1}TH`})}
function stats(){G.stats=G.stats||[0,1,2,3].map(()=>({k:0,d:0}));G.seats.forEach(s=>{const e=q("#ks"+s);if(e)e.textContent=`⚔ ${G.stats[s].k}   ☠ ${G.stats[s].d}`})}
function react(s,em){const c=q("#cn"+s);if(!c)return;const x=document.createElement("span");x.className="rx";x.textContent=em;c.appendChild(x);setTimeout(()=>x.remove(),1950)}
function xy(s,i,p){
  if(p<0)return[QO[s][0]+BS[i][0],QO[s][1]+BS[i][1]];
  if(p<=50||G.k[s][i]){const c=PATH[(OFF[s]+p)%52];return[c[0]+.08,c[1]+.08]}
  if(p<=55){const c=HC[s](p-51);return[c[0]+.08,c[1]+.08]}
  return[6.6+(i%2)*.9,6.6+(i>>1)*.9];
}
function layout(){
  const m={};G.seats.forEach(s=>G.p[s].forEach((p,i)=>{const k=xy(s,i,p);(m[k.join()]=m[k.join()]||[]).push([s,i,k,p])}));
  for(const key in m){const g=m[key];g.forEach(([s,i,k,p],j)=>{const o=p>=0&&p<56?(j-(g.length-1)/2)*.22:0,e=G.el[s][i];
    e.style.left=pc(k[0]+o)+"%";e.style.top=pc(k[1]+o)+"%";e.style.zIndex=2+j})}
}
function paintDice(){
  const cur=G.seats[G.turn];
  G.seats.forEach(s=>[0,1].forEach(k=>{const e=q(`#gd${s}_${k}`),live=s===cur&&G.dice.length,v=live?G.dice[k]:(G.last[s]||[])[k];
    e.style.display=k<(G.rules.double?2:1)?"":"none";paint(e,v||[5,4][k]);
    e.classList.toggle("idle",!live);e.classList.toggle("ready",s===cur&&isHumanSeat(s)&&G.phase==="roll");e.classList.toggle("used",!!live&&!!G.used[k]);
    e.classList.toggle("sel",!!live&&s===cur&&isHumanSeat(s)&&G.phase==="move"&&G.sel===k&&!G.used[k]&&G.dice.length>1)}));
  document.querySelectorAll(".corner").forEach(c=>c.classList.toggle("on",+c.id.slice(2)===cur));
}
const activeSeat=()=>G.seats[G.turn];
const cand=()=>legalMoves(activeSeat(),G.sel).filter(m=>!!m.pair===G.pairMode);
function hl(){
  document.querySelectorAll(".pc.can").forEach(e=>e.classList.remove("can"));const pb=q("#gPair"),seat=activeSeat(),one=q("#gOneDie");
  one.hidden=!(G.phase==="move"&&isHumanSeat(seat)&&G.rules.double&&G.dice.length===2&&!G.used.some(Boolean)&&singleDieEligible(seat)&&availDice(seat).length>1);
  if(G.phase==="move"&&isHumanSeat(seat)){const all=legalMoves(seat,G.sel),hasP=all.some(m=>m.pair);
    if(!hasP)G.pairMode=false;else if(!all.some(m=>!m.pair))G.pairMode=true;
    pb.hidden=!hasP;pb.textContent="Move stack together: "+(G.pairMode?"on":"off");
    cand().forEach(m=>{G.el[m.o][m.i].classList.add("can");if(m.pair)G.el[m.o][m.j].classList.add("can")})}
  else pb.hidden=true;
  paintDice();
}

/* ---------- Flow ---------- */
function startGame(){
  const st=state,online=st.mode==="online"||st.mode==="online-team";
  const team=st.mode==="team"||st.mode==="online-team"||(online&&Online.isTeam()),n=team?4:st.players;
  const seats=online?Online.currentSeats():n===2?[0,2]:n===3?[0,1,2]:[0,1,2,3];
  const humans=online?[Online.localSeat()]:(team?((+st.humans===2&&st.teamHumanLayout==="same"?[0,2]:[0,1,2,3]).slice(0,Math.max(1,Math.min(4,+st.humans||1)))):seats.slice(0,Math.max(1,Math.min(seats.length,+st.humans||1))));
  animationSeq=0;remoteAnimationSeq=0;
  G={online,mySeat:online?Online.localSeat():0,humanSeats:humans,version:0,syncPending:false,seats,team,finishOrder:[],gameId:Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10),rules:{...st.rules,dmode:st.dmode||"normal"},p:[0,1,2,3].map(()=>[-1,-1,-1,-1]),
     k:[0,1,2,3].map(()=>[0,0,0,0].map(()=>false)),killed:[false,false,false,false],last:[],stats:[0,1,2,3].map(()=>({k:0,d:0})),turn:0,dice:[],used:[],sel:0,phase:"busy",bonus:false,lock:null,over:false,pairMode:false};
  q("#home").classList.add("hidden");q("#czOpen")?.classList.add("hidden");S.classList.remove("hidden");q("#gWin").classList.add("hidden");
  G.my=P().my||0;setColors(G.online?0:G.my);window.scrollTo(0,0);draw();applyPrefs();layout();startTurn();
}
function startTurn(){
  const g=G,seat=G.seats[G.turn];if(seatInactive(seat)){next();return}G.dice=[];G.used=[];G.sel=0;G.phase="busy";G.pairMode=false;save();hl();
  if(isHumanSeat(seat)){G.phase="roll";paintDice();setMsg(seat===G.mySeat?"Your turn. Tap a die to roll.":"Pass the device to "+label(seat)+" · tap the die when ready.")}
  else if(G.online){setMsg(label(seat)+" is taking a turn…")}
  else{setMsg(label(seat)+" is playing...");sleep(800).then(()=>{if(g===G&&!g.over)roll()})}
}
async function roll(){
  const g=G;if(!g||g.over)return;g.phase="busy";const seat=g.seats[g.turn],n=g.rules.double?2:1;g.used=[];sfx("roll");if(g.online)Online.broadcastAnimation({kind:"roll",seat}).catch(()=>{});
  [0,1].forEach(k=>{const e=q(`#gd${seat}_${k}`);e.classList.remove("rolling");void e.offsetWidth;e.classList.add("rolling")});
  for(let f=0;f<6;f++){g.dice=Array.from({length:n},rnd);paintDice();await sleep(100);if(g!==G)return}
  g.dice=Array.from({length:n},()=>dieVal(seat));g.last[seat]=[...g.dice];
  if(g.dice.every(d=>d===6))g.bonus=true;
  paintDice();await sleep(250);if(g!==G)return;
  if(!availDice(seat).length){setMsg("No move possible.");await sleep(900);if(g!==G)return}
  next();
}
function onlineSnapshot(){if(!G)return null;const keys=["seats","team","finishOrder","gameId","rules","p","k","killed","last","stats","turn","dice","used","sel","phase","bonus","lock","over","pairMode"];return Object.fromEntries(keys.map(k=>[k,G[k]]))}
function broadcastFrame(kind,extra={}){if(!G?.online||!window.Online?.broadcastAnimation)return;window.Online.broadcastAnimation({kind,seq:++animationSeq,state:onlineSnapshot(),...extra}).catch(()=>{})}
function publishOnline(actorSeat){if(!G?.online||!window.Online)return;const g=G;g.syncPending=true;hl();window.Online.publishGameState(onlineSnapshot(),actorSeat).then(v=>{if(G!==g)return;g.version=v;g.syncPending=false;hl()}).catch(err=>{if(G!==g)return;g.syncPending=false;setMsg("Game sync failed: "+(err.message||"reconnect and try again."));hl()})}
function next(){
  const g=G,seat=G.seats[G.turn];if(seatInactive(seat)){G.bonus=false;G.lock=null;G.turn=(G.turn+1)%G.seats.length;sleep(300).then(()=>{if(g===G&&!g.over)startTurn()});publishOnline(seat);return}
  if(availDice(seat).length){G.phase="move";pick();publishOnline(seat);return}
  G.phase="busy";hl();
  if(G.bonus){G.bonus=false;toast("Bonus turn!");sfx("bonus");sleep(700).then(()=>{if(g===G&&!g.over)startTurn()})}
  else{G.lock=null;G.turn=(G.turn+1)%G.seats.length;sleep(500).then(()=>{if(g===G&&!g.over)startTurn()})}
  publishOnline(seat);
}
function threatChance(owner,t,loop=false){
  if(t<0||t>50||SAFE.has((OFF[owner]+t)%52))return 0;
  const square=(OFF[owner]+t)%52,faces=new Set();
  for(const enemy of G.seats){
    if(enemy===owner||partner(owner,enemy))continue;
    for(let i=0;i<4;i++){
      const p=G.p[enemy][i];if(p<0||p>50)continue;
      for(let d=1;d<=6;d++){
        const m=one(enemy,i,d);
        if(m&&m.t<=50&&(OFF[enemy]+m.t)%52===square)faces.add(d);
      }
    }
  }
  const oneDie=faces.size/6;
  return G.rules.double?1-Math.pow(1-oneDie,2):oneDie;
}
function score(m){
  const from=G.p[m.o][m.i],toOnTrack=m.loop||(m.t>=0&&m.t<=50);
  let value=Math.random()*3;
  if(m.cap.length)value+=58*m.cap.length;
  if(m.t===56&&!m.loop)value+=105;
  if(from<0){
    const active=G.p[m.o].filter(p=>p>=0&&p<56).length;
    value+=34-Math.min(active,4)*4;
  }else if(!m.loop)value+=Math.max(0,m.t-from)*.35;
  if(toOnTrack){
    const risk=threatChance(m.o,m.t,m.loop);
    value-=risk*(m.pair&&G.rules.stack?8:48);
    if(m.t<=50&&SAFE.has((OFF[m.o]+m.t)%52))value+=15;
    if(from>=0&&threatChance(m.o,from)*.9>risk)value+=10;
    if(G.rules.stack&&G.p[m.o].some((p,i)=>i!==m.i&&p===m.t))value+=8;
  }
  if(m.pair)value+=5;
  return value;
}
function pick(){
  const g=G,seat=G.seats[G.turn],av=availDice(seat);
  if(G.online&&seat!==G.mySeat)return;
    if(!isHumanSeat(seat)){let best=null;av.forEach(di=>legalMoves(seat,di).forEach(m=>{const sc=score(m);if(!best||sc>best.sc)best={sc,m,di}}));
    sleep(550).then(()=>{if(g===G&&!g.over)play(seat,best.m,best.di)});return}
  if(!av.includes(G.sel))G.sel=av[0];
  const all=av.flatMap(di=>legalMoves(seat,di).map(m=>[m,di]));
  hl();setMsg((G.team&&done(seat)?"Playing for your partner. ":"")+(seat===G.mySeat?"Tap a glowing piece":label(seat)+": tap a glowing piece")+(av.length>1?", or tap a die to switch.":"."));
  if(all.length===1){
    G.sel=all[0][1];hl();sleep(550).then(()=>{if(g===G&&!g.over&&G.phase==="move")play(seat,all[0][0],all[0][1])})}
}
async function play(seat,m,di){
  const g=G;g.phase="busy";hl();const d=g.dice[di],arr=g.p[m.o],ids=m.pair?[m.i,m.j]:[m.i];
  const hop=x=>{const e=g.el[m.o][x];e.classList.remove("hop");void e.offsetWidth;e.classList.add("hop");sfx("step")};
  if(g.rules.missKill&&isHumanSeat(seat)&&!m.cap.length){
    const ms=moves(seat,d).filter(x=>x.cap.length).sort((a,b)=>g.p[b.o][b.i]-g.p[a.o][a.i])[0];
    if(ms){g.p[ms.o][ms.i]=-1;g.k[ms.o][ms.i]=false;toast("Missed capture! Your piece went back to base.");layout();await sleep(500);if(g!==G)return}}
  if(arr[m.i]<0){arr[m.i]=0;hop(m.i);sfx("enter");layout();broadcastFrame("move",{piece:[m.o,m.i],sound:"enter"});await sleep(280)}
  else for(let s=0;s<(m.pair?d/2:d);s++){ids.forEach(x=>{arr[x]=m.loop?(arr[x]+1)%52:arr[x]+1;hop(x)});layout();ids.forEach(x=>broadcastFrame("move",{piece:[m.o,x],sound:"step"}));await sleep(130);if(g!==G)return}
  if(m.loop)ids.forEach(x=>{g.k[m.o][x]=true});
  if(m.enterHome)ids.forEach(x=>{g.k[m.o][x]=false});
  g.used[di]=true;
  const hit=enemyAt(m.o,m.t,m.loop,m.pair);
  if(hit.length){hit.forEach(([s,i])=>g.el[s][i].classList.add("poof"));if(g.online)broadcastFrame("capture",{victims:hit});toast("Captured!");sfx("kill");if(hit.some(h=>h[0]===g.mySeat))setTimeout(()=>sfx("sad"),450);else if(m.o===g.mySeat)setTimeout(()=>sfx("laugh"),450);hit.forEach(([s,i])=>burst(xy(s,i,g.p[s][i]),"💥"));await sleep(420);if(g!==G)return;
    hit.forEach(([s,i])=>{g.p[s][i]=-1;g.k[s][i]=false;g.el[s][i].classList.remove("poof");g.stats[s].d++});g.stats[m.o].k+=hit.length;stats();
    hit.forEach(([s])=>react(s,"😭"));react(m.o,"😂");
    if(!g.killed[m.o]){g.killed[m.o]=true;g.k[m.o].forEach((kk,x)=>{if(kk&&!ids.includes(x)){arr[x]=Math.min(arr[x],50);g.k[m.o][x]=false}})}
    layout();broadcastFrame("state");if(g.rules.extraKill)g.bonus=true;if(g.rules.stay)g.lock=m.o+"-"+m.i}
  if(m.t===56&&!m.loop&&g.rules.extraHome){g.bonus=true;toast("Home! Bonus turn");sfx("home");burst([6.5,6.5],"⭐")}
  paintDice();broadcastFrame("state");if(checkWin()){publishOnline(G.seats[G.turn]);return}
  await sleep(300);if(g!==G)return;next();
}
function checkWin(){
  G.finishOrder=G.finishOrder||[];
  const groups=G.team?[0,1]:G.seats;
  groups.forEach(g=>{const finished=G.team?(done(g)&&done(g+2)):done(g);const key=G.team?"team-"+g:"seat-"+g;if(finished&&!G.finishOrder.includes(key))G.finishOrder.push(key)});
  if(!G.team&&G.seats.length===2&&G.finishOrder.length===1){const winner=+G.finishOrder[0].slice(5),other=G.seats.find(s=>s!==winner);if(other!==undefined)G.finishOrder.push("seat-"+other)}
  G.seats.forEach(s=>{const b=q("#cn"+s)?.querySelector("b");if(b)b.textContent=label(s)});
  if(G.finishOrder.length<groups.length)return false;
  const winner=+G.finishOrder[0].slice(5);G.over=true;G.gameId=G.gameId||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);sfx("win");const localWon=G.team?winner===G.mySeat%2:winner===G.mySeat;window.dispatchEvent(new CustomEvent("ludo:profile-result",{detail:{gameId:G.gameId,won:localWon}}));try{localStorage.removeItem(SK)}catch(e){}
  confetti();q("#gWinT").textContent="🏆 "+(G.team?(G.online?(winner===G.mySeat%2?"Your team wins!":"The other team wins"):("Team "+(winner?"B":"A")+" wins!")):(G.online?(winner===G.mySeat?"You win!":label(winner)+" wins"):(label(winner)+" wins")));
  q("#gWin").classList.remove("hidden");return true;
}

/* ---------- Save, resume, preferences ---------- */
const SK="ludo_save";
function save(){if(P().autosave===false||!G||G.over)return;try{localStorage.setItem(SK,JSON.stringify({...G,el:undefined}))}catch(e){}}
function cont(){let has=false;try{has=!!localStorage.getItem(SK)}catch(e){}q("#contBtn").hidden=!has}
function resume(){let d;try{d=JSON.parse(localStorage.getItem(SK))}catch(e){}if(!d)return;
  G={...d,mySeat:0,online:false,dice:[],used:[],phase:"busy",over:false};setColors(G.my||0);q("#home").classList.add("hidden");S.classList.remove("hidden");q("#gWin").classList.add("hidden");
  draw();applyPrefs();layout();startTurn()}
function applyPrefs(){const p=P(),b=q("#board");b.className="ps-"+(p.piece||"orb")+" bt-"+(p.btheme||"classic");b.style.setProperty("--ps",(p.psize||100)/100);
  S.style.setProperty("--gw",(p.bsize||760)+"px");snd.on=p.sound!==false;snd.vol=(p.vol==null?60:p.vol)/100}
window.applyPrefs=applyPrefs;
/* ---------- Events ---------- */
q("#arena").onclick=e=>{
  if(!G||G.over||G.syncPending)return;
  const dd=e.target.closest(".die");
  const seat=activeSeat();
  if(G.online&&seat!==G.mySeat)return;
  if(dd){if(+dd.dataset.s!==seat||!isHumanSeat(seat))return;const k=+dd.dataset.k;if(G.phase==="roll")return roll();
    if(G.phase==="move"&&availDice(seat).includes(k)){G.sel=k;hl()}return}
      const t=e.target.closest(".pc.can");if(!t||G.phase!=="move"||!isHumanSeat(seat))return;
  const i=+t.dataset.i,m=cand().find(x=>x.o==t.dataset.o&&(x.i===i||x.j===i));if(m)play(seat,m,G.sel);
};
const menu=()=>{if(G?.online){S.classList.add("hidden");q("#gWin").classList.add("hidden");Online.showLobby();return}G=null;cont();S.classList.add("hidden");q("#gWin").classList.add("hidden");q("#czOpen")?.classList.remove("hidden");q("#home").classList.remove("hidden")};
q("#gBack").onclick=menu;q("#gMenu").onclick=menu;q("#gAgain").onclick=()=>G?.online?toast("Create a new online room to play again."):startGame();
q("#gPair").onclick=()=>{if(G&&!G.over&&!G.syncPending){G.pairMode=!G.pairMode;hl()}};q("#gOneDie").onclick=()=>{if(!G||G.phase!=="move"||G.syncPending)return;const av=availDice(activeSeat());if(!av.length)return;if(!av.includes(G.sel))G.sel=av[0];G.used=G.used.map((u,i)=>u||i!==G.sel);hl();setMsg("One die selected. Move a highlighted piece.")};q("#gChat").onclick=()=>{q("#gameChatDrawer").classList.toggle("hidden");if(!q("#gameChatDrawer").classList.contains("hidden")&&window.markChatRead)window.markChatRead()};q("#closeGameChat").onclick=()=>q("#gameChatDrawer").classList.add("hidden");q("#contBtn").onclick=resume;q("#gFs").onclick=()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()};
window.playRemoteRoll=(seat)=>{if(!G?.online||seat===G.mySeat||G.seats[G.turn]!==seat)return;sfx("roll");[0,1].forEach(k=>{const e=q(`#gd${seat}_${k}`);if(!e)return;e.classList.remove("rolling");void e.offsetWidth;e.classList.add("rolling")});let n=0;const timer=setInterval(()=>{if(!G?.online||G.seats[G.turn]!==seat||n++>6){clearInterval(timer);return}[0,1].forEach(k=>{const e=q(`#gd${seat}_${k}`);if(e&&k<(G.rules.double?2:1))paint(e,rnd())})},85);setTimeout(()=>[0,1].forEach(k=>q(`#gd${seat}_${k}`)?.classList.remove("rolling")),760)};
window.applyRemoteAnimation=(frame)=>{if(!G?.online||!frame?.state||frame.seq<=remoteAnimationSeq)return;const actor=frame.state.seats[frame.state.turn];if(actor===G.mySeat)return;remoteAnimationSeq=frame.seq;const localSeat=G.mySeat,localColor=G.my,els=G.el,version=G.version;G={...frame.state,online:true,mySeat:localSeat,my:localColor,el:els,version,syncPending:false};G.seats.forEach(seat=>G.el[seat]?.forEach(e=>e.classList.remove("poof")));layout();if(frame.piece){const e=G.el[frame.piece[0]]?.[frame.piece[1]];if(e){e.classList.remove("hop");void e.offsetWidth;e.classList.add("hop")}if(frame.sound)sfx(frame.sound)}if(frame.kind==="capture"&&frame.victims)frame.victims.forEach(([seat,piece])=>{const e=G.el[seat]?.[piece];if(e)e.classList.add("poof");burst(xy(seat,piece,G.p[seat][piece]),"💥")});paintDice();hl()};
window.applyOnlineSnapshot=(data,version)=>{if(!G?.online||!data)return;if(version<=G.version)return;const localSeat=G.mySeat,localColor=G.my;G={...data,online:true,mySeat:localSeat,my:localColor,version,syncPending:false};draw();layout();if(G.over){checkWin();return}if(G.seats[G.turn]===G.mySeat){if(G.phase==="busy")setTimeout(()=>{if(G&&G.online&&G.phase==="busy"&&G.seats[G.turn]===G.mySeat)startTurn()},450);else if(G.phase==="move")pick();else if(G.phase==="roll"){hl();setMsg("Your turn. Tap a die to roll.")}}else{hl();setMsg(label(G.seats[G.turn])+" is playing…")}};
window.showExistingOnlineGame=()=>{if(G?.online){q("#home").classList.add("hidden");q("#czOpen")?.classList.add("hidden");document.querySelector("#onlinePanel").classList.add("hidden");q("#gChat").hidden=false;S.classList.remove("hidden");layout();hl()}};
cont();applyPrefs();window.startGame=startGame;
})();

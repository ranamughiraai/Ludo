/* Preferences, Customize box (themes, board, pieces, sound, autosave) and dice-mode picker */
(()=>{
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
let st={};try{st=JSON.parse(get("ludo_prefs"))||{}}catch(e){}
const PR=window.PR={piece:"orb",btheme:"classic",my:0,psize:100,bsize:760,sound:true,vol:60,soundPack:"classic",soundDice:true,soundMove:true,soundCapture:true,soundCelebration:true,autosave:true,avatar:"🙂",notifications:false,dmode:"normal",...st};
const commit=()=>{put("ludo_prefs",JSON.stringify(PR));window.applyPrefs&&window.applyPrefs()};
const THEMES=[["light","#f7f5f1","#c8374b"],["royal","#1d5bd0","#ffc62b"],["royal3d","#0b2d78","#ff9d1c"],["dark","#14121f","#e0b862"],["aurora","#c9b3ff","#ff8fc2"],["sunset","#ffb08a","#c2185b"]];
const BOARDS=[["classic","Classic"],["slate","Slate"],["cream","Cream"],["mint","Mint"]];
const COLS=[["#c8374b","Red"],["#d9a441","Amber"],["#1f9d7a","Green"],["#2f6fde","Blue"]];
const SHAPES=[["orb","Orb"],["ring","Ring"],["diamond","Diamond"],["star","Star"],["hex","Hexagon"],["heart","Heart"],["shield","Shield"]];
const AVATARS=["🙂","😎","🦁","🐯","🦊","🐼","🐸","🦄"];
if(AVATARS.includes(window.LudoProfileAvatar)){PR.avatar=window.LudoProfileAvatar;commit()}
const B=(g,v,inner,cls="")=>`<button data-g="${g}" data-v="${v}" class="${cls}" aria-pressed="false">${inner}</button>`;
const box=document.createElement("div");box.id="cz";box.className="gwin hidden";
box.innerHTML=`<div class="czbox"><h2 style="margin-bottom:6px">Customize</h2>
<h3>App theme</h3><div class="seg">${THEMES.map(([n,a,b])=>B("theme",n,`<i class="tdot" style="background:linear-gradient(135deg,${a} 50%,${b} 50%)"></i>${({royal3d:"Royal 3D",light:"Classic"})[n]||n[0].toUpperCase()+n.slice(1)}`)).join("")}</div>
<h3>Board</h3><div class="seg">${BOARDS.map(([n,l])=>B("btheme",n,l)).join("")}</div>
<h3>Your colour <small>(next game)</small></h3><div class="seg">${COLS.map(([c,l],i)=>B("my",i,`<i class="tdot" style="background:${c}"></i>${l}`)).join("")}</div>
<h3>Piece shape</h3><div class="seg pieces">${SHAPES.map(([n,l])=>B("piece",n,`<i class="pv" style="--c:#c8374b"></i>${l}`,"ps-"+n)).join("")}</div>
<h3>Piece size</h3><input type="range" min="70" max="130" data-r="psize">
<h3>Board size</h3><input type="range" min="440" max="1000" step="20" data-r="bsize">
<h3>Profile name</h3><label class="profile-label">Display name<input id="profileName" type="text" minlength="3" maxlength="16" placeholder="3–16 letters, numbers or underscores"></label><button class="btn" id="saveProfile" type="button">Save profile</button><small id="profileMsg" class="hint" role="status"></small>
<h3>Avatar</h3><div class="seg avatars">${AVATARS.map(a=>B("avatar",a,a)).join("")}</div><label class="profile-label" style="margin-top:10px">Or upload a profile picture<input id="avatarUpload" type="file" accept="image/png,image/jpeg,image/webp"></label><small class="hint">Image is cropped to a small square before saving.</small>
<h3>Chat notifications</h3><div class="czrow"><button class="sw" role="switch" data-t="notifications" aria-label="Chat notifications"></button><small>Show a badge in game and desktop alerts when the page is in the background.</small></div><small id="notifStatus" class="hint" role="status"></small>
<h3>Sound</h3><div class="czrow"><button class="sw" role="switch" data-t="sound" aria-label="Sound"></button><input type="range" min="0" max="100" data-r="vol"></div><label>Sound style<select id="soundPack"><option value="classic">Classic</option><option value="soft">Soft</option><option value="arcade">Arcade</option></select></label><h4>Effect controls</h4><div class="czrow"><button class="sw" role="switch" data-t="soundDice" aria-label="Dice sounds"></button><small>Dice rolls</small></div><div class="czrow"><button class="sw" role="switch" data-t="soundMove" aria-label="Movement sounds"></button><small>Piece movement</small></div><div class="czrow"><button class="sw" role="switch" data-t="soundCapture" aria-label="Capture sounds"></button><small>Captures and reactions</small></div><div class="czrow"><button class="sw" role="switch" data-t="soundCelebration" aria-label="Celebration sounds"></button><small>Bonuses, home and wins</small></div>
<h3>Auto-save game</h3><div class="czrow"><button class="sw" role="switch" data-t="autosave" aria-label="Auto-save"></button><small>Resume from the menu with Continue game.</small></div>
<button class="btn" id="czClose" style="margin-top:22px;width:100%">Done</button></div>`;
document.body.appendChild(box);
const czStyle=document.createElement("style");czStyle.textContent="#cz.gwin{padding:14px;overflow-y:auto;padding-top:max(14px,env(safe-area-inset-top));padding-bottom:max(14px,env(safe-area-inset-bottom))}#cz.gwin>.czbox{width:min(720px,100%);max-height:calc(100dvh - 28px);overflow-y:auto;overscroll-behavior:contain;padding:clamp(18px,4vw,36px);text-align:left;border-radius:20px}#cz .seg{flex-wrap:wrap;gap:8px}#cz h3{margin-top:18px}";document.head.appendChild(czStyle);
const open=document.createElement("button");open.id="czOpen";open.className="btn ghost profile-trigger";open.setAttribute("aria-label","Customize");open.title="Customize";open.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm0-6 1.1 2.2a7.8 7.8 0 0 1 1.8.7l2.4-.6 1.7 1.7-.6 2.4c.3.6.6 1.2.7 1.8l2.2 1.1v2.4l-2.2 1.1a7.8 7.8 0 0 1-.7 1.8l.6 2.4-1.7 1.7-2.4-.6a7.8 7.8 0 0 1-1.8.7L12 23l-1.1-2.2a7.8 7.8 0 0 1-1.8-.7l-2.4.6L5 19l.6-2.4a7.8 7.8 0 0 1-.7-1.8L2.7 13.7v-2.4l2.2-1.1a7.8 7.8 0 0 1 .7-1.8L5 6l1.7-1.7 2.4.6c.6-.3 1.2-.6 1.8-.7Z" transform="translate(-.7,-.7) scale(1.06)" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';document.body.appendChild(open);
async function saveProfile(){
  const input=box.querySelector("#profileName"),msg=box.querySelector("#profileMsg"),name=input.value.trim();
  msg.className="hint";
  if(!/^[A-Za-z0-9_]{3,16}$/.test(name)){msg.textContent="Use 3–16 letters, numbers or underscores.";return}
  const oldName=window.LudoProfileName||PR.username||"",oldAvatar=window.LudoProfileAvatar||"🙂";
  const {data,error}=sb?await sb.auth.getUser():{data:{user:null},error:null};
  if(error){msg.textContent=error.message;return}
  if(data.user){
    const {data:updated,error:authError}=await sb.auth.updateUser({data:{username:name,avatar:PR.avatar}});
    if(authError){msg.textContent=authError.message;return}
    const {error:profileError}=await sb.rpc("ludo_update_profile_name",{p_username:name});
    if(profileError){
      await sb.auth.updateUser({data:{username:oldName||data.user.email?.split("@")[0]||"Player",avatar:oldAvatar}});
      msg.textContent=profileError.message.includes("duplicate key")?"That username is already taken.":profileError.message;return
    }
    window.LudoAuthUser=updated.user;
  }
  PR.username=name;window.LudoProfileName=name;window.LudoProfileAvatar=PR.avatar;
  commit();if(window.updateProfileBadge)window.updateProfileBadge();
  if(window.Online?.profileUpdated)await window.Online.profileUpdated(name);
  msg.className="hint ok";msg.textContent="Profile updated.";paint();
}
function paint(){
  box.querySelectorAll("[data-g]").forEach(b=>{const g=b.dataset.g,v=b.dataset.v,cur=g==="theme"?document.documentElement.dataset.theme:PR[g];b.setAttribute("aria-pressed",String(cur)===v)});
  box.querySelectorAll("[data-t]").forEach(b=>b.setAttribute("aria-checked",!!PR[b.dataset.t]));
  box.querySelectorAll("[data-r]").forEach(r=>r.value=PR[r.dataset.r]);
  const pack=box.querySelector("#soundPack");if(pack)pack.value=PR.soundPack||"classic";
  const name=box.querySelector("#profileName");if(name)name.value=window.LudoProfileName||PR.username||"";
}
box.onclick=async e=>{
  if(e.target===box||e.target.id==="czClose"){box.classList.add("hidden");return}
  if(e.target.closest("#saveProfile")){await saveProfile();return}
  const t=e.target.closest("[data-t]");if(t){
    const key=t.dataset.t;
    if(key==="notifications"&&!PR.notifications){
      const status=box.querySelector("#notifStatus");
      if(!("Notification" in window)){status.textContent="Desktop notifications are not supported by this browser.";return}
      const permission=await Notification.requestPermission();
      PR.notifications=permission==="granted";
      status.textContent=PR.notifications?"Desktop chat alerts enabled.":permission==="denied"?"Allow notifications in your browser settings to enable desktop alerts.":"Desktop alerts were not enabled.";
    }else PR[key]=!PR[key];
    commit();paint();return
  }
  const b=e.target.closest("[data-g]");if(!b)return;const g=b.dataset.g,v=b.dataset.v;
  if(g==="theme"){document.documentElement.dataset.theme=v;put("theme",v)}else PR[g]=["my"].includes(g)?+v:v;
  commit();paint();if(g==="avatar"){window.LudoProfileAvatar=PR.avatar;if(window.updateProfileBadge)window.updateProfileBadge()}
};
box.oninput=e=>{const r=e.target.closest("[data-r]");if(r){PR[r.dataset.r]=+r.value;commit()}};
box.onchange=async e=>{
  if(e.target.id==="soundPack"){PR.soundPack=e.target.value;commit();return}
  if(e.target.id==="avatarUpload"){
    const file=e.target.files?.[0];if(!file)return;
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)){e.target.value="";return}
    try{
      const bitmap=await createImageBitmap(file),side=Math.min(bitmap.width,bitmap.height),sx=(bitmap.width-side)/2,sy=(bitmap.height-side)/2,canvas=document.createElement("canvas");canvas.width=160;canvas.height=160;
      canvas.getContext("2d").drawImage(bitmap,sx,sy,side,side,0,0,160,160);bitmap.close();
      PR.avatar=canvas.toDataURL("image/jpeg",.82);window.LudoProfileAvatar=PR.avatar;commit();if(window.updateProfileBadge)window.updateProfileBadge();
      const msg=box.querySelector("#profileMsg");msg.className="hint ok";msg.textContent="Picture selected. Save profile to sync it to your account.";
      e.target.value="";
    }catch(err){const msg=box.querySelector("#profileMsg");msg.textContent="Could not read that image. Try a PNG, JPG or WebP file."}
  }
};
open.onclick=()=>{const opening=box.classList.contains("hidden");if(opening){paint();box.querySelector("#notifStatus").textContent="";box.classList.remove("hidden")}else box.classList.add("hidden")};
document.documentElement.dataset.theme=get("theme")||"light";
/* dice mode (lives in the game menu) */
const D=document.getElementById("dmode"),H=document.getElementById("dhint"),DH={normal:"Fair dice.",furious:"Sixes come up much more, and numbers that capture come up less.",builder:"Numbers that capture come up more, and sixes are rarer."};
function setD(d){PR.dmode=d;state.dmode=d;commit();D.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.d===d));H.textContent=DH[d]}
D.onclick=e=>{const b=e.target.closest("button");if(b)setD(b.dataset.d)};
setD(PR.dmode);paint();window.applyPrefs&&window.applyPrefs();
})();

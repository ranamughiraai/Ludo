(()=> {
let room=null,players=[],user=null,seat=null,channel=null,globalChannel=null,version=0,started=false,unread=0,pendingInvite=null,presenceRetries=0;
const q=s=>document.querySelector(s),panel=q("#onlinePanel");
const invitePopup=q("#inviteIncoming");invitePopup.classList.add("invite-popover");document.body.appendChild(invitePopup);
const show=(text,ok=false)=>{const e=q("#onlineNotice");e.textContent=text;e.className="msg"+(ok?" ok":"");};
const esc=(s)=>String(s??"");
function closeChannel(){if(channel)sb.removeChannel(channel);channel=null}
function username(){return user?.user_metadata?.username||user?.email?.split("@")[0]||"Player"}
async function ensureOnlineUser(){
 if(!sb)throw new Error("Online play is not connected to Supabase.");
 if(user?.id&&window.LudoAccessToken)return user;
 if(window.LudoAuthUser?.id&&window.LudoAccessToken){user=window.LudoAuthUser;startGlobalPresence();return user}
 const {data,error}=await bounded(sb.auth.getSession(),18000,"Could not restore your login session. Please log in again.");
 if(error)throw error;
 user=data.session?.user||null;
 window.LudoAuthUser=user;
 window.LudoAccessToken=data.session?.access_token||"";
 if(user)startGlobalPresence();
 if(user&&!window.LudoAccessToken)throw new Error("Your login token is missing. Please log out and log in again.");
 return user;
}
function bounded(promise,ms,message){
 let timer;
 return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms)})]).finally(()=>clearTimeout(timer));
}
async function roomRpc(name,args,timeoutMs=20000){
 const token=window.LudoAccessToken;
 if(!token)throw new Error("Your login token is missing. Please log in again.");
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{
  const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+encodeURIComponent(name),{
   method:"POST",mode:"cors",cache:"no-store",signal:controller.signal,
   headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},
   body:JSON.stringify(args)
  });
  const raw=await response.text();let data=null;
  try{data=raw?JSON.parse(raw):null}catch(e){data=raw}
  if(!response.ok)throw new Error(data?.message||data?.details||("Supabase returned HTTP "+response.status+"."));
  return data;
 }catch(error){
  if(controller.signal.aborted)throw new Error("Supabase did not answer within "+Math.round(timeoutMs/1000)+" seconds. Check the phone connection and try again.");
  if(error instanceof TypeError)throw new Error("The phone could not reach the Supabase API. Check mobile data/Wi-Fi or browser network access.");
  throw error;
 }finally{clearTimeout(timer)}
}
function localSeat(){return seat??0}
function playerName(s){return players.find(p=>+p.seat===+s)?.username||("Player "+(s+1))}
function isTeam(){return !!room?.is_team}
function currentSeats(){return room?.player_limit===2?[0,2]:room?.player_limit===3?[0,1,2]:[0,1,2,3]}
function togglePanel(on){panel.classList.toggle("hidden",!on);q("#home").classList.toggle("hidden",on);q("#game").classList.add("hidden");q("#czOpen")?.classList.toggle("hidden",on);if(q("#gChat"))q("#gChat").hidden=on||!room||room.status!=="playing"}
function renderSetup(){
 window.renderOnlineSetup?.();
 const team=state.mode==="online-team";
 const format=team?"2 vs 2 teams":"Free for all · "+state.players+" players";
 const dice=state.rules.double?"two dice per turn":"one die per turn";
 const extras=Object.entries(state.rules).filter(([id,on])=>on&&id!=="double").map(([id])=>id).join(", ");
 q("#onlineSetupSummary").textContent=format+" · "+dice+(extras?" · Rules: "+extras:"");
}
function startGlobalPresence(){
 if(!user||globalChannel)return;
 globalChannel=sb.channel("apna-ludo-presence",{config:{presence:{key:user.id},broadcast:{self:false}}})
  .on("presence",{event:"sync"},renderOnlinePeople)
  .on("broadcast",{event:"invite"},({payload})=>{if(payload?.to!==user.id)return;pendingInvite=payload;q("#inviteText").textContent=payload.fromName+" invited you to room "+payload.roomCode+".";q("#inviteIncoming").classList.remove("hidden");if("Notification"in window&&Notification.permission==="granted"){const note=new Notification("Apna Ludo game request",{body:payload.fromName+" invited you to play. Room "+payload.roomCode});note.onclick=()=>{window.focus();note.close()}}})
  .subscribe((status,err)=>{
   if(status==="SUBSCRIBED"){
    presenceRetries=0;
    globalChannel.track({user_id:user.id,username:username(),avatar:user.user_metadata?.avatar||""}).then(result=>{if(result!=="ok"&& !panel.classList.contains("hidden"))show("Could not publish your online status ("+result+").")}).catch(error=>{if(!panel.classList.contains("hidden"))show(error?.message||"Could not publish your online status.")})
   }else if(["TIMED_OUT","CHANNEL_ERROR"].includes(status)){
    window.setOnlinePlayerCount?.(0);if(user&&!panel.classList.contains("hidden"))show("Live player connection failed: "+(err?.message||status)+". Check your mobile data or Wi-Fi and retry.");
    const failed=globalChannel;globalChannel=null;
    if(failed&&presenceRetries<3){const wait=1000*Math.pow(2,presenceRetries++);setTimeout(()=>sb.removeChannel(failed).then(()=>{if(user&&!globalChannel)startGlobalPresence()}),wait)}
   }
  });
}
function renderOnlinePeople(){
 const host=q("#onlinePeople"),all=globalChannel?.presenceState?.()||{},seen=new Set(),items=[];
 Object.values(all).flat().forEach(p=>{if(!p.user_id||p.user_id===user?.id||seen.has(p.user_id))return;seen.add(p.user_id);items.push(p)});
 q("#onlinePeopleCount").textContent=items.length+" online";
 window.setOnlinePlayerCount?.(items.length);
 if(!host)return;host.replaceChildren();
 items.forEach(p=>{const li=document.createElement("li");li.className="online-people-row";const label=document.createElement("span");label.textContent=(p.avatar?p.avatar+" ":"")+p.username;const online=document.createElement("small");online.className="online-presence";online.textContent="Online";li.append(label,online);if(globalChannel){const invite=document.createElement("button");invite.className="btn ghost";invite.type="button";invite.textContent=room?.status==="waiting"?"Invite":"Request";invite.onclick=async()=>{const targetId=p.user_id;invite.disabled=true;invite.textContent="Sending…";try{if(room?.status==="playing"){show("Finish your current game before sending a new request.");return}if(room?.status!=="waiting"){const created=await create();if(!created||room?.status!=="waiting")return}const result=await bounded(globalChannel.send({type:"broadcast",event:"invite",payload:{to:targetId,roomCode:room.code,fromName:username(),fromAvatar:user?.user_metadata?.avatar||""}}),12000,"Request could not be sent. Check the live connection and try again.");if(result?.error)throw result.error;if(typeof result==="string"&&result!=="ok")throw new Error("Live request channel returned "+result+".");show("Game request sent to "+(p.username||"player")+".",true)}catch(error){show(error?.message||"Could not send the game request.")}finally{if(invite.isConnected){invite.disabled=false;invite.textContent=room?.status==="waiting"?"Invite":"Request"}}};li.appendChild(invite)}host.appendChild(li)});
 if(!items.length){const li=document.createElement("li");li.textContent="No other players online right now.";host.appendChild(li)}
}
async function open(mode){
 if(mode)state.mode=mode;renderSetup();togglePanel(true);
 q("#onlineLobby").classList.add("hidden");q("#onlineResumeChoice").classList.add("hidden");q("#createJoin").classList.remove("hidden");
 q("#createJoin").classList.remove("invite-join-only");q("#onlineCreateRoomCard").classList.remove("hidden");q("#onlineJoinRoomCard").classList.remove("hidden");q("#onlinePeopleBox").classList.remove("hidden");q("#savedRoomBtn").classList.add("hidden");show("Connecting to online play…");
 if(!sb){show("Online play needs your Supabase connection.");return}
 try{
  const current=await ensureOnlineUser();
  if(!current){show("Your login session is missing. Log in again, then reopen online play.");return}
  startGlobalPresence();const saved=localStorage.getItem("ludo_room_id");
  q("#savedRoomBtn").classList.toggle("hidden",!saved);show("");
 }catch(error){show(error?.message||"Could not connect. Check your connection and try again.")}
}
async function create(){
  const button=q("#createRoomBtn");
  if(button){button.disabled=true;button.textContent="Creating…"}
  show("Checking login and creating room…");
  try{
    const current=await ensureOnlineUser();
    if(!current)throw new Error("Please log in again before creating an online room.");
    const team=state.mode==="online-team",limit=team?4:+state.players;
    const settings={rules:{...state.rules},diceMode:state.dmode||"normal"};
    const raw=await roomRpc("ludo_create_room",{p_player_limit:limit,p_is_team:team,p_settings:settings},20000);
    const result=Array.isArray(raw)?raw[0]:raw;
    const roomId=result?.room_id||result?.roomId||result?.id;
    const seatNo=result?.seat??result?.player_seat??result?.playerSeat;
    if(!roomId||seatNo==null)throw new Error("The room service returned incomplete details. Response fields: "+Object.keys(result||{}).join(", "));
    const ready=await bounded(setRoom(roomId,seatNo),20000,"Room was created, but its details are taking too long to load. Reopen online play and reconnect.");
    if(!ready)throw new Error("Room was created, but could not be opened. Reopen online play and reconnect.");
    return true;
  }catch(error){show(error?.message||"Could not create the room. Try again.");return false}
  finally{if(button){button.disabled=false;button.textContent="Create room"}}
}
async function join(){
  const code=q("#joinCode").value.trim().toUpperCase();
  if(!/^[A-F0-9]{6}$/.test(code)){show("Enter the six-character room code.");return false}
  const button=q("#joinRoomBtn");if(button){button.disabled=true;button.textContent="Joining…"}
  show("Checking login and joining room…");
  try{
    const current=await ensureOnlineUser();
    if(!current)throw new Error("Please log in again before joining this room.");
    const result=await (async()=>{
      const data=await roomRpc("ludo_join_room",{p_code:code},20000);
      if(!data?.room_id||data.seat==null)throw new Error("The room did not return a valid player seat. Ask for a fresh invite.");
      const ready=await bounded(setRoom(data.room_id,data.seat),20000,"Room was accepted, but its details did not load. Try again.");
      if(!ready)throw new Error("Joined the room, but could not load its details. Reopen online play and reconnect.");
      return true;
    })();
    return !!result;
  }catch(error){show(error?.message||"Could not join the room. Try again.");return false}
  finally{if(button){button.disabled=false;button.textContent="Join room"}}
}
async function restore(id,prompt=false){
  show("Reconnecting to saved room…");
  const {data,error}=await sb.from("ludo_rooms").select("id").eq("id",id).maybeSingle();
  if(error){show(error.message);return}
  if(!data){show("Saved room was not found. Create or join a room.");return}
  const p=await sb.from("ludo_room_players").select("seat").eq("room_id",id).eq("user_id",user.id).maybeSingle();
  if(p.error){show(p.error.message);return}
  if(p.data)await setRoom(id,p.data.seat,prompt);else show("You are no longer seated in that room. Create or join a room.");
}
async function setRoom(id,mySeat,promptResume=false){
  closeChannel();seat=+mySeat;localStorage.setItem("ludo_room_id",id);
  const {data,error}=await sb.from("ludo_rooms").select("*").eq("id",id).single();
  if(error){show(error.message);return false} room=data;
  await loadRoom(); q("#onlineLobby").classList.remove("hidden"); q("#createJoin").classList.add("hidden"); q("#onlineResumeChoice").classList.add("hidden");
  show("Room ready. Share the code with your opponent.",true);
  channel=sb.channel("ludo-room-"+id,{config:{presence:{key:user.id}}})
    .on("postgres_changes",{event:"*",schema:"public",table:"ludo_room_players",filter:"room_id=eq."+id},()=>loadRoom())
    .on("postgres_changes",{event:"*",schema:"public",table:"ludo_rooms",filter:"id=eq."+id},()=>refreshRoom())
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"ludo_room_messages",filter:"room_id=eq."+id},payload=>appendMessage(payload.new,true))
    .on("postgres_changes",{event:"*",schema:"public",table:"ludo_room_state",filter:"room_id=eq."+id},payload=>receiveState(payload.new))
    .on("presence",{event:"sync"},()=>renderPlayers())
    .on("broadcast",{event:"game_animation"},({payload})=>{if(!payload)return;if(payload.kind==="roll"){if(window.playRemoteRoll)window.playRemoteRoll(payload.seat)}else if(window.applyRemoteAnimation)window.applyRemoteAnimation(payload)});
  channel.subscribe(async(status,err)=>{if(status==="SUBSCRIBED"){try{await channel.track({user_id:user.id,seat,username:username()});await loadMessages()}catch(error){show(error?.message||"Connected to the room, but chat could not be loaded.")}}else if(["TIMED_OUT","CHANNEL_ERROR"].includes(status)){show("Room live connection failed: "+(err?.message||status)+". Check mobile data or Wi-Fi and reconnect.")}});
  renderRoom();renderOnlinePeople();
  if(room.status==="playing"){
    const saved=await sb.from("ludo_room_state").select("version,game_state").eq("room_id",room.id).maybeSingle();
    if(promptResume){q("#onlineLobby").classList.add("hidden");q("#onlineResumeChoice").classList.remove("hidden");q("#resumeOnlineBtn").onclick=()=>{q("#onlineResumeChoice").classList.add("hidden");q("#onlineLobby").classList.remove("hidden");enterGame();if(saved.data)receiveState(saved.data)}}
    else{enterGame();if(saved.data)receiveState(saved.data)}
  }
  return true;
}
async function loadRoom(){
  if(!room)return;
  const {data,error}=await sb.from("ludo_room_players").select("*").eq("room_id",room.id).order("seat");
  if(!error){players=data||[];const me=players.find(p=>p.user_id===user.id);if(me)seat=+me.seat}
  renderRoom();
}
async function refreshRoom(){
  if(!room)return;
  const {data,error}=await sb.from("ludo_rooms").select("*").eq("id",room.id).single();
  if(!error){room=data;renderRoom();if(room.status==="playing")enterGame()}
}
function renderPlayers(){
  const host=room?.host_user_id===user?.id;
  q("#roomCode").textContent=room?.code||"——";
  q("#roomMeta").textContent=room?room.is_team?"2 vs 2 teams · Double dice":"Standard online · "+room.player_limit+" players":"";
  const ul=q("#roomPlayers");ul.replaceChildren();
  const presence=channel?.presenceState?.()||{};
  const onlineIds=new Set(Object.values(presence).flat().map(p=>p.user_id));
  for(const p of players){
    const li=document.createElement("li"),left=document.createElement("span"),right=document.createElement("span");
    left.textContent=(+p.seat===seat?"You · ":"")+p.username+(p.user_id===room?.host_user_id?" · Host":"");
    right.textContent=onlineIds.has(p.user_id)?"Online":p.is_ready?"Ready":"Waiting";
    li.append(left,right);ul.appendChild(li);
  }
  q("#readyBtn").textContent=players.find(p=>p.user_id===user?.id)?.is_ready?"Not ready":"Ready";
  q("#readyBtn").disabled=room?.status!=="waiting";
  q("#startOnlineBtn").hidden=!host||room?.status!=="waiting";
  q("#startOnlineBtn").disabled=false;
  q("#returnOnlineGame").hidden=room?.status!=="playing"||!started;
  q("#leaveRoomBtn").textContent=room?.status==="playing"?"Disconnect":"Leave room";renderOnlinePeople();
}
function renderRoom(){
  renderPlayers();
  if(!room){q("#roomStatus").textContent="";return}
  if(room.status==="playing"){q("#roomStatus").textContent="Game is in progress.";return}
  if(room.status!=="waiting"){q("#roomStatus").textContent="Room closed.";return}
  const ready=players.filter(p=>p.is_ready).length,host=room.host_user_id===user?.id;
  if(players.length<room.player_limit)q("#roomStatus").textContent="Waiting for players · "+players.length+"/"+room.player_limit+" joined";
  else if(ready<players.length)q("#roomStatus").textContent="Waiting for "+(players.length-ready)+" player(s) to tap Ready";
  else q("#roomStatus").textContent=host?"All ready · You can start the game":"All ready · Waiting for the host";
}
async function toggleReady(){
  const p=players.find(x=>x.user_id===user.id);if(!p)return;
  const {error}=await sb.rpc("ludo_set_ready",{p_room_id:room.id,p_ready:!p.is_ready});
  if(error)show(error.message);
}
async function startRoom(){
  if(!room||room.status!=="waiting"){show("This room is not waiting to start.");return}
  if(players.length!==room.player_limit){show("Waiting for players · "+players.length+"/"+room.player_limit+" joined.");return}
  if(players.some(p=>!p.is_ready)){show("Everyone must tap Ready before the host starts.");return}
  const button=q("#startOnlineBtn");button.disabled=true;show("Starting game…");
  try{const {error}=await sb.rpc("ludo_start_room",{p_room_id:room.id});if(error){show(error.message);return}
    await refreshRoom();if(room?.status==="playing")enterGame();
  }catch(error){show(error?.message||"Could not start the game. Reconnect and try again.")}
  finally{button.disabled=false}
}
async function leaveRoom(){
  if(room?.status==="playing"){closeChannel();started=false;room=null;players=[];seat=null;version=0;q("#onlineLobby").classList.add("hidden");q("#onlineResumeChoice").classList.add("hidden");q("#createJoin").classList.remove("hidden");togglePanel(false);q("#home").classList.remove("hidden");show("Disconnected safely. Your seat is saved; open Online to reconnect.",true);return}
  const {error}=await sb.rpc("ludo_leave_room",{p_room_id:room.id});
  if(error){show(error.message);return}
  closeChannel();room=null;players=[];seat=null;version=0;started=false;localStorage.removeItem("ludo_room_id");
  q("#onlineLobby").classList.add("hidden");q("#createJoin").classList.remove("hidden");show("You left the room.");
}
function enterGame(){
  if(!room||room.status!=="playing"||started)return;
  started=true;state.mode=room.is_team?"online-team":"online";state.players=room.player_limit;
  state.rules={...state.rules,...room.settings?.rules};state.dmode=room.settings?.diceMode||"normal";
  togglePanel(false);window.startGame();
}
function markChatRead(){
  unread=0;const badge=q("#chatUnread");badge.textContent="";badge.classList.add("hidden");
}
function notifyIncoming(m){
  if(m.user_id===user?.id||q("#game").classList.contains("hidden")||!q("#gameChatDrawer").classList.contains("hidden"))return;
  unread++;const badge=q("#chatUnread");badge.textContent=unread>9?"9+":String(unread);badge.classList.remove("hidden");
  const toast=q("#toast");toast.textContent=m.username+": "+m.body;toast.classList.add("show");clearTimeout(notifyIncoming.timer);notifyIncoming.timer=setTimeout(()=>toast.classList.remove("show"),3200);
  if(document.hidden&&window.PR?.notifications&&typeof Notification!=="undefined"&&Notification.permission==="granted"){
    const note=new Notification(m.username,{body:m.body,icon:new URL("ludo-icon.svg",location.href).href,tag:"ludo-room-"+room?.id});
    note.onclick=()=>{window.focus();if(window.showExistingOnlineGame)window.showExistingOnlineGame();q("#gameChatDrawer").classList.remove("hidden");markChatRead();note.close()};
  }
}
function appendMessage(m,notify=false){
  if(!m)return;
  const item=document.createElement("div"),meta=document.createElement("small"),body=document.createElement("p");
  item.className="chat-message"+(m.user_id===user?.id?" mine":"");item.dataset.messageId=String(m.id||"");
  meta.textContent=m.username+" · "+new Date(m.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
  body.textContent=m.body;item.append(meta,body);
  for(const list of [q("#chatMessages"),q("#gameChatMessages")]){if(!list)continue;if(m.id&&Array.from(list.children).some(x=>x.dataset.messageId===String(m.id)))continue;list.appendChild(item.cloneNode(true));list.scrollTop=list.scrollHeight}
  if(notify)notifyIncoming(m);
}
async function loadMessages(){
  for(const list of [q("#chatMessages"),q("#gameChatMessages")])if(list)list.replaceChildren();
  const {data,error}=await sb.from("ludo_room_messages").select("id,user_id,username,body,created_at").eq("room_id",room.id).order("created_at",{ascending:true}).limit(100);
  if(!error)(data||[]).forEach(m=>appendMessage(m,false));
}
async function sendMessage(e){
  e.preventDefault();const form=e.currentTarget,input=form.querySelector("input"),button=form.querySelector("button"),body=input.value.trim();
  const errNode=form.parentElement.querySelector(".chat-error");
  if(errNode)errNode.textContent="";
  if(!body||!room)return;
  input.value="";if(button)button.disabled=true;
  const {data,error}=await sb.rpc("ludo_send_room_message",{p_room_id:room.id,p_body:body});
  if(error){
    input.value=body;const message=error.message||"Message could not be sent.";
    if(errNode)errNode.textContent=message;
    show(message);
    if(!q("#game").classList.contains("hidden")){const toast=q("#toast");toast.textContent="Message not sent. Check connection and retry.";toast.classList.add("show");clearTimeout(sendMessage.timer);sendMessage.timer=setTimeout(()=>toast.classList.remove("show"),3200)}
  }else if(Array.isArray(data)&&data[0])appendMessage(data[0],false);
  if(button)button.disabled=false;
}
function receiveState(row){
  if(!row)return;version=+row.version||0;
  if(row.game_state&&window.applyOnlineSnapshot)window.applyOnlineSnapshot(row.game_state,version);
}
async function publishGameState(snapshot,actorSeat){
  if(!room)throw new Error("Online room is not connected.");
  const {data,error}=await sb.rpc("ludo_publish_game_state",{
    p_room_id:room.id,p_actor_seat:actorSeat,p_expected_version:version,p_game_state:snapshot
  });
  if(error)throw error;
  version=+data;return version;
}


async function profileUpdated(name){
  if(user)user={...user,user_metadata:{...user.user_metadata,username:name,avatar:window.PR?.avatar||user.user_metadata?.avatar}};
  if(channel){try{await channel.track({user_id:user?.id,seat,username:name})}catch(e){}}
  await loadRoom();
}
window.markChatRead=markChatRead;
q("#onlineClose").onclick=()=>{if(room?.status==="playing"){if(window.showExistingOnlineGame)window.showExistingOnlineGame();return}closeChannel();togglePanel(false);q("#onlineLobby").classList.add("hidden");q("#createJoin").classList.remove("hidden");q("#home").classList.remove("hidden")};
q("#createRoomBtn").onclick=create;q("#joinRoomBtn").onclick=join;q("#readyBtn").onclick=toggleReady;
q("#savedRoomBtn").onclick=()=>{const saved=localStorage.getItem("ludo_room_id");if(saved)restore(saved,true)};
q("#newOnlineBtn").onclick=()=>{closeChannel();room=null;players=[];seat=null;version=0;started=false;q("#onlineResumeChoice").classList.add("hidden");q("#createJoin").classList.remove("hidden");renderSetup();show("Your previous match stays saved. Create a new room to start fresh.",true)};
q("#acceptInvite").onclick=async()=>{if(!pendingInvite)return;const button=q("#acceptInvite"),code=pendingInvite.roomCode;button.disabled=true;button.textContent="Joining…";togglePanel(true);q("#createJoin").classList.add("invite-join-only");q("#onlineCreateRoomCard").classList.add("hidden");q("#onlineJoinRoomCard").classList.remove("hidden");q("#onlinePeopleBox").classList.add("hidden");q("#savedRoomBtn").classList.add("hidden");q("#createJoin").classList.remove("hidden");q("#joinCode").value=code;const accepted=await join();button.disabled=false;button.textContent="Join room";if(accepted){pendingInvite=null;q("#inviteIncoming").classList.add("hidden")}else{q("#inviteIncoming").classList.remove("hidden")}};q("#declineInvite").onclick=()=>{pendingInvite=null;q("#inviteIncoming").classList.add("hidden")};
q("#startOnlineBtn").onclick=startRoom;q("#leaveRoomBtn").onclick=leaveRoom;
q("#copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(room.code);show("Room code copied.",true)}catch(e){show("Room code: "+room.code)}};
q("#chatForm").addEventListener("submit",sendMessage);q("#gameChatForm").addEventListener("submit",sendMessage);
q("#joinCode").addEventListener("input",e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-F0-9]/g,"").slice(0,6)});
q("#returnOnlineGame").onclick=()=>{if(window.showExistingOnlineGame)window.showExistingOnlineGame()};

window.Online={open,localSeat,isTeam,currentSeats,playerName,publishGameState,profileUpdated,broadcastAnimation:frame=>channel?channel.send({type:"broadcast",event:"game_animation",payload:frame}):Promise.resolve(),showLobby:()=>togglePanel(true),room:()=>room,seat:localSeat};
sb?.auth.onAuthStateChange((event,session)=>{
 if(session?.user){setTimeout(()=>{user=session.user;startGlobalPresence()},0)}
 else if(event==="SIGNED_OUT"){
  user=null;const old=globalChannel;globalChannel=null;window.setOnlinePlayerCount?.(0);
  if(old)sb.removeChannel(old);
 }
});
sb?.auth.getUser().then(({data})=>{if(data?.user){user=data.user;startGlobalPresence()}});
})();
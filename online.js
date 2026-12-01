(()=> {
let room=null,players=[],user=null,seat=null,channel=null,version=0,started=false,unread=0;
const q=s=>document.querySelector(s),panel=q("#onlinePanel");
const show=(text,ok=false)=>{const e=q("#onlineNotice");e.textContent=text;e.className="msg"+(ok?" ok":"");};
const esc=(s)=>String(s??"");
function closeChannel(){if(channel)sb.removeChannel(channel);channel=null}
function username(){return user?.user_metadata?.username||user?.email?.split("@")[0]||"Player"}
function localSeat(){return seat??0}
function playerName(s){return players.find(p=>+p.seat===+s)?.username||("Player "+(s+1))}
function isTeam(){return !!room?.is_team}
function currentSeats(){return room?.player_limit===2?[0,2]:room?.player_limit===3?[0,1,2]:[0,1,2,3]}
function togglePanel(on){panel.classList.toggle("hidden",!on);q("#home").classList.toggle("hidden",on);q("#game").classList.add("hidden");q("#czOpen")?.classList.toggle("hidden",on);if(q("#gChat"))q("#gChat").hidden=on||!room||room.status!=="playing"}
function open(){if(!sb){show("Online play needs your Supabase connection.");togglePanel(true);return}
  sb.auth.getUser().then(({data,error})=>{if(error||!data.user){togglePanel(true);show("Please log in to create or join an online room.");return}
    user=data.user;togglePanel(true);show("");
    const saved=localStorage.getItem("ludo_room_id");
    if(saved)restore(saved);
  });
}
async function create(){
  if(!user){show("Log in first.");return}
  const team=q("#onlineTeam").checked,limit=team?4:+state.players;
  const settings={rules:{...state.rules},diceMode:state.dmode||"normal"};
  show("Creating room…");
  const {data,error}=await sb.rpc("ludo_create_room",{p_player_limit:limit,p_is_team:team,p_settings:settings});
  if(error){show(error.message);return}
  await setRoom(data.room_id,data.seat);
}
async function join(){
  if(!user){show("Log in first.");return}
  const code=q("#joinCode").value.trim().toUpperCase();
  if(!/^[A-F0-9]{6}$/.test(code)){show("Enter the six-character room code.");return}
  show("Joining room…");
  const {data,error}=await sb.rpc("ludo_join_room",{p_code:code});
  if(error){show(error.message);return}
  await setRoom(data.room_id,data.seat);
}
async function restore(id){
  const {data,error}=await sb.from("ludo_rooms").select("id").eq("id",id).maybeSingle();
  if(!error&&data){const p=await sb.from("ludo_room_players").select("seat").eq("room_id",id).eq("user_id",user.id).maybeSingle();if(p.data)await setRoom(id,p.data.seat)}
}
async function setRoom(id,mySeat){
  closeChannel();seat=+mySeat;localStorage.setItem("ludo_room_id",id);
  const {data,error}=await sb.from("ludo_rooms").select("*").eq("id",id).single();
  if(error){show(error.message);return} room=data;
  await loadRoom(); q("#onlineLobby").classList.remove("hidden"); q("#createJoin").classList.add("hidden"); q("#onlineTeam").disabled=true;
  show("Room ready. Share the code with your opponent.",true);
  channel=sb.channel("ludo-room-"+id,{config:{presence:{key:user.id}}})
    .on("postgres_changes",{event:"*",schema:"public",table:"ludo_room_players",filter:"room_id=eq."+id},()=>loadRoom())
    .on("postgres_changes",{event:"*",schema:"public",table:"ludo_rooms",filter:"id=eq."+id},()=>refreshRoom())
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"ludo_room_messages",filter:"room_id=eq."+id},payload=>appendMessage(payload.new,true))
    .on("postgres_changes",{event:"*",schema:"public",table:"ludo_room_state",filter:"room_id=eq."+id},payload=>receiveState(payload.new))
    .on("presence",{event:"sync"},()=>renderPlayers());
  channel.subscribe(async status=>{if(status==="SUBSCRIBED"){await channel.track({user_id:user.id,seat,username:username()});await loadMessages();}});
  renderRoom();
  if(room.status==="playing"){
    enterGame();
    const saved=await sb.from("ludo_room_state").select("version,game_state").eq("room_id",room.id).maybeSingle();
    if(saved.data)receiveState(saved.data);
  }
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
  q("#startOnlineBtn").disabled=players.length!==room?.player_limit||players.some(p=>!p.is_ready);
  q("#returnOnlineGame").hidden=room?.status!=="playing"||!started;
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
  const {error}=await sb.rpc("ludo_start_room",{p_room_id:room.id});
  if(error){show(error.message);return}
  await refreshRoom();enterGame();
}
async function leaveRoom(){
  const {error}=await sb.rpc("ludo_leave_room",{p_room_id:room.id});
  if(error){show(error.message);return}
  closeChannel();room=null;players=[];seat=null;version=0;started=false;localStorage.removeItem("ludo_room_id");
  q("#onlineLobby").classList.add("hidden");q("#createJoin").classList.remove("hidden");q("#onlineTeam").disabled=false;show("You left the room.");
}
function enterGame(){
  if(!room||room.status!=="playing"||started)return;
  started=true;state.mode="online";state.players=room.player_limit;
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
q("#startOnlineBtn").onclick=startRoom;q("#leaveRoomBtn").onclick=leaveRoom;
q("#copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(room.code);show("Room code copied.",true)}catch(e){show("Room code: "+room.code)}};
q("#chatForm").addEventListener("submit",sendMessage);q("#gameChatForm").addEventListener("submit",sendMessage);
q("#joinCode").addEventListener("input",e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-F0-9]/g,"").slice(0,6)});
q("#returnOnlineGame").onclick=()=>{if(window.showExistingOnlineGame)window.showExistingOnlineGame()};
window.Online={open,localSeat,isTeam,currentSeats,playerName,publishGameState,profileUpdated,showLobby:()=>togglePanel(true),room:()=>room,seat:localSeat};
})();
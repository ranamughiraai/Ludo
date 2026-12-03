(() => {
  const $ = (s) => document.querySelector(s);
  const codeIsActive = () => /^[a-z0-9]{6}$/i.test($("#roomCode")?.textContent.trim() || "");
  function revealRoomLobby() {
    const lobby = $("#onlineLobby"), list = $("#roomPlayers");
    if (!lobby || !list || !codeIsActive() || !list.children.length) return;
    lobby.classList.remove("hidden");
    $("#createJoin")?.classList.add("hidden");
    $("#inviteIncoming")?.classList.add("hidden");
    $("#onlineResumeChoice")?.classList.add("hidden");
  }
  const observer = new MutationObserver(revealRoomLobby);
  ["#roomPlayers", "#roomCode", "#roomStatus"].forEach((selector) => {
    const element = $(selector);
    if (element) observer.observe(element, { childList: true, subtree: true, characterData: true, attributes: true });
  });
  document.addEventListener("visibilitychange", revealRoomLobby);
  window.addEventListener("online-room-updated", revealRoomLobby);
  revealRoomLobby();
})();

(() => {
  const $ = (s) => document.querySelector(s);
  const storageKey = () => `ludo-profile-stats:${window.LudoAuthUser?.id || window.LudoProfileName || "guest"}`;
  const read = () => {
    let local = {};
    try { local = JSON.parse(localStorage.getItem(storageKey())) || {}; } catch {}
    const remote = window.LudoAuthUser?.user_metadata?.ludo_stats || {};
    return { played: +(remote.played ?? local.played ?? 0), wins: +(remote.wins ?? local.wins ?? 0), losses: +(remote.losses ?? local.losses ?? 0), seen: remote.seen || local.seen || [] };
  };
  const levelFor = (s) => Math.floor((s.wins * 3 + s.losses) / 10) + 1;
  function ensurePanel() {
    const user = $(".profile-menu-user"), email = $("#profileEmail");
    if (!user || !email) return null;
    let panel = $("#profileStats");
    if (!panel) { panel = document.createElement("section"); panel.id = "profileStats"; panel.className = "profile-stats"; panel.setAttribute("aria-label", "Player statistics"); email.after(panel); }
    let badge = $("#profileLevelBadge");
    const toggle = $("#profileToggle");
    if (!badge && toggle) { badge = document.createElement("span"); badge.id = "profileLevelBadge"; badge.className = "profile-level-badge"; toggle.appendChild(badge); }
    return { panel, badge };
  }
  function paint() {
    const nodes = ensurePanel(); if (!nodes) return;
    const s = read(), level = levelFor(s), xp = s.wins * 3 + s.losses, progress = xp % 10;
    nodes.badge && (nodes.badge.textContent = `L${level}`);
    nodes.panel.innerHTML = `<div class="profile-level-row"><span class="profile-level-icon">✦</span><div><b>Level ${level}</b><small>${progress}/10 XP to next level</small></div><span class="profile-xp">${xp} XP</span></div><div class="profile-stat-grid"><div><b>${s.played}</b><small>Played</small></div><div><b>${s.wins}</b><small>Wins</small></div><div><b>${s.losses}</b><small>Losses</small></div></div>`;
  }
  const style = document.createElement("style");
  style.textContent = `.profile-menu-trigger{position:relative}.profile-level-badge{position:absolute;right:-4px;bottom:-3px;min-width:19px;padding:2px 4px;border:1px solid var(--panel);border-radius:8px;background:linear-gradient(135deg,#fff0a6,#d9a441);color:#35270a;font:800 9px/1.2 var(--body);text-align:center;box-shadow:0 2px 6px #0002}.profile-stats{padding:10px 2px 4px}.profile-level-row{display:flex;align-items:center;gap:9px;padding:10px;border:1px solid var(--line);border-radius:12px;background:color-mix(in srgb,var(--panel) 88%,var(--gold))}.profile-level-icon{width:30px;height:30px;display:grid;place-items:center;border-radius:9px;background:color-mix(in srgb,var(--gold) 20%,var(--panel));color:var(--gold);font-size:18px}.profile-level-row b,.profile-level-row small,.profile-stat-grid b,.profile-stat-grid small{display:block}.profile-level-row b{font-size:13px;color:var(--text)}.profile-level-row small,.profile-stat-grid small{font-size:10px;color:var(--muted)}.profile-xp{margin-left:auto;color:var(--gold);font-size:11px;font-weight:800}.profile-stat-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}.profile-stat-grid>div{padding:8px 4px;text-align:center;border:1px solid var(--line);border-radius:10px;background:color-mix(in srgb,var(--panel) 94%,var(--bg))}.profile-stat-grid b{font-size:15px;color:var(--text)}.profile-stat-grid small{font-size:10px}`;
  document.head.appendChild(style);

  window.addEventListener("ludo:profile-result", async (event) => {
    const s = read(), gameId = event.detail?.gameId;
    if (gameId && s.seen.includes(gameId)) return;
    s.played++;
    if (event.detail?.won) s.wins++; else s.losses++;
    if (gameId) s.seen = [...s.seen, gameId].slice(-100);
    try { localStorage.setItem(storageKey(), JSON.stringify(s)); } catch {}
    if (window.LudoAuthUser?.id && window.sb?.auth?.updateUser) {
      try { const { error } = await window.sb.auth.updateUser({ data: { ludo_stats: s } });
        if (!error && window.LudoAuthUser.user_metadata) window.LudoAuthUser.user_metadata.ludo_stats = s;
      } catch {}
    }
    paint();
  });
  const oldBadgeUpdate = window.updateProfileBadge;
  window.updateProfileBadge = (...args) => { oldBadgeUpdate?.(...args); paint(); };
  window.addEventListener("ludo:profile-refresh", paint);
  paint();
})();

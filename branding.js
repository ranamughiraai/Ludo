(() => {
  const logoUrl = "./ludo-logo.png";
  const image = (className, size) => {
    const img = document.createElement("img");
    img.src = logoUrl;
    img.alt = "Ludo";
    img.className = className;
    img.width = size;
    img.height = size;
    img.decoding = "async";
    img.style.cssText = `width:${size}px;height:${size}px;max-width:100%;object-fit:contain;border-radius:16px;flex:none`;
    return img;
  };
  const css = document.createElement("style");
  css.textContent = `
    .wordmark .ludo-brand-mark{width:88px!important;height:88px!important;border-radius:18px!important}
    .wordmark:before{display:none!important}
    #home .ludo-home-brand{display:flex;justify-content:center;width:100%;margin:4px auto 16px}
    #home .ludo-home-brand img{width:clamp(92px,24vw,148px)!important;height:auto!important;aspect-ratio:1;object-fit:contain;border-radius:20px;box-shadow:0 12px 32px rgba(0,0,0,.2)}
    #game .gtop .ludo-game-mark{width:38px!important;height:38px!important;border-radius:8px!important;vertical-align:middle}
    @media(max-width:680px){.wordmark .ludo-brand-mark{width:70px!important;height:70px!important}#home .ludo-home-brand{margin:0 auto 10px}}
  `;
  document.head.appendChild(css);

  document.querySelectorAll(".wordmark").forEach((slot) => {
    slot.replaceChildren(image("ludo-brand-mark", 88));
    slot.setAttribute("aria-label", "Ludo");
  });

  const home = document.querySelector("#home");
  if (home && !home.querySelector(".wordmark,.ludo-home-brand")) {
    const brand = document.createElement("div");
    brand.className = "ludo-home-brand";
    brand.append(image("ludo-home-mark", 148));
    home.prepend(brand);
  }

  const gameTitle = document.querySelector("#game .gtop > span");
  if (gameTitle && gameTitle.textContent.trim().toLowerCase() === "ludo") {
    gameTitle.replaceChildren(image("ludo-game-mark", 38));
    gameTitle.setAttribute("aria-label", "Ludo");
  }

  const favicon = document.querySelector('link[rel~="icon"]');
  if (favicon) favicon.href = logoUrl;
  document.title = "Ludo";
})();

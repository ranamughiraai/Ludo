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
  const lockup = (imageClass, size) => {
    const brand = document.createElement("span");
    brand.className = "ludo-brand-lockup";
    brand.append(image(imageClass, size));
    const name = document.createElement("span");
    name.textContent = "Ludo";
    brand.append(name);
    return brand;
  };
  const css = document.createElement("style");
  css.textContent = `
    .ludo-brand-lockup{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}
    .wordmark .ludo-brand-mark{width:34px!important;height:34px!important;border-radius:7px!important}
    .wordmark:before{display:none!important}
    #home .ludo-home-brand{display:none!important}
    #home .ludo-home-wordmark{display:flex;align-items:center;justify-content:flex-start;width:max-content;font:800 24px/1.2 Sora,system-ui,sans-serif}
    #home .ludo-home-wordmark .ludo-home-mark{width:30px!important;height:30px!important;border-radius:6px!important}
    #game .gtop .ludo-brand-lockup{font-weight:800;font-size:16px}
    #game .gtop .ludo-game-mark{width:28px!important;height:28px!important;border-radius:6px!important;vertical-align:middle}
    #cz.gwin{z-index:10000!important;background:var(--bg)!important;backdrop-filter:none!important;opacity:1!important}
    #cz.gwin>.czbox{position:relative;z-index:1}
    body.customize-open #home{visibility:hidden!important;pointer-events:none!important}
    @media(max-width:680px){.wordmark .ludo-brand-mark{width:30px!important;height:30px!important}#home .ludo-home-brand{font-size:21px;margin:0 auto 10px}}
  `;
  document.head.appendChild(css);

  document.querySelectorAll(".wordmark").forEach((slot) => {
    slot.replaceChildren(lockup("ludo-brand-mark", 34));
    slot.setAttribute("aria-label", "Ludo");
  });

  const home = document.querySelector("#home");
  if (home) {
    home.querySelectorAll(".ludo-home-brand").forEach((brand) => brand.remove());
    const candidates = [...home.querySelectorAll("h1,h2,h3,span,div,a")].filter((el) =>
      el.textContent.trim() === "Ludo" &&
      !el.querySelector(".ludo-brand-lockup") &&
      !el.closest("#game")
    );
    const target = candidates.find((el) => el.parentElement?.textContent.trim() !== "Ludo") || candidates[0];
    if (target) {
      target.replaceChildren(lockup("ludo-home-mark", 30));
      target.classList.add("ludo-home-wordmark");
      target.setAttribute("aria-label", "Ludo");
    }
  }

  const gameTitle = document.querySelector("#game .gtop > span");
  if (gameTitle && gameTitle.textContent.trim().toLowerCase() === "ludo") {
    gameTitle.replaceChildren(lockup("ludo-game-mark", 28));
    gameTitle.setAttribute("aria-label", "Ludo");
  }

  const favicon = document.querySelector('link[rel~="icon"]');
  if (favicon) favicon.href = logoUrl;
  document.title = "Ludo";
  const appName = document.querySelector('meta[name="application-name"]');
  if (appName) appName.content = "Ludo";

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let textNode;
  while ((textNode = walker.nextNode())) {
    if (/Apna\s+Ludo/i.test(textNode.nodeValue)) {
      textNode.nodeValue = textNode.nodeValue.replace(/Apna\s+Ludo/gi, "Ludo");
    }
  }

  const customize = document.querySelector("#cz");
  if (customize) {
    const syncCustomizeLayer = () => document.body.classList.toggle("customize-open", !customize.classList.contains("hidden"));
    new MutationObserver(syncCustomizeLayer).observe(customize, { attributes: true, attributeFilter: ["class"] });
    syncCustomizeLayer();
  }
})();

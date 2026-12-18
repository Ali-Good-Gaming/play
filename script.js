(() => {
  const canvas = document.getElementById("space");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;

  let width = 0, height = 0, particles = [], pointer = { x: -1000, y: -1000 };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(95, Math.floor(width * height / 14500));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.35 + .35,
      vx: (Math.random() - .5) * .17,
      vy: (Math.random() - .5) * .17,
      alpha: Math.random() * .48 + .12
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      if (!reduceMotion) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -5) p.x = width + 5;
        if (p.x > width + 5) p.x = -5;
        if (p.y < -5) p.y = height + 5;
        if (p.y > height + 5) p.y = -5;
      }
      const dx = pointer.x - p.x, dy = pointer.y - p.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const glow = distance < 145 ? (1 - distance / 145) * .5 : 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + glow, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(123, 211, 245, ${Math.min(.85, p.alpha + glow)})`;
      ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  }

  resize();
  draw();
  window.addEventListener("resize", () => { resize(); if (reduceMotion) draw(); });
  window.addEventListener("pointermove", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }, { passive: true });
  window.addEventListener("pointerleave", () => { pointer.x = -1000; pointer.y = -1000; });

  const toggleEffects = () => {
    document.body.classList.toggle("effects-off");
    const isOff = document.body.classList.contains("effects-off");
    const desktop = document.getElementById("effectsToggle");
    const mobile = document.getElementById("mobileEffects");
    if (desktop) desktop.setAttribute("aria-label", isOff ? "Включить эффекты" : "Выключить эффекты");
    if (mobile) mobile.innerHTML = isOff ? "<span>⚙</span>Включить" : "<span>⚙</span>Эффекты";
  };
  document.getElementById("effectsToggle")?.addEventListener("click", toggleEffects);
  document.getElementById("mobileEffects")?.addEventListener("click", toggleEffects);

  const sections = ["home", "games", "levels"].map(id => document.getElementById(id)).filter(Boolean);
  const links = [...document.querySelectorAll(".nav-link, .mobile-nav-link")];
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(link => {
        const target = link.getAttribute("href")?.slice(1);
        link.classList.toggle("active", target === entry.target.id);
      });
    });
  }, { rootMargin: "-35% 0px -55% 0px" });
  sections.forEach(section => observer.observe(section));

  // Game cards are visual previews for now; gameplay will be added in separate steps.
  document.querySelectorAll("[data-game]").forEach(card => {
    card.addEventListener("click", event => {
      event.preventDefault();
      const names = {
        number: "Угадай число", tetris: "Тетрис", mines: "Сапёр",
        flags: "Угадай флаг", puzzle: "Ребусы", world: "Где это?"
      };
      alert(`«${names[card.dataset.game]}» скоро появится. Сейчас мы собираем игровую арену!`);
    });
  });
})();
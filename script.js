(() => {
  const canvas = document.getElementById("space");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) { /* интерфейс продолжает работать и без canvas */ }

  let width = 0, height = 0, particles = [];
  const pointer = { x: -1000, y: -1000 };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(115, Math.floor(width * height / 10500));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      r: Math.random() * 1.5 + .35,
      vx: (Math.random() - .5) * .22,
      vy: (Math.random() - .5) * .22,
      alpha: Math.random() * .48 + .12,
      phase: Math.random() * Math.PI * 2
    }));
  }

  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, width, height);
    const time = frame * .012;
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
      const distance = Math.hypot(dx, dy);
      const glow = distance < 155 ? (1 - distance / 155) * .55 : 0;
      const pulse = .82 + Math.sin(time + p.phase) * .18;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + glow, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(123, 211, 245, ${Math.min(.9, (p.alpha + glow) * pulse)})`;
      ctx.fill();
    }
    frame++;
    if (!reduceMotion) requestAnimationFrame(draw);
  }

  if (canvas && ctx) {
    resize();
    draw();
    window.addEventListener("resize", resize);
  }
  window.addEventListener("pointermove", event => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }, { passive: true });
  window.addEventListener("pointerleave", () => {
    pointer.x = -1000;
    pointer.y = -1000;
  });

  const names = {
    number: "Угадай число", tetris: "Тетрис", mines: "Сапёр",
    flags: "Угадай флаг", puzzle: "Ребусы", world: "Где это?"
  };
  // Переключение цветовой темы с сохранением выбора.
  const themeButtons = document.querySelectorAll("[data-theme-choice]");
  const allowedThemes = ["ocean", "neon", "emerald", "gold", "blood"];
  function applyTheme(theme) {
    if (!allowedThemes.includes(theme)) theme = "ocean";
    document.documentElement.dataset.theme = theme;
    themeButtons.forEach(button => {
      const active = button.dataset.themeChoice === theme;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const themeColor = {
      ocean: "#080b16", neon: "#100810", emerald: "#06120e",
      gold: "#121006", blood: "#12080d"
    }[theme];
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
  }
  let savedTheme = "ocean";
  try { savedTheme = localStorage.getItem("ali-gg-theme") || "ocean"; } catch (_) {}
  applyTheme(savedTheme);
  themeButtons.forEach(button => {
    button.addEventListener("click", () => {
      const theme = button.dataset.themeChoice;
      applyTheme(theme);
      try { localStorage.setItem("ali-gg-theme", theme); } catch (_) {}
    });
  });

  const toast = document.getElementById("toast");
  let toastTimer;
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  document.querySelectorAll("[data-game]").forEach(card => {
    card.addEventListener("click", event => {
      event.preventDefault();
      showToast(`«${names[card.dataset.game]}» скоро появится. Работа над игрой продолжается.`);
    });
  });
})();
(() => {
"use strict";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const screens = $$(".screen");
function showScreen(name) {
  const target = $("#screen-" + name);
  if (!target) return;
  screens.forEach(screen => screen.classList.toggle("active", screen === target));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
let secret = 0, attempts = 0, round = 0, startedAt = 0, timerId = null, finished = false;
const form = $("#guess-form"), input = $("#guess-input"), timerEl = $("#game-timer");
const attemptEl = $("#attempt-count"), bestEl = $("#best-time"), feedback = $("#game-feedback");
const stage = $("#number-stage"), history = $("#guess-history"), question = $("#question-mark");
const roundEl = $("#round-number"), checkButton = form.querySelector('button[type="submit"]');
function formatTime(ms) {
  const t = Math.max(0, ms), mins = Math.floor(t / 60000), secs = Math.floor(t / 1000) % 60;
  const tenths = Math.floor(t % 1000 / 100);
  return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0") + "." + tenths;
}
function getBest() {
  try { const v = Number(localStorage.getItem("ali-gg-number-best")); return Number.isFinite(v) && v > 0 ? v : null; }
  catch (_) { return null; }
}
function refreshBest() { const best = getBest(); bestEl.textContent = best === null ? "—" : formatTime(best); }
function stopTimer() { if (timerId !== null) { clearInterval(timerId); timerId = null; } }
function updateTimer() { if (!finished && startedAt) timerEl.textContent = formatTime(Date.now() - startedAt); }
function startRound() {
  stopTimer();
  round++;
  secret = Math.floor(Math.random() * 101);
  attempts = 0;
  finished = false;
  startedAt = Date.now();
  timerEl.textContent = "00:00.0";
  attemptEl.textContent = "0";
  roundEl.textContent = String(round).padStart(2, "0");
  feedback.textContent = "";
  question.textContent = "?";
  history.replaceChildren();
  stage.classList.remove("won", "hint-high", "hint-low", "shake");
  const oldOverlay = $("#result-overlay");
  if (oldOverlay) oldOverlay.remove();
  $$(".confetti").forEach(piece => piece.remove());
  input.value = "";
  input.disabled = false;
  checkButton.disabled = false;
  refreshBest();
  updateTimer();
  timerId = window.setInterval(updateTimer, 100);
  window.setTimeout(() => { if (!finished && $("#screen-number-game").classList.contains("active")) input.focus(); }, 80);
}
function burstConfetti() {
  const shell = $("#number-shell-anchor");
  for (let i = 0; i < 34; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.setProperty("--x", (Math.random() - .5) * 520 + "px");
    piece.style.setProperty("--y", (Math.random() - .5) * 420 + "px");
    piece.style.left = "50%";
    piece.style.top = "45%";
    shell.appendChild(piece);
    window.setTimeout(() => piece.remove(), 1500);
  }
}
function showResult(elapsed) {
  stopTimer();
  finished = true;
  input.disabled = true;
  checkButton.disabled = true;
  stage.classList.add("won");
  question.textContent = String(secret);
  const previousBest = getBest();
  const isRecord = previousBest === null || elapsed < previousBest;
  if (isRecord) { try { localStorage.setItem("ali-gg-number-best", String(elapsed)); } catch (_) {} }
  refreshBest();
  const overlay = document.createElement("div");
  overlay.className = "result-overlay";
  overlay.id = "result-overlay";
  const attemptWord = attempts === 1 ? "попытку" : attempts < 5 ? "попытки" : "попыток";
  overlay.innerHTML = '<div class="result-card"><div class="result-seal">✦</div><h3>Испытание пройдено!</h3><p>Ты нашёл тайное число за ' + attempts + ' ' + attemptWord + '.</p><strong class="result-time">' + formatTime(elapsed) + '</strong><p>' + (isRecord ? "Новый рекорд! Твоё имя вписано в летопись." : "Раунд завершён. Попробуй побить свой рекорд.") + '</p><div class="result-buttons"><button class="parchment" id="next-round" type="button">Следующий раунд</button><button class="parchment" id="result-home" type="button">В главное меню</button></div></div>';
  $("#number-shell-anchor").appendChild(overlay);
  $("#next-round").addEventListener("click", startRound);
  $("#result-home").addEventListener("click", () => { stopTimer(); showScreen("home"); });
  burstConfetti();
}
function submitGuess(event) {
  if (event) event.preventDefault();
  if (finished) return;
  const raw = input.value.trim();
  if (raw === "") { feedback.textContent = "Введи число от 0 до 100."; input.focus(); return; }
  const guess = Number(raw);
  if (!Number.isInteger(guess) || guess < 0 || guess > 100) {
    feedback.textContent = "Нужно целое число от 0 до 100.";
    input.focus();
    return;
  }
  attempts++;
  attemptEl.textContent = String(attempts);
  const chip = document.createElement("span");
  chip.className = "guess-chip";
  chip.textContent = String(guess);
  if (guess === secret) {
    chip.classList.add("correct");
    history.appendChild(chip);
    feedback.textContent = "Точно в цель!";
    const elapsed = Date.now() - startedAt;
    timerEl.textContent = formatTime(elapsed);
    showResult(elapsed);
    return;
  }
  const isTooLow = guess < secret;
  chip.classList.add(isTooLow ? "low" : "high");
  history.appendChild(chip);
  feedback.textContent = isTooLow ? "Загаданное число больше." : "Загаданное число меньше.";
  stage.classList.remove("hint-high", "hint-low", "shake");
  void stage.offsetWidth;
  stage.classList.add(isTooLow ? "hint-low" : "hint-high", "shake");
  input.select();
}
form.addEventListener("submit", submitGuess);
// Enter is handled explicitly so the browser cannot trigger an unrelated default action.
input.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    event.stopPropagation();
    submitGuess(event);
  }
});
$("#give-up").addEventListener("click", () => {
  stopTimer();
  finished = true;
  showScreen("home");
});
function openNumberGame() { showScreen("number-game"); startRound(); }
$$("[data-screen]").forEach(button => button.addEventListener("click", event => {
  event.preventDefault();
  const name = button.dataset.screen;
  if (name === "number-game") openNumberGame();
  else { stopTimer(); showScreen(name); }
}));
const gameNames = { number: "Угадай число", tetris: "Тетрис", mines: "Сапёр", flags: "Угадай флаг", puzzle: "Ребусы", world: "Где это?" };
const modal = $("#notice-modal"), modalText = $("#notice-text");
$$("[data-game]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.game === "number") { openNumberGame(); return; }
  modalText.textContent = "Испытание «" + gameNames[button.dataset.game] + "» появится в следующем обновлении.";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}));
function closeModal() { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); }
$("#modal-close").addEventListener("click", closeModal);
modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeModal();
    if ($("#screen-number-game").classList.contains("active")) { stopTimer(); finished = true; showScreen("home"); }
  }
});
const toast = $("#toast");
let toastTimer;
function showToast(message) { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2300); }
$$("[data-level]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.level !== "easy") { showToast("Этот уровень пока закрыт."); return; }
  $$("[data-level]").forEach(item => {
    item.classList.toggle("selected", item.dataset.level === "easy");
    const status = item.querySelector("i");
    if (status) status.textContent = item.dataset.level === "easy" ? "ВЫБРАНО" : "СКОРО";
  });
  showToast("Лёгкая сложность выбрана.");
}));
function load(key, fallback) { try { const value = localStorage.getItem(key); return value === null ? fallback : value === "true"; } catch (_) { return fallback; } }
function save(key, value) { try { localStorage.setItem(key, String(value)); } catch (_) {} }
const particles = $("#particles-setting"), motion = $("#motion-setting");
particles.checked = load("ali-gg-particles", true);
motion.checked = load("ali-gg-motion", true);
function applySettings() { document.body.classList.toggle("no-particles", !particles.checked); document.body.classList.toggle("no-motion", !motion.checked); }
particles.addEventListener("change", () => { save("ali-gg-particles", particles.checked); applySettings(); });
motion.addEventListener("change", () => { save("ali-gg-motion", motion.checked); applySettings(); });
applySettings();
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches, emberLayer = $("#embers");
if (emberLayer && !reduced) {
  for (let i = 0; i < 42; i++) {
    const particle = document.createElement("i");
    particle.className = "ember";
    particle.style.left = Math.random() * 100 + "%";
    particle.style.setProperty("--duration", 8 + Math.random() * 14 + "s");
    particle.style.setProperty("--drift", (Math.random() - .5) * 160 + "px");
    particle.style.animationDelay = -Math.random() * 20 + "s";
    emberLayer.appendChild(particle);
  }
}
const light = $("#cursor-light");
let lightFrame = 0, lastX = window.innerWidth / 2, lastY = window.innerHeight / 2;
function moveLight(x, y) {
  lastX = x; lastY = y;
  if (lightFrame) return;
  lightFrame = requestAnimationFrame(() => {
    light.style.setProperty("--light-x", lastX + "px");
    light.style.setProperty("--light-y", lastY + "px");
    lightFrame = 0;
  });
}
if (light) {
  moveLight(lastX, lastY);
  window.addEventListener("pointermove", event => moveLight(event.clientX, event.clientY), { passive: true });
  window.addEventListener("blur", () => { light.style.opacity = ".25"; });
  window.addEventListener("focus", () => { light.style.opacity = "1"; });
}
const ambience = $("#ambience-toggle");
ambience.addEventListener("click", () => {
  const enabled = ambience.getAttribute("aria-pressed") !== "true";
  ambience.setAttribute("aria-pressed", String(enabled));
  ambience.querySelector("span").textContent = enabled ? "ЭФФЕКТЫ ВКЛ." : "ЭФФЕКТЫ";
  showToast(enabled ? "Магическая атмосфера усилена." : "Дополнительные эффекты отключены.");
});
refreshBest();
})();
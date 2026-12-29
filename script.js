(() => {
"use strict";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const screens = $$(".screen");

/* Developer test panel is installed before the rest of the app initializes. */
(function installEarlyDevPanel(){
  const style=document.createElement("style");
  style.textContent=`
    .dev-panel{position:fixed;inset:0;z-index:10000;display:none;place-items:center;padding:20px;background:#020b10dd;backdrop-filter:blur(12px)}
    .dev-panel.open{display:grid}
    .dev-panel-card{width:min(440px,100%);max-height:85vh;overflow:auto;padding:24px;border:1px solid #b88d55;border-radius:18px;background:linear-gradient(145deg,#102d32,#06171d);box-shadow:0 20px 80px #000b}
    .dev-panel h2{margin:0 0 8px;color:#f0cc91;font:700 22px Cinzel,serif;text-align:center}
    .dev-panel p{margin:0 0 18px;color:#b9c9c4;font-size:12px;text-align:center}
    .dev-panel-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}
    .dev-panel button{min-height:44px;border:1px solid #8e754e;border-radius:9px;background:#173c42;color:#f4e5c9;font:600 13px Manrope,sans-serif;cursor:pointer}
    .dev-panel .dev-close{display:block;width:100%;margin-top:14px;background:#382b20}
    .dev-panel small{display:block;margin-top:12px;color:#8da49e;text-align:center}
    #dev-panel-open{display:block;margin:0 auto 12px}
  `;
  document.head.appendChild(style);
  const panel=document.createElement("div");
  panel.className="dev-panel";
  panel.innerHTML='<div class="dev-panel-card" role="dialog" aria-modal="true" aria-label="Тестирование игр"><h2>ТЕСТОВЫЙ РЕЖИМ</h2><p>Запуск любой игры напрямую — без предыдущих испытаний.</p><div class="dev-panel-grid"><button type="button" data-test-game="number">1 · Угадай число</button><button type="button" data-test-game="tetris">2 · Тетрис</button><button type="button" data-test-game="mines">3 · Сапёр</button><button type="button" data-test-game="flags">4 · Угадай флаг</button><button type="button" data-test-game="rebus">5 · Ребус</button><button type="button" data-test-game="world">6 · География</button></div><button class="dev-close" type="button">Закрыть</button><small>Временная панель разработчика</small><div class="dev-test-status" role="status" style="display:none;margin-top:12px;padding:10px;border:1px solid #9a604b;border-radius:8px;color:#ffd2bd;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere"></div></div>';
  document.body.appendChild(panel);
  const open=()=>panel.classList.add("open");
  const close=()=>panel.classList.remove("open");
  document.addEventListener("click",event=>{
    if(event.target.closest("#dev-panel-open")){event.preventDefault();open();return;}
    if(event.target.closest(".brand")){
      window.__aliDevTaps=(window.__aliDevTaps||0)+1;
      clearTimeout(window.__aliDevTapTimer);
      window.__aliDevTapTimer=setTimeout(()=>{window.__aliDevTaps=0},4000);
      if(window.__aliDevTaps>=3){window.__aliDevTaps=0;open();}
    }
  },true);
  document.addEventListener("keydown",event=>{
    if(event.altKey&&event.shiftKey&&event.code==="KeyT"){event.preventDefault();open();}
    if(event.key==="Escape"&&panel.classList.contains("open"))close();
  });
  panel.querySelector(".dev-close").addEventListener("click",close);
  panel.addEventListener("click",event=>{if(event.target===panel)close()});
  panel.querySelectorAll("[data-test-game]").forEach(button=>button.addEventListener("click",()=>{
    const game=button.dataset.testGame;
    const target={number:"number-game",tetris:"tetris-game",mines:"mines-game",flags:"flags-game",rebus:"rebus-game",world:"world-game"}[game];
    const status=panel.querySelector(".dev-test-status");
    status.style.display="none";
    try{
      close();
      if(typeof stopTimer==="function")stopTimer();
      if(typeof tPause==="function"&&document.getElementById("screen-tetris-game")?.classList.contains("active"))tPause();
      showScreen(target);
      window.setTimeout(()=>{
        try{
          if(game==="number")openNumberGame();
          else if(game==="tetris")startTetris();
          else if(game==="mines")minesStart();
          else if(game==="flags")flagStart();
          else if(game==="rebus")rebusStart();
          else if(game==="world")worldStart();
        }catch(error){
          console.error("ALI-GG test initialization:",game,error);
          status.textContent="Ошибка запуска («"+game+"»):\n"+(error?.stack||error);
          status.style.display="block";open();
        }
      },50);
    }catch(error){
      console.error("ALI-GG test navigation:",error);
      status.textContent="Ошибка перехода: "+(error?.stack||error);
      status.style.display="block";open();
    }
  }));
})();

const DIFFICULTY = {
  easy:{numberMax:100,tetrisGoal:100,mines:10,flagTarget:7,rebusCount:4,worldSeconds:60},
  normal:{numberMax:500,tetrisGoal:200,mines:15,flagTarget:8,rebusCount:6,worldSeconds:45},
  hard:{numberMax:1000,tetrisGoal:300,mines:20,flagTarget:9,rebusCount:8,worldSeconds:30}
};
let currentDifficultyKey="easy";
try { const savedDifficulty=localStorage.getItem("ali-gg-difficulty"); if(savedDifficulty&&DIFFICULTY[savedDifficulty])currentDifficultyKey=savedDifficulty; } catch(_){}
function difficultySettings(){return DIFFICULTY[currentDifficultyKey]||DIFFICULTY.easy}

/* Difficulty controls use early delegated handling so the choice remains clickable
   even if another optional interface handler fails later during initialization. */
document.addEventListener("click", event => {
  const button = event.target.closest("[data-level]");
  if (!button) return;
  const level = button.dataset.level;
  if (!DIFFICULTY[level]) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  currentDifficultyKey = level;
  try { localStorage.setItem("ali-gg-difficulty", level); } catch (_) {}
  applyDifficultySelection();
  if (typeof refreshBest === "function") refreshBest();
  const names = { easy: "Путник", normal: "Искатель", hard: "Хранитель" };
  const toastNode = document.getElementById("toast");
  if (toastNode) {
    toastNode.textContent = "Уровень «" + names[level] + "» выбран";
    toastNode.classList.add("show");
    window.setTimeout(() => toastNode.classList.remove("show"), 2200);
  }
}, true);
function applyDifficultySelection(){
  const cfg=difficultySettings();
  $$("[data-level]").forEach(button=>{
    const active=button.dataset.level===currentDifficultyKey;
    button.classList.toggle("selected",active);
    const status=button.querySelector("i");
    if(status)status.textContent=active?"ВЫБРАНО":"ВЫБРАТЬ";
    button.setAttribute("aria-pressed",String(active));
  });
  const labels={
    "number-difficulty-note":"ЛОГИКА · 0–"+cfg.numberMax,
    "tetris-difficulty-note":"РЕАКЦИЯ · "+cfg.tetrisGoal+" ОЧКОВ",
    "mines-difficulty-note":"МИНЫ · "+cfg.mines+" ШТ.",
    "flags-difficulty-note":"ЭРУДИЦИЯ · "+cfg.flagTarget+"/10",
    "rebus-difficulty-note":"СМЕКАЛКА · "+cfg.rebusCount+" ЗАДАНИЯ",
    "world-difficulty-note":"ГЕОГРАФИЯ · "+cfg.worldSeconds+" СЕК."
  };
  Object.keys(labels).forEach(id=>{const node=document.getElementById(id);if(node)node.textContent=labels[id]});
  const numberRange=document.getElementById("number-range-note");if(numberRange)numberRange.textContent="Найди загаданное число от 0 до "+cfg.numberMax+" за минимальное время.";
  const tetrisGoal=document.getElementById("tetris-goal-note");if(tetrisGoal)tetrisGoal.textContent=cfg.tetrisGoal+" очков";
  const sideGoal=document.getElementById("tetris-side-goal");if(sideGoal)sideGoal.textContent=String(cfg.tetrisGoal);
}
// Lightweight RU/EN layer: add data-i18n keys as the interface is translated.
const I18N = {
  ru: {play:"Играть",settings:"Настройки",about:"Об авторе",achievements:"Достижения",aboutEyebrow:"ЛЕГЕНДА НАЧИНАЕТСЯ",aboutIntro:"— авторский игровой проект, созданный Али.",aboutDescription:"Здесь собраны мини-игры на логику, реакцию, внимательность и кругозор. Проект развивается и будет пополняться новыми испытаниями.",socialTitle:"Мои соцсети",backHome:"← На главную"},
  en: {play:"Play",settings:"Settings",about:"About",achievements:"Achievements",aboutEyebrow:"THE LEGEND BEGINS",aboutIntro:"— an indie game project created by Ali.",aboutDescription:"A collection of mini-games focused on logic, reaction, attention and general knowledge. The project is growing, with more challenges on the way.",socialTitle:"My social media",backHome:"← Back to home"}
};
const languageButtons = $$("[data-lang]");
function applyLanguage(language) {
  const lang = I18N[language] ? language : "ru";
  document.documentElement.lang = lang;
  $$("[data-i18n]").forEach(node => {
    const value = I18N[lang][node.dataset.i18n];
    if (value !== undefined) node.textContent = value;
  });
  languageButtons.forEach(button => {
    const active = button.dataset.lang === lang;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  try { localStorage.setItem("ali-gg-language", lang); } catch (_) {}
}
languageButtons.forEach(button => button.addEventListener("click", () => applyLanguage(button.dataset.lang)));
let savedLanguage = "ru";
try { savedLanguage = localStorage.getItem("ali-gg-language") || "ru"; } catch (_) {}
applyLanguage(savedLanguage);
applyDifficultySelection();

function showScreen(name) {
  const target = $("#screen-" + name);
  if (!target) return;
  if(name==="achievements")renderAchievements();
  screens.forEach(screen => screen.classList.toggle("active", screen === target));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
let secret = 0, attempts = 0, round = 0, startedAt = 0, timerFrameId = null, finished = false;
let ALI_RUN={startedAt:0,endedAt:0,active:false,stats:{}};
function beginAdventure(){ALI_RUN={startedAt:Date.now(),endedAt:0,active:true,stats:{}}}
function recordAdventureStage(key,label,value){if(ALI_RUN.active){ALI_RUN.stats[key]={label,value};if(key==="world"){ALI_RUN.endedAt=Date.now();ALI_RUN.active=false}}}
function formatAdventureTime(ms){const n=Math.max(0,Math.floor(ms/1000)),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return h?String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0"):String(m).padStart(2,"0")+" мин "+String(s).padStart(2,"0")+" сек"}
const PERSONAL_RECORDS_KEY="ali-gg-personal-records-v1";
function readPersonalRecords(){try{return JSON.parse(localStorage.getItem(PERSONAL_RECORDS_KEY)||"{}")||{}}catch(_){return {}}}
function savePersonalRecord(game,value,metric,display){
  if(!Number.isFinite(value))return false;
  const records=readPersonalRecords(),key=game+"-"+currentDifficultyKey,old=records[key];
  const better=!old||(metric==="score"?value>old.value:value<old.value);
  if(!better)return false;
  records[key]={game,difficulty:currentDifficultyKey,value,metric,display,updatedAt:Date.now()};
  try{localStorage.setItem(PERSONAL_RECORDS_KEY,JSON.stringify(records))}catch(_){}
  return true;
}
function renderAchievements(){
  const host=document.getElementById("achievements-content");if(!host)return;
  const records=readPersonalRecords();
  const games=[["number","Угадай число"],["tetris","Тетрис"],["mines","Сапёр"],["flags","Угадай флаг"],["rebus","Ребусы"],["world","Где это?"]];
  const levels=[["easy","Путник"],["normal","Искатель"],["hard","Хранитель"]];
  host.replaceChildren();
  let count=0;
  games.forEach(([game,label])=>{
    const section=document.createElement("section");section.className="record-group";
    const heading=document.createElement("h3");heading.textContent=label;section.appendChild(heading);
    const grid=document.createElement("div");grid.className="record-levels";
    levels.forEach(([difficulty,name])=>{
      const record=records[game+"-"+difficulty];
      const card=document.createElement("div");card.className="record-level";
      const title=document.createElement("b");title.textContent=name;
      const value=document.createElement("strong");value.textContent=record?record.display:"Пока нет рекорда";
      const date=document.createElement("small");date.textContent=record?"Обновлён "+new Date(record.updatedAt).toLocaleDateString("ru-RU"):"Пройди испытание";
      card.append(title,value,date);grid.appendChild(card);if(record)count++;
    });
    section.appendChild(grid);host.appendChild(section);
  });
  const summary=document.createElement("p");summary.className="records-summary";summary.textContent="Сохранено личных рекордов: "+count+" из 18. Данные хранятся в этом браузере на устройстве.";
  host.prepend(summary);
}
function renderAdventureSummary(){
  const elapsed=ALI_RUN.startedAt?((ALI_RUN.endedAt||Date.now())-ALI_RUN.startedAt):0;
  if(!ALI_RUN.endedAt)ALI_RUN.endedAt=Date.now();ALI_RUN.active=false;
  mEl("finale-total-time").textContent=ALI_RUN.startedAt?formatAdventureTime(elapsed):"Не записывалось";
  const host=mEl("finale-stats");host.replaceChildren();
  ["number","tetris","mines","flags","rebus","world"].forEach((key,i)=>{
    const item=ALI_RUN.stats[key];if(!item)return;
    const card=document.createElement("div");card.className="finale-stat";
    const num=document.createElement("span");num.className="finale-stat-number";num.textContent=String(i+1).padStart(2,"0");
    const label=document.createElement("b");label.textContent=item.label;
    const value=document.createElement("strong");value.textContent=item.value;
    card.append(num,label,value);host.appendChild(card);
  });
  mEl("finale-completed").textContent=Object.keys(ALI_RUN.stats).length+" / 6";
  mEl("finale-stats-note").textContent=ALI_RUN.startedAt?"Время всего прохождения — от старта до последнего испытания.":"Тестовый запуск — общее время не записывалось.";
  const title=mEl("finale-main-title"),subtitle=mEl("finale-main-subtitle"),copy=mEl("finale-main-copy"),next=mEl("finale-next-level"),thanks=mEl("finale-thanks");
  if(currentDifficultyKey==="easy"){
    title.textContent="Хорошее начало!";
    subtitle.textContent="Путник пройден";
    copy.textContent="Все шесть испытаний позади. Хочешь попробовать сложнее?";
    next.hidden=false;next.textContent="Перейти к Искателю →";
    thanks.textContent="Следующий уровень уже ждёт.";
  }else if(currentDifficultyKey==="normal"){
    title.textContent="Отличный результат!";
    subtitle.textContent="Искатель пройден";
    copy.textContent="Ты справился со всеми испытаниями. Остался Хранитель — самый сложный уровень.";
    next.hidden=false;next.textContent="Принять вызов Хранителя →";
    thanks.textContent="Ещё один шаг — и приключение будет завершено.";
  }else{
    title.textContent="Приключение завершено";
    subtitle.textContent="Хранитель пройден";
    copy.textContent="Все три уровня сложности позади. Ты отлично справился. Спасибо за игру!";
    next.hidden=true;
    thanks.textContent="ALI-GG · До новых встреч!";
  }
}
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
  try { const v = Number(localStorage.getItem("ali-gg-number-best-" + currentDifficultyKey) || (currentDifficultyKey === "easy" ? localStorage.getItem("ali-gg-number-best") : null)); return Number.isFinite(v) && v > 0 ? v : null; }
  catch (_) { return null; }
}
function refreshBest() { const best = getBest(); bestEl.textContent = best === null ? "—" : formatTime(best); }
function stopTimer() { if (timerFrameId !== null) { cancelAnimationFrame(timerFrameId); timerFrameId = null; } }
function updateTimer() {
  if (finished || !startedAt || !$("#screen-number-game").classList.contains("active")) { timerFrameId = null; return; }
  timerEl.textContent = formatTime(Date.now() - startedAt);
  timerFrameId = requestAnimationFrame(updateTimer);
}
function startRound() {
  stopTimer();
  round++;
  secret = Math.floor(Math.random() * (difficultySettings().numberMax + 1));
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
  input.max = String(difficultySettings().numberMax);
  input.placeholder = "0 — " + difficultySettings().numberMax;
  const numberLabel = form.querySelector("label");
  if (numberLabel) numberLabel.textContent = "Твоё число от 0 до " + difficultySettings().numberMax;
  applyDifficultySelection();
  input.disabled = false;
  checkButton.disabled = false;
  

refreshBest();
  stopTimer();
  updateTimer();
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
  savePersonalRecord("number",elapsed,"time",formatTime(elapsed));
  const previousBest = getBest();
  const isRecord = previousBest === null || elapsed < previousBest;
  if (isRecord) { try { localStorage.setItem("ali-gg-number-best-" + currentDifficultyKey, String(elapsed)); } catch (_) {} }
  refreshBest();
  const overlay = document.createElement("div");
  overlay.className = "result-overlay";
  overlay.id = "result-overlay";
  const attemptWord = attempts === 1 ? "попытку" : attempts < 5 ? "попытки" : "попыток";
  overlay.innerHTML = '<div class="result-card"><div class="result-seal">✦</div><h3>Испытание пройдено!</h3><p>Ты нашёл тайное число за ' + attempts + ' ' + attemptWord + '.</p><strong class="result-time">' + formatTime(elapsed) + '</strong><p>' + (isRecord ? "Новый рекорд! Твоё имя вписано в летопись." : "Раунд завершён. Попробуй побить свой рекорд.") + '</p><div class="result-buttons"><button class="parchment" id="next-round" type="button">Следующий раунд</button><button class="parchment" id="result-home" type="button">В главное меню</button></div></div>';
  $("#number-shell-anchor").appendChild(overlay);
  $("#next-round").addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); stopTimer(); finished = true; const resultOverlay = $("#number-shell-anchor .result-overlay"); if (resultOverlay) resultOverlay.remove(); startTetris(); });
  $("#result-home").addEventListener("click", () => { stopTimer(); showScreen("home"); });
  burstConfetti();
}
function submitGuess(event) {
  if (event) event.preventDefault();
  if (finished) return;
  const raw = input.value.trim();
  if (raw === "") { feedback.textContent = "Введи число от 0 до " + difficultySettings().numberMax + "."; input.focus(); return; }
  const guess = Number(raw);
  if (!Number.isInteger(guess) || guess < 0 || guess > difficultySettings().numberMax) {
    feedback.textContent = "Нужно целое число от 0 до " + difficultySettings().numberMax + ".";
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
    recordAdventureStage("number","Угадай число",attempts+" попыт. · "+formatAdventureTime(elapsed));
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
    if (finished && $("#result-overlay")) { $("#next-round")?.click(); return; }
    submitGuess(event);
  }
});
$("#give-up").addEventListener("click", () => {
  stopTimer();
  finished = true;
  showScreen("home");
});
function openNumberGame() { beginAdventure(); round = 0; stopTimer(); finished = true; showScreen("number-game"); startRound(); }
$$("[data-screen]").forEach(button => button.addEventListener("click", event => {
  event.preventDefault();
  const name = button.dataset.screen;
  if (name === "number-game") { beginAdventure(); openNumberGame(); }
  else if (name === "tetris-game") startTetris();
  else { stopTimer(); showScreen(name); }
}));
const gameLaunchers = {
  number: () => { beginAdventure(); openNumberGame(); },
  tetris: () => startTetris(),
  mines: () => minesStart(),
  flags: () => flagStart(),
  puzzle: () => rebusStart(),
  world: () => worldStart()
};
$$("[data-game]").forEach(button => button.addEventListener("click", () => {
  const launch = gameLaunchers[button.dataset.game];
  if (launch) launch();
}));
const modal = $("#notice-modal");
function closeModal() { if (!modal) return; modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); }
$("#modal-close").addEventListener("click", closeModal);
modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
document.addEventListener("keydown", event => {
  if (event.key === "Enter" && $("#screen-number-game").classList.contains("active") && finished && $("#result-overlay")) { event.preventDefault(); $("#next-round")?.click(); return; }
  if (event.key === "Enter" && $("#screen-mines-game").classList.contains("active") && MINES.won) { event.preventDefault(); minesNext(); return; }
  if (event.key === "Enter" && $("#screen-flags-game").classList.contains("active") && FLAGROUND.won && $("#flags-result").classList.contains("open")) { event.preventDefault(); flagNext(); return; }
  if (event.key === "Enter" && $("#screen-rebus-game").classList.contains("active") && REBUSROUND.won && $("#rebus-result").classList.contains("open")) { event.preventDefault(); rebusNext(); return; }
  if (event.key === "Escape") {
    closeModal();
    if ($("#screen-number-game").classList.contains("active")) { stopTimer(); finished = true; showScreen("home"); }
    if ($("#screen-tetris-game").classList.contains("active")) tPause();
  }
});
const toast = $("#toast");
let toastTimer;
function showToast(message) { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2300); }
// Difficulty selection is handled by the early delegated listener above.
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
/* ROUND II: TETRIS ENGINE — mechanics adapted from the prototype */
const T_COLS=10,T_ROWS=20,T_COLORS={I:"#69d5d0",O:"#e7bd72",T:"#b99ad6",S:"#91bd8c",Z:"#d98278",J:"#83a9c5",L:"#d9a45f"};
const T_SHAPES={I:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],J:[[1,0,0],[1,1,1],[0,0,0]],L:[[0,0,1],[1,1,1],[0,0,0]],O:[[1,1],[1,1]],S:[[0,1,1],[1,1,0],[0,0,0]],Z:[[1,1,0],[0,1,1],[0,0,0]],T:[[0,1,0],[1,1,1],[0,0,0]]};
const TAudio={ctx:null,gain:null,enabled:true,init(){if(this.ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();this.gain=this.ctx.createGain();this.gain.gain.value=.22;this.gain.connect(this.ctx.destination)},resume(){if(this.ctx&&this.ctx.state==="suspended")this.ctx.resume()},tone(freq,type="sine",duration=.09,volume=.6){if(!this.enabled)return;this.init();if(!this.ctx)return;this.resume();const o=this.ctx.createOscillator(),g=this.ctx.createGain(),now=this.ctx.currentTime;o.type=type;o.frequency.setValueAtTime(freq,now);g.gain.setValueAtTime(.12*volume,now);g.gain.exponentialRampToValueAtTime(.001,now+duration);o.connect(g);g.connect(this.gain);o.start(now);o.stop(now+duration)},move(){this.tone(155,"triangle",.045,.35)},rotate(){this.tone(310,"sine",.075,.45)},drop(){this.tone(105,"square",.13,.65);this.tone(58,"sawtooth",.18,.45)},lock(){this.tone(205,"triangle",.05,.35)},clear(lines){[440,554,659,880].slice(0,lines).forEach((n,i)=>setTimeout(()=>this.tone(n,"sine",.22,.55),i*55))},over(){this.tone(105,"sawtooth",.35,.55)}};
const TGAME={active:false,paused:false,over:false,grid:[],bag:[],piece:null,next:null,score:0,started:0,raf:0,lastDrop:0,bs:30,keys:{},repeat:{},particles:[],floaters:[],flashes:[],shake:0,best:0,gravityTimer:null};
const tc=id=>document.getElementById(id);
const tctx=tc("tetris-board").getContext("2d");
const tnext=tc("tetris-next-piece").getContext("2d");
function tFormat(ms){let n=Math.max(0,ms);return String(Math.floor(n/60000)).padStart(2,"0")+":"+String(Math.floor(n/1000)%60).padStart(2,"0")+"."+Math.floor(n%1000/100)}
function tBag(){if(!TGAME.bag.length)TGAME.bag="IJLOSTZ".split("").sort(()=>Math.random()-.5);return TGAME.bag.pop()}
function tClone(m){return m.map(r=>r.slice())}
function tCollide(dx,dy,m=TGAME.piece.matrix){return m.some((r,y)=>r.some((v,x)=>v&&(TGAME.piece.x+x+dx<0||TGAME.piece.x+x+dx>=T_COLS||TGAME.piece.y+y+dy>=T_ROWS||(TGAME.piece.y+y+dy>=0&&TGAME.grid[TGAME.piece.y+y+dy][TGAME.piece.x+x+dx]))))}
function tSpawn(){TGAME.piece={type:TGAME.next,matrix:tClone(T_SHAPES[TGAME.next]),x:3,y:0};TGAME.next=tBag();TGAME.canHold=true;if(tCollide(0,0))tEnd(false)}
function tPreview(ctx,type){ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);if(!type)return;let m=T_SHAPES[type],b=18,ox=(ctx.canvas.width-m[0].length*b)/2,oy=(ctx.canvas.height-m.length*b)/2; m.forEach((r,y)=>r.forEach((v,x)=>{if(v){ctx.fillStyle=T_COLORS[type];ctx.fillRect(ox+x*b+1,oy+y*b+1,b-2,b-2)}}))}
function tBlock(ctx,x,y,color,ghost=false){let b=TGAME.bs;if(ghost){ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.strokeRect(x*b+3,y*b+3,b-6,b-6);return}ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=8;ctx.fillRect(x*b+2,y*b+2,b-4,b-4);ctx.shadowBlur=0;ctx.fillStyle="#ffffff55";ctx.fillRect(x*b+3,y*b+3,b-6,Math.max(3,b*.25))}
function tBurst(x,y,color,count=10){for(let i=0;i<count;i++)TGAME.particles.push({x:(x+.5)*TGAME.bs+(Math.random()-.5)*TGAME.bs*.55,y:(y+.5)*TGAME.bs+(Math.random()-.5)*TGAME.bs*.55,vx:(Math.random()-.5)*5,vy:(Math.random()-.7)*5,life:1,color,size:1.5+Math.random()*3})}
function tDraw(now=performance.now()){let c=tctx;c.clearRect(0,0,c.canvas.width,c.canvas.height);c.strokeStyle="#b9d5d022";c.lineWidth=1;c.beginPath();for(let x=0;x<=T_COLS;x++){c.moveTo(x*TGAME.bs,0);c.lineTo(x*TGAME.bs,T_ROWS*TGAME.bs)}for(let y=0;y<=T_ROWS;y++){c.moveTo(0,y*TGAME.bs);c.lineTo(T_COLS*TGAME.bs,y*TGAME.bs)}c.stroke();TGAME.grid.forEach((r,y)=>r.forEach((v,x)=>{if(v)tBlock(c,x,y,T_COLORS[v])}));if(TGAME.piece){let gy=TGAME.piece.y;while(!tCollide(0,gy-TGAME.piece.y+1))gy++;TGAME.piece.matrix.forEach((r,y)=>r.forEach((v,x)=>{if(v)tBlock(c,TGAME.piece.x+x,gy+y,"#d4c29b",true)}));const progress=TGAME.active&&!TGAME.paused&&!TGAME.over&&TGAME.lastDrop&&!tCollide(0,1)?Math.min(.82,Math.max(0,(now-TGAME.lastDrop)/650)):0;TGAME.piece.matrix.forEach((r,y)=>r.forEach((v,x)=>{if(v)tBlock(c,TGAME.piece.x+x,TGAME.piece.y+y+progress,T_COLORS[TGAME.piece.type])}))}TGAME.flashes=TGAME.flashes.filter(f=>f.life>0);TGAME.flashes.forEach(f=>{c.save();c.globalAlpha=f.life*.42;c.fillStyle="#fff1b8";c.shadowColor="#8ce9e4";c.shadowBlur=18;c.fillRect(0,f.y*TGAME.bs,c.canvas.width,TGAME.bs);c.restore()});tPreview(tnext,TGAME.next)}
function tResize(){let wrap=document.querySelector(".tetris-board-wrap");if(!wrap)return;let b=Math.floor(wrap.clientWidth/T_COLS);TGAME.bs=b;let cv=tc("tetris-board");cv.width=b*T_COLS;cv.height=b*T_ROWS;if(TGAME.active)tDraw()}
function tUI(){tc("tetris-score").textContent=TGAME.score;tc("tetris-timer").textContent=tFormat(Date.now()-TGAME.started);tPreview(tnext,TGAME.next)}
function tMove(dx,dy){if(!TGAME.active||TGAME.paused||TGAME.over)return;if(!tCollide(dx,dy)){TGAME.piece.x+=dx;TGAME.piece.y+=dy;if(dy===0)TAudio.move();tDraw();tUI()}}
function tRotate(){if(!TGAME.active||TGAME.paused||TGAME.over)return;let m=TGAME.piece.matrix,rot=m[0].map((_,i)=>m.map(r=>r[i]).reverse());for(let kick of [0,1,-1,2,-2])if(!tCollide(kick,0,rot)){TGAME.piece.x+=kick;TGAME.piece.matrix=rot;TAudio.rotate();tDraw();return}}
function tLock(){TGAME.piece.matrix.forEach((r,y)=>r.forEach((v,x)=>{if(v){let yy=TGAME.piece.y+y;if(yy>=0)TGAME.grid[yy][TGAME.piece.x+x]=TGAME.piece.type}}));let cleared=0;for(let y=T_ROWS-1;y>=0;y--)if(TGAME.grid[y].every(Boolean)){TGAME.grid[y].forEach((v,x)=>tBurst(x,y,T_COLORS[v]||"#e7bd72",12));TGAME.flashes.push({y,life:1});TGAME.grid.splice(y,1);TGAME.grid.unshift(Array(T_COLS).fill(0));cleared++;y++}if(cleared){TGAME.score+=cleared*10;TGAME.floaters.push({text:"+"+(cleared*10),x:TGAME.bs*T_COLS/2,y:TGAME.bs*T_ROWS*.48,life:1.4});TAudio.clear(cleared);TGAME.shake=Math.min(8,2+cleared*2)}else TAudio.lock();tSpawn();tUI();tDraw();if(TGAME.score>=difficultySettings().tetrisGoal)tEnd(true)}
function tDrop(){if(!TGAME.active||TGAME.paused||TGAME.over)return;let distance=0;while(!tCollide(0,1)){TGAME.piece.y++;distance++}TGAME.shake=Math.max(TGAME.shake,Math.min(7,2+distance*.18));TAudio.drop();tLock()}

function tEnd(won){if(TGAME.over)return;if(won)savePersonalRecord("tetris",TGAME.score,"score",TGAME.score+" очков");if(won)recordAdventureStage("tetris","Тетрис",TGAME.score+" очков · "+formatAdventureTime(Date.now()-TGAME.started));TGAME.over=true;TAudio.over();TGAME.active=false;if(TGAME.gravityTimer){clearInterval(TGAME.gravityTimer);TGAME.gravityTimer=null}cancelAnimationFrame(TGAME.raf);let elapsed=Date.now()-TGAME.started;tc("tetris-end-title").textContent=won?"ИСПЫТАНИЕ ПРОЙДЕНО!":"ИГРА ОКОНЧЕНА";tc("tetris-end-copy").textContent=won?"Ты набрал "+difficultySettings().tetrisGoal+" очков и открыл путь к следующему испытанию.":"Башня фигур достигла вершины. Попробуй ещё раз.";tc("tetris-end-time").textContent=tFormat(elapsed)+" · "+TGAME.score+" очков";tc("tetris-next").hidden=!won;tc("tetris-retry").textContent=won?"Повторить раунд":"Попробовать снова";tc("tetris-end").classList.add("open");}
function tGravity(){if(!TGAME.active||TGAME.paused||TGAME.over)return;if(tCollide(0,1))tLock();else{TGAME.piece.y++;tDraw();tUI()}}
function tLoop(now){if(!TGAME.active)return;if(!TGAME.paused&&!TGAME.over){if(!TGAME.lastDrop)TGAME.lastDrop=now;if(now-TGAME.lastDrop>=650){TGAME.lastDrop+=650;tGravity();if(!TGAME.active)return}if(TGAME.shake>.2){TGAME.shake*=.84;tc("tetris-shell").style.transform="translate("+((Math.random()-.5)*TGAME.shake)+"px,"+((Math.random()-.5)*TGAME.shake)+"px)"}else{TGAME.shake=0;tc("tetris-shell").style.transform=""}TGAME.particles=TGAME.particles.filter(p=>p.life>.035);TGAME.particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.22;p.vx*=.99;p.life-=.022});TGAME.flashes.forEach(f=>f.life-=.055);TGAME.floaters=TGAME.floaters.filter(f=>f.life>0);TGAME.floaters.forEach(f=>{f.y-=.8;f.life-=.018});tDraw(now);const fx=tctx;TGAME.particles.forEach(p=>{fx.save();fx.globalAlpha=Math.max(0,p.life);fx.fillStyle=p.color;fx.shadowColor=p.color;fx.shadowBlur=9;fx.beginPath();fx.arc(p.x,p.y,p.size,0,Math.PI*2);fx.fill();fx.restore()});TGAME.floaters.forEach(f=>{fx.save();fx.globalAlpha=Math.min(1,f.life);fx.font="bold 24px Cinzel";fx.textAlign="center";fx.lineWidth=3;fx.strokeStyle="#062027";fx.strokeText(f.text,f.x,f.y);fx.fillStyle="#ffe0a2";fx.shadowColor="#e9b86c";fx.shadowBlur=12;fx.fillText(f.text,f.x,f.y);fx.restore()});tc("tetris-timer").textContent=tFormat(Date.now()-TGAME.started)}TGAME.raf=requestAnimationFrame(tLoop)}
function startTetris(){applyDifficultySelection();stopTimer();finished=true;if(TGAME.gravityTimer){clearInterval(TGAME.gravityTimer);TGAME.gravityTimer=null}showScreen("tetris-game");Object.keys(TINPUT.timers).forEach(k=>TINPUT.clear(k));Object.assign(TGAME,{active:true,paused:false,over:false,grid:Array.from({length:T_ROWS},()=>Array(T_COLS).fill(0)),bag:[],piece:null,next:tBag(),score:0,started:Date.now(),lastDrop:0,particles:[],floaters:[],flashes:[],shake:0});tc("tetris-shell").style.transform="";tc("tetris-pause").classList.remove("open");tc("tetris-end").classList.remove("open");tSpawn();tResize();tUI();TGAME.lastDrop=0;cancelAnimationFrame(TGAME.raf);TGAME.raf=requestAnimationFrame(tLoop)}
function tPause(){if(!TGAME.active||TGAME.over)return;Object.keys(TINPUT.timers).forEach(k=>TINPUT.clear(k));TGAME.paused=!TGAME.paused;if(TGAME.paused){if(TGAME.gravityTimer){clearInterval(TGAME.gravityTimer);TGAME.gravityTimer=null}}else{TGAME.lastDrop=0}tc("tetris-pause").classList.toggle("open",TGAME.paused)}
function tExit(){TGAME.active=false;TGAME.paused=false;if(TGAME.gravityTimer){clearInterval(TGAME.gravityTimer);TGAME.gravityTimer=null}cancelAnimationFrame(TGAME.raf);Object.keys(TINPUT.timers).forEach(k=>TINPUT.clear(k));tc("tetris-shell").style.transform="";showScreen("home")}
function tAction(code){if(!TGAME.active||TGAME.paused||TGAME.over)return;if(code==="ArrowLeft")tMove(-1,0);else if(code==="ArrowRight")tMove(1,0);else if(code==="ArrowDown")tMove(0,1);else if(code==="ArrowUp")tRotate();else if(code==="Space")tDrop();}
const TINPUT={timers:{},clear(code){const timer=this.timers[code];if(!timer)return;clearTimeout(timer.delay);clearInterval(timer.repeat);delete this.timers[code]},press(code){if(!TGAME.active||TGAME.paused||TGAME.over||this.timers[code])return;TAudio.resume();tAction(code);if(code!=="ArrowLeft"&&code!=="ArrowRight")return;const timer={delay:null,repeat:null};this.timers[code]=timer;timer.delay=setTimeout(()=>{if(!TGAME.active||TGAME.paused||TGAME.over){this.clear(code);return}timer.repeat=setInterval(()=>{if(!TGAME.active||TGAME.paused||TGAME.over){this.clear(code);return}tAction(code)},88)},190)}};
document.addEventListener("keydown",e=>{if(!document.querySelector("#screen-tetris-game.active"))return;if(e.code==="Enter"&&TGAME.over&&!tc("tetris-next").hidden){e.preventDefault();minesStart();return}if(["ArrowLeft","ArrowRight","ArrowDown","ArrowUp","Space"].includes(e.code)){e.preventDefault();if(!e.repeat)TINPUT.press(e.code)}if(e.code==="Escape"||e.code==="KeyP"){e.preventDefault();tPause()}});
document.addEventListener("keyup",e=>TINPUT.clear(e.code));window.addEventListener("blur",()=>Object.keys(TINPUT.timers).forEach(k=>TINPUT.clear(k)));
document.addEventListener("keyup",e=>{if(TGAME.repeat[e.code]){clearInterval(TGAME.repeat[e.code]);delete TGAME.repeat[e.code]}});
document.querySelectorAll("[data-tetris-key]").forEach(btn=>{let code=btn.dataset.tetrisKey;const down=e=>{e.preventDefault();if(btn.setPointerCapture)btn.setPointerCapture(e.pointerId);TINPUT.press(code)};const up=e=>{e.preventDefault();TINPUT.clear(code)};btn.addEventListener("pointerdown",down);["pointerup","pointercancel","pointerleave","lostpointercapture"].forEach(ev=>btn.addEventListener(ev,up))});
tc("tetris-resume").addEventListener("click",tPause);tc("tetris-pause-exit").addEventListener("click",tExit);tc("tetris-quit").addEventListener("click",tExit);tc("tetris-home").addEventListener("click",tExit);tc("tetris-retry").addEventListener("click",startTetris);tc("tetris-next").addEventListener("click",minesStart);window.addEventListener("resize",tResize);


/* ROUND III: MINESWEEPER 10x10 */
const MINES = { size:10, total:10, cells:[], active:false, first:true, flags:0, opened:0, seconds:0, timer:null, startedAt:0, won:false, holdTimer:null, held:false, resultTimer:null };
const mEl = id => document.getElementById(id);
function minesTime(){return String(Math.floor(MINES.seconds/60)).padStart(2,"0")+":"+String(MINES.seconds%60).padStart(2,"0")}
function minesHud(){mEl("mines-left").textContent=String(Math.max(0,MINES.total-MINES.flags));mEl("mines-time").textContent=minesTime()}
function minesStop(){if(MINES.timer){clearInterval(MINES.timer);MINES.timer=null}if(MINES.holdTimer){clearTimeout(MINES.holdTimer);MINES.holdTimer=null}}
function minesStart(){
  stopTimer();finished=true;TGAME.active=false;TGAME.paused=false;cancelAnimationFrame(TGAME.raf);Object.keys(TINPUT.timers).forEach(k=>TINPUT.clear(k));
  minesStop();if(MINES.resultTimer){clearTimeout(MINES.resultTimer);MINES.resultTimer=null}MINES.active=true;MINES.total=difficultySettings().mines;MINES.first=true;MINES.flags=0;MINES.opened=0;MINES.seconds=0;MINES.startedAt=0;MINES.won=false;MINES.held=false;
  showScreen("mines-game");mEl("mines-result").classList.remove("open");minesHud();minesBuild();
}
function minesBuild(){
  const board=mEl("mines-board");board.replaceChildren();MINES.cells=[];
  for(let r=0;r<MINES.size;r++){MINES.cells[r]=[];for(let c=0;c<MINES.size;c++){
    const el=document.createElement("button");el.type="button";el.className="mine-cell";el.setAttribute("role","gridcell");el.setAttribute("aria-label","Закрытая клетка");
    const cell={r,c,mine:false,count:0,open:false,flag:false,el};MINES.cells[r][c]=cell;
    el.addEventListener("contextmenu",e=>{e.preventDefault();minesFlag(cell)});
    el.addEventListener("click",e=>{if(e.detail===0||!window.matchMedia("(pointer: coarse)").matches)minesOpen(cell)});
    el.addEventListener("pointerdown",e=>{
      if(e.pointerType!=="touch")return;
      e.preventDefault();MINES.held=false;
      try{el.setPointerCapture(e.pointerId)}catch(_){}
      minesStopHold();
      MINES.holdTimer=setTimeout(()=>{MINES.holdTimer=null;MINES.held=true;minesFlag(cell)},430);
    });
    el.addEventListener("pointerup",e=>{
      if(e.pointerType!=="touch")return;
      e.preventDefault();
      if(MINES.holdTimer){clearTimeout(MINES.holdTimer);MINES.holdTimer=null;if(!MINES.held)minesOpen(cell)}
      MINES.held=false;
    });
    el.addEventListener("pointercancel",()=>{minesStopHold();MINES.held=false});
    el.addEventListener("lostpointercapture",()=>{minesStopHold();MINES.held=false});
    board.appendChild(el);
  }}
}
function minesStopHold(){if(MINES.holdTimer){clearTimeout(MINES.holdTimer);MINES.holdTimer=null}}
function minesGenerate(safeR,safeC){
  let placed=0;
  while(placed<MINES.total){const r=Math.floor(Math.random()*10),c=Math.floor(Math.random()*10);if(MINES.cells[r][c].mine||Math.abs(r-safeR)<=1&&Math.abs(c-safeC)<=1)continue;MINES.cells[r][c].mine=true;placed++}
  for(let r=0;r<10;r++)for(let c=0;c<10;c++){const cell=MINES.cells[r][c];if(cell.mine)continue;let n=0;for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(MINES.cells[r+dr]?.[c+dc]?.mine)n++;cell.count=n}
}
function minesOpen(cell){
  if(!MINES.active||cell.open||cell.flag)return;
  if(MINES.first){MINES.first=false;minesGenerate(cell.r,cell.c);MINES.startedAt=Date.now();MINES.timer=setInterval(()=>{if(!MINES.active)return;MINES.seconds=Math.floor((Date.now()-MINES.startedAt)/1000);minesHud()},250)}
  if(cell.mine){cell.open=true;cell.el.classList.add("open","mine-hit","mine-explode");cell.el.textContent="✹";minesFinish(false);return}
  const queue=[cell],seen=new Set();
  while(queue.length){const current=queue.shift(),key=current.r+","+current.c;if(seen.has(key)||current.open||current.flag||current.mine)continue;seen.add(key);current.open=true;MINES.opened++;current.el.classList.add("open","mine-opening");current.el.style.animationDelay=Math.min(MINES.opened*12,180)+"ms";current.el.setAttribute("aria-label",current.count?String(current.count):"Пустая клетка");if(current.count){current.el.textContent=String(current.count);current.el.classList.add("n"+current.count)}else{for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const next=MINES.cells[current.r+dr]?.[current.c+dc];if(next&&!next.open&&!next.flag&&!next.mine)queue.push(next)}}}
  if(MINES.opened===MINES.size*MINES.size-MINES.total)minesFinish(true);
}
function minesFlag(cell){
  if(!MINES.active||cell.open)return;
  cell.flag=!cell.flag;MINES.flags+=cell.flag?1:-1;cell.el.classList.toggle("flagged",cell.flag);cell.el.classList.remove("mine-flag-pop");if(cell.flag){void cell.el.offsetWidth;cell.el.classList.add("mine-flag-pop")}cell.el.textContent=cell.flag?"🚩":"";cell.el.setAttribute("aria-label",cell.flag?"Флажок":"Закрытая клетка");minesHud();
}
function minesFinish(won){
  if(!MINES.active)return;if(won)savePersonalRecord("mines",Math.max(0,Date.now()-MINES.startedAt),"time",minesTime());if(won)recordAdventureStage("mines","Сапёр",minesTime());MINES.active=false;MINES.won=won;minesStop();if(MINES.startedAt)MINES.seconds=Math.floor((Date.now()-MINES.startedAt)/1000);minesHud();
  let revealIndex=0;
  for(const row of MINES.cells)for(const cell of row){
    if(cell.mine){cell.el.classList.add("open","mine-revealed","mine-reveal-stagger");cell.el.classList.remove("flagged");cell.el.style.animationDelay=(revealIndex*22)+"ms";cell.el.textContent="✹";cell.el.setAttribute("aria-label","Мина");revealIndex++}
    else if(cell.flag){cell.el.classList.add("wrong-flag")}
  }
  mEl("mines-result-symbol").textContent=won?"✦":"✹";mEl("mines-result-title").textContent=won?"ИСПЫТАНИЕ ПРОЙДЕНО!":"МИНА ОБНАРУЖЕНА";mEl("mines-result-copy").textContent=won?"Все безопасные клетки открыты. Путь к следующему испытанию открыт.":"Попробуй ещё раз — первая клетка снова будет безопасной.";mEl("mines-result-time").textContent=minesTime();mEl("mines-next").hidden=!won;
  MINES.resultTimer=setTimeout(()=>{if(!MINES.active)mEl("mines-result").classList.add("open")},Math.min(650,revealIndex*22+180));
}
function minesNext(){
  if(MINES.resultTimer){clearTimeout(MINES.resultTimer);MINES.resultTimer=null;}
  MINES.active=false;
  minesStop();
  mEl("mines-result").classList.remove("open");
  // Switch screens first so navigation still succeeds if round initialization hits an error.
  showScreen("flags-game");
  flagStart();
}
mEl("mines-reset").addEventListener("click",minesStart);mEl("mines-retry").addEventListener("click",minesStart);
mEl("mines-next").onclick=()=>minesNext();mEl("mines-home").addEventListener("click",()=>{minesStop();MINES.active=false;showScreen("home")});mEl("mines-quit").addEventListener("click",()=>{minesStop();MINES.active=false;showScreen("home")});

/* ROUND IV: FLAG MASTER — country database and quiz adapted from game-flag */
const FLAG_DATABASE=[
            ["af", "🇦🇫", "Афганистан", "Afghanistan", "Asia"], ["al", "🇦🇱", "Албания", "Albania", "Europe"],
            ["dz", "🇩🇿", "Алжир", "Algeria", "Africa"], ["ad", "🇦🇩", "Андорра", "Andorra", "Europe"],
            ["ao", "🇦🇴", "Ангола", "Angola", "Africa"], ["ag", "🇦🇬", "Антигуа", "Antigua", "America"],
            ["ar", "🇦🇷", "Аргентина", "Argentina", "America"], ["am", "🇦🇲", "Армения", "Armenia", "Asia"],
            ["au", "🇦🇺", "Австралия", "Australia", "Oceania"], ["at", "🇦🇹", "Австрия", "Austria", "Europe"],
            ["az", "🇦🇿", "Азербайджан", "Azerbaijan", "Asia"], ["bs", "🇧🇸", "Багамы", "Bahamas", "America"],
            ["bh", "🇧🇭", "Бахрейн", "Bahrain", "Asia"], ["bd", "🇧🇩", "Бангладеш", "Bangladesh", "Asia"],
            ["bb", "🇧🇧", "Барбадос", "Barbados", "America"], ["by", "🇧🇾", "Беларусь", "Belarus", "Europe"],
            ["be", "🇧🇪", "Бельгия", "Belgium", "Europe"], ["bz", "🇧🇿", "Белиз", "Belize", "America"],
            ["bj", "🇧🇯", "Бенин", "Benin", "Africa"], ["bt", "🇧🇹", "Бутан", "Bhutan", "Asia"],
            ["bo", "🇧🇴", "Боливия", "Bolivia", "America"], ["ba", "🇧🇦", "Босния", "Bosnia", "Europe"],
            ["bw", "🇧🇼", "Ботсвана", "Botswana", "Africa"], ["br", "🇧🇷", "Бразилия", "Brazil", "America"],
            ["bn", "🇧🇳", "Бруней", "Brunei", "Asia"], ["bg", "🇧🇬", "Болгария", "Bulgaria", "Europe"],
            ["bf", "🇧🇫", "Буркина-Фасо", "Burkina Faso", "Africa"], ["bi", "🇧🇮", "Бурунди", "Burundi", "Africa"],
            ["kh", "🇰🇭", "Камбоджа", "Cambodia", "Asia"], ["cm", "🇨🇲", "Камерун", "Cameroon", "Africa"],
            ["ca", "🇨🇦", "Канада", "Canada", "America"], ["cv", "🇨🇻", "Кабо-Верде", "Cape Verde", "Africa"],
            ["cf", "🇨🇫", "ЦАР", "CAR", "Africa"], ["td", "🇹🇩", "Чад", "Chad", "Africa"],
            ["cl", "🇨🇱", "Чили", "Chile", "America"], ["cn", "🇨🇳", "Китай", "China", "Asia"],
            ["co", "🇨🇴", "Колумбия", "Colombia", "America"], ["km", "🇰🇲", "Коморы", "Comoros", "Africa"],
            ["cg", "🇨🇬", "Конго", "Congo", "Africa"], ["cr", "🇨🇷", "Коста-Рика", "Costa Rica", "America"],
            ["hr", "🇭🇷", "Хорватия", "Croatia", "Europe"], ["cu", "🇨🇺", "Куба", "Cuba", "America"],
            ["cy", "🇨🇾", "Кипр", "Cyprus", "Europe"], ["cz", "🇨🇿", "Чехия", "Czechia", "Europe"],
            ["dk", "🇩🇰", "Дания", "Denmark", "Europe"], ["dj", "🇩🇯", "Джибути", "Djibouti", "Africa"],
            ["dm", "🇩🇲", "Доминика", "Dominica", "America"], ["do", "🇩🇴", "Доминикана", "Dominican Rep.", "America"],
            ["ec", "🇪🇨", "Эквадор", "Ecuador", "America"], ["eg", "🇪🇬", "Египет", "Egypt", "Africa"],
            ["sv", "🇸🇻", "Сальвадор", "El Salvador", "America"], ["gq", "🇬🇶", "Экв. Гвинея", "Eq. Guinea", "Africa"],
            ["er", "🇪🇷", "Эритрея", "Eritrea", "Africa"], ["ee", "🇪🇪", "Эстония", "Estonia", "Europe"],
            ["et", "🇪🇹", "Эфиопия", "Ethiopia", "Africa"], ["fj", "🇫🇯", "Фиджи", "Fiji", "Oceania"],
            ["fi", "🇫🇮", "Финляндия", "Finland", "Europe"], ["fr", "🇫🇷", "Франция", "France", "Europe"],
            ["ga", "🇬🇦", "Габон", "Gabon", "Africa"], ["gm", "🇬🇲", "Гамбия", "Gambia", "Africa"],
            ["ge", "🇬🇪", "Грузия", "Georgia", "Asia"], ["de", "🇩🇪", "Германия", "Germany", "Europe"],
            ["gh", "🇬🇭", "Гана", "Ghana", "Africa"], ["gr", "🇬🇷", "Греция", "Greece", "Europe"],
            ["gd", "🇬🇩", "Гренада", "Grenada", "America"], ["gt", "🇬🇹", "Гватемала", "Guatemala", "America"],
            ["gn", "🇬🇳", "Гвинея", "Guinea", "Africa"], ["gw", "🇬🇼", "Гвинея-Бисау", "Guinea-Bissau", "Africa"],
            ["gy", "🇬🇾", "Гайана", "Guyana", "America"], ["ht", "🇭🇹", "Гаити", "Haiti", "America"],
            ["hn", "🇭🇳", "Гондурас", "Honduras", "America"], ["hu", "🇭🇺", "Венгрия", "Hungary", "Europe"],
            ["is", "🇮🇸", "Исландия", "Iceland", "Europe"], ["in", "🇮🇳", "Индия", "India", "Asia"],
            ["id", "🇮🇩", "Индонезия", "Indonesia", "Asia"], ["ir", "🇮🇷", "Иран", "Iran", "Asia"],
            ["iq", "🇮🇶", "Ирак", "Iraq", "Asia"], ["ie", "🇮🇪", "Ирландия", "Ireland", "Europe"],
            ["it", "🇮🇹", "Италия", "Italy", "Europe"], ["jm", "🇯🇲", "Ямайка", "Jamaica", "America"],
            ["jp", "🇯🇵", "Япония", "Japan", "Asia"], ["jo", "🇯🇴", "Иордания", "Jordan", "Asia"],
            ["kz", "🇰🇿", "Казахстан", "Kazakhstan", "Asia"], ["ke", "🇰🇪", "Кения", "Kenya", "Africa"],
            ["ki", "🇰🇮", "Кирибати", "Kiribati", "Oceania"], ["kp", "🇰🇵", "Сев. Корея", "North Korea", "Asia"],
            ["kr", "🇰🇷", "Юж. Корея", "South Korea", "Asia"], ["kw", "🇰🇼", "Кувейт", "Kuwait", "Asia"],
            ["kg", "🇰🇬", "Кыргызстан", "Kyrgyzstan", "Asia"], ["la", "🇱🇦", "Лаос", "Laos", "Asia"],
            ["lv", "🇱🇻", "Латвия", "Latvia", "Europe"], ["lb", "🇱🇧", "Ливан", "Lebanon", "Asia"],
            ["ls", "🇱🇸", "Лесото", "Lesotho", "Africa"], ["lr", "🇱🇷", "Либерия", "Liberia", "Africa"],
            ["ly", "🇱🇾", "Ливия", "Libya", "Africa"], ["li", "🇱🇮", "Лихтенштейн", "Liechtenstein", "Europe"],
            ["lt", "🇱🇹", "Литва", "Lithuania", "Europe"], ["lu", "🇱🇺", "Люксембург", "Luxembourg", "Europe"],
            ["mg", "🇲🇬", "Мадагаскар", "Madagascar", "Africa"], ["mw", "🇲🇼", "Малави", "Malawi", "Africa"],
            ["my", "🇲🇾", "Малайзия", "Malaysia", "Asia"], ["mv", "🇲🇻", "Мальдивы", "Maldives", "Asia"],
            ["ml", "🇲🇱", "Мали", "Mali", "Africa"], ["mt", "🇲🇹", "Мальта", "Malta", "Europe"],
            ["mh", "🇲🇭", "Маршалловы о-ва", "Marshall Is.", "Oceania"], ["mr", "🇲🇷", "Мавритания", "Mauritania", "Africa"],
            ["mu", "🇲🇺", "Маврикий", "Mauritius", "Africa"], ["mx", "🇲🇽", "Мексика", "Mexico", "America"],
            ["fm", "🇫🇲", "Микронезия", "Micronesia", "Oceania"], ["md", "🇲🇩", "Молдова", "Moldova", "Europe"],
            ["mc", "🇲🇨", "Монако", "Monaco", "Europe"], ["mn", "🇲🇳", "Монголия", "Mongolia", "Asia"],
            ["me", "🇲🇪", "Черногория", "Montenegro", "Europe"], ["ma", "🇲🇦", "Марокко", "Morocco", "Africa"],
            ["mz", "🇲🇿", "Мозамбик", "Mozambique", "Africa"], ["mm", "🇲🇲", "Мьянма", "Myanmar", "Asia"],
            ["na", "🇳🇦", "Намибия", "Namibia", "Africa"], ["nr", "🇳🇷", "Науру", "Nauru", "Oceania"],
            ["np", "🇳🇵", "Непал", "Nepal", "Asia"], ["nl", "🇳🇱", "Нидерланды", "Netherlands", "Europe"],
            ["nz", "🇳🇿", "Новая Зеландия", "New Zealand", "Oceania"], ["ni", "🇳🇮", "Никарагуа", "Nicaragua", "America"],
            ["ne", "🇳🇪", "Нигер", "Niger", "Africa"], ["ng", "🇳🇬", "Нигерия", "Nigeria", "Africa"],
            ["mk", "🇲🇰", "Сев. Македония", "North Macedonia", "Europe"], ["no", "🇳🇴", "Норвегия", "Norway", "Europe"],
            ["om", "🇴🇲", "Оман", "Oman", "Asia"], ["pk", "🇵🇰", "Пакистан", "Pakistan", "Asia"],
            ["pw", "🇵🇼", "Палау", "Palau", "Oceania"], ["pa", "🇵🇦", "Панама", "Panama", "America"],
            ["pg", "🇵🇬", "Папуа-Н.Гвинея", "Papua New Guinea", "Oceania"], ["py", "🇵🇾", "Парагвай", "Paraguay", "America"],
            ["pe", "🇵🇪", "Перу", "Peru", "America"], ["ph", "🇵🇭", "Филиппины", "Philippines", "Asia"],
            ["pl", "🇵🇱", "Польша", "Poland", "Europe"], ["pt", "🇵🇹", "Португалия", "Portugal", "Europe"],
            ["qa", "🇶🇦", "Катар", "Qatar", "Asia"], ["ro", "🇷🇴", "Румыния", "Romania", "Europe"],
            ["ru", "🇷🇺", "Россия", "Russia", "Europe"], ["rw", "🇷🇼", "Руанда", "Rwanda", "Africa"],
            ["kn", "🇰🇳", "Сент-Китс", "Saint Kitts", "America"], ["lc", "🇱🇨", "Сент-Люсия", "Saint Lucia", "America"],
            ["vc", "🇻🇨", "Сент-Винсент", "Saint Vincent", "America"], ["ws", "🇼🇸", "Самоа", "Samoa", "Oceania"],
            ["sm", "🇸🇲", "Сан-Марино", "San Marino", "Europe"], ["st", "🇸🇹", "Сан-Томе", "Sao Tome", "Africa"],
            ["sa", "🇸🇦", "Саудовская Аравия", "Saudi Arabia", "Asia"], ["sn", "🇸🇳", "Сенегал", "Senegal", "Africa"],
            ["rs", "🇷🇸", "Сербия", "Serbia", "Europe"], ["sc", "🇸🇨", "Сейшелы", "Seychelles", "Africa"],
            ["sl", "🇸🇱", "Сьерра-Леоне", "Sierra Leone", "Africa"], ["sg", "🇸🇬", "Сингапур", "Singapore", "Asia"],
            ["sk", "🇸🇰", "Словакия", "Slovakia", "Europe"], ["si", "🇸🇮", "Словения", "Slovenia", "Europe"],
            ["sb", "🇸🇧", "Соломоновы о-ва", "Solomon Is.", "Oceania"], ["so", "🇸🇴", "Сомали", "Somalia", "Africa"],
            ["za", "🇿🇦", "ЮАР", "South Africa", "Africa"], ["es", "🇪🇸", "Испания", "Spain", "Europe"],
            ["lk", "🇱🇰", "Шри-Ланка", "Sri Lanka", "Asia"], ["sd", "🇸🇩", "Судан", "Sudan", "Africa"],
            ["sr", "🇸🇷", "Суринам", "Suriname", "America"], ["se", "🇸🇪", "Швеция", "Sweden", "Europe"],
            ["ch", "🇨🇭", "Швейцария", "Switzerland", "Europe"], ["sy", "🇸🇾", "Сирия", "Syria", "Asia"],
            ["tw", "🇹🇼", "Тайвань", "Taiwan", "Asia"], ["tj", "🇹🇯", "Таджикистан", "Tajikistan", "Asia"],
            ["tz", "🇹🇿", "Танзания", "Tanzania", "Africa"], ["th", "🇹🇭", "Таиланд", "Thailand", "Asia"],
            ["tl", "🇹🇱", "Тимор-Лешти", "Timor-Leste", "Asia"], ["tg", "🇹🇬", "Того", "Togo", "Africa"],
            ["to", "🇹🇴", "Тонга", "Tonga", "Oceania"], ["tt", "🇹🇹", "Тринидад", "Trinidad", "America"],
            ["tn", "🇹🇳", "Тунис", "Tunisia", "Africa"], ["tr", "🇹🇷", "Турция", "Turkey", "Asia"],
            ["tm", "🇹🇲", "Туркменистан", "Turkmenistan", "Asia"], ["tv", "🇹🇻", "Тувалу", "Tuvalu", "Oceania"],
            ["ug", "🇺🇬", "Уганда", "Uganda", "Africa"], ["ua", "🇺🇦", "Украина", "Ukraine", "Europe"],
            ["ae", "🇦🇪", "ОАЭ", "UAE", "Asia"], ["gb", "🇬🇧", "Великобритания", "UK", "Europe"],
            ["us", "🇺🇸", "США", "USA", "America"], ["uy", "🇺🇾", "Уругвай", "Uruguay", "America"],
            ["uz", "🇺🇿", "Узбекистан", "Uzbekistan", "Asia"], ["vu", "🇻🇺", "Вануату", "Vanuatu", "Oceania"],
            ["va", "🇻🇦", "Ватикан", "Vatican", "Europe"], ["ve", "🇻🇪", "Венесуэла", "Venezuela", "America"],
            ["vn", "🇻🇳", "Вьетнам", "Vietnam", "Asia"], ["ye", "🇾🇪", "Йемен", "Yemen", "Asia"],
            ["zm", "🇿🇲", "Замбия", "Zambia", "Africa"], ["zw", "🇿🇼", "Зимбабве", "Zimbabwe", "Africa"]
        ];
const FLAGROUND={active:false,queue:[],total:10,index:0,score:0,locked:false,startedAt:0,won:false,nextTimer:null};
function flagShuffle(items){const arr=items.slice();for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
function flagElapsed(){const ms=Math.max(0,Date.now()-FLAGROUND.startedAt);return String(Math.floor(ms/60000)).padStart(2,"0")+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")}
function flagStart(){
  if(FLAGROUND.nextTimer){clearTimeout(FLAGROUND.nextTimer);FLAGROUND.nextTimer=null}
  stopTimer();finished=true;TGAME.active=false;MINES.active=false;minesStop();FLAGROUND.active=true;FLAGROUND.index=0;FLAGROUND.score=0;FLAGROUND.locked=false;FLAGROUND.won=false;FLAGROUND.target=difficultySettings().flagTarget;FLAGROUND.startedAt=Date.now();FLAGROUND.queue=flagShuffle(FLAG_DATABASE).slice(0,FLAGROUND.total);
  showScreen("flags-game");mEl("flags-result").classList.remove("open");flagRender();
}
function flagRender(){
  if(!FLAGROUND.active)return;
  if(FLAGROUND.index>=FLAGROUND.total){flagFinish();return}
  FLAGROUND.locked=false;
  const current=FLAGROUND.queue[FLAGROUND.index];
  mEl("flags-score").textContent=FLAGROUND.score+" / "+FLAGROUND.total;
  mEl("flags-progress-text").textContent=(FLAGROUND.index+1)+" / "+FLAGROUND.total;
  mEl("flags-progress-fill").style.width=(FLAGROUND.index/FLAGROUND.total*100)+"%";
  mEl("flags-time").textContent=flagElapsed();
  const flag=mEl("flags-emoji");flag.textContent=current[1];flag.classList.remove("pop");void flag.offsetWidth;flag.classList.add("pop");
  const container=mEl("flags-options");
  container.className="flags-options";
  container.replaceChildren();
  container.style.display="grid";
  container.style.visibility="visible";
  container.style.opacity="1";
  const decoys=FLAG_DATABASE.filter(item=>item[0]!==current[0]);
  const options=flagShuffle([current,...flagShuffle(decoys).slice(0,3)]);
  options.forEach((option,index)=>{
    const button=document.createElement("button");
    button.type="button";
    button.className="flags-option";
    button.textContent=option[2];
    button.setAttribute("aria-label","Ответ: "+option[2]);
    button.style.setProperty("--option-index",String(index));
    button.addEventListener("click",()=>flagAnswer(option,button,current));
    container.appendChild(button);
  });
  const feedback=mEl("flags-feedback");
  feedback.className="flags-feedback";
  feedback.textContent="Выбери правильный ответ";
}
function flagAnswer(selected,button,correct){
  if(!FLAGROUND.active||FLAGROUND.locked)return;FLAGROUND.locked=true;
  const buttons=[...mEl("flags-options").querySelectorAll("button")];buttons.forEach(b=>b.disabled=true);
  const good=selected===correct;
  if(good){
    FLAGROUND.score++;
    button.classList.add("correct","answer-pop");
    mEl("flags-feedback").textContent="Верно! Это "+correct[2]+".";
    mEl("flags-feedback").className="flags-feedback good";
  }else{
    button.classList.add("wrong","answer-shake");
    const correctButton=buttons.find(b=>b.textContent===correct[2]);
    if(correctButton)correctButton.classList.add("correct","answer-pop");
    mEl("flags-feedback").textContent="Неверно. Правильный ответ: "+correct[2]+".";
    mEl("flags-feedback").className="flags-feedback bad";
  }
  mEl("flags-score").textContent=FLAGROUND.score+" / "+FLAGROUND.total;
  FLAGROUND.nextTimer=setTimeout(()=>{FLAGROUND.index++;flagRender()},850);
}
function flagFinish(){
  FLAGROUND.active=false;FLAGROUND.won=FLAGROUND.score>=FLAGROUND.target;if(FLAGROUND.won)savePersonalRecord("flags",FLAGROUND.score,"score",FLAGROUND.score+" / 10");if(FLAGROUND.won)recordAdventureStage("flags","Угадай флаг",FLAGROUND.score+" / "+FLAGROUND.total+" · "+flagElapsed());
  mEl("flags-progress-fill").style.width="100%";mEl("flags-progress-text").textContent=FLAGROUND.total+" / "+FLAGROUND.total;mEl("flags-time").textContent=flagElapsed();
  mEl("flags-result-symbol").textContent=FLAGROUND.won?"✦":"⚑";
  mEl("flags-result-title").textContent=FLAGROUND.won?"ИСПЫТАНИЕ ПРОЙДЕНО!":"РАУНД НЕ ПРОЙДЕН";
  mEl("flags-result-copy").textContent=FLAGROUND.won?"Ты правильно определил не менее "+FLAGROUND.target+" стран из десяти. Путь открыт.":"Нужно набрать минимум "+FLAGROUND.target+" правильных ответов из 10. Попробуй ещё раз.";
  mEl("flags-result-score").textContent=FLAGROUND.score+" / "+FLAGROUND.total;
  mEl("flags-result-time").textContent=flagElapsed();
  mEl("flags-next").hidden=!FLAGROUND.won;
  mEl("flags-result").classList.add("open");
}
function flagNext(){if(!FLAGROUND.won)return;rebusStart();}
function flagExit(){if(FLAGROUND.nextTimer){clearTimeout(FLAGROUND.nextTimer);FLAGROUND.nextTimer=null}FLAGROUND.active=false;showScreen("home")}
mEl("flags-next").addEventListener("click",flagNext);
mEl("flags-retry").addEventListener("click",flagStart);
mEl("flags-home").addEventListener("click",flagExit);
mEl("flags-quit").addEventListener("click",flagExit);




/* ROUND V: REBUS — puzzle set adapted from Ali-Good-Gaming/rebus */
const REBUS_DATA=[
{answer:"Куба",hint:"Островное государство в Карибском море.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image1.jpg"},
{answer:"Любовь",hint:"Сильное чувство, которое объединяет людей.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image2.jpg"},
{answer:"Бананы",hint:"Жёлтые тропические фрукты.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image3.jpg"},
{answer:"Водка",hint:"Традиционный крепкий напиток.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image4.jpg"},
{answer:"Пожар",hint:"Неконтролируемое горение.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image5.jpg"},
{answer:"Австрия",hint:"Европейская страна со столицей Веной.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image6.jpg"},
{answer:"Дружба",hint:"Близкие отношения между людьми.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image7.jpg"},
{answer:"Поднос",hint:"Предмет, на котором подают еду и напитки.",image:"https://raw.githubusercontent.com/Ali-Good-Gaming/rebus/main/assets/image8.jpg"}];
const REBUSROUND={active:false,won:false,queue:[],index:0,startedAt:0,timer:null,nextTimer:null,hintUsed:false,locked:false};
function rebusTime(){const s=Math.floor((Date.now()-REBUSROUND.startedAt)/1000);return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function rebusShuffle(a){const out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}return out}
function rebusStart(){
 if(REBUSROUND.timer)clearInterval(REBUSROUND.timer);if(REBUSROUND.nextTimer)clearTimeout(REBUSROUND.nextTimer);
 stopTimer();finished=true;TGAME.active=false;MINES.active=false;FLAGROUND.active=false;minesStop();
 REBUSROUND.active=true;REBUSROUND.won=false;REBUSROUND.queue=rebusShuffle(REBUS_DATA).slice(0,difficultySettings().rebusCount);REBUSROUND.index=0;REBUSROUND.startedAt=Date.now();REBUSROUND.hintUsed=false;REBUSROUND.locked=false;
 showScreen("rebus-game");mEl("rebus-result").classList.remove("open");rebusRender();
 REBUSROUND.timer=setInterval(()=>{if(REBUSROUND.active)mEl("rebus-time").textContent=rebusTime()},250);
}
function rebusRender(){
 if(!REBUSROUND.active)return;const item=REBUSROUND.queue[REBUSROUND.index];REBUSROUND.locked=false;REBUSROUND.hintUsed=false;
 mEl("rebus-progress").textContent=(REBUSROUND.index+1)+" / "+REBUSROUND.queue.length;mEl("rebus-progress-fill").style.width=(REBUSROUND.index/REBUSROUND.queue.length*100)+"%";mEl("rebus-time").textContent=rebusTime();
 const image=mEl("rebus-image");image.classList.remove("rebus-pop");image.src=item.image;void image.offsetWidth;image.classList.add("rebus-pop");
 mEl("rebus-answer").value="";mEl("rebus-answer").disabled=false;mEl("rebus-hint").textContent="";mEl("rebus-feedback").textContent="Введи ответ и нажми Enter";mEl("rebus-feedback").className="rebus-feedback";mEl("rebus-hint-button").disabled=false;mEl("rebus-hint-status").textContent="Подсказка доступна";
 setTimeout(()=>{if(REBUSROUND.active)mEl("rebus-answer").focus()},80);
}
function rebusNormalize(v){return v.toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/[^а-яa-z0-9]/g,"")}
function rebusCheck(e){
 e.preventDefault();if(!REBUSROUND.active||REBUSROUND.locked)return;
 const input=mEl("rebus-answer"),answer=REBUSROUND.queue[REBUSROUND.index].answer;
 if(rebusNormalize(input.value)===rebusNormalize(answer)){
  REBUSROUND.locked=true;input.disabled=true;mEl("rebus-feedback").textContent="Верно! Ответ: "+answer;mEl("rebus-feedback").className="rebus-feedback good";
  REBUSROUND.nextTimer=setTimeout(()=>{REBUSROUND.nextTimer=null;REBUSROUND.index++;if(REBUSROUND.index>=REBUSROUND.queue.length)rebusFinish();else rebusRender()},520);
 }else{input.classList.remove("shake");void input.offsetWidth;input.classList.add("shake");mEl("rebus-feedback").textContent="Не совсем. Попробуй ещё раз.";mEl("rebus-feedback").className="rebus-feedback bad";setTimeout(()=>input.classList.remove("shake"),380);input.select()}
}
function rebusHint(){if(!REBUSROUND.active||REBUSROUND.hintUsed)return;REBUSROUND.hintUsed=true;mEl("rebus-hint").textContent=REBUSROUND.queue[REBUSROUND.index].hint;mEl("rebus-hint-button").disabled=true;mEl("rebus-hint-status").textContent="Подсказка использована"}
function rebusFinish(){
 savePersonalRecord("rebus",Math.max(0,Date.now()-REBUSROUND.startedAt),"time",rebusTime());
 recordAdventureStage("rebus","Ребусы",REBUSROUND.queue.length+" / "+REBUSROUND.queue.length+" · "+rebusTime());REBUSROUND.active=false;REBUSROUND.won=true;if(REBUSROUND.timer){clearInterval(REBUSROUND.timer);REBUSROUND.timer=null}
 const elapsed=rebusTime();mEl("rebus-time").textContent=elapsed;mEl("rebus-progress").textContent=REBUSROUND.queue.length+" / "+REBUSROUND.queue.length;mEl("rebus-progress-fill").style.width="100%";mEl("rebus-result-symbol").textContent="✦";mEl("rebus-result-title").textContent="ИСПЫТАНИЕ ПРОЙДЕНО!";mEl("rebus-result-copy").textContent="Все "+REBUSROUND.queue.length+" ребусов разгаданы. Путь к последнему испытанию открыт.";mEl("rebus-result-time").textContent=elapsed;mEl("rebus-result").classList.add("open");
}
function rebusNext(){if(!REBUSROUND.won)return;worldStart()}
function rebusExit(){REBUSROUND.active=false;if(REBUSROUND.timer){clearInterval(REBUSROUND.timer);REBUSROUND.timer=null}if(REBUSROUND.nextTimer){clearTimeout(REBUSROUND.nextTimer);REBUSROUND.nextTimer=null}showScreen("home")}

mEl("rebus-answer-form").addEventListener("submit",rebusCheck);mEl("rebus-hint-button").addEventListener("click",rebusHint);mEl("rebus-next").addEventListener("click",rebusNext);mEl("rebus-retry").addEventListener("click",rebusStart);mEl("rebus-home").addEventListener("click",rebusExit);mEl("rebus-quit").addEventListener("click",rebusExit);


/* ROUND VI — WHERE AM I? Mapillary public embed; no API key or token in the client. */
const WORLD_LOCATIONS = [
  { imageKey:"1428683401533310", country:"Нидерланды", mapUrl:"https://www.mapillary.com/app/?pKey=1428683401533310" }
];
const WORLD_CHOICES = ["Нидерланды","Германия","Бельгия","Дания"];
const WORLDROUND = {active:false,done:false,timer:null,seconds:60,location:null};
function worldStop(){
  WORLDROUND.active=false;
  if(WORLDROUND.timer){clearInterval(WORLDROUND.timer);WORLDROUND.timer=null}
}
function worldShuffle(items){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}
  return result;
}
function worldStart(){
  worldStop();
  if(REBUSROUND.timer){clearInterval(REBUSROUND.timer);REBUSROUND.timer=null}
  REBUSROUND.active=false;
  if(TGAME.gravityTimer){clearInterval(TGAME.gravityTimer);TGAME.gravityTimer=null}
  if(MINES.timer||MINES.holdTimer)minesStop();
  if(FLAGROUND.timer){clearInterval(FLAGROUND.timer);FLAGROUND.timer=null}
  stopTimer();finished=true;
  WORLDROUND.active=true;WORLDROUND.done=false;WORLDROUND.seconds=difficultySettings().worldSeconds;
  WORLDROUND.location=WORLD_LOCATIONS[Math.floor(Math.random()*WORLD_LOCATIONS.length)];
  showScreen("world-game");
  const loc=WORLDROUND.location;
  const viewer=mEl("world-viewer");
  viewer.src="https://www.mapillary.com/embed?image_key="+encodeURIComponent(loc.imageKey)+"&style=photo";
  mEl("world-open-mapillary").href=loc.mapUrl;
  mEl("world-result").classList.remove("open");
  mEl("world-time").textContent="00:"+String(WORLDROUND.seconds).padStart(2,"0");
  mEl("world-feedback").textContent="Выбери один вариант ответа.";
  mEl("world-feedback").className="world-feedback";
  const choices=worldShuffle(WORLD_CHOICES);
  const options=mEl("world-options");options.replaceChildren();
  choices.forEach((country,index)=>{
    const button=document.createElement("button");
    button.type="button";button.className="world-option";button.textContent=country;
    button.addEventListener("click",()=>worldGuess(country,button));
    options.appendChild(button);
  });
  WORLDROUND.timer=setInterval(()=>{
    if(!WORLDROUND.active||WORLDROUND.done)return;
    WORLDROUND.seconds--;
    mEl("world-time").textContent="00:"+String(Math.max(0,WORLDROUND.seconds)).padStart(2,"0");
    if(WORLDROUND.seconds<=0)worldFinish(false,true);
  },1000);
}
function worldGuess(country,button){
  if(!WORLDROUND.active||WORLDROUND.done)return;
  const correct=country===WORLDROUND.location.country;
  mEl("world-options").querySelectorAll("button").forEach(option=>{
    option.disabled=true;
    if(option.textContent===WORLDROUND.location.country)option.classList.add("correct");
  });
  if(!correct)button.classList.add("wrong");
  worldFinish(correct,false);
}
function worldFinish(correct,timeout){
  if(WORLDROUND.done)return;
  if(correct)savePersonalRecord("world",Math.max(0,(difficultySettings().worldSeconds-WORLDROUND.seconds)*1000),"time",String(difficultySettings().worldSeconds-WORLDROUND.seconds)+" сек");
  recordAdventureStage("world","Где это?",(correct?"Верно":"Не угадано")+" · "+(difficultySettings().worldSeconds-WORLDROUND.seconds)+" сек");
  WORLDROUND.done=true;worldStop();
  mEl("world-result-symbol").textContent=correct?"✦":"⌖";
  mEl("world-result-title").textContent=correct?"Страна угадана!":"Локация раскрыта";
  mEl("world-result-copy").textContent=timeout?"Время вышло. В следующий раз присмотрись к дорожным знакам и окружению.":(correct?"Отличная наблюдательность!":"Не угадал. Запомни эту местность — пригодится в следующий раз.");
  mEl("world-result-country").textContent=WORLDROUND.location.country;
  mEl("world-feedback").textContent=correct?"Верно! Это "+WORLDROUND.location.country+".":"Правильный ответ: "+WORLDROUND.location.country+".";
  mEl("world-feedback").className="world-feedback "+(correct?"good":"bad");
  mEl("world-result").classList.add("open");
}
function worldExit(){
  worldStop();
  mEl("world-viewer").src="about:blank";
  showScreen("home");
}
mEl("world-retry").addEventListener("click",worldStart);
mEl("world-finale").addEventListener("click",()=>{renderAdventureSummary();showScreen("finale")});
mEl("finale-replay").addEventListener("click",()=>{beginAdventure();openNumberGame()});
mEl("finale-home").addEventListener("click",()=>showScreen("home"));
mEl("world-home").addEventListener("click",worldExit);
mEl("world-quit").addEventListener("click",worldExit);

/* Local records and in-game pause controls. */
let activePause=null;
function pauseGame(screen){
  if(activePause)return;
  if(screen==="tetris-game"){if(TGAME.active&&!TGAME.paused)tPause();return}
  const overlay=document.getElementById("ali-game-pause");
  if(!overlay)return;
  const now=Date.now(),state={screen,at:now};
  if(screen==="number-game"){
    if(finished)return;stopTimer();input.disabled=true;
  }else if(screen==="mines-game"){
    if(!MINES.active)return;if(MINES.timer){clearInterval(MINES.timer);MINES.timer=null}
  }else if(screen==="flags-game"){
    if(!FLAGROUND.active||FLAGROUND.locked)return;
  }else if(screen==="rebus-game"){
    if(!REBUSROUND.active||REBUSROUND.locked)return;
    if(REBUSROUND.timer){clearInterval(REBUSROUND.timer);REBUSROUND.timer=null}
  }else if(screen==="world-game"){
    if(!WORLDROUND.active||WORLDROUND.done)return;
    if(WORLDROUND.timer){clearInterval(WORLDROUND.timer);WORLDROUND.timer=null}
  }else return;
  activePause=state;overlay.classList.add("open");overlay.setAttribute("aria-hidden","false");
}
function resumeGame(){
  if(!activePause)return;
  const state=activePause,delta=Date.now()-state.at;activePause=null;
  document.getElementById("ali-game-pause").classList.remove("open");
  document.getElementById("ali-game-pause").setAttribute("aria-hidden","true");
  if(state.screen==="number-game"){
    startedAt+=delta;input.disabled=false;updateTimer();input.focus();
  }else if(state.screen==="mines-game"){
    if(MINES.startedAt)MINES.startedAt+=delta;
    if(MINES.active&&MINES.startedAt)MINES.timer=setInterval(()=>{MINES.seconds=Math.floor((Date.now()-MINES.startedAt)/1000);minesHud()},250);
  }else if(state.screen==="flags-game"){
    FLAGROUND.startedAt+=delta;
  }else if(state.screen==="rebus-game"){
    REBUSROUND.startedAt+=delta;
    if(REBUSROUND.active)REBUSROUND.timer=setInterval(()=>{if(REBUSROUND.active)mEl("rebus-time").textContent=rebusTime()},250);
  }else if(state.screen==="world-game"){
    if(WORLDROUND.active&&!WORLDROUND.done)WORLDROUND.timer=setInterval(()=>{
      WORLDROUND.seconds--;mEl("world-time").textContent="00:"+String(Math.max(0,WORLDROUND.seconds)).padStart(2,"0");
      if(WORLDROUND.seconds<=0)worldFinish(false,true);
    },1000);
  }
}
function leavePausedGame(){
  const screen=activePause?.screen;activePause=null;
  const overlay=document.getElementById("ali-game-pause");if(overlay){overlay.classList.remove("open");overlay.setAttribute("aria-hidden","true")}
  if(screen==="number-game"){stopTimer();finished=true;input.disabled=true}
  if(screen==="mines-game"){minesStop();MINES.active=false}
  if(screen==="flags-game"){if(FLAGROUND.nextTimer)clearTimeout(FLAGROUND.nextTimer);FLAGROUND.active=false}
  if(screen==="rebus-game"){if(REBUSROUND.timer)clearInterval(REBUSROUND.timer);REBUSROUND.active=false}
  if(screen==="world-game")worldStop();
  showScreen("home");
}
function installPauseControls(){
  const screens=["number-game","tetris-game","mines-game","flags-game","rebus-game","world-game"];
  screens.forEach(name=>{
    const screen=document.getElementById("screen-"+name);if(!screen)return;
    const button=document.createElement("button");button.type="button";button.className="game-pause-button";button.setAttribute("aria-label","Приостановить игру");button.title="Пауза";
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="4" width="4" height="16" rx="1.5"></rect><rect x="14" y="4" width="4" height="16" rx="1.5"></rect></svg>';
    button.addEventListener("click",()=>name==="tetris-game"?tPause():pauseGame(name));
    const topLine=screen.querySelector(".number-topline");if(topLine)topLine.appendChild(button);else screen.appendChild(button);
  });
  const overlay=document.createElement("div");overlay.id="ali-game-pause";overlay.className="ali-game-pause";overlay.setAttribute("aria-hidden","true");
  overlay.innerHTML='<div class="ali-game-pause-card" role="dialog" aria-modal="true" aria-labelledby="ali-pause-title"><span>Ⅱ</span><h2 id="ali-pause-title">Пауза</h2><p>Можно немного передохнуть. Игра подождёт.</p><button class="parchment" id="ali-pause-resume" type="button">Продолжить</button><button class="parchment" id="ali-pause-exit" type="button">Выйти в меню</button></div>';
  document.body.appendChild(overlay);
  document.getElementById("ali-pause-resume").addEventListener("click",resumeGame);
  document.getElementById("ali-pause-exit").addEventListener("click",leavePausedGame);
  document.addEventListener("keydown",event=>{
    if(event.code==="Escape"&&activePause){event.preventDefault();resumeGame()}
  });
}
installPauseControls();
const nextLevelButton=document.getElementById("finale-next-level");
if(nextLevelButton)nextLevelButton.addEventListener("click",()=>{
  const next=currentDifficultyKey==="easy"?"normal":currentDifficultyKey==="normal"?"hard":null;
  if(!next)return;
  currentDifficultyKey=next;try{localStorage.setItem("ali-gg-difficulty",next)}catch(_){}
  applyDifficultySelection();beginAdventure();openNumberGame();
});
const resetRecordsButton=document.getElementById("records-reset");
if(resetRecordsButton)resetRecordsButton.addEventListener("click",()=>{
  if(!window.confirm("Сбросить все личные рекорды на этом устройстве?"))return;
  try{localStorage.removeItem(PERSONAL_RECORDS_KEY)}catch(_){}
  renderAchievements();
});

/* Legacy late-installed developer panel removed; early panel is active. */

refreshBest();
})();
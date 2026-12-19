(() => {
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const screens=$$(".screen");
function showScreen(name){const target=$("#screen-"+name);if(!target)return;screens.forEach(s=>s.classList.toggle("active",s===target));window.scrollTo({top:0,behavior:"smooth"});}
$$("[data-screen]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();showScreen(b.dataset.screen);}));
const names={number:"Угадай число",tetris:"Тетрис",mines:"Сапёр",flags:"Угадай флаг",puzzle:"Ребусы",world:"Где это?"};
const modal=$("#notice-modal"),modalText=$("#notice-text");
$$("[data-game]").forEach(b=>b.addEventListener("click",()=>{modalText.textContent="Испытание «"+names[b.dataset.game]+"» появится в следующем обновлении.";modal.classList.add("open");modal.setAttribute("aria-hidden","false");$("#modal-close").focus();}));
function closeModal(){modal.classList.remove("open");modal.setAttribute("aria-hidden","true");}
$("#modal-close").addEventListener("click",closeModal);modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
const toast=$("#toast");let toastTimer;function showToast(message){toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2300);}
$("[data-level]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.level!=="easy"){showToast("Этот уровень пока закрыт.");return;}$("[data-level]").forEach(x=>{x.classList.toggle("selected",x.dataset.level==="easy");const status=x.querySelector("i");if(status)status.textContent=x.dataset.level==="easy"?"ВЫБРАНО":"СКОРО";});showToast("Лёгкая сложность выбрана.");}));
function load(key,fallback){try{const v=localStorage.getItem(key);return v===null?fallback:v==="true";}catch(e){return fallback;}}
function save(key,v){try{localStorage.setItem(key,String(v));}catch(e){}}
const particles=$("#particles-setting"),motion=$("#motion-setting");particles.checked=load("ali-gg-particles",true);motion.checked=load("ali-gg-motion",true);
function applySettings(){document.body.classList.toggle("no-particles",!particles.checked);document.body.classList.toggle("no-motion",!motion.checked);}
particles.addEventListener("change",()=>{save("ali-gg-particles",particles.checked);applySettings();});motion.addEventListener("change",()=>{save("ali-gg-motion",motion.checked);applySettings();});applySettings();
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches,layer=$("#embers");
if(layer&&!reduced){for(let i=0;i<34;i++){const p=document.createElement("i");p.className="ember";p.style.left=Math.random()*100+"%";p.style.setProperty("--duration",9+Math.random()*13+"s");p.style.setProperty("--drift",(Math.random()-.5)*140+"px");p.style.animationDelay=-Math.random()*20+"s";layer.appendChild(p);}}
const light=$("#cursor-light"),world=$(".world");let lightFrame=0,lastX=0,lastY=0;
if(light&&world&&!window.matchMedia("(hover: none)").matches&&!reduced){window.addEventListener("pointermove",e=>{lastX=e.clientX;lastY=e.clientY;if(lightFrame)return;lightFrame=requestAnimationFrame(()=>{const r=world.getBoundingClientRect();light.style.setProperty("--light-x",(lastX-r.left)+"px");light.style.setProperty("--light-y",(lastY-r.top)+"px");lightFrame=0;});},{passive:true});window.addEventListener("pointerleave",()=>{light.style.opacity=".35";});window.addEventListener("pointerenter",()=>{light.style.opacity=".95";});}
const ambience=$("#ambience-toggle");ambience.addEventListener("click",()=>{const on=ambience.getAttribute("aria-pressed")!=="true";ambience.setAttribute("aria-pressed",String(on));ambience.querySelector("span").textContent=on?"ЭФФЕКТЫ ВКЛ.":"ЭФФЕКТЫ";showToast(on?"Магическая атмосфера усилена.":"Дополнительные эффекты отключены.");});
})();
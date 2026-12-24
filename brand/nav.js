// Header and phone menu, shared by every page.
const b = document.querySelector(".menu"), s = document.querySelector(".sheet"), bar = document.querySelector(".bar");
const set = (o) => { s.classList.toggle("open", o); s.inert = !o; b.setAttribute("aria-expanded", o); b.textContent = o ? "Close" : "Menu"; document.body.style.overflow = o ? "hidden" : ""; };
if (b) { set(false); b.onclick = () => set(!s.classList.contains("open")); s.addEventListener("click", (e) => e.target.closest("a") && set(false)); addEventListener("keydown", (e) => { if (e.key === "Escape" && s.classList.contains("open")) { set(false); b.focus(); } }); matchMedia("(min-width:1001px)").addEventListener("change", () => set(false)); }

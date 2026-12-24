// Transições entre as etapas da jornada: cada seção ocupa a tela e entra com a sua própria animação
document.addEventListener("DOMContentLoaded", () => {
  document.documentElement.classList.add("js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const stages = [...document.querySelectorAll(".stage")];
  const veil = document.querySelector(".veil");
  const navLinks = new Map();
  document.querySelectorAll(".topbar nav a").forEach((link) => {
    navLinks.set(link.getAttribute("href").slice(1), link);
  });

  let current = null;

  // Ativa uma etapa: anima o conteúdo dela e, quando muda de etapa, passa o véu de "passagem"
  const activate = (stage) => {
    if (stage === current) return;
    if (current) current.classList.remove("is-active");
    stage.classList.add("is-active");

    navLinks.forEach((link) => link.classList.remove("active"));
    navLinks.get(stage.id)?.classList.add("active");

    if (current && veil && !reduceMotion) {
      veil.classList.remove("flash");
      void veil.offsetWidth; // reinicia a animação
      veil.classList.add("flash");
    }
    current = stage;
  };

  activate(stages[0]);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) activate(entry.target);
        });
      },
      { threshold: 0.6 }
    );
    stages.forEach((stage) => observer.observe(stage));
  }

  // Barra de progresso da jornada
  const progress = document.querySelector(".progress");
  const updateProgress = () => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = scrollable > 0 ? window.scrollY / scrollable : 0;
    progress.style.transform = `scaleX(${ratio})`;
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  // Links do menu levam direto à etapa, sem passar pelas intermediárias
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const target = document.querySelector(anchor.getAttribute("href"));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", anchor.getAttribute("href"));
    });
  });
});

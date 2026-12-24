// Mapa de circuitos animado ao fundo: nós ligados por linhas, com pulsos de luz que percorrem o caminho
(() => {
  const canvas = document.querySelector(".circuit");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const NEON = "63, 216, 255";
  const GOLD = "201, 165, 90";
  let width = 0;
  let height = 0;
  let nodes = [];
  let links = [];
  let pulses = [];

  const build = () => {
    const dpr = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Quantidade de nós proporcional à área da tela, com limite para não pesar
    const count = Math.min(70, Math.floor((width * height) / 22000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.12,
      vy: (Math.random() - 0.5) * 0.12,
    }));

    // Liga cada nó aos vizinhos mais próximos
    links = [];
    nodes.forEach((a, i) => {
      nodes.forEach((b, j) => {
        if (j <= i) return;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < 180) links.push({ a: i, b: j });
      });
    });

    pulses = links
      .filter(() => Math.random() < 0.35)
      .map((link) => ({ link, t: Math.random(), speed: 0.004 + Math.random() * 0.006, gold: Math.random() < 0.3 }));
  };

  const drawFrame = () => {
    ctx.clearRect(0, 0, width, height);

    // Linhas do circuito
    links.forEach(({ a, b }) => {
      const p = nodes[a];
      const q = nodes[b];
      const dist = Math.hypot(p.x - q.x, p.y - q.y);
      const alpha = 0.18 * (1 - dist / 180);
      ctx.strokeStyle = `rgba(${NEON}, ${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    });

    // Nós
    nodes.forEach((n) => {
      ctx.fillStyle = `rgba(${NEON}, 0.5)`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Pulsos de luz percorrendo as linhas
    pulses.forEach((pulse) => {
      const p = nodes[pulse.link.a];
      const q = nodes[pulse.link.b];
      const x = p.x + (q.x - p.x) * pulse.t;
      const y = p.y + (q.y - p.y) * pulse.t;
      const color = pulse.gold ? GOLD : NEON;
      ctx.fillStyle = `rgba(${color}, 0.9)`;
      ctx.shadowColor = `rgba(${color}, 0.8)`;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });
  };

  const step = () => {
    nodes.forEach((n) => {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > width) n.vx *= -1;
      if (n.y < 0 || n.y > height) n.vy *= -1;
    });
    pulses.forEach((pulse) => {
      pulse.t += pulse.speed;
      if (pulse.t > 1) {
        pulse.t = 0;
        pulse.link = links[Math.floor(Math.random() * links.length)] || pulse.link;
      }
    });
    drawFrame();
    requestAnimationFrame(step);
  };

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      build();
      if (reduceMotion) drawFrame();
    }, 200);
  });

  build();
  if (reduceMotion) {
    // Quem prefere menos movimento vê só a imagem estática
    drawFrame();
  } else {
    requestAnimationFrame(step);
  }
})();

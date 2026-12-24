// Mapa da Terra Média: cada seção é uma etapa da viagem, e o Anel percorre a estrada até o lugar dela
(() => {
  const canvas = document.getElementById("map");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const WORLD_W = 2400;
  const WORLD_H = 1600;
  const STEPS = 40; // amostras por trecho da estrada
  const GOLD = "201, 165, 90";
  const NEON = "63, 216, 255";
  const BROWN = "138, 106, 69";
  const PARCHMENT = "234, 219, 184";

  // Uma etapa por seção, na mesma ordem do HTML
  const PLACES = [
    { name: "Condado", x: 360, y: 1000 },
    { name: "Bree", x: 680, y: 820 },
    { name: "Valfenda", x: 1020, y: 560 },
    { name: "Moria", x: 1340, y: 380 },
    { name: "Lothlórien", x: 1320, y: 1000 },
    { name: "Rohan", x: 1820, y: 820 },
    { name: "Portos Cinzentos", x: 2120, y: 1300 },
  ];

  // Gerador determinístico: o relevo é sempre o mesmo a cada visita
  const mulberry32 = (a) => () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rand = mulberry32(7);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // Curva suave (Catmull-Rom) que passa pelos pontos; cada ponto k cai no índice k * steps
  const catmull = (p0, p1, p2, p3, t) => {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const sampleSpline = (pts, steps) => {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[Math.max(i - 1, 0)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(i + 2, n - 1)];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        out.push({ x: catmull(p0.x, p1.x, p2.x, p3.x, t), y: catmull(p0.y, p1.y, p2.y, p3.y, t) });
      }
    }
    out.push({ x: pts[n - 1].x, y: pts[n - 1].y });
    return out;
  };

  // Estrada: comprimento acumulado em cada ponto, para o Anel andar em distância real
  const road = sampleSpline(PLACES, STEPS);
  road[0].l = 0;
  for (let i = 1; i < road.length; i++) {
    road[i].l = road[i - 1].l + Math.hypot(road[i].x - road[i - 1].x, road[i].y - road[i - 1].y);
  }

  const lenAt = (pos) => {
    const k = Math.min(Math.floor(pos), PLACES.length - 2);
    const f = clamp(pos - k, 0, 1);
    return lerp(road[k * STEPS].l, road[(k + 1) * STEPS].l, f);
  };

  const pointAt = (len) => {
    let lo = 0;
    let hi = road.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (road[mid].l <= len) lo = mid;
      else hi = mid;
    }
    const a = road[lo];
    const b = road[hi];
    const f = b.l === a.l ? 0 : (len - a.l) / (b.l - a.l);
    return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), idx: lo };
  };

  // ---- Camada estática: relevo, rios, florestas e nomes, desenhada uma vez ----
  const layer = document.createElement("canvas");
  layer.width = WORLD_W;
  layer.height = WORLD_H;
  const lctx = layer.getContext("2d");

  const strokePts = (pts, color, width, dash = []) => {
    lctx.beginPath();
    pts.forEach((p, i) => (i ? lctx.lineTo(p.x, p.y) : lctx.moveTo(p.x, p.y)));
    lctx.strokeStyle = color;
    lctx.lineWidth = width;
    lctx.setLineDash(dash);
    lctx.stroke();
    lctx.setLineDash([]);
  };

  const contour = (cx, cy, rx, ry, phase, color) => {
    lctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
      const wobble = Math.sin(a * 3 + phase) * 0.08 + Math.cos(a * 5 - phase) * 0.05;
      const x = cx + Math.cos(a) * rx * (1 + wobble);
      const y = cy + Math.sin(a) * ry * (1 + wobble);
      if (a === 0) lctx.moveTo(x, y);
      else lctx.lineTo(x, y);
    }
    lctx.strokeStyle = color;
    lctx.lineWidth = 1;
    lctx.stroke();
  };

  const ridge = (pts) => {
    const line = sampleSpline(pts, 12);
    for (let i = 0; i < line.length; i += 10) {
      const p = line[i];
      const s = 7 + rand() * 6;
      const x = p.x + (rand() - 0.5) * 8;
      const y = p.y + (rand() - 0.5) * 8;
      lctx.beginPath();
      lctx.moveTo(x - s, y);
      lctx.lineTo(x, y - s * 1.5);
      lctx.lineTo(x + s, y);
      lctx.closePath();
      lctx.fillStyle = `rgba(${GOLD}, 0.14)`;
      lctx.fill();
      lctx.strokeStyle = `rgba(${GOLD}, 0.5)`;
      lctx.lineWidth = 1.2;
      lctx.stroke();
    }
  };

  const forest = (cx, cy, count, spread, color) => {
    lctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const x = cx + (rand() - 0.5) * spread;
      const y = cy + (rand() - 0.5) * spread * 0.7;
      lctx.beginPath();
      lctx.moveTo(x, y);
      lctx.lineTo(x - 4, y + 9);
      lctx.lineTo(x + 4, y + 9);
      lctx.closePath();
      lctx.fill();
    }
  };

  const drawTerrain = () => {
    lctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Grade de cartógrafo
    for (let x = 0; x <= WORLD_W; x += 120) {
      lctx.beginPath();
      lctx.moveTo(x, 0);
      lctx.lineTo(x, WORLD_H);
      lctx.strokeStyle = `rgba(${GOLD}, 0.06)`;
      lctx.lineWidth = 1;
      lctx.stroke();
    }
    for (let y = 0; y <= WORLD_H; y += 120) {
      lctx.beginPath();
      lctx.moveTo(0, y);
      lctx.lineTo(WORLD_W, y);
      lctx.strokeStyle = `rgba(${GOLD}, 0.06)`;
      lctx.lineWidth = 1;
      lctx.stroke();
    }

    // Curvas de nível e mar a sudeste
    for (let k = 0; k < 7; k++) {
      contour(1150, 800, 420 + k * 70, 380 + k * 60, k, `rgba(${BROWN}, 0.16)`);
    }
    for (let k = 0; k < 5; k++) {
      contour(2280, 1560, 150 + k * 40, 110 + k * 30, k + 2, `rgba(${NEON}, 0.12)`);
    }

    // Montanhas Nevoentas e serra a oeste
    ridge([
      { x: 940, y: 230 }, { x: 1120, y: 270 }, { x: 1300, y: 300 }, { x: 1440, y: 330 },
      { x: 1540, y: 470 }, { x: 1580, y: 620 }, { x: 1520, y: 760 },
    ]);
    ridge([{ x: 90, y: 330 }, { x: 300, y: 390 }, { x: 440, y: 320 }, { x: 600, y: 260 }]);

    // Florestas: Bree (verde) e Lothlórien (dourada)
    forest(640, 930, 38, 200, "rgba(127, 227, 168, 0.25)");
    forest(1300, 1060, 70, 280, `rgba(${GOLD}, 0.28)`);

    // Rio Anduin
    const river = sampleSpline([
      { x: 1080, y: 200 }, { x: 1180, y: 520 }, { x: 1160, y: 760 },
      { x: 1040, y: 1040 }, { x: 1140, y: 1320 }, { x: 1200, y: 1600 },
    ], 20);
    strokePts(river, `rgba(${NEON}, 0.18)`, 14);
    strokePts(river, `rgba(${NEON}, 0.55)`, 2);

    // Estrada pontilhada inteira (o trecho percorrido fica por cima, em dourado)
    strokePts(road, `rgba(${GOLD}, 0.3)`, 2, [6, 10]);

    // Lugares e nomes
    PLACES.forEach((p) => {
      lctx.beginPath();
      lctx.moveTo(p.x, p.y - 9);
      lctx.lineTo(p.x + 7, p.y);
      lctx.lineTo(p.x, p.y + 9);
      lctx.lineTo(p.x - 7, p.y);
      lctx.closePath();
      lctx.fillStyle = `rgba(${GOLD}, 0.9)`;
      lctx.fill();
      lctx.font = "600 22px Cinzel, Georgia, serif";
      lctx.textAlign = "center";
      lctx.textBaseline = "top";
      lctx.fillStyle = `rgba(${PARCHMENT}, 0.92)`;
      lctx.fillText(p.name, p.x, p.y + 16);
    });

    lctx.font = "20px Cinzel, Georgia, serif";
    lctx.fillStyle = `rgba(${GOLD}, 0.6)`;
    lctx.fillText("Montanhas Nevoentas", 1200, 190);
    lctx.font = "italic 18px 'Crimson Pro', Georgia, serif";
    lctx.fillStyle = `rgba(${NEON}, 0.5)`;
    lctx.fillText("Anduin", 1250, 900);
  };

  const buildLayer = () => drawTerrain();

  // ---- Tela: escala, câmera e loop de desenho ----
  let W = 0;
  let H = 0;
  let dpr = 1;
  let scale = 1;
  let tops = [];
  let pos = 0;
  let camX = PLACES[0].x;
  let camY = PLACES[0].y;

  const measure = () => {
    const stages = [...document.querySelectorAll(".stage")];
    tops = stages.map((s) => s.getBoundingClientRect().top + window.scrollY);
  };

  // Posição na jornada: 0 = primeira seção, 1 = segunda, e assim por diante, com fração entre elas
  const readPos = () => {
    const y = window.scrollY;
    let i = 0;
    while (i < tops.length - 1 && y >= tops[i + 1]) i++;
    if (i >= tops.length - 1) return tops.length - 1;
    return i + clamp((y - tops[i]) / (tops[i + 1] - tops[i]), 0, 1);
  };

  const resize = () => {
    dpr = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    scale = clamp(Math.min(W / 1000, H / 650), 0.55, 1.5);
    measure();
  };

  const draw = (len, now) => {
    const pt = pointAt(len);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (W / 2 - camX * scale), dpr * (H / 2 - camY * scale));
    ctx.drawImage(layer, 0, 0);

    // Trecho já percorrido
    ctx.beginPath();
    for (let i = 0; i <= pt.idx; i++) {
      if (i === 0) ctx.moveTo(road[i].x, road[i].y);
      else ctx.lineTo(road[i].x, road[i].y);
    }
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = `rgba(${GOLD}, 0.85)`;
    ctx.lineWidth = 3;
    ctx.shadowColor = `rgba(${GOLD}, 0.6)`;
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Anel de destaque no lugar mais próximo da seção ativa
    const k = clamp(Math.round(pos), 0, PLACES.length - 1);
    const p = PLACES[k];
    const pulse = reduceMotion ? 0 : Math.sin(now / 400) * 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22 + pulse, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${NEON}, 0.6)`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // O Anel viajando pela estrada
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${GOLD}, 1)`;
    ctx.shadowColor = `rgba(${GOLD}, 0.9)`;
    ctx.shadowBlur = 18;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${GOLD}, 0.45)`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };

  const loop = (now) => {
    const target = readPos();
    pos = reduceMotion ? target : lerp(pos, target, 0.18);
    const len = lenAt(pos);
    const pt = pointAt(len);
    camX = reduceMotion ? pt.x : lerp(camX, pt.x, 0.1);
    camY = reduceMotion ? pt.y : lerp(camY, pt.y, 0.1);
    draw(len, now);
    requestAnimationFrame(loop);
  };

  resize();
  buildLayer();
  if (document.fonts) document.fonts.ready.then(buildLayer);
  window.addEventListener("resize", resize);
  window.addEventListener("load", measure);
  requestAnimationFrame(loop);
})();

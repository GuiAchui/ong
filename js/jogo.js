(() => {
  "use strict";

  const canvas = document.getElementById("gardenCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const ui = {
    seeds: document.getElementById("seedCount"),
    recyclables: document.getElementById("recycleCount"),
    score: document.getElementById("scoreCount"),
    finalScore: document.getElementById("finalScore"),
    start: document.getElementById("gameStart"),
    finish: document.getElementById("gameFinish"),
    startButton: document.getElementById("startGame"),
    restartButton: document.getElementById("restartGame"),
    restartSmall: document.getElementById("restartSmall"),
    hint: document.getElementById("gameHint"),
    sound: document.getElementById("soundToggle")
  };

  // Garante botão de pulo no celular mesmo se o HTML original não tiver sido alterado
  const mobileControls = document.querySelector(".mobile-controls");
  if (mobileControls && !mobileControls.querySelector('[data-move="jump"]')) {
    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = "move-button jump-button";
    jumpBtn.dataset.move = "jump";
    jumpBtn.setAttribute("aria-label", "Pular");
    jumpBtn.textContent = "↑ Pular";
    jumpBtn.style.width = "auto";
    jumpBtn.style.padding = "0 14px";
    jumpBtn.style.fontSize = "0.92rem";
    jumpBtn.style.background = "#f5c45e";
    jumpBtn.style.color = "#49380e";
    mobileControls.appendChild(jumpBtn);
  }

  const W = canvas.width;
  const H = canvas.height;
  const WORLD_W = 4200; // Mapa ampliado para maior organização e espaçamento
  const BASE_GROUND_Y = 408;

  // =========================================================================
  // PERSONALIZAÇÃO DO LILO (COR DA FOLHA E CHAPÉU)
  // =========================================================================
  const LEAF_COLORS = [
    { id: "green", name: "Verde", top: "#8ad66e", bottom: "#3f8d4b", stroke: "#316e3b", vein: "#c3f0a0", side: "#6dc05d" },
    { id: "gold", name: "Dourada", top: "#ffe07d", bottom: "#d99226", stroke: "#8f5b14", vein: "#fff6cc", side: "#f2b84b" },
    { id: "pink", name: "Cerejeira", top: "#ffb7ce", bottom: "#d96b8f", stroke: "#8c3b57", vein: "#ffe6ee", side: "#f491b4" },
    { id: "sky", name: "Celeste", top: "#9be2ff", bottom: "#3b8ec2", stroke: "#245c82", vein: "#e0f6ff", side: "#68b9eb" }
  ];

  const HAT_OPTIONS = [
    { id: "none", name: "Só Folha" },
    { id: "gardener", name: "Jardineiro" },
    { id: "mushroom", name: "Cogumelo" },
    { id: "crown", name: "Coroa Floral" }
  ];

  const customization = {
    leaf: LEAF_COLORS[0],
    hat: "none"
  };

  // =========================================================================
  // CONFIGURAÇÃO DAS 3 FASES (UM OBJETIVO CLARO POR FASE)
  // =========================================================================
  const PHASES = [
    {
      id: 1,
      name: "Manhã Ensolarada",
      objectiveTitle: "Objetivo: Encontrar e plantar as 5 sementes",
      skyTop: "#9fd8ec",
      skyMid: "#d8f0e4",
      skyBottom: "#edf5d3",
      sunX: 830,
      sunY: 76,
      sunColor: "#ffe07d",
      sunCore: "#fff8cc",
      hillFar: "#b9dfb0",
      ambientTint: null,
      platformLift: 0,
      isNight: false
    },
    {
      id: 2,
      name: "Pôr do Sol Alaranjado",
      objectiveTitle: "Objetivo: Pegar o regador e fazer os 4 brotos crescerem",
      skyTop: "#6a558e",
      skyMid: "#ec825c",
      skyBottom: "#ffd384",
      sunX: 760,
      sunY: 168,
      sunColor: "#ff9e44",
      sunCore: "#fff0b3",
      hillFar: "#b8877a",
      ambientTint: "rgba(255, 148, 72, 0.10)",
      platformLift: 18,
      isNight: false
    },
    {
      id: 3,
      name: "Noite Estrelada",
      objectiveTitle: "Objetivo: Separar os 4 lixos nas lixeiras certas",
      skyTop: "#0e1a38",
      skyMid: "#1d3564",
      skyBottom: "#2b4d78",
      sunX: 810,
      sunY: 74,
      sunColor: "#fff4b8",
      sunCore: "#ffffff",
      hillFar: "#243d5c",
      ambientTint: "rgba(14, 24, 54, 0.22)",
      platformLift: 12,
      isNight: true
    }
  ];

  // =========================================================================
  // DICAS EDUCATIVAS AO RECICLAR (FASE 3)
  // =========================================================================
  const ECO_FACTS = {
    papel: "Reciclar 1 tonelada de papel salva cerca de 20 árvores!",
    organico: "Restos de frutas viram adubo natural que nutre todo o jardim!",
    plastico: "Reciclar plástico evita que garrafas poluam rios e oceanos!",
    metal: "Reciclar alumínio economiza até 95% de energia!"
  };

  // =========================================================================
  // ESTADO GLOBAL DO JOGO
  // =========================================================================
  const keys = { left: false, right: false, jump: false, down: false };
  let state = "menu";
  let currentPhaseIndex = 0;
  let lastTime = 0;
  let elapsed = 0;

  let score = 0;
  let seedBag = 0;       // Fase 1: sementes na bolsa
  let plantedTotal = 0;  // Fase 1: canteiros plantados (0..5)
  let wateredTotal = 0;  // Fase 2: brotos regados (0..4)
  let recycleTotal = 0;  // Fase 3: itens reciclados (0..4)
  let hasWateringCan = false;

  const achievements = {
    seedGuardian: false,
    magicGardener: false,
    recycleMaster: false,
    pipFriend: false,
    dayCycleHero: false
  };

  let soundOn = false;
  let audioContext = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let birdTimer = 4.5;
  let stepSoundCooldown = 0;
  let hintTimer = 0;
  let wrongBinCooldown = 0;
  let carrying = null;

  const camera = { x: 0 };

  const melody = [
    523.25, 0, 659.25, 783.99, 659.25, 0, 523.25, 0,
    587.33, 0, 698.46, 880.00, 783.99, 0, 659.25, 0,
    523.25, 659.25, 783.99, 1046.50, 880.00, 783.99, 659.25, 0,
    587.33, 659.25, 587.33, 493.88, 523.25, 0, 0, 0
  ];

  // =========================================================================
  // RELEVO DO TERRENO E RIACHO NO VALE (MAPA DE 4200px)
  // =========================================================================
  const CREEK = {
    startX: 1280,
    endX: 1690,
    waterY: 435,
    bedY: 468
  };

  function getGroundY(x) {
    if (x < 1200) return 408;
    if (x < 1280) {
      const t = (x - 1200) / 80;
      return 408 + (438 - 408) * t;
    }
    if (x < 1315) {
      const t = (x - 1280) / 35;
      return 438 + (CREEK.bedY - 438) * t;
    }
    if (x < 1655) return CREEK.bedY;
    if (x < 1690) {
      const t = (x - 1655) / 35;
      return CREEK.bedY - (CREEK.bedY - 442) * t;
    }
    if (x < 1840) return 442;
    if (x < 1920) {
      const t = (x - 1840) / 80;
      return 442 - (442 - 408) * t;
    }
    return 408;
  }

  // =========================================================================
  // ENTIDADES DO JOGO (BEM ESPAÇADAS NO MAPA DE 4200px)
  // =========================================================================
  const player = {
    x: 90,
    y: BASE_GROUND_Y - 68,
    w: 48,
    h: 68,
    vx: 0,
    vy: 0,
    speed: 275,
    jumpForce: -595,
    gravity: 1450,
    onGround: true,
    surfaceType: "ground",
    activeLilyPad: null,
    dropThroughTimer: 0,
    facing: 1,
    walkCycle: 0,
    scaleX: 1,
    scaleY: 1,
    blinkTimer: 2.4,
    isBlinking: false,
    leafSway: 0
  };

  // Plataformas espaçadas e acessíveis em todas as fases
  const basePlatforms = [
    // Setor 1 (0 - 1200): Clareira inicial
    { x: 650, baseY: 332, w: 145, h: 16, style: "wood" },
    { x: 870, baseY: 256, w: 155, h: 16, style: "branch" },

    // Setor 2 (1200 - 1920): Passarela alta sobre o riacho
    { x: 1230, baseY: 334, w: 135, h: 16, style: "wood" },
    { x: 1435, baseY: 262, w: 175, h: 16, style: "wood" },
    { x: 1680, baseY: 336, w: 135, h: 16, style: "wood" },

    // Setor 3 (1920 - 3100): Terraço das colinas
    { x: 2150, baseY: 332, w: 135, h: 16, style: "stone" },
    { x: 2350, baseY: 256, w: 145, h: 16, style: "wood" },
    { x: 2565, baseY: 184, w: 150, h: 16, style: "branch" },
    { x: 2785, baseY: 258, w: 220, h: 16, style: "wood" },

    // Setor 4 (3100 - 4200): Bosque final
    { x: 3420, baseY: 326, w: 165, h: 16, style: "wood" },
    { x: 3670, baseY: 252, w: 165, h: 16, style: "branch" }
  ];

  const platforms = basePlatforms.map(p => ({ ...p, y: p.baseY }));

  // Folhas de vitória-régia flutuantes no riacho (1280 - 1690)
  const lilyPads = [
    { x: 1325, w: 72, h: 14, baseY: CREEK.waterY, offsetY: 0, velY: 0, phase: 0.2 },
    { x: 1450, w: 74, h: 14, baseY: CREEK.waterY, offsetY: 0, velY: 0, phase: 1.7 },
    { x: 1575, w: 72, h: 14, baseY: CREEK.waterY, offsetY: 0, velY: 0, phase: 3.1 }
  ];

  // Cogumelos / Flores-trampolim bem distribuídos
  const trampolines = [
    { x: 585, y: 408, w: 46, h: 28, style: "mushroom", bouncePower: -840, compress: 0 },
    { x: 1785, y: 442, w: 46, h: 28, style: "flower", bouncePower: -860, compress: 0 },
    { x: 3355, y: 408, w: 46, h: 28, style: "mushroom", bouncePower: -840, compress: 0 }
  ];

  // Obstáculos sólidos (bem separados)
  const obstacles = [
    { x: 465, y: 408 - 48, w: 58, h: 48, style: "boulder" },
    { x: 2495, y: 408 - 176, w: 66, h: 176, style: "cliff" },
    { x: 3220, y: 408 - 50, w: 56, h: 50, style: "boulder" }
  ];

  // =========================================================================
  // OBJETIVO FASE 1: 5 SEMENTES + 5 CANTEIROS ESPAÇADOS
  // =========================================================================
  const seeds = [
    { x: 494, baseY: 306, y: 306, collected: false, phase: 0.2 },
    { x: 948, baseY: 208, y: 208, collected: false, phase: 1.4 },
    { x: 1522, baseY: 214, y: 214, collected: false, phase: 2.6 },
    { x: 2640, baseY: 136, y: 136, collected: false, phase: 3.8 },
    { x: 3752, baseY: 204, y: 204, collected: false, phase: 5.0 }
  ];

  const gardenBeds = [
    { x: 330, y: 408, planted: false, growth: 0, variant: "sunflower" },
    { x: 1120, y: 408, planted: false, growth: 0, variant: "flowers" },
    { x: 1990, y: 408, planted: false, growth: 0, variant: "sapling" },
    { x: 3060, y: 408, planted: false, growth: 0, variant: "roses" },
    { x: 3960, y: 408, planted: false, growth: 0, variant: "tree" }
  ];

  // =========================================================================
  // OBJETIVO FASE 2: REGADOR MÁGICO + 4 BROTOS GIGANTES PELO MAPA
  // =========================================================================
  const wateringCan = {
    x: 420,
    y: 376,
    collected: false
  };

  const magicSprouts = [
    {
      x: 1090,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 1065, y: 256, w: 125, h: 16 },
      label: "Ponte de Cipó"
    },
    {
      x: 1960,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 1935, y: 280, w: 125, h: 16 },
      label: "Folha Gigante"
    },
    {
      x: 2435,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 2385, y: 215, w: 115, h: 16 },
      label: "Trepadeira Alta"
    },
    {
      x: 3560,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 3535, y: 252, w: 125, h: 16 },
      label: "Árvore-Ponte"
    }
  ];

  // =========================================================================
  // OBJETIVO FASE 3: 4 RECICLÁVEIS + 4 LIXEIRAS ESPAÇADAS
  // =========================================================================
  const objects = [
    { x: 720, baseY: 312, y: 312, type: "papel", label: "Papel", color: "#4a90d9", collected: false },
    { x: 1485, baseY: 242, y: 242, type: "organico", label: "Orgânico", color: "#8c583a", collected: false },
    { x: 2395, baseY: 236, y: 236, type: "plastico", label: "Plástico", color: "#e35d66", collected: false },
    { x: 3495, baseY: 306, y: 306, type: "metal", label: "Metal", color: "#e6b43c", collected: false }
  ];

  const bins = [
    { x: 1120, baseY: 408, y: 408, type: "papel", label: "PAPEL", color: "#3d85c6", dark: "#2b6396", bounce: 0 },
    { x: 2020, baseY: 408, y: 408, type: "organico", label: "ORGÂNICO", color: "#8c583a", dark: "#5c3620", bounce: 0 },
    { x: 2910, baseY: 258, y: 258, type: "plastico", label: "PLÁSTICO", color: "#dc565f", dark: "#a83b43", bounce: 0 },
    { x: 3980, baseY: 408, y: 408, type: "metal", label: "METAL", color: "#dfa934", dark: "#ad7e1c", bounce: 0 }
  ];

  // =========================================================================
  // ELEMENTOS DECORATIVOS LIMPOS E BEM DISTRIBUÍDOS (SEM POLUIÇÃO VISUAL)
  // =========================================================================
  const trees = [
    { x: 85, scale: 1.0, variant: 0 },
    { x: 620, scale: 0.9, variant: 1 },
    { x: 1170, scale: 1.02, variant: 0 },
    { x: 1890, scale: 0.92, variant: 1 },
    { x: 2450, scale: 1.04, variant: 0 },
    { x: 3140, scale: 0.94, variant: 1 },
    { x: 3820, scale: 1.0, variant: 0 }
  ];

  const bushes = [
    { x: 210, scale: 0.9 },
    { x: 820, scale: 0.8 },
    { x: 1750, scale: 0.85 },
    { x: 2290, scale: 0.82 },
    { x: 2990, scale: 0.88 },
    { x: 3630, scale: 0.85 }
  ];

  const clouds = [
    { x: 180, y: 74, scale: 1.0, speed: 10, alpha: 0.88 },
    { x: 780, y: 54, scale: 0.82, speed: 8, alpha: 0.78 },
    { x: 1420, y: 94, scale: 1.1, speed: 12, alpha: 0.84 },
    { x: 2120, y: 62, scale: 0.8, speed: 9, alpha: 0.76 },
    { x: 2840, y: 88, scale: 1.05, speed: 11, alpha: 0.84 },
    { x: 3560, y: 60, scale: 0.86, speed: 8, alpha: 0.78 }
  ];

  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: (i * 197 + 41) % W,
    y: 20 + ((i * 83) % 195),
    r: 1 + (i % 3) * 0.6,
    phase: i * 0.9
  }));

  const fireflies = Array.from({ length: 24 }, (_, i) => ({
    x: 140 + i * 170,
    y: 155 + ((i * 71) % 215),
    baseY: 155 + ((i * 71) % 215),
    vx: (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 4),
    phase: i * 1.1
  }));

  const butterflies = [
    { x: 420, y: 215, baseY: 215, speed: 28, amp: 20, wingSpeed: 14, color: "#f6a5c0", accent: "#fff3b0", phase: 0 },
    { x: 1880, y: 240, baseY: 240, speed: -25, amp: 18, wingSpeed: 15, color: "#9fd8f5", accent: "#ffffff", phase: 2.1 },
    { x: 3250, y: 225, baseY: 225, speed: 26, amp: 19, wingSpeed: 14, color: "#ffd166", accent: "#ff8c69", phase: 4.2 }
  ];

  const ambientPollen = Array.from({ length: 22 }, (_, i) => ({
    x: (i * 193) % WORLD_W,
    y: 100 + ((i * 59) % 260),
    r: 1.5 + (i % 2) * 0.9,
    speedX: 6 + (i % 4) * 2,
    phase: i * 0.8,
    alpha: 0.28 + (i % 3) * 0.08
  }));

  const bgFlowers = Array.from({ length: 24 }, (_, i) => {
    const fx = 95 + i * 172;
    const gy = getGroundY(fx);
    return {
      x: fx,
      y: gy + 40 + (i % 2) * 10,
      size: 5.5 + (i % 2) * 1.2,
      color: ["#f497b6", "#ffe382", "#ffffff", "#c9b6ff"][i % 4],
      phase: i * 0.9,
      inCreek: fx > CREEK.startX - 25 && fx < CREEK.endX + 25
    };
  });

  const particles = [];
  const waterRipples = [];

  // Passarinho Pip (em Fase 1 solta semente dourada; em Fase 3 guia para a lixeira)
  const pip = {
    perchX: 2280,
    perchY: 168,
    x: 2280,
    y: 168,
    facing: 1,
    hopTimer: 2.2,
    hopProgress: 0,
    isHopping: false,
    blinkTimer: 3.1,
    isBlinking: false,
    droppedBonus: false
  };

  const bonusSeed = {
    active: false,
    collected: false,
    x: 2280,
    y: 168,
    vy: 0,
    groundY: 408
  };

  // =========================================================================
  // INJEÇÃO DE UI DINÂMICA (PERSONALIZAÇÃO NA TELA INICIAL E MEDALHAS NA FINAL)
  // =========================================================================
  function injectCustomUI() {
    if (ui.start && !document.getElementById("liloCustomPanel")) {
      const panel = document.createElement("div");
      panel.id = "liloCustomPanel";
      panel.style.cssText = [
        "margin: 12px auto 14px",
        "padding: 10px 14px",
        "background: rgba(255, 255, 255, 0.88)",
        "border: 2px solid rgba(93, 156, 89, 0.35)",
        "border-radius: 14px",
        "max-width: 430px",
        "display: flex",
        "flex-direction: column",
        "gap: 8px",
        "font-size: 0.85rem",
        "color: #2c4a32"
      ].join(";");

      const leafRow = document.createElement("div");
      leafRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;";
      leafRow.innerHTML = "<strong style='font-size:0.84rem;'>🌿 Cor da folha:</strong>";
      const leafBtns = document.createElement("div");
      leafBtns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";

      LEAF_COLORS.forEach(lc => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = lc.name;
        b.dataset.leafId = lc.id;
        b.style.cssText = [
          "padding: 4px 9px",
          "border-radius: 999px",
          "border: 2px solid " + (customization.leaf.id === lc.id ? "#2d6a3e" : "rgba(0,0,0,0.15)"),
          "background: " + lc.top,
          "color: #213825",
          "font-weight: 700",
          "font-size: 0.78rem",
          "cursor: pointer"
        ].join(";");
        b.addEventListener("click", () => {
          customization.leaf = lc;
          leafBtns.querySelectorAll("button").forEach(btn => {
            btn.style.borderColor = btn.dataset.leafId === lc.id ? "#2d6a3e" : "rgba(0,0,0,0.15)";
            btn.style.transform = btn.dataset.leafId === lc.id ? "scale(1.06)" : "scale(1)";
          });
          playTone(660, 0.08, 0.05, "sine");
          drawScene();
        });
        leafBtns.appendChild(b);
      });
      leafRow.appendChild(leafBtns);

      const hatRow = document.createElement("div");
      hatRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;";
      hatRow.innerHTML = "<strong style='font-size:0.84rem;'>👒 Chapéu do Lilo:</strong>";
      const hatBtns = document.createElement("div");
      hatBtns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";

      HAT_OPTIONS.forEach(ho => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = ho.name;
        b.dataset.hatId = ho.id;
        b.style.cssText = [
          "padding: 4px 9px",
          "border-radius: 999px",
          "border: 2px solid " + (customization.hat === ho.id ? "#2d6a3e" : "rgba(0,0,0,0.15)"),
          "background: " + (customization.hat === ho.id ? "#e4f5dc" : "#f7f7f2"),
          "color: #2c4a32",
          "font-weight: 700",
          "font-size: 0.78rem",
          "cursor: pointer"
        ].join(";");
        b.addEventListener("click", () => {
          customization.hat = ho.id;
          hatBtns.querySelectorAll("button").forEach(btn => {
            const active = btn.dataset.hatId === ho.id;
            btn.style.borderColor = active ? "#2d6a3e" : "rgba(0,0,0,0.15)";
            btn.style.background = active ? "#e4f5dc" : "#f7f7f2";
          });
          playTone(740, 0.08, 0.05, "sine");
          drawScene();
        });
        hatBtns.appendChild(b);
      });
      hatRow.appendChild(hatBtns);

      panel.appendChild(leafRow);
      panel.appendChild(hatRow);

      if (ui.startButton && ui.startButton.parentNode) {
        ui.startButton.parentNode.insertBefore(panel, ui.startButton);
      } else {
        ui.start.appendChild(panel);
      }
    }

    if (ui.finish && !document.getElementById("medalShowcase")) {
      const box = document.createElement("div");
      box.id = "medalShowcase";
      box.style.cssText = [
        "margin: 10px auto 14px",
        "display: flex",
        "flex-wrap: wrap",
        "justify-content: center",
        "gap: 8px",
        "max-width: 480px"
      ].join(";");

      if (ui.restartButton && ui.restartButton.parentNode) {
        ui.restartButton.parentNode.insertBefore(box, ui.restartButton);
      } else {
        ui.finish.appendChild(box);
      }
    }
  }

  function renderMedalsOnFinish() {
    const box = document.getElementById("medalShowcase");
    if (!box) return;

    const medalDefs = [
      { key: "seedGuardian", icon: "🌱", title: "Guardião das Sementes", desc: "Completou a Fase 1" },
      { key: "magicGardener", icon: "🚿", title: "Jardineiro Mágico", desc: "Completou a Fase 2" },
      { key: "recycleMaster", icon: "♻️", title: "Mestre da Reciclagem", desc: "Completou a Fase 3" },
      { key: "pipFriend", icon: "🐦", title: "Amigo do Pip", desc: "Pegou a semente dourada" },
      { key: "dayCycleHero", icon: "🌙", title: "Herói das 3 Fases", desc: "Concluiu toda a jornada" }
    ];

    box.innerHTML = "";
    medalDefs.forEach(m => {
      const unlocked = achievements[m.key];
      const badge = document.createElement("div");
      badge.style.cssText = [
        "padding: 6px 10px",
        "border-radius: 12px",
        "border: 2px solid " + (unlocked ? "#e2a93b" : "rgba(0,0,0,0.12)"),
        "background: " + (unlocked ? "linear-gradient(180deg,#fffbe6,#fff0bd)" : "rgba(240,240,240,0.65)"),
        "opacity: " + (unlocked ? "1" : "0.48"),
        "min-width: 128px",
        "text-align: center"
      ].join(";");
      badge.innerHTML = `
        <div style="font-size:1.25rem;line-height:1.1;">${unlocked ? m.icon : "🔒"}</div>
        <div style="font-weight:800;font-size:0.78rem;color:#3b3117;margin-top:2px;">${m.title}</div>
        <div style="font-size:0.68rem;color:#665836;">${m.desc}</div>
      `;
      box.appendChild(badge);
    });
  }

  // =========================================================================
  // GERADOR DE TEXTURAS PROCEDURAIS
  // =========================================================================
  function createTextures() {
    const makePattern = (w, h, drawFn) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      drawFn(g, w, h);
      return ctx.createPattern(c, "repeat");
    };

    const grass = makePattern(96, 64, (g, w, h) => {
      g.fillStyle = "#81bd69";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? "rgba(155,214,114,0.22)" : "rgba(86,143,66,0.18)";
        g.beginPath();
        g.ellipse((i * 29) % w, (i * 19) % h, 14, 7, 0.2, 0, Math.PI * 2);
        g.fill();
      }
      g.lineWidth = 1.3;
      g.lineCap = "round";
      for (let i = 0; i < 20; i++) {
        const bx = (i * 23 + 7) % w;
        const by = (i * 29 + 11) % h;
        g.strokeStyle = i % 3 === 0 ? "#a9dc81" : "#619c4d";
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx - 2, by - 5, bx - 3 + (i % 3) * 2.5, by - 8);
        g.stroke();
      }
    });

    const path = makePattern(80, 50, (g, w, h) => {
      g.fillStyle = "#e8d4a2";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 28; i++) {
        const px = (i * 23 + 5) % w;
        const py = (i * 17 + 9) % h;
        g.fillStyle = i % 3 === 0 ? "rgba(255,248,225,0.4)" : "rgba(181,152,96,0.26)";
        g.beginPath();
        g.ellipse(px, py, 2 + (i % 3), 1.3 + (i % 2) * 0.6, 0.3, 0, Math.PI * 2);
        g.fill();
      }
    });

    const bark = makePattern(32, 64, (g, w, h) => {
      g.fillStyle = "#8d613e";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#6e482b";
      g.lineWidth = 2;
      for (let x = 3; x < w; x += 7) {
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + 2, h * 0.33, x - 2, h * 0.66, x, h);
        g.stroke();
      }
    });

    const foliage = makePattern(48, 48, (g, w, h) => {
      g.fillStyle = "#68aa5c";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        const lx = (i * 19 + 4) % w;
        const ly = (i * 13 + 6) % h;
        g.fillStyle = i % 3 === 0 ? "rgba(150,212,115,0.4)" : "rgba(63,119,58,0.26)";
        g.beginPath();
        g.ellipse(lx, ly, 6, 3.5, (i % 5) * 0.6, 0, Math.PI * 2);
        g.fill();
      }
    });

    const hill = makePattern(72, 72, (g, w, h) => {
      g.fillStyle = "#9ecc8f";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = i % 2 ? "rgba(255,255,255,0.07)" : "rgba(66,115,62,0.07)";
        g.beginPath();
        g.arc((i * 29) % w, (i * 17) % h, 8 + (i % 5), 0, Math.PI * 2);
        g.fill();
      }
    });

    const stone = makePattern(48, 48, (g, w, h) => {
      g.fillStyle = "#9aa59d";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 22; i++) {
        g.fillStyle = i % 2 ? "rgba(255,255,255,0.14)" : "rgba(64,74,68,0.16)";
        g.beginPath();
        g.arc((i * 19 + 3) % w, (i * 23 + 7) % h, 2 + (i % 4), 0, Math.PI * 2);
        g.fill();
      }
    });

    const wood = makePattern(64, 32, (g, w, h) => {
      g.fillStyle = "#b98452";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#946438";
      g.lineWidth = 1.5;
      for (let y = 4; y < h; y += 7) {
        g.beginPath();
        g.moveTo(0, y);
        g.quadraticCurveTo(w * 0.5, y + 2, w, y);
        g.stroke();
      }
    });

    return { grass, path, bark, foliage, hill, stone, wood };
  }

  const textures = createTextures();

  // =========================================================================
  // PARTÍCULAS E ONDAS NA ÁGUA
  // =========================================================================
  function spawnParticles(x, y, count, options = {}) {
    const colors = options.colors || ["#fff6a5", "#a9e083", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const angle = options.upward
        ? -Math.PI * (0.15 + Math.random() * 0.7)
        : Math.random() * Math.PI * 2;
      const speed = (options.minSpeed || 35) + Math.random() * (options.maxSpeed || 95);
      particles.push({
        x: x + (Math.random() - 0.5) * (options.spread || 12),
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (options.lift || 20),
        size: (options.minSize || 2.5) + Math.random() * (options.maxSize || 4),
        color: colors[i % colors.length],
        life: 0,
        maxLife: (options.life || 0.55) + Math.random() * 0.3,
        gravity: options.gravity ?? 220,
        shape: options.shape || "circle"
      });
    }
  }

  function spawnRipple(x, y) {
    waterRipples.push({ x, y, r: 6, maxR: 34, life: 0, maxLife: 0.75 });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = waterRipples.length - 1; i >= 0; i--) {
      const r = waterRipples[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        waterRipples.splice(i, 1);
      }
    }
  }

  function drawParticles() {
    particles.forEach(p => {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      if (p.shape === "star") {
        ctx.rotate(p.life * 5);
        ctx.beginPath();
        for (let j = 0; j < 5; j++) {
          const a = (j * Math.PI * 2) / 5 - Math.PI / 2;
          const r = p.size;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          const a2 = a + Math.PI / 5;
          ctx.lineTo(Math.cos(a2) * r * 0.45, Math.sin(a2) * r * 0.45);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // =========================================================================
  // DESENHO DO CENÁRIO LIMPO E ORGANIZADO
  // =========================================================================
  function drawCloud(cloud, parallaxOffset, phase) {
    const drawX = cloud.x - parallaxOffset;
    if (drawX < -140 || drawX > W + 140) return;

    ctx.save();
    ctx.translate(drawX, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.globalAlpha = phase.isNight ? cloud.alpha * 0.32 : cloud.alpha;

    ctx.fillStyle = phase.id === 2 ? "#f7c5a8" : phase.isNight ? "#334d75" : "#e3f1f5";
    ctx.beginPath();
    ctx.ellipse(30, 10, 44, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, -25, 0, 18);
    if (phase.id === 2) {
      grad.addColorStop(0, "#fff2e2");
      grad.addColorStop(1, "#f9be9b");
    } else if (phase.isNight) {
      grad.addColorStop(0, "#4d6b99");
      grad.addColorStop(1, "#2f476e");
    } else {
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#edf6f8");
    }
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.arc(0, 4, 21, 0, Math.PI * 2);
    ctx.arc(24, -6, 27, 0, Math.PI * 2);
    ctx.arc(52, 0, 22, 0, Math.PI * 2);
    ctx.arc(30, 8, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCelestialBody(phase) {
    const sx = phase.sunX - camera.x * 0.03;
    const sy = phase.sunY;
    ctx.save();
    ctx.translate(sx, sy);

    if (phase.isNight) {
      const halo = ctx.createRadialGradient(0, 0, 18, 0, 0, 82);
      halo.addColorStop(0, "rgba(255, 248, 200, 0.35)");
      halo.addColorStop(1, "rgba(255, 248, 200, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff6cc";
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = phase.skyTop;
      ctx.beginPath();
      ctx.arc(12, -7, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const pulse = 1 + Math.sin(elapsed * 1.6) * 0.04;
    const halo = ctx.createRadialGradient(0, 0, 24, 0, 0, 88 * pulse);
    halo.addColorStop(0, phase.id === 2 ? "rgba(255, 175, 95, 0.55)" : "rgba(255, 233, 140, 0.5)");
    halo.addColorStop(1, "rgba(255, 236, 165, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 88 * pulse, 0, Math.PI * 2);
    ctx.fill();

    const sunGrad = ctx.createRadialGradient(-10, -10, 6, 0, 0, 36);
    sunGrad.addColorStop(0, phase.sunCore);
    sunGrad.addColorStop(0.65, phase.sunColor);
    sunGrad.addColorStop(1, phase.id === 2 ? "#f26b3a" : "#f7c954");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawStars(phase) {
    if (!phase.isNight) return;
    ctx.save();
    stars.forEach(st => {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(elapsed * 2.1 + st.phase));
      ctx.fillStyle = `rgba(255, 252, 220, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawFireflies(phase) {
    if (!phase.isNight) return;
    fireflies.forEach(ff => {
      if (ff.x < camera.x - 40 || ff.x > camera.x + W + 40) return;
      const glow = 0.55 + 0.45 * Math.sin(elapsed * 4.2 + ff.phase);
      const rad = ctx.createRadialGradient(ff.x, ff.y, 1, ff.x, ff.y, 20);
      rad.addColorStop(0, `rgba(255, 245, 140, ${0.8 * glow})`);
      rad.addColorStop(1, "rgba(195, 245, 115, 0)");
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fffbe0";
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, 2, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawParallaxHills(phase) {
    ctx.save();
    ctx.translate(-camera.x * 0.32, 0);
    ctx.fillStyle = phase.hillFar;
    ctx.beginPath();
    ctx.moveTo(-100, 335);
    for (let hx = 0; hx <= 2700; hx += 450) {
      ctx.quadraticCurveTo(hx + 110, 225, hx + 225, 305);
      ctx.quadraticCurveTo(hx + 340, 215, hx + 450, 295);
    }
    ctx.lineTo(2800, 480);
    ctx.lineTo(-100, 480);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(-camera.x * 0.55, 0);
    ctx.beginPath();
    ctx.moveTo(-100, 350);
    for (let hx = 0; hx <= 3360; hx += 480) {
      ctx.quadraticCurveTo(hx + 120, 255, hx + 240, 335);
      ctx.quadraticCurveTo(hx + 360, 250, hx + 480, 325);
    }
    ctx.lineTo(3500, 490);
    ctx.lineTo(-100, 490);
    ctx.closePath();
    ctx.fillStyle = textures.hill;
    ctx.fill();
    ctx.restore();
  }

  function drawCreekAndLilyPads() {
    if (CREEK.endX < camera.x - 60 || CREEK.startX > camera.x + W + 60) return;

    ctx.save();
    const waterGrad = ctx.createLinearGradient(0, CREEK.waterY, 0, H);
    waterGrad.addColorStop(0, "rgba(86, 189, 219, 0.84)");
    waterGrad.addColorStop(0.55, "rgba(47, 144, 184, 0.92)");
    waterGrad.addColorStop(1, "rgba(28, 98, 135, 0.98)");

    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(CREEK.startX, CREEK.waterY);
    for (let wx = CREEK.startX; wx <= CREEK.endX; wx += 18) {
      const wave = Math.sin(elapsed * 3.4 + wx * 0.06) * 2.2;
      ctx.lineTo(wx, CREEK.waterY + wave);
    }
    ctx.lineTo(CREEK.endX, H);
    ctx.lineTo(CREEK.startX, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(235, 252, 255, 0.72)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let wx = CREEK.startX + 4; wx <= CREEK.endX - 4; wx += 16) {
      const wave = Math.sin(elapsed * 3.4 + wx * 0.06) * 2.2;
      if (wx === CREEK.startX + 4) ctx.moveTo(wx, CREEK.waterY + wave);
      else ctx.lineTo(wx, CREEK.waterY + wave);
    }
    ctx.stroke();

    waterRipples.forEach(r => {
      const p = r.life / r.maxLife;
      const rad = r.r + (r.maxR - r.r) * p;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y + 4, rad, rad * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    lilyPads.forEach(pad => {
      const bob = Math.sin(elapsed * 2.6 + pad.phase) * 1.8;
      const py = pad.baseY + pad.offsetY + bob;
      const cx = pad.x + pad.w / 2;

      ctx.save();
      ctx.translate(cx, py);

      ctx.fillStyle = "rgba(18, 68, 92, 0.32)";
      ctx.beginPath();
      ctx.ellipse(0, 5, pad.w * 0.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#5cb85c";
      ctx.strokeStyle = "#367c39";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.ellipse(0, 0, pad.w * 0.5, 9, 0, 0.25, Math.PI * 1.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f9a8c4";
      ctx.beginPath();
      ctx.arc(-pad.w * 0.28, -4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe07d";
      ctx.beginPath();
      ctx.arc(-pad.w * 0.28, -4, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });

    ctx.restore();
  }

  // Canteiros aparecem APENAS na Fase 1
  function drawGardenBeds() {
    if (currentPhaseIndex !== 0) return;

    gardenBeds.forEach(bed => {
      if (bed.x < camera.x - 80 || bed.x > camera.x + W + 80) return;

      ctx.save();
      ctx.translate(bed.x, bed.y);

      ctx.fillStyle = bed.planted ? "#6e472b" : "#8a5c38";
      ctx.strokeStyle = "#52331c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-28, -8, 56, 12, 6);
      ctx.fill();
      ctx.stroke();

      [-24, -12, 0, 12, 24].forEach(px => {
        ctx.fillStyle = "#b5beb8";
        ctx.beginPath();
        ctx.arc(px, 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!bed.planted) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.5 + bed.x * 0.05);
        ctx.strokeStyle = `rgba(255, 240, 150, ${0.45 + pulse * 0.45})`;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-24, -20, 48, 12, 6);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const g = bed.growth;
        const sway = Math.sin(elapsed * 2 + bed.x * 0.03) * 2.5 * g;
        ctx.scale(g, g);

        if (bed.variant === "sunflower" || bed.variant === "flowers" || bed.variant === "roses") {
          const stems = [-12, 0, 12];
          const colors =
            bed.variant === "sunflower"
              ? ["#ffd447", "#ffbe2e", "#ffe066"]
              : bed.variant === "roses"
              ? ["#ff6b8b", "#ff8fa3", "#ff4d6d"]
              : ["#f497b6", "#9be2ff", "#ffe382"];

          stems.forEach((sx, idx) => {
            const h = idx === 1 ? 38 : 28;
            ctx.strokeStyle = "#4d9444";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx, -6);
            ctx.quadraticCurveTo(sx + sway * 0.5, -h * 0.5, sx + sway, -h);
            ctx.stroke();

            const fx = sx + sway;
            const fy = -h;
            for (let p = 0; p < 6; p++) {
              const a = (p * Math.PI * 2) / 6 + elapsed * 0.4;
              ctx.fillStyle = colors[idx];
              ctx.beginPath();
              ctx.ellipse(fx + Math.cos(a) * 5.5, fy + Math.sin(a) * 5.5, 4, 2.8, a, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = bed.variant === "sunflower" ? "#6e421f" : "#fff59e";
            ctx.beginPath();
            ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          });
        } else {
          ctx.strokeStyle = "#7a5233";
          ctx.lineWidth = 6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.quadraticCurveTo(sway * 0.4, -30, sway, -48);
          ctx.stroke();

          ctx.fillStyle = "#5fb354";
          ctx.beginPath();
          ctx.arc(-14 + sway, -48, 16, 0, Math.PI * 2);
          ctx.arc(14 + sway, -48, 16, 0, Math.PI * 2);
          ctx.arc(sway, -62, 20, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = bed.variant === "tree" ? "#ff6b6b" : "#ffe382";
          [[-10, -50], [11, -46], [2, -64]].forEach(([ax, ay]) => {
            ctx.beginPath();
            ctx.arc(ax + sway, ay, 3.3, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      ctx.restore();
    });
  }

  function drawTrampolines() {
    trampolines.forEach(tr => {
      if (tr.x < camera.x - 60 || tr.x > camera.x + W + 60) return;

      const squashX = 1 + tr.compress * 0.34;
      const squashY = 1 - tr.compress * 0.36;

      ctx.save();
      ctx.translate(tr.x + tr.w / 2, tr.y);
      ctx.scale(squashX, squashY);

      if (tr.style === "mushroom") {
        ctx.fillStyle = "#f7eed7";
        ctx.strokeStyle = "#b8a682";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-9, -16, 18, 16, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#e8535d";
        ctx.strokeStyle = "#9e2b33";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -18, 23, 12, 0, Math.PI, Math.PI * 2);
        ctx.quadraticCurveTo(23, -13, 0, -13);
        ctx.quadraticCurveTo(-23, -13, -23, -18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff8e6";
        [[-10, -21], [0, -24], [11, -20]].forEach(([dx, dy]) => {
          ctx.beginPath();
          ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.strokeStyle = "#4d9444";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -16);
        ctx.stroke();

        ctx.fillStyle = "#ffbe3b";
        ctx.strokeStyle = "#b57a14";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -18, 24, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff099";
        ctx.beginPath();
        ctx.ellipse(0, -18, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  // Regador mágico e brotos aparecem APENAS na Fase 2
  function drawWateringCanAndSprouts() {
    if (currentPhaseIndex !== 1) return;

    if (!wateringCan.collected && wateringCan.x >= camera.x - 50 && wateringCan.x <= camera.x + W + 50) {
      const bob = Math.sin(elapsed * 3) * 4;
      ctx.save();
      ctx.translate(wateringCan.x, wateringCan.y + bob);

      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
      glow.addColorStop(0, "rgba(130, 225, 255, 0.75)");
      glow.addColorStop(1, "rgba(130, 225, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#4db6ac";
      ctx.strokeStyle = "#266e67";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-10, -8, 18, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8, 2);
      ctx.lineTo(18, -7);
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-10, -2, 6, Math.PI * 0.5, Math.PI * 1.5);
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.restore();
    }

    magicSprouts.forEach(sp => {
      if (sp.x < camera.x - 140 || sp.x > camera.x + W + 140) return;

      ctx.save();
      // Base de terra fofa do broto
      ctx.fillStyle = "#7a5233";
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.groundY - 2, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Broto na base
      ctx.fillStyle = "#5fb354";
      ctx.beginPath();
      ctx.ellipse(sp.x - 6, sp.groundY - 6, 8, 4, -0.4, 0, Math.PI * 2);
      ctx.ellipse(sp.x + 6, sp.groundY - 6, 8, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();

      if (!sp.watered) {
        // Pequena gota azul flutuante discreta quando o jogador já tem o regador
        if (hasWateringCan) {
          const dropY = sp.groundY - 24 + Math.sin(elapsed * 4) * 3;
          ctx.fillStyle = "#72efdd";
          ctx.beginPath();
          ctx.arc(sp.x, dropY, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const g = sp.growth;
        const b = sp.bridge;
        const topY = sp.groundY - (sp.groundY - b.y) * g;

        ctx.strokeStyle = "#488f3e";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.groundY);
        ctx.quadraticCurveTo(sp.x - 10, (sp.groundY + topY) * 0.5, b.x + b.w * 0.5, topY + 8);
        ctx.stroke();

        if (g > 0.25) {
          const bw = b.w * g;
          const bx = b.x + (b.w - bw) * 0.5;
          ctx.fillStyle = "#62b856";
          ctx.strokeStyle = "#367330";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bx, topY, bw, b.h, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#9be37d";
          for (let lx = bx + 14; lx < bx + bw - 12; lx += 24) {
            ctx.beginPath();
            ctx.ellipse(lx, topY + 2, 7, 3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    });
  }

  function drawTree(tree) {
    if (tree.x < camera.x - 160 || tree.x > camera.x + W + 160) return;
    const baseY = getGroundY(tree.x + 24) + 4;
    const sway = Math.sin(elapsed * 1.4 + tree.x * 0.02) * 3;

    ctx.save();
    ctx.translate(tree.x, baseY);
    ctx.scale(tree.scale, tree.scale);

    ctx.fillStyle = "rgba(44, 82, 42, 0.14)";
    ctx.beginPath();
    ctx.ellipse(24, -2, 48, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.quadraticCurveTo(16, -55, 17, -145);
    ctx.lineTo(33, -145);
    ctx.quadraticCurveTo(34, -55, 42, 0);
    ctx.closePath();
    ctx.fillStyle = textures.bark;
    ctx.fill();

    ctx.save();
    ctx.translate(sway, 0);

    ctx.fillStyle = tree.variant === 1 ? "#4f8d4e" : "#569653";
    ctx.beginPath();
    ctx.arc(-8, -155, 36, 0, Math.PI * 2);
    ctx.arc(58, -152, 36, 0, Math.PI * 2);
    ctx.arc(25, -184, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-4, -162, 34, 0, Math.PI * 2);
    ctx.arc(54, -159, 34, 0, Math.PI * 2);
    ctx.arc(25, -190, 46, 0, Math.PI * 2);
    ctx.arc(25, -156, 38, 0, Math.PI * 2);
    ctx.fillStyle = textures.foliage;
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function drawBush(bush) {
    if (bush.x < camera.x - 80 || bush.x > camera.x + W + 80) return;
    const baseY = getGroundY(bush.x) + 2;
    const sway = Math.sin(elapsed * 2 + bush.x * 0.04) * 1.5;

    ctx.save();
    ctx.translate(bush.x, baseY);
    ctx.scale(bush.scale, bush.scale);

    ctx.fillStyle = "#4d8a4b";
    ctx.beginPath();
    ctx.arc(-16 + sway * 0.4, -10, 18, 0, Math.PI * 2);
    ctx.arc(18 + sway * 0.4, -9, 17, 0, Math.PI * 2);
    ctx.arc(2 + sway * 0.7, -18, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-12 + sway * 0.5, -13, 15, 0, Math.PI * 2);
    ctx.arc(15 + sway * 0.5, -12, 15, 0, Math.PI * 2);
    ctx.arc(2 + sway * 0.8, -21, 19, 0, Math.PI * 2);
    ctx.fillStyle = textures.foliage;
    ctx.fill();

    ctx.restore();
  }

  function drawTerrain() {
    const startX = Math.max(0, Math.floor(camera.x / 20) * 20 - 20);
    const endX = Math.min(WORLD_W, Math.ceil((camera.x + W) / 20) * 20 + 20);

    ctx.beginPath();
    ctx.moveTo(startX, H);
    for (let x = startX; x <= endX; x += 20) {
      ctx.lineTo(x, getGroundY(x));
    }
    ctx.lineTo(endX, H);
    ctx.closePath();
    ctx.fillStyle = textures.grass;
    ctx.fill();

    ctx.strokeStyle = "#66a853";
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 20) {
      const gy = getGroundY(x) + 3;
      if (x === startX) ctx.moveTo(x, gy);
      else ctx.lineTo(x, gy);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(startX, H);
    for (let x = startX; x <= endX; x += 20) {
      const pathTop = getGroundY(x) + 36 + Math.sin(x * 0.008) * 5;
      ctx.lineTo(x, pathTop);
    }
    ctx.lineTo(endX, H);
    ctx.closePath();
    ctx.fillStyle = textures.path;
    ctx.fill();
  }

  function drawPlatforms() {
    platforms.forEach(p => {
      if (p.x + p.w < camera.x - 40 || p.x > camera.x + W + 40) return;
      const gY = getGroundY(p.x + p.w / 2);

      ctx.save();
      if (p.style === "wood") {
        if (p.x + p.w < CREEK.startX || p.x > CREEK.endX) {
          ctx.fillStyle = "#7a5333";
          ctx.fillRect(p.x + 14, p.y + p.h - 2, 8, Math.max(0, gY - p.y - p.h + 6));
          ctx.fillRect(p.x + p.w - 22, p.y + p.h - 2, 8, Math.max(0, gY - p.y - p.h + 6));
        }

        ctx.fillStyle = textures.wood;
        ctx.strokeStyle = "#6e4727";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.stroke();
      } else if (p.style === "branch") {
        ctx.fillStyle = textures.bark;
        ctx.strokeStyle = "#5c3b20";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#6ab359";
        for (let lx = p.x + 14; lx < p.x + p.w - 12; lx += 26) {
          ctx.beginPath();
          ctx.ellipse(lx, p.y + 1, 9, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = textures.stone;
        ctx.strokeStyle = "#5d6961";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h + 2, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#76ba62";
        ctx.beginPath();
        ctx.roundRect(p.x + 2, p.y - 2, p.w - 4, 6, 4);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawObstacles() {
    obstacles.forEach(obs => {
      if (obs.x + obs.w < camera.x - 40 || obs.x > camera.x + W + 40) return;

      ctx.save();
      ctx.fillStyle = "rgba(40, 72, 38, 0.18)";
      ctx.beginPath();
      ctx.ellipse(obs.x + obs.w / 2, obs.y + obs.h + 2, obs.w * 0.52, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (obs.style === "boulder") {
        ctx.fillStyle = textures.stone;
        ctx.strokeStyle = "#556159";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(obs.x + 4, obs.y + obs.h);
        ctx.bezierCurveTo(obs.x - 4, obs.y + 14, obs.x + 12, obs.y, obs.x + obs.w / 2, obs.y);
        ctx.bezierCurveTo(obs.x + obs.w - 12, obs.y, obs.x + obs.w + 4, obs.y + 14, obs.x + obs.w - 4, obs.y + obs.h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#6db35b";
        ctx.beginPath();
        ctx.ellipse(obs.x + obs.w * 0.45, obs.y + 6, obs.w * 0.32, 6, -0.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = textures.stone;
        ctx.strokeStyle = "#4d5951";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, [14, 14, 4, 4]);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = textures.foliage;
        ctx.beginPath();
        ctx.roundRect(obs.x - 4, obs.y - 6, obs.w + 8, 22, 10);
        ctx.fill();
        ctx.strokeStyle = "#3f7a3e";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawAnimatedFlower(f) {
    if (f.inCreek || f.x < camera.x - 30 || f.x > camera.x + W + 30) return;
    const sway = Math.sin(elapsed * 2.4 + f.phase) * 2.5;
    ctx.save();
    ctx.translate(f.x, f.y);

    ctx.strokeStyle = "#5b9a52";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(sway * 0.5, 5, sway, 0);
    ctx.stroke();

    ctx.translate(sway, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(a) * f.size * 0.55,
        Math.sin(a) * f.size * 0.55,
        f.size * 0.42,
        f.size * 0.34,
        a,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = "#f5c84c";
    ctx.beginPath();
    ctx.arc(0, 0, f.size * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawButterfly(b) {
    if (b.x < camera.x - 40 || b.x > camera.x + W + 40) return;
    const flap = Math.abs(Math.sin(elapsed * b.wingSpeed + b.phase));
    const dir = b.speed >= 0 ? 1 : -1;

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(dir, 1);

    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.ellipse(-3, -4, 7 * (0.25 + flap * 0.75), 5, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-2, 3, 5 * (0.25 + flap * 0.75), 3.6, 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#4d4637";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 5);
    ctx.stroke();

    ctx.restore();
  }

  function drawBackground() {
    const phase = PHASES[currentPhaseIndex];
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, phase.skyTop);
    sky.addColorStop(0.55, phase.skyMid);
    sky.addColorStop(1, phase.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    drawStars(phase);
    drawCelestialBody(phase);
    clouds.forEach(c => drawCloud(c, camera.x * 0.22, phase));
    drawParallaxHills(phase);

    ctx.save();
    ctx.translate(-camera.x, 0);

    trees.forEach(drawTree);
    bushes.forEach(drawBush);
    drawTerrain();
    drawCreekAndLilyPads();
    drawGardenBeds();
    drawObstacles();
    drawPlatforms();
    drawTrampolines();
    drawWateringCanAndSprouts();
    bgFlowers.forEach(drawAnimatedFlower);

    if (!phase.isNight) {
      ambientPollen.forEach(p => {
        if (p.x < camera.x - 15 || p.x > camera.x + W + 15) return;
        const py = p.y + Math.sin(elapsed * 1.5 + p.phase) * 7;
        ctx.fillStyle = `rgba(255, 250, 200, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      butterflies.forEach(drawButterfly);
    }

    ctx.restore();
  }

  // =========================================================================
  // PERSONAGENS: LILO E PIP
  // =========================================================================
  function drawLiloHat() {
    const hat = customization.hat;
    if (hat === "none") return;

    ctx.save();
    ctx.translate(0, -17);

    if (hat === "gardener") {
      ctx.fillStyle = "#f2cf7e";
      ctx.strokeStyle = "#9e7328";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 27, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -1, 15, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#5ba857";
      ctx.fillRect(-14.5, -5, 29, 4);
    } else if (hat === "mushroom") {
      ctx.fillStyle = "#e8535d";
      ctx.strokeStyle = "#91262e";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, -2, 24, 13, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(24, 3, 0, 3);
      ctx.quadraticCurveTo(-24, 3, -24, -2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff9e6";
      [[-10, -6], [1, -9], [11, -5]].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (hat === "crown") {
      const flowerColors = ["#ff85a1", "#ffe066", "#9be2ff", "#c9b6ff", "#ff9e6d"];
      [-14, -7, 0, 7, 14].forEach((fx, i) => {
        ctx.fillStyle = flowerColors[i];
        ctx.beginPath();
        ctx.arc(fx, -1 + Math.abs(fx) * 0.1, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff8b8";
        ctx.beginPath();
        ctx.arc(fx, -1 + Math.abs(fx) * 0.1, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  function drawLilo() {
    const cx = player.x + player.w / 2;
    const bottomY = player.y + player.h;
    const localGround = getGroundY(cx);
    const altitude = Math.max(0, localGround - bottomY);

    if (PHASES[currentPhaseIndex].isNight) {
      const nightGlow = ctx.createRadialGradient(cx, bottomY - 34, 10, cx, bottomY - 34, 115);
      nightGlow.addColorStop(0, "rgba(255, 244, 175, 0.28)");
      nightGlow.addColorStop(1, "rgba(255, 244, 175, 0)");
      ctx.fillStyle = nightGlow;
      ctx.beginPath();
      ctx.arc(cx, bottomY - 34, 115, 0, Math.PI * 2);
      ctx.fill();
    }

    const shadowScale = Math.max(0.42, 1 - altitude / 240);
    ctx.fillStyle = `rgba(45, 82, 42, ${0.24 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(cx, localGround + 3, 24 * shadowScale, 6.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const isMoving = Math.abs(player.vx) > 5 && player.onGround;
    const breath = player.onGround && !isMoving ? Math.sin(elapsed * 3.2) * 1.8 : 0;
    const walkBob = isMoving ? Math.abs(Math.sin(player.walkCycle)) * -4.5 : 0;

    ctx.save();
    ctx.translate(cx, bottomY + walkBob);
    ctx.scale(player.facing * player.scaleX, player.scaleY);

    const tilt = isMoving ? 0.06 : !player.onGround ? Math.max(-0.14, Math.min(0.14, player.vy * 0.00025)) : 0;
    ctx.rotate(tilt);

    const legSwing = isMoving ? Math.sin(player.walkCycle) * 8 : 0;
    const legLiftL = isMoving ? Math.max(0, -Math.cos(player.walkCycle)) * 6 : !player.onGround ? 5 : 0;
    const legLiftR = isMoving ? Math.max(0, Math.cos(player.walkCycle)) * 6 : !player.onGround ? 3 : 0;

    ctx.fillStyle = "#3f7a44";
    ctx.beginPath();
    ctx.ellipse(-7 - legSwing * 0.8, -6 - legLiftL, 8.5, 5.5, legSwing * 0.04, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4d8e52";
    ctx.beginPath();
    ctx.ellipse(8 + legSwing * 0.8, -6 - legLiftR, 9, 5.8, -legSwing * 0.04, 0, Math.PI * 2);
    ctx.fill();

    const armSwing = isMoving ? Math.sin(player.walkCycle) * 10 : !player.onGround ? -14 : Math.sin(elapsed * 2.5) * 1.5;
    ctx.strokeStyle = "#4c8f51";
    ctx.lineWidth = 7.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, -31 + breath * 0.5);
    ctx.quadraticCurveTo(-20, -24 + armSwing * 0.5, -18 - armSwing * 0.35, -18 + armSwing * 0.6);
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(0, -44, 0, -8);
    bodyGrad.addColorStop(0, "#75c46b");
    bodyGrad.addColorStop(1, "#4e974f");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#3b7740";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(-14, -38 + breath * 0.5);
    ctx.bezierCurveTo(-20, -24, -20, -10, -10, -9);
    ctx.quadraticCurveTo(0, -6, 11, -9);
    ctx.bezierCurveTo(20, -10, 20, -24, 14, -38 + breath * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#a2de7f";
    ctx.beginPath();
    ctx.moveTo(-14, -36 + breath * 0.5);
    ctx.quadraticCurveTo(-8, -28, 0, -33 + breath * 0.5);
    ctx.quadraticCurveTo(8, -28, 14, -36 + breath * 0.5);
    ctx.quadraticCurveTo(0, -39 + breath * 0.5, -14, -36 + breath * 0.5);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -48 + breath);

    const targetSway = isMoving
      ? -0.28 + Math.sin(player.walkCycle * 2) * 0.12
      : !player.onGround
      ? Math.max(-0.5, Math.min(0.45, player.vy * 0.0008))
      : Math.sin(elapsed * 2.2) * 0.08;
    player.leafSway += (targetSway - player.leafSway) * 0.15;

    const lc = customization.leaf;
    ctx.save();
    ctx.translate(0, -19);
    ctx.rotate(player.leafSway);

    const leafGrad = ctx.createLinearGradient(-12, -22, 10, 0);
    leafGrad.addColorStop(0, lc.top);
    leafGrad.addColorStop(1, lc.bottom);
    ctx.fillStyle = leafGrad;
    ctx.strokeStyle = lc.stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(-14, -6, -12, -23, -2, -25);
    ctx.bezierCurveTo(8, -20, 9, -6, 0, 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = lc.vein;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-3, -10, -2, -20);
    ctx.stroke();

    ctx.fillStyle = lc.side;
    ctx.beginPath();
    ctx.moveTo(1, 1);
    ctx.bezierCurveTo(10, -2, 16, -11, 12, -16);
    ctx.bezierCurveTo(5, -14, 2, -6, 1, 1);
    ctx.fill();
    ctx.strokeStyle = lc.stroke;
    ctx.stroke();
    ctx.restore();

    const headGrad = ctx.createRadialGradient(-5, -6, 4, 0, 0, 25);
    headGrad.addColorStop(0, "#b4ea96");
    headGrad.addColorStop(0.7, "#8ad376");
    headGrad.addColorStop(1, "#66b25c");
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = "#3f7d43";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawLiloHat();

    ctx.fillStyle = "rgba(244, 146, 152, 0.55)";
    ctx.beginPath();
    ctx.ellipse(-9, 6, 4.8, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(13, 6, 4.8, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyeX1 = -3, eyeX2 = 9, eyeY = -1;
    if (player.isBlinking) {
      ctx.strokeStyle = "#26472f";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      [eyeX1, eyeX2].forEach(ex => {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1, 3.2, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
      });
    } else {
      [eyeX1, eyeX2].forEach(ex => {
        ctx.fillStyle = "#23402b";
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 3.1, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(ex + 1, eyeY - 1.4, 1.3, 0, Math.PI * 2);
        ctx.arc(ex - 0.8, eyeY + 1.3, 0.65, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.strokeStyle = "#26472f";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    if (!player.onGround) {
      ctx.fillStyle = "#e07a7a";
      ctx.beginPath();
      ctx.arc(3, 6.5, 3.5, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(3, 4.5, 5.2, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    ctx.restore();

    const frontArm = carrying ? -18 : -armSwing;
    ctx.strokeStyle = "#62b163";
    ctx.lineWidth = 7.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(10, -31 + breath * 0.5);
    if (carrying) {
      ctx.quadraticCurveTo(18, -42, 12, -55);
    } else {
      ctx.quadraticCurveTo(18, -24 + frontArm * 0.5, 16 + frontArm * 0.35, -18 + frontArm * 0.6);
    }
    ctx.stroke();

    ctx.restore();
  }

  function drawPip() {
    if (pip.x < camera.x - 100 || pip.x > camera.x + W + 100) return;

    const isFlying = Math.hypot(pip.x - pip.perchX, pip.y - pip.perchY) > 10 || carrying !== null;
    const hopOffset = !isFlying && pip.isHopping ? Math.sin(pip.hopProgress * Math.PI) * -14 : 0;
    const bob = Math.sin(elapsed * 4.5) * 2.2;
    const x = pip.x;
    const y = pip.y + hopOffset + bob;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pip.facing, 1);

    if (!isFlying) {
      ctx.strokeStyle = "#c9852b";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-4, 22);
      ctx.lineTo(-6, 30 - hopOffset * 0.4);
      ctx.moveTo(5, 22);
      ctx.lineTo(7, 30 - hopOffset * 0.4);
      ctx.stroke();
    }

    ctx.fillStyle = "#d99d2b";
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.lineTo(-27, 4);
    ctx.lineTo(-24, 15);
    ctx.closePath();
    ctx.fill();

    const bodyGrad = ctx.createRadialGradient(2, 6, 4, 0, 10, 20);
    bodyGrad.addColorStop(0, "#fff2a6");
    bodyGrad.addColorStop(0.65, "#f7cd52");
    bodyGrad.addColorStop(1, "#dda22d");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#b37c1d";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 12, 17, 13.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff8d6";
    ctx.beginPath();
    ctx.ellipse(4, 15, 10, 7.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    const flap = isFlying
      ? Math.sin(elapsed * 22) * 0.85
      : pip.isHopping
      ? Math.sin(pip.hopProgress * Math.PI * 4) * 0.65
      : Math.sin(elapsed * 2) * 0.08;
    ctx.save();
    ctx.translate(-3, 9);
    ctx.rotate(-0.2 + flap);
    ctx.fillStyle = "#e3a930";
    ctx.strokeStyle = "#b37c1d";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-4, 2, 11, 6.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#ffe275";
    ctx.strokeStyle = "#b37c1d";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(6, -3, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f2be42";
    ctx.beginPath();
    ctx.moveTo(3, -15);
    ctx.quadraticCurveTo(0, -24, 7, -20);
    ctx.quadraticCurveTo(10, -25, 11, -15);
    ctx.fill();

    ctx.fillStyle = "#eb8234";
    ctx.beginPath();
    ctx.moveTo(17, -5);
    ctx.lineTo(28, -1);
    ctx.lineTo(17, 3);
    ctx.closePath();
    ctx.fill();

    if (pip.isBlinking) {
      ctx.strokeStyle = "#3d3522";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(13, -4);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#362e1e";
      ctx.beginPath();
      ctx.arc(10.5, -4.5, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(11.3, -5.4, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Em Fase 3, Pip aponta discretamente a direção da lixeira certa quando Lilo segura um item
    if (currentPhaseIndex === 2 && carrying) {
      const targetBin = bins.find(b => b.type === carrying.type);
      if (targetBin) {
        const dirArrow = targetBin.x >= pip.x ? "→" : "←";
        ctx.save();
        ctx.font = "bold 10px 'Nunito Sans', Arial, sans-serif";
        const txt = `${targetBin.label} ${dirArrow}`;
        const bw = ctx.measureText(txt).width + 14;
        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.strokeStyle = targetBin.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(x - bw / 2, y - 40, bw, 18, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = targetBin.dark;
        ctx.textAlign = "center";
        ctx.fillText(txt, x, y - 28);
        ctx.restore();
      }
    }
  }

  // =========================================================================
  // ITENS EXCLUSIVOS DE CADA FASE
  // =========================================================================
  function drawSeed(seed) {
    if (currentPhaseIndex !== 0) return;
    if (seed.collected || seed.x < camera.x - 40 || seed.x > camera.x + W + 40) return;
    const floatY = Math.sin(elapsed * 3.1 + seed.phase) * 5;
    const sx = seed.x;
    const sy = seed.y + floatY;

    ctx.save();
    ctx.translate(sx, sy);

    const glowR = 20 + Math.sin(elapsed * 4 + seed.phase) * 3;
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, glowR);
    glow.addColorStop(0, "rgba(255, 241, 145, 0.65)");
    glow.addColorStop(1, "rgba(255, 241, 145, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#69b956";
    ctx.strokeStyle = "#3e7d36";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(-9, -18, -2, -21);
    ctx.quadraticCurveTo(3, -16, 0, -8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(10, -17, 6, -20);
    ctx.quadraticCurveTo(0, -16, 0, -8);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(-0.25);
    const seedGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 12);
    seedGrad.addColorStop(0, "#d8a86a");
    seedGrad.addColorStop(0.6, "#9c6b39");
    seedGrad.addColorStop(1, "#6c4521");
    ctx.fillStyle = seedGrad;
    ctx.strokeStyle = "#593819";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.bezierCurveTo(9, -6, 9, 8, 0, 12);
    ctx.bezierCurveTo(-9, 8, -9, -6, 0, -10);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawBonusSeed() {
    if (currentPhaseIndex !== 0 || !bonusSeed.active || bonusSeed.collected) return;
    if (bonusSeed.x < camera.x - 40 || bonusSeed.x > camera.x + W + 40) return;

    const bob = Math.sin(elapsed * 4.5) * 4;
    ctx.save();
    ctx.translate(bonusSeed.x, bonusSeed.y + bob);

    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
    glow.addColorStop(0, "rgba(255, 225, 90, 0.85)");
    glow.addColorStop(1, "rgba(255, 225, 90, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffd43b";
    ctx.strokeStyle = "#a67408";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.bezierCurveTo(10, -7, 10, 9, 0, 13);
    ctx.bezierCurveTo(-10, 9, -10, -7, 0, -12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#76d156";
    ctx.beginPath();
    ctx.ellipse(4, -14, 6, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawRecycleSprite(type, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (type === "papel") {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#4a90d9";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, -16);
      ctx.lineTo(5, -16);
      ctx.lineTo(12, -9);
      ctx.lineTo(12, 15);
      ctx.lineTo(-11, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#d9ecff";
      ctx.beginPath();
      ctx.moveTo(5, -16);
      ctx.lineTo(5, -9);
      ctx.lineTo(12, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (type === "organico") {
      ctx.fillStyle = "#ffe066";
      ctx.strokeStyle = "#9c7416";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.quadraticCurveTo(-14, -2, -11, 12);
      ctx.quadraticCurveTo(-4, 6, 0, -2);
      ctx.quadraticCurveTo(4, 6, 11, 12);
      ctx.quadraticCurveTo(14, -2, 0, -13);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#6e472b";
      ctx.beginPath();
      ctx.roundRect(-2.5, -17, 5, 5, 2);
      ctx.fill();
    } else if (type === "plastico") {
      const bottleGrad = ctx.createLinearGradient(-10, 0, 10, 0);
      bottleGrad.addColorStop(0, "#f9d5d8");
      bottleGrad.addColorStop(0.35, "#ffffff");
      bottleGrad.addColorStop(0.75, "#f49ea4");
      bottleGrad.addColorStop(1, "#db646d");

      ctx.fillStyle = bottleGrad;
      ctx.strokeStyle = "#c94a53";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-9, -9, 18, 25, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e35d66";
      ctx.beginPath();
      ctx.roundRect(-4.5, -17, 9, 8, 2.5);
      ctx.fill();
      ctx.stroke();
    } else {
      const metalGrad = ctx.createLinearGradient(-11, 0, 11, 0);
      metalGrad.addColorStop(0, "#c8c9c2");
      metalGrad.addColorStop(0.3, "#ffffff");
      metalGrad.addColorStop(0.65, "#e6e7df");
      metalGrad.addColorStop(1, "#9fa198");

      ctx.fillStyle = metalGrad;
      ctx.strokeStyle = "#8a7535";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-11, -13, 22, 28, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e6b43c";
      ctx.fillRect(-10, -4, 20, 10);
    }

    ctx.restore();
  }

  function drawRecycleObject(o) {
    if (currentPhaseIndex !== 2) return;
    if (o.collected || (carrying && carrying === o)) return;
    if (o.x < camera.x - 50 || o.x > camera.x + W + 50) return;

    const hover = Math.sin(elapsed * 2.6 + o.x * 0.02) * 2.5;

    ctx.fillStyle = "rgba(45, 76, 42, 0.18)";
    ctx.beginPath();
    ctx.ellipse(o.x, o.y + 20, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    drawRecycleSprite(o.type, o.x, o.y + hover, 1);

    ctx.save();
    ctx.font = "bold 10px 'Nunito Sans', Arial, sans-serif";
    const textW = ctx.measureText(o.label).width + 12;
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.roundRect(o.x - textW / 2, o.y + 18, textW, 16, 8);
    ctx.fill();
    ctx.fillStyle = "#36503a";
    ctx.textAlign = "center";
    ctx.fillText(o.label, o.x, o.y + 29);
    ctx.restore();
  }

  function drawBins() {
    if (currentPhaseIndex !== 2) return;

    bins.forEach(bin => {
      if (bin.x < camera.x - 60 || bin.x > camera.x + W + 60) return;
      const active = carrying && carrying.type === bin.type;
      const bounceY = bin.bounce > 0 ? Math.sin(bin.bounce * Math.PI) * -9 : 0;

      ctx.save();
      ctx.translate(bin.x, bin.y + bounceY);

      ctx.fillStyle = "rgba(40, 68, 38, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 2 - bounceY, 24, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (active) {
        const pulse = 0.55 + Math.sin(elapsed * 6) * 0.35;
        ctx.strokeStyle = `rgba(255, 255, 255, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-27, -72, 54, 74, 11);
        ctx.stroke();

        const arrowY = -82 + Math.sin(elapsed * 6) * 4;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(0, arrowY + 8);
        ctx.lineTo(-7, arrowY);
        ctx.lineTo(7, arrowY);
        ctx.closePath();
        ctx.fill();
      }

      const binGrad = ctx.createLinearGradient(-22, 0, 22, 0);
      binGrad.addColorStop(0, bin.color);
      binGrad.addColorStop(0.35, bin.color);
      binGrad.addColorStop(1, bin.dark);

      ctx.fillStyle = binGrad;
      ctx.strokeStyle = "rgba(30, 50, 32, 0.35)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-21, -58);
      ctx.lineTo(21, -58);
      ctx.lineTo(18, -2);
      ctx.quadraticCurveTo(0, 2, -18, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#476348";
      ctx.beginPath();
      ctx.roundRect(-24, -66, 48, 10, 4);
      ctx.fill();
      ctx.fillStyle = "#5f8260";
      ctx.beginPath();
      ctx.roundRect(-8, -70, 16, 5, 3);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 7.6px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(bin.label, 0, -37);
      ctx.font = "bold 16px Arial, sans-serif";
      ctx.fillText(bin.type === "organico" ? "🌱" : "♻", 0, -14);

      ctx.restore();
    });
  }

  function drawCarried() {
    if (currentPhaseIndex !== 2 || !carrying) return;
    const hover = Math.sin(elapsed * 5) * 2;
    drawRecycleSprite(carrying.type, player.x + player.w / 2, player.y - 18 + hover, 0.85);
  }

  // Minimapa limpo mostrando apenas os itens relevantes da fase atual
  function drawHUDWidgets() {
    const mapX = 16, mapY = 14, mapW = 240, mapH = 42;
    const scaleX = (mapW - 20) / WORLD_W;
    const originX = mapX + 10;

    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.strokeStyle = "rgba(71, 122, 69, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, mapW, mapH, 12);
    ctx.fill();
    ctx.stroke();

    // Linha do terreno no minimapa
    ctx.strokeStyle = "#76b765";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let wx = 0; wx <= WORLD_W; wx += 80) {
      const mx = originX + wx * scaleX;
      const my = mapY + 12 + (getGroundY(wx) / H) * 24;
      if (wx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.stroke();

    // Marcadores exclusivos da fase atual no minimapa
    if (currentPhaseIndex === 0) {
      gardenBeds.forEach(bed => {
        const gx = originX + bed.x * scaleX;
        const gy = mapY + 11 + (bed.y / H) * 24;
        ctx.fillStyle = bed.planted ? "#47b856" : "#8c583a";
        ctx.fillRect(gx - 2.5, gy - 2, 5, 3);
      });
      seeds.forEach(s => {
        if (s.collected) return;
        const sx = originX + s.x * scaleX;
        const sy = mapY + 10 + (s.y / H) * 24;
        ctx.fillStyle = "#e6b800";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (currentPhaseIndex === 1) {
      if (!wateringCan.collected) {
        const wx = originX + wateringCan.x * scaleX;
        const wy = mapY + 10 + (wateringCan.y / H) * 24;
        ctx.fillStyle = "#26a69a";
        ctx.beginPath();
        ctx.arc(wx, wy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      magicSprouts.forEach(sp => {
        const sx = originX + sp.x * scaleX;
        const sy = mapY + 11 + (sp.groundY / H) * 24;
        ctx.fillStyle = sp.watered ? "#47b856" : "#4dd0e1";
        ctx.fillRect(sx - 2.5, sy - 3, 5, 4);
      });
    } else {
      bins.forEach(b => {
        const bx = originX + b.x * scaleX;
        const by = mapY + 10 + (b.y / H) * 24;
        ctx.fillStyle = b.color;
        ctx.fillRect(bx - 2.5, by - 5, 5, 5);
      });
      objects.forEach(o => {
        if (o.collected || (carrying && carrying === o)) return;
        const ox = originX + o.x * scaleX;
        const oy = mapY + 10 + (o.y / H) * 24;
        ctx.fillStyle = o.color;
        ctx.beginPath();
        ctx.arc(ox, oy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Câmera
    const camViewX = originX + camera.x * scaleX;
    const camViewW = W * scaleX;
    ctx.strokeStyle = "rgba(49, 88, 58, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(camViewX, mapY + 5, camViewW, mapH - 10);

    // Lilo
    const lx = originX + (player.x + player.w / 2) * scaleX;
    const ly = mapY + 10 + ((player.y + player.h) / H) * 24;
    ctx.fillStyle = "#28734f";
    ctx.beginPath();
    ctx.arc(lx, ly - 2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pílula limpa com o objetivo exclusivo da fase atual
    const phase = PHASES[currentPhaseIndex];
    let objectivePill = "";
    if (currentPhaseIndex === 0) {
      objectivePill = `Fase 1/3 • ${phase.name}  |  🌱 Bolsa: ${seedBag}  •  Plantados: ${plantedTotal}/5`;
    } else if (currentPhaseIndex === 1) {
      objectivePill = `Fase 2/3 • ${phase.name}  |  🚿 Regador: ${hasWateringCan ? "Sim" : "Não"}  •  Brotos: ${wateredTotal}/4`;
    } else {
      objectivePill = `Fase 3/3 • ${phase.name}  |  ♻️ Reciclados: ${recycleTotal}/4`;
    }

    const badgeX = mapX + mapW + 10;
    ctx.font = "bold 11.5px 'Nunito Sans', Arial, sans-serif";
    const badgeW = ctx.measureText(objectivePill).width + 22;

    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.strokeStyle = "rgba(71, 122, 69, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(badgeX, mapY + 6, badgeW, 30, 15);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2c4a32";
    ctx.textAlign = "left";
    ctx.fillText(objectivePill, badgeX + 11, mapY + 25);

    ctx.restore();
  }

  function drawScene() {
    drawBackground();

    ctx.save();
    ctx.translate(-camera.x, 0);
    seeds.forEach(drawSeed);
    drawBonusSeed();
    objects.forEach(drawRecycleObject);
    drawBins();
    drawPip();
    drawLilo();
    drawCarried();
    drawParticles();
    drawFireflies(PHASES[currentPhaseIndex]);
    ctx.restore();

    if (PHASES[currentPhaseIndex].ambientTint) {
      ctx.fillStyle = PHASES[currentPhaseIndex].ambientTint;
      ctx.fillRect(0, 0, W, H);
    }

    drawHUDWidgets();
  }

  // =========================================================================
  // INTERFACE E ÁUDIO PROCEDURAL (WEB AUDIO API)
  // =========================================================================
  function updateUI() {
    if (ui.seeds) ui.seeds.textContent = `${plantedTotal}/5`;
    if (ui.recyclables) ui.recyclables.textContent = `${recycleTotal}/4`;
    if (ui.score) ui.score.textContent = String(score);
  }

  function showHint(message, durationMs = 3800) {
    if (!ui.hint) return;
    ui.hint.textContent = message;
    ui.hint.classList.remove("is-showing");
    void ui.hint.offsetWidth;
    ui.hint.classList.add("is-showing");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => ui.hint.classList.remove("is-showing"), durationMs);
  }

  function initAudio() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioContext = new AudioCtx();
    }
    if (audioContext && audioContext.state === "suspended") {
      audioContext.resume();
    }
  }

  function playTone(freq, duration = 0.09, vol = 0.06, type = "sine", delay = 0) {
    if (!soundOn || !freq) return;
    try {
      initAudio();
      if (!audioContext) return;
      const now = audioContext.currentTime + delay;
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.frequency.setValueAtTime(freq, now);
      osc.type = type;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch (e) {}
  }

  function beep(freq = 600, duration = 0.09, vol = 0.06, type = "sine") {
    playTone(freq, duration, vol, type, 0);
  }

  function playGrassStepSound() {
    if (!soundOn) return;
    try {
      initAudio();
      if (!audioContext) return;
      const dur = 0.055;
      const sampleRate = audioContext.sampleRate;
      const buffer = audioContext.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.45));
      }

      const noise = audioContext.createBufferSource();
      noise.buffer = buffer;

      const filter = audioContext.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1400 + Math.random() * 450;
      filter.Q.value = 2.2;

      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      gain.gain.setValueAtTime(0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioContext.destination);
      noise.start(now);
      noise.stop(now + dur);
    } catch (e) {}
  }

  function playBirdChirp() {
    if (!soundOn) return;
    try {
      initAudio();
      if (!audioContext) return;
      const base = 1950 + Math.random() * 550;
      [0, 0.11, 0.21].forEach((offset, idx) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const now = audioContext.currentTime + offset;
        const f1 = base + idx * 180;
        const f2 = f1 + (idx % 2 === 0 ? 420 : -260);
        osc.type = "sine";
        osc.frequency.setValueAtTime(f1, now);
        osc.frequency.exponentialRampToValueAtTime(f2, now + 0.085);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.028, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

        osc.connect(gain);
        gain.connect(audioContext.destination);
        osc.start(now);
        osc.stop(now + 0.095);
      });
    } catch (e) {}
  }

  function playJumpSound() {
    if (!soundOn) return;
    try {
      initAudio();
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      osc.type = "sine";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.13);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch (e) {}
  }

  function playSpringSound() {
    if (!soundOn) return;
    try {
      initAudio();
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + 0.22);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch (e) {}
  }

  function playPlantSound() {
    playTone(523.25, 0.1, 0.06, "triangle", 0);
    playTone(659.25, 0.11, 0.06, "triangle", 0.07);
    playTone(783.99, 0.16, 0.065, "triangle", 0.14);
  }

  function startMusic() {
    if (!soundOn || bgmTimer) return;
    initAudio();
    bgmTimer = setInterval(() => {
      if (!soundOn) return;
      const freq = melody[bgmStep % melody.length];
      if (freq > 0) {
        beep(freq, 0.22, 0.017, "triangle");
      }
      bgmStep++;
    }, 260);
  }

  function stopMusic() {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }

  // =========================================================================
  // CONFIGURAÇÃO DE FASE, REINÍCIO E VITÓRIA
  // =========================================================================
  function setupPhase(phaseIdx) {
    currentPhaseIndex = Math.max(0, Math.min(PHASES.length - 1, phaseIdx));
    const phase = PHASES[currentPhaseIndex];
    const lift = phase.platformLift;

    platforms.forEach((p, idx) => {
      p.y = basePlatforms[idx].baseY - lift;
    });

    seeds.forEach((s, idx) => {
      s.collected = false;
      const lifted = idx >= 1 && idx <= 4;
      s.y = s.baseY - (lifted ? lift : 0);
    });

    objects.forEach((o, idx) => {
      o.collected = false;
      o.y = o.baseY - lift;
    });

    bins.forEach((b, idx) => {
      b.bounce = 0;
      b.y = idx === 2 ? b.baseY - lift : b.baseY;
    });

    gardenBeds.forEach(bed => {
      bed.planted = false;
      bed.growth = 0;
    });

    trampolines.forEach(tr => {
      tr.compress = 0;
    });

    wateringCan.collected = false;
    wateringCan.y = 376;
    magicSprouts.forEach(sp => {
      sp.watered = false;
      sp.growth = 0;
    });

    pip.x = pip.perchX;
    pip.y = pip.perchY;
    pip.droppedBonus = false;
    bonusSeed.active = false;
    bonusSeed.collected = false;

    seedBag = 0;
    plantedTotal = 0;
    wateredTotal = 0;
    recycleTotal = 0;
    hasWateringCan = false;
    carrying = null;

    player.x = 90;
    player.y = getGroundY(114) - player.h;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.surfaceType = "ground";
    player.activeLilyPad = null;
    player.dropThroughTimer = 0;
    player.facing = 1;
    player.walkCycle = 0;
    player.scaleX = 1;
    player.scaleY = 1;
    camera.x = 0;
    particles.length = 0;
    waterRipples.length = 0;
    keys.left = keys.right = keys.jump = keys.down = false;

    updateUI();
  }

  function startNewSession(phaseIdx = 0) {
    if (phaseIdx === 0) {
      score = 0;
      Object.keys(achievements).forEach(k => {
        achievements[k] = false;
      });
    }
    setupPhase(phaseIdx);
    if (ui.start) ui.start.classList.remove("is-visible");
    if (ui.finish) ui.finish.classList.remove("is-visible");
    state = "playing";

    const phase = PHASES[currentPhaseIndex];
    showHint(`Fase ${phase.id}/3 (${phase.name}) — ${phase.objectiveTitle}`, 4600);
    lastTime = performance.now();
    if (soundOn) {
      startMusic();
      playBirdChirp();
    }
  }

  function finishPhase() {
    state = "complete";
    keys.left = keys.right = keys.jump = keys.down = false;

    if (currentPhaseIndex === PHASES.length - 1) {
      achievements.dayCycleHero = true;
    }

    if (ui.finalScore) ui.finalScore.textContent = String(score);
    renderMedalsOnFinish();

    if (ui.restartButton) {
      if (currentPhaseIndex === 0) {
        ui.restartButton.textContent = "Ir para Fase 2: Regar o Jardim →";
      } else if (currentPhaseIndex === 1) {
        ui.restartButton.textContent = "Ir para Fase 3: Reciclar o Lixo →";
      } else {
        ui.restartButton.textContent = "Jogar Novamente (Fase 1)";
      }
    }

    if (ui.finish) ui.finish.classList.add("is-visible");
    beep(880, 0.25);
    playBirdChirp();
    spawnParticles(camera.x + W / 2, H / 2 - 20, 36, {
      colors: ["#ffe07d", "#8ad66e", "#f497b6", "#89cff0"],
      minSpeed: 60,
      maxSpeed: 190,
      life: 1.1,
      shape: "star"
    });
  }

  // =========================================================================
  // FÍSICA, COLISÕES E INTERAÇÕES
  // =========================================================================
  function triggerJump() {
    if (state !== "playing" || !player.onGround) return;
    player.vy = player.jumpForce;
    player.onGround = false;
    player.surfaceType = "air";
    player.activeLilyPad = null;
    player.scaleX = 0.82;
    player.scaleY = 1.22;
    playJumpSound();
    spawnParticles(player.x + player.w / 2, player.y + player.h, 7, {
      upward: true,
      colors: ["#d8f0be", "#ffffff", "#e8d4a2"],
      minSpeed: 25,
      maxSpeed: 75,
      life: 0.35,
      gravity: 160
    });
  }

  function updateEnvironment(dt) {
    clouds.forEach(c => {
      c.x += c.speed * dt;
      if (c.x > WORLD_W + 120) c.x = -120;
    });

    butterflies.forEach(b => {
      b.x += b.speed * dt;
      b.y = b.baseY + Math.sin(elapsed * 2.2 + b.phase) * b.amp;
      if (b.speed > 0 && b.x > WORLD_W + 40) b.x = -40;
      if (b.speed < 0 && b.x < -40) b.x = WORLD_W + 40;
    });

    fireflies.forEach(ff => {
      ff.x += ff.vx * dt;
      ff.y = ff.baseY + Math.sin(elapsed * 2.6 + ff.phase) * 14;
      if (ff.x > WORLD_W + 40) ff.x = -40;
      if (ff.x < -40) ff.x = WORLD_W + 40;
    });

    ambientPollen.forEach(p => {
      p.x += p.speedX * dt;
      if (p.x > WORLD_W + 10) p.x = -10;
    });

    gardenBeds.forEach(bed => {
      if (bed.planted && bed.growth < 1) {
        bed.growth = Math.min(1, bed.growth + dt * 1.8);
      }
    });

    magicSprouts.forEach(sp => {
      if (sp.watered && sp.growth < 1) {
        sp.growth = Math.min(1, sp.growth + dt * 1.6);
      }
    });

    trampolines.forEach(tr => {
      if (tr.compress > 0) {
        tr.compress = Math.max(0, tr.compress - dt * 3.8);
      }
    });

    lilyPads.forEach(pad => {
      const targetOffset = player.activeLilyPad === pad ? 9 : 0;
      const springForce = (targetOffset - pad.offsetY) * 32;
      pad.velY = (pad.velY + springForce * dt) * Math.pow(0.08, dt);
      pad.offsetY += pad.velY * dt;
    });

    if (soundOn && state === "playing") {
      birdTimer -= dt;
      if (birdTimer <= 0) {
        playBirdChirp();
        birdTimer = 7.5 + Math.random() * 6.5;
      }
    }

    updatePip(dt);

    if (currentPhaseIndex === 0 && bonusSeed.active && !bonusSeed.collected) {
      if (bonusSeed.y < bonusSeed.groundY) {
        bonusSeed.vy += 650 * dt;
        bonusSeed.y = Math.min(bonusSeed.groundY, bonusSeed.y + bonusSeed.vy * dt);
      }
    }

    bins.forEach(b => {
      if (b.bounce > 0) b.bounce = Math.max(0, b.bounce - dt * 2.6);
    });

    player.blinkTimer -= dt;
    if (player.blinkTimer <= 0) {
      player.isBlinking = !player.isBlinking;
      player.blinkTimer = player.isBlinking ? 0.13 : 2.2 + Math.random() * 2.8;
    }
  }

  function updatePip(dt) {
    pip.blinkTimer -= dt;
    if (pip.blinkTimer <= 0) {
      pip.isBlinking = !pip.isBlinking;
      pip.blinkTimer = pip.isBlinking ? 0.14 : 2.5 + Math.random() * 2.5;
    }

    const px = player.x + player.w / 2;
    const py = player.y;
    const distToPlayer = Math.hypot(px - pip.x, py - pip.y);

    // Fase 1: Pip solta semente dourada bônus quando Lilo passa perto
    if (currentPhaseIndex === 0 && !pip.droppedBonus && distToPlayer < 210 && state === "playing") {
      pip.droppedBonus = true;
      bonusSeed.active = true;
      bonusSeed.x = pip.x;
      bonusSeed.y = pip.y + 10;
      bonusSeed.vy = -120;
      bonusSeed.groundY = getGroundY(pip.x) - 16;
      playBirdChirp();
      showHint("Pip soltou uma Semente Dourada Bônus!");
      spawnParticles(pip.x, pip.y + 10, 14, {
        colors: ["#ffe066", "#ffffff"],
        minSpeed: 30,
        maxSpeed: 90,
        shape: "star"
      });
    }

    let targetX = pip.perchX;
    let targetY = pip.perchY;

    // Fase 3: Pip guia Lilo até a lixeira correspondente ao lixo carregado
    if (currentPhaseIndex === 2 && carrying && state === "playing") {
      const targetBin = bins.find(b => b.type === carrying.type);
      if (targetBin) {
        const dir = targetBin.x >= px ? 1 : -1;
        targetX = Math.max(40, Math.min(WORLD_W - 40, px + dir * 135));
        targetY = Math.max(70, Math.min(targetBin.y - 95, py - 45));
      }
    } else if (currentPhaseIndex === 0 && pip.droppedBonus && !bonusSeed.collected && bonusSeed.active) {
      targetX = bonusSeed.x + 28;
      targetY = bonusSeed.y - 45;
    }

    const dx = targetX - pip.x;
    const dy = targetY - pip.y;
    if (Math.hypot(dx, dy) > 4) {
      pip.x += dx * Math.min(1, dt * 3.2);
      pip.y += dy * Math.min(1, dt * 3.2);
      if (Math.abs(dx) > 4) pip.facing = dx > 0 ? 1 : -1;
    } else {
      pip.facing = px >= pip.x ? 1 : -1;
      if (pip.isHopping) {
        pip.hopProgress += dt * 2.6;
        if (pip.hopProgress >= 1) {
          pip.isHopping = false;
          pip.hopProgress = 0;
          pip.hopTimer = 2.4 + Math.random() * 3.0;
        }
      } else {
        pip.hopTimer -= dt;
        if (pip.hopTimer <= 0) {
          pip.isHopping = true;
          pip.hopProgress = 0;
        }
      }
    }
  }

  function attemptPickup() {
    if (currentPhaseIndex !== 2 || carrying) return;
    const px = player.x + player.w / 2;
    const py = player.y + player.h * 0.5;
    const target = objects.find(
      o => !o.collected && Math.hypot(px - o.x, py - o.y) < 38
    );
    if (target) {
      carrying = target;
      showHint(`Você pegou ${target.label}! Leve até a lixeira de ${target.label.toUpperCase()}.`);
      beep(520);
      if (soundOn) playBirdChirp();
      spawnParticles(target.x, target.y, 10, {
        colors: [target.color, "#ffffff"],
        minSpeed: 35,
        maxSpeed: 85,
        life: 0.45
      });
    }
  }

  function attemptDrop() {
    if (currentPhaseIndex !== 2 || !carrying) return;
    const px = player.x + player.w / 2;
    const footY = player.y + player.h;
    const bin = bins.find(b => Math.abs(px - b.x) < 36 && Math.abs(footY - b.y) < 42);
    if (!bin) return;

    if (bin.type === carrying.type) {
      const recycledType = carrying.type;
      carrying.collected = true;
      carrying = null;
      recycleTotal++;
      score += 30;
      bin.bounce = 1;

      if (recycleTotal === 4) {
        achievements.recycleMaster = true;
      }

      spawnParticles(bin.x, bin.y - 58, 18, {
        upward: true,
        colors: [bin.color, "#ffe382", "#ffffff"],
        minSpeed: 50,
        maxSpeed: 130,
        life: 0.65,
        shape: "star"
      });

      updateUI();
      const fact = ECO_FACTS[recycledType] || "Excelente! Separar o lixo ajuda toda a natureza!";
      showHint(`♻️ (${recycleTotal}/4) ${fact}`, 4600);
      beep(760);
      checkFinish();
    } else if (wrongBinCooldown <= 0) {
      wrongBinCooldown = 1.3;
      showHint(`Essa é a lixeira de ${bin.label}. Procure a de ${carrying.label.toUpperCase()}!`);
      beep(260);
    }
  }

  function checkFinish() {
    if (state !== "playing") return;

    if (currentPhaseIndex === 0 && plantedTotal === 5) {
      score += 50;
      updateUI();
      finishPhase();
    } else if (currentPhaseIndex === 1 && wateredTotal === magicSprouts.length) {
      score += 50;
      updateUI();
      finishPhase();
    } else if (currentPhaseIndex === 2 && recycleTotal === 4) {
      score += 60;
      updateUI();
      finishPhase();
    }
  }

  function update(dt) {
    elapsed += dt;
    if (wrongBinCooldown > 0) wrongBinCooldown -= dt;
    if (player.dropThroughTimer > 0) player.dropThroughTimer -= dt;
    if (stepSoundCooldown > 0) stepSoundCooldown -= dt;

    updateEnvironment(dt);
    updateParticles(dt);

    player.scaleX += (1 - player.scaleX) * Math.min(1, dt * 12);
    player.scaleY += (1 - player.scaleY) * Math.min(1, dt * 12);

    if (state !== "playing") return;

    const cx = player.x + player.w / 2;
    const inWater =
      cx > CREEK.startX + 10 &&
      cx < CREEK.endX - 10 &&
      player.y + player.h > CREEK.waterY + 12;

    let direction = 0;
    if (keys.left) direction -= 1;
    if (keys.right) direction += 1;

    const moveSpeed = inWater ? player.speed * 0.72 : player.speed;
    player.vx = direction * moveSpeed;

    if (direction !== 0) {
      player.x += player.vx * dt;
      player.x = Math.max(12, Math.min(WORLD_W - player.w - 12, player.x));
      player.facing = direction;

      if (player.onGround) {
        player.walkCycle += dt * 13;
        if (stepSoundCooldown <= 0) {
          stepSoundCooldown = 0.24;
          if (inWater) {
            spawnRipple(cx, CREEK.waterY);
          } else {
            playGrassStepSound();
          }
        }
      }

      obstacles.forEach(obs => {
        const overlapX = player.x + player.w > obs.x && player.x < obs.x + obs.w;
        const overlapY = player.y + player.h - 6 > obs.y && player.y + 6 < obs.y + obs.h;
        if (overlapX && overlapY) {
          if (direction > 0) player.x = obs.x - player.w;
          else if (direction < 0) player.x = obs.x + obs.w;
        }
      });
    }

    if (keys.down && player.onGround && player.surfaceType === "platform") {
      player.onGround = false;
      player.surfaceType = "air";
      player.dropThroughTimer = 0.22;
      player.y += 4;
    }

    if (keys.jump && player.onGround) {
      triggerJump();
    }

    const wasOnGround = player.onGround;
    const prevSurface = player.surfaceType;
    const prevBottom = player.y + player.h;

    if (!player.onGround) {
      player.vy += player.gravity * dt;
      player.y += player.vy * dt;
    }

    const currBottom = player.y + player.h;
    let landed = false;
    let newSurface = "air";
    let currentPad = null;

    // Trampolins
    if (player.vy >= 0) {
      trampolines.forEach(tr => {
        const overlapX = player.x + player.w - 6 > tr.x && player.x + 6 < tr.x + tr.w;
        const trTop = tr.y - tr.h;
        if (overlapX && prevBottom <= trTop + 12 && currBottom >= trTop) {
          player.y = trTop - player.h;
          player.vy = tr.bouncePower;
          player.onGround = false;
          player.surfaceType = "air";
          player.scaleX = 0.78;
          player.scaleY = 1.28;
          tr.compress = 1;
          playSpringSound();
          spawnParticles(tr.x + tr.w / 2, trTop, 12, {
            upward: true,
            colors: ["#ffe066", "#ff85a1", "#ffffff"],
            minSpeed: 40,
            maxSpeed: 115,
            life: 0.45
          });
        }
      });
    }

    // Obstáculos sólidos
    if (player.vy >= 0 || player.onGround) {
      obstacles.forEach(obs => {
        const overlapX = player.x + player.w - 5 > obs.x && player.x + 5 < obs.x + obs.w;
        if (!overlapX) return;
        if (player.vy >= 0 && prevBottom <= obs.y + 9 && currBottom >= obs.y) {
          player.y = obs.y - player.h;
          landed = true;
          newSurface = "obstacle";
        }
      });
    }

    // Plataformas elevadas
    if (!landed && player.dropThroughTimer <= 0 && player.vy >= 0) {
      platforms.forEach(plat => {
        const overlapX = player.x + player.w - 6 > plat.x && player.x + 6 < plat.x + plat.w;
        if (overlapX && prevBottom <= plat.y + 9 && currBottom >= plat.y) {
          player.y = plat.y - player.h;
          landed = true;
          newSurface = "platform";
        }
      });
    }

    // Pontes de cipó crescidas na Fase 2
    if (currentPhaseIndex === 1 && !landed && player.dropThroughTimer <= 0 && player.vy >= 0) {
      magicSprouts.forEach(sp => {
        if (!sp.watered || sp.growth < 0.75) return;
        const b = sp.bridge;
        const overlapX = player.x + player.w - 6 > b.x && player.x + 6 < b.x + b.w;
        if (overlapX && prevBottom <= b.y + 9 && currBottom >= b.y) {
          player.y = b.y - player.h;
          landed = true;
          newSurface = "platform";
        }
      });
    }

    // Folhas de vitória-régia flutuantes no riacho
    if (!landed && player.vy >= 0) {
      lilyPads.forEach(pad => {
        const padTop = pad.baseY + pad.offsetY - 4;
        const overlapX = player.x + player.w - 8 > pad.x && player.x + 8 < pad.x + pad.w;
        if (overlapX && prevBottom <= padTop + 12 && currBottom >= padTop) {
          player.y = padTop - player.h;
          landed = true;
          newSurface = "lilypad";
          currentPad = pad;
          if (!wasOnGround || player.activeLilyPad !== pad) {
            pad.velY += 130;
            spawnRipple(pad.x + pad.w / 2, CREEK.waterY);
          }
        }
      });
    }

    // Terreno
    const groundAtPlayer = getGroundY(player.x + player.w / 2);
    if (!landed) {
      if (currBottom >= groundAtPlayer) {
        player.y = groundAtPlayer - player.h;
        landed = true;
        newSurface = "ground";
      } else if (wasOnGround && prevSurface === "ground" && groundAtPlayer - currBottom <= 12) {
        player.y = groundAtPlayer - player.h;
        landed = true;
        newSurface = "ground";
      }
    }

    if (landed) {
      if (!wasOnGround && player.vy > 180) {
        player.scaleX = 1.2;
        player.scaleY = 0.82;
        spawnParticles(player.x + player.w / 2, player.y + player.h, 5, {
          upward: true,
          colors: ["#c8e6a0", "#e8d4a2"],
          minSpeed: 20,
          maxSpeed: 55,
          life: 0.28,
          gravity: 140
        });
      }
      player.vy = 0;
      player.onGround = true;
      player.surfaceType = newSurface;
      player.activeLilyPad = currentPad;
    } else {
      player.onGround = false;
      player.surfaceType = "air";
      player.activeLilyPad = null;
    }

    // Câmera suave
    const lookAhead = player.facing * 55;
    const targetCamX = Math.max(
      0,
      Math.min(WORLD_W - W, player.x + player.w / 2 - W * 0.42 + lookAhead)
    );
    camera.x += (targetCamX - camera.x) * Math.min(1, dt * 7.5);

    const px = player.x + player.w / 2;
    const py = player.y + player.h * 0.48;

    // =====================================================================
    // LÓGICA EXCLUSIVA DA FASE 1: PROCURAR SEMENTES E PLANTAR
    // =====================================================================
    if (currentPhaseIndex === 0) {
      seeds.forEach(seed => {
        if (!seed.collected && Math.hypot(px - seed.x, py - seed.y) < 38) {
          seed.collected = true;
          seedBag++;
          score += 15;
          updateUI();
          showHint(`Semente coletada! Você tem ${seedBag} na bolsa. Passe por um canteiro de terra!`);
          beep(690);
          spawnParticles(seed.x, seed.y, 14, {
            colors: ["#ffe678", "#a8e681", "#ffffff"],
            minSpeed: 40,
            maxSpeed: 110,
            life: 0.55,
            shape: "star"
          });
        }
      });

      if (bonusSeed.active && !bonusSeed.collected && Math.hypot(px - bonusSeed.x, py - bonusSeed.y) < 38) {
        bonusSeed.collected = true;
        score += 50;
        achievements.pipFriend = true;
        updateUI();
        playPlantSound();
        showHint("Você pegou a Semente Dourada Bônus do Pip! +50 pontos!");
        spawnParticles(bonusSeed.x, bonusSeed.y, 20, {
          colors: ["#ffd43b", "#fff3bf", "#ffffff"],
          minSpeed: 50,
          maxSpeed: 130,
          life: 0.7,
          shape: "star"
        });
      }

      if (seedBag > 0) {
        const footY = player.y + player.h;
        gardenBeds.forEach(bed => {
          if (!bed.planted && seedBag > 0 && Math.abs(px - bed.x) < 36 && Math.abs(footY - bed.y) < 30) {
            seedBag--;
            bed.planted = true;
            bed.growth = 0.05;
            plantedTotal++;
            score += 25;
            if (plantedTotal === 5) {
              achievements.seedGuardian = true;
            }
            updateUI();
            playPlantSound();
            showHint(`Semente plantada! Canteiros floridos: ${plantedTotal}/5`);
            spawnParticles(bed.x, bed.y - 16, 18, {
              upward: true,
              colors: ["#76d156", "#ffe066", "#ff8fab", "#ffffff"],
              minSpeed: 45,
              maxSpeed: 120,
              life: 0.65,
              shape: "star"
            });
            checkFinish();
          }
        });
      }
    }

    // =====================================================================
    // LÓGICA EXCLUSIVA DA FASE 2: REGAR E FAZER O MAPA CRESCER
    // =====================================================================
    if (currentPhaseIndex === 1) {
      if (!wateringCan.collected && Math.hypot(px - wateringCan.x, py - wateringCan.y) < 38) {
        wateringCan.collected = true;
        hasWateringCan = true;
        score += 20;
        updateUI();
        beep(620);
        showHint("Você pegou o Regador Mágico! Passe pelos 4 brotos para fazer pontes e árvores crescerem!");
        spawnParticles(wateringCan.x, wateringCan.y, 14, {
          colors: ["#72efdd", "#b8f2e6", "#ffffff"],
          minSpeed: 35,
          maxSpeed: 95,
          life: 0.55
        });
      }

      if (hasWateringCan) {
        magicSprouts.forEach(sp => {
          if (!sp.watered && Math.abs(px - sp.x) < 55 && Math.abs(player.y + player.h - sp.groundY) < 42) {
            sp.watered = true;
            sp.growth = 0.05;
            wateredTotal++;
            score += 30;
            if (wateredTotal === magicSprouts.length) {
              achievements.magicGardener = true;
            }
            updateUI();
            playPlantSound();
            showHint(`Uma ${sp.label} cresceu! Brotos regados: ${wateredTotal}/${magicSprouts.length}`);
            spawnParticles(sp.x, sp.groundY - 24, 22, {
              upward: true,
              colors: ["#72efdd", "#80ed99", "#ffe066"],
              minSpeed: 45,
              maxSpeed: 130,
              life: 0.75
            });
            checkFinish();
          }
        });
      }
    }

    // =====================================================================
    // LÓGICA EXCLUSIVA DA FASE 3: RECICLAR O LIXO
    // =====================================================================
    if (currentPhaseIndex === 2) {
      attemptPickup();
      attemptDrop();
    }
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000, 0.04) || 0;
    lastTime = timestamp;
    update(dt);
    drawScene();
    requestAnimationFrame(loop);
  }

  // =========================================================================
  // CONTROLES (TECLADO + BOTÕES NA TELA)
  // =========================================================================
  function keyDown(e) {
    const key = e.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) e.preventDefault();
    if (key === "arrowleft" || key === "a") keys.left = true;
    if (key === "arrowright" || key === "d") keys.right = true;
    if (key === "arrowdown" || key === "s") keys.down = true;
    if (key === "arrowup" || key === "w" || key === " ") {
      keys.jump = true;
      triggerJump();
    }
  }

  function keyUp(e) {
    const key = e.key.toLowerCase();
    if (key === "arrowleft" || key === "a") keys.left = false;
    if (key === "arrowright" || key === "d") keys.right = false;
    if (key === "arrowdown" || key === "s") keys.down = false;
    if (key === "arrowup" || key === "w" || key === " ") keys.jump = false;
  }

  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", () => {
    keys.left = keys.right = keys.jump = keys.down = false;
  });

  document.querySelectorAll(".move-button").forEach(button => {
    const dir = button.dataset.move;
    const start = ev => {
      ev.preventDefault();
      if (dir === "jump") {
        keys.jump = true;
        triggerJump();
      } else {
        keys[dir] = true;
      }
    };
    const stop = ev => {
      ev.preventDefault();
      keys[dir] = false;
    };
    button.addEventListener("pointerdown", start);
    button.addEventListener("pointerup", stop);
    button.addEventListener("pointerleave", stop);
    button.addEventListener("pointercancel", stop);
  });

  if (ui.startButton) {
    ui.startButton.addEventListener("click", () => startNewSession(0));
  }

  if (ui.restartButton) {
    ui.restartButton.addEventListener("click", () => {
      if (currentPhaseIndex < PHASES.length - 1) {
        startNewSession(currentPhaseIndex + 1);
      } else {
        startNewSession(0);
      }
    });
  }

  if (ui.restartSmall) {
    ui.restartSmall.addEventListener("click", () => {
      if (state === "menu") {
        if (ui.start) ui.start.classList.add("is-visible");
        return;
      }
      startNewSession(0);
    });
  }

  if (ui.sound) {
    ui.sound.addEventListener("click", () => {
      soundOn = !soundOn;
      ui.sound.setAttribute("aria-pressed", String(soundOn));
      ui.sound.textContent = soundOn ? "♫" : "♪";
      showHint(soundOn ? "Música e sons da natureza ativados!" : "Sons desativados.");

      if (soundOn) {
        beep(650);
        playBirdChirp();
        startMusic();
      } else {
        stopMusic();
      }
    });
  }

  injectCustomUI();
  setupPhase(0);
  drawScene();
  updateUI();
  requestAnimationFrame(t => {
    lastTime = t;
    loop(t);
  });

  // =========================================================================
  // EXTENSÃO: PERSISTÊNCIA DE PLANTAS, TRAVESSIAS ESTRATÉGICAS E ENERGIA
  // =========================================================================

  // 1. Fendas e riachos que exigem vitórias-régias (Fase 1) ou plantas regadas (Fases 2 e 3)
  const CHASMS = [
    { id: "fendaPedras", name: "Fenda das Pedras", startX: 900, endX: 1150, waterY: 442, bedY: 474 },     // 250 px
    { id: "riachoPrincipal", name: "Riacho Principal", startX: 1480, endX: 1790, waterY: 438, bedY: 474 }, // 310 px
    { id: "canionBosque", name: "Cânion do Bosque", startX: 3290, endX: 3560, waterY: 442, bedY: 474 }     // 270 px
  ];

  // Estado de energia (3 folhinhas) e pontuação de início de fase
  let maxEnergy = 3;
  let energy = 3;
  let phaseStartScore = 0;
  player.invulnTimer = 0;
  player.knockbackTimer = 0;
  player.knockbackVx = 0;

  // Sobrescreve o relevo do terreno com as 3 fendas/riachos
  getGroundY = function (x) {
    for (let i = 0; i < CHASMS.length; i++) {
      const c = CHASMS[i];
      const slope = 24;
      if (x >= c.startX - slope && x < c.startX) {
        const t = (x - (c.startX - slope)) / slope;
        return BASE_GROUND_Y + (c.bedY - BASE_GROUND_Y) * t;
      }
      if (x >= c.startX && x <= c.endX) {
        return c.bedY;
      }
      if (x > c.endX && x <= c.endX + slope) {
        const t = (x - c.endX) / slope;
        return c.bedY - (c.bedY - BASE_GROUND_Y) * t;
      }
    }
    return BASE_GROUND_Y;
  };

  // Plataformas comuns reposicionadas EXCLUSIVAMENTE em trechos de terra firme
  basePlatforms.length = 0;
  basePlatforms.push(
    { x: 500, baseY: 332, w: 145, h: 16, style: "wood" },
    { x: 1235, baseY: 332, w: 135, h: 16, style: "wood" },
    { x: 1985, baseY: 332, w: 140, h: 16, style: "stone" },
    { x: 2635, baseY: 332, w: 145, h: 16, style: "wood" },
    { x: 2845, baseY: 256, w: 150, h: 16, style: "branch" },
    { x: 3015, baseY: 332, w: 140, h: 16, style: "wood" },
    { x: 3675, baseY: 332, w: 150, h: 16, style: "wood" },
    { x: 3875, baseY: 256, w: 150, h: 16, style: "branch" }
  );
  platforms.length = 0;
  basePlatforms.forEach(p => platforms.push({ ...p, y: p.baseY }));

  // Vitórias-régias da manhã (ativas apenas na Fase 1; recolhem-se nas Fases 2 e 3)
  lilyPads.length = 0;
  lilyPads.push(
    { x: 935, w: 74, h: 14, baseY: 442, offsetY: 0, velY: 0, phase: 0.2 },
    { x: 1045, w: 74, h: 14, baseY: 442, offsetY: 0, velY: 0, phase: 1.5 },
    { x: 1510, w: 74, h: 14, baseY: 438, offsetY: 0, velY: 0, phase: 0.8 },
    { x: 1605, w: 74, h: 14, baseY: 438, offsetY: 0, velY: 0, phase: 2.1 },
    { x: 1700, w: 74, h: 14, baseY: 438, offsetY: 0, velY: 0, phase: 3.4 },
    { x: 3325, w: 74, h: 14, baseY: 442, offsetY: 0, velY: 0, phase: 1.1 },
    { x: 3445, w: 74, h: 14, baseY: 442, offsetY: 0, velY: 0, phase: 2.7 }
  );

  // Cogumelo-trampolim da manhã (recolhe-se ao entardecer)
  trampolines.length = 0;
  trampolines.push(
    { x: 2235, y: 408, w: 46, h: 28, style: "mushroom", bouncePower: -840, compress: 0, morningOnly: true }
  );

  // Obstáculos sólidos + Penhasco Alto (195 px de altura)
  obstacles.length = 0;
  obstacles.push(
    { x: 380, y: 408 - 44, w: 54, h: 44, style: "boulder" },
    { x: 2310, y: 408 - 195, w: 90, h: 195, style: "cliff" }
  );

  // Sementes e canteiros da Fase 1 em terra firme
  seeds.length = 0;
  seeds.push(
    { x: 572, baseY: 286, y: 286, collected: false, phase: 0.2 },
    { x: 1302, baseY: 286, y: 286, collected: false, phase: 1.4 },
    { x: 2055, baseY: 286, y: 286, collected: false, phase: 2.6 },
    { x: 2920, baseY: 210, y: 210, collected: false, phase: 3.8 },
    { x: 3950, baseY: 210, y: 210, collected: false, phase: 5.0 }
  );

  gardenBeds.length = 0;
  gardenBeds.push(
    { x: 740, y: 408, planted: false, growth: 0, variant: "sunflower" },
    { x: 1395, y: 408, planted: false, growth: 0, variant: "flowers" },
    { x: 2165, y: 408, planted: false, growth: 0, variant: "sapling" },
    { x: 3175, y: 408, planted: false, growth: 0, variant: "roses" },
    { x: 4065, y: 408, planted: false, growth: 0, variant: "tree" }
  );

  // 4 travessias obrigatórias na Fase 2 (persistem crescidas e caminháveis na Fase 3)
  wateringCan.x = 315;
  wateringCan.y = 376;

  magicSprouts.length = 0;
  magicSprouts.push(
    {
      id: "cipo",
      x: 865,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 890, y: 402, w: 270, h: 16 },
      label: "Ponte de Cipó"
    },
    {
      id: "vitoriaRegia",
      x: 1445,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 1472, y: 410, w: 326, h: 16 },
      label: "Ponte de Vitória-Régia"
    },
    {
      id: "folhaEscada",
      x: 2245,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 2195, y: 306, w: 112, h: 16 },
      label: "Folha-Escada Gigante"
    },
    {
      id: "arvorePonte",
      x: 3255,
      groundY: 408,
      watered: false,
      growth: 0,
      bridge: { x: 3280, y: 402, w: 290, h: 16 },
      label: "Árvore-Ponte"
    }
  );

  // Recicláveis e lixeiras da Fase 3 distribuídos entre as 4 travessias
  objects.length = 0;
  objects.push(
    { x: 572, baseY: 312, y: 312, type: "papel", label: "Papel", color: "#4a90d9", collected: false },
    { x: 1302, baseY: 312, y: 312, type: "organico", label: "Orgânico", color: "#8c583a", collected: false },
    { x: 2055, baseY: 312, y: 312, type: "plastico", label: "Plástico", color: "#e35d66", collected: false },
    { x: 3085, baseY: 312, y: 312, type: "metal", label: "Metal", color: "#e6b43c", collected: false }
  );

  bins.length = 0;
  bins.push(
    { x: 1205, baseY: 408, y: 408, type: "papel", label: "PAPEL", color: "#3d85c6", dark: "#2b6396", bounce: 0 },
    { x: 1875, baseY: 408, y: 408, type: "organico", label: "ORGÂNICO", color: "#8c583a", dark: "#5c3620", bounce: 0 },
    { x: 2710, baseY: 408, y: 408, type: "plastico", label: "PLÁSTICO", color: "#dc565f", dark: "#a83b43", bounce: 0 },
    { x: 3960, baseY: 408, y: 408, type: "metal", label: "METAL", color: "#dfa934", dark: "#ad7e1c", bounce: 0 }
  );

  // Ajuste de árvores, arbustos, flores e Pip fora das fendas
  trees.length = 0;
  trees.push(
    { x: 85, scale: 1.0, variant: 0 },
    { x: 660, scale: 0.9, variant: 1 },
    { x: 1185, scale: 1.0, variant: 0 },
    { x: 1835, scale: 0.92, variant: 1 },
    { x: 2475, scale: 1.04, variant: 0 },
    { x: 3100, scale: 0.94, variant: 1 },
    { x: 3820, scale: 1.0, variant: 0 }
  );

  bushes.length = 0;
  bushes.push(
    { x: 210, scale: 0.9 },
    { x: 805, scale: 0.8 },
    { x: 1925, scale: 0.85 },
    { x: 2600, scale: 0.82 },
    { x: 3005, scale: 0.88 },
    { x: 3630, scale: 0.85 }
  );

  bgFlowers.forEach(f => {
    f.y = getGroundY(f.x) + 40;
    f.inCreek = CHASMS.some(c => f.x >= c.startX - 15 && f.x <= c.endX + 15);
  });

  pip.perchX = 2560;
  pip.perchY = 185;
  bonusSeed.x = 2560;
  bonusSeed.y = 185;

  // =========================================================================
  // INIMIGOS E DESAFIOS PROGRESSIVOS POR FASE
  // =========================================================================
  const beetles = [
    { x: 520, y: 408, w: 36, h: 24, minX: 455, maxX: 675, vx: 72, facing: 1, wheelAngle: 0, stunnedTimer: 0 },
    { x: 1930, y: 408, w: 36, h: 24, minX: 1835, maxX: 2110, vx: -78, facing: -1, wheelAngle: 0, stunnedTimer: 0 },
    { x: 2560, y: 408, w: 36, h: 24, minX: 2445, maxX: 2810, vx: 84, facing: 1, wheelAngle: 0, stunnedTimer: 0 },
    { x: 3720, y: 408, w: 36, h: 24, minX: 3610, maxX: 3900, vx: -86, facing: -1, wheelAngle: 0, stunnedTimer: 0 }
  ];

  const wasps = [
    { x: 670, y: 315, minX: 615, maxX: 810, baseY: 315, amp: 26, freq: 3.4, vx: 88, facing: 1, phase: 0.3 },
    { x: 1290, y: 300, minX: 1200, maxX: 1390, baseY: 300, amp: 28, freq: 3.8, vx: -92, facing: -1, phase: 1.7 },
    { x: 2890, y: 230, minX: 2770, maxX: 3060, baseY: 230, amp: 30, freq: 3.5, vx: 95, facing: 1, phase: 2.9 },
    { x: 3790, y: 235, minX: 3650, maxX: 3940, baseY: 235, amp: 28, freq: 4.0, vx: -98, facing: -1, phase: 4.1, phase3Only: true }
  ];

  const toxicPuddles = [
    { x: 625, y: 408, w: 66, h: 14, phase: 0.4 },
    { x: 2010, y: 408, w: 68, h: 14, phase: 1.8 },
    { x: 2890, y: 408, w: 70, h: 14, phase: 3.1 },
    { x: 3710, y: 408, w: 66, h: 14, phase: 4.5 }
  ];

  // =========================================================================
  // PAINEL DE DERROTA ("Derrota! O Lilo cansou!")
  // =========================================================================
  function ensureDefeatUI() {
    if (document.getElementById("gameDefeat")) return document.getElementById("gameDefeat");
    const parent = canvas.parentElement || document.body;
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }

    const overlay = document.createElement("div");
    overlay.id = "gameDefeat";
    overlay.style.cssText = [
      "position: absolute",
      "inset: 0",
      "display: none",
      "align-items: center",
      "justify-content: center",
      "background: rgba(24, 38, 28, 0.56)",
      "backdrop-filter: blur(4px)",
      "z-index: 25",
      "padding: 16px"
    ].join(";");

    const card = document.createElement("div");
    card.style.cssText = [
      "background: linear-gradient(180deg, #fffdf7 0%, #f4f9ee 100%)",
      "border: 3px solid #7ab86b",
      "border-radius: 22px",
      "padding: 24px 28px",
      "max-width: 410px",
      "width: 100%",
      "text-align: center",
      "box-shadow: 0 14px 34px rgba(20, 40, 25, 0.28)",
      "color: #26422c"
    ].join(";");

    card.innerHTML = `
      <div style="font-size:2.4rem;line-height:1.1;margin-bottom:6px;">😵‍💫🌿</div>
      <h2 style="margin:0 0 8px;font-size:1.5rem;color:#2c4a32;">Derrota! O Lilo cansou!</h2>
      <p style="margin:0 0 18px;font-size:0.95rem;line-height:1.45;color:#4a664f;">
        As folhinhas de energia acabaram. Respire fundo e tente esta fase novamente mantendo o progresso das fases anteriores!
      </p>
    `;

    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.textContent = "Tentar Fase Novamente ↻";
    retryBtn.style.cssText = [
      "padding: 12px 22px",
      "border: none",
      "border-radius: 999px",
      "background: linear-gradient(180deg, #6cc45e 0%, #489e43 100%)",
      "color: #ffffff",
      "font-weight: 800",
      "font-size: 1rem",
      "cursor: pointer",
      "box-shadow: 0 5px 14px rgba(72, 158, 67, 0.35)"
    ].join(";");
    retryBtn.addEventListener("click", retryCurrentPhase);

    card.appendChild(retryBtn);
    overlay.appendChild(card);
    parent.appendChild(overlay);
    return overlay;
  }

  const defeatPanel = ensureDefeatUI();

  function resetEnemiesForPhase() {
    beetles.forEach((b, idx) => {
      b.x = (b.minX + b.maxX) * 0.5;
      b.vx = (idx % 2 === 0 ? 1 : -1) * (72 + currentPhaseIndex * 10);
      b.facing = b.vx >= 0 ? 1 : -1;
      b.stunnedTimer = 0;
    });
    wasps.forEach((w, idx) => {
      w.x = (w.minX + w.maxX) * 0.5;
      w.y = w.baseY;
      w.vx = (idx % 2 === 0 ? 1 : -1) * (88 + currentPhaseIndex * 8);
      w.facing = w.vx >= 0 ? 1 : -1;
    });
  }

  // =========================================================================
  // CONFIGURAÇÃO DE FASE COM PERSISTÊNCIA ENTRE FASES
  // =========================================================================
  setupPhase = function (phaseIdx) {
    currentPhaseIndex = Math.max(0, Math.min(PHASES.length - 1, phaseIdx));
    const phase = PHASES[currentPhaseIndex];
    const lift = phase.platformLift;

    platforms.forEach((p, idx) => {
      p.y = basePlatforms[idx].baseY - lift;
    });

    seeds.forEach(s => {
      s.collected = false;
      s.y = s.baseY - lift;
    });

    objects.forEach(o => {
      o.collected = false;
      o.y = o.baseY - lift;
    });

    bins.forEach(b => {
      b.bounce = 0;
      b.y = b.baseY;
    });

    // Canteiros da Fase 1 permanecem floridos nas Fases 2 e 3; reiniciam apenas na Fase 1
    if (phaseIdx === 0) {
      gardenBeds.forEach(bed => {
        bed.planted = false;
        bed.growth = 0;
      });
      plantedTotal = 0;
    }

    // Pontes regadas da Fase 2 permanecem crescidas e caminháveis na Fase 3
    if (phaseIdx === 0 || phaseIdx === 1) {
      wateringCan.collected = false;
      wateringCan.y = 376;
      magicSprouts.forEach(sp => {
        sp.watered = false;
        sp.growth = 0;
      });
      wateredTotal = 0;
      hasWateringCan = false;
    }

    trampolines.forEach(tr => {
      tr.compress = 0;
    });

    pip.x = pip.perchX;
    pip.y = pip.perchY;
    pip.droppedBonus = false;
    bonusSeed.active = false;
    bonusSeed.collected = false;

    seedBag = 0;
    recycleTotal = 0;
    carrying = null;
    energy = maxEnergy;
    resetEnemiesForPhase();

    player.x = 90;
    player.y = getGroundY(114) - player.h;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.surfaceType = "ground";
    player.activeLilyPad = null;
    player.dropThroughTimer = 0;
    player.facing = 1;
    player.walkCycle = 0;
    player.scaleX = 1;
    player.scaleY = 1;
    player.invulnTimer = 0;
    player.knockbackTimer = 0;
    player.knockbackVx = 0;

    camera.x = 0;
    particles.length = 0;
    waterRipples.length = 0;
    keys.left = keys.right = keys.jump = keys.down = false;

    updateUI();
  };

  startNewSession = function (phaseIdx = 0) {
    if (phaseIdx === 0) {
      score = 0;
      Object.keys(achievements).forEach(k => {
        achievements[k] = false;
      });
    }
    phaseStartScore = score;
    setupPhase(phaseIdx);

    if (ui.start) ui.start.classList.remove("is-visible");
    if (ui.finish) ui.finish.classList.remove("is-visible");
    if (defeatPanel) defeatPanel.style.display = "none";
    state = "playing";

    const phase = PHASES[currentPhaseIndex];
    showHint(`Fase ${phase.id}/3 (${phase.name}) — ${phase.objectiveTitle}`, 4600);
    lastTime = performance.now();
    if (soundOn) {
      startMusic();
      playBirdChirp();
    }
  };

  function retryCurrentPhase() {
    score = phaseStartScore;
    setupPhase(currentPhaseIndex);
    if (defeatPanel) defeatPanel.style.display = "none";
    state = "playing";

    const phase = PHASES[currentPhaseIndex];
    showHint(`Fase ${phase.id}/3 reiniciada! Progresso anterior mantido.`, 3800);
    lastTime = performance.now();
  }

  function damagePlayer(sourceX, msg) {
    if (state !== "playing" || player.invulnTimer > 0) return;

    energy = Math.max(0, energy - 1);
    player.invulnTimer = 1.5;

    const px = player.x + player.w / 2;
    const pushDir = px >= sourceX ? 1 : -1;
    player.knockbackTimer = 0.26;
    player.knockbackVx = pushDir * 240;
    player.vy = -270;
    player.onGround = false;
    player.surfaceType = "air";
    player.activeLilyPad = null;

    playTone(280, 0.12, 0.07, "sawtooth", 0);
    playTone(195, 0.18, 0.07, "sawtooth", 0.09);
    spawnParticles(px, player.y + player.h * 0.5, 14, {
      upward: true,
      colors: ["#ff8585", "#ffe066", "#a8e681"],
      minSpeed: 40,
      maxSpeed: 110,
      life: 0.5
    });

    if (energy <= 0) {
      state = "defeat";
      keys.left = keys.right = keys.jump = keys.down = false;
      carrying = null;
      if (defeatPanel) defeatPanel.style.display = "flex";
      showHint("O Lilo ficou cansado! Clique em 'Tentar Fase Novamente ↻'.", 4500);
    } else {
      showHint(msg || `Ai! Lilo perdeu 1 folhinha de energia (${energy}/${maxEnergy}).`, 3200);
    }
  }

  // =========================================================================
  // RENDERIZAÇÃO ATUALIZADA (FENDAS, PLANTAS PERSISTENTES, INIMIGOS E ENERGIA)
  // =========================================================================
  function drawChasmsAndLilyPads() {
    const isMorning = currentPhaseIndex === 0;

    CHASMS.forEach(c => {
      if (c.endX < camera.x - 60 || c.startX > camera.x + W + 60) return;
      ctx.save();
      const waterGrad = ctx.createLinearGradient(0, c.waterY, 0, H);
      waterGrad.addColorStop(0, "rgba(86, 189, 219, 0.84)");
      waterGrad.addColorStop(0.55, "rgba(47, 144, 184, 0.92)");
      waterGrad.addColorStop(1, "rgba(28, 98, 135, 0.98)");

      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.moveTo(c.startX, c.waterY);
      for (let wx = c.startX; wx <= c.endX; wx += 18) {
        const wave = Math.sin(elapsed * 3.4 + wx * 0.06) * 2.2;
        ctx.lineTo(wx, c.waterY + wave);
      }
      ctx.lineTo(c.endX, H);
      ctx.lineTo(c.startX, H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(235, 252, 255, 0.72)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let wx = c.startX + 4; wx <= c.endX - 4; wx += 16) {
        const wave = Math.sin(elapsed * 3.4 + wx * 0.06) * 2.2;
        if (wx === c.startX + 4) ctx.moveTo(wx, c.waterY + wave);
        else ctx.lineTo(wx, c.waterY + wave);
      }
      ctx.stroke();
      ctx.restore();
    });

    waterRipples.forEach(r => {
      const p = r.life / r.maxLife;
      const rad = r.r + (r.maxR - r.r) * p;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y + 4, rad, rad * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    lilyPads.forEach(pad => {
      if (pad.x + pad.w < camera.x - 40 || pad.x > camera.x + W + 40) return;
      const bob = Math.sin(elapsed * 2.6 + pad.phase) * 1.8;
      const py = pad.baseY + pad.offsetY + bob;
      const cx = pad.x + pad.w / 2;

      ctx.save();
      ctx.translate(cx, py);

      if (isMorning) {
        ctx.fillStyle = "rgba(18, 68, 92, 0.32)";
        ctx.beginPath();
        ctx.ellipse(0, 5, pad.w * 0.5, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#5cb85c";
        ctx.strokeStyle = "#367c39";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.ellipse(0, 0, pad.w * 0.5, 9, 0, 0.25, Math.PI * 1.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f9a8c4";
        ctx.beginPath();
        ctx.arc(-pad.w * 0.28, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffe07d";
        ctx.beginPath();
        ctx.arc(-pad.w * 0.28, -4, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Vitória-régia recolhida ao entardecer/noite
        ctx.fillStyle = "#3d8542";
        ctx.strokeStyle = "#265929";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 2, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#d982a3";
        ctx.beginPath();
        ctx.ellipse(0, -3, 5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // Canteiros da Fase 1 visíveis e balançando ao vento nas Fases 2 e 3
  drawGardenBeds = function () {
    gardenBeds.forEach(bed => {
      if (bed.x < camera.x - 80 || bed.x > camera.x + W + 80) return;

      ctx.save();
      ctx.translate(bed.x, bed.y);

      ctx.fillStyle = bed.planted ? "#6e472b" : "#8a5c38";
      ctx.strokeStyle = "#52331c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-28, -8, 56, 12, 6);
      ctx.fill();
      ctx.stroke();

      [-24, -12, 0, 12, 24].forEach(px => {
        ctx.fillStyle = "#b5beb8";
        ctx.beginPath();
        ctx.arc(px, 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      if (!bed.planted) {
        if (currentPhaseIndex === 0) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.5 + bed.x * 0.05);
          ctx.strokeStyle = `rgba(255, 240, 150, ${0.45 + pulse * 0.45})`;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(-24, -20, 48, 12, 6);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else {
        const g = bed.growth;
        const sway = Math.sin(elapsed * 2 + bed.x * 0.03) * 2.5 * g;
        ctx.scale(g, g);

        if (bed.variant === "sunflower" || bed.variant === "flowers" || bed.variant === "roses") {
          const stems = [-12, 0, 12];
          const colors =
            bed.variant === "sunflower"
              ? ["#ffd447", "#ffbe2e", "#ffe066"]
              : bed.variant === "roses"
              ? ["#ff6b8b", "#ff8fa3", "#ff4d6d"]
              : ["#f497b6", "#9be2ff", "#ffe382"];

          stems.forEach((sx, idx) => {
            const h = idx === 1 ? 38 : 28;
            ctx.strokeStyle = "#4d9444";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx, -6);
            ctx.quadraticCurveTo(sx + sway * 0.5, -h * 0.5, sx + sway, -h);
            ctx.stroke();

            const fx = sx + sway;
            const fy = -h;
            for (let p = 0; p < 6; p++) {
              const a = (p * Math.PI * 2) / 6 + elapsed * 0.4;
              ctx.fillStyle = colors[idx];
              ctx.beginPath();
              ctx.ellipse(fx + Math.cos(a) * 5.5, fy + Math.sin(a) * 5.5, 4, 2.8, a, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = bed.variant === "sunflower" ? "#6e421f" : "#fff59e";
            ctx.beginPath();
            ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          });
        } else {
          ctx.strokeStyle = "#7a5233";
          ctx.lineWidth = 6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.quadraticCurveTo(sway * 0.4, -30, sway, -48);
          ctx.stroke();

          ctx.fillStyle = "#5fb354";
          ctx.beginPath();
          ctx.arc(-14 + sway, -48, 16, 0, Math.PI * 2);
          ctx.arc(14 + sway, -48, 16, 0, Math.PI * 2);
          ctx.arc(sway, -62, 20, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = bed.variant === "tree" ? "#ff6b6b" : "#ffe382";
          [[-10, -50], [11, -46], [2, -64]].forEach(([ax, ay]) => {
            ctx.beginPath();
            ctx.arc(ax + sway, ay, 3.3, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }
      ctx.restore();
    });
  };

  // Cogumelo-trampolim recolhe-se ao entardecer
  drawTrampolines = function () {
    const isMorning = currentPhaseIndex === 0;
    trampolines.forEach(tr => {
      if (tr.x < camera.x - 60 || tr.x > camera.x + W + 60) return;

      ctx.save();
      ctx.translate(tr.x + tr.w / 2, tr.y);

      if (tr.morningOnly && !isMorning) {
        ctx.fillStyle = "#d9cdb4";
        ctx.strokeStyle = "#948466";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-5, -8, 10, 8, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#b8444c";
        ctx.beginPath();
        ctx.ellipse(0, -9, 9, 5, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      const squashX = 1 + tr.compress * 0.34;
      const squashY = 1 - tr.compress * 0.36;
      ctx.scale(squashX, squashY);

      ctx.fillStyle = "#f7eed7";
      ctx.strokeStyle = "#b8a682";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-9, -16, 18, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e8535d";
      ctx.strokeStyle = "#9e2b33";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -18, 23, 12, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(23, -13, 0, -13);
      ctx.quadraticCurveTo(-23, -13, -23, -18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff8e6";
      [[-10, -21], [0, -24], [11, -20]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    });
  };

  // As 4 plantas regadas na Fase 2 permanecem visíveis na Fase 3
  drawWateringCanAndSprouts = function () {
    if (currentPhaseIndex === 0) return;

    if (
      currentPhaseIndex === 1 &&
      !wateringCan.collected &&
      wateringCan.x >= camera.x - 50 &&
      wateringCan.x <= camera.x + W + 50
    ) {
      const bob = Math.sin(elapsed * 3) * 4;
      ctx.save();
      ctx.translate(wateringCan.x, wateringCan.y + bob);

      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
      glow.addColorStop(0, "rgba(130, 225, 255, 0.75)");
      glow.addColorStop(1, "rgba(130, 225, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#4db6ac";
      ctx.strokeStyle = "#266e67";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-10, -8, 18, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8, 2);
      ctx.lineTo(18, -7);
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-10, -2, 6, Math.PI * 0.5, Math.PI * 1.5);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    magicSprouts.forEach(sp => {
      const b = sp.bridge;
      const minVisX = Math.min(sp.x, b.x) - 40;
      const maxVisX = Math.max(sp.x, b.x + b.w) + 40;
      if (maxVisX < camera.x || minVisX > camera.x + W) return;

      ctx.save();
      ctx.fillStyle = "#7a5233";
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.groundY - 2, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#5fb354";
      ctx.beginPath();
      ctx.ellipse(sp.x - 6, sp.groundY - 6, 8, 4, -0.4, 0, Math.PI * 2);
      ctx.ellipse(sp.x + 6, sp.groundY - 6, 8, 4, 0.4, 0, Math.PI * 2);
      ctx.fill();

      if (!sp.watered) {
        if (currentPhaseIndex === 1 && hasWateringCan) {
          const dropY = sp.groundY - 24 + Math.sin(elapsed * 4) * 3;
          ctx.fillStyle = "#72efdd";
          ctx.beginPath();
          ctx.arc(sp.x, dropY, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const g = sp.growth;
        const bw = b.w * g;

        if (sp.id === "cipo") {
          ctx.strokeStyle = "#488f3e";
          ctx.lineWidth = 7;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.groundY);
          ctx.quadraticCurveTo(sp.x + 12, b.y - 10, b.x + 10, b.y + 6);
          ctx.stroke();

          if (g > 0.15) {
            ctx.fillStyle = "#5cb34f";
            ctx.strokeStyle = "#346e2c";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(b.x, b.y, bw, b.h, 8);
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = "#3b7d32";
            ctx.lineWidth = 2.2;
            for (let vx = b.x + 18; vx < b.x + bw - 12; vx += 32) {
              ctx.beginPath();
              ctx.moveTo(vx, b.y + b.h);
              ctx.quadraticCurveTo(vx + 4, b.y + b.h + 12, vx - 2, b.y + b.h + 22);
              ctx.stroke();
            }
          }
        } else if (sp.id === "vitoriaRegia") {
          ctx.strokeStyle = "#3d8c40";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.groundY);
          ctx.quadraticCurveTo(sp.x + 15, b.y + 4, b.x + 12, b.y + 8);
          ctx.stroke();

          if (g > 0.15) {
            const padCount = 4;
            const stepW = bw / padCount;
            for (let i = 0; i < padCount; i++) {
              const cx = b.x + stepW * (i + 0.5);
              const rx = stepW * 0.52;
              ctx.fillStyle = "#58b856";
              ctx.strokeStyle = "#2f6e31";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(cx, b.y + 8, rx, 10, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              ctx.fillStyle = "#ff9ebb";
              ctx.beginPath();
              ctx.arc(cx, b.y + 2, 4.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#ffe07d";
              ctx.beginPath();
              ctx.arc(cx, b.y + 2, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (sp.id === "folhaEscada") {
          const topY = sp.groundY - (sp.groundY - b.y) * g;
          ctx.strokeStyle = "#488f3e";
          ctx.lineWidth = 8;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.groundY);
          ctx.quadraticCurveTo(sp.x - 8, (sp.groundY + topY) * 0.5, b.x + b.w * 0.5, topY + 8);
          ctx.stroke();

          if (g > 0.25) {
            const leafW = b.w * g;
            const lx = b.x + (b.w - leafW) * 0.5;
            ctx.fillStyle = "#6bc45e";
            ctx.strokeStyle = "#367330";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(lx, topY, leafW, b.h, 9);
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = "#b7f09c";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(lx + 10, topY + b.h * 0.5);
            ctx.lineTo(lx + leafW - 10, topY + b.h * 0.5);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = textures.bark;
          ctx.strokeStyle = "#59381d";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(sp.x - 10, b.y + 2, 22, sp.groundY - b.y, 6);
          ctx.fill();
          ctx.stroke();

          if (g > 0.15) {
            ctx.fillStyle = textures.bark;
            ctx.strokeStyle = "#59381d";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.roundRect(b.x, b.y, bw, b.h + 2, 8);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#62b856";
            for (let lx = b.x + 20; lx < b.x + bw - 16; lx += 36) {
              ctx.beginPath();
              ctx.arc(lx, b.y + 1, 9, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      ctx.restore();
    });
  };

  function drawBeetles() {
    beetles.forEach(b => {
      if (b.x + b.w < camera.x - 50 || b.x > camera.x + W + 50) return;
      const cx = b.x + b.w / 2;
      const isStunned = b.stunnedTimer > 0;

      ctx.save();
      ctx.translate(cx, b.y);
      ctx.fillStyle = "rgba(35, 65, 35, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(b.facing, 1);
      if (isStunned) {
        ctx.translate(0, -2);
        ctx.rotate(Math.sin(elapsed * 18) * 0.08);
      }

      ctx.strokeStyle = "#2b2440";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      [-9, 0, 9].forEach((lx, idx) => {
        const swing = isStunned ? 0 : Math.sin(b.wheelAngle + idx * 1.4) * 3.5;
        ctx.beginPath();
        ctx.moveTo(lx, -7);
        ctx.lineTo(lx + swing, 0);
        ctx.stroke();
      });

      const shellGrad = ctx.createRadialGradient(-4, -16, 3, 0, -12, 18);
      shellGrad.addColorStop(0, isStunned ? "#9d8df1" : "#6c5ce7");
      shellGrad.addColorStop(0.7, isStunned ? "#6c5ce7" : "#3d2c8d");
      shellGrad.addColorStop(1, "#241957");
      ctx.fillStyle = shellGrad;
      ctx.strokeStyle = "#1c1345";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -8, 16, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(16, -4, 0, -4);
      ctx.quadraticCurveTo(-16, -4, -16, -8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#a29bfe";
      ctx.beginPath();
      ctx.arc(-5, -14, 2.8, 0, Math.PI * 2);
      ctx.arc(4, -16, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#2b2440";
      ctx.beginPath();
      ctx.arc(13, -8, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(15, -9, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.arc(15.6, -9, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (isStunned) {
        ctx.save();
        ctx.translate(cx, b.y - 30);
        for (let s = 0; s < 3; s++) {
          const ang = elapsed * 5 + (s * Math.PI * 2) / 3;
          ctx.fillStyle = "#ffe066";
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 14, Math.sin(ang) * 4.5, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    });
  }

  function drawWasps() {
    if (currentPhaseIndex < 1) return;
    wasps.forEach(w => {
      if (w.phase3Only && currentPhaseIndex < 2) return;
      if (w.x < camera.x - 60 || w.x > camera.x + W + 60) return;

      const wingFlap = Math.sin(elapsed * 38 + w.phase) * 0.55;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.scale(w.facing, 1);

      ctx.save();
      ctx.translate(-2, -9);
      ctx.rotate(-0.3 + wingFlap);
      ctx.fillStyle = "rgba(235, 250, 255, 0.78)";
      ctx.strokeStyle = "rgba(120, 165, 190, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-4, -6, 11, 5.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#2b2118";
      ctx.beginPath();
      ctx.moveTo(-16, 1);
      ctx.lineTo(-24, 3);
      ctx.lineTo(-16, 5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#ffd43b";
      ctx.strokeStyle = "#3d2c12";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-4, 2, 13, 8.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#2b2118";
      ctx.fillRect(-9, -5.5, 3.5, 15);
      ctx.fillRect(-2, -6, 3.5, 16);

      ctx.fillStyle = "#ffbe0b";
      ctx.beginPath();
      ctx.arc(10, -1, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(12.5, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1b140e";
      ctx.beginPath();
      ctx.arc(13.2, -2, 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#2b2118";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(9, -6.5);
      ctx.lineTo(15.5, -4);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawToxicPuddles() {
    if (currentPhaseIndex !== 2) return;
    toxicPuddles.forEach(p => {
      if (p.x + p.w < camera.x - 50 || p.x > camera.x + W + 50) return;
      const cx = p.x + p.w / 2;
      const pulse = 1 + Math.sin(elapsed * 4 + p.phase) * 0.04;

      ctx.save();
      ctx.translate(cx, p.y);

      const glow = ctx.createRadialGradient(0, -4, 4, 0, -4, p.w * 0.65);
      glow.addColorStop(0, "rgba(163, 255, 71, 0.35)");
      glow.addColorStop(1, "rgba(163, 255, 71, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, -4, p.w * 0.65, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#7b2cbf";
      ctx.strokeStyle = "#9ef01a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -2, (p.w * 0.5) * pulse, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#9ef01a";
      ctx.beginPath();
      ctx.ellipse(0, -3, (p.w * 0.36) * pulse, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 3; i++) {
        const cycle = (elapsed * 1.4 + p.phase + i * 0.33) % 1;
        const bx = (i - 1) * 16 + Math.sin(elapsed * 5 + i) * 3;
        const by = -6 - cycle * 20;
        const br = (1 - cycle) * 3.8 + 1;
        ctx.fillStyle = `rgba(181, 255, 102, ${1 - cycle})`;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  drawBackground = function () {
    const phase = PHASES[currentPhaseIndex];
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, phase.skyTop);
    sky.addColorStop(0.55, phase.skyMid);
    sky.addColorStop(1, phase.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    drawStars(phase);
    drawCelestialBody(phase);
    clouds.forEach(c => drawCloud(c, camera.x * 0.22, phase));
    drawParallaxHills(phase);

    ctx.save();
    ctx.translate(-camera.x, 0);

    trees.forEach(drawTree);
    bushes.forEach(drawBush);
    drawTerrain();
    drawChasmsAndLilyPads();
    drawGardenBeds();
    drawObstacles();
    drawPlatforms();
    drawTrampolines();
    drawWateringCanAndSprouts();
    drawToxicPuddles();
    bgFlowers.forEach(drawAnimatedFlower);

    if (!phase.isNight) {
      ambientPollen.forEach(p => {
        if (p.x < camera.x - 15 || p.x > camera.x + W + 15) return;
        const py = p.y + Math.sin(elapsed * 1.5 + p.phase) * 7;
        ctx.fillStyle = `rgba(255, 250, 200, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      butterflies.forEach(drawButterfly);
    }
    ctx.restore();
  };

  const origDrawLilo = drawLilo;
  drawLilo = function () {
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 1) {
      return;
    }
    origDrawLilo();
    if (state === "defeat") {
      const cx = player.x + player.w / 2;
      const bottomY = player.y + player.h;
      ctx.save();
      ctx.translate(cx, bottomY - 76);
      for (let s = 0; s < 3; s++) {
        const ang = elapsed * 4.2 + (s * Math.PI * 2) / 3;
        ctx.fillStyle = "#ffe066";
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 18, Math.sin(ang) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  function drawEnergyLeafIcon(x, y, active) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);

    ctx.fillStyle = active ? "#67cc58" : "rgba(155, 175, 155, 0.28)";
    ctx.strokeStyle = active ? "#2d6e32" : "rgba(110, 130, 110, 0.45)";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-8, 2, -7, -8, 0, -10);
    ctx.bezierCurveTo(7, -8, 8, 2, 0, 8);
    ctx.fill();
    ctx.stroke();

    if (active) {
      ctx.strokeStyle = "#d8f8c4";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, -6);
      ctx.stroke();
    }
    ctx.restore();
  }

  const origDrawHUDWidgets = drawHUDWidgets;
  drawHUDWidgets = function () {
    origDrawHUDWidgets();
    // Barra de Energia (3 folhinhas) no canto superior direito
    const energyPillW = 136;
    const energyPillH = 32;
    const energyPillX = W - energyPillW - 16;
    const energyPillY = 19;

    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
    ctx.strokeStyle = energy === 1 ? "rgba(220, 75, 75, 0.65)" : "rgba(71, 122, 69, 0.35)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(energyPillX, energyPillY, energyPillW, energyPillH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2c4a32";
    ctx.font = "bold 11.5px 'Nunito Sans', Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Energia:", energyPillX + 12, energyPillY + 20);

    for (let i = 0; i < maxEnergy; i++) {
      drawEnergyLeafIcon(energyPillX + 74 + i * 21, energyPillY + 17, i < energy);
    }
    ctx.restore();
  };

  drawScene = function () {
    drawBackground();

    ctx.save();
    ctx.translate(-camera.x, 0);
    seeds.forEach(drawSeed);
    drawBonusSeed();
    objects.forEach(drawRecycleObject);
    drawBins();
    drawBeetles();
    drawWasps();
    drawPip();
    drawLilo();
    drawCarried();
    drawParticles();
    drawFireflies(PHASES[currentPhaseIndex]);
    ctx.restore();

    if (PHASES[currentPhaseIndex].ambientTint) {
      ctx.fillStyle = PHASES[currentPhaseIndex].ambientTint;
      ctx.fillRect(0, 0, W, H);
    }

    drawHUDWidgets();
  };

  // =========================================================================
  // LOOP DE ATUALIZAÇÃO COM TRAVESSIAS, INIMIGOS E DANO SEM MORTE
  // =========================================================================
  update = function (dt) {
    elapsed += dt;
    if (wrongBinCooldown > 0) wrongBinCooldown -= dt;
    if (player.dropThroughTimer > 0) player.dropThroughTimer -= dt;
    if (stepSoundCooldown > 0) stepSoundCooldown -= dt;
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.knockbackTimer > 0) player.knockbackTimer = Math.max(0, player.knockbackTimer - dt);

    updateEnvironment(dt);
    updateParticles(dt);

    // Atualiza Besouros Roliços
    beetles.forEach(b => {
      if (b.stunnedTimer > 0) {
        b.stunnedTimer = Math.max(0, b.stunnedTimer - dt);
        return;
      }
      b.x += b.vx * dt;
      b.wheelAngle += Math.abs(b.vx) * dt * 0.25;
      if (b.x <= b.minX) {
        b.x = b.minX;
        b.vx = Math.abs(b.vx);
        b.facing = 1;
      } else if (b.x + b.w >= b.maxX) {
        b.x = b.maxX - b.w;
        b.vx = -Math.abs(b.vx);
        b.facing = -1;
      }
    });

    // Atualiza Vespas Zangadas (Fases 2 e 3)
    if (currentPhaseIndex >= 1) {
      wasps.forEach(w => {
        if (w.phase3Only && currentPhaseIndex < 2) return;
        w.x += w.vx * dt;
        w.y = w.baseY + Math.sin(elapsed * w.freq + w.phase) * w.amp;
        if (w.x <= w.minX) {
          w.x = w.minX;
          w.vx = Math.abs(w.vx);
          w.facing = 1;
        } else if (w.x >= w.maxX) {
          w.x = w.maxX;
          w.vx = -Math.abs(w.vx);
          w.facing = -1;
        }
      });
    }

    player.scaleX += (1 - player.scaleX) * Math.min(1, dt * 12);
    player.scaleY += (1 - player.scaleY) * Math.min(1, dt * 12);

    if (state !== "playing") return;

    const cx = player.x + player.w / 2;
    const activeChasm = CHASMS.find(c => cx >= c.startX && cx <= c.endX);
    const inWater = activeChasm && player.y + player.h > activeChasm.waterY + 8;

    let direction = 0;
    if (player.knockbackTimer > 0) {
      player.vx = player.knockbackVx;
    } else {
      if (keys.left) direction -= 1;
      if (keys.right) direction += 1;
      const moveSpeed = inWater ? player.speed * 0.72 : player.speed;
      player.vx = direction * moveSpeed;
    }

    if (player.vx !== 0) {
      player.x += player.vx * dt;
      player.x = Math.max(12, Math.min(WORLD_W - player.w - 12, player.x));
      if (direction !== 0) player.facing = direction;

      if (player.onGround && player.knockbackTimer <= 0) {
        player.walkCycle += dt * 13;
        if (stepSoundCooldown <= 0) {
          stepSoundCooldown = 0.24;
          if (inWater && activeChasm) {
            spawnRipple(cx, activeChasm.waterY);
          } else {
            playGrassStepSound();
          }
        }
      }

      obstacles.forEach(obs => {
        const overlapX = player.x + player.w > obs.x && player.x < obs.x + obs.w;
        const overlapY = player.y + player.h - 6 > obs.y && player.y + 6 < obs.y + obs.h;
        if (overlapX && overlapY) {
          if (player.vx > 0) player.x = obs.x - player.w;
          else if (player.vx < 0) player.x = obs.x + obs.w;
        }
      });
    }

    if (keys.down && player.onGround && player.surfaceType === "platform") {
      player.onGround = false;
      player.surfaceType = "air";
      player.dropThroughTimer = 0.22;
      player.y += 4;
    }

    if (keys.jump && player.onGround && player.knockbackTimer <= 0) {
      triggerJump();
    }

    const wasOnGround = player.onGround;
    const prevSurface = player.surfaceType;
    const prevBottom = player.y + player.h;

    if (!player.onGround) {
      player.vy += player.gravity * dt;
      player.y += player.vy * dt;
    }

    const currBottom = player.y + player.h;
    let landed = false;
    let newSurface = "air";
    let currentPad = null;

    // Trampolim ativo apenas na Fase 1
    if (currentPhaseIndex === 0 && player.vy >= 0) {
      trampolines.forEach(tr => {
        const overlapX = player.x + player.w - 6 > tr.x && player.x + 6 < tr.x + tr.w;
        const trTop = tr.y - tr.h;
        if (overlapX && prevBottom <= trTop + 12 && currBottom >= trTop) {
          player.y = trTop - player.h;
          player.vy = tr.bouncePower;
          player.onGround = false;
          player.surfaceType = "air";
          player.scaleX = 0.78;
          player.scaleY = 1.28;
          tr.compress = 1;
          playSpringSound();
          spawnParticles(tr.x + tr.w / 2, trTop, 12, {
            upward: true,
            colors: ["#ffe066", "#ff85a1", "#ffffff"],
            minSpeed: 40,
            maxSpeed: 115,
            life: 0.45
          });
        }
      });
    }

    // Obstáculos sólidos (Penhasco Alto e pedras)
    if (player.vy >= 0 || player.onGround) {
      obstacles.forEach(obs => {
        const overlapX = player.x + player.w - 5 > obs.x && player.x + 5 < obs.x + obs.w;
        if (!overlapX) return;
        if (player.vy >= 0 && prevBottom <= obs.y + 10 && currBottom >= obs.y) {
          player.y = obs.y - player.h;
          landed = true;
          newSurface = "obstacle";
        }
      });
    }

    // Plataformas comuns (apenas em terra firme)
    if (!landed && player.dropThroughTimer <= 0 && player.vy >= 0) {
      platforms.forEach(plat => {
        const overlapX = player.x + player.w - 6 > plat.x && player.x + 6 < plat.x + plat.w;
        if (overlapX && prevBottom <= plat.y + 9 && currBottom >= plat.y) {
          player.y = plat.y - player.h;
          landed = true;
          newSurface = "platform";
        }
      });
    }

    // As 4 plantas regadas da Fase 2 permanecem caminháveis nas Fases 2 e 3
    if ((currentPhaseIndex === 1 || currentPhaseIndex === 2) && !landed && player.dropThroughTimer <= 0 && player.vy >= 0) {
      magicSprouts.forEach(sp => {
        if (!sp.watered || sp.growth < 0.75) return;
        const b = sp.bridge;
        const overlapX = player.x + player.w - 6 > b.x && player.x + 6 < b.x + b.w;
        if (overlapX && prevBottom <= b.y + 10 && currBottom >= b.y) {
          player.y = b.y - player.h;
          landed = true;
          newSurface = "platform";
        }
      });
    }

    // Vitórias-régias ativas apenas na Fase 1
    if (currentPhaseIndex === 0 && !landed && player.vy >= 0) {
      lilyPads.forEach(pad => {
        const padTop = pad.baseY + pad.offsetY - 4;
        const overlapX = player.x + player.w - 8 > pad.x && player.x + 8 < pad.x + pad.w;
        if (overlapX && prevBottom <= padTop + 12 && currBottom >= padTop) {
          player.y = padTop - player.h;
          landed = true;
          newSurface = "lilypad";
          currentPad = pad;
          if (!wasOnGround || player.activeLilyPad !== pad) {
            pad.velY += 130;
            spawnRipple(pad.x + pad.w / 2, pad.baseY);
          }
        }
      });
    }

    // Terreno
    const groundAtPlayer = getGroundY(player.x + player.w / 2);
    if (!landed) {
      if (currBottom >= groundAtPlayer) {
        player.y = groundAtPlayer - player.h;
        landed = true;
        newSurface = "ground";
      } else if (wasOnGround && prevSurface === "ground" && groundAtPlayer - currBottom <= 12) {
        player.y = groundAtPlayer - player.h;
        landed = true;
        newSurface = "ground";
      }
    }

    if (landed) {
      if (!wasOnGround && player.vy > 180) {
        player.scaleX = 1.2;
        player.scaleY = 0.82;
        spawnParticles(player.x + player.w / 2, player.y + player.h, 5, {
          upward: true,
          colors: ["#c8e6a0", "#e8d4a2"],
          minSpeed: 20,
          maxSpeed: 55,
          life: 0.28,
          gravity: 140
        });
      }
      player.vy = 0;
      player.onGround = true;
      player.surfaceType = newSurface;
      player.activeLilyPad = currentPad;
    } else {
      player.onGround = false;
      player.surfaceType = "air";
      player.activeLilyPad = null;
    }

    // Resgate caso caia nas fendas/riachos
    const postCx = player.x + player.w / 2;
    const fallenChasm = CHASMS.find(c => postCx >= c.startX && postCx <= c.endX && player.y + player.h >= c.bedY - 6);
    if (fallenChasm) {
      spawnRipple(postCx, fallenChasm.waterY);
      player.x = Math.max(20, fallenChasm.startX - player.w - 14);
      player.y = BASE_GROUND_Y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.surfaceType = "ground";
      if (currentPhaseIndex === 0) {
        playSpringSound();
        showHint("Ops! Use as vitórias-régias para atravessar a água!");
      } else {
        damagePlayer(fallenChasm.startX, `Cuidado com ${fallenChasm.name}! Regue o broto na margem para criar uma ponte.`);
      }
    }

    const px = player.x + player.w / 2;
    const py = player.y + player.h * 0.5;

    // Colisão com Besouros Roliços
    beetles.forEach(b => {
      const overlapX = player.x + player.w - 6 > b.x && player.x + 6 < b.x + b.w;
      const beetleTop = b.y - b.h;
      const overlapY = player.y + player.h > beetleTop && player.y < b.y;
      if (!overlapX || !overlapY) return;

      if (player.vy > 0 && prevBottom <= beetleTop + 14) {
        player.y = beetleTop - player.h;
        player.vy = -420;
        player.onGround = false;
        player.surfaceType = "air";
        player.scaleX = 0.85;
        player.scaleY = 1.18;

        if (b.stunnedTimer <= 0) {
          b.stunnedTimer = 4.2;
          score += 10;
          updateUI();
          playPlantSound();
          showHint("Besouro atordoado! +10 pontos!");
          spawnParticles(b.x + b.w / 2, beetleTop, 14, {
            upward: true,
            colors: ["#ffe066", "#a29bfe", "#ffffff"],
            minSpeed: 40,
            maxSpeed: 105,
            life: 0.55,
            shape: "star"
          });
        } else {
          playJumpSound();
        }
      } else if (b.stunnedTimer <= 0) {
        damagePlayer(b.x + b.w / 2, "Cuidado com o Besouro Roliço! Pule por cima da carapaça dele!");
      }
    });

    // Colisão com Vespas Zangadas (Fases 2 e 3)
    if (currentPhaseIndex >= 1) {
      wasps.forEach(w => {
        if (w.phase3Only && currentPhaseIndex < 2) return;
        if (Math.hypot(px - w.x, py - w.y) < 30) {
          damagePlayer(w.x, "Uma Vespa Zangada acertou o Lilo! Observe o voo em ondas ao pular.");
        }
      });
    }

    // Colisão com Poças de Lixo Tóxico (Fase 3)
    if (currentPhaseIndex === 2) {
      toxicPuddles.forEach(p => {
        const overlapX = player.x + player.w - 8 > p.x && player.x + 8 < p.x + p.w;
        const overlapY = player.y + player.h >= p.y - 8 && player.y + player.h <= p.y + 8;
        if (overlapX && overlapY) {
          damagePlayer(p.x + p.w / 2, "Cuidado com a poça de lixo tóxico! Salte por cima dela.");
        }
      });
    }

    // Câmera suave
    const lookAhead = player.facing * 55;
    const targetCamX = Math.max(
      0,
      Math.min(WORLD_W - W, player.x + player.w / 2 - W * 0.42 + lookAhead)
    );
    camera.x += (targetCamX - camera.x) * Math.min(1, dt * 7.5);

    // Fase 1: Coletar sementes e plantar nos canteiros
    if (currentPhaseIndex === 0) {
      seeds.forEach(seed => {
        if (!seed.collected && Math.hypot(px - seed.x, py - seed.y) < 38) {
          seed.collected = true;
          seedBag++;
          score += 15;
          updateUI();
          showHint(`Semente coletada! Você tem ${seedBag} na bolsa. Passe por um canteiro de terra!`);
          beep(690);
          spawnParticles(seed.x, seed.y, 14, {
            colors: ["#ffe678", "#a8e681", "#ffffff"],
            minSpeed: 40,
            maxSpeed: 110,
            life: 0.55,
            shape: "star"
          });
        }
      });

      if (bonusSeed.active && !bonusSeed.collected && Math.hypot(px - bonusSeed.x, py - bonusSeed.y) < 38) {
        bonusSeed.collected = true;
        score += 50;
        achievements.pipFriend = true;
        updateUI();
        playPlantSound();
        showHint("Você pegou a Semente Dourada Bônus do Pip! +50 pontos!");
        spawnParticles(bonusSeed.x, bonusSeed.y, 20, {
          colors: ["#ffd43b", "#fff3bf", "#ffffff"],
          minSpeed: 50,
          maxSpeed: 130,
          life: 0.7,
          shape: "star"
        });
      }

      if (seedBag > 0) {
        const footY = player.y + player.h;
        gardenBeds.forEach(bed => {
          if (!bed.planted && seedBag > 0 && Math.abs(px - bed.x) < 36 && Math.abs(footY - bed.y) < 30) {
            seedBag--;
            bed.planted = true;
            bed.growth = 0.05;
            plantedTotal++;
            score += 25;
            if (plantedTotal === 5) achievements.seedGuardian = true;
            updateUI();
            playPlantSound();
            showHint(`Semente plantada! Canteiros floridos: ${plantedTotal}/5`);
            spawnParticles(bed.x, bed.y - 16, 18, {
              upward: true,
              colors: ["#76d156", "#ffe066", "#ff8fab", "#ffffff"],
              minSpeed: 45,
              maxSpeed: 120,
              life: 0.65,
              shape: "star"
            });
            checkFinish();
          }
        });
      }
    }

    // Fase 2: Regar os 4 brotos estratégicos
    if (currentPhaseIndex === 1) {
      if (!wateringCan.collected && Math.hypot(px - wateringCan.x, py - wateringCan.y) < 38) {
        wateringCan.collected = true;
        hasWateringCan = true;
        score += 20;
        updateUI();
        beep(620);
        showHint("Você pegou o Regador Mágico! Passe pelos 4 brotos para abrir as travessias!");
        spawnParticles(wateringCan.x, wateringCan.y, 14, {
          colors: ["#72efdd", "#b8f2e6", "#ffffff"],
          minSpeed: 35,
          maxSpeed: 95,
          life: 0.55
        });
      }

      if (hasWateringCan) {
        magicSprouts.forEach(sp => {
          if (!sp.watered && Math.abs(px - sp.x) < 55 && Math.abs(player.y + player.h - sp.groundY) < 42) {
            sp.watered = true;
            sp.growth = 0.05;
            wateredTotal++;
            score += 30;
            if (wateredTotal === magicSprouts.length) achievements.magicGardener = true;
            updateUI();
            playPlantSound();
            showHint(`${sp.label} cresceu! Brotos regados: ${wateredTotal}/${magicSprouts.length}`);
            spawnParticles(sp.x, sp.groundY - 24, 22, {
              upward: true,
              colors: ["#72efdd", "#80ed99", "#ffe066"],
              minSpeed: 45,
              maxSpeed: 130,
              life: 0.75
            });
            checkFinish();
          }
        });
      }
    }

    // Fase 3: Coletar e separar os recicláveis usando as pontes da Fase 2
    if (currentPhaseIndex === 2) {
      attemptPickup();
      attemptDrop();
    }
  };

  // Inicializa o estado atualizado imediatamente
  setupPhase(0);
  drawScene();
  updateUI();
})();



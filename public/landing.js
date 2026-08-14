const deck = document.getElementById("snapDeck");
const waveCanvas = document.getElementById("waveCanvas");
const cards = Array.from(document.querySelectorAll(".snap-card"));
let activeCardIndex = 0;
let thumpEnergy = 0;
let waveEnergy = 0.36;

function setActiveCard(index) {
  const changed = activeCardIndex !== index;
  activeCardIndex = index;
  cards.forEach((card, i) => {
    card.classList.toggle("is-active", i === index);
  });
  if (changed) thumpEnergy = 1;
}

function setupCardActivation() {
  if (!deck || !cards.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const nextIndex = cards.indexOf(visible.target);
      if (nextIndex >= 0) setActiveCard(nextIndex);
    },
    { root: deck, threshold: [0.52, 0.7, 0.88] }
  );

  cards.forEach((card) => observer.observe(card));
  setActiveCard(0);
}

function setupStaggerItems() {
  cards.forEach((card) => {
    const items = card.querySelectorAll(
      ".eyebrow, h1, h2, h3, .subtitle, .cta, p, article"
    );
    Array.from(items).forEach((item, idx) => {
      item.classList.add("stagger-item");
      item.style.setProperty("--stagger-index", String(idx));
    });
  });
}

function setupWaveAnimation() {
  if (!waveCanvas || !deck) return;
  const ctx = waveCanvas.getContext("2d");
  if (!ctx) return;

  function resize() {
    waveCanvas.width = window.innerWidth;
    waveCanvas.height = window.innerHeight;
  }

  function drawWave({
    amplitude,
    carrierFrequency,
    modFrequency,
    phase,
    centerY,
    alpha,
    thickness,
    useCos,
    travel,
    sharpness
  }) {
    ctx.beginPath();
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = thickness;
    ctx.shadowBlur = 18;
    ctx.shadowColor = `rgba(255,255,255,${Math.min(0.6, alpha)})`;
    for (let x = 0; x <= waveCanvas.width; x += 1.2) {
      const carrier = Math.sin(
        x * carrierFrequency + phase + (useCos ? Math.PI / 2 : 0)
      );
      const modulatorRaw = 0.5 + 0.5 * Math.sin(x * modFrequency + travel * 1.9 + phase * 0.22);
      const modulator = 0.16 + 0.84 * Math.pow(modulatorRaw, sharpness);
      const y = centerY + carrier * amplitude * modulator;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function render() {
    const t = performance.now() * 0.0012;
    const progress = deck.scrollTop / Math.max(1, deck.scrollHeight - deck.clientHeight);
    thumpEnergy *= 0.91;
    const cardProgress = cards.length > 1 ? activeCardIndex / (cards.length - 1) : 0;
    const targetEnergy = 0.26 + cardProgress * 0.62;
    waveEnergy += (targetEnergy - waveEnergy) * 0.08;
    const thumpPulse = 1 + thumpEnergy * 0.95;
    const pulse = 1 + 0.16 * Math.sin(t * 1.4 + activeCardIndex * 0.9);
    const baseAmplitude = (20 + progress * 56 + waveEnergy * 82) * pulse * thumpPulse;
    const center = waveCanvas.height * (0.34 + progress * 0.18 + waveEnergy * 0.08);
    const glow = Math.min(1, 0.42 + waveEnergy * 0.44 + thumpEnergy * 0.3);
    const introPulse = Math.min(1, waveEnergy * 0.7 + thumpEnergy * 0.55);
    document.documentElement.style.setProperty("--intro-pulse", introPulse.toFixed(3));
    ctx.clearRect(0, 0, waveCanvas.width, waveCanvas.height);

    drawWave({
      amplitude: baseAmplitude,
      carrierFrequency: 0.105,
      modFrequency: 0.012,
      phase: t + progress * 8,
      centerY: center,
      alpha: 0.6 + glow * 0.35,
      thickness: 2.2 + glow * 1.2,
      useCos: false,
      travel: t,
      sharpness: 1.7
    });

    drawWave({
      amplitude: baseAmplitude * 0.7,
      carrierFrequency: 0.112,
      modFrequency: 0.0128,
      phase: t * 1.13 - progress * 7,
      centerY: center + 52,
      alpha: 0.46 + glow * 0.26,
      thickness: 1.8 + glow * 0.85,
      useCos: true,
      travel: t * 1.08,
      sharpness: 1.85
    });

    drawWave({
      amplitude: baseAmplitude * 0.48,
      carrierFrequency: 0.098,
      modFrequency: 0.011,
      phase: t * 1.5 + progress * 12,
      centerY: center + 100,
      alpha: 0.25 + glow * 0.18,
      thickness: 1.3 + glow * 0.45,
      useCos: false,
      travel: t * 1.22,
      sharpness: 1.65
    });

    requestAnimationFrame(render);
  }

  resize();
  render();
  window.addEventListener("resize", resize);
}

setupCardActivation();
setupStaggerItems();
setupWaveAnimation();

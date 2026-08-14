const STORAGE_KEYS = {
  analyses: "kleos_library_analyses"
};

const els = {
  intro: document.getElementById("sonicIntro"),
  introCanvas: document.getElementById("soundIntroCanvas"),
  profileContent: document.getElementById("sonicProfileContent"),
  homeWaveCanvas: document.getElementById("homeWaveCanvas")
};

function loadLatestAnalysisSnapshot() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.analyses);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed[0] || null : null;
  } catch {
    return null;
  }
}

function clampPercent(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function prettyDimension(dimension) {
  if (dimension === "emotionalArc") return "Emotional Arc";
  if (dimension === "energyShape") return "Energy Shape";
  if (dimension === "textureProduction") return "Texture & Production";
  if (dimension === "vocalCharacter") return "Vocal Character";
  return "Lyrical Psychology";
}

function buildRadarPoints(values, radius, centerX, centerY) {
  if (!values.length) return "";
  return values
    .map((value, index) => {
      const angle = (-Math.PI / 2) + ((Math.PI * 2 * index) / values.length);
      const normalized = Math.max(0, Math.min(1, value / 100));
      const x = centerX + Math.cos(angle) * radius * normalized;
      const y = centerY + Math.sin(angle) * radius * normalized;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function describeProfileMood(topTrait, averageResonance) {
  if (topTrait === "Energy Shape" && averageResonance >= 65) {
    return "You gravitate toward momentum-heavy tracks with clean rhythmic intent.";
  }
  if (topTrait === "Emotional Arc") {
    return "You favor songs that open reflective and bloom emotionally.";
  }
  if (topTrait === "Lyrical Psychology") {
    return "Your repeats are lyric-led: reflective narratives and emotional subtext.";
  }
  if (averageResonance >= 70) {
    return "Your listening fingerprint is consistent and sharply defined.";
  }
  return "Your profile balances multiple tastes with a subtle but stable center.";
}

function buildFallbackListenerProfile(analysis, traits) {
  const leadTrait = traits[0];
  const dominantGenres = (analysis.dominantGenres || []).slice(0, 3);
  const secondTrait = traits[1];
  return {
    archetype: leadTrait ? `${leadTrait.label} Navigator` : "Pattern Listener",
    secondaryArchetype: secondTrait ? secondTrait.label : "Cross-style",
    headline: leadTrait
      ? `${leadTrait.label} Navigator with ${secondTrait ? secondTrait.label : "Cross-style"} tendencies`
      : "Pattern Listener",
    rationale: "Your profile is inferred from recurring feature structure and consistency across your library, not one-off moods.",
    antiSuperficialNote: "This profile models repeatable listening mechanics (structure, intensity regulation, and texture sensitivity), not simple emotion labels.",
    portraitSummary: "Your fingerprint suggests a pattern-oriented person who uses music as a cognitive and emotional regulation system, not just passive background.",
    personTagline: "Systems Thinker · Affective Integrator",
    dominantGenres,
    personGlimpse: [
      "You repeatedly return to familiar structural arcs, which suggests cognitive preference for how songs unfold, not just what they are about.",
      "Your listening appears to regulate stimulation level with intention: enough intensity to engage, enough consistency to stay coherent.",
      "Production and vocal texture act as attention anchors, which can explain repeat listening better than genre tags alone."
    ],
    portraitAxes: [
      {
        id: "cognitive-style",
        label: "Cognitive Style",
        humanLabel: "Systems Thinker",
        value: leadTrait ? Math.max(45, leadTrait.confidence) : 58,
        reading: "Pattern-oriented vs impulse-led listening."
      },
      {
        id: "emotional-processing",
        label: "Emotional Processing",
        humanLabel: "Affective Integrator",
        value: leadTrait ? Math.max(42, leadTrait.consistency) : 61,
        reading: "Nuanced integration vs direct intensity-seeking."
      },
      {
        id: "social-orientation",
        label: "Social Orientation",
        humanLabel: "Social Expressivity",
        value: secondTrait ? Math.max(38, secondTrait.resonance - 8) : 52,
        reading: "Outward collective energy vs inward reflective focus."
      },
      {
        id: "change-strategy",
        label: "Change Strategy",
        humanLabel: "Exploration Bias",
        value: secondTrait ? Math.max(35, 100 - secondTrait.consistency) : 49,
        reading: "Exploration under uncertainty vs continuity preference."
      }
    ],
    whyYouLike: [],
    evidence: traits.slice(0, 4).map((trait) => ({
      label: trait.label,
      value: trait.resonance,
      detail: `Confidence ${trait.confidence}% · Consistency ${trait.consistency}%`
    }))
  };
}

function renderNoData() {
  if (!els.profileContent) return;
  els.profileContent.innerHTML = `
    <div class="empty-state">
      No library analysis found yet. Go to Library, click Analyze Library, and your Sonic Profile will be generated here.
      <div class="hero-actions">
        <a class="button-link" href="/library.html">Open Library</a>
      </div>
    </div>
  `;
}

function renderProfile(snapshot) {
  if (!els.profileContent) return;
  const analysis = snapshot?.analysis;
  if (!analysis) {
    renderNoData();
    return;
  }

  const traits = (analysis.tasteDNA || [])
    .slice(0, 5)
    .map((d) => {
      const confidence = clampPercent((d.confidence || 0) * 100);
      const consistency = clampPercent((d.consistency || 0) * 100);
      const resonance = Math.round((confidence * 0.6) + (consistency * 0.4));
      return {
        ...d,
        label: prettyDimension(d.dimension),
        confidence,
        consistency,
        resonance
      };
    });

  if (!traits.length) {
    renderNoData();
    return;
  }

  const averageResonance = Math.round(
    traits.reduce((sum, trait) => sum + trait.resonance, 0) / traits.length
  );
  const leadTrait = traits[0];
  const dominantGenres = (analysis.dominantGenres || []).slice(0, 3);
  const listenerProfile = analysis.listenerProfile || buildFallbackListenerProfile(analysis, traits);
  const portraitAxes = (listenerProfile.portraitAxes || []).slice(0, 4);
  const radarValues = traits.map((trait) => trait.resonance);
  const radarPoints = buildRadarPoints(radarValues, 70, 90, 90);
  const radarAxis = traits
    .map((trait, index) => {
      const angle = (-Math.PI / 2) + ((Math.PI * 2 * index) / traits.length);
      const x = 90 + Math.cos(angle) * 78;
      const y = 90 + Math.sin(angle) * 78;
      return `<line x1="90" y1="90" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" />`;
    })
    .join("");
  const portraitAxis = portraitAxes
    .map((axis, index) => {
      const angle = (-Math.PI / 2) + ((Math.PI * 2 * index) / Math.max(1, portraitAxes.length));
      const x = 90 + Math.cos(angle) * 76;
      const y = 90 + Math.sin(angle) * 76;
      return `<line x1="90" y1="90" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" />`;
    })
    .join("");
  const portraitPoints = buildRadarPoints(
    portraitAxes.map((axis) => clampPercent(axis.value)),
    68,
    90,
    90
  );

  els.profileContent.innerHTML = `
    <section class="sonic-wrapped">
      <article class="wrapped-hero wrapped-step" data-step>
        <div class="wrapped-circle" style="--score-angle: ${Math.round(averageResonance * 3.6)}deg;">
          <div class="wrapped-circle-core">
            <div class="wrapped-score"><span data-countup="${averageResonance}">0</span>%</div>
            <div class="wrapped-score-label">Sonic Resonance</div>
          </div>
        </div>
        <div class="wrapped-hero-copy">
          <strong>${listenerProfile.headline || `${leadTrait.label} drives your profile.`}</strong>
          <div class="persona-tagline">${listenerProfile.personTagline || ""}</div>
          <p>${listenerProfile.portraitSummary || listenerProfile.rationale || describeProfileMood(leadTrait.label, averageResonance)}</p>
        </div>
      </article>

      <section class="wrapped-story-grid wrapped-step" data-step>
        <article class="story-card">
          <p class="stage-label">Card 1 · Core Taste</p>
          <h3>${leadTrait.label}</h3>
          <p>${leadTrait.explanation || "This is your strongest repeating trait across the analyzed songs."}</p>
        </article>
        <article class="story-card">
          <p class="stage-label">Card 2 · Genre Gravity</p>
          <h3>${(listenerProfile.dominantGenres || dominantGenres).length ? (listenerProfile.dominantGenres || dominantGenres).join(" · ") : "No dominant cluster"}</h3>
          <p>Your most repeated genre family shows where your listening loop naturally returns.</p>
        </article>
        <article class="story-card">
          <p class="stage-label">Card 3 · Consistency</p>
          <h3>${leadTrait.consistency}%</h3>
          <p>High consistency means this preference appears across multiple tracks, not one-off picks.</p>
        </article>
      </section>

      <section class="persona-section wrapped-step" data-step>
        <article class="persona-main-card">
          <p class="stage-label">Person Portrait</p>
          <h3>${listenerProfile.archetype}</h3>
          <p>${listenerProfile.rationale}</p>
          <div class="meta">${listenerProfile.antiSuperficialNote || ""}</div>
        </article>
        <article class="persona-main-card">
          <p class="stage-label">How Your Music Fingerprint Portrays You</p>
          <div class="persona-list">
            ${(listenerProfile.personGlimpse || listenerProfile.whyYouLike || []).map((reason) => `<p>${reason}</p>`).join("")}
          </div>
        </article>
      </section>

      <section class="portrait-axis-section wrapped-step" data-step>
        <article class="portrait-axis-radar-card">
          <p class="stage-label">Personality Vector</p>
          <svg class="portrait-radar" viewBox="0 0 180 180" aria-hidden="true">
            <circle cx="90" cy="90" r="68" />
            <circle cx="90" cy="90" r="50" />
            <circle cx="90" cy="90" r="32" />
            ${portraitAxis}
            ${portraitPoints ? `<polygon class="portrait-radar-shape" points="${portraitPoints}" />` : ""}
          </svg>
          <div class="meta">4-axis human portrait derived from your listening fingerprint.</div>
        </article>
        <article class="persona-main-card">
          <p class="stage-label">Axis Readings</p>
          <div class="persona-list">
            ${portraitAxes.map((axis) => `
              <p><strong>${axis.humanLabel || axis.label} (${clampPercent(axis.value)}%)</strong> — ${axis.reading}</p>
            `).join("")}
          </div>
        </article>
      </section>

      <section class="persona-evidence-grid wrapped-step" data-step>
        ${(listenerProfile.evidence || []).map((signal) => `
          <article class="wrapped-trait-card">
            <div class="wrapped-trait-head">
              <strong>${signal.label}</strong>
              <span class="count-pill">${clampPercent(signal.value)}%</span>
            </div>
            <div class="wrapped-meter">
              <div class="wrapped-meter-bar" data-progress="${clampPercent(signal.value)}"></div>
            </div>
            <div class="meta">${signal.detail || ""}</div>
          </article>
        `).join("")}
      </section>

      <article class="wrapped-math wrapped-step" data-step>
        <div class="wrapped-radar-shell">
          <svg class="wrapped-radar" viewBox="0 0 180 180" aria-hidden="true">
            <circle cx="90" cy="90" r="70" />
            <circle cx="90" cy="90" r="52" />
            <circle cx="90" cy="90" r="34" />
            ${radarAxis}
            <polygon class="wrapped-radar-shape" points="${radarPoints}" />
          </svg>
          <div class="signal-ring signal-ring-a"></div>
          <div class="signal-ring signal-ring-b"></div>
          <div class="signal-strip">
            ${traits.slice(0, 4).map((trait, index) => `
              <span class="signal-dot" style="--signal-delay: ${index * 0.7}s;">${trait.resonance}</span>
            `).join("")}
          </div>
        </div>
        <div class="wrapped-equation">
          <strong>Taste equation</strong>
          <p><code>resonance = (confidence * 0.6) + (consistency * 0.4)</code></p>
          <div class="meta">Each dimension is normalized, scored, and projected into your sonic shape map.</div>
        </div>
      </article>

      <section class="wrapped-grid">
        ${traits.map((trait) => `
          <article class="wrapped-trait-card wrapped-step" data-step>
            <div class="wrapped-trait-head">
              <strong>${trait.label}</strong>
              <span class="count-pill">${trait.resonance}% resonance</span>
            </div>
            <div class="wrapped-meter">
              <div class="wrapped-meter-bar" data-progress="${trait.resonance}"></div>
            </div>
            <div class="meta">Confidence ${trait.confidence}% · Consistency ${trait.consistency}%</div>
            <p>${trait.explanation || "This pattern is one of your strongest repeats in the library."}</p>
          </article>
        `).join("")}
      </section>
    </section>
  `;
}

function animateProfileReveal() {
  if (!els.profileContent) return;
  const bars = els.profileContent.querySelectorAll("[data-progress]");
  bars.forEach((bar) => {
    const target = clampPercent(Number(bar.getAttribute("data-progress")));
    bar.style.width = "0%";
    requestAnimationFrame(() => {
      bar.style.width = `${target}%`;
    });
  });

  const counters = els.profileContent.querySelectorAll("[data-countup]");
  counters.forEach((counter) => {
    const target = clampPercent(Number(counter.getAttribute("data-countup")));
    const durationMs = 900;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      counter.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  const revealNodes = els.profileContent.querySelectorAll("[data-step]");
  revealNodes.forEach((node, index) => {
    setTimeout(() => {
      node.classList.add("is-visible");
    }, 100 + index * 140);
  });
}

function runSoundIntro(durationMs = 2600) {
  if (!els.intro || !els.introCanvas) return Promise.resolve();
  const ctx = els.introCanvas.getContext("2d");
  if (!ctx) return Promise.resolve();

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return Promise.resolve();

  els.intro.classList.remove("hidden");
  let rafId = null;
  let done = false;
  const spikeBursts = Array.from({ length: 4 }, (_, index) => ({
    center: 0.16 + index * 0.21 + Math.random() * 0.08,
    width: 0.03 + Math.random() * 0.02,
    strength: 0.95 + Math.random() * 0.8
  }));
  const beatPattern = [1, 0.4, 0.72, 0.34, 0.9, 0.45, 0.62, 0.38];
  const centerSpike = { center: 0.5, width: 0.028, strength: 2.3 };

  function gaussianPulse(xNorm, burst) {
    const delta = (xNorm - burst.center) / burst.width;
    return Math.exp(-delta * delta) * burst.strength;
  }

  function beatEnvelope(time) {
    const tempoHz = 1.62;
    const phase = (time * tempoHz) % 1;
    const hitIdx = Math.floor(((time * tempoHz) % beatPattern.length));
    const hitWeight = beatPattern[hitIdx];
    const decay = Math.exp(-phase * 8.5);
    return hitWeight * decay;
  }

  function mixColor(a, b, ratio) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * ratio),
      Math.round(a[1] + (b[1] - a[1]) * ratio),
      Math.round(a[2] + (b[2] - a[2]) * ratio)
    ];
  }

  function colorWithAlpha(rgb, alpha) {
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
  }

  function drawWireLayer({
    width,
    height,
    colorRGB,
    time,
    lineCount,
    offsetSign,
    laneShift,
    beatEnergy
  }) {
    const baseY = height * 0.5;
    for (let lineIndex = 0; lineIndex < lineCount; lineIndex += 1) {
      const spread = lineIndex / Math.max(1, lineCount - 1);
      const offset = (spread - 0.5) * 52 * offsetSign;
      const alpha = 0.17 + spread * 0.28;
      const thickness = 0.95 + spread * 0.75;
      ctx.beginPath();
      ctx.lineWidth = thickness;
      ctx.strokeStyle = colorWithAlpha(colorRGB, alpha);
      for (let x = 0; x <= width; x += 2) {
        const xNorm = x / width;
        const carrierA = Math.sin(x * (0.016 + spread * 0.003) + time * (1.55 + spread * 0.2) + laneShift);
        const carrierB = Math.sin(x * 0.0052 - time * 0.9 + spread * 4.2);
        const chirp = Math.sin((xNorm * xNorm) * 36 + time * 1.1 + spread * 3.5);
        const envelope = 0.34 + 0.66 * (0.5 + 0.5 * Math.sin(x * 0.0024 + time * 0.46 + laneShift));
        const spikeBoost = spikeBursts.reduce((sum, burst) => sum + gaussianPulse(xNorm, burst), 0);
        const centerBoost = gaussianPulse(xNorm, centerSpike);
        const amp = (14 + spread * 11) * envelope;
        const spikeAmp = spikeBoost * (14 + spread * 16) * (0.6 + 0.4 * Math.sin(time * 2.4 + lineIndex));
        const centerSpikeAmp = centerBoost * (26 + spread * 22) * (0.45 + beatEnergy * 1.55);
        const beatWarp = Math.sin(x * 0.011 + time * 5.5 + spread * 2.1) * (1.5 + beatEnergy * 9.5);
        const y = baseY + offset + carrierA * amp + carrierB * 8 + chirp * 5 + beatWarp + spikeAmp + centerSpikeAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  function drawFrame(time) {
    const t = time * 0.00115;
    const width = els.introCanvas.width;
    const height = els.introCanvas.height;
    const beatEnergy = beatEnvelope(t);
    const driftPhase = 0.5 + 0.5 * Math.sin(t * 0.32);
    const cyan = [22, 184, 255];
    const violet = [167, 91, 255];
    const magenta = [246, 76, 216];
    const blueRGB = mixColor(cyan, violet, driftPhase * 0.58);
    const pinkRGB = mixColor(magenta, violet, 1 - driftPhase * 0.48);

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(0,0,0,0.9)";
    ctx.fillRect(0, 0, width, height);

    const centerGlow = ctx.createRadialGradient(width * 0.5, height * 0.5, 16, width * 0.5, height * 0.5, width * 0.45);
    centerGlow.addColorStop(0, `rgba(255,255,255,${0.06 + beatEnergy * 0.2})`);
    centerGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = centerGlow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.shadowBlur = 15 + beatEnergy * 24;
    ctx.shadowColor = colorWithAlpha(blueRGB, 0.8);
    drawWireLayer({
      width,
      height,
      time: t,
      lineCount: 18,
      laneShift: 0.5,
      offsetSign: 1,
      colorRGB: blueRGB,
      beatEnergy
    });
    ctx.restore();

    ctx.save();
    ctx.shadowBlur = 15 + beatEnergy * 22;
    ctx.shadowColor = colorWithAlpha(pinkRGB, 0.78);
    drawWireLayer({
      width,
      height,
      time: t + 0.65,
      lineCount: 18,
      laneShift: -0.35,
      offsetSign: -1,
      colorRGB: pinkRGB,
      beatEnergy
    });
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${0.16 + beatEnergy * 0.3})`;
    ctx.lineWidth = 1 + beatEnergy * 1.5;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.5);
    ctx.lineTo(width, height * 0.5);
    ctx.stroke();
    ctx.restore();

    if (!done) rafId = requestAnimationFrame(drawFrame);
  }

  rafId = requestAnimationFrame(drawFrame);

  return new Promise((resolve) => {
    setTimeout(() => {
      done = true;
      if (rafId) cancelAnimationFrame(rafId);
      els.intro.classList.add("is-complete");
      setTimeout(() => {
        els.intro.classList.add("hidden");
        resolve();
      }, 280);
    }, durationMs);
  });
}

function setupHomeWaveBackground() {
  if (!els.homeWaveCanvas) return;
  const ctx = els.homeWaveCanvas.getContext("2d");
  if (!ctx) return;

  function resize() {
    els.homeWaveCanvas.width = window.innerWidth;
    els.homeWaveCanvas.height = window.innerHeight;
  }

  function drawWave({ centerY, amplitude, carrierFrequency, modFrequency, phase, alpha, thickness }) {
    ctx.beginPath();
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = thickness;
    for (let x = 0; x <= els.homeWaveCanvas.width; x += 1.2) {
      const carrier = Math.sin(x * carrierFrequency + phase);
      const envelope = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(x * modFrequency + phase * 0.2), 1.75);
      const y = centerY + carrier * amplitude * envelope;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function render() {
    const t = performance.now() * 0.0012;
    ctx.clearRect(0, 0, els.homeWaveCanvas.width, els.homeWaveCanvas.height);
    drawWave({
      centerY: els.homeWaveCanvas.height * 0.3,
      amplitude: 56,
      carrierFrequency: 0.108,
      modFrequency: 0.012,
      phase: t,
      alpha: 0.27,
      thickness: 2.2
    });
    drawWave({
      centerY: els.homeWaveCanvas.height * 0.42,
      amplitude: 44,
      carrierFrequency: 0.102,
      modFrequency: 0.011,
      phase: t * 1.12 + 2.1,
      alpha: 0.19,
      thickness: 1.8
    });
    requestAnimationFrame(render);
  }

  resize();
  render();
  window.addEventListener("resize", resize);
}

async function init() {
  setupHomeWaveBackground();
  const snapshot = loadLatestAnalysisSnapshot();
  renderProfile(snapshot);

  const url = new URL(window.location.href);
  const shouldShowIntro = url.searchParams.get("intro") === "1" && Boolean(snapshot?.analysis);
  if (shouldShowIntro) {
    await runSoundIntro(2600);
  } else if (els.intro) {
    els.intro.classList.add("hidden");
  }
  animateProfileReveal();
}

init();

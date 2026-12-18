(() => {
  'use strict';

  /* =========================================================
     CrazyGames Safe Platform Bridge
     Automatically activates when hosted inside CrazyGames SDK
  ========================================================== */
  const PlatformBridge = {
    initialized: false,
    enabled: false,
    adInProgress: false,
    prevMutedBeforeAd: false,
    gamesPlayedSinceAd: 0,
    get rawSdk() {
      try {
        return (window.CrazyGames && window.CrazyGames.SDK) || null;
      } catch {
        return null;
      }
    },
    async init() {
      const sdk = this.rawSdk;
      if (!sdk || typeof sdk.init !== 'function') {
        this.initialized = true;
        this.enabled = false;
        return;
      }
      try {
        await sdk.init();
        const env = sdk.environment;
        this.enabled = (env === 'local' || env === 'crazygames');
        this.initialized = true;
      } catch {
        this.initialized = true;
        this.enabled = false;
      }
    },
    loadingStart() {
      if (!this.enabled) return;
      try { this.rawSdk?.game?.loadingStart?.(); } catch {}
    },
    loadingStop() {
      if (!this.enabled) return;
      try { this.rawSdk?.game?.loadingStop?.(); } catch {}
    },
    gameplayStart() {
      if (!this.enabled) return;
      try { this.rawSdk?.game?.gameplayStart?.(); } catch {}
    },
    gameplayStop() {
      if (!this.enabled) return;
      try { this.rawSdk?.game?.gameplayStop?.(); } catch {}
    },
    happytime() {
      if (!this.enabled) return;
      try { this.rawSdk?.game?.happytime?.(); } catch {}
    },
    _onAdStart() {
      this.adInProgress = true;
      this.prevMutedBeforeAd = saveData.muted;
      saveData.muted = true;
      if (state === 'playing') {
        state = 'paused';
        updateOverlays();
      }
      updateMuteLabels();
    },
    _onAdEnd() {
      this.adInProgress = false;
      saveData.muted = this.prevMutedBeforeAd;
      updateMuteLabels();
    },
    requestMidgameAd(onDone) {
      if (!this.enabled || !this.rawSdk?.ad?.requestAd || this.adInProgress) {
        onDone?.();
        return;
      }
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        this._onAdEnd();
        onDone?.();
      };
      try {
        this.rawSdk.ad.requestAd('midgame', {
          adStarted: () => this._onAdStart(),
          adFinished: () => finish(),
          adError: () => finish()
        });
      } catch {
        finish();
      }
    },
    requestRewardedAd(onReward, onFail) {
      if (!this.enabled || !this.rawSdk?.ad?.requestAd || this.adInProgress) {
        onFail?.();
        return;
      }
      let settled = false;
      const done = (rewarded) => {
        if (settled) return;
        settled = true;
        this._onAdEnd();
        if (rewarded) onReward?.();
        else onFail?.();
      };
      try {
        this.rawSdk.ad.requestAd('rewarded', {
          adStarted: () => this._onAdStart(),
          adFinished: () => done(true),
          adError: () => done(false)
        });
      } catch {
        done(false);
      }
    }
  };

  /* =========================================================
     Skins & Upgrades Catalog
  ========================================================== */
  const DIFFICULTIES = {
    chill:  { id: 'chill',  label: 'CHILL',  speedMult: 0.76, spawnMult: 1.25, scoreMult: 0.75, gemMult: 1.0, hpDelta: 1,  hazardStart: 99, color: '#38f29c', bossHpMult: 0.8 },
    normal: { id: 'normal', label: 'NORMAL', speedMult: 1.00, spawnMult: 1.00, scoreMult: 1.00, gemMult: 1.0, hpDelta: 0,  hazardStart: 4,  color: '#38e4ff', bossHpMult: 1.0 },
    hard:   { id: 'hard',   label: 'HARD',   speedMult: 1.26, spawnMult: 0.80, scoreMult: 1.50, gemMult: 1.5, hpDelta: 0,  hazardStart: 2,  color: '#ffbe3b', bossHpMult: 1.3 },
    insane: { id: 'insane', label: 'INSANE', speedMult: 1.48, spawnMult: 0.65, scoreMult: 2.25, gemMult: 2.0, hpDelta: -1, hazardStart: 1,  color: '#ff4d6d', bossHpMult: 1.65 }
  };

  const SKINS = [
    { id: 'solar', name: 'Solar Gold', cost: 0, core: '#ffbe3b', glow: '#ff8a1f', trail: '#ffe38a' },
    { id: 'plasma', name: 'Plasma Cyan', cost: 50, core: '#38e4ff', glow: '#0099ff', trail: '#b5f7ff' },
    { id: 'crimson', name: 'Crimson Fury', cost: 120, core: '#ff4d6d', glow: '#ff1744', trail: '#ffa6b8' },
    { id: 'emerald', name: 'Emerald Viper', cost: 200, core: '#38f29c', glow: '#00c86d', trail: '#b6ffdc' },
    { id: 'void', name: 'Void Amethyst', cost: 350, core: '#c77dff', glow: '#7b2cbf', trail: '#f0d6ff' },
    { id: 'cyber', name: 'Cyber Neon', cost: 480, core: '#ff5edf', glow: '#38e4ff', trail: '#ffe1fb' },
    { id: 'eclipse', name: 'Solar Eclipse', cost: 650, core: '#ffffff', glow: '#ff5e3a', trail: '#ffd4a3' }
  ];

  const UPGRADES = [
    { id: 'dashRange', name: 'Dash Reach', desc: '+14% dash distance per level', costs: [40, 90, 180], max: 3 },
    { id: 'magnet', name: 'Gem Magnet', desc: '+35% pickup pull radius per level', costs: [35, 80, 160], max: 3 },
    { id: 'novaCharge', name: 'Nova Core', desc: '+25% faster Nova Blast charge per level', costs: [55, 120, 220], max: 3 },
    { id: 'maxHp', name: 'Extra Heart', desc: '+1 starting heart per level', costs: [80, 180], max: 2 }
  ];

  const MEDALS = [
    { id: 'slice25',   icon: '⚔️', name: 'First Blood',   desc: 'Slice 25 enemies total',         reward: 50 },
    { id: 'combo8',    icon: '🔥', name: 'Chain Master',  desc: 'Reach an x8 combo in one run',   reward: 75 },
    { id: 'nova3',     icon: '💥', name: 'Supernova',     desc: 'Trigger Nova Blast 3 times',     reward: 80 },
    { id: 'boss1',     icon: '👑', name: 'Core Breaker',  desc: 'Defeat a Mega Core boss',        reward: 120 },
    { id: 'hard4',     icon: '⚡', name: 'Steel Nerve',   desc: 'Reach Wave 4 on Hard or Insane', reward: 140 },
    { id: 'insane3',   icon: '💀', name: 'Nightmare',     desc: 'Reach Wave 3 on Insane',         reward: 200 }
  ];

  /* =========================================================
     Save / Load (try/catch safe)
  ========================================================== */
  const SAVE_KEY = 'nova_dash_save_v1';
  const defaultSave = () => ({
    bestScore: 0,
    bestByDiff: { chill: 0, normal: 0, hard: 0, insane: 0 },
    difficulty: 'normal',
    gems: 0,
    selectedSkin: 'solar',
    unlockedSkins: ['solar'],
    upgrades: { dashRange: 0, magnet: 0, novaCharge: 0, maxHp: 0 },
    stats: { slices: 0, novas: 0, bosses: 0 },
    medals: [],
    muted: false,
    beatOn: true
  });

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const diff = DIFFICULTIES[parsed.difficulty] ? parsed.difficulty : 'normal';
      const bd = parsed.bestByDiff || {};
      return {
        bestScore: Number(parsed.bestScore) || 0,
        bestByDiff: {
          chill: Number(bd.chill) || 0,
          normal: Number(bd.normal) || (Number(parsed.bestScore) || 0),
          hard: Number(bd.hard) || 0,
          insane: Number(bd.insane) || 0
        },
        difficulty: diff,
        gems: Number(parsed.gems) || 0,
        selectedSkin: SKINS.some(s => s.id === parsed.selectedSkin) ? parsed.selectedSkin : 'solar',
        unlockedSkins: Array.isArray(parsed.unlockedSkins) ? Array.from(new Set(['solar', ...parsed.unlockedSkins])) : ['solar'],
        upgrades: {
          dashRange: Math.min(3, Math.max(0, Number(parsed.upgrades?.dashRange) || 0)),
          magnet: Math.min(3, Math.max(0, Number(parsed.upgrades?.magnet) || 0)),
          novaCharge: Math.min(3, Math.max(0, Number(parsed.upgrades?.novaCharge) || 0)),
          maxHp: Math.min(2, Math.max(0, Number(parsed.upgrades?.maxHp) || 0))
        },
        stats: {
          slices: Number(parsed.stats?.slices) || 0,
          novas: Number(parsed.stats?.novas) || 0,
          bosses: Number(parsed.stats?.bosses) || 0
        },
        medals: Array.isArray(parsed.medals) ? parsed.medals.filter(m => MEDALS.some(x => x.id === m)) : [],
        muted: Boolean(parsed.muted),
        beatOn: parsed.beatOn === undefined ? true : Boolean(parsed.beatOn)
      };
    } catch {
      return defaultSave();
    }
  }

  function getDiff() {
    return DIFFICULTIES[saveData.difficulty] || DIFFICULTIES.normal;
  }

  function awardMedal(id) {
    if (saveData.medals.includes(id)) return;
    const m = MEDALS.find(x => x.id === id);
    if (!m) return;
    saveData.medals.push(id);
    saveData.gems += m.reward;
    persistSave();
    AudioEngine.powerup();
    showToast(`🏆 ${m.name} (+${m.reward} ◆)`);
  }

  let saveData = loadSave();

  function persistSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    } catch {}
  }

  function getSkin() {
    return SKINS.find(s => s.id === saveData.selectedSkin) || SKINS[0];
  }

  /* =========================================================
     Procedural Web Audio Engine
  ========================================================== */
  const AudioEngine = {
    ctx: null,
    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch {}
    },
    tone(freq, dur, type = 'sine', vol = 0.12, endFreq = null, delay = 0) {
      if (saveData.muted || !this.ctx) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(40, freq), now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch {}
    },
    noise(dur = 0.12, vol = 0.1, freq = 1400) {
      if (saveData.muted || !this.ctx) return;
      try {
        const sr = this.ctx.sampleRate;
        const len = Math.max(1, Math.floor(sr * dur));
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(freq, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(freq * 0.25, this.ctx.currentTime + dur);
        filter.Q.value = 1.4;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start();
      } catch {}
    },
    dash() {
      this.noise(0.14, 0.11, 2200);
      this.tone(360, 0.11, 'triangle', 0.09, 130);
    },
    slice(combo = 1) {
      const pentatonic = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0, 880.0, 1046.5];
      const base = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, combo - 1))];
      this.tone(base, 0.14, 'triangle', 0.13, base * 1.45);
      this.tone(base * 2, 0.08, 'sine', 0.07, base * 2.1, 0.015);
      this.noise(0.07, 0.08, 3200);
    },
    gem() {
      this.tone(880, 0.07, 'sine', 0.06, 1320);
    },
    powerup() {
      this.tone(523.3, 0.12, 'triangle', 0.12, 659.3, 0);
      this.tone(659.3, 0.12, 'triangle', 0.12, 784.0, 0.06);
      this.tone(1046.5, 0.22, 'sine', 0.14, 1046.5, 0.12);
    },
    hurt() {
      this.tone(150, 0.26, 'sawtooth', 0.16, 48);
      this.noise(0.22, 0.16, 600);
    },
    shieldBreak() {
      this.tone(600, 0.22, 'square', 0.1, 180);
      this.noise(0.18, 0.12, 1800);
    },
    waveClear() {
      this.tone(392, 0.14, 'triangle', 0.1, 392, 0);
      this.tone(493.9, 0.14, 'triangle', 0.1, 493.9, 0.08);
      this.tone(587.3, 0.14, 'triangle', 0.11, 587.3, 0.16);
      this.tone(784, 0.28, 'sine', 0.12, 784, 0.24);
    },
    bossSpawn() {
      this.tone(110, 0.55, 'sawtooth', 0.14, 72, 0);
      this.tone(165, 0.45, 'triangle', 0.1, 110, 0.12);
    },
    nova() {
      this.tone(180, 0.45, 'sawtooth', 0.16, 48);
      this.tone(523.3, 0.35, 'triangle', 0.12, 1046.5, 0.04);
      this.noise(0.32, 0.16, 1200);
    },
    beatKick() {
      this.tone(92, 0.11, 'sine', 0.075, 42);
    },
    beatHat() {
      this.noise(0.03, 0.025, 5800);
    },
    click() {
      this.tone(540, 0.06, 'sine', 0.06, 660);
    }
  };

  /* =========================================================
     DOM Elements
  ========================================================== */
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const hudScore = document.getElementById('hudScore');
  const hudBest = document.getElementById('hudBest');
  const hudGems = document.getElementById('hudGems');
  const heartsRow = document.getElementById('heartsRow');
  const waveBadge = document.getElementById('waveBadge');
  const bossBarWrap = document.getElementById('bossBarWrap');
  const bossNameEl = document.getElementById('bossName');
  const bossFill = document.getElementById('bossFill');
  const comboWrap = document.getElementById('comboWrap');
  const comboText = document.getElementById('comboText');
  const comboFill = document.getElementById('comboFill');
  const dashPipsEl = document.getElementById('dashPips');
  const activeEffectsEl = document.getElementById('activeEffects');

  const menuOverlay = document.getElementById('menuOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const shopOverlay = document.getElementById('shopOverlay');
  const touchControls = document.getElementById('touchControls');
  const joyZone = document.getElementById('joyZone');
  const joyBase = document.getElementById('joyBase');
  const joyKnob = document.getElementById('joyKnob');
  const touchDashBtn = document.getElementById('touchDashBtn');

  const menuBest = document.getElementById('menuBest');
  const menuGems = document.getElementById('menuGems');
  const btnMenuMute = document.getElementById('btnMenuMute');
  const btnMute = document.getElementById('btnMute');
  const btnBeat = document.getElementById('btnBeat');
  const novaBtn = document.getElementById('novaBtn');
  const novaLabel = document.getElementById('novaLabel');
  const novaFill = document.getElementById('novaFill');
  const touchNovaBtn = document.getElementById('touchNovaBtn');
  const medalsOverlay = document.getElementById('medalsOverlay');
  const medalsList = document.getElementById('medalsList');
  const medalsCount = document.getElementById('medalsCount');
  const goDiffTag = document.getElementById('goDiffTag');
  const adButtonsRow = document.getElementById('adButtonsRow');
  const btnReviveAd = document.getElementById('btnReviveAd');
  const btnDoubleGemsAd = document.getElementById('btnDoubleGemsAd');
  const diffRow = document.getElementById('diffRow');

  const goScore = document.getElementById('goScore');
  const goBest = document.getElementById('goBest');
  const goWave = document.getElementById('goWave');
  const goCombo = document.getElementById('goCombo');
  const goGems = document.getElementById('goGems');
  const newBestBadge = document.getElementById('newBestBadge');

  const shopGems = document.getElementById('shopGems');
  const shopUpgrades = document.getElementById('shopUpgrades');
  const shopSkins = document.getElementById('shopSkins');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  /* =========================================================
     Canvas Sizing
  ========================================================== */
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = 1;

  // Logical Arena inside screen (fills gracefully on desktop & mobile)
  const ARENA = { x: 24, y: 24, w: 900, h: 600 };

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = viewW + 'px';
    canvas.style.height = viewH + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = Math.max(12, Math.min(28, viewW * 0.025));
    const padY = Math.max(12, Math.min(24, viewH * 0.025));
    ARENA.x = padX;
    ARENA.y = padY;
    ARENA.w = Math.max(260, viewW - padX * 2);
    ARENA.h = Math.max(260, viewH - padY * 2);

    if (player) {
      player.x = clamp(player.x, ARENA.x + player.r, ARENA.x + ARENA.w - player.r);
      player.y = clamp(player.y, ARENA.y + player.r, ARENA.y + ARENA.h - player.r);
    }
  }

  /* =========================================================
     Utilities
  ========================================================== */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));

  /* =========================================================
     Game State
  ========================================================== */
  let state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
  let shopReturnTo = 'menu';
  let animFrameId = null;
  let lastTime = 0;

  let score = 0;
  let runGems = 0;
  let lastRunTotalGems = 0;
  let revivedThisRun = false;
  let doubledGemsThisRun = false;
  let wave = 1;
  let maxCombo = 1;
  let combo = 0;
  let comboTimer = 0;
  const COMBO_DURATION = 3.2;

  let hitstop = 0;
  let shakeMag = 0;
  let gridPulse = 0;
  let bgTime = 0;

  let waveSpawnRemaining = 0;
  let spawnCooldown = 0;
  let waveBannerTimer = 0;
  let bossActive = false;

  const isTouchDevice = () => ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  let usingTouch = false;

  // Input state
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const joy = { active: false, id: null, originX: 0, originY: 0, dx: 0, dy: 0 };

  let player = null;
  let enemies = [];
  let spawnTelegraphs = [];
  let projectiles = [];
  let gems = [];
  let powerups = [];
  let particles = [];
  let rings = [];
  let popups = [];
  let trail = [];
  let stars = [];
  let hazards = [];
  let hazardCooldown = 6;
  let beatTimer = 0;
  let beatStep = 0;

  function initStars() {
    stars = [];
    for (let i = 0; i < 65; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        s: rand(1, 2.6),
        a: rand(0.15, 0.55),
        spd: rand(0.008, 0.025)
      });
    }
  }

  function createPlayer() {
    const diff = getDiff();
    const startHp = Math.max(2, 3 + (saveData.upgrades.maxHp || 0) + diff.hpDelta);
    return {
      x: ARENA.x + ARENA.w / 2,
      y: ARENA.y + ARENA.h / 2,
      vx: 0,
      vy: 0,
      r: 15,
      angle: -Math.PI / 2,
      hp: startHp,
      maxHp: startHp,
      invuln: 0,
      // Dash
      maxCharges: 3,
      charges: 3,
      chargeProgress: 0,
      dashing: false,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      dashGrace: 0,
      dashCooldown: 0,
      // Nova Blast Ultimate (0..100)
      nova: 0,
      // Powerups
      shield: false,
      overdrive: 0,
      magnet: 0,
      slowMo: 0,
      squash: 0
    };
  }

  /* =========================================================
     Spawning
  ========================================================== */
  function startRun() {
    AudioEngine.init();
    AudioEngine.click();
    score = 0;
    runGems = 0;
    lastRunTotalGems = 0;
    revivedThisRun = false;
    doubledGemsThisRun = false;
    wave = 1;
    maxCombo = 1;
    combo = 0;
    comboTimer = 0;
    hitstop = 0;
    shakeMag = 0;
    bossActive = false;

    enemies = [];
    spawnTelegraphs = [];
    projectiles = [];
    gems = [];
    powerups = [];
    particles = [];
    rings = [];
    popups = [];
    trail = [];
    hazards = [];
    hazardCooldown = 4.5;
    beatTimer = 0;
    beatStep = 0;

    player = createPlayer();
    beginWave(1);

    state = 'playing';
    updateOverlays();
    updateHUD();
    PlatformBridge.gameplayStart();
  }

  function beginWave(w) {
    wave = w;
    const diff = getDiff();
    waveBadge.textContent = (w % 5 === 0) ? `BOSS WAVE ${w} • ${diff.label}` : `WAVE ${w} • ${diff.label}`;
    if ((diff.id === 'hard' || diff.id === 'insane') && w >= 4) awardMedal('hard4');
    if (diff.id === 'insane' && w >= 3) awardMedal('insane3');
    waveBannerTimer = 1.6;
    if (w > 1) AudioEngine.waveClear();

    if (w % 5 === 0) {
      // Boss wave
      bossActive = true;
      waveSpawnRemaining = 2 + Math.floor(w / 5);
      spawnCooldown = 1.4;
      const cx = ARENA.x + ARENA.w / 2;
      const cy = Math.max(ARENA.y + 110, ARENA.y + ARENA.h * 0.25);
      spawnTelegraphs.push({
        x: cx,
        y: cy,
        r: 48,
        t: 1.2,
        maxT: 1.2,
        kind: 'boss'
      });
      AudioEngine.bossSpawn();
      showToast(`⚠ BOSS WAVE ${w}`);
    } else {
      bossActive = false;
      waveSpawnRemaining = 4 + w * 2;
      spawnCooldown = 0.25;
      if (w > 1) showToast(`WAVE ${w}`);
    }
  }

  function pickSpawnPoint(minDist = 140) {
    for (let i = 0; i < 20; i++) {
      const x = rand(ARENA.x + 36, ARENA.x + ARENA.w - 36);
      const y = rand(ARENA.y + 36, ARENA.y + ARENA.h - 36);
      if (!player || dist(x, y, player.x, player.y) >= minDist) return { x, y };
    }
    return {
      x: player.x < ARENA.x + ARENA.w / 2 ? ARENA.x + ARENA.w - 50 : ARENA.x + 50,
      y: player.y < ARENA.y + ARENA.h / 2 ? ARENA.y + ARENA.h - 50 : ARENA.y + 50
    };
  }

  function pickEnemyKind() {
    const r = Math.random();
    if (wave === 1) return r < 0.85 ? 'drifter' : 'splitter';
    if (wave === 2) {
      if (r < 0.55) return 'drifter';
      if (r < 0.8) return 'splitter';
      return 'charger';
    }
    if (wave < 5) {
      if (r < 0.36) return 'drifter';
      if (r < 0.58) return 'splitter';
      if (r < 0.82) return 'charger';
      return 'spinner';
    }
    if (r < 0.28) return 'drifter';
    if (r < 0.46) return 'splitter';
    if (r < 0.66) return 'charger';
    if (r < 0.84) return 'shield';
    return 'spinner';
  }

  function queueEnemySpawn(kind = null) {
    const k = kind || pickEnemyKind();
    const pt = pickSpawnPoint(Math.min(180, Math.min(ARENA.w, ARENA.h) * 0.32));
    spawnTelegraphs.push({
      x: pt.x,
      y: pt.y,
      r: k === 'boss' ? 48 : 22,
      t: 0.85,
      maxT: 0.85,
      kind: k
    });
  }

  function spawnEnemy(kind, x, y, mini = false) {
    const diff = getDiff();
    const scaleSpd = (1 + Math.min(0.85, (wave - 1) * 0.055)) * diff.speedMult;
    if (kind === 'boss') {
      const tier = Math.max(1, Math.floor(wave / 5));
      const maxHp = Math.max(6, Math.round((10 + (tier - 1) * 6) * diff.bossHpMult));
      enemies.push({
        kind: 'boss',
        x, y, vx: 0, vy: 0,
        r: 44,
        hp: maxHp,
        maxHp,
        angle: 0,
        fireTimer: 1.5,
        laserTimer: 3.4,
        laserAngle: 0,
        laserTele: 0,
        hitFlash: 0,
        score: 1200 * tier,
        gems: 18 + tier * 6
      });
      return;
    }

    if (kind === 'drifter') {
      enemies.push({
        kind: 'drifter',
        mini,
        x, y, vx: 0, vy: 0,
        r: mini ? 11 : 16,
        hp: 1,
        speed: (mini ? 165 : 108) * scaleSpd,
        angle: 0,
        hitFlash: 0,
        score: mini ? 60 : 100,
        gems: mini ? 1 : 2
      });
    } else if (kind === 'splitter') {
      enemies.push({
        kind: 'splitter',
        x, y, vx: 0, vy: 0,
        r: 20,
        hp: 1,
        speed: 82 * scaleSpd,
        angle: rand(0, Math.PI * 2),
        hitFlash: 0,
        score: 160,
        gems: 3
      });
    } else if (kind === 'charger') {
      enemies.push({
        kind: 'charger',
        x, y, vx: 0, vy: 0,
        r: 17,
        hp: 1,
        speed: 78 * scaleSpd,
        angle: 0,
        aiState: 'stalk',
        stateTimer: rand(1.1, 2.1),
        lungeDirX: 1,
        lungeDirY: 0,
        hitFlash: 0,
        score: 180,
        gems: 3
      });
    } else if (kind === 'shield') {
      enemies.push({
        kind: 'shield',
        x, y, vx: 0, vy: 0,
        r: 20,
        hp: 2,
        speed: 68 * scaleSpd,
        angle: rand(0, Math.PI * 2),
        hitFlash: 0,
        score: 260,
        gems: 4
      });
    } else if (kind === 'spinner') {
      enemies.push({
        kind: 'spinner',
        x, y, vx: 0, vy: 0,
        r: 19,
        hp: 1,
        speed: 52 * scaleSpd,
        angle: 0,
        fireTimer: rand(1.4, 2.5),
        hitFlash: 0,
        score: 220,
        gems: 4
      });
    }
  }

  /* =========================================================
     Effects Helpers
  ========================================================== */
  function burst(x, y, color, count = 14, speedMin = 70, speedMax = 280, size = 4) {
    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(speedMin, speedMax);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: rand(0.22, 0.52),
        maxLife: 0.52,
        r: rand(size * 0.55, size * 1.25),
        color
      });
    }
  }

  function addRing(x, y, color, maxR = 64, dur = 0.28, width = 4) {
    rings.push({ x, y, r: 8, maxR, color, life: dur, maxLife: dur, width });
  }

  function addPopup(x, y, text, color = '#fff', size = 16) {
    popups.push({ x, y, vy: -58, text, color, size, life: 0.72, maxLife: 0.72 });
  }

  function dropGems(x, y, count) {
    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(40, 145);
      gems.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 6,
        life: 10
      });
    }
  }

  function maybeDropPowerup(x, y, forced = false) {
    if (!forced && Math.random() > 0.14) return;
    const types = ['overdrive', 'shield', 'magnet', 'slow'];
    if (player && player.hp < player.maxHp && Math.random() < 0.38) {
      types.push('heal', 'heal');
    }
    const type = types[randInt(0, types.length - 1)];
    powerups.push({ x, y, r: 14, type, life: 11, bob: rand(0, Math.PI * 2) });
  }

  /* =========================================================
     Dash Action
  ========================================================== */
  function triggerDash(explicitDirX = null, explicitDirY = null) {
    if (state !== 'playing' || !player) return;
    if (player.dashing || player.dashCooldown > 0) return;

    const freeDash = player.overdrive > 0;
    if (!freeDash && player.charges <= 0) return;

    let dx = explicitDirX;
    let dy = explicitDirY;

    if (dx === null || dy === null) {
      if (mouse.active && !usingTouch) {
        dx = mouse.x - player.x;
        dy = mouse.y - player.y;
      } else {
        const mv = getMoveVector();
        if (Math.hypot(mv.x, mv.y) > 0.1) {
          dx = mv.x;
          dy = mv.y;
        } else {
          dx = Math.cos(player.angle);
          dy = Math.sin(player.angle);
        }
      }
    }

    const len = Math.hypot(dx, dy);
    if (len < 0.001) {
      dx = Math.cos(player.angle);
      dy = Math.sin(player.angle);
    } else {
      dx /= len;
      dy /= len;
    }

    if (!freeDash) player.charges--;
    player.dashing = true;
    const rangeBoost = 1 + (saveData.upgrades.dashRange || 0) * 0.14;
    player.dashTimer = 0.15 * rangeBoost;
    player.dashGrace = 0.14;
    player.dashCooldown = freeDash ? 0.04 : 0.07;
    player.dashDirX = dx;
    player.dashDirY = dy;
    player.angle = Math.atan2(dy, dx);
    player.squash = 1;

    const skin = getSkin();
    addRing(player.x, player.y, skin.core, 38, 0.2, 3);
    burst(player.x, player.y, skin.trail, 8, 50, 170, 3);
    shakeMag = Math.max(shakeMag, 3);
    gridPulse = Math.max(gridPulse, 0.35);
    AudioEngine.dash();
  }

  function triggerNovaBlast() {
    if (state !== 'playing' || !player || player.nova < 100) return;
    player.nova = 0;
    player.invuln = Math.max(player.invuln, 0.55);
    player.charges = player.maxCharges;
    saveData.stats.novas++;
    if (saveData.stats.novas >= 3) awardMedal('nova3');

    const blastR = Math.max(ARENA.w, ARENA.h) * 0.62;
    AudioEngine.nova();
    shakeMag = 18;
    hitstop = 0.065;
    gridPulse = 1.0;
    addRing(player.x, player.y, '#ffbe3b', blastR, 0.55, 10);
    addRing(player.x, player.y, '#ffffff', blastR * 0.72, 0.38, 6);
    burst(player.x, player.y, '#ffbe3b', 42, 120, 480, 5.5);
    burst(player.x, player.y, '#38e4ff', 28, 100, 380, 4);
    showToast('💥 NOVA BLAST!');

    // Clear all projectiles
    projectiles = [];

    const diff = getDiff();
    // Destroy normal enemies & deal 3 damage to bosses in blast radius
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (dist(player.x, player.y, e.x, e.y) <= blastR) {
        if (e.kind === 'boss') {
          e.hp -= 3;
          e.hitFlash = 0.25;
          if (e.hp <= 0) {
            sliceEnemy(e, i);
          } else {
            const pts = Math.round(250 * diff.scoreMult);
            score += pts;
            addPopup(e.x, e.y - 26, `-${3} HP`, '#ffbe3b', 18);
          }
        } else {
          const pts = Math.round(e.score * Math.max(2, combo) * diff.scoreMult);
          score += pts;
          burst(e.x, e.y, '#ffbe3b', 14, 80, 280, 4);
          dropGems(e.x, e.y, e.gems);
          enemies.splice(i, 1);
        }
      }
    }
    updateHUD();
  }

  function getMoveVector() {
    let mx = 0, my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (joy.active) {
      mx += joy.dx;
      my += joy.dy;
    }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    return { x: mx, y: my };
  }

  /* =========================================================
     Combat & Collisions
  ========================================================== */
  function damagePlayer(sourceX, sourceY) {
    if (!player || player.invuln > 0 || player.dashing || player.dashGrace > 0) return;

    if (player.shield) {
      player.shield = false;
      player.invuln = 1.0;
      addRing(player.x, player.y, '#38e4ff', 140, 0.4, 6);
      burst(player.x, player.y, '#38e4ff', 22, 80, 300, 4.5);
      shakeMag = 10;
      AudioEngine.shieldBreak();
      showToast('SHIELD SHATTERED!');
      // Push enemies back
      for (const e of enemies) {
        const d = dist(player.x, player.y, e.x, e.y);
        if (d < 190 && d > 0.01) {
          const push = (190 - d) * 3.2;
          e.vx += ((e.x - player.x) / d) * push;
          e.vy += ((e.y - player.y) / d) * push;
        }
      }
      projectiles = projectiles.filter(p => dist(player.x, player.y, p.x, p.y) > 170);
      return;
    }

    player.hp--;
    player.invuln = 1.25;
    combo = 0;
    comboTimer = 0;
    shakeMag = 14;
    hitstop = 0.06;
    AudioEngine.hurt();
    burst(player.x, player.y, '#ff4d6d', 24, 90, 320, 5);
    addRing(player.x, player.y, '#ff4d6d', 90, 0.32, 5);

    // Knockback away from source
    const d = dist(sourceX, sourceY, player.x, player.y) || 1;
    player.vx = ((player.x - sourceX) / d) * 360;
    player.vy = ((player.y - sourceY) / d) * 360;

    if (player.hp <= 0) {
      endRun();
    }
    updateHUD();
  }

  function sliceEnemy(e, index) {
    // Shield enemy hit check from shielded front unless Overdrive
    if (e.kind === 'shield' && player.overdrive <= 0 && e.hp > 1) {
      const incoming = Math.atan2(player.y - e.y, player.x - e.x);
      let diff = Math.abs(incoming - e.angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.05) {
        // Broke the shield layer!
        e.hp = 1;
        e.hitFlash = 0.22;
        addRing(e.x, e.y, '#c77dff', 58, 0.25, 4);
        burst(e.x, e.y, '#c77dff', 14, 90, 260, 4);
        addPopup(e.x, e.y - 20, 'BREAK!', '#e5b8ff', 15);
        AudioEngine.shieldBreak();
        shakeMag = Math.max(shakeMag, 6);
        // Refund dash on break too so it feels awesome
        player.charges = Math.min(player.maxCharges, player.charges + 1);
        player.invuln = Math.max(player.invuln, 0.14);
        return;
      }
    }

    e.hp--;
    e.hitFlash = 0.16;

    // Combo & Refund!
    combo = Math.min(16, combo + 1);
    maxCombo = Math.max(maxCombo, combo);
    if (combo >= 8) awardMedal('combo8');
    comboTimer = COMBO_DURATION;
    player.charges = Math.min(player.maxCharges, player.charges + 1);
    player.chargeProgress = 0;

    // Charge Nova Blast!
    const novaMult = 1 + (saveData.upgrades.novaCharge || 0) * 0.25;
    player.nova = Math.min(100, player.nova + (e.kind === 'boss' ? 14 : 11) * novaMult);

    const skin = getSkin();
    AudioEngine.slice(combo);
    hitstop = e.kind === 'boss' ? 0.045 : 0.03;
    shakeMag = Math.max(shakeMag, Math.min(14, 5 + combo * 0.6));
    gridPulse = Math.max(gridPulse, 0.55);

    if (e.hp > 0) {
      // Boss hit (still alive)
      const pts = 50 * combo;
      score += pts;
      burst(e.x, e.y, skin.core, 16, 80, 280, 4);
      addRing(e.x, e.y, '#ffbe3b', 72, 0.24, 4);
      addPopup(e.x, e.y - 24, `+${pts}`, '#ffbe3b', 17);
      // Bounce player slightly outward so boss takes multiple dashes
      player.dashing = false;
      player.invuln = Math.max(player.invuln, 0.28);
      const ang = Math.atan2(player.y - e.y, player.x - e.x);
      player.vx = Math.cos(ang) * 340;
      player.vy = Math.sin(ang) * 340;
      return;
    }

    // Destroyed!
    const diff = getDiff();
    const mult = combo;
    const pts = Math.round(e.score * mult * diff.scoreMult);
    score += pts;
    saveData.stats.slices++;
    if (saveData.stats.slices >= 25) awardMedal('slice25');
    const colorMap = {
      drifter: '#ff6b6b',
      splitter: '#ffbe3b',
      charger: '#ff3864',
      shield: '#c77dff',
      spinner: '#ff6ad5',
      boss: '#ffbe3b'
    };
    const col = colorMap[e.kind] || skin.core;
    burst(e.x, e.y, col, e.kind === 'boss' ? 48 : 18, 90, e.kind === 'boss' ? 440 : 300, e.kind === 'boss' ? 6 : 4);
    burst(e.x, e.y, skin.trail, e.kind === 'boss' ? 24 : 8, 60, 220, 3);
    addRing(e.x, e.y, col, e.kind === 'boss' ? 180 : 62, e.kind === 'boss' ? 0.5 : 0.26, e.kind === 'boss' ? 7 : 4);
    addPopup(e.x, e.y - 16, mult > 1 ? `+${pts}  x${mult}` : `+${pts}`, mult >= 5 ? '#ffbe3b' : '#ffffff', mult >= 6 ? 20 : 15);
    dropGems(e.x, e.y, e.gems);

    if (e.kind === 'splitter') {
      spawnEnemy('drifter', e.x - 16, e.y, true);
      spawnEnemy('drifter', e.x + 16, e.y, true);
    }

    if (e.kind === 'boss') {
      bossActive = false;
      saveData.stats.bosses++;
      awardMedal('boss1');
      maybeDropPowerup(e.x, e.y, true);
      if (player.hp < player.maxHp) {
        player.hp++;
        showToast('BOSS DEFEATED! +1 HEART');
      } else {
        showToast('BOSS DEFEATED!');
      }
      PlatformBridge.happytime();
    } else {
      maybeDropPowerup(e.x, e.y, false);
    }

    enemies.splice(index, 1);
  }

  function endRun() {
    state = 'gameover';
    PlatformBridge.gameplayStop();

    const diff = getDiff();
    const diffBonusGems = Math.round(runGems * (diff.gemMult - 1));
    const totalGemsEarned = runGems + diffBonusGems;

    const prevDiffBest = saveData.bestByDiff[diff.id] || 0;
    const isNewBest = score > saveData.bestScore || score > prevDiffBest;
    if (score > prevDiffBest) saveData.bestByDiff[diff.id] = score;
    if (score > saveData.bestScore) {
      saveData.bestScore = score;
      PlatformBridge.happytime();
    }
    saveData.gems += totalGemsEarned;
    persistSave();

    goScore.textContent = score.toLocaleString();
    goBest.textContent = (saveData.bestByDiff[diff.id] || 0).toLocaleString();
    goWave.textContent = String(wave);
    goCombo.textContent = `x${maxCombo}`;
    lastRunTotalGems = totalGemsEarned;
    goGems.textContent = `+${totalGemsEarned}`;
    if (adButtonsRow) {
      const showAds = PlatformBridge.enabled;
      adButtonsRow.classList.toggle('hidden', !showAds);
      if (btnReviveAd) {
        btnReviveAd.disabled = revivedThisRun;
        btnReviveAd.textContent = revivedThisRun ? 'REVIVED ✓' : '📺 REVIVE (AD)';
      }
      if (btnDoubleGemsAd) {
        btnDoubleGemsAd.disabled = doubledGemsThisRun || totalGemsEarned <= 0;
        btnDoubleGemsAd.textContent = doubledGemsThisRun ? '2× CLAIMED ✓' : '📺 2× GEMS (AD)';
      }
    }
    goDiffTag.textContent = `${diff.label} MODE${diff.gemMult > 1 ? ` • ${diff.gemMult}× GEMS` : ''}`;
    goDiffTag.style.color = diff.color;
    newBestBadge.classList.toggle('hidden', !isNewBest);

    updateOverlays();
  }

  /* =========================================================
     Update Loop
  ========================================================== */
  function update(dt) {
    bgTime += dt;
    gridPulse = Math.max(0, gridPulse - dt * 1.8);
    shakeMag = Math.max(0, shakeMag - dt * 32);

    if (state !== 'playing') {
      // Gentle attract-mode drift
      for (const s of stars) {
        s.y += s.spd * dt * 0.6;
        if (s.y > 1) { s.y -= 1; s.x = Math.random(); }
      }
      return;
    }

    if (hitstop > 0) {
      hitstop -= dt;
      return;
    }

    // Star parallax
    for (const s of stars) {
      s.y += s.spd * dt;
      if (s.y > 1) { s.y -= 1; s.x = Math.random(); }
    }

    const enemyTimeScale = player.slowMo > 0 ? 0.48 : 1;

    // Timers
    if (player.invuln > 0) player.invuln -= dt;
    if (player.dashGrace > 0) player.dashGrace -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.overdrive > 0) player.overdrive -= dt;
    if (player.magnet > 0) player.magnet -= dt;
    if (player.slowMo > 0) player.slowMo -= dt;
    if (player.squash > 0) player.squash = Math.max(0, player.squash - dt * 5);

    if (combo > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 0;
        comboTimer = 0;
      }
    }

    // Dash charge regen
    if (player.charges < player.maxCharges) {
      player.chargeProgress += dt / 1.15;
      if (player.chargeProgress >= 1) {
        player.chargeProgress = 0;
        player.charges++;
      }
    } else {
      player.chargeProgress = 0;
    }

    // Player movement
    if (player.dashing) {
      const dashSpeed = player.overdrive > 0 ? 1120 : 980;
      player.vx = player.dashDirX * dashSpeed;
      player.vy = player.dashDirY * dashSpeed;
      player.dashTimer -= dt;
      if (player.dashTimer <= 0) {
        player.dashing = false;
        player.vx *= 0.34;
        player.vy *= 0.34;
      }
    } else {
      const mv = getMoveVector();
      const moveSpeed = 300;
      const accel = 18;
      player.vx += (mv.x * moveSpeed - player.vx) * Math.min(1, accel * dt);
      player.vy += (mv.y * moveSpeed - player.vy) * Math.min(1, accel * dt);

      if (mouse.active && !usingTouch) {
        player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      } else if (Math.hypot(mv.x, mv.y) > 0.15) {
        player.angle = Math.atan2(mv.y, mv.x);
      }
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Arena wall collision (bounce sparks on dash!)
    let bounced = false;
    if (player.x < ARENA.x + player.r) {
      player.x = ARENA.x + player.r;
      if (player.dashing) { player.dashDirX = Math.abs(player.dashDirX); bounced = true; }
      player.vx = Math.abs(player.vx) * (player.dashing ? 1 : 0.3);
    }
    if (player.x > ARENA.x + ARENA.w - player.r) {
      player.x = ARENA.x + ARENA.w - player.r;
      if (player.dashing) { player.dashDirX = -Math.abs(player.dashDirX); bounced = true; }
      player.vx = -Math.abs(player.vx) * (player.dashing ? 1 : 0.3);
    }
    if (player.y < ARENA.y + player.r) {
      player.y = ARENA.y + player.r;
      if (player.dashing) { player.dashDirY = Math.abs(player.dashDirY); bounced = true; }
      player.vy = Math.abs(player.vy) * (player.dashing ? 1 : 0.3);
    }
    if (player.y > ARENA.y + ARENA.h - player.r) {
      player.y = ARENA.y + ARENA.h - player.r;
      if (player.dashing) { player.dashDirY = -Math.abs(player.dashDirY); bounced = true; }
      player.vy = -Math.abs(player.vy) * (player.dashing ? 1 : 0.3);
    }
    if (bounced) {
      player.angle = Math.atan2(player.dashDirY, player.dashDirX);
      burst(player.x, player.y, getSkin().trail, 7, 60, 180, 3);
      shakeMag = Math.max(shakeMag, 4);
    }

    // Trail ribbon
    trail.push({
      x: player.x,
      y: player.y,
      r: player.dashing ? 14 : 8,
      life: player.dashing ? 0.24 : 0.14,
      maxLife: player.dashing ? 0.24 : 0.14,
      dashing: player.dashing
    });
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= dt;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }

    // Subtle Arcade Synth Beat
    if (saveData.beatOn && !saveData.muted) {
      beatTimer -= dt;
      const bpm = player.slowMo > 0 ? 86 : (bossActive ? 132 : 118);
      if (beatTimer <= 0) {
        beatTimer = 60 / bpm / 2;
        if (beatStep % 2 === 0) AudioEngine.beatKick();
        else AudioEngine.beatHat();
        beatStep++;
      }
    }

    // Plasma Beam Hazards (on higher difficulties / later waves)
    const diffCfg = getDiff();
    if (wave >= diffCfg.hazardStart) {
      hazardCooldown -= dt;
      if (hazardCooldown <= 0) {
        hazardCooldown = Math.max(3.6, 6.8 - wave * 0.25) * diffCfg.spawnMult;
        const horizontal = Math.random() < 0.5;
        hazards.push({
          horizontal,
          pos: horizontal ? rand(ARENA.y + 60, ARENA.y + ARENA.h - 60) : rand(ARENA.x + 60, ARENA.x + ARENA.w - 60),
          tele: 1.15,
          active: 0.72,
          thickness: 14
        });
      }
    }

    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      if (h.tele > 0) {
        h.tele -= dt;
        if (h.tele <= 0) shakeMag = Math.max(shakeMag, 4);
      } else {
        h.active -= dt;
        if (h.active <= 0) { hazards.splice(i, 1); continue; }
        // Player can dash right through hazards!
        if (!player.dashing && player.dashGrace <= 0) {
          const hit = h.horizontal
            ? Math.abs(player.y - h.pos) < player.r + h.thickness * 0.5
            : Math.abs(player.x - h.pos) < player.r + h.thickness * 0.5;
          if (hit) {
            damagePlayer(h.horizontal ? player.x : h.pos, h.horizontal ? h.pos : player.y);
          }
        }
      }
    }

    // Wave spawning
    if (waveSpawnRemaining > 0) {
      spawnCooldown -= dt;
      const maxConcurrent = Math.min(22, Math.round((5 + wave * 2) / diffCfg.spawnMult));
      if (spawnCooldown <= 0 && enemies.length + spawnTelegraphs.length < maxConcurrent) {
        queueEnemySpawn();
        waveSpawnRemaining--;
        spawnCooldown = Math.max(0.24, (1.05 - wave * 0.05) * diffCfg.spawnMult);
      }
    } else if (enemies.length === 0 && spawnTelegraphs.length === 0) {
      beginWave(wave + 1);
    }

    // Spawn telegraphs
    for (let i = spawnTelegraphs.length - 1; i >= 0; i--) {
      const sg = spawnTelegraphs[i];
      sg.t -= dt;
      if (sg.t <= 0) {
        spawnEnemy(sg.kind, sg.x, sg.y);
        addRing(sg.x, sg.y, sg.kind === 'boss' ? '#ff4d6d' : '#ffbe3b', sg.r * 1.9, 0.28, 3);
        spawnTelegraphs.splice(i, 1);
      }
    }

    // Enemies update
    const edt = dt * enemyTimeScale;
    const slicePadding = player.overdrive > 0 ? 18 : 8;

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;

      const toPx = player.x - e.x;
      const toPy = player.y - e.y;
      const d = Math.hypot(toPx, toPy) || 1;
      const nx = toPx / d;
      const ny = toPy / d;

      if (e.kind === 'drifter' || e.kind === 'splitter') {
        e.vx += (nx * e.speed - e.vx) * Math.min(1, 5 * edt);
        e.vy += (ny * e.speed - e.vy) * Math.min(1, 5 * edt);
        e.angle += (e.kind === 'splitter' ? 1.8 : 2.6) * edt;
      } else if (e.kind === 'shield') {
        e.vx += (nx * e.speed - e.vx) * Math.min(1, 4 * edt);
        e.vy += (ny * e.speed - e.vy) * Math.min(1, 4 * edt);
        // Smoothly rotate shield toward player
        const target = Math.atan2(toPy, toPx);
        let diff = target - e.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.angle += diff * Math.min(1, 2.2 * edt);
      } else if (e.kind === 'charger') {
        e.stateTimer -= edt;
        if (e.aiState === 'stalk') {
          e.vx += (nx * e.speed - e.vx) * Math.min(1, 4 * edt);
          e.vy += (ny * e.speed - e.vy) * Math.min(1, 4 * edt);
          e.angle = Math.atan2(toPy, toPx);
          if (e.stateTimer <= 0) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.72;
            e.lungeDirX = nx;
            e.lungeDirY = ny;
            e.vx = 0;
            e.vy = 0;
          }
        } else if (e.aiState === 'telegraph') {
          e.vx *= 0.85;
          e.vy *= 0.85;
          if (e.stateTimer <= 0) {
            e.aiState = 'lunge';
            e.stateTimer = 0.48;
            e.vx = e.lungeDirX * 520;
            e.vy = e.lungeDirY * 520;
          }
        } else {
          if (e.stateTimer <= 0) {
            e.aiState = 'stalk';
            e.stateTimer = rand(1.4, 2.3);
            e.vx *= 0.25;
            e.vy *= 0.25;
          }
        }
      } else if (e.kind === 'spinner') {
        e.angle += 2.2 * edt;
        const desiredDist = 230;
        const pull = d > desiredDist ? 1 : (d < desiredDist - 60 ? -0.8 : 0);
        e.vx += (nx * e.speed * pull - e.vx) * Math.min(1, 3 * edt);
        e.vy += (ny * e.speed * pull - e.vy) * Math.min(1, 3 * edt);
        e.fireTimer -= edt;
        if (e.fireTimer <= 0) {
          e.fireTimer = 2.6;
          for (let k = 0; k < 4; k++) {
            const ang = e.angle + (k * Math.PI) / 2;
            projectiles.push({
              x: e.x + Math.cos(ang) * e.r,
              y: e.y + Math.sin(ang) * e.r,
              vx: Math.cos(ang) * 210,
              vy: Math.sin(ang) * 210,
              r: 6,
              life: 4.5,
              color: '#ff6ad5'
            });
          }
        }
      } else if (e.kind === 'boss') {
        e.angle += 1.0 * edt;
        e.vx += (nx * 54 - e.vx) * Math.min(1, 2.4 * edt);
        e.vy += (ny * 54 - e.vy) * Math.min(1, 2.4 * edt);

        e.fireTimer -= edt;
        if (e.fireTimer <= 0) {
          e.fireTimer = 1.65;
          const shots = 8;
          for (let k = 0; k < shots; k++) {
            const ang = e.angle + (k * Math.PI * 2) / shots;
            projectiles.push({
              x: e.x + Math.cos(ang) * (e.r - 4),
              y: e.y + Math.sin(ang) * (e.r - 4),
              vx: Math.cos(ang) * 225,
              vy: Math.sin(ang) * 225,
              r: 7,
              life: 5,
              color: '#ff5e7e'
            });
          }
        }

        e.laserTimer -= edt;
        if (e.laserTimer <= 0) {
          e.laserTimer = 4.2;
          e.laserTele = 1.0;
          e.laserAngle = Math.atan2(toPy, toPx);
        }
        if (e.laserTele > 0) {
          e.laserTele -= dt;
          if (e.laserTele <= 0) {
            // Fire fast aimed burst
            for (let k = -1; k <= 1; k++) {
              const ang = e.laserAngle + k * 0.14;
              projectiles.push({
                x: e.x + Math.cos(ang) * e.r,
                y: e.y + Math.sin(ang) * e.r,
                vx: Math.cos(ang) * 420,
                vy: Math.sin(ang) * 420,
                r: 9,
                life: 3.5,
                color: '#ffbe3b'
              });
            }
            shakeMag = Math.max(shakeMag, 6);
          }
        }
      }

      e.x = clamp(e.x + e.vx * edt, ARENA.x + e.r, ARENA.x + ARENA.w - e.r);
      e.y = clamp(e.y + e.vy * edt, ARENA.y + e.r, ARENA.y + ARENA.h - e.r);

      // Soft separation
      for (let j = i - 1; j >= 0; j--) {
        const o = enemies[j];
        const sd = dist(e.x, e.y, o.x, o.y);
        const minD = e.r + o.r;
        if (sd > 0.01 && sd < minD) {
          const push = (minD - sd) * 0.35;
          const sx = (e.x - o.x) / sd;
          const sy = (e.y - o.y) / sd;
          e.x += sx * push;
          e.y += sy * push;
          o.x -= sx * push;
          o.y -= sy * push;
        }
      }

      // Player collision
      const pd = dist(player.x, player.y, e.x, e.y);
      if (player.dashing) {
        if (pd < player.r + e.r + slicePadding) {
          sliceEnemy(e, i);
          continue;
        }
      } else if (pd < player.r + e.r - 4) {
        damagePlayer(e.x, e.y);
      }
    }

    // Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx * edt;
      p.y += p.vy * edt;
      p.life -= edt;
      if (
        p.life <= 0 ||
        p.x < ARENA.x - 10 || p.x > ARENA.x + ARENA.w + 10 ||
        p.y < ARENA.y - 10 || p.y > ARENA.y + ARENA.h + 10
      ) {
        projectiles.splice(i, 1);
        continue;
      }
      const pd = dist(player.x, player.y, p.x, p.y);
      if (player.dashing && pd < player.r + p.r + 12) {
        // Slice projectiles for extra coolness!
        burst(p.x, p.y, p.color, 6, 40, 150, 2.5);
        score += 25 * Math.max(1, combo);
        projectiles.splice(i, 1);
        continue;
      }
      if (pd < player.r + p.r - 2) {
        damagePlayer(p.x, p.y);
        projectiles.splice(i, 1);
      }
    }

    // Gems
    const baseMagnet = 105 * (1 + (saveData.upgrades.magnet || 0) * 0.35);
    const magnetR = player.magnet > 0 ? Math.max(ARENA.w, ARENA.h) : baseMagnet;
    for (let i = gems.length - 1; i >= 0; i--) {
      const g = gems[i];
      g.life -= dt;
      if (g.life <= 0) { gems.splice(i, 1); continue; }
      const d = dist(player.x, player.y, g.x, g.y);
      if (d < magnetR) {
        const pull = player.magnet > 0 ? 780 : 520;
        g.vx += ((player.x - g.x) / (d || 1)) * pull * dt * 8;
        g.vy += ((player.y - g.y) / (d || 1)) * pull * dt * 8;
        const maxS = 680;
        const spd = Math.hypot(g.vx, g.vy);
        if (spd > maxS) { g.vx = (g.vx / spd) * maxS; g.vy = (g.vy / spd) * maxS; }
      } else {
        g.vx *= 0.93;
        g.vy *= 0.93;
      }
      g.x = clamp(g.x + g.vx * dt, ARENA.x + 8, ARENA.x + ARENA.w - 8);
      g.y = clamp(g.y + g.vy * dt, ARENA.y + 8, ARENA.y + ARENA.h - 8);

      if (d < player.r + g.r + 6) {
        runGems++;
        score += 15;
        AudioEngine.gem();
        burst(g.x, g.y, '#38e4ff', 4, 30, 100, 2);
        gems.splice(i, 1);
      }
    }

    // Powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      pu.life -= dt;
      pu.bob += dt * 4;
      if (pu.life <= 0) { powerups.splice(i, 1); continue; }
      if (dist(player.x, player.y, pu.x, pu.y) < player.r + pu.r + 6) {
        AudioEngine.powerup();
        if (pu.type === 'overdrive') {
          player.overdrive = 6;
          player.charges = player.maxCharges;
          showToast('⚡ OVERDRIVE! INFINITE DASH');
        } else if (pu.type === 'shield') {
          player.shield = true;
          showToast('🛡 SHIELD ACTIVE');
        } else if (pu.type === 'magnet') {
          player.magnet = 7;
          showToast('🧲 GEM MAGNET');
        } else if (pu.type === 'slow') {
          player.slowMo = 5.5;
          showToast('⏳ TIME SLOW');
        } else if (pu.type === 'heal') {
          if (player.hp < player.maxHp) {
            player.hp++;
            showToast('❤️ +1 HEART RESTORED');
          } else {
            score += 200;
            addPopup(pu.x, pu.y - 14, '+200 FULL HP', '#38f29c', 15);
            showToast('❤️ FULL HP BONUS +200');
          }
        }
        addRing(pu.x, pu.y, '#38f29c', 74, 0.34, 4);
        burst(pu.x, pu.y, '#38f29c', 16, 70, 220, 3.5);
        powerups.splice(i, 1);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      const p = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * (1 - Math.pow(1 - p, 3));
      if (r.life <= 0) rings.splice(i, 1);
    }

    // Popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.y += pp.vy * dt;
      pp.vy *= 0.92;
      pp.life -= dt;
      if (pp.life <= 0) popups.splice(i, 1);
    }

    if (waveBannerTimer > 0) waveBannerTimer -= dt;

    updateHUD();
  }

  /* =========================================================
     Render Loop
  ========================================================== */
  function draw() {
    ctx.save();

    // Screen shake
    if (shakeMag > 0.2) {
      ctx.translate(rand(-shakeMag, shakeMag), rand(-shakeMag, shakeMag));
    }

    // Deep space background
    const bgGrad = ctx.createRadialGradient(
      viewW / 2, viewH / 2, 40,
      viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.75
    );
    bgGrad.addColorStop(0, '#10183a');
    bgGrad.addColorStop(1, '#050814');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Stars
    for (const s of stars) {
      ctx.fillStyle = `rgba(180, 220, 255, ${s.a})`;
      ctx.fillRect(s.x * viewW, s.y * viewH, s.s, s.s);
    }

    // Arena Grid
    const gridSize = 48;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.clip();

    const gridAlpha = 0.075 + gridPulse * 0.08;
    ctx.strokeStyle = `rgba(80, 190, 255, ${gridAlpha})`;
    ctx.lineWidth = 1;
    const offset = (bgTime * 14) % gridSize;

    ctx.beginPath();
    for (let x = ARENA.x; x <= ARENA.x + ARENA.w; x += gridSize) {
      ctx.moveTo(x, ARENA.y);
      ctx.lineTo(x, ARENA.y + ARENA.h);
    }
    for (let y = ARENA.y - gridSize + offset; y <= ARENA.y + ARENA.h + gridSize; y += gridSize) {
      ctx.moveTo(ARENA.x, y);
      ctx.lineTo(ARENA.x + ARENA.w, y);
    }
    ctx.stroke();

    // Slow-mo subtle violet tint
    if (player && player.slowMo > 0) {
      ctx.fillStyle = 'rgba(130, 60, 255, 0.08)';
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    }
    ctx.restore();

    // Glowing arena border
    ctx.strokeStyle = player && player.overdrive > 0 ? 'rgba(255, 190, 59, 0.78)' : 'rgba(56, 228, 255, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // Attract mode animated shapes in menu
    if (state === 'menu') {
      drawAttractMode();
      ctx.restore();
      return;
    }

    // Plasma Beam Hazards
    for (const h of hazards) {
      ctx.save();
      if (h.tele > 0) {
        ctx.strokeStyle = `rgba(255, 77, 109, ${0.28 + Math.sin(bgTime * 24) * 0.18})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        if (h.horizontal) {
          ctx.moveTo(ARENA.x, h.pos);
          ctx.lineTo(ARENA.x + ARENA.w, h.pos);
        } else {
          ctx.moveTo(h.pos, ARENA.y);
          ctx.lineTo(h.pos, ARENA.y + ARENA.h);
        }
        ctx.stroke();
      } else {
        const a = Math.min(1, h.active * 3);
        ctx.strokeStyle = `rgba(255, 77, 109, ${0.85 * a})`;
        ctx.lineWidth = h.thickness * a;
        ctx.shadowColor = '#ff2e63';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        if (h.horizontal) {
          ctx.moveTo(ARENA.x, h.pos);
          ctx.lineTo(ARENA.x + ARENA.w, h.pos);
        } else {
          ctx.moveTo(h.pos, ARENA.y);
          ctx.lineTo(h.pos, ARENA.y + ARENA.h);
        }
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * a})`;
        ctx.lineWidth = Math.max(2, h.thickness * 0.35 * a);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Spawn Telegraphs
    for (const sg of spawnTelegraphs) {
      const p = 1 - sg.t / sg.maxT;
      ctx.save();
      ctx.strokeStyle = sg.kind === 'boss' ? '#ff4d6d' : '#ffbe3b';
      ctx.lineWidth = sg.kind === 'boss' ? 4 : 2.5;
      ctx.globalAlpha = 0.35 + p * 0.65;
      ctx.beginPath();
      ctx.arc(sg.x, sg.y, sg.r * (1.7 - p * 0.7), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sg.x - 8, sg.y);
      ctx.lineTo(sg.x + 8, sg.y);
      ctx.moveTo(sg.x, sg.y - 8);
      ctx.lineTo(sg.x, sg.y + 8);
      ctx.stroke();
      ctx.restore();
    }

    // Rings
    for (const r of rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * a;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Gems
    for (const g of gems) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(bgTime * 3);
      ctx.fillStyle = '#38e4ff';
      ctx.shadowColor = '#38e4ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, -g.r - 1);
      ctx.lineTo(g.r, 0);
      ctx.lineTo(0, g.r + 1);
      ctx.lineTo(-g.r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Powerups
    for (const pu of powerups) {
      const bobY = Math.sin(pu.bob) * 4;
      const meta = {
        overdrive: { c: '#ffbe3b', sym: '⚡' },
        shield: { c: '#38e4ff', sym: '🛡' },
        magnet: { c: '#38f29c', sym: '◆' },
        slow: { c: '#c77dff', sym: '⏳' },
        heal: { c: '#ff4d6d', sym: '♥' }
      }[pu.type];
      ctx.save();
      ctx.translate(pu.x, pu.y + bobY);
      ctx.fillStyle = 'rgba(10, 14, 30, 0.85)';
      ctx.strokeStyle = meta.c;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = meta.c;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, pu.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.fillText(meta.sym, 0, 1);
      ctx.restore();
    }

    // Projectiles
    for (const p of projectiles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemies
    for (const e of enemies) {
      drawEnemy(e);
    }

    // Player trail ribbon
    const skin = getSkin();
    for (const tr of trail) {
      const a = Math.max(0, tr.life / tr.maxLife);
      ctx.save();
      ctx.globalAlpha = a * (tr.dashing ? 0.55 : 0.25);
      ctx.fillStyle = tr.dashing ? skin.trail : skin.core;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.r * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player
    if (player) drawPlayer(skin);

    // Particles
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating score popups
    for (const pp of popups) {
      const a = Math.max(0, pp.life / pp.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${pp.size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#070a18';
      ctx.fillText(pp.text, pp.x + 1.5, pp.y + 1.5);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);

    // Telegraph laser lines
    if (e.kind === 'charger' && e.aiState === 'telegraph') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 56, 100, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(e.lungeDirX * 320, e.lungeDirY * 320);
      ctx.stroke();
      ctx.restore();
    }
    if (e.kind === 'boss' && e.laserTele > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 190, 59, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(e.laserAngle) * 520, Math.sin(e.laserAngle) * 520);
      ctx.stroke();
      ctx.restore();
    }

    const flash = e.hitFlash > 0;
    ctx.rotate(e.angle);

    if (e.kind === 'drifter') {
      ctx.fillStyle = flash ? '#fff' : '#ff6b6b';
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, -e.r);
      ctx.lineTo(e.r, 0);
      ctx.lineTo(0, e.r);
      ctx.lineTo(-e.r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2a0814';
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.fillStyle = flash ? '#fff' : '#ffbe3b';
      ctx.shadowColor = '#ff9f1c';
      ctx.shadowBlur = 14;
      drawPolygon(6, e.r);
      ctx.fill();
      ctx.fillStyle = '#2a1a05';
      drawPolygon(6, e.r * 0.45);
      ctx.fill();
    } else if (e.kind === 'charger') {
      ctx.fillStyle = flash ? '#fff' : '#ff3864';
      ctx.shadowColor = '#ff1744';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(e.r + 5, 0);
      ctx.lineTo(-e.r * 0.85, -e.r * 0.85);
      ctx.lineTo(-e.r * 0.45, 0);
      ctx.lineTo(-e.r * 0.85, e.r * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'shield') {
      ctx.fillStyle = flash ? '#fff' : '#9d4edd';
      ctx.shadowColor = '#c77dff';
      ctx.shadowBlur = 12;
      drawPolygon(4, e.r);
      ctx.fill();
      if (e.hp > 1) {
        ctx.strokeStyle = '#e0aaff';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 7, -1.0, 1.0);
        ctx.stroke();
      }
    } else if (e.kind === 'spinner') {
      ctx.fillStyle = flash ? '#fff' : '#ff6ad5';
      ctx.shadowColor = '#ff2aa8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rr = k % 2 === 0 ? e.r + 2 : e.r * 0.48;
        const a = (k * Math.PI) / 4;
        if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'boss') {
      ctx.fillStyle = flash ? '#fff' : '#ff2e63';
      ctx.shadowColor = '#ff2e63';
      ctx.shadowBlur = 24;
      drawPolygon(8, e.r);
      ctx.fill();
      ctx.strokeStyle = '#ffbe3b';
      ctx.lineWidth = 4;
      drawPolygon(8, e.r * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#070a18';
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffbe3b';
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawPolygon(sides, radius) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      if (i === 0) ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
      else ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    }
    ctx.closePath();
  }

  function drawPlayer(skin) {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Blink softly while invulnerable
    if (player.invuln > 0 && Math.floor(bgTime * 18) % 2 === 0 && !player.dashing) {
      ctx.globalAlpha = 0.52;
    }

    // Shield ring
    if (player.shield) {
      ctx.save();
      ctx.strokeStyle = '#38e4ff';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#38e4ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, player.r + 10 + Math.sin(bgTime * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Aim reticle arrow
    if (!player.dashing && (player.charges > 0 || player.overdrive > 0)) {
      ctx.save();
      ctx.rotate(player.angle);
      ctx.strokeStyle = player.overdrive > 0 ? '#ffbe3b' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(player.r + 8, 0);
      ctx.lineTo(player.r + 24, 0);
      ctx.moveTo(player.r + 18, -5);
      ctx.lineTo(player.r + 24, 0);
      ctx.lineTo(player.r + 18, 5);
      ctx.stroke();
      ctx.restore();
    }

    // Player body (sleek blade-pod)
    ctx.rotate(player.angle);
    const stretch = player.dashing ? 1.45 : (1 + player.squash * 0.25);
    const squish = player.dashing ? 0.72 : (1 - player.squash * 0.14);
    ctx.scale(stretch, squish);

    ctx.shadowColor = player.overdrive > 0 ? '#ffbe3b' : skin.glow;
    ctx.shadowBlur = player.dashing ? 24 : 14;
    ctx.fillStyle = player.dashing ? skin.trail : skin.core;

    ctx.beginPath();
    ctx.moveTo(player.r + 8, 0);
    ctx.lineTo(-player.r * 0.85, -player.r * 0.82);
    ctx.lineTo(-player.r * 0.35, 0);
    ctx.lineTo(-player.r * 0.85, player.r * 0.82);
    ctx.closePath();
    ctx.fill();

    // Inner bright core
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawAttractMode() {
    const cx = viewW / 2;
    const cy = viewH / 2;
    const skin = getSkin();
    const orbitR = Math.min(viewW, viewH) * 0.28;
    const px = cx + Math.cos(bgTime * 1.4) * orbitR;
    const py = cy + Math.sin(bgTime * 2.1) * (orbitR * 0.52);
    const ang = Math.atan2(
      Math.cos(bgTime * 2.1) * 2.1 * (orbitR * 0.52),
      -Math.sin(bgTime * 1.4) * 1.4 * orbitR
    );

    // Subtle trail arcs
    for (let i = 1; i <= 14; i++) {
      const t = bgTime - i * 0.035;
      const tx = cx + Math.cos(t * 1.4) * orbitR;
      const ty = cy + Math.sin(t * 2.1) * (orbitR * 0.52);
      ctx.fillStyle = skin.core;
      ctx.globalAlpha = (1 - i / 15) * 0.28;
      ctx.beginPath();
      ctx.arc(tx, ty, 12 * (1 - i / 16), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = skin.core;
    ctx.shadowColor = skin.glow;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-12, -12);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* =========================================================
     UI Synchronization
  ========================================================== */
  function updateHUD() {
    if (!player) return;
    const curDiff = getDiff();
    hudScore.textContent = score.toLocaleString();
    hudBest.textContent = `${curDiff.label} BEST ${Math.max(saveData.bestByDiff[curDiff.id] || 0, score).toLocaleString()}`;

    // Nova meter
    const novaPct = clamp(Math.round(player.nova), 0, 100);
    novaFill.style.width = `${novaPct}%`;
    const novaReady = novaPct >= 100;
    novaLabel.textContent = novaReady ? '⚡ NOVA READY!' : `NOVA ${novaPct}%`;
    novaLabel.style.color = novaReady ? '#ffbe3b' : 'var(--muted)';
    novaBtn.classList.toggle('ready', novaReady);
    touchNovaBtn.classList.toggle('ready', novaReady);
    hudGems.textContent = (saveData.gems + runGems).toLocaleString();

    // Hearts
    let heartsHtml = '';
    for (let i = 0; i < player.maxHp; i++) {
      heartsHtml += `<span class="heart ${i < player.hp ? '' : 'empty'}">❤️</span>`;
    }
    heartsRow.innerHTML = heartsHtml;

    // Combo
    if (combo >= 2) {
      comboWrap.classList.add('active');
      comboText.textContent = `x${combo}`;
      comboFill.style.width = `${clamp((comboTimer / COMBO_DURATION) * 100, 0, 100)}%`;
    } else {
      comboWrap.classList.remove('active');
    }

    // Dash pips
    const pips = dashPipsEl.querySelectorAll('.dash-pip > span');
    pips.forEach((span, idx) => {
      if (player.overdrive > 0) {
        span.style.width = '100%';
      } else if (idx < player.charges) {
        span.style.width = '100%';
      } else if (idx === player.charges) {
        span.style.width = `${clamp(player.chargeProgress * 100, 0, 100)}%`;
      } else {
        span.style.width = '0%';
      }
    });

    // Boss bar
    const boss = enemies.find(e => e.kind === 'boss');
    if (boss) {
      bossBarWrap.classList.add('active');
      bossNameEl.textContent = `MEGA CORE LV.${Math.max(1, Math.floor(wave / 5))}`;
      bossFill.style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
    } else {
      bossBarWrap.classList.remove('active');
    }

    // Active effect chips
    const chips = [];
    if (player.overdrive > 0) chips.push(`<div class="effect-chip" style="border-color:#ffbe3b;color:#ffbe3b">⚡ ${player.overdrive.toFixed(1)}s</div>`);
    if (player.magnet > 0) chips.push(`<div class="effect-chip" style="border-color:#38f29c;color:#38f29c">🧲 ${player.magnet.toFixed(1)}s</div>`);
    if (player.slowMo > 0) chips.push(`<div class="effect-chip" style="border-color:#c77dff;color:#c77dff">⏳ ${player.slowMo.toFixed(1)}s</div>`);
    activeEffectsEl.innerHTML = chips.join('');
  }

  function updateMuteLabels() {
    btnMute.textContent = saveData.muted ? '🔇' : '🔊';
    btnMenuMute.textContent = saveData.muted ? 'SOUND: OFF' : 'SOUND: ON';
    btnBeat.style.opacity = saveData.beatOn ? '1' : '0.45';
  }

  function syncDiffButtons() {
    diffRow.querySelectorAll('.diff-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.diff === saveData.difficulty);
    });
  }

  function renderMedals() {
    medalsCount.textContent = `${saveData.medals.length}/${MEDALS.length}`;
    medalsList.innerHTML = '';
    for (const m of MEDALS) {
      const done = saveData.medals.includes(m.id);
      const row = document.createElement('div');
      row.className = `medal-item ${done ? 'done' : ''}`;
      row.innerHTML = `
        <div class="shop-meta">
          <div class="medal-badge">${m.icon}</div>
          <div>
            <div class="shop-name">${m.name}</div>
            <div class="shop-desc">${m.desc}</div>
          </div>
        </div>
        <div style="font-size:12px;font-weight:900;color:${done ? '#38f29c' : '#38e4ff'};white-space:nowrap;">
          ${done ? 'CLAIMED' : `+${m.reward} ◆`}
        </div>
      `;
      medalsList.appendChild(row);
    }
  }

  function updateOverlays() {
    const d = getDiff();
    menuBest.textContent = (saveData.bestByDiff[d.id] || 0).toLocaleString();
    menuGems.textContent = saveData.gems.toLocaleString();
    syncDiffButtons();
    updateMuteLabels();

    menuOverlay.classList.toggle('hidden', state !== 'menu');
    pauseOverlay.classList.toggle('hidden', state !== 'paused');
    gameOverOverlay.classList.toggle('hidden', state !== 'gameover');
    hud.classList.toggle('hidden', state === 'menu');

    touchControls.classList.toggle('visible', state === 'playing' && (usingTouch || isTouchDevice()));
  }

  function renderShop() {
    shopGems.textContent = saveData.gems.toLocaleString();

    shopUpgrades.innerHTML = '';
    for (const u of UPGRADES) {
      const lvl = saveData.upgrades[u.id] || 0;
      const maxed = lvl >= u.max;
      const cost = maxed ? 0 : u.costs[lvl];
      const canBuy = !maxed && saveData.gems >= cost;

      const row = document.createElement('div');
      row.className = 'shop-item';
      row.innerHTML = `
        <div>
          <div class="shop-name">${u.name} <span style="color:var(--accent-2);font-size:12px;">Lv.${lvl}/${u.max}</span></div>
          <div class="shop-desc">${u.desc}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (maxed) {
        btn.className = 'shop-btn equipped';
        btn.textContent = 'MAXED';
        btn.disabled = true;
      } else {
        btn.className = canBuy ? 'shop-btn' : 'shop-btn locked';
        btn.textContent = `◆ ${cost}`;
        btn.disabled = !canBuy;
        btn.addEventListener('click', () => {
          if (saveData.gems < cost) return;
          AudioEngine.init();
          AudioEngine.powerup();
          saveData.gems -= cost;
          saveData.upgrades[u.id] = lvl + 1;
          persistSave();
          renderShop();
          menuGems.textContent = saveData.gems.toLocaleString();
          showToast(`${u.name} upgraded to Lv.${lvl + 1}!`);
        });
      }
      row.appendChild(btn);
      shopUpgrades.appendChild(row);
    }

    shopSkins.innerHTML = '';
    for (const s of SKINS) {
      const unlocked = saveData.unlockedSkins.includes(s.id);
      const selected = saveData.selectedSkin === s.id;
      const canBuy = !unlocked && saveData.gems >= s.cost;

      const row = document.createElement('div');
      row.className = `shop-item ${selected ? 'selected' : ''}`;
      row.innerHTML = `
        <div class="shop-meta">
          <div class="swatch" style="background:linear-gradient(135deg, ${s.core}, ${s.glow});"></div>
          <div>
            <div class="shop-name">${s.name}</div>
            <div class="shop-desc">${unlocked ? 'Unlocked' : `Unlock for ${s.cost} gems`}</div>
          </div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      if (selected) {
        btn.className = 'shop-btn equipped';
        btn.textContent = 'EQUIPPED';
        btn.disabled = true;
      } else if (unlocked) {
        btn.className = 'shop-btn equip';
        btn.textContent = 'EQUIP';
        btn.addEventListener('click', () => {
          AudioEngine.init();
          AudioEngine.click();
          saveData.selectedSkin = s.id;
          persistSave();
          renderShop();
        });
      } else {
        btn.className = canBuy ? 'shop-btn' : 'shop-btn locked';
        btn.textContent = `◆ ${s.cost}`;
        btn.disabled = !canBuy;
        btn.addEventListener('click', () => {
          if (saveData.gems < s.cost) return;
          AudioEngine.init();
          AudioEngine.powerup();
          saveData.gems -= s.cost;
          saveData.unlockedSkins.push(s.id);
          saveData.selectedSkin = s.id;
          persistSave();
          renderShop();
          menuGems.textContent = saveData.gems.toLocaleString();
          showToast(`Unlocked ${s.name}!`);
        });
      }
      row.appendChild(btn);
      shopSkins.appendChild(row);
    }
  }

  function openShop(returnState) {
    AudioEngine.init();
    AudioEngine.click();
    shopReturnTo = returnState;
    renderShop();
    menuOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    shopOverlay.classList.remove('hidden');
  }

  function closeShop() {
    AudioEngine.click();
    shopOverlay.classList.add('hidden');
    state = shopReturnTo;
    updateOverlays();
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      PlatformBridge.gameplayStop();
      updateOverlays();
    } else if (state === 'paused') {
      state = 'playing';
      lastTime = performance.now();
      PlatformBridge.gameplayStart();
      updateOverlays();
    }
  }

  function toggleMute() {
    AudioEngine.init();
    saveData.muted = !saveData.muted;
    persistSave();
    updateMuteLabels();
    if (!saveData.muted) AudioEngine.click();
  }

  /* =========================================================
     Event Listeners
  ========================================================== */
  window.addEventListener('resize', resize);

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state === 'playing' || state === 'paused') togglePause();
      return;
    }
    if (e.code === 'KeyR' && state === 'gameover') {
      startRun();
      return;
    }
    if (e.code === 'KeyM') {
      toggleMute();
      return;
    }
    keys.add(e.code);
    if ((e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && state === 'playing') {
      AudioEngine.init();
      triggerDash();
    }
    if ((e.code === 'KeyE' || e.code === 'KeyQ') && state === 'playing') {
      AudioEngine.init();
      triggerNovaBlast();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') { usingTouch = true; return; }
    usingTouch = false;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    AudioEngine.init();
    if (e.pointerType === 'touch') {
      usingTouch = true;
      return;
    }
    usingTouch = false;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
    if (state === 'playing') {
      if (e.button === 2) triggerNovaBlast();
      else triggerDash();
    }
  });

  // Virtual Joystick
  joyZone.addEventListener('pointerdown', (e) => {
    AudioEngine.init();
    usingTouch = true;
    joy.active = true;
    joy.id = e.pointerId;
    joy.originX = e.clientX;
    joy.originY = e.clientY;
    joy.dx = 0;
    joy.dy = 0;
    joyBase.style.display = 'block';
    joyBase.style.left = e.clientX + 'px';
    joyBase.style.top = e.clientY + 'px';
    joyKnob.style.transform = 'translate(-50%, -50%)';
    joyZone.setPointerCapture?.(e.pointerId);
  });

  joyZone.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    const maxR = 40;
    const dx = e.clientX - joy.originX;
    const dy = e.clientY - joy.originY;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, d);
    const ang = Math.atan2(dy, dx);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    joy.dx = kx / maxR;
    joy.dy = ky / maxR;
    joyKnob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
  });

  function endJoy(e) {
    if (!joy.active || (e && e.pointerId !== joy.id)) return;
    joy.active = false;
    joy.dx = 0;
    joy.dy = 0;
    joyBase.style.display = 'none';
  }
  joyZone.addEventListener('pointerup', endJoy);
  joyZone.addEventListener('pointercancel', endJoy);

  touchDashBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    AudioEngine.init();
    usingTouch = true;
    triggerDash();
  });

  // Button bindings
  document.getElementById('btnPlay').addEventListener('click', startRun);
  document.getElementById('btnRestart').addEventListener('click', () => {
    PlatformBridge.gamesPlayedSinceAd++;
    if (PlatformBridge.enabled && PlatformBridge.gamesPlayedSinceAd % 2 === 0) {
      PlatformBridge.requestMidgameAd(() => startRun());
    } else {
      startRun();
    }
  });

  if (btnReviveAd) {
    btnReviveAd.addEventListener('click', () => {
      if (revivedThisRun || !PlatformBridge.enabled) return;
      PlatformBridge.requestRewardedAd(() => {
        revivedThisRun = true;
        player.hp = Math.min(player.maxHp, 2);
        player.shield = true;
        player.invuln = 2.0;
        projectiles = [];
        state = 'playing';
        lastTime = performance.now();
        updateOverlays();
        updateHUD();
        PlatformBridge.gameplayStart();
        showToast('📺 REVIVED WITH SHIELD!');
      }, () => {
        showToast('Ad unavailable right now');
      });
    });
  }

  if (btnDoubleGemsAd) {
    btnDoubleGemsAd.addEventListener('click', () => {
      if (doubledGemsThisRun || lastRunTotalGems <= 0 || !PlatformBridge.enabled) return;
      PlatformBridge.requestRewardedAd(() => {
        doubledGemsThisRun = true;
        saveData.gems += lastRunTotalGems;
        persistSave();
        goGems.textContent = `+${lastRunTotalGems * 2}`;
        btnDoubleGemsAd.disabled = true;
        btnDoubleGemsAd.textContent = '2× CLAIMED ✓';
        PlatformBridge.happytime();
        showToast(`📺 +${lastRunTotalGems} BONUS GEMS!`);
      }, () => {
        showToast('Ad unavailable right now');
      });
    });
  }

  window.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  document.getElementById('btnPauseRestart').addEventListener('click', startRun);
  document.getElementById('btnResume').addEventListener('click', togglePause);
  document.getElementById('btnPause').addEventListener('click', togglePause);
  document.getElementById('btnMute').addEventListener('click', toggleMute);
  document.getElementById('btnMenuMute').addEventListener('click', toggleMute);
  document.getElementById('btnPauseMenu').addEventListener('click', () => {
    AudioEngine.click();
    state = 'menu';
    PlatformBridge.gameplayStop();
    updateOverlays();
  });
  document.getElementById('btnGoMenu').addEventListener('click', () => {
    AudioEngine.click();
    state = 'menu';
    updateOverlays();
  });
  document.getElementById('btnOpenShop').addEventListener('click', () => openShop('menu'));
  document.getElementById('btnGoShop').addEventListener('click', () => openShop('gameover'));
  document.getElementById('btnCloseShop').addEventListener('click', closeShop);

  // Beat toggle
  btnBeat.addEventListener('click', () => {
    AudioEngine.init();
    saveData.beatOn = !saveData.beatOn;
    persistSave();
    updateMuteLabels();
    showToast(saveData.beatOn ? '🎵 BEAT ON' : '🎵 BEAT OFF');
  });

  // Nova buttons
  novaBtn.addEventListener('click', () => {
    AudioEngine.init();
    triggerNovaBlast();
  });
  touchNovaBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    AudioEngine.init();
    triggerNovaBlast();
  });

  // Difficulty selector
  diffRow.querySelectorAll('.diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      AudioEngine.init();
      AudioEngine.click();
      saveData.difficulty = btn.dataset.diff;
      persistSave();
      updateOverlays();
    });
  });

  // Medals modal
  document.getElementById('btnOpenMedals').addEventListener('click', () => {
    AudioEngine.init();
    AudioEngine.click();
    renderMedals();
    menuOverlay.classList.add('hidden');
    medalsOverlay.classList.remove('hidden');
  });
  document.getElementById('btnCloseMedals').addEventListener('click', () => {
    AudioEngine.click();
    medalsOverlay.classList.add('hidden');
    menuOverlay.classList.remove('hidden');
    updateOverlays();
  });

  /* =========================================================
     Main Loop
  ========================================================== */
  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.04, Math.max(0.001, (ts - lastTime) / 1000));
    lastTime = ts;
    update(dt);
    draw();
    animFrameId = requestAnimationFrame(loop);
  }

  window.onload = async () => {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    resize();
    initStars();
    updateOverlays();
    lastTime = 0;
    animFrameId = requestAnimationFrame(loop);

    await PlatformBridge.init();
    PlatformBridge.loadingStart();
    PlatformBridge.loadingStop();
  };
})();

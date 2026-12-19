/* ============================================================
   Kente Flow — prototype jouable
   Moteur de puzzle : relier chaque paire de perles sans croiser
   les fils, puis remplir toute la trame (48 niveaux de levels.js).
   ============================================================ */
(() => {
  'use strict';

  const DATA = window.KENTE_LEVELS;
  if (!DATA || !Array.isArray(DATA.chapters) || !Array.isArray(DATA.levels) || !DATA.levels.length) {
    console.error('Kente Flow : levels.js introuvable ou invalide.');
    return;
  }

  const CHAPTERS = DATA.chapters;
  const LEVELS = DATA.levels;
  const LEVELS_PER_CHAPTER = 12;
  const TOTAL_LEVELS = LEVELS.length;
  const STORAGE_KEY = 'kente-flow-progress-v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const GEN = window.KenteGen;
  const ENDLESS_PALETTE = ['#ff6b4a', '#ffd166', '#2ee6d6', '#e0218a', '#a78bfa', '#5ad66f', '#4aa8ff', '#ff9f1c'];

  const COLOR_NAMES = {
    '#ff6b4a': 'corail',
    '#ffd166': 'or',
    '#2ee6d6': 'turquoise',
    '#e0218a': 'magenta',
    '#ff9f1c': 'orange',
    '#4aa8ff': 'azur',
    '#5ad66f': 'vert',
    '#a78bfa': 'violet',
  };

  /* ---------- petits utilitaires ---------- */
  const $ = (id) => document.getElementById(id);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  function chapterIndexFor(levelIndex) {
    return Math.floor(levelIndex / LEVELS_PER_CHAPTER);
  }

  /* ---------- éléments ---------- */
  const els = {
    screenHome: $('screenHome'),
    screenGame: $('screenGame'),
    chapters: $('chapters'),
    resumeBtn: $('resumeBtn'),
    resumeKicker: $('resumeKicker'),
    resumeTitle: $('resumeTitle'),
    resumeSub: $('resumeSub'),
    resumeBadge: $('resumeBadge'),
    soundBtn: $('soundBtn'),
    soundBtnGame: $('soundBtnGame'),
    soundBtnSplash: $('soundBtnSplash'),
    screenSplash: $('screenSplash'),
    splashPlay: $('splashPlay'),
    splashPlayLabel: $('splashPlayLabel'),
    splashArt: $('splashArt'),
    backBtn: $('backBtn'),
    chapterKicker: $('chapterKicker'),
    gameTitle: $('gameTitle'),
    pairsStat: $('pairsStat'),
    timeStat: $('timeStat'),
    movesStat: $('movesStat'),
    board: $('board'),
    solution: $('solution'),
    paths: $('paths'),
    hintLayer: $('hintLayer'),
    dots: $('dots'),
    tip: $('tip'),
    previewBtn: $('previewBtn'),
    hintBtn: $('hintBtn'),
    resetBtn: $('resetBtn'),
    levelDialog: $('levelDialog'),
    dialogKicker: $('dialogKicker'),
    dialogTitle: $('dialogTitle'),
    dialogSubtitle: $('dialogSubtitle'),
    dialogNote: $('dialogNote'),
    closeDialog: $('closeDialog'),
    levelGrid: $('levelGrid'),
    winDialog: $('winDialog'),
    winLevel: $('winLevel'),
    winTime: $('winTime'),
    winMoves: $('winMoves'),
    winBest: $('winBest'),
    winRecord: $('winRecord'),
    nextBtn: $('nextBtn'),
    replayBtn: $('replayBtn'),
    winHomeBtn: $('winHomeBtn'),
    toast: $('toast'),
    dailyBtn: $('dailyBtn'),
    dailyTitle: $('dailyTitle'),
    dailySub: $('dailySub'),
    endlessBtn: $('endlessBtn'),
    endlessTitle: $('endlessTitle'),
    endlessSub: $('endlessSub'),
    rewardDialog: $('rewardDialog'),
    rewardText: $('rewardText'),
    rewardYes: $('rewardYes'),
    rewardNo: $('rewardNo'),
  };

  /* ---------- sauvegarde locale ---------- */
  function loadSave() {
    const fallback = { completed: {}, lastLevel: 0, sound: true, endless: 0, endlessBest: {}, daily: {} };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      const completed = {};
      if (parsed.completed && typeof parsed.completed === 'object') {
        Object.keys(parsed.completed).forEach((key) => {
          const idx = Number(key);
          const entry = parsed.completed[key];
          if (!Number.isInteger(idx) || idx < 0 || idx >= TOTAL_LEVELS || !entry || typeof entry !== 'object') return;
          const bestTime = Number(entry.bestTime !== undefined ? entry.bestTime : entry.time);
          if (!Number.isFinite(bestTime) || bestTime < 0) return;
          const bestMoves = Number(entry.bestMoves !== undefined ? entry.bestMoves : entry.moves);
          const plays = Number(entry.plays);
          completed[idx] = {
            bestTime: Math.floor(bestTime),
            bestMoves: Number.isFinite(bestMoves) ? Math.max(0, Math.floor(bestMoves)) : 0,
            plays: Number.isFinite(plays) ? Math.max(1, Math.floor(plays)) : 1,
          };
        });
      }

      const endlessBest = {};
      if (parsed.endlessBest && typeof parsed.endlessBest === 'object') {
        Object.keys(parsed.endlessBest).forEach((key) => {
          const e = parsed.endlessBest[key];
          if (e && Number.isFinite(Number(e.bestTime))) endlessBest[key] = { bestTime: Math.floor(Number(e.bestTime)), bestMoves: Math.max(0, Math.floor(Number(e.bestMoves) || 0)) };
        });
      }
      const daily = {};
      if (parsed.daily && typeof parsed.daily === 'object') {
        Object.keys(parsed.daily).forEach((key) => {
          const e = parsed.daily[key];
          if (/^\d{4}-\d{2}-\d{2}$/.test(key) && e && Number.isFinite(Number(e.bestTime))) daily[key] = { bestTime: Math.floor(Number(e.bestTime)), bestMoves: Math.max(0, Math.floor(Number(e.bestMoves) || 0)) };
        });
      }

      return {
        completed,
        lastLevel: Number.isInteger(parsed.lastLevel) ? clamp(parsed.lastLevel, 0, TOTAL_LEVELS - 1) : 0,
        sound: parsed.sound !== false,
        endless: Number.isInteger(parsed.endless) && parsed.endless >= 0 ? parsed.endless : 0,
        endlessBest,
        daily,
      };
    } catch (error) {
      return fallback;
    }
  }

  const save = loadSave();

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (error) {
      /* stockage indisponible (navigation privée, quota…) : la partie reste jouable */
    }
  }

  /* ---------- état de la partie ---------- */
  const state = {
    levelIndex: clamp(save.lastLevel, 0, TOTAL_LEVELS - 1),
    homeLevel: clamp(save.lastLevel, 0, TOTAL_LEVELS - 1),
    size: 5,
    palette: [],
    pairs: [],
    dotMap: new Map(),
    dotEls: [],
    paths: [],
    occupancy: new Map(),
    dragging: null,
    moves: 0,
    elapsed: 0,
    timerId: null,
    started: false,
    won: false,
    preview: false,
    hintTimer: null,
    hintClearTimer: null,
    winTimer: null,
    toastTimer: null,
    pointer: null,
    pointerId: null,
    cur: null,
    mode: 'story',
    hintsUsed: 0,
  };

  /* ---------- bouton Retour (Android) : chaque écran/fenêtre ouvert ajoute une entrée d'historique ---------- */
  const layers = [];
  let skipPop = 0;
  function pushLayer(closer) {
    layers.push(closer);
    try { window.history.pushState({ kf: layers.length }, ''); } catch (error) { /* ignore */ }
  }
  function dropLayer() {
    if (!layers.length) return;
    layers.pop();
    skipPop += 1;
    try { window.history.back(); } catch (error) { skipPop -= 1; }
  }
  window.addEventListener('popstate', () => {
    if (skipPop > 0) { skipPop -= 1; return; }
    const closer = layers.pop();
    if (closer) closer();
  });

  /* ---------- rendu du plateau ---------- */
  function centerOf(cell) {
    const n = state.size;
    return [
      ((cell % n) + 0.5) / n * 100,
      (Math.floor(cell / n) + 0.5) / n * 100,
    ];
  }

  function pathData(cells) {
    return cells.map((cell, index) => {
      const [x, y] = centerOf(cell);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    }).join(' ');
  }

  function createSvg(tag, attributes) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.keys(attributes).forEach((key) => node.setAttribute(key, String(attributes[key])));
    return node;
  }

  function buildBoard(level, chapter) {
    const n = chapter.size;
    const cell = 100 / n;

    els.solution.innerHTML = '';
    els.hintLayer.innerHTML = '';
    els.paths.innerHTML = '';
    els.dots.innerHTML = '';
    state.dotEls = [];

    // solution complète (aperçu)
    level.paths.forEach((cells, color) => {
      els.solution.appendChild(createSvg('path', {
        d: pathData(cells),
        stroke: chapter.palette[color],
        'stroke-width': (cell * 0.32).toFixed(2),
        class: 'solution-path',
      }));
    });

    // perles aux extrémités de chaque chemin
    state.pairs.forEach((pair, color) => {
      const bucket = [];
      pair.forEach((cell, endIndex) => {
        const [x, y] = centerOf(cell);
        const dot = document.createElement('div');
        dot.className = 'dot';
        dot.style.left = `${(x / 100 * 100).toFixed(3)}%`;
        dot.style.top = `${(y / 100 * 100).toFixed(3)}%`;
        dot.style.setProperty('--dot-color', chapter.palette[color]);
        dot.dataset.cell = String(cell);
        dot.dataset.color = String(color);
        dot.dataset.end = String(endIndex);
        dot.setAttribute('aria-hidden', 'true');
        els.dots.appendChild(dot);
        bucket.push(dot);
      });
      state.dotEls.push(bucket);
    });
  }

  function isComplete(color) {
    const path = state.paths[color];
    if (!path || path.length < 2) return false;
    const [a, b] = state.pairs[color];
    const first = path[0];
    const last = path[path.length - 1];
    return (first === a && last === b) || (first === b && last === a);
  }

  function countConnected() {
    let count = 0;
    for (let color = 0; color < state.pairs.length; color += 1) {
      if (isComplete(color)) count += 1;
    }
    return count;
  }

  function renderPaths() {
    const n = state.size;
    const cell = 100 / n;
    const width = Math.max(0.75, cell * 0.34);
    const shineWidth = Math.max(0.28, cell * 0.09);
    els.paths.innerHTML = '';

    const entries = [];
    state.paths.forEach((cells, color) => {
      if (cells && cells.length) entries.push({ cells, color });
    });
    // le tracé en cours passe au-dessus des autres
    entries.sort((a, b) => {
      const aActive = state.dragging && state.dragging.color === a.color ? 1 : 0;
      const bActive = state.dragging && state.dragging.color === b.color ? 1 : 0;
      return aActive - bActive;
    });

    entries.forEach(({ cells, color }) => {
      if (cells.length === 1) {
        const [x, y] = centerOf(cells[0]);
        els.paths.appendChild(createSvg('circle', {
          cx: x.toFixed(2), cy: y.toFixed(2), r: (width / 2).toFixed(2),
          fill: state.palette[color],
        }));
        return;
      }
      const d = pathData(cells);
      const active = state.dragging && state.dragging.color === color;
      const complete = isComplete(color);
      els.paths.appendChild(createSvg('path', {
        d,
        stroke: state.palette[color],
        'stroke-width': width.toFixed(2),
        class: `thread${complete ? ' complete' : ''}${active ? ' active' : ''}`,
      }));
      els.paths.appendChild(createSvg('path', {
        d,
        'stroke-width': shineWidth.toFixed(2),
        class: 'thread-shine',
      }));
    });
  }

  function render() {
    renderPaths();
    state.dotEls.forEach((bucket, color) => {
      const linked = isComplete(color);
      bucket.forEach((dot) => dot.classList.toggle('is-linked', linked));
    });
    updateStats();
  }

  function updateStats() {
    els.pairsStat.textContent = `${countConnected()}/${state.pairs.length}`;
    els.timeStat.textContent = formatTime(state.elapsed);
    els.movesStat.textContent = String(state.moves);
  }

  function setTip(message) {
    els.tip.textContent = message;
  }

  function defaultTip() {
    return `Relie les ${state.pairs.length} paires de perles sans croiser les fils, puis remplis toute la trame.`;
  }

  function colorName(color) {
    const hex = String(state.palette[color] || '').toLowerCase();
    return COLOR_NAMES[hex] || 'colorée';
  }

  function isFull() {
    return state.paths.every((_, color) => isComplete(color))
      && state.occupancy.size === state.size * state.size;
  }

  /* ---------- chrono ---------- */
  function startTimer() {
    if (state.started || state.won) return;
    state.started = true;
    state.timerId = window.setInterval(() => {
      if (state.won) return;
      state.elapsed += 1;
      updateStats();
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId !== null) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  /* ---------- son (WebAudio, sans fichier) ---------- */
  let audioCtx = null;

  function ensureAudio() {
    if (!save.sound) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) {
      try { audioCtx = new Ctx(); } catch (error) { return; }
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  }

  function beep(frequency, duration = 0.12, delay = 0, type = 'sine', volume = 0.04) {
    if (!save.sound) return;
    ensureAudio();
    if (!audioCtx) return;
    const start = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function playConnect() {
    beep(523.25, 0.1, 0, 'triangle', 0.035);
    beep(783.99, 0.14, 0.07, 'triangle', 0.03);
  }

  function playWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      beep(frequency, 0.22, index * 0.11, 'triangle', 0.035);
    });
  }

  function updateSoundUI() {
    document.body.classList.toggle('muted', !save.sound);
    [els.soundBtn, els.soundBtnGame, els.soundBtnSplash].forEach((button) => {
      if (!button) return;
      button.setAttribute('aria-pressed', String(save.sound));
      button.setAttribute('aria-label', save.sound ? 'Couper le son' : 'Activer le son');
    });
  }

  function toggleSound() {
    save.sound = !save.sound;
    persist();
    updateSoundUI();
    if (save.sound) {
      beep(659.25, 0.08, 0, 'sine', 0.035);
      beep(880, 0.1, 0.07, 'sine', 0.03);
    }
  }

  /* ---------- toast ---------- */
  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      els.toast.classList.remove('show');
    }, 2100);
  }

  /* ---------- logique du puzzle ---------- */
  function rebuildOccupancy() {
    state.occupancy.clear();
    state.paths.forEach((cells, color) => {
      if (!cells) return;
      cells.forEach((cell) => state.occupancy.set(cell, color));
    });
  }

  function isAdjacent(a, b) {
    const n = state.size;
    const ar = Math.floor(a / n);
    const ac = a % n;
    const br = Math.floor(b / n);
    const bc = b % n;
    return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
  }

  function otherEndpoint(color) {
    const [a, b] = state.pairs[color];
    const path = state.paths[color];
    return path && path[0] === a ? b : a;
  }

  function beginStroke(cell) {
    if (state.won) return false;

    const dotColor = state.dotMap.get(cell);
    if (dotColor !== undefined) {
      const existing = state.paths[dotColor];
      const keepTail = existing && !isComplete(dotColor) && existing[existing.length - 1] === cell;
      if (!keepTail) state.paths[dotColor] = [cell];
      state.dragging = { color: dotColor };
      state.moves += 1;
      startTimer();
      rebuildOccupancy();
      render();
      setTip(`Trace le fil ${colorName(dotColor)} jusqu’à sa perle jumelle.`);
      return true;
    }

    const color = state.occupancy.get(cell);
    if (color !== undefined) {
      const path = state.paths[color];
      const index = path ? path.indexOf(cell) : -1;
      if (index >= 0) {
        state.paths[color] = path.slice(0, index + 1);
        state.dragging = { color };
        state.moves += 1;
        startTimer();
        rebuildOccupancy();
        render();
        setTip('Reprends le fil depuis ce point.');
        return true;
      }
    }
    return false;
  }

  function afterPairComplete(color) {
    const connected = countConnected();
    if (connected >= state.pairs.length) {
      if (isFull()) {
        handleWin();
      } else {
        setTip('Toutes les paires sont reliées — mais la trame n’est pas encore pleine.');
      }
    } else {
      setTip(`Paire ${colorName(color)} reliée · ${connected}/${state.pairs.length}`);
    }
  }

  function tryStep(target) {
    if (!state.dragging) return false;
    const color = state.dragging.color;
    const path = state.paths[color];
    if (!path || !path.length) return false;
    const last = path[path.length - 1];
    if (target === last) return true;

    // revenir sur son propre tracé = effacer la boucle
    const ownIndex = path.indexOf(target);
    if (ownIndex !== -1) {
      state.paths[color] = path.slice(0, ownIndex + 1);
      rebuildOccupancy();
      render();
      return true;
    }

    if (!isAdjacent(last, target)) return false;

    const dotColor = state.dotMap.get(target);
    if (dotColor !== undefined && dotColor !== color) return false;

    const occupiedBy = state.occupancy.get(target);
    if (occupiedBy !== undefined && occupiedBy !== color) return false;

    path.push(target);
    rebuildOccupancy();

    const reachedEnd = dotColor === color && target === otherEndpoint(color) && path.length > 1;
    if (reachedEnd) {
      state.dragging = null;
      els.board.classList.remove('is-drawing');
      state.pointer = null;
      state.pointerId = null;
      playConnect();
      render();
      afterPairComplete(color);
      return true;
    }

    render();
    return true;
  }

  function moveToCell(target) {
    if (!state.dragging) return;
    const color = state.dragging.color;
    const path = state.paths[color];
    if (!path || !path.length) return;
    const last = path[path.length - 1];
    if (target === last) return;

    if (isAdjacent(last, target)) {
      tryStep(target);
      return;
    }

    // déplacement rapide en diagonale : passer par un coin adjacent
    const n = state.size;
    const lr = Math.floor(last / n);
    const lc = last % n;
    const tr = Math.floor(target / n);
    const tc = target % n;
    const corners = [lr * n + tc, tr * n + lc];
    for (const corner of corners) {
      if (corner === last || corner === target) continue;
      if (!isAdjacent(last, corner) || !isAdjacent(corner, target)) continue;
      if (tryStep(corner)) {
        if (state.dragging) tryStep(target);
        return;
      }
    }
  }

  function finishStroke() {
    if (state.dragging) {
      const color = state.dragging.color;
      const path = state.paths[color];
      if (path && path.length < 2) {
        state.paths[color] = null;
        rebuildOccupancy();
        render();
      }
    }
    state.dragging = null;
    state.pointer = null;
    state.pointerId = null;
    els.board.classList.remove('is-drawing');
    checkWin();
  }

  function checkWin() {
    if (state.won) return;
    const allConnected = state.pairs.every((_, color) => isComplete(color));
    if (!allConnected) return;
    if (!isFull()) {
      setTip('Toutes les paires sont reliées — mais la trame n’est pas encore pleine.');
      return;
    }
    handleWin();
  }

  /* ---------- pointeur ---------- */
  function cellFromPoint(clientX, clientY) {
    const rect = els.board.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
    const col = Math.min(state.size - 1, Math.floor(x * state.size));
    const row = Math.min(state.size - 1, Math.floor(y * state.size));
    return row * state.size + col;
  }

  function onPointerDown(event) {
    if (state.won) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const cell = cellFromPoint(event.clientX, event.clientY);
    if (cell === null) return;

    ensureAudio();
    if (!beginStroke(cell)) return;

    event.preventDefault();
    state.pointer = { x: event.clientX, y: event.clientY };
    state.pointerId = event.pointerId;
    try { els.board.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
    els.board.classList.add('is-drawing');
  }

  function onPointerMove(event) {
    if (!state.dragging || state.pointerId !== event.pointerId) return;
    const previous = state.pointer;
    if (!previous) return;
    event.preventDefault();

    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    const rect = els.board.getBoundingClientRect();
    const stepPx = Math.max(2, Math.min(rect.width, rect.height) / state.size * 0.18);
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / stepPx));

    for (let i = 1; i <= steps; i += 1) {
      if (!state.dragging) break;
      const x = previous.x + (dx * i) / steps;
      const y = previous.y + (dy * i) / steps;
      const cell = cellFromPoint(x, y);
      if (cell !== null) moveToCell(cell);
    }

    state.pointer = { x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (state.pointerId !== null && event && event.pointerId !== state.pointerId) return;
    finishStroke();
  }

  /* ---------- indices / aperçu ---------- */
  function clearHint() {
    window.clearTimeout(state.hintTimer);
    window.clearTimeout(state.hintClearTimer);
    state.hintTimer = null;
    state.hintClearTimer = null;
    els.hintLayer.classList.remove('visible');
    els.hintLayer.innerHTML = '';
  }

  function doHint() {
    if (state.won) return;
    state.hintsUsed += 1;
    updateAdTags();
    ensureAudio();
    if (save.sound) beep(440, 0.09, 0, 'sine', 0.03);

    const incomplete = [];
    state.paths.forEach((_, color) => {
      if (!isComplete(color)) incomplete.push(color);
    });

    let color;
    if (incomplete.length) {
      incomplete.sort((a, b) => {
        const lengthA = state.paths[a] ? state.paths[a].length : 0;
        const lengthB = state.paths[b] ? state.paths[b].length : 0;
        return lengthA - lengthB || a - b;
      });
      color = incomplete[0];
    } else {
      color = Math.floor(Math.random() * state.pairs.length);
    }

    const solution = state.cur.paths[color];
    const cell = 100 / state.size;

    clearHint();
    els.hintLayer.appendChild(createSvg('path', {
      d: pathData(solution),
      stroke: state.palette[color],
      'stroke-width': (cell * 0.5).toFixed(2),
      class: 'hint-path',
    }));
    els.hintLayer.appendChild(createSvg('path', {
      d: pathData(solution),
      stroke: '#ffffff',
      'stroke-width': Math.max(0.5, cell * 0.09).toFixed(2),
      class: 'hint-path',
    }));
    els.hintLayer.classList.add('visible');

    state.hintTimer = window.setTimeout(() => {
      els.hintLayer.classList.remove('visible');
      state.hintClearTimer = window.setTimeout(() => {
        els.hintLayer.innerHTML = '';
      }, 260);
    }, 2800);

    setTip(`Indice · la paire ${colorName(color)}.`);
  }

  function doTogglePreview() {
    if (state.won) return;
    state.preview = !state.preview;
    els.board.classList.toggle('show-solution', state.preview);
    els.previewBtn.setAttribute('aria-pressed', String(state.preview));
    updateAdTags();
    setTip(state.preview
      ? 'Aperçu de la solution — replace-le vite avant de tisser.'
      : defaultTip());
  }

  /* ---------- aides contre pub vidéo (jamais imposée ; sur le web, tout est gratuit) ---------- */
  let rewardGrant = null;
  const adsOn = () => !!(window.KfAds && window.KfAds.native);
  const hintNeedsAd = () => adsOn() && state.hintsUsed >= 1;
  const previewNeedsAd = () => adsOn() && !state.preview;

  function updateAdTags() {
    els.hintBtn.classList.toggle('needs-ad', hintNeedsAd());
    els.previewBtn.classList.toggle('needs-ad', previewNeedsAd());
  }

  function askReward(text, grant) {
    rewardGrant = grant;
    els.rewardText.textContent = text;
    if (!els.rewardDialog.open) els.rewardDialog.showModal();
  }

  function showHint() {
    if (state.won) return;
    if (hintNeedsAd()) askReward('Le premier indice de chaque niveau est offert. Pour le suivant, regarde une courte pub.', doHint);
    else doHint();
  }

  function togglePreview() {
    if (state.won) return;
    if (previewNeedsAd()) askReward('Regarde une courte pub pour voir la solution quelques instants.', doTogglePreview);
    else doTogglePreview();
  }

  /* ---------- chargement d’un niveau ---------- */
  function clearWinTimer() {
    if (state.winTimer !== null) {
      window.clearTimeout(state.winTimer);
      state.winTimer = null;
    }
  }

  const pad2 = (value) => String(value).padStart(2, '0');

  function storyCur(index) {
    const chapterIndex = chapterIndexFor(index);
    const chapter = CHAPTERS[chapterIndex];
    const level = LEVELS[index];
    return {
      mode: 'story', index, size: chapter.size, palette: chapter.palette.slice(), paths: level.paths,
      kicker: `CHAPITRE ${pad2(chapterIndex + 1)} · ${chapter.title.toUpperCase()}`,
      title: `Niveau ${index + 1} · ${level.name}`,
      winLabel: `${chapter.title} · Niveau ${index + 1} · ${level.name}`,
    };
  }

  const endlessSize = (k) => Math.min(9, 5 + Math.floor(k / 5));

  function endlessCur(k) {
    const n = endlessSize(k);
    const pairs = n - 1;
    const paths = GEN.make(n, pairs, 1000 + k * 31 + n, { longMin: 0.3 + Math.min(0.1, k * 0.004) });
    return {
      mode: 'endless', index: k, size: n, palette: ENDLESS_PALETTE.slice(0, pairs), paths,
      kicker: 'TISSAGE SANS FIN',
      title: `Niveau ${k + 1} · ${n}×${n}`,
      winLabel: `Sans fin · Niveau ${k + 1} · ${n}×${n}`,
    };
  }

  function dateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }
  const todayKey = () => dateKey(new Date());

  function dailyCur(key) {
    const day = new Date(`${key}T12:00:00`).getDay();
    const n = [6, 5, 5, 6, 7, 7, 8][day];
    const pairs = n - 1;
    const paths = GEN.make(n, pairs, Number(key.replace(/-/g, '')), { longMin: 0.34 });
    const label = key.split('-').reverse().join('/');
    return {
      mode: 'daily', index: 0, key, size: n, palette: ENDLESS_PALETTE.slice(0, pairs), paths,
      kicker: 'DÉFI DU JOUR',
      title: `Défi du ${label} · ${n}×${n}`,
      winLabel: `Défi du ${label} · ${n}×${n}`,
    };
  }

  function dailyStreak() {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    if (!save.daily[dateKey(date)]) date.setDate(date.getDate() - 1);
    let count = 0;
    while (save.daily[dateKey(date)]) {
      count += 1;
      date.setDate(date.getDate() - 1);
    }
    return count;
  }

  function closeLevelLayer() { if (els.levelDialog.open) els.levelDialog.close(); }
  function closeGameLayer() { leaveGame(); }

  function startLevel(cur) {
    clearWinTimer();
    stopTimer();
    clearHint();

    state.cur = cur;
    state.mode = cur.mode;
    state.levelIndex = cur.index;
    state.size = cur.size;
    state.palette = cur.palette.slice();
    state.pairs = cur.paths.map((cells) => [cells[0], cells[cells.length - 1]]);
    state.dotMap = new Map();
    state.pairs.forEach((pair, color) => {
      pair.forEach((cell) => state.dotMap.set(cell, color));
    });
    state.paths = state.pairs.map(() => null);
    state.occupancy = new Map();
    state.dragging = null;
    state.moves = 0;
    state.elapsed = 0;
    state.started = false;
    state.won = false;
    state.preview = false;
    state.hintsUsed = 0;
    state.pointer = null;
    state.pointerId = null;

    if (cur.mode === 'story') {
      save.lastLevel = cur.index;
      persist();
    }

    els.chapterKicker.textContent = cur.kicker;
    els.gameTitle.textContent = cur.title;
    els.board.style.setProperty('--n', String(cur.size));
    els.board.classList.remove('show-solution', 'is-drawing');
    els.previewBtn.setAttribute('aria-pressed', 'false');

    buildBoard(cur, cur);
    render();
    setTip(defaultTip());
    updateAdTags();

    const top = layers[layers.length - 1];
    if (top === closeLevelLayer) layers[layers.length - 1] = closeGameLayer;
    else if (top !== closeGameLayer) pushLayer(closeGameLayer);

    if (els.levelDialog.open) els.levelDialog.close();
    if (els.winDialog.open) els.winDialog.close();
    if (els.rewardDialog.open) els.rewardDialog.close();
    showScreen('game');
  }

  function loadLevel(index) {
    startLevel(storyCur(clamp(Number(index) || 0, 0, TOTAL_LEVELS - 1)));
  }
  function loadEndless(k) { startLevel(endlessCur(Math.max(0, Number(k) || 0))); }
  function loadDaily() { startLevel(dailyCur(todayKey())); }

  function resetLevel() {
    clearWinTimer();
    stopTimer();
    clearHint();

    state.paths = state.pairs.map(() => null);
    state.occupancy = new Map();
    state.dragging = null;
    state.moves = 0;
    state.elapsed = 0;
    state.started = false;
    state.won = false;
    state.preview = false;
    state.pointer = null;
    state.pointerId = null;

    els.board.classList.remove('show-solution', 'is-drawing');
    els.previewBtn.setAttribute('aria-pressed', 'false');
    render();
    setTip(defaultTip());
    updateAdTags();
    toast('Trame remise à zéro.');
  }

  /* ---------- victoire ---------- */
  function handleWin() {
    if (state.won) return;
    state.won = true;
    stopTimer();
    state.dragging = null;
    state.pointer = null;
    state.pointerId = null;
    els.board.classList.remove('is-drawing');
    if (window.KfAds) window.KfAds.levelFinished();

    const cur = state.cur;
    let isRecord = false;
    let bestTime = state.elapsed;
    let nextKind = 'home';
    let nextIndex = null;

    if (cur.mode === 'story') {
      const previous = save.completed[cur.index];
      isRecord = !previous || state.elapsed < previous.bestTime;
      const entry = previous
        ? { ...previous, plays: previous.plays + 1 }
        : { bestTime: state.elapsed, bestMoves: state.moves, plays: 1 };
      if (isRecord) {
        entry.bestTime = state.elapsed;
        entry.bestMoves = state.moves;
      }
      save.completed[cur.index] = entry;
      bestTime = entry.bestTime;
      nextIndex = cur.index + 1 < TOTAL_LEVELS ? cur.index + 1 : null;
      save.lastLevel = nextIndex !== null ? nextIndex : cur.index;
      nextKind = nextIndex !== null ? 'story' : 'home';
    } else if (cur.mode === 'endless') {
      const key = String(cur.size);
      const previous = save.endlessBest[key];
      isRecord = !previous || state.elapsed < previous.bestTime;
      if (isRecord) save.endlessBest[key] = { bestTime: state.elapsed, bestMoves: state.moves };
      bestTime = save.endlessBest[key].bestTime;
      if (cur.index >= save.endless) save.endless = cur.index + 1;
      nextKind = 'endless';
    } else {
      const previous = save.daily[cur.key];
      isRecord = !previous || state.elapsed < previous.bestTime;
      if (isRecord) save.daily[cur.key] = { bestTime: state.elapsed, bestMoves: state.moves };
      bestTime = save.daily[cur.key].bestTime;
      nextKind = 'home';
    }
    persist();

    renderHome();
    playWin();

    state.winTimer = window.setTimeout(() => {
      state.winTimer = null;
      els.winLevel.textContent = cur.winLabel;
      els.winTime.textContent = formatTime(state.elapsed);
      els.winMoves.textContent = String(state.moves);
      els.winBest.textContent = formatTime(bestTime);
      els.winRecord.hidden = !isRecord;
      els.nextBtn.dataset.kind = nextKind;
      els.nextBtn.dataset.next = nextIndex !== null ? String(nextIndex) : '';
      const label = nextKind === 'home'
        ? (cur.mode === 'daily' ? `Défi relevé · série ${dailyStreak()} jour${dailyStreak() > 1 ? 's' : ''}` : 'Retour aux chapitres')
        : 'Niveau suivant';
      els.nextBtn.innerHTML = nextKind === 'home'
        ? `${label} <svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg>`
        : `${label} <svg class="ico" aria-hidden="true"><use href="#i-arrow"></use></svg>`;

      if (els.winDialog.open) els.winDialog.close();
      els.winDialog.showModal();
      setTip('Trame complète. Le tissage est terminé.');
    }, 420);
  }

  /* ---------- accueil / chapitres ---------- */
  function renderHome() {
    const completedCount = Object.keys(save.completed).length;
    const allDone = completedCount === TOTAL_LEVELS;

    let resume = clamp(save.lastLevel, 0, TOTAL_LEVELS - 1);
    if (save.completed[resume]) {
      let candidate = resume + 1;
      while (candidate < TOTAL_LEVELS && save.completed[candidate]) candidate += 1;
      if (candidate < TOTAL_LEVELS) resume = candidate;
    }

    state.homeLevel = resume;

    const chapter = CHAPTERS[chapterIndexFor(resume)];
    const level = LEVELS[resume];
    els.resumeKicker.textContent = allDone
      ? 'TOUT EST TISSÉ'
      : completedCount > 0 ? 'REPRENDRE LA PARTIE' : 'COMMENCER L’AVENTURE';
    els.resumeTitle.textContent = `${chapter.title} · Niveau ${resume + 1}`;
    els.resumeSub.textContent = level.name;
    els.resumeBadge.textContent = `${resume + 1}/${TOTAL_LEVELS}`;
    els.resumeBtn.dataset.level = String(resume);

    els.chapters.innerHTML = '';
    CHAPTERS.forEach((item, chapterIndex) => {
      const start = chapterIndex * LEVELS_PER_CHAPTER;
      const end = Math.min(start + LEVELS_PER_CHAPTER, TOTAL_LEVELS);
      let done = 0;
      for (let i = start; i < end; i += 1) {
        if (save.completed[i]) done += 1;
      }
      const total = end - start;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'chapter-card';
      card.dataset.chapter = String(chapterIndex);
      card.style.setProperty('--accent', item.palette[0]);
      card.setAttribute('aria-label', `Chapitre ${chapterIndex + 1}, ${item.title} : ${done} niveau${done > 1 ? 'x' : ''} terminé${done > 1 ? 's' : ''} sur ${total}.`);
      card.innerHTML = `
        <span class="chapter-top">
          <span class="chapter-num">${String(chapterIndex + 1).padStart(2, '0')}</span>
          <span class="chapter-swatches" aria-hidden="true">${item.palette.map((hex) => `<i style="--c:${hex}"></i>`).join('')}</span>
        </span>
        <span class="chapter-name">${escapeHtml(item.title)}</span>
        <span class="chapter-sub">${escapeHtml(item.subtitle)}</span>
        <span class="chapter-progress">
          <span class="chapter-bar" aria-hidden="true"><i style="width:${(done / total) * 100}%"></i></span>
          <b>${done}/${total}</b>
        </span>`;
      els.chapters.appendChild(card);
    });
    updateModes();
  }

  function updateModes() {
    const done = !!save.daily[todayKey()];
    const streak = dailyStreak();
    els.dailyBtn.classList.toggle('is-done', done);
    els.dailyTitle.textContent = done ? 'Défi relevé !' : 'Un nouveau tissu chaque jour';
    els.dailySub.textContent = done
      ? `Série : ${streak} jour${streak > 1 ? 's' : ''} · rejouer`
      : (streak ? `Série : ${streak} jour${streak > 1 ? 's' : ''} — garde-la !` : 'Série : 0 jour');
    const n = endlessSize(save.endless);
    els.endlessTitle.textContent = `Niveau ${save.endless + 1}`;
    els.endlessSub.textContent = `${n}×${n} · jamais de fin`;
  }

  function openChapter(chapterIndex) {
    const chapter = CHAPTERS[chapterIndex];
    if (!chapter) return;
    const start = chapterIndex * LEVELS_PER_CHAPTER;
    const end = Math.min(start + LEVELS_PER_CHAPTER, TOTAL_LEVELS);

    els.dialogKicker.textContent = `CHAPITRE ${String(chapterIndex + 1).padStart(2, '0')}`;
    els.dialogTitle.textContent = chapter.title;
    els.dialogSubtitle.textContent = chapter.subtitle;
    els.levelGrid.innerHTML = '';

    let done = 0;
    for (let i = start; i < end; i += 1) {
      const level = LEVELS[i];
      const entry = save.completed[i];
      if (entry) done += 1;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = `level-cell${entry ? ' done' : ''}${i === state.homeLevel ? ' current' : ''}`;
      button.dataset.level = String(i);
      button.setAttribute('aria-label', `Niveau ${i + 1}, ${level.name}${entry ? `, terminé, record ${formatTime(entry.bestTime)}` : ''}`);
      button.innerHTML = `
        <span class="level-num">${String(i + 1).padStart(2, '0')}</span>
        <span class="level-name">${escapeHtml(level.name)}</span>
        ${entry ? `<span class="level-check" aria-hidden="true">✓</span><span class="level-best">${formatTime(entry.bestTime)}</span>` : ''}`;
      els.levelGrid.appendChild(button);
    }

    els.dialogNote.textContent = done > 0
      ? `${done}/${end - start} niveaux terminés · tous les niveaux du chapitre sont ouverts.`
      : 'Prototype : les 12 niveaux du chapitre sont ouverts.';

    if (els.levelDialog.open) els.levelDialog.close();
    pushLayer(closeLevelLayer);
    els.levelDialog.showModal();
  }

  function showScreen(name) {
    const game = name === 'game';
    els.screenSplash.hidden = name !== 'splash';
    els.screenHome.hidden = game || name === 'splash';
    els.screenGame.hidden = !game;
    window.scrollTo(0, 0);
  }

  function leaveGame() {
    clearWinTimer();
    stopTimer();
    clearHint();
    state.dragging = null;
    state.pointer = null;
    state.pointerId = null;
    els.board.classList.remove('is-drawing');
    if (els.levelDialog.open) els.levelDialog.close();
    if (els.winDialog.open) els.winDialog.close();
    if (els.rewardDialog.open) els.rewardDialog.close();
    showScreen('home');
    renderHome();
  }

  function goHome() {
    const top = layers[layers.length - 1];
    leaveGame();
    if (top === closeGameLayer) dropLayer();
  }

  /* ---------- écouteurs ---------- */
  els.resumeBtn.addEventListener('click', () => {
    ensureAudio();
    loadLevel(Number(els.resumeBtn.dataset.level) || 0);
  });

  els.chapters.addEventListener('click', (event) => {
    const card = event.target.closest('.chapter-card');
    if (card) openChapter(Number(card.dataset.chapter));
  });

  els.levelGrid.addEventListener('click', (event) => {
    const button = event.target.closest('.level-cell');
    if (!button) return;
    ensureAudio();
    loadLevel(Number(button.dataset.level));
  });

  els.closeDialog.addEventListener('click', () => els.levelDialog.close());
  els.levelDialog.addEventListener('click', (event) => {
    if (event.target === els.levelDialog) els.levelDialog.close();
  });

  els.backBtn.addEventListener('click', () => {
    if (state.won) {
      goHome();
    } else {
      goHome();
    }
  });

  els.soundBtn.addEventListener('click', toggleSound);
  els.soundBtnGame.addEventListener('click', toggleSound);
  els.soundBtnSplash.addEventListener('click', toggleSound);
  els.splashPlay.addEventListener('click', () => { ensureAudio(); showScreen('home'); });
  els.previewBtn.addEventListener('click', togglePreview);
  els.hintBtn.addEventListener('click', showHint);
  els.resetBtn.addEventListener('click', resetLevel);

  /* pub plein écran seulement ici, entre deux niveaux (jamais pendant une partie) */
  const gate = (action) => {
    if (window.KfAds) window.KfAds.maybeInterstitial(action);
    else action();
  };

  els.nextBtn.addEventListener('click', () => {
    const kind = els.nextBtn.dataset.kind;
    const next = els.nextBtn.dataset.next;
    gate(() => {
      els.winDialog.close();
      if (kind === 'story' && next) loadLevel(Number(next));
      else if (kind === 'endless') loadEndless(save.endless);
      else goHome();
    });
  });

  els.replayBtn.addEventListener('click', () => {
    gate(() => {
      els.winDialog.close();
      startLevel(state.cur);
    });
  });

  els.winHomeBtn.addEventListener('click', () => {
    gate(() => {
      els.winDialog.close();
      goHome();
    });
  });

  els.dailyBtn.addEventListener('click', () => { ensureAudio(); loadDaily(); });
  els.endlessBtn.addEventListener('click', () => { ensureAudio(); loadEndless(save.endless); });

  els.levelDialog.addEventListener('close', () => {
    if (layers[layers.length - 1] === closeLevelLayer) dropLayer();
  });

  els.rewardNo.addEventListener('click', () => { rewardGrant = null; els.rewardDialog.close(); });
  els.rewardYes.addEventListener('click', () => {
    const grant = rewardGrant;
    rewardGrant = null;
    els.rewardDialog.close();
    if (!grant || !window.KfAds) return;
    window.KfAds.showRewarded((ok, reason) => {
      if (ok) {
        grant();
      } else if (reason === 'unavailable') {
        toast('Pas de pub disponible : voici ton aide quand même !');
        grant();
      } else {
        toast('Regarde la pub jusqu’au bout pour recevoir l’aide.');
      }
    });
  });

  els.winDialog.addEventListener('click', (event) => {
    if (event.target === els.winDialog) els.winDialog.close();
  });

  els.board.addEventListener('pointerdown', onPointerDown);
  els.board.addEventListener('pointermove', onPointerMove);
  els.board.addEventListener('pointerup', onPointerUp);
  els.board.addEventListener('pointercancel', onPointerUp);
  els.board.addEventListener('lostpointercapture', () => {
    if (state.dragging) finishStroke();
  });
  els.board.addEventListener('contextmenu', (event) => event.preventDefault());

  // si le joueur quitte l’onglet, on fige simplement les animations
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.dragging) finishStroke();
  });

  /* ---------- service worker (PWA hors-ligne) ---------- */
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 && !window.Capacitor) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  /* ---------- démarrage ---------- */
  /* dessin animé de la page d'accueil : le vrai niveau 1, tissé sous les yeux du joueur */
  function drawSplash() {
    const level = LEVELS[0];
    const palette = CHAPTERS[0].palette;
    const n = CHAPTERS[0].size;
    const pt = (cell) => [((cell % n) + 0.5) / n * 100, (Math.floor(cell / n) + 0.5) / n * 100];
    els.splashArt.innerHTML = '';
    level.paths.forEach((cells, color) => {
      const delay = 0.35 + color * 0.4;
      const d = cells.map((cell, i) => `${i ? 'L' : 'M'}${pt(cell)[0].toFixed(1)} ${pt(cell)[1].toFixed(1)}`).join(' ');
      const thread = createSvg('path', { d, stroke: palette[color], 'stroke-width': 7, pathLength: 1, class: 'splash-thread' });
      thread.style.animationDelay = `${delay}s`;
      els.splashArt.appendChild(thread);
      [cells[0], cells[cells.length - 1]].forEach((cell, e) => {
        const [x, y] = pt(cell);
        const pearl = createSvg('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 5.4, fill: palette[color], stroke: '#0b0512', 'stroke-width': 1.4, class: 'splash-pearl' });
        pearl.style.animationDelay = `${e ? delay + 0.9 : delay - 0.2}s`;
        els.splashArt.appendChild(pearl);
      });
    });
    const started = Object.keys(save.completed).length > 0 || save.endless > 0;
    els.splashPlayLabel.textContent = started ? 'Continuer' : 'Commencer';
  }

  updateSoundUI();
  drawSplash();
  renderHome();
  showScreen('splash');
})();

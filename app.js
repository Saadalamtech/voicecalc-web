/* ============================================================
   VoiceCalc — app.js
   ============================================================ */

'use strict';

/* ── State ─────────────────────────────────────────────────── */
const state = {
  current:        '0',
  expression:     '',
  justEvaluated:  false,
  mode:           'sequential',   // 'sequential' | 'oncomplete'
  theme:          'dark',
  listening:      false,
};

/* ── DOM Refs ──────────────────────────────────────────────── */
const resultEl      = document.getElementById('result');
const expressionEl  = document.getElementById('expression');
const transcriptEl  = document.getElementById('transcript');
const micBtn        = document.getElementById('micBtn');
const waveform      = document.getElementById('waveform');
const voiceStatus   = document.getElementById('voiceStatus');
const voiceHint     = document.getElementById('voiceHint');
const modeSeqBtn    = document.getElementById('modeSeq');
const modeDoneBtn   = document.getElementById('modeDone');
const modeIndicator = document.getElementById('modeIndicator');
const themeToggle   = document.getElementById('themeToggle');
const noSpeechEl    = document.getElementById('noSpeech');

/* ── Render ────────────────────────────────────────────────── */
function render(pop = false) {
  resultEl.textContent    = state.current;
  expressionEl.textContent = state.expression;

  if (pop) {
    resultEl.classList.remove('pop');
    void resultEl.offsetWidth;          // force reflow to restart animation
    resultEl.classList.add('pop');
  }
}

/* ── Math ──────────────────────────────────────────────────── */
/**
 * Safely evaluate an arithmetic expression string.
 * Returns the result as a string, or null on syntax error.
 */
function evaluate(expr) {
  const clean = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-');

  try {
    // eslint-disable-next-line no-new-func
    const result = Function('"use strict"; return (' + clean + ')')();
    if (!isFinite(result)) return 'Error';
    return parseFloat(result.toFixed(10)).toString();
  } catch (_) {
    return null;
  }
}

/* ── Calculator Input ──────────────────────────────────────── */
function calcInput(action, value = '') {
  switch (action) {

    case 'clear':
      state.current       = '0';
      state.expression    = '';
      state.justEvaluated = false;
      resultEl.classList.remove('error');
      break;

    case 'backspace':
      state.current = state.current.length > 1
        ? state.current.slice(0, -1)
        : '0';
      break;

    case 'digit':
      if (state.justEvaluated) {
        state.current       = value;
        state.expression    = '';
        state.justEvaluated = false;
      } else {
        state.current = state.current === '0'
          ? value
          : state.current + value;
      }
      // Live preview in sequential mode
      if (state.mode === 'sequential' && state.expression) {
        evaluate(state.expression + state.current); // no-op; validity check
      }
      break;

    case 'dot':
      if (!state.current.includes('.')) state.current += '.';
      break;

    case 'percent': {
      const n = parseFloat(state.current);
      if (!isNaN(n)) state.current = (n / 100).toString();
      break;
    }

    case 'op':
      state.expression    = (state.expression || '') + state.current + ' ' + value + ' ';
      state.current       = '0';
      state.justEvaluated = false;
      break;

    case 'equals': {
      if (!state.expression) return;
      const full = state.expression + state.current;
      const res  = evaluate(full);
      if (res !== null) {
        state.expression    = full + ' =';
        state.current       = res;
        state.justEvaluated = true;
        resultEl.classList.remove('error');
        render(true);
        return;                          // early return — render already called
      } else {
        state.current = 'Error';
        resultEl.classList.add('error');
      }
      break;
    }

    default:
      break;
  }

  render(action === 'equals');
}

/* ── Button Click Listeners ────────────────────────────────── */
document.querySelectorAll('.btn').forEach(btn => {
  btn.addEventListener('click', () => {
    calcInput(btn.dataset.action, btn.dataset.value || '');
  });
});

/* ── Theme Toggle ──────────────────────────────────────────── */
themeToggle.addEventListener('click', () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = state.theme;
});

/* ── Calculation Mode Chips ────────────────────────────────── */
modeSeqBtn.addEventListener('click', () => {
  state.mode = 'sequential';
  modeSeqBtn.classList.add('active');
  modeDoneBtn.classList.remove('active');
  modeIndicator.textContent = 'Sequential';
});

modeDoneBtn.addEventListener('click', () => {
  state.mode = 'oncomplete';
  modeDoneBtn.classList.add('active');
  modeSeqBtn.classList.remove('active');
  modeIndicator.textContent = 'On Complete';
});

/* ── Keyboard Support ──────────────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.key >= '0' && e.key <= '9')            calcInput('digit', e.key);
  else if (e.key === '.')                       calcInput('dot');
  else if (e.key === '+')                       calcInput('op', '+');
  else if (e.key === '-')                       calcInput('op', '−');
  else if (e.key === '*')                       calcInput('op', '×');
  else if (e.key === '/') { e.preventDefault(); calcInput('op', '÷'); }
  else if (e.key === 'Enter' || e.key === '=')  calcInput('equals');
  else if (e.key === 'Backspace')               calcInput('backspace');
  else if (e.key === 'Escape')                  calcInput('clear');
  else if (e.key === '%')                       calcInput('percent');
});

/* ══════════════════════════════════════════════════════════════
   SPEECH RECOGNITION
   ══════════════════════════════════════════════════════════════ */

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

/* ── Number word map ───────────────────────────────────────── */
const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4,
  five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30,
  forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, thousand: 1_000,
  million: 1_000_000,
};

/**
 * Convert an English number phrase (e.g. "twenty five") to a number.
 * Falls back to parseFloat for digit strings.
 */
function wordsToNumber(words) {
  const direct = parseFloat(words);
  if (!isNaN(direct)) return direct;

  const tokens = words.toLowerCase().trim().split(/\s+/);
  let total = 0, current = 0;

  for (const t of tokens) {
    const v = NUMBER_WORDS[t];
    if (v === undefined) continue;
    if (v === 100) {
      current = current === 0 ? 100 : current * 100;
    } else if (v >= 1_000) {
      total  += (current || 1) * v;
      current = 0;
    } else {
      current += v;
    }
  }

  total += current;
  return total || NaN;
}

/**
 * Parse a free-form voice string into a calculator expression.
 * Returns { expr: string, hasTrigger: boolean }
 */
function parseVoiceInput(text) {
  let t = text.toLowerCase().trim();

  // ── Replace multi-word operator phrases ──────────────────
  const MULTI_OPS = [
    ['multiplied by', '×'],
    ['divided by',    '÷'],
    ['take away',     '−'],
    ['plus',          '+'],
    [' add ',         '+'],
    [' minus ',       '−'],
    [' times ',       '×'],
    [' into ',        '×'],
  ];
  for (const [word, sym] of MULTI_OPS) {
    t = t.replace(new RegExp(word, 'gi'), ` ${sym} `);
  }

  // ── Detect "calculate / equals / result" trigger words ───
  const TRIGGER_RE = /\b(equals|calculate|result|answer|solve)\b/i;
  const hasTrigger = TRIGGER_RE.test(t);
  if (hasTrigger) t = t.replace(TRIGGER_RE, '=');

  // ── Tokenise and build expression ────────────────────────
  const SYM_OPS  = ['+', '−', '×', '÷', '=', '%'];
  const parts    = t.split(/\s+/);
  let   expr     = '';
  let   numBuf   = [];

  function flushBuf() {
    if (!numBuf.length) return;
    const joined = numBuf.join(' ');
    const n      = wordsToNumber(joined);
    if (!isNaN(n)) expr += n;
    else {
      const d = parseFloat(joined);
      if (!isNaN(d)) expr += d;
    }
    numBuf = [];
  }

  for (const p of parts) {
    if (SYM_OPS.includes(p)) {
      flushBuf();
      expr += ` ${p} `;
    } else if (!isNaN(parseFloat(p))) {
      flushBuf();
      expr += parseFloat(p);
    } else if (NUMBER_WORDS[p] !== undefined) {
      numBuf.push(p);
    }
    // unknown words (e.g. "what", "is", "please") are silently ignored
  }
  flushBuf();

  return { expr: expr.trim(), hasTrigger };
}

/**
 * Apply a parsed voice expression to the calculator state.
 * @param {string}  expr           - e.g. "12 + 5"
 * @param {boolean} forceEvaluate  - compute result immediately
 */
function applyVoiceExpr(expr, forceEvaluate) {
  const match = expr.match(/^(.+?)\s*([+−×÷])\s*(.*)$/);

  if (match) {
    const left  = match[1].trim();
    const op    = match[2];
    const right = match[3].trim();

    state.expression = `${left} ${op} `;
    state.current    = right || '0';

    if (right && (forceEvaluate || state.mode === 'sequential')) {
      const res = evaluate(state.expression + state.current);
      if (res !== null) {
        if (state.mode === 'sequential') {
          resultEl.style.opacity = '0.75';
          state.current = res;
        } else if (forceEvaluate) {
          state.expression    = state.expression + state.current + ' =';
          state.current       = res;
          state.justEvaluated = true;
          resultEl.style.opacity = '1';
          render(true);
          return;
        }
      }
    }
  } else {
    // Single number spoken
    const n = parseFloat(expr);
    if (!isNaN(n)) state.current = expr;
  }

  resultEl.style.opacity = '1';
  render();
}

/* ── Wire up Speech Recognition ────────────────────────────── */
if (SpeechRecognition) {
  recognition                  = new SpeechRecognition();
  recognition.continuous       = true;
  recognition.interimResults   = true;
  recognition.lang             = 'en-US';

  /* Start */
  recognition.onstart = () => {
    state.listening = true;
    micBtn.classList.add('active');
    waveform.classList.add('visible');
    voiceStatus.textContent = 'Listening…';
    voiceHint.textContent   = state.mode === 'sequential'
      ? 'Speak your expression live'
      : 'Speak expression, then say "equals"';
    transcriptEl.innerHTML  =
      '<span class="listening-dot"></span><span id="tspan"></span>';
  };

  /* Result */
  recognition.onresult = e => {
    let interim = '';
    let final   = '';

    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) final   += t;
      else                       interim += t;
    }

    const display = final || interim;
    const tspan   = document.getElementById('tspan');
    if (tspan) tspan.textContent = display;

    const { expr, hasTrigger } = parseVoiceInput(display);
    if (!expr) return;

    if (state.mode === 'sequential') {
      applyVoiceExpr(expr, false);
    } else {
      // oncomplete: only compute when trigger word heard in a final result
      if (hasTrigger && final) {
        applyVoiceExpr(expr, true);
      } else if (final) {
        applyVoiceExpr(expr, false);
      }
    }
  };

  /* Auto-restart so listening stays continuous */
  recognition.onend = () => {
    if (state.listening) {
      try { recognition.start(); } catch (_) { /* already started */ }
    }
  };

  /* Error handling */
  recognition.onerror = e => {
    if (e.error === 'not-allowed') {
      voiceStatus.textContent = 'Mic blocked';
      voiceHint.textContent   = 'Allow microphone access in browser settings';
      state.listening = false;
      micBtn.classList.remove('active');
      waveform.classList.remove('visible');
    }
  };

  /* Toggle mic on click */
  micBtn.addEventListener('click', () => {
    if (!state.listening) {
      state.listening = true;
      try { recognition.start(); } catch (_) { /* already running */ }
    } else {
      state.listening = false;
      recognition.stop();
      micBtn.classList.remove('active');
      waveform.classList.remove('visible');
      voiceStatus.textContent = 'Ready';
      voiceHint.textContent   = 'Say: "twelve plus five" or "100 divided by 4"';
      transcriptEl.textContent = '';
    }
  });

} else {
  /* Browser does not support Web Speech API */
  noSpeechEl.style.display = 'block';
  micBtn.disabled          = true;
  micBtn.style.opacity     = '0.4';
  micBtn.style.cursor      = 'not-allowed';
}

/* ── Init ──────────────────────────────────────────────────── */
render();

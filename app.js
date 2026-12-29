/* Nomogram Finder — Zero-Dependency Offline Radiology Workstation
 * Pure static JS: no eval, no new Function, no external CDN dependencies.
 */
'use strict';

(() => {
  /* ---------------- Constants & Config ---------------- */
  const DATA_URL = './data/nomograms.json';
  const META_URL = './data/meta.json';
  const LS_PINNED = 'nomohub.pinned.v1';
  const LS_RECENT = 'nomohub.recent.v1';
  const LS_THEME = 'nomohub.theme.v1';
  const LS_BOOST = 'nomohub.indianBoost.v1';
  const MAX_RECENT = 10;

  const SYNONYM_GROUPS = [
    ['afi', 'amniotic fluid index', 'amniotic fluid', 'liquor', 'sdp', 'dvp', 'mvp', 'oligohydramnios', 'polyhydramnios', 'single deepest pocket'],
    ['cpr', 'cerebroplacental ratio', 'cerebro placental', 'mca ua ratio', 'brain sparing'],
    ['ucr', 'cu ratio', 'umbilicocerebral ratio', 'ua mca ratio'],
    ['nbl', 'nb', 'nasal bone', 'nasal bone length', 'absent nasal bone', 'hypoplastic nasal bone'],
    ['nf', 'nuchal fold', 'nuchal fold thickness'],
    ['nt', 'nuchal translucency', 'first trimester screening'],
    ['it', 'intracranial translucency', 'fourth ventricle', '4th ventricle', 'spina bifida'],
    ['bs/bsob', 'bsob', 'bs', 'brainstem', 'brainstem occipital bone', 'posterior fossa 11-14'],
    ['mca psv', 'mcaps', 'psv', 'anemia', 'anaemia', 'fetal anemia', 'middle cerebral artery peak systolic velocity', 'mari', 'mom'],
    ['mca', 'mca pi', 'middle cerebral artery'],
    ['uta', 'utapi', 'uterine', 'uterine artery', 'notching', 'preeclampsia', 'pre-eclampsia', 'eclampsia', 'aspre'],
    ['ua', 'uapi', 'umbilical artery', 'aedf', 'redf', 's/d ratio'],
    ['dv', 'dv pi', 'ductus venosus', 'a-wave', 'absent a wave'],
    ['aoi', 'aortic isthmus'],
    ['mpi', 'tei', 'mod-mpi', 'myocardial performance index'],
    ['tcd', 'transcerebellar', 'transcerebellar diameter', 'cerebellum', 'cerebellar'],
    ['cm', 'cisterna magna', 'mega cisterna magna', 'blake'],
    ['csp', 'cavum septi pellucidi', 'cavum septum pellucidum'],
    ['lv', 'atria', 'atrium', 'lateral ventricle', 'ventriculomegaly', 'vm'],
    ['cc', 'corpus callosum', 'acc', 'pacc'],
    ['lhr', 'o/e lhr', 'oelhr', 'lung head ratio', 'cdh', 'diaphragmatic hernia'],
    ['cvr', 'cpam volume ratio', 'cpam', 'ccam', 'lung mass'],
    ['efw', 'estimated fetal weight', 'fetal weight', 'hadlock', 'shepard', 'sga', 'lga', 'fgr', 'iugr'],
    ['ga', 'edd', 'lmp', 'crl', 'dating', 'crown rump length', 'robinson', 'gs', 'msd', 'mean sac diameter', 'yolk sac', 'ys'],
    ['bpd', 'biparietal diameter'],
    ['hc', 'head circumference'],
    ['ac', 'abdominal circumference'],
    ['fl', 'femur length', 'femur'],
    ['hl', 'humerus length', 'humerus'],
    ['foot', 'foot length', 'fl/foot', 'femur foot ratio'],
    ['clavicle', 'clavicular length'],
    ['utd', 'apd', 'appd', 'rpd', 'renal pelvis', 'pyelectasis', 'hydronephrosis', 'urinary tract dilation', 'kidney', 'renal'],
    ['orads', 'o-rads', 'ovarian', 'adnexal', 'cyst'],
    ['iota', 'simple rules', 'adnex'],
    ['musa', 'adenomyosis'],
    ['sru', 'early pregnancy failure', 'miscarriage', 'nonviable'],
    ['samrakshan', 'iria', 'indian'],
    ['sfm', 'society of fetal medicine', 'neurocon', 'fetalneurocon'],
    ['ig21', 'intergrowth', 'intergrowth-21st', 'intergrowth 21', 'nagpur'],
    ['cl', 'cervix', 'cervical', 'cervical length', 'short cervix', 'preterm'],
    ['twin', 'twins', 'mcda', 'dcda', 'monochorionic', 'dichorionic', 'ttts', 'taps', 'quintero', 'sfgr', 'discordance', 'multiple gestation'],
    ['ctr', 'ctar', 'cardiothoracic', 'cardiothoracic ratio', 'heart area'],
    ['fhr', 'fetal heart rate', 'bradycardia', 'tachycardia'],
    ['et', 'emt', 'endometrium', 'endometrial thickness', 'postmenopausal'],
    ['afc', 'antral follicle', 'ovary', 'ovarian volume', 'pcos'],
    ['iod', 'bod', 'orbit', 'ocular', 'interorbital', 'binocular'],
    ['ear', 'ear length', 'pinna'],
    ['placenta', 'placental thickness', 'placenta previa', 'pas', 'accreta'],
    ['uci', 'coiling', 'umbilical cord coiling index'],
    ['thymus', 'thyroid', 'liver', 'spleen', 'stomach', 'bowel', 'adrenal', 'gallbladder'],
  ];

  // Build quick map token -> expanded phrase tokens
  const SYNONYM_MAP = new Map();
  for (const group of SYNONYM_GROUPS) {
    const normGroup = group.map(normalizeStr).filter(Boolean);
    for (const term of normGroup) {
      if (!SYNONYM_MAP.has(term)) SYNONYM_MAP.set(term, new Set());
      const bucket = SYNONYM_MAP.get(term);
      for (const peer of normGroup) {
        if (peer !== term) bucket.add(peer);
      }
    }
  }

  /* ---------------- Safe HTML & URL Helpers ---------------- */
  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const u = new URL(trimmed);
        if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
      } catch {
        return null;
      }
    }
    return null;
  }

  function normalizeStr(s) {
    return String(s ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9/.\-+ ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenize(s) {
    return normalizeStr(s)
      .split(/[\s/,]+/)
      .filter((t) => t.length > 0);
  }

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function toNum(v) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string') {
      const cleaned = v.trim().replace(/,/g, '');
      if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) {
        const n = Number(cleaned);
        return Number.isFinite(n) ? n : null;
      }
    }
    return null;
  }

  function fmtNum(v, decimals) {
    if (!isFiniteNum(v)) return '—';
    if (typeof decimals === 'number') return v.toFixed(decimals);
    const abs = Math.abs(v);
    if (abs >= 100) return v.toFixed(1).replace(/\.0$/, '');
    if (abs >= 10) return v.toFixed(2).replace(/\.?0+$/, '');
    if (abs >= 1) return v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    return v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  }

  /* ---------------- Safe Recursive-Descent Math Evaluator ---------------- */
  const SAFE_FUNCS = {
    exp: Math.exp,
    log: Math.log,
    ln: Math.log,
    log10: Math.log10,
    sqrt: Math.sqrt,
    pow: Math.pow,
    abs: Math.abs,
    min: Math.min,
    max: Math.max,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    cbrt: Math.cbrt,
    sign: Math.sign,
    trunc: Math.trunc,
  };
  const SAFE_CONSTS = {
    PI: Math.PI,
    E: Math.E,
    LN2: Math.LN2,
    LN10: Math.LN10,
  };

  function tokenizeExpr(expr) {
    const tokens = [];
    let i = 0;
    const len = expr.length;
    while (i < len) {
      const ch = expr[i];
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }
      // Numbers (including scientific notation)
      if (/\d/.test(ch) || (ch === '.' && i + 1 < len && /\d/.test(expr[i + 1]))) {
        let j = i;
        while (j < len && /[\d.]/.test(expr[j])) j += 1;
        if (j < len && (expr[j] === 'e' || expr[j] === 'E')) {
          j += 1;
          if (j < len && (expr[j] === '+' || expr[j] === '-')) j += 1;
          while (j < len && /\d/.test(expr[j])) j += 1;
        }
        const n = Number(expr.slice(i, j));
        if (!Number.isFinite(n)) throw new Error('Invalid number literal');
        tokens.push({ t: 'num', v: n });
        i = j;
        continue;
      }
      // Identifiers
      if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < len && /[A-Za-z0-9_.]/.test(expr[j])) j += 1;
        tokens.push({ t: 'id', v: expr.slice(i, j) });
        i = j;
        continue;
      }
      // Multi-char operators
      const three = expr.slice(i, i + 3);
      if (three === '===' || three === '!==') {
        tokens.push({ t: 'op', v: three });
        i += 3;
        continue;
      }
      const two = expr.slice(i, i + 2);
      if (['**', '<=', '>=', '==', '!=', '&&', '||'].includes(two)) {
        tokens.push({ t: 'op', v: two });
        i += 2;
        continue;
      }
      if ('+-*/%<>!?:(),'.includes(ch)) {
        tokens.push({ t: 'op', v: ch });
        i += 1;
        continue;
      }
      throw new Error(`Disallowed character '${ch}'`);
    }
    return tokens;
  }

  function extractFormulaVars(expr) {
    try {
      const tokens = tokenizeExpr(expr);
      const vars = [];
      for (let i = 0; i < tokens.length; i += 1) {
        const tok = tokens[i];
        if (tok.t !== 'id') continue;
        if (tok.v.startsWith('Math.')) continue;
        if (Object.prototype.hasOwnProperty.call(SAFE_CONSTS, tok.v)) continue;
        if (i + 1 < tokens.length && tokens[i + 1].t === 'op' && tokens[i + 1].v === '(') continue;
        if (!vars.includes(tok.v)) vars.push(tok.v);
      }
      return vars;
    } catch {
      return [];
    }
  }

  function safeEvalMath(expr, scope) {
    if (typeof expr !== 'string' || !expr.trim() || expr.length > 600) {
      throw new Error('Empty or oversized formula');
    }
    const tokens = tokenizeExpr(expr);
    let pos = 0;
    const peek = () => tokens[pos] || null;
    const consume = () => tokens[pos++];

    const lookupVar = (name) => {
      if (Object.prototype.hasOwnProperty.call(scope, name)) return Number(scope[name]);
      const lower = name.toLowerCase();
      for (const k of Object.keys(scope)) {
        if (k.toLowerCase() === lower) return Number(scope[k]);
      }
      if (Object.prototype.hasOwnProperty.call(SAFE_CONSTS, name)) return SAFE_CONSTS[name];
      if (name.startsWith('Math.')) {
        const m = name.slice(5);
        if (Object.prototype.hasOwnProperty.call(SAFE_CONSTS, m)) return SAFE_CONSTS[m];
      }
      throw new Error(`Missing variable '${name}'`);
    };

    function parseTernary() {
      const cond = parseOr();
      if (peek() && peek().t === 'op' && peek().v === '?') {
        consume();
        const tBranch = parseTernary();
        if (!peek() || peek().v !== ':') throw new Error("Expected ':' in ternary");
        consume();
        const fBranch = parseTernary();
        return cond ? tBranch : fBranch;
      }
      return cond;
    }

    function parseOr() {
      let left = parseAnd();
      while (peek() && peek().t === 'op' && peek().v === '||') {
        consume();
        const right = parseAnd();
        left = left || right;
      }
      return left;
    }

    function parseAnd() {
      let left = parseEq();
      while (peek() && peek().t === 'op' && peek().v === '&&') {
        consume();
        const right = parseEq();
        left = left && right;
      }
      return left;
    }

    function parseEq() {
      let left = parseRel();
      while (peek() && peek().t === 'op' && ['==', '===', '!=', '!=='].includes(peek().v)) {
        const op = consume().v;
        const right = parseRel();
        if (op === '==' || op === '===') left = left === right;
        else left = left !== right;
      }
      return left;
    }

    function parseRel() {
      let left = parseAdd();
      while (peek() && peek().t === 'op' && ['<', '<=', '>', '>='].includes(peek().v)) {
        const op = consume().v;
        const right = parseAdd();
        if (op === '<') left = left < right;
        else if (op === '<=') left = left <= right;
        else if (op === '>') left = left > right;
        else left = left >= right;
      }
      return left;
    }

    function parseAdd() {
      let left = parseMul();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = consume().v;
        const right = parseMul();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseMul() {
      let left = parsePow();
      while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/' || peek().v === '%')) {
        const op = consume().v;
        const right = parsePow();
        left = op === '*' ? left * right : op === '/' ? left / right : left % right;
      }
      return left;
    }

    function parsePow() {
      const base = parseUnary();
      if (peek() && peek().t === 'op' && peek().v === '**') {
        consume();
        const exp = parsePow(); // right-associative
        return Math.pow(base, exp);
      }
      return base;
    }

    function parseUnary() {
      const tok = peek();
      if (tok && tok.t === 'op' && (tok.v === '+' || tok.v === '-' || tok.v === '!')) {
        consume();
        const v = parseUnary();
        if (tok.v === '-') return -v;
        if (tok.v === '!') return !v;
        return +v;
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression');
      if (tok.t === 'num') {
        consume();
        return tok.v;
      }
      if (tok.t === 'op' && tok.v === '(') {
        consume();
        const v = parseTernary();
        if (!peek() || peek().v !== ')') throw new Error("Expected ')'");
        consume();
        return v;
      }
      if (tok.t === 'id') {
        consume();
        if (peek() && peek().t === 'op' && peek().v === '(') {
          consume();
          const args = [];
          if (!(peek() && peek().t === 'op' && peek().v === ')')) {
            args.push(parseTernary());
            while (peek() && peek().t === 'op' && peek().v === ',') {
              consume();
              args.push(parseTernary());
            }
          }
          if (!peek() || peek().v !== ')') throw new Error("Expected ')' after arguments");
          consume();
          const fnName = tok.v.startsWith('Math.') ? tok.v.slice(5) : tok.v;
          if (!Object.prototype.hasOwnProperty.call(SAFE_FUNCS, fnName)) {
            throw new Error(`Disallowed function '${tok.v}'`);
          }
          return SAFE_FUNCS[fnName](...args);
        }
        return lookupVar(tok.v);
      }
      throw new Error(`Unexpected token '${tok.v}'`);
    }

    const result = parseTernary();
    if (pos !== tokens.length) throw new Error('Unexpected trailing token');
    if (typeof result === 'boolean') return result ? 1 : 0;
    if (typeof result !== 'number' || !Number.isFinite(result)) {
      throw new Error('Result is not finite');
    }
    return result;
  }

  /* ---------------- Statistical Helpers ---------------- */
  // Abramowitz & Stegun 7.1.26 error function approximation (max err < 1.5e-7)
  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    const ax = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * ax);
    const y =
      1 -
      (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
        t) *
        Math.exp(-ax * ax);
    return sign * y;
  }

  function normCDF(z) {
    return 0.5 * (1 + erf(z / Math.SQRT2));
  }

  // Acklam's rational approximation for inverse standard normal CDF
  function normInv(p) {
    if (p <= 0 || p >= 1) return NaN;
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
    const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    const pLow = 0.02425;
    const pHigh = 1 - pLow;
    if (p < pLow) {
      const q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= pHigh) {
      const q = p - 0.5;
      const r = q * q;
      return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  /* ---------------- Bounded Edit Distance (Typo Tolerance) ---------------- */
  function boundedDistance(a, b, maxDist) {
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > maxDist) return maxDist + 1;
    let prev = new Array(lb + 1);
    let curr = new Array(lb + 1);
    for (let j = 0; j <= lb; j += 1) prev[j] = j;
    for (let i = 1; i <= la; i += 1) {
      curr[0] = i;
      let rowMin = curr[0];
      for (let j = 1; j <= lb; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        curr[j] = val;
        if (val < rowMin) rowMin = val;
      }
      if (rowMin > maxDist) return maxDist + 1;
      [prev, curr] = [curr, prev];
    }
    return prev[lb];
  }

  /* ---------------- App State ---------------- */
  const state = {
    nomograms: [],
    indexed: [],
    meta: null,
    results: [],
    selectedId: null,
    indianBoost: readStorage(LS_BOOST, true),
    filters: {
      query: '',
      category: 'all',
      trimester: 'all',
      population: 'all',
      dataType: 'all',
      source: 'all',
    },
    pinned: readStorage(LS_PINNED, []),
    recent: readStorage(LS_RECENT, []),
    lookupX: null,
    lookupVal: null,
    activeCalcTab: 'edd',
    toastTimer: null,
    loadError: null,
    lastListScrollY: 0,
    lastFocusedBeforeModal: null,
    chartExpanded: false,
    tableExpanded: false,
    lastChartCompact: null,
    currentItem: null,
    currentStruct: null,
  };

  function isDesktopFinePointer() {
    return (
      window.innerWidth > 1024 &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches
    );
  }

  function syncTopbarHeight() {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;
    const h = Math.ceil(topbar.getBoundingClientRect().height);
    document.documentElement.style.setProperty('--topbar-h', `${h}px`);
  }

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore quota errors */
    }
  }

  /* ---------------- DOM References ---------------- */
  const el = {
    datasetMeta: document.getElementById('datasetMeta'),
    indianBoostBtn: document.getElementById('indianBoostBtn'),
    openCalcBtn: document.getElementById('openCalcBtn'),
    closeCalcBtn: document.getElementById('closeCalcBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    themeIconSun: document.getElementById('themeIconSun'),
    themeIconMoon: document.getElementById('themeIconMoon'),
    metaThemeColor: document.getElementById('metaThemeColor'),
    offlineBadge: document.getElementById('offlineBadge'),
    searchInput: document.getElementById('searchInput'),
    searchLatency: document.getElementById('searchLatency'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    categoryFilter: document.getElementById('categoryFilter'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    mobileFiltersToggleBtn: document.getElementById('mobileFiltersToggleBtn'),
    activeFiltersBadge: document.getElementById('activeFiltersBadge'),
    mobileActiveFilterSummary: document.getElementById('mobileActiveFilterSummary'),
    mobileResetFiltersBtn: document.getElementById('mobileResetFiltersBtn'),
    mobileFiltersDoneBtn: document.getElementById('mobileFiltersDoneBtn'),
    filtersPanel: document.getElementById('filtersPanel'),
    pinnedRail: document.getElementById('pinnedRail'),
    pinnedRailContent: document.getElementById('pinnedRailContent'),
    resultsCount: document.getElementById('resultsCount'),
    resultsList: document.getElementById('resultsList'),
    resultsEmpty: document.getElementById('resultsEmpty'),
    detailPane: document.getElementById('detailPane'),
    detailContent: document.getElementById('detailContent'),
    mobileBackBtn: document.getElementById('mobileBackBtn'),
    mobileDetailTitle: document.getElementById('mobileDetailTitle'),
    mobileDetailCalcBtn: document.getElementById('mobileDetailCalcBtn'),
    calcModal: document.getElementById('calcModal'),
    calcTabs: document.getElementById('calcTabs'),
    calcBody: document.getElementById('calcBody'),
    toast: document.getElementById('toast'),
  };

  /* ---------------- Theme & Offline ---------------- */
  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    if (el.themeIconSun) el.themeIconSun.hidden = t === 'light';
    if (el.themeIconMoon) el.themeIconMoon.hidden = t === 'dark';
    el.metaThemeColor?.setAttribute('content', t === 'light' ? '#ffffff' : '#111a24');
    writeStorage(LS_THEME, t);
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2100);
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Copied for report'),
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Copied for report');
    } catch {
      showToast('Copy failed — select manually');
    }
    ta.remove();
  }

  function updateOfflineIndicator() {
    const online = navigator.onLine;
    el.offlineBadge.classList.toggle('online-cached', online);
    el.offlineBadge.classList.toggle('offline', !online);
    el.offlineBadge.title = online
      ? 'Online — offline PWA cache active when supported'
      : 'Offline mode — serving cached nomograms';
  }

  function registerSW() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    }
  }

  /* ---------------- Indexing & Search ---------------- */
  function buildSearchIndex(nomograms) {
    return nomograms.map((n) => {
      const titleNorm = normalizeStr(n.title);
      const shortNorm = normalizeStr(n.short_name);
      const idNorm = normalizeStr(String(n.id || '').replace(/-/g, ' '));
      const synNorm = (n.synonyms || []).map(normalizeStr).join(' ');
      const tagsNorm = (n.tags || []).map(normalizeStr).join(' ');
      const catNorm = normalizeStr(n.category);
      const popNorm = normalizeStr(n.population);
      const notesNorm = normalizeStr(`${n.clinical_notes || ''} ${n.indian_note || ''} ${(n.source && n.source.citation) || ''}`);
      const allTokens = Array.from(
        new Set(tokenize(`${titleNorm} ${shortNorm} ${idNorm} ${synNorm} ${tagsNorm} ${catNorm} ${popNorm}`))
      );
      const originType = String((n.source && n.source.origin_type) || '').toLowerCase();
      const sourceGroup = classifySource(n, originType);
      const hasTable = Array.isArray(n.rows) && n.rows.length > 0;
      const hasFormula = Array.isArray(n.formulas) && n.formulas.some((f) => Boolean(f.js_expr));
      const hasCutoffs = Array.isArray(n.cutoffs) && n.cutoffs.length > 0;
      const isExtLink = n.data_kind === 'calculator_link';

      return {
        item: n,
        titleNorm,
        shortNorm,
        idNorm,
        synNorm,
        tagsNorm,
        catNorm,
        popNorm,
        notesNorm,
        allTokens,
        sourceGroup,
        hasTable,
        hasFormula,
        hasCutoffs,
        isExtLink,
      };
    });
  }

  function classifySource(n, originType) {
    const tags = n.tags || [];
    if (originType.includes('barcelona') || tags.includes('barcelona')) return 'barcelona';
    if (originType.includes('perinatology') || tags.includes('perinatology')) return 'perinatology';
    if (originType.includes('local_pdf') || originType.includes('local_image')) return 'local';
    return 'internet';
  }

  function classifyPopulation(n) {
    const pop = String(n.population || '').toLowerCase();
    const tags = n.tags || [];
    if (pop.includes('indian') || tags.includes('indian') || tags.includes('iria') || tags.includes('samrakshan') || tags.includes('sfm')) {
      return 'indian';
    }
    if (pop.includes('international') || pop.includes('multi') || tags.includes('intergrowth-21st') || tags.includes('intergrowth')) {
      return 'international';
    }
    return 'other';
  }

  function expandQueryTokens(rawQuery) {
    const qNorm = normalizeStr(rawQuery);
    const baseTokens = tokenize(qNorm);
    const expanded = [];
    for (const tok of baseTokens) {
      const peers = new Set([tok]);
      if (SYNONYM_MAP.has(tok)) {
        for (const p of SYNONYM_MAP.get(tok)) {
          peers.add(p);
        }
      }
      expanded.push({ tok, peers: Array.from(peers) });
    }
    // Check full phrase synonym too
    const phrasePeers = SYNONYM_MAP.has(qNorm) ? Array.from(SYNONYM_MAP.get(qNorm)) : [];
    return { qNorm, baseTokens, expanded, phrasePeers };
  }

  function scoreEntry(idxObj, qInfo) {
    const { qNorm, expanded, phrasePeers } = qInfo;
    const { item, titleNorm, shortNorm, idNorm, synNorm, tagsNorm, catNorm, popNorm, notesNorm, allTokens } = idxObj;

    let score = 0;

    if (!qNorm) {
      score = 10;
    } else {
      // Exact short_name or ID hit
      if (shortNorm && shortNorm === qNorm) score += 220;
      else if (shortNorm && shortNorm.includes(qNorm)) score += 110;
      if (idNorm && idNorm === qNorm) score += 180;
      if (titleNorm === qNorm) score += 200;
      else if (titleNorm.startsWith(qNorm)) score += 120;
      else if (titleNorm.includes(qNorm)) score += 90;
      if (synNorm.includes(qNorm)) score += 75;
      if (tagsNorm.includes(qNorm)) score += 65;

      // Phrase-level synonym hits
      for (const pp of phrasePeers) {
        if (titleNorm.includes(pp) || shortNorm === pp || synNorm.includes(pp) || tagsNorm.includes(pp)) {
          score += 58;
          break;
        }
      }

      // Per-token scoring with synonym expansion + bounded fuzzy fallback
      let matchedTokens = 0;
      for (const group of expanded) {
        const { tok, peers } = group;
        let bestTokScore = 0;
        if (shortNorm === tok) bestTokScore = 105;
        else if (shortNorm.startsWith(tok)) bestTokScore = 70;
        else if (titleNorm.includes(tok)) bestTokScore = 52;
        else if (synNorm.includes(tok)) bestTokScore = 44;
        else if (tagsNorm.includes(tok)) bestTokScore = 38;
        else if (catNorm.includes(tok) || popNorm.includes(tok)) bestTokScore = 24;
        else if (notesNorm.includes(tok)) bestTokScore = 16;

        if (bestTokScore === 0) {
          // Check synonym peers
          for (const p of peers) {
            if (p === tok) continue;
            if (shortNorm === p || titleNorm.includes(p)) {
              bestTokScore = Math.max(bestTokScore, 36);
              break;
            }
            if (synNorm.includes(p) || tagsNorm.includes(p) || catNorm.includes(p)) {
              bestTokScore = Math.max(bestTokScore, 26);
              break;
            }
          }
        }

        if (bestTokScore === 0 && tok.length >= 4) {
          // Bounded typo tolerance on indexed tokens only when exact/synonym missed
          const maxD = tok.length >= 6 ? 2 : 1;
          for (const cand of allTokens) {
            if (cand.length < 3) continue;
            if (Math.abs(cand.length - tok.length) > maxD) continue;
            const d = boundedDistance(tok, cand, maxD);
            if (d <= maxD) {
              bestTokScore = d === 1 ? 22 : 14;
              break;
            }
          }
        }

        if (bestTokScore > 0) {
          matchedTokens += 1;
          score += bestTokScore;
        }
      }

      if (matchedTokens === 0 && score === 0) return -1;
      if (expanded.length > 1 && matchedTokens === expanded.length) score += 45;
    }

    // Quality richness boost (tables & formulas slightly ahead of bare links)
    if (idxObj.hasTable) score += 12;
    if (idxObj.hasFormula) score += 10;
    if (idxObj.hasCutoffs) score += 4;

    // Indian Priority Boost (ON by default)
    if (state.indianBoost) {
      if (item.indian_priority === 'high') {
        score = qNorm ? score * 1.28 + 18 : score + 120;
      } else if (item.indian_priority === 'medium') {
        score = qNorm ? score * 1.1 + 6 : score + 45;
      }
    }

    // Pinned boost when browsing empty query
    if (!qNorm && state.pinned.includes(item.id)) score += 35;

    return score;
  }

  function passesFilters(idxObj) {
    const f = state.filters;
    const n = idxObj.item;
    if (f.category !== 'all' && n.category !== f.category) return false;
    if (f.trimester !== 'all' && !(n.trimester || []).includes(f.trimester)) return false;
    if (f.population !== 'all' && classifyPopulation(n) !== f.population) return false;
    if (f.source !== 'all' && idxObj.sourceGroup !== f.source) return false;
    if (f.dataType === 'table' && !idxObj.hasTable) return false;
    if (f.dataType === 'formula' && !idxObj.hasFormula) return false;
    if (f.dataType === 'cutoff' && !idxObj.hasCutoffs && n.data_kind !== 'clinical_algorithm') return false;
    if (f.dataType === 'link' && !idxObj.isExtLink) return false;
    return true;
  }

  function setMobileFiltersOpen(open) {
    const isOpen = Boolean(open);
    document.body.classList.toggle('mobile-filters-open', isOpen);
    el.mobileFiltersToggleBtn?.setAttribute('aria-expanded', String(isOpen));
    syncTopbarHeight();
  }

  function resetAllFilters() {
    state.filters = { query: '', category: 'all', trimester: 'all', population: 'all', dataType: 'all', source: 'all' };
    el.searchInput.value = '';
    el.categoryFilter.value = 'all';
    document.querySelectorAll('.chip-strip').forEach((strip) => {
      strip.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.getAttribute('data-value') === 'all'));
    });
    runSearch(false);
  }

  function getActiveChipLabel(filterKey, fallbackVal) {
    const activeChip = document.querySelector(`.chip-strip[data-filter="${filterKey}"] .chip.active`);
    return activeChip ? activeChip.textContent.trim() : fallbackVal;
  }

  function syncFilterSummary() {
    const f = state.filters;
    const parts = [];
    if (f.category !== 'all') parts.push(f.category);
    if (f.trimester !== 'all') parts.push(getActiveChipLabel('trimester', f.trimester));
    if (f.population !== 'all') parts.push(getActiveChipLabel('population', f.population));
    if (f.dataType !== 'all') parts.push(getActiveChipLabel('dataType', f.dataType));
    if (f.source !== 'all') parts.push(getActiveChipLabel('source', f.source));
    const count = parts.length;
    const total = state.results.length;

    if (el.activeFiltersBadge) {
      el.activeFiltersBadge.textContent = String(count);
      el.activeFiltersBadge.hidden = count === 0;
    }
    if (el.mobileActiveFilterSummary) {
      el.mobileActiveFilterSummary.textContent = count > 0 ? parts.join(' · ') : 'All filters';
    }
    if (el.mobileResetFiltersBtn) {
      el.mobileResetFiltersBtn.hidden = count === 0;
    }
    if (el.mobileFiltersDoneBtn) {
      el.mobileFiltersDoneBtn.textContent = `Show ${total} Result${total === 1 ? '' : 's'}`;
    }
    if (el.resetFiltersBtn) {
      el.resetFiltersBtn.hidden = count === 0 && !f.query;
    }
  }

  function runSearch(preserveSelection = true) {
    const t0 = performance.now();
    const qInfo = expandQueryTokens(state.filters.query);
    const matches = [];
    for (const idxObj of state.indexed) {
      if (!passesFilters(idxObj)) continue;
      const s = scoreEntry(idxObj, qInfo);
      if (s >= 0) matches.push({ score: s, item: idxObj.item, idxObj });
    }
    matches.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(a.item.title || '').localeCompare(String(b.item.title || ''));
    });

    const elapsed = performance.now() - t0;
    state.results = matches;

    el.searchLatency.textContent = state.indexed.length > 0 ? `${elapsed.toFixed(1)} ms` : '';
    el.clearSearchBtn.hidden = !state.filters.query;

    renderResultsList();
    syncFilterSummary();

    if (matches.length > 0) {
      const stillPresent = preserveSelection && state.selectedId && matches.some((m) => m.item.id === state.selectedId);
      if (!stillPresent && window.innerWidth > 1024) {
        selectNomogram(matches[0].item.id, false);
      }
    }
  }

  /* ---------------- Badges ---------------- */
  function buildBadges(item) {
    const badges = [];
    const tags = new Set(item.tags || []);
    const originType = String((item.source && item.source.origin_type) || '').toLowerCase();

    if (item.indian_priority === 'high') {
      badges.push(['INDIA HIGH', 'badge-india']);
    }
    if (tags.has('intergrowth-21st') || tags.has('intergrowth')) {
      badges.push(['INTERGROWTH', 'badge-india']);
    }
    if (tags.has('sfm')) badges.push(['SFM', 'badge-india']);
    if (tags.has('iria') || tags.has('samrakshan')) badges.push(['IRIA', 'badge-india']);
    if (originType.includes('barcelona') || tags.has('barcelona')) badges.push(['BARCELONA', 'badge-violet']);
    if (originType.includes('perinatology') || tags.has('perinatology')) badges.push(['PERINATOLOGY', 'badge-violet']);
    if (originType.includes('local_pdf') || originType.includes('local_image')) badges.push(['LOCAL ATLAS', 'badge-neutral']);

    if ((item.rows || []).length > 0) badges.push(['HAS TABLE', 'badge-ok']);
    if ((item.formulas || []).some((f) => Boolean(f.js_expr))) badges.push(['HAS CALCULATOR', 'badge-accent']);
    else if ((item.formulas || []).length > 0) badges.push(['EQUATION', 'badge-accent']);
    if ((item.cutoffs || []).length > 0) badges.push(['CUTOFFS', 'badge-warn']);
    if (item.data_kind === 'calculator_link') badges.push(['EXT LINK', 'badge-neutral']);

    return badges;
  }

  /* ---------------- Render Results List & Pinned Rail ---------------- */
  function renderPinnedRail() {
    const pinnedItems = state.pinned
      .map((id) => state.nomograms.find((n) => n.id === id))
      .filter(Boolean);
    const recentItems = state.recent
      .filter((id) => !state.pinned.includes(id))
      .map((id) => state.nomograms.find((n) => n.id === id))
      .filter(Boolean)
      .slice(0, 6);

    if (pinnedItems.length === 0 && recentItems.length === 0) {
      el.pinnedRail.hidden = true;
      return;
    }

    const parts = [];
    if (pinnedItems.length > 0) {
      parts.push('<span class="rail-label">Pinned</span>');
      for (const n of pinnedItems) {
        parts.push(
          `<button type="button" class="rail-pill pinned" data-open-id="${esc(n.id)}">★ ${esc(n.short_name || n.title)}</button>`
        );
      }
    }
    if (recentItems.length > 0) {
      parts.push('<span class="rail-label">Recent</span>');
      for (const n of recentItems) {
        parts.push(
          `<button type="button" class="rail-pill" data-open-id="${esc(n.id)}">${esc(n.short_name || n.title)}</button>`
        );
      }
    }
    el.pinnedRailContent.innerHTML = parts.join('');
    el.pinnedRail.hidden = false;
  }

  function renderResultsList() {
    const total = state.results.length;
    el.resultsCount.textContent = `${total} result${total === 1 ? '' : 's'}`;
    syncFilterSummary();

    if (state.nomograms.length === 0) {
      el.resultsList.innerHTML = '';
      el.resultsEmpty.hidden = false;
      el.resultsEmpty.innerHTML = state.loadError
        ? `<h3>Unable to load nomogram index</h3><p>${esc(state.loadError)}</p><p>Serve via HTTP (e.g. <code>python -m http.server 8080 -d site</code>) after running <code>merge_and_validate.py</code>.</p>`
        : `<h3>No verified nomograms merged yet</h3><p>This app never ships fake clinical numbers. Once the verified data shards are ready, run:</p><p><code>python scripts/merge_and_validate.py</code></p><p>Meanwhile, open <strong>Quick Calc</strong> in the header to test offline workstation calculators.</p>`;
      return;
    }

    if (total === 0) {
      el.resultsList.innerHTML = '';
      el.resultsEmpty.hidden = false;
      el.resultsEmpty.innerHTML = `<h3>No matches for "${esc(state.filters.query)}"</h3><p>Try a shorter acronym (<code>cpr</code>, <code>afi</code>, <code>nbl</code>, <code>tcd</code>, <code>utd</code>) or reset filters.</p>`;
      return;
    }

    el.resultsEmpty.hidden = true;
    // Cap rendered DOM at 150 cards for sub-50ms typing speed; all results stay searchable
    const slice = state.results.slice(0, 150);
    const html = slice
      .map(({ item }) => {
        const isActive = item.id === state.selectedId;
        const isPinned = state.pinned.includes(item.id);
        const badges = buildBadges(item)
          .slice(0, 5)
          .map(([label, cls]) => `<span class="badge ${cls}">${esc(label)}</span>`)
          .join('');
        const gaDisp = (item.ga_range && item.ga_range.display) || '';
        const rowInfo = (item.rows || []).length > 0 ? `${item.rows.length} rows` : '';
        return `
          <div class="result-card ${isActive ? 'active' : ''}" role="option" aria-selected="${isActive}" tabindex="0" data-id="${esc(item.id)}">
            <div class="result-top">
              <h3 class="result-title">${esc(item.title)}</h3>
              <div class="result-top-right">
                ${item.short_name ? `<span class="result-short">${esc(item.short_name)}</span>` : ''}
                <button type="button" class="pin-mini ${isPinned ? 'pinned' : ''}" data-pin-id="${esc(item.id)}" aria-label="${isPinned ? 'Unpin' : 'Pin'} ${esc(item.title)}" title="${isPinned ? 'Unpin' : 'Pin to top'}">${isPinned ? '★' : '☆'}</button>
              </div>
            </div>
            <div class="result-meta">
              <span>${esc(item.category || '')}</span>
              ${gaDisp ? `<span>· ${esc(gaDisp)}</span>` : ''}
              ${item.population ? `<span>· ${esc(item.population)}</span>` : ''}
              ${rowInfo ? `<span>· ${esc(rowInfo)}</span>` : ''}
            </div>
            ${badges ? `<div class="result-badges">${badges}</div>` : ''}
          </div>
        `;
      })
      .join('');

    const overflowNote =
      total > slice.length
        ? `<div class="empty-state" style="padding:10px;">Showing top ${slice.length} of ${total} matches — refine your query to narrow further.</div>`
        : '';
    el.resultsList.innerHTML = html + overflowNote;
  }

  /* ---------------- Percentile Column Analysis & Lookup ---------------- */
  function parsePercentileCol(name) {
    const s = String(name).trim().toLowerCase();
    // Skip x-axis/week/day columns
    if (/^(week|weeks|wk|wks|ga|gest|day|days|crl|bpd|fl|x|age|month|months)/.test(s)) return null;
    if (/\bsd\b|std|standard dev/.test(s) && !/^[+\-]?\d/.test(s)) return { type: 'sd_val', label: name };
    if (/^mean$|^avg|^average/.test(s)) return { type: 'mean', label: name };
    if (/^median$/.test(s)) return { type: 'pct', p: 50, label: name };

    // Match -2SD, +1SD, -1.5 SD, etc.
    const sdMatch = s.match(/^([+\-]?\d+(?:\.\d+)?)\s*sd$/i);
    if (sdMatch) {
      const z = Number(sdMatch[1]);
      return { type: 'zline', z, p: Math.round(normCDF(z) * 1000) / 10, label: name };
    }

    // Match "5th", "2.5 th", "50 th", "2.5th centile", "p95", "95%", "5th percentile" (reject bare numbers like "1", "2")
    const pPrefMatch = s.match(/^(?:p|centile\s*|pct\s*)(\d+(?:\.\d+)?)\s*(?:st|nd|rd|th|%|centile|percentile)?$/i);
    const pSuffMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:st|nd|rd|th|%|centile|percentile)(?:\s+(?:centile|percentile))?$/i);
    const pMatch = pPrefMatch || pSuffMatch;
    if (pMatch) {
      const p = Number(pMatch[1]);
      if (p > 0 && p < 100) return { type: 'pct', p, label: name };
    }
    return null;
  }

  function analyzeTableStructure(item) {
    const rows = Array.isArray(item.rows) ? item.rows : [];
    if (rows.length === 0) return { hasNumericX: false, rows: [], valueCols: [], pctCols: [], meanCol: null, sdCol: null };

    // Collect ordered value column keys
    const keySet = new Set();
    for (const r of rows) {
      for (const k of Object.keys(r.values || {})) keySet.add(k);
    }
    const rawCols = Array.from(keySet);
    const parsedCols = rawCols.map((k) => ({ key: k, info: parsePercentileCol(k) }));
    const pctCols = parsedCols
      .filter((c) => c.info && (c.info.type === 'pct' || c.info.type === 'zline'))
      .sort((a, b) => a.info.p - b.info.p);
    const meanCol = parsedCols.find((c) => c.info && c.info.type === 'mean')?.key || null;
    const sdCol = parsedCols.find((c) => c.info && c.info.type === 'sd_val')?.key || null;

    const numericRows = rows
      .map((r, origIdx) => ({ origIdx, xNum: toNum(r.x), xRaw: r.x, values: r.values || {} }))
      .filter((r) => r.xNum !== null)
      .sort((a, b) => a.xNum - b.xNum);

    const hasNumericX = numericRows.length >= 2 || (numericRows.length === 1 && rows.length === 1);
    const minX = hasNumericX ? numericRows[0].xNum : null;
    const maxX = hasNumericX ? numericRows[numericRows.length - 1].xNum : null;
    const xLabel = detectXLabel(item);

    return {
      hasNumericX,
      rows,
      numericRows,
      minX,
      maxX,
      valueCols: rawCols,
      pctCols,
      meanCol,
      sdCol,
      xLabel,
    };
  }

  function detectXLabel(item) {
    const firstCol = (item.columns && item.columns[0]) || '';
    if (item.input_type === 'ga_weeks') return 'GA (weeks)';
    if (item.input_type === 'crl_mm') return 'CRL (mm)';
    if (item.input_type === 'bpd_mm') return 'BPD (mm)';
    if (item.input_type === 'fl_mm') return 'FL (mm)';
    if (item.input_type === 'maternal_age') return 'Maternal Age (yrs)';
    return firstCol || 'Input (x)';
  }

  function lookupAtX(struct, x) {
    if (!struct.hasNumericX || !isFiniteNum(x)) return null;
    const nr = struct.numericRows;
    if (x < nr[0].xNum || x > nr[nr.length - 1].xNum) {
      return { mode: 'out_of_range', minX: nr[0].xNum, maxX: nr[nr.length - 1].xNum, values: {}, exactIdx: -1, boundIdxs: [] };
    }

    // Check exact match within tiny epsilon
    for (let i = 0; i < nr.length; i += 1) {
      if (Math.abs(nr[i].xNum - x) < 1e-6) {
        const values = {};
        for (const k of struct.valueCols) {
          values[k] = nr[i].values[k] ?? null;
        }
        return { mode: 'exact', x: nr[i].xNum, values, exactOrigIdx: nr[i].origIdx, boundOrigIdxs: [] };
      }
    }

    // Linear interpolation between bounding rows
    let lo = nr[0];
    let hi = nr[nr.length - 1];
    for (let i = 0; i < nr.length - 1; i += 1) {
      if (nr[i].xNum < x && x < nr[i + 1].xNum) {
        lo = nr[i];
        hi = nr[i + 1];
        break;
      }
    }
    const frac = (x - lo.xNum) / (hi.xNum - lo.xNum);
    const values = {};
    for (const k of struct.valueCols) {
      const vLo = toNum(lo.values[k]);
      const vHi = toNum(hi.values[k]);
      if (vLo !== null && vHi !== null) {
        values[k] = vLo + frac * (vHi - vLo);
      } else {
        values[k] = null;
      }
    }
    return {
      mode: 'interpolated',
      x,
      loX: lo.xNum,
      hiX: hi.xNum,
      values,
      exactOrigIdx: -1,
      boundOrigIdxs: [lo.origIdx, hi.origIdx],
    };
  }

  function evaluateMeasurement(struct, lookupRes, meas) {
    if (!lookupRes || lookupRes.mode === 'out_of_range' || !isFiniteNum(meas)) return null;

    // 1. Prefer Mean/SD exact Z-score when both available and numeric
    let zScore = null;
    let zPct = null;
    if (struct.meanCol && struct.sdCol) {
      const mean = toNum(lookupRes.values[struct.meanCol]);
      const sd = toNum(lookupRes.values[struct.sdCol]);
      if (mean !== null && sd !== null && sd > 0) {
        zScore = (meas - mean) / sd;
        zPct = normCDF(zScore) * 100;
      }
    }

    // 2. Percentile band lookup
    const pts = struct.pctCols
      .map((c) => ({ p: c.info.p, label: c.info.label, val: toNum(lookupRes.values[c.key]) }))
      .filter((pt) => pt.val !== null)
      .sort((a, b) => a.val - b.val);

    if (pts.length >= 2) {
      let band = '';
      let severity = 'normal';
      if (meas < pts[0].val) {
        band = `< ${pts[0].label} centile`;
        severity = pts[0].p <= 5 ? 'abnormal' : 'borderline';
      } else if (meas > pts[pts.length - 1].val) {
        band = `> ${pts[pts.length - 1].label} centile`;
        severity = pts[pts.length - 1].p >= 95 ? 'abnormal' : 'borderline';
      } else {
        for (let i = 0; i < pts.length - 1; i += 1) {
          if (meas >= pts[i].val && meas <= pts[i + 1].val) {
            band = `${pts[i].label}–${pts[i + 1].label} centile`;
            if (pts[i + 1].p <= 5 || pts[i].p >= 95) severity = 'abnormal';
            else if (pts[i + 1].p <= 10 || pts[i].p >= 90) severity = 'borderline';
            else severity = 'normal';
            break;
          }
        }
      }
      return {
        band,
        severity,
        zScore,
        zPct,
        summary: zScore !== null ? `${band} (Z ${zScore >= 0 ? '+' : ''}${zScore.toFixed(2)}, ≈ ${zPct.toFixed(1)}th)` : band,
      };
    }

    if (zScore !== null) {
      const absZ = Math.abs(zScore);
      const severity = absZ > 2 ? 'abnormal' : absZ > 1.645 ? 'borderline' : 'normal';
      return {
        band: `Z = ${zScore >= 0 ? '+' : ''}${zScore.toFixed(2)} SD`,
        severity,
        zScore,
        zPct,
        summary: `Z = ${zScore >= 0 ? '+' : ''}${zScore.toFixed(2)} SD (≈ ${zPct.toFixed(1)}th centile)`,
      };
    }

    return null;
  }

  /* ---------------- Live SVG Curve Plotter ---------------- */
  function getChartContainerInnerWidth() {
    const chartEl = document.getElementById('chartContainer');
    if (chartEl && chartEl.clientWidth > 0) {
      const cs = window.getComputedStyle(chartEl);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const inner = chartEl.clientWidth - padX;
      if (inner > 0) return inner;
    }
    return Math.max(280, Math.min(window.innerWidth - 52, 640));
  }

  function buildSvgCurve(struct, item, lookupX, lookupVal, evalRes) {
    if (!struct.hasNumericX || struct.numericRows.length < 2) return '';

    // Determine plottable series
    let series = [];
    if (struct.pctCols.length >= 2) {
      series = struct.pctCols.map((c) => {
        const p = c.info.p;
        let color = 'var(--chart-mid)';
        let dash = '4 4';
        let width = 1.6;
        if (Math.abs(p - 50) <= 1) {
          color = 'var(--chart-50)';
          dash = '';
          width = 2.6;
        } else if (p <= 5 || p >= 95) {
          color = p <= 5 ? 'var(--chart-lo)' : 'var(--chart-hi)';
          dash = '6 4';
          width = 1.8;
        } else if (p <= 10 || p >= 90) {
          color = 'var(--chart-mid)';
          dash = '3 4';
          width = 1.4;
        }
        return { key: c.key, label: c.info.label, p, color, dash, width };
      });
    } else if (struct.meanCol && struct.sdCol) {
      series = [
        { key: '__m2sd', label: '-2SD', synth: -2, color: 'var(--chart-lo)', dash: '6 4', width: 1.8 },
        { key: '__mean', label: 'Mean', synth: 0, color: 'var(--chart-50)', dash: '', width: 2.6 },
        { key: '__p2sd', label: '+2SD', synth: 2, color: 'var(--chart-hi)', dash: '6 4', width: 1.8 },
      ];
    } else {
      // Fallback: plot all numeric value columns
      const palette = ['var(--chart-50)', 'var(--chart-ok)', 'var(--chart-hi)', 'var(--chart-mid)', 'var(--chart-lo)'];
      series = struct.valueCols.slice(0, 5).map((k, idx) => ({
        key: k,
        label: k,
        color: palette[idx % palette.length],
        dash: idx === 0 ? '' : '4 4',
        width: idx === 0 ? 2.4 : 1.7,
      }));
    }

    const extractPtVal = (row, s) => {
      if (typeof s.synth === 'number') {
        const m = toNum(row.values[struct.meanCol]);
        const sd = toNum(row.values[struct.sdCol]);
        if (m === null || sd === null) return null;
        return m + s.synth * sd;
      }
      return toNum(row.values[s.key]);
    };

    const allVals = [];
    for (const s of series) {
      s.points = [];
      for (const r of struct.numericRows) {
        const y = extractPtVal(r, s);
        if (y !== null) {
          s.points.push([r.xNum, y]);
          allVals.push(y);
        }
      }
    }
    series = series.filter((s) => s.points.length >= 2);
    if (series.length === 0) return '';

    if (isFiniteNum(lookupVal)) allVals.push(lookupVal);

    const containerW = getChartContainerInnerWidth();
    const isCompact = !state.chartExpanded && containerW < 460;
    state.lastChartCompact = isCompact;

    const W = isCompact ? 360 : 640;
    const H = isCompact ? 250 : 264;
    const padL = isCompact ? 44 : 52;
    const padR = isCompact ? 14 : 24;
    const padT = 18;
    const padB = isCompact ? 40 : 38;
    const tickFontSize = isCompact ? 11.5 : 10.5;
    const axisFontSize = isCompact ? 11.5 : 11;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const minX = struct.minX;
    const maxX = struct.maxX;
    let minY = Math.min(...allVals);
    let maxY = Math.max(...allVals);
    if (minY === maxY) {
      minY -= 1;
      maxY += 1;
    } else {
      const margin = (maxY - minY) * 0.08;
      minY -= margin;
      maxY += margin;
    }

    const sx = (x) => padL + ((x - minX) / (maxX - minX)) * plotW;
    const sy = (y) => padT + plotH - ((y - minY) / (maxY - minY)) * plotH;

    // Grid & ticks
    const gridLines = [];
    const yTicks = isCompact ? 4 : 5;
    for (let i = 0; i <= yTicks; i += 1) {
      const yv = minY + ((maxY - minY) * i) / yTicks;
      const py = sy(yv);
      gridLines.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${W - padR}" y2="${py.toFixed(1)}" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="3 4"/>`);
      gridLines.push(`<text x="${padL - (isCompact ? 5 : 8)}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" fill="currentColor" fill-opacity="0.72" font-size="${tickFontSize}" font-family="ui-monospace, monospace">${esc(fmtNum(yv))}</text>`);
    }
    const xTicks = isCompact
      ? Math.min(5, Math.max(3, Math.floor(struct.numericRows.length / 2)))
      : Math.min(8, Math.max(4, Math.floor(struct.numericRows.length / 2)));
    for (let i = 0; i <= xTicks; i += 1) {
      const xv = minX + ((maxX - minX) * i) / xTicks;
      const px = sx(xv);
      gridLines.push(`<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.08"/>`);
      gridLines.push(`<text x="${px.toFixed(1)}" y="${H - (isCompact ? 20 : 18)}" text-anchor="middle" fill="currentColor" fill-opacity="0.72" font-size="${tickFontSize}" font-family="ui-monospace, monospace">${esc(fmtNum(xv, maxX - minX <= 10 ? 1 : 0))}</text>`);
    }

    // Normal shaded band between lowest & highest plotted curve (typically 5th–95th or ±2SD)
    let shadePath = '';
    if (series.length >= 2) {
      const loS = series[0].points;
      const hiS = series[series.length - 1].points;
      const top = hiS.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
      const bot = loS.slice().reverse().map(([x, y]) => `L${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
      shadePath = `<path d="${top} ${bot} Z" fill="var(--chart-50)" fill-opacity="0.09"/>`;
    }

    const lines = series.map((s) => {
      const d = s.points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ');
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');

    // Crosshair & plotted patient dot
    let marker = '';
    if (isFiniteNum(lookupX) && lookupX >= minX && lookupX <= maxX) {
      const cx = sx(lookupX);
      marker += `<line x1="${cx.toFixed(1)}" y1="${padT}" x2="${cx.toFixed(1)}" y2="${padT + plotH}" stroke="var(--chart-50)" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.75"/>`;
      if (isFiniteNum(lookupVal)) {
        const cy = sy(lookupVal);
        let dotColor = 'var(--chart-50)';
        if (evalRes) {
          if (evalRes.severity === 'normal') dotColor = 'var(--chart-ok)';
          else if (evalRes.severity === 'borderline') dotColor = 'var(--chart-hi)';
          else if (evalRes.severity === 'abnormal') dotColor = 'var(--chart-lo)';
        }
        marker += `<line x1="${padL}" y1="${cy.toFixed(1)}" x2="${W - padR}" y2="${cy.toFixed(1)}" stroke="${dotColor}" stroke-width="1" stroke-dasharray="3 4" opacity="0.6"/>`;
        marker += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7.5" fill="${dotColor}" fill-opacity="0.22"/>`;
        marker += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.8" fill="${dotColor}" stroke="var(--bg)" stroke-width="1.8"/>`;
      }
    }

    const xAxisTitle = `${struct.xLabel}`;
    const yAxisTitle = item.parameter_unit && item.parameter_unit !== 'text' ? item.parameter_unit : '';
    const yTitleX = isCompact ? 10 : 14;

    const legend = series
      .map(
        (s) =>
          `<span class="legend-item"><span class="legend-swatch" style="background:${s.color};${s.dash ? 'border-top:2px dashed ' + s.color + ';background:transparent;' : ''}"></span>${esc(s.label)}</span>`
      )
      .join('');

    return `
      <div class="chart-wrap">
        <div class="chart-scroll">
          <svg class="nomo-svg${state.chartExpanded ? ' chart-expanded' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Percentile curve for ${esc(item.title)}">
            ${gridLines.join('')}
            <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="currentColor" stroke-opacity="0.24"/>
            ${shadePath}
            ${lines}
            ${marker}
            <text x="${(padL + plotW / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" fill="currentColor" fill-opacity="0.78" font-size="${axisFontSize}" font-weight="600">${esc(xAxisTitle)}</text>
            ${yAxisTitle ? `<text x="${yTitleX}" y="${(padT + plotH / 2).toFixed(1)}" transform="rotate(-90 ${yTitleX} ${(padT + plotH / 2).toFixed(1)})" text-anchor="middle" fill="currentColor" fill-opacity="0.78" font-size="${axisFontSize}" font-weight="600">${esc(yAxisTitle)}</text>` : ''}
          </svg>
        </div>
        <div class="chart-legend">${legend}</div>
      </div>
    `;
  }

  /* ---------------- Report Line Builder ---------------- */
  function buildReportLine(item, struct, lookupRes, meas, evalRes) {
    const name = item.short_name || item.title;
    const refShort = (item.source && item.source.citation) ? item.source.citation.split('.')[0].slice(0, 56) : '';
    const unit = item.parameter_unit && item.parameter_unit !== 'text' && item.parameter_unit !== 'mixed' ? ` ${item.parameter_unit}` : '';
    const parts = [name];

    if (isFiniteNum(meas)) {
      parts.push(`${fmtNum(meas)}${unit}`);
    }
    const details = [];
    if (evalRes) details.push(evalRes.summary);
    if (lookupRes && lookupRes.mode !== 'out_of_range') {
      const xUnit = item.input_type === 'ga_weeks' ? ' wks' : '';
      details.push(`for ${fmtNum(lookupRes.x)}${xUnit}${lookupRes.mode === 'interpolated' ? ' (interp.)' : ''}`);
    }
    if (refShort) details.push(`Ref: ${refShort}`);
    if (details.length > 0) parts.push(`(${details.join('; ')})`);
    return parts.join(' ');
  }

  function openMobileDetail(item) {
    if (window.innerWidth > 1024) return;
    const wasOpen = document.body.classList.contains('mobile-detail-open');
    if (!wasOpen) {
      state.lastListScrollY = window.scrollY || window.pageYOffset || 0;
      document.body.classList.add('mobile-detail-open');
      try {
        if (!history.state || history.state.nomoLayer !== 'detail') {
          history.pushState({ nomoLayer: 'detail' }, '');
        }
      } catch {
        /* ignore history errors in restricted origins */
      }
    }
    if (el.mobileDetailTitle) {
      el.mobileDetailTitle.textContent = item ? (item.short_name || item.title || '') : '';
    }
    window.scrollTo(0, 0);
    syncTopbarHeight();
  }

  function closeMobileDetail(fromPopState = false, opts = {}) {
    if (!document.body.classList.contains('mobile-detail-open')) return;
    const restoreScroll = opts.restoreScroll !== false;
    document.body.classList.remove('mobile-detail-open');
    if (el.mobileDetailTitle) el.mobileDetailTitle.textContent = '';
    syncTopbarHeight();
    if (restoreScroll) {
      window.scrollTo(0, state.lastListScrollY || 0);
    }
    if (!fromPopState) {
      try {
        if (history.state && history.state.nomoLayer === 'detail') {
          history.back();
        }
      } catch {
        /* ignore history errors */
      }
    }
  }

  function refreshTableScrollHint() {
    const hint = document.getElementById('tableScrollHint');
    const scroller = el.detailContent?.querySelector('.table-scroll');
    if (!hint || !scroller) return;
    hint.hidden = !(scroller.scrollWidth > scroller.clientWidth + 2);
  }

  /* ---------------- Detail View Renderer ---------------- */
  function selectNomogram(id, pushRecent = true) {
    const item = state.nomograms.find((n) => n.id === id);
    if (!item) return;
    state.selectedId = id;
    state.chartExpanded = false;
    state.tableExpanded = false;
    state.lastChartCompact = null;

    // Default lookup X to midpoint of table
    const struct = analyzeTableStructure(item);
    state.currentItem = item;
    state.currentStruct = struct;
    if (struct.hasNumericX) {
      const midIdx = Math.floor(struct.numericRows.length / 2);
      state.lookupX = struct.numericRows[midIdx].xNum;
    } else {
      state.lookupX = null;
    }
    state.lookupVal = null;

    if (pushRecent) {
      state.recent = [id, ...state.recent.filter((r) => r !== id)].slice(0, MAX_RECENT);
      writeStorage(LS_RECENT, state.recent);
      renderPinnedRail();
    }

    // Highlight active card in list without rebuilding whole list if possible
    el.resultsList.querySelectorAll('.result-card').forEach((card) => {
      const match = card.getAttribute('data-id') === id;
      card.classList.toggle('active', match);
      card.setAttribute('aria-selected', String(match));
    });

    openMobileDetail(item);

    renderDetail(item, struct);
  }

  function renderDetail(item, struct) {
    const isPinned = state.pinned.includes(item.id);
    const badges = buildBadges(item)
      .map(([label, cls]) => `<span class="badge ${cls}">${esc(label)}</span>`)
      .join('');
    const extHref = safeUrl(item.source && item.source.origin_ref);
    const gaDisp = (item.ga_range && item.ga_range.display) || '—';
    const triDisp = (item.trimester || []).join(', ') || 'All';

    // Lookup + SVG panel
    let lookupPanelHtml = '';
    if (struct.hasNumericX) {
      const step = struct.maxX - struct.minX <= 10 ? '0.1' : '0.5';
      lookupPanelHtml = `
        <section class="panel" id="lookupPanel">
          <div class="panel-head">
            <h3>Quick Lookup &amp; Interpolation</h3>
            <span class="badge badge-accent">${esc(struct.minX)}–${esc(struct.maxX)}</span>
          </div>
          <div class="panel-body">
            <div class="lookup-controls">
              <div class="field">
                <label for="lookupXInput">${esc(struct.xLabel)}</label>
                <div class="field-row">
                  <input id="lookupXInput" type="number" inputmode="decimal" step="${step}" min="${struct.minX}" max="${struct.maxX}" value="${esc(state.lookupX)}">
                </div>
                <input id="lookupXSlider" type="range" step="${step}" min="${struct.minX}" max="${struct.maxX}" value="${esc(state.lookupX)}" aria-label="Slide ${esc(struct.xLabel)}">
              </div>
              <div class="field">
                <label for="lookupValInput">Measured Value ${item.parameter_unit && item.parameter_unit !== 'text' ? `(${esc(item.parameter_unit)})` : ''}</label>
                <input id="lookupValInput" type="number" inputmode="decimal" step="any" placeholder="Optional — e.g. 1.35">
              </div>
            </div>
            <div id="lookupOutput" class="lookup-output"></div>
          </div>
        </section>

        <section class="panel" id="chartPanel">
          <div class="panel-head">
            <h3>Percentile / Reference Curve</h3>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" id="chartZoomBtn" class="btn-ghost btn-compact" aria-pressed="${state.chartExpanded}">${state.chartExpanded ? 'Fit' : 'Wide View'}</button>
              <span class="badge badge-neutral">Live SVG Plot</span>
            </div>
          </div>
          <div class="panel-body" id="chartContainer"></div>
        </section>
      `;
    }

    // Formulas panel
    let formulasHtml = '';
    const formulas = item.formulas || [];
    if (formulas.length > 0) {
      const cards = formulas
        .map((f, fIdx) => {
          const hasJs = Boolean(f.js_expr);
          const vars = hasJs ? extractFormulaVars(f.js_expr) : [];
          const inputFields = hasJs
            ? `<div class="formula-inputs">${vars
                .map((v) => {
                  const defaultVal = /^(ga|ga_w|ga_wks|weeks?)$/i.test(v) && isFiniteNum(state.lookupX) && item.input_type === 'ga_weeks'
                    ? String(state.lookupX)
                    : '';
                  return `<div class="field"><label for="fm_${fIdx}_${esc(v)}">${esc(v)}</label><input id="fm_${fIdx}_${esc(v)}" type="number" inputmode="decimal" step="any" data-fm-idx="${fIdx}" data-fm-var="${esc(v)}" value="${esc(defaultVal)}" placeholder="Enter ${esc(v)}"></div>`;
                })
                .join('')}</div>
               <div class="formula-result-row" id="fm_res_${fIdx}" hidden>
                 <div><div style="font-size:10.5px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">Calculated Result</div><div class="formula-result-val" id="fm_val_${fIdx}">—</div></div>
                 <button type="button" class="btn-ghost" data-copy-formula="${fIdx}">Copy Result</button>
               </div>
               <div class="calc-note" id="fm_err_${fIdx}" style="color:var(--bad);" hidden></div>`
            : `<div class="badge badge-neutral">Reference equation (display only)</div>`;

          return `
            <div class="formula-card" data-formula-card="${fIdx}">
              <div class="formula-name">${esc(f.name || 'Formula')} ${f.unit ? `<span class="badge badge-neutral">${esc(f.unit)}</span>` : ''}</div>
              <div class="formula-expr">${esc(f.expression || f.js_expr || '')}</div>
              ${f.variables ? `<div class="formula-vars">${esc(f.variables)}</div>` : ''}
              ${inputFields}
            </div>
          `;
        })
        .join('');
      formulasHtml = `
        <section class="panel">
          <div class="panel-head">
            <h3>Formulas &amp; Live Calculators</h3>
            <span class="badge badge-accent">${formulas.filter((f) => f.js_expr).length} interactive</span>
          </div>
          <div class="panel-body">${cards}</div>
        </section>
      `;
    }

    // Cutoffs / Algorithms panel
    let cutoffsHtml = '';
    const cutoffs = item.cutoffs || [];
    if (cutoffs.length > 0) {
      cutoffsHtml = `
        <section class="panel">
          <div class="panel-head">
            <h3>Cutoffs &amp; Clinical Actions</h3>
            <span class="badge badge-warn">${cutoffs.length} rule${cutoffs.length === 1 ? '' : 's'}</span>
          </div>
          <div class="panel-body">
            <div class="cutoff-list">
              ${cutoffs
                .map(
                  (c) => `
                  <div class="cutoff-item">
                    <div class="cutoff-label">${esc(c.label || '')}</div>
                    <div><span class="cutoff-threshold">${esc(c.threshold || '')}</span></div>
                    <div class="cutoff-action">${esc(c.action || '')}</div>
                  </div>
                `
                )
                .join('')}
            </div>
          </div>
        </section>
      `;
    }

    // Full Reference Table
    let tableHtml = '';
    if (struct.rows.length > 0) {
      const colHeader = [struct.xLabel, ...struct.valueCols];
      tableHtml = `
        <section class="panel">
          <div class="panel-head">
            <h3>Reference Table</h3>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" id="tableExpandBtn" class="btn-ghost btn-compact" aria-pressed="${state.tableExpanded}">${state.tableExpanded ? 'Compact' : 'Expand'}</button>
              <span class="badge badge-neutral">${struct.rows.length} rows · tap row to plot</span>
            </div>
          </div>
          <div id="tableScrollHint" class="table-scroll-hint" hidden>Swipe table horizontally for more columns →</div>
          <div class="table-scroll${state.tableExpanded ? ' table-expanded' : ''}">
            <table class="ref-table" id="refTable">
              <thead><tr>${colHeader.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
              <tbody>
                ${struct.rows
                  .map((r, rIdx) => {
                    const cells = struct.valueCols.map((k) => {
                      const val = r.values ? r.values[k] : null;
                      return `<td>${val === null || val === undefined || val === '' ? '—' : esc(val)}</td>`;
                    }).join('');
                    return `<tr data-orig-idx="${rIdx}" data-row-x="${esc(r.x)}"><td>${esc(r.x)}</td>${cells}</tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>
      `;
    }

    el.detailContent.innerHTML = `
      <header class="detail-header">
        <div class="detail-title-wrap">
          <div class="detail-title-row">
            <h2 class="detail-title">${esc(item.title)}</h2>
            ${item.short_name ? `<span class="detail-short">${esc(item.short_name)}</span>` : ''}
          </div>
          <div class="detail-subtitle">
            <span>${esc(item.category || '')}</span>
            <span>· Trimester: ${esc(triDisp)}</span>
            <span>· Range: ${esc(gaDisp)}</span>
            <span>· Pop: ${esc(item.population || 'Unspecified')}</span>
          </div>
          <div class="detail-badges">${badges}</div>
        </div>
        <div class="detail-actions">
          <button type="button" id="detailPinBtn" class="btn-ghost">${isPinned ? '★ Pinned' : '☆ Pin'}</button>
          <button type="button" id="detailPrintBtn" class="btn-ghost">Print Sheet</button>
          ${extHref ? `<a class="btn-primary" href="${esc(extHref)}" target="_blank" rel="noopener noreferrer">Open Source ↗</a>` : ''}
        </div>
      </header>

      ${item.indian_note ? `<div class="india-callout"><strong>Indian Practice Note:</strong> ${esc(item.indian_note)}</div>` : ''}

      ${lookupPanelHtml}
      ${formulasHtml}
      ${cutoffsHtml}
      ${tableHtml}

      ${item.clinical_notes ? `
      <section class="panel">
        <div class="panel-head"><h3>Measurement Technique &amp; Clinical Notes</h3></div>
        <div class="panel-body"><div class="notes-text">${esc(item.clinical_notes)}</div></div>
      </section>` : ''}

      <section class="panel">
        <div class="panel-head">
          <h3>Source &amp; Verification</h3>
          <span class="badge badge-neutral">${esc((item.source && item.source.verification_status) || 'verified')}</span>
        </div>
        <div class="panel-body">
          <div class="source-grid">
            <div><strong>Citation</strong>${esc((item.source && item.source.citation) || '—')}</div>
            <div><strong>Origin Reference</strong>${extHref ? `<a href="${esc(extHref)}" target="_blank" rel="noopener noreferrer">${esc(extHref)}</a>` : esc((item.source && item.source.origin_ref) || '—')}</div>
            <div><strong>Origin Type</strong>${esc((item.source && item.source.origin_type) || '—')}</div>
            <div><strong>ID / Tags</strong><span class="tabular">${esc(item.id)}</span></div>
          </div>
        </div>
      </section>

      <div class="copy-report-bar">
        <span class="copy-preview" id="copyReportPreview"></span>
        <button type="button" id="copyReportBtn" class="btn-primary">Copy for Report</button>
      </div>
    `;

    // Wire actions
    document.getElementById('detailPinBtn').addEventListener('click', () => togglePin(item.id));
    document.getElementById('detailPrintBtn').addEventListener('click', () => window.print());
    document.getElementById('copyReportBtn').addEventListener('click', () => {
      copyText(document.getElementById('copyReportPreview').textContent || '');
    });

    const chartZoomBtn = document.getElementById('chartZoomBtn');
    if (chartZoomBtn) {
      chartZoomBtn.addEventListener('click', () => {
        state.chartExpanded = !state.chartExpanded;
        chartZoomBtn.textContent = state.chartExpanded ? 'Fit' : 'Wide View';
        chartZoomBtn.setAttribute('aria-pressed', String(state.chartExpanded));
        updateLookupView(item, struct);
      });
    }

    const tableExpandBtn = document.getElementById('tableExpandBtn');
    const tableScroll = el.detailContent.querySelector('.table-scroll');
    if (tableExpandBtn && tableScroll) {
      tableExpandBtn.addEventListener('click', () => {
        state.tableExpanded = !state.tableExpanded;
        tableScroll.classList.toggle('table-expanded', state.tableExpanded);
        tableExpandBtn.textContent = state.tableExpanded ? 'Compact' : 'Expand';
        tableExpandBtn.setAttribute('aria-pressed', String(state.tableExpanded));
        refreshTableScrollHint();
      });
    }

    if (struct.hasNumericX) {
      const xIn = document.getElementById('lookupXInput');
      const xSl = document.getElementById('lookupXSlider');
      const vIn = document.getElementById('lookupValInput');

      const onX = (raw) => {
        const n = toNum(raw);
        state.lookupX = n;
        if (n !== null) {
          xIn.value = String(n);
          xSl.value = String(Math.min(struct.maxX, Math.max(struct.minX, n)));
        }
        updateLookupView(item, struct);
      };
      xIn.addEventListener('input', (e) => {
        state.lookupX = toNum(e.target.value);
        if (state.lookupX !== null) xSl.value = String(Math.min(struct.maxX, Math.max(struct.minX, state.lookupX)));
        updateLookupView(item, struct);
      });
      xSl.addEventListener('input', (e) => onX(e.target.value));
      vIn.addEventListener('input', (e) => {
        state.lookupVal = toNum(e.target.value);
        updateLookupView(item, struct);
      });

      const refTable = document.getElementById('refTable');
      if (refTable) {
        refTable.querySelector('tbody').addEventListener('click', (e) => {
          const tr = e.target.closest('tr');
          if (!tr) return;
          const rx = toNum(tr.getAttribute('data-row-x'));
          if (rx !== null) {
            onX(rx);
            showToast(`Plotted ${struct.xLabel} = ${rx}`);
          }
        });
      }
      updateLookupView(item, struct);
    } else {
      const preview = document.getElementById('copyReportPreview');
      if (preview) preview.textContent = buildReportLine(item, struct, null, null, null);
    }

    requestAnimationFrame(refreshTableScrollHint);

    // Wire interactive formula cards
    formulas.forEach((f, fIdx) => {
      if (!f.js_expr) return;
      const inputs = el.detailContent.querySelectorAll(`[data-fm-idx="${fIdx}"]`);
      const resBox = document.getElementById(`fm_res_${fIdx}`);
      const valBox = document.getElementById(`fm_val_${fIdx}`);
      const errBox = document.getElementById(`fm_err_${fIdx}`);
      const recalc = () => {
        const scope = {};
        let allFilled = true;
        inputs.forEach((inp) => {
          const v = toNum(inp.value);
          if (v === null) allFilled = false;
          else scope[inp.getAttribute('data-fm-var')] = v;
        });
        if (!allFilled) {
          resBox.hidden = true;
          errBox.hidden = true;
          return;
        }
        try {
          const out = safeEvalMath(f.js_expr, scope);
          valBox.textContent = `${fmtNum(out)} ${f.unit || ''}`.trim();
          resBox.hidden = false;
          errBox.hidden = true;
        } catch (err) {
          resBox.hidden = true;
          errBox.textContent = `Cannot evaluate: ${err.message}`;
          errBox.hidden = false;
        }
      };
      inputs.forEach((inp) => inp.addEventListener('input', recalc));
      const copyBtn = el.detailContent.querySelector(`[data-copy-formula="${fIdx}"]`);
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          const txt = `${f.name || item.short_name || item.title}: ${valBox.textContent}`;
          copyText(txt);
        });
      }
      recalc();
    });
  }

  function updateLookupView(item, struct) {
    const outEl = document.getElementById('lookupOutput');
    const chartEl = document.getElementById('chartContainer');
    const previewEl = document.getElementById('copyReportPreview');
    const refTable = document.getElementById('refTable');
    if (!outEl) return;

    const res = lookupAtX(struct, state.lookupX);
    const evalRes = evaluateMeasurement(struct, res, state.lookupVal);

    if (!res) {
      outEl.innerHTML = `<span style="color:var(--text-muted);">Enter a valid ${esc(struct.xLabel)} value.</span>`;
    } else if (res.mode === 'out_of_range') {
      outEl.innerHTML = `<div class="interp-verdict abnormal">Outside table range (${esc(res.minX)}–${esc(res.maxX)}). No extrapolation performed.</div>`;
    } else {
      const modeBadge =
        res.mode === 'interpolated'
          ? `<span class="badge badge-warn">Interpolated between ${esc(res.loX)} &amp; ${esc(res.hiX)}</span>`
          : `<span class="badge badge-ok">Exact table row</span>`;
      const boxes = struct.valueCols
        .map((k) => {
          const v = res.values[k];
          const disp = isFiniteNum(v) ? fmtNum(v) : v !== null && v !== undefined ? esc(v) : '—';
          return `<div class="stat-box"><div class="lbl">${esc(k)}</div><div class="val">${disp}</div></div>`;
        })
        .join('');
      const verdictHtml = evalRes
        ? `<div class="interp-verdict ${esc(evalRes.severity)}"><span>Measured <strong>${esc(fmtNum(state.lookupVal))}</strong>: ${esc(evalRes.summary)}</span><span class="badge ${evalRes.severity === 'normal' ? 'badge-ok' : evalRes.severity === 'borderline' ? 'badge-warn' : 'badge-bad'}">${esc(evalRes.severity)}</span></div>`
        : '';
      outEl.innerHTML = `
        <div class="lookup-status">
          <strong>${esc(struct.xLabel)} = <span class="tabular">${esc(fmtNum(res.x))}</span></strong>
          ${modeBadge}
        </div>
        <div class="lookup-grid">${boxes}</div>
        ${verdictHtml}
      `;
    }

    // Highlight exact or bounding rows in table
    if (refTable) {
      refTable.querySelectorAll('tbody tr').forEach((tr) => {
        const idx = Number(tr.getAttribute('data-orig-idx'));
        tr.classList.toggle('row-exact', Boolean(res && res.exactOrigIdx === idx));
        tr.classList.toggle('row-bound', Boolean(res && res.boundOrigIdxs && res.boundOrigIdxs.includes(idx)));
      });
    }

    // Update SVG curve
    if (chartEl) {
      const svgHtml = buildSvgCurve(struct, item, state.lookupX, state.lookupVal, evalRes);
      chartEl.innerHTML = svgHtml;
      const zoomBtn = document.getElementById('chartZoomBtn');
      if (zoomBtn) zoomBtn.hidden = !svgHtml;
    }

    // Update Copy-for-Report line
    if (previewEl) {
      previewEl.textContent = buildReportLine(item, struct, res, state.lookupVal, evalRes);
    }
  }

  function togglePin(id) {
    if (state.pinned.includes(id)) {
      state.pinned = state.pinned.filter((p) => p !== id);
      showToast('Unpinned');
    } else {
      state.pinned = [id, ...state.pinned].slice(0, 12);
      showToast('Pinned to workstation rail');
    }
    writeStorage(LS_PINNED, state.pinned);
    renderPinnedRail();
    renderResultsList();
    const btn = document.getElementById('detailPinBtn');
    if (btn && state.selectedId === id) {
      btn.textContent = state.pinned.includes(id) ? '★ Pinned' : '☆ Pin';
    }
  }

  /* ---------------- Quick Bedside Calculators ---------------- */
  function findMergedFormula(matcher) {
    for (const n of state.nomograms) {
      for (const f of n.formulas || []) {
        if (!f.js_expr) continue;
        if (matcher(n, f)) return { nomogram: n, formula: f };
      }
    }
    return null;
  }

  const CALC_TABS = [
    { id: 'edd', label: 'EDD / GA (LMP)' },
    { id: 'cpr', label: 'CPR / UCR' },
    { id: 'zscore', label: 'Z-score ↔ %' },
    { id: 'cvr', label: 'CVR (CPAM)' },
    { id: 'lhr', label: 'LHR (CDH)' },
    { id: 'hadlock', label: 'EFW Hadlock' },
    { id: 'mcaps', label: 'MCA-PSV MoM' },
    { id: 'crl', label: 'CRL Dating' },
  ];

  function openCalcModal() {
    if (!el.calcModal || !el.calcModal.hidden) return;
    state.lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el.calcModal.hidden = false;
    document.body.classList.add('modal-open');
    try {
      if (!history.state || history.state.nomoLayer !== 'calc') {
        history.pushState({ nomoLayer: 'calc' }, '');
      }
    } catch {
      /* ignore history errors in restricted origins */
    }
    renderCalcTabs();
    renderCalcTab(state.activeCalcTab);
    el.closeCalcBtn?.focus({ preventScroll: true });
  }

  function closeCalcModal(fromPopState = false) {
    if (!el.calcModal || el.calcModal.hidden) return;
    el.calcModal.hidden = true;
    document.body.classList.remove('modal-open');
    if (!fromPopState) {
      try {
        if (history.state && history.state.nomoLayer === 'calc') {
          history.back();
        }
      } catch {
        /* ignore history errors */
      }
    }
    const prev = state.lastFocusedBeforeModal;
    state.lastFocusedBeforeModal = null;
    if (prev && typeof prev.focus === 'function' && prev.isConnected) {
      prev.focus({ preventScroll: true });
    }
  }

  function renderCalcTabs() {
    el.calcTabs.innerHTML = CALC_TABS.map(
      (t) => `<button type="button" class="calc-tab ${t.id === state.activeCalcTab ? 'active' : ''}" role="tab" aria-selected="${t.id === state.activeCalcTab}" data-calc-tab="${t.id}">${esc(t.label)}</button>`
    ).join('');
  }

  function resolveCanonicalFormula(spec) {
    const n = state.nomograms.find((item) => item.id === spec.id);
    if (!n || !Array.isArray(n.formulas)) return null;
    const f = n.formulas[spec.formulaIndex];
    if (!f || !f.js_expr) return null;
    return { nomogram: n, formula: f, label: spec.label || f.name || n.title, clinicalHint: spec.clinicalHint || null, interpretFn: spec.interpretFn || null };
  }

  function renderMergedFormulaOptions(tabTitle, specs, fallbackMatcher, description) {
    const options = specs.map(resolveCanonicalFormula).filter(Boolean);
    if (options.length === 0) {
      const fb = fallbackMatcher ? findMergedFormula(fallbackMatcher) : null;
      if (fb) options.push({ ...fb, label: fb.formula.name || fb.nomogram.title, clinicalHint: null, interpretFn: null });
    }
    if (options.length === 0) {
      el.calcBody.innerHTML = `
        <div class="empty-state" style="padding:24px 8px;">
          <h3>${esc(tabTitle)} — Pending Verified Shard Formula</h3>
          <p>${esc(description)}</p>
          <p>To avoid unverified hardcoded regression coefficients, this tab automatically binds as soon as <code>site/data/nomograms.json</code> contains the verified primary-source <code>js_expr</code> equation.</p>
        </div>
      `;
      return;
    }

    let activeIdx = 0;
    const drawOption = (idx) => {
      activeIdx = idx;
      const picked = options[idx];
      const { nomogram, formula } = picked;
      const vars = extractFormulaVars(formula.js_expr);
      const selectorHtml =
        options.length > 1
          ? `<div class="field" style="margin-bottom:10px;"><label for="qcFormulaSelect">Equation</label><select id="qcFormulaSelect">${options
              .map((o, i) => `<option value="${i}" ${i === idx ? 'selected' : ''}>${esc(o.label)}</option>`)
              .join('')}</select></div>`
          : '';
      el.calcBody.innerHTML = `
        ${selectorHtml}
        <div class="formula-card">
          <div class="formula-name">${esc(formula.name || nomogram.title)} <span class="badge badge-ok">Verified from ${esc(nomogram._shard || 'merged')}</span></div>
          <div class="formula-expr">${esc(formula.expression || formula.js_expr)}</div>
          ${formula.variables ? `<div class="formula-vars">${esc(formula.variables)}</div>` : ''}
          <div class="calc-grid">
            ${vars.map((v) => `<div class="field"><label for="qc_${esc(v)}">${esc(v)}</label><input id="qc_${esc(v)}" type="number" inputmode="decimal" step="any" data-qc-var="${esc(v)}" placeholder="${esc(v)}"></div>`).join('')}
          </div>
          <div class="formula-result-row" id="qcResRow" hidden>
            <div><div style="font-size:10.5px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">Result</div><div class="formula-result-val" id="qcResVal">—</div><div id="qcResHint" style="font-size:12px;margin-top:3px;color:var(--text-muted);"></div></div>
            <button type="button" class="btn-primary" id="qcCopyBtn">Copy for Report</button>
          </div>
          ${picked.clinicalHint ? `<div class="calc-note">${esc(picked.clinicalHint)}</div>` : ''}
          <div class="calc-note">Source: ${esc((nomogram.source && nomogram.source.citation) || '')}</div>
        </div>
      `;
      const sel = document.getElementById('qcFormulaSelect');
      if (sel) sel.addEventListener('change', (e) => drawOption(Number(e.target.value) || 0));

      const inputs = el.calcBody.querySelectorAll('[data-qc-var]');
      const hintEl = document.getElementById('qcResHint');
      const update = () => {
        const scope = {};
        let ok = true;
        inputs.forEach((inp) => {
          const val = toNum(inp.value);
          if (val === null) ok = false;
          else scope[inp.getAttribute('data-qc-var')] = val;
        });
        const row = document.getElementById('qcResRow');
        if (!ok) {
          row.hidden = true;
          return;
        }
        try {
          const out = safeEvalMath(formula.js_expr, scope);
          document.getElementById('qcResVal').textContent = `${fmtNum(out)} ${formula.unit || ''}`.trim();
          if (hintEl) hintEl.textContent = picked.interpretFn ? picked.interpretFn(out, scope) : '';
          row.hidden = false;
        } catch {
          row.hidden = true;
        }
      };
      inputs.forEach((inp) => inp.addEventListener('input', update));
      document.getElementById('qcCopyBtn').addEventListener('click', () => {
        const extra = hintEl && hintEl.textContent ? ` (${hintEl.textContent})` : '';
        copyText(`${picked.label}: ${document.getElementById('qcResVal').textContent}${extra}`);
      });
    };
    drawOption(activeIdx);
  }

  function renderCalcTab(tabId) {
    state.activeCalcTab = tabId;
    let activeTabBtn = null;
    el.calcTabs.querySelectorAll('.calc-tab').forEach((b) => {
      const isActive = b.getAttribute('data-calc-tab') === tabId;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', String(isActive));
      if (isActive) activeTabBtn = b;
    });
    if (activeTabBtn && typeof activeTabBtn.scrollIntoView === 'function') {
      activeTabBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }

    if (tabId === 'edd') {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      el.calcBody.innerHTML = `
        <div class="calc-grid">
          <div class="field"><label for="qcLmp">LMP Date</label><input id="qcLmp" type="date"></div>
          <div class="field"><label for="qcScanDate">Scan / Reference Date</label><input id="qcScanDate" type="date" value="${today}"></div>
          <div class="field"><label for="qcCycle">Cycle Length (days)</label><input id="qcCycle" type="number" inputmode="numeric" min="20" max="45" value="28"></div>
        </div>
        <div class="formula-result-row" id="eddOut" hidden>
          <div><div style="font-size:10.5px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">GA &amp; EDD (Naegele adjusted)</div><div class="formula-result-val" id="eddVal">—</div></div>
          <button type="button" class="btn-primary" id="eddCopy">Copy</button>
        </div>
        <p class="calc-note">Standard calendar math: EDD = LMP + 280 days + (cycle length − 28 days).</p>
      `;
      const calc = () => {
        const lmpStr = document.getElementById('qcLmp').value;
        const refStr = document.getElementById('qcScanDate').value;
        const cyc = toNum(document.getElementById('qcCycle').value) || 28;
        const row = document.getElementById('eddOut');
        if (!lmpStr || !refStr) { row.hidden = true; return; }
        const lmp = new Date(lmpStr + 'T00:00:00Z');
        const ref = new Date(refStr + 'T00:00:00Z');
        const adj = cyc - 28;
        const edd = new Date(lmp.getTime() + (280 + adj) * 86400000);
        const days = Math.round((ref.getTime() - lmp.getTime()) / 86400000) - adj;
        if (!Number.isFinite(days) || days < 0 || days > 320) {
          document.getElementById('eddVal').textContent = `EDD: ${edd.toISOString().slice(0, 10)}`;
        } else {
          const w = Math.floor(days / 7);
          const d = days % 7;
          document.getElementById('eddVal').textContent = `GA ${w}+${d} wks · EDD ${edd.toISOString().slice(0, 10)}`;
        }
        row.hidden = false;
      };
      ['qcLmp', 'qcScanDate', 'qcCycle'].forEach((id) => document.getElementById(id).addEventListener('input', calc));
      document.getElementById('eddCopy').addEventListener('click', () => copyText(document.getElementById('eddVal').textContent));
      return;
    }

    if (tabId === 'cpr') {
      el.calcBody.innerHTML = `
        <div class="calc-grid">
          <div class="field"><label for="qcMca">MCA PI</label><input id="qcMca" type="number" inputmode="decimal" step="0.01" placeholder="e.g. 1.60"></div>
          <div class="field"><label for="qcUa">UA PI</label><input id="qcUa" type="number" inputmode="decimal" step="0.01" placeholder="e.g. 1.05"></div>
        </div>
        <div class="formula-result-row" id="cprOut" hidden>
          <div><div style="font-size:10.5px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">CPR &amp; UCR</div><div class="formula-result-val" id="cprVal">—</div></div>
          <button type="button" class="btn-primary" id="cprCopy">Copy</button>
        </div>
        <p class="calc-note">Exact algebraic definitions: CPR = MCA PI / UA PI; UCR = UA PI / MCA PI. Always interpret against GA-specific centile chart (search <strong>CPR</strong>).</p>
      `;
      const calc = () => {
        const mca = toNum(document.getElementById('qcMca').value);
        const ua = toNum(document.getElementById('qcUa').value);
        const row = document.getElementById('cprOut');
        if (mca === null || ua === null || ua <= 0 || mca <= 0) { row.hidden = true; return; }
        const cpr = mca / ua;
        const ucr = ua / mca;
        document.getElementById('cprVal').textContent = `CPR ${cpr.toFixed(2)} · UCR ${ucr.toFixed(2)}`;
        row.hidden = false;
      };
      ['qcMca', 'qcUa'].forEach((id) => document.getElementById(id).addEventListener('input', calc));
      document.getElementById('cprCopy').addEventListener('click', () => copyText(document.getElementById('cprVal').textContent));
      return;
    }

    if (tabId === 'zscore') {
      el.calcBody.innerHTML = `
        <div class="calc-grid">
          <div class="field"><label for="qcZ">Z-score (SD)</label><input id="qcZ" type="number" inputmode="decimal" step="0.01" placeholder="e.g. -1.645"></div>
          <div class="field"><label for="qcPct">Percentile (0–100)</label><input id="qcPct" type="number" inputmode="decimal" step="0.1" min="0.01" max="99.99" placeholder="e.g. 5.0"></div>
        </div>
        <p class="calc-note">Exact standard normal conversion (bidirectional). ±1.645 SD ≈ 5th / 95th centile; ±1.96 SD ≈ 2.5th / 97.5th centile; ±2.0 SD ≈ 2.3rd / 97.7th centile.</p>
      `;
      const zIn = document.getElementById('qcZ');
      const pIn = document.getElementById('qcPct');
      zIn.addEventListener('input', () => {
        const z = toNum(zIn.value);
        if (z === null) { pIn.value = ''; return; }
        pIn.value = (normCDF(z) * 100).toFixed(2);
      });
      pIn.addEventListener('input', () => {
        const p = toNum(pIn.value);
        if (p === null || p <= 0 || p >= 100) { zIn.value = ''; return; }
        zIn.value = normInv(p / 100).toFixed(3);
      });
      return;
    }

    if (tabId === 'cvr') {
      el.calcBody.innerHTML = `
        <div class="calc-grid">
          <div class="field"><label for="cvrL">Length (cm)</label><input id="cvrL" type="number" inputmode="decimal" step="0.01"></div>
          <div class="field"><label for="cvrW">Width (cm)</label><input id="cvrW" type="number" inputmode="decimal" step="0.01"></div>
          <div class="field"><label for="cvrH">Height (cm)</label><input id="cvrH" type="number" inputmode="decimal" step="0.01"></div>
          <div class="field"><label for="cvrHC">HC (cm)</label><input id="cvrHC" type="number" inputmode="decimal" step="0.1"></div>
        </div>
        <div class="formula-result-row" id="cvrOut" hidden>
          <div><div style="font-size:10.5px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">CPAM Volume Ratio (Crombleholme)</div><div class="formula-result-val" id="cvrVal">—</div></div>
          <button type="button" class="btn-primary" id="cvrCopy">Copy</button>
        </div>
        <p class="calc-note">CVR = (L × W × H × 0.52) / HC (all in cm). Verify hydrops risk cutoff against the CVR nomogram entry in search results.</p>
      `;
      const calc = () => {
        const L = toNum(document.getElementById('cvrL').value);
        const W = toNum(document.getElementById('cvrW').value);
        const H = toNum(document.getElementById('cvrH').value);
        const HC = toNum(document.getElementById('cvrHC').value);
        const row = document.getElementById('cvrOut');
        if ([L, W, H, HC].some((v) => v === null || v <= 0)) { row.hidden = true; return; }
        const cvr = (L * W * H * 0.52) / HC;
        document.getElementById('cvrVal').textContent = `CVR ${cvr.toFixed(2)}`;
        row.hidden = false;
      };
      ['cvrL', 'cvrW', 'cvrH', 'cvrHC'].forEach((id) => document.getElementById(id).addEventListener('input', calc));
      document.getElementById('cvrCopy').addEventListener('click', () => copyText(document.getElementById('cvrVal').textContent));
      return;
    }

    if (tabId === 'lhr') {
      el.calcBody.innerHTML = `
        <div class="calc-grid">
          <div class="field"><label for="lhrA">Lung D1 (mm)</label><input id="lhrA" type="number" inputmode="decimal" step="0.1"></div>
          <div class="field"><label for="lhrB">Lung D2 (mm)</label><input id="lhrB" type="number" inputmode="decimal" step="0.1"></div>
          <div class="field"><label for="lhrHC">HC (mm)</label><input id="lhrHC" type="number" inputmode="decimal" step="0.1"></div>
        </div>
        <div class="formula-result-row" id="lhrOut" hidden>
          <div><div style="font-size:10.5px;text-transform:uppercase;color:var(--text-muted);font-weight:700;">Observed LHR (longest axis product)</div><div class="formula-result-val" id="lhrVal">—</div></div>
          <button type="button" class="btn-primary" id="lhrCopy">Copy</button>
        </div>
        <p class="calc-note">Observed LHR = (D1 × D2) / HC (mm). Search <strong>o/e LHR</strong> for GA-expected denominator (Jani/Peralta).</p>
      `;
      const calc = () => {
        const A = toNum(document.getElementById('lhrA').value);
        const B = toNum(document.getElementById('lhrB').value);
        const HC = toNum(document.getElementById('lhrHC').value);
        const row = document.getElementById('lhrOut');
        if ([A, B, HC].some((v) => v === null || v <= 0)) { row.hidden = true; return; }
        const lhr = (A * B) / HC;
        document.getElementById('lhrVal').textContent = `LHR ${lhr.toFixed(2)}`;
        row.hidden = false;
      };
      ['lhrA', 'lhrB', 'lhrHC'].forEach((id) => document.getElementById(id).addEventListener('input', calc));
      document.getElementById('lhrCopy').addEventListener('click', () => copyText(document.getElementById('lhrVal').textContent));
      return;
    }

    if (tabId === 'hadlock') {
      renderMergedFormulaOptions(
        'EFW Hadlock',
        [
          { id: 'mfb-efw-hadlock4', formulaIndex: 0, label: 'Hadlock 4 (1985 — BPD, HC, AC, FL in mm; 0.0424)', clinicalHint: 'Inputs in mm. Uses updated FMB 0.0424 coefficient matching standard obstetrics workstations.' },
          { id: 'classic-hadlock-1985-efw-1-to-4', formulaIndex: 3, label: 'Hadlock 4 (1985 — BPD, HC, AC, FL in cm)', clinicalHint: 'Inputs in cm.' },
          { id: 'classic-hadlock-1985-efw-1-to-4', formulaIndex: 2, label: 'Hadlock 3 (1985 — HC, AC, FL in cm)', clinicalHint: 'Inputs in cm (useful when BPD is unreliable).' },
          { id: 'classic-hadlock-1985-efw-1-to-4', formulaIndex: 1, label: 'Hadlock 2 (1985 — BPD, AC, FL in cm)', clinicalHint: 'Inputs in cm.' },
          { id: 'classic-hadlock-1985-efw-1-to-4', formulaIndex: 0, label: 'Hadlock 1 (1985 — AC, FL in cm)', clinicalHint: 'Inputs in cm.' },
          { id: 'peri-fetal-biometry-hadlock-efw', formulaIndex: 4, label: 'Shepard (1982 — BPD, AC in cm)', clinicalHint: 'Inputs in cm.' },
        ],
        (n, f) => /hadlock 4/i.test(f.name) && /efw|weight/i.test(n.title + ' ' + f.name),
        'Binds to the verified Hadlock 1–4 EFW regression formulas.'
      );
      return;
    }
    if (tabId === 'mcaps') {
      const anemiaNote = (mom) => {
        if (mom >= 1.5) return '≥ 1.50 MoM — High risk for moderate–severe fetal anemia';
        if (mom >= 1.29) return '1.29–1.49 MoM — Mild anemia / close surveillance';
        return '< 1.29 MoM — Within expected range for GA';
      };
      renderMergedFormulaOptions(
        'MCA-PSV MoM',
        [
          { id: 'mfb-anemia-mca-psv-mari2000', formulaIndex: 0, label: 'MCA-PSV MoM (Mari 2000 — PSV cm/s & GA wks)', clinicalHint: 'Standard anemia threshold: ≥ 1.50 MoM suggests moderate–severe fetal anemia.', interpretFn: anemiaNote },
          { id: 'classic-mari-2000-mca-psv', formulaIndex: 0, label: 'Expected Median MCA-PSV (cm/s from GA wks)', clinicalHint: 'Expected 1.0 MoM median velocity.' },
        ],
        (n, f) => /mari/i.test(n.title + ' ' + f.name) && /mom/i.test(f.name),
        'Binds to the verified Mari et al. 2000 MCA-PSV median & MoM equations.'
      );
      return;
    }
    if (tabId === 'crl') {
      const wksNote = (w) => {
        const days = Math.round(w * 7);
        return `≈ ${Math.floor(days / 7)}+${days % 7} wks (${days} days)`;
      };
      const daysNote = (d) => {
        const rd = Math.round(d);
        return `≈ ${Math.floor(rd / 7)}+${rd % 7} wks`;
      };
      renderMergedFormulaOptions(
        'CRL Dating',
        [
          { id: 'garbhini-ga1-indian-crl-dating', formulaIndex: 1, label: 'Indian Garbhini-GA1 (CRL in mm → weeks)', clinicalHint: 'India-validated first-trimester CRL dating model (GARBH-Ini cohort).', interpretFn: wksNote },
          { id: 'ig21st-ga-from-crl', formulaIndex: 2, label: 'INTERGROWTH-21st (CRL in mm → weeks)', clinicalHint: 'Includes Nagpur, India cohort.', interpretFn: wksNote },
          { id: 'mfb-dating-crl-robinson', formulaIndex: 0, label: 'Robinson & Fleming 1975 / BMUS 2008 (mm → days)', clinicalHint: 'Calibrated 1.037 factor.', interpretFn: daysNote },
          { id: 'classic-crl-hadlock-1992', formulaIndex: 0, label: 'Hadlock 1992 (CRL in mm → weeks)', clinicalHint: 'Widely used international reference.', interpretFn: wksNote },
        ],
        (n, f) => /garbhini|robinson|hadlock 1992/i.test(n.title + ' ' + f.name),
        'Binds to the verified CRL gestational-age dating equations.'
      );
    }
  }

  /* ---------------- Data Loader ---------------- */
  async function loadData() {
    try {
      const [nomoResp, metaResp] = await Promise.all([
        fetch(DATA_URL, { cache: 'no-cache' }),
        fetch(META_URL, { cache: 'no-cache' }).catch(() => null),
      ]);
      if (!nomoResp.ok) throw new Error(`HTTP ${nomoResp.status} fetching ${DATA_URL}`);
      const payload = await nomoResp.json();
      state.nomograms = Array.isArray(payload) ? payload : Array.isArray(payload.nomograms) ? payload.nomograms : [];
      state.meta = metaResp && metaResp.ok ? await metaResp.json() : null;
      state.indexed = buildSearchIndex(state.nomograms);
      state.loadError = null;

      // Populate category dropdown dynamically
      const cats = Array.from(new Set(state.nomograms.map((n) => n.category).filter(Boolean))).sort();
      el.categoryFilter.innerHTML =
        '<option value="all">All Categories</option>' +
        cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');

      const indianCount = state.nomograms.filter((n) => n.indian_priority === 'high').length;
      const tblCount = state.indexed.filter((i) => i.hasTable).length;
      if (state.nomograms.length > 0) {
        el.datasetMeta.textContent = `${state.nomograms.length} nomograms · ${tblCount} tables · ${indianCount} Indian high-priority`;
      } else {
        el.datasetMeta.textContent = 'Ready — awaiting verified shard merge';
      }
    } catch (err) {
      state.nomograms = [];
      state.indexed = [];
      state.loadError = err.message || 'Fetch error';
      el.datasetMeta.textContent = 'Dataset not loaded';
    }

    renderPinnedRail();
    runSearch(false);
  }

  /* ---------------- Event Wiring ---------------- */
  function wireEvents() {
    // Theme
    applyTheme(readStorage(LS_THEME, 'dark'));
    el.themeToggleBtn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });

    // Indian priority toggle
    const syncBoostBtn = () => {
      el.indianBoostBtn.classList.toggle('active', state.indianBoost);
      el.indianBoostBtn.setAttribute('aria-pressed', String(state.indianBoost));
    };
    syncBoostBtn();
    el.indianBoostBtn.addEventListener('click', () => {
      state.indianBoost = !state.indianBoost;
      writeStorage(LS_BOOST, state.indianBoost);
      syncBoostBtn();
      runSearch(true);
      showToast(state.indianBoost ? 'Indian Priority Boost ON' : 'Indian Priority Boost OFF');
    });

    // Search
    if (isDesktopFinePointer() && el.searchInput && document.activeElement === document.body) {
      el.searchInput.focus({ preventScroll: true });
    }
    el.searchInput.addEventListener('input', (e) => {
      if (window.innerWidth <= 1024 && document.body.classList.contains('mobile-detail-open')) {
        closeMobileDetail(false, { restoreScroll: false });
      }
      state.filters.query = e.target.value;
      runSearch(false);
    });
    el.clearSearchBtn.addEventListener('click', () => {
      el.searchInput.value = '';
      state.filters.query = '';
      runSearch(false);
      if (isDesktopFinePointer()) el.searchInput.focus();
    });

    // Quick term shortcuts
    document.querySelectorAll('.qterm').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.innerWidth <= 1024 && document.body.classList.contains('mobile-detail-open')) {
          closeMobileDetail(false, { restoreScroll: false });
        }
        const q = btn.getAttribute('data-query') || '';
        el.searchInput.value = q;
        state.filters.query = q;
        runSearch(false);
        if (isDesktopFinePointer()) el.searchInput.focus();
      });
    });

    // Filters
    el.categoryFilter.addEventListener('change', (e) => {
      state.filters.category = e.target.value;
      runSearch(false);
    });

    document.querySelectorAll('.chip-strip').forEach((strip) => {
      const key = strip.getAttribute('data-filter');
      strip.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        strip.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.filters[key] = chip.getAttribute('data-value');
        runSearch(false);
      });
    });

    el.resetFiltersBtn?.addEventListener('click', resetAllFilters);
    el.mobileResetFiltersBtn?.addEventListener('click', resetAllFilters);
    el.mobileFiltersToggleBtn?.addEventListener('click', () => {
      setMobileFiltersOpen(!document.body.classList.contains('mobile-filters-open'));
    });
    el.mobileFiltersDoneBtn?.addEventListener('click', () => setMobileFiltersOpen(false));
    syncFilterSummary();

    // Pinned rail delegation
    el.pinnedRailContent.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-id]');
      if (btn) selectNomogram(btn.getAttribute('data-open-id'), true);
    });

    // Results list delegation (click + keyboard Enter/Space on listbox option)
    el.resultsList.addEventListener('click', (e) => {
      const pinBtn = e.target.closest('[data-pin-id]');
      if (pinBtn) {
        e.stopPropagation();
        togglePin(pinBtn.getAttribute('data-pin-id'));
        return;
      }
      const card = e.target.closest('.result-card');
      if (card) selectNomogram(card.getAttribute('data-id'), true);
    });
    el.resultsList.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.result-card');
      if (!card || e.target.closest('[data-pin-id]')) return;
      e.preventDefault();
      selectNomogram(card.getAttribute('data-id'), true);
      if (e.key === 'Enter' && window.innerWidth > 1024) {
        const lx = document.getElementById('lookupXInput');
        if (lx) lx.focus();
      }
    });

    el.mobileBackBtn?.addEventListener('click', () => closeMobileDetail(false));
    el.mobileDetailCalcBtn?.addEventListener('click', openCalcModal);

    // Quick Calc modal
    el.openCalcBtn?.addEventListener('click', openCalcModal);
    el.closeCalcBtn?.addEventListener('click', () => closeCalcModal(false));
    el.calcModal?.addEventListener('click', (e) => {
      if (e.target === el.calcModal) closeCalcModal(false);
    });
    el.calcTabs?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-calc-tab]');
      if (btn) renderCalcTab(btn.getAttribute('data-calc-tab'));
    });

    // Browser / Android back button integration for detail & modal layers
    window.addEventListener('popstate', (e) => {
      const layer = e.state && e.state.nomoLayer;
      if (!el.calcModal.hidden && layer !== 'calc') {
        closeCalcModal(true);
        return;
      }
      if (document.body.classList.contains('mobile-detail-open') && layer !== 'detail') {
        closeMobileDetail(true);
      }
    });

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        el.searchInput.focus();
        el.searchInput.select();
        return;
      }
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        el.searchInput.focus();
        return;
      }
      if (e.key === 'Escape') {
        if (!el.calcModal.hidden) {
          closeCalcModal(false);
        } else if (document.body.classList.contains('mobile-filters-open')) {
          setMobileFiltersOpen(false);
        } else if (document.body.classList.contains('mobile-detail-open')) {
          closeMobileDetail(false);
        } else if (state.filters.query) {
          el.searchInput.value = '';
          state.filters.query = '';
          runSearch(false);
        }
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!el.calcModal.hidden) return;
        // Allow arrow keys inside number/range/select inputs
        if (inInput && e.target !== el.searchInput) return;
        if (state.results.length === 0) return;
        e.preventDefault();
        const curIdx = state.results.findIndex((r) => r.item.id === state.selectedId);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = curIdx < 0 ? 0 : Math.min(state.results.length - 1, Math.max(0, curIdx + delta));
        const nextId = state.results[nextIdx].item.id;
        selectNomogram(nextId, false);
        const activeCard = el.resultsList.querySelector(`.result-card[data-id="${CSS.escape(nextId)}"]`);
        if (activeCard) activeCard.scrollIntoView({ block: 'nearest' });
        return;
      }

      if (e.key === 'Enter' && e.target === el.searchInput) {
        if (state.results.length > 0) {
          e.preventDefault();
          const targetId = state.selectedId && state.results.some((r) => r.item.id === state.selectedId)
            ? state.selectedId
            : state.results[0].item.id;
          selectNomogram(targetId, true);
          if (isDesktopFinePointer()) {
            const lx = document.getElementById('lookupXInput');
            if (lx) lx.focus();
          }
        }
      }
    });

    // Keep sticky offsets synced with actual .topbar height and clean up responsive state on resize
    const topbar = document.querySelector('.topbar');
    syncTopbarHeight();
    if (topbar && typeof ResizeObserver === 'function') {
      new ResizeObserver(syncTopbarHeight).observe(topbar);
    }

    let resizeTimer = null;
    const handleResponsiveResize = () => {
      syncTopbarHeight();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.innerWidth > 1024 && document.body.classList.contains('mobile-detail-open')) {
          document.body.classList.remove('mobile-detail-open');
          if (el.mobileDetailTitle) el.mobileDetailTitle.textContent = '';
          try {
            if (history.state && history.state.nomoLayer === 'detail') {
              history.replaceState(null, '');
            }
          } catch {
            /* ignore history errors */
          }
        }
        if (window.innerWidth > 768 && document.body.classList.contains('mobile-filters-open')) {
          setMobileFiltersOpen(false);
        }
        syncTopbarHeight();
        if (state.currentItem && state.currentStruct && state.currentStruct.hasNumericX && !state.chartExpanded) {
          const nextCompact = getChartContainerInnerWidth() < 460;
          if (state.lastChartCompact !== null && nextCompact !== state.lastChartCompact) {
            updateLookupView(state.currentItem, state.currentStruct);
          }
        }
        refreshTableScrollHint();
      }, 150);
    };
    window.addEventListener('resize', handleResponsiveResize);
    window.addEventListener('orientationchange', handleResponsiveResize);

    window.addEventListener('online', updateOfflineIndicator);
    window.addEventListener('offline', updateOfflineIndicator);
    updateOfflineIndicator();
  }

  /* ---------------- Bootstrap ---------------- */
  wireEvents();
  registerSW();
  loadData();
})();

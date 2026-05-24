/* ── State ──────────────────────────────────────────────── */
const state = {
  current:    '0',   // number being entered
  previous:   null,  // previous operand
  operator:   null,  // pending operator
  justEquals: false, // whether = was just pressed
};

/* ── DOM refs ───────────────────────────────────────────── */
const resultEl    = document.getElementById('result');
const expressionEl = document.getElementById('expression');

/* ── Helpers ────────────────────────────────────────────── */
function formatNumber(n) {
  const s = parseFloat(n.toPrecision(12)).toString();
  return s.length > 12 ? parseFloat(n.toPrecision(9)).toString() : s;
}

function updateDisplay() {
  let display = state.current;
  // show commas for large integers (display only)
  const num = parseFloat(display);
  if (!isNaN(num) && !display.endsWith('.') && display !== 'Error') {
    const parts = display.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    display = parts.join('.');
  }
  resultEl.textContent = display;
}

function setExpression(str) {
  expressionEl.textContent = str;
}

function pulseResult() {
  resultEl.classList.remove('pulse');
  void resultEl.offsetWidth;
  resultEl.classList.add('pulse');
}

function clearActiveOperator() {
  document.querySelectorAll('.btn.operator').forEach(b => b.classList.remove('active'));
}

function markActiveOperator(op) {
  clearActiveOperator();
  document.querySelectorAll('.btn.operator').forEach(b => {
    if (b.dataset.value === op) b.classList.add('active');
  });
}

/* ── Core logic ─────────────────────────────────────────── */
function calculate(a, b, op) {
  switch (op) {
    case '+': return a + b;
    case '−': return a - b;
    case '×': return a * b;
    case '÷': return b === 0 ? null : a / b;
    default:  return b;
  }
}

function handleNumber(digit) {
  clearActiveOperator();
  if (state.justEquals) {
    state.current = digit;
    state.previous = null;
    state.operator = null;
    state.justEquals = false;
    setExpression('');
  } else if (state.current === '0' && digit !== '.') {
    state.current = digit;
  } else if (state.current.length < 15) {
    state.current += digit;
  }
  updateDisplay();
}

function handleDecimal() {
  if (state.justEquals) { state.current = '0.'; state.justEquals = false; updateDisplay(); return; }
  if (!state.current.includes('.')) {
    state.current += '.';
    updateDisplay();
  }
}

function handleOperator(op) {
  state.justEquals = false;

  if (state.operator && state.previous !== null) {
    // chain: evaluate pending operation first
    const result = calculate(parseFloat(state.previous), parseFloat(state.current), state.operator);
    if (result === null) { state.current = 'Error'; updateDisplay(); return; }
    const formatted = formatNumber(result);
    setExpression(`${formatted} ${op}`);
    state.previous = formatted;
    state.current  = formatted;
  } else {
    state.previous = state.current;
    setExpression(`${state.current} ${op}`);
  }

  state.operator = op;
  markActiveOperator(op);

  // next number entry will replace current
  state._waitingForOperand = true;
  updateDisplay();
}

function handleEquals() {
  if (!state.operator || state.previous === null) return;

  const a = parseFloat(state.previous);
  const b = parseFloat(state.current);
  const result = calculate(a, b, state.operator);

  if (result === null) {
    setExpression(`${state.previous} ${state.operator} ${state.current} =`);
    state.current = 'Error';
  } else {
    const formatted = formatNumber(result);
    setExpression(`${state.previous} ${state.operator} ${state.current} =`);
    state.current = formatted;
  }

  state.previous  = null;
  state.operator  = null;
  state.justEquals = true;
  clearActiveOperator();
  updateDisplay();
  pulseResult();
}

function handleClear() {
  state.current    = '0';
  state.previous   = null;
  state.operator   = null;
  state.justEquals = false;
  clearActiveOperator();
  setExpression('');
  updateDisplay();
}

function handleSign() {
  if (state.current === '0' || state.current === 'Error') return;
  state.current = state.current.startsWith('-')
    ? state.current.slice(1)
    : '-' + state.current;
  updateDisplay();
}

function handlePercent() {
  if (state.current === 'Error') return;
  const n = parseFloat(state.current) / 100;
  state.current = formatNumber(n);
  updateDisplay();
}

/* intercept number entry after operator pressed */
const _origHandleNumber = handleNumber;

/* ── Event binding ──────────────────────────────────────── */
document.querySelectorAll('.btn').forEach(btn => {
  btn.addEventListener('pointerdown', e => {
    // ripple origin
    const rect = btn.getBoundingClientRect();
    btn.style.setProperty('--rx', ((e.clientX - rect.left) / rect.width * 100) + '%');
    btn.style.setProperty('--ry', ((e.clientY - rect.top)  / rect.height * 100) + '%');
    btn.classList.add('rippling');
    setTimeout(() => btn.classList.remove('rippling'), 400);
  });

  btn.addEventListener('click', () => {
    const { action, value } = btn.dataset;

    // If an operator was pressed and we get a number, start fresh entry
    if (action === 'number' && state._waitingForOperand) {
      state.current = '0';
      state._waitingForOperand = false;
    }

    switch (action) {
      case 'number':   handleNumber(value);  break;
      case 'decimal':  handleDecimal();       break;
      case 'operator': handleOperator(value); break;
      case 'equals':   handleEquals();        break;
      case 'clear':    handleClear();         break;
      case 'sign':     handleSign();          break;
      case 'percent':  handlePercent();       break;
    }
  });
});

/* ── Keyboard support ───────────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.key >= '0' && e.key <= '9') {
    if (state._waitingForOperand) { state.current = '0'; state._waitingForOperand = false; }
    handleNumber(e.key);
  } else if (e.key === '.') {
    handleDecimal();
  } else if (e.key === '+') handleOperator('+');
  else if (e.key === '-')   handleOperator('−');
  else if (e.key === '*')   handleOperator('×');
  else if (e.key === '/')   { e.preventDefault(); handleOperator('÷'); }
  else if (e.key === 'Enter' || e.key === '=') handleEquals();
  else if (e.key === 'Escape' || e.key === 'c') handleClear();
  else if (e.key === '%')   handlePercent();
  else if (e.key === 'Backspace') {
    if (state.current.length > 1 && state.current !== 'Error') {
      state.current = state.current.slice(0, -1);
    } else {
      state.current = '0';
    }
    updateDisplay();
  }
});

/* ── Init ───────────────────────────────────────────────── */
updateDisplay();
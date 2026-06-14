const exercises = {
  pullups: {
    name: 'Подтягивания', unit: 'повт.', restBonus: 22,
    short: 'Тяга: спина, бицепс, хват.',
    details: [
      '<strong>Техника:</strong> старт из контролируемого виса, лопатки вниз, подбородок выше перекладины, спуск без падения.',
      '<strong>Ошибки:</strong> рывки корпусом, неполная амплитуда, расслабленные плечи в нижней точке.',
      '<strong>Упрощение:</strong> резинка, негативные повторения, австралийские подтягивания под столом/низкой перекладиной.'
    ]
  },
  pushups: {
    name: 'Отжимания', unit: 'повт.', restBonus: 4,
    short: 'Жим: грудь, трицепс, передняя дельта.',
    details: [
      '<strong>Техника:</strong> корпус одной линией, ладони под плечами или чуть шире, локти примерно 30–60° от корпуса.',
      '<strong>Ошибки:</strong> провал поясницы, короткая амплитуда, голова тянется к полу вместо всего корпуса.',
      '<strong>Упрощение:</strong> отжимания от стола/подоконника; усложнение — медленный негатив 3 секунды.'
    ]
  },
  dips: {
    name: 'Отжимания на брусьях', unit: 'повт.', restBonus: 18,
    short: 'Сильный жим: грудь, трицепс, плечи.',
    details: [
      '<strong>Техника:</strong> плечи опущены, корпус слегка наклонён, движение контролируемое, без провала в нижней точке.',
      '<strong>Ошибки:</strong> слишком глубокий провал плеча, раскачка, резкий старт из нижней точки.',
      '<strong>Упрощение:</strong> частичная амплитуда, резинка, отжимания узким хватом от пола.'
    ]
  },
  plank: {
    name: 'Планка', unit: 'сек.', restBonus: 0,
    short: 'Антиразгибание: глубокие мышцы корпуса.',
    details: [
      '<strong>Техника:</strong> локти под плечами, ягодицы слегка напряжены, рёбра не выпячиваются, дыхание спокойное.',
      '<strong>Ошибки:</strong> высокая "горка", провисание поясницы, задержка дыхания.',
      '<strong>Упрощение:</strong> планка с коленей или короткие подходы по 10–20 секунд с идеальной позицией.'
    ]
  },
  legraises: {
    name: 'Подъёмы ног лёжа', unit: 'повт.', restBonus: 0,
    short: 'Пресс: контроль таза и нижней части живота.',
    details: [
      '<strong>Техника:</strong> поясница прижата, ноги двигаются без рывка, опускай их только до точки, где не теряется контроль.',
      '<strong>Ошибки:</strong> прогиб поясницы, мах ногами, напряжение шеи.',
      '<strong>Упрощение:</strong> подъёмы согнутых коленей или обратные скручивания.'
    ]
  }
};

const levelAdjust = { easy: -0.06, normal: 0, hard: 0.05 };
const weekMultipliers = [1, 1.06, 1.12, 0.78];
const weekNames = [
  'Адаптация: техника и запас сил',
  'Небольшой рост объёма',
  'Пиковая неделя без отказа',
  'Разгрузка + повторный тест'
];

let state = {
  profile: {},
  level: 'normal',
  frequency: 3,
  completed: {},
  activeExercise: 'pushups'
};

let timer = {
  secondsLeft: 0,
  total: 0,
  interval: null,
  paused: false,
  title: '',
  contextKey: ''
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundToFive(value) {
  return Math.max(5, Math.round(value / 5) * 5);
}

function coefficientsFor(maxValue, unit, level) {
  let coeffs;
  if (unit === 'сек.') {
    coeffs = maxValue < 30 ? [0.55, 0.45, 0.38] : [0.58, 0.52, 0.46, 0.40];
  } else if (maxValue <= 3) {
    coeffs = [0.50, 0.40, 0.32];
  } else if (maxValue <= 8) {
    coeffs = [0.55, 0.50, 0.42, 0.35];
  } else if (maxValue <= 13) {
    coeffs = [0.55, 0.50, 0.45, 0.38];
  } else if (maxValue <= 20) {
    coeffs = [0.55, 0.50, 0.45, 0.40, 0.35];
  } else {
    coeffs = [0.50, 0.48, 0.45, 0.42, 0.38];
  }
  return coeffs.map(c => clamp(c + levelAdjust[level], 0.25, 0.72));
}

function targetFor(maxValue, coeff, weekIndex, unit) {
  const raw = maxValue * coeff * weekMultipliers[weekIndex];
  if (unit === 'сек.') return roundToFive(raw);
  return Math.max(1, Math.round(raw));
}

function applyDayAdjustment(target, dayIndex, unit) {
  if (dayIndex === 1) {
    return unit === 'сек.' ? roundToFive(target * 0.92) : Math.max(1, Math.round(target * 0.92));
  }
  if (dayIndex >= 2 && state.frequency >= 3) {
    return unit === 'сек.' ? roundToFive(target * 0.96) : Math.max(1, Math.round(target * 0.96));
  }
  if (state.frequency === 4 && dayIndex === 3) {
    return unit === 'сек.' ? roundToFive(target * 0.82) : Math.max(1, Math.round(target * 0.82));
  }
  return target;
}

function restFor(exKey, target, maxValue, setIndex, unit, level) {
  const ex = exercises[exKey];
  const relative = clamp(target / Math.max(maxValue, 1), 0.2, 0.85);
  let rest = 42 + relative * 58 + ex.restBonus + setIndex * 5;
  if (maxValue <= 5 && unit !== 'сек.') rest += 18;
  if (maxValue >= 20 && unit !== 'сек.') rest -= 8;
  if (unit === 'сек.') rest = 35 + relative * 45 + setIndex * 4;
  if (level === 'easy') rest += 10;
  if (level === 'hard') rest -= 5;
  const maxRest = exKey === 'pullups' || exKey === 'dips' ? 150 : 120;
  return roundToFive(clamp(rest, 35, maxRest));
}

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function collectProfile() {
  const profile = {};
  $('.input-card').each(function () {
    const key = $(this).data('ex');
    const include = $(this).find('.include-ex').is(':checked');
    const value = Number($(this).find('.max-input').val());
    if (include && value > 0) profile[key] = value;
  });
  return profile;
}

function saveState() {
  localStorage.setItem('homeWorkoutState', JSON.stringify(state));
}

function loadState() {
  const saved = localStorage.getItem('homeWorkoutState');
  if (!saved) return;
  try {
    state = { ...state, ...JSON.parse(saved) };
    Object.entries(state.profile || {}).forEach(([key, value]) => {
      const card = $(`.input-card[data-ex="${key}"]`);
      card.find('.include-ex').prop('checked', true);
      card.find('.max-input').val(value);
    });
    $('#levelSelect').val(state.level || 'normal');
    $('#frequencySelect').val(String(state.frequency || 3));
  } catch (e) {
    console.warn('Не удалось прочитать сохранённые данные', e);
  }
}

function buildSelectors() {
  $('#weekSelect').empty();
  for (let i = 1; i <= 4; i++) $('#weekSelect').append(`<option value="${i}">${i}</option>`);
  $('#daySelect').empty();
  for (let i = 1; i <= state.frequency; i++) $('#daySelect').append(`<option value="${i}">${i}</option>`);
}

function sessionNote(weekIndex, dayIndex) {
  if (weekIndex === 3 && dayIndex === state.frequency - 1) {
    return 'Лёгкая тренировка. После неё через 1–2 дня можно заново проверить максимум и пересчитать план.';
  }
  if (dayIndex === 0) return 'Основной день: делай ровно заданные повторения, не уходи в отказ.';
  if (dayIndex === 1) return 'Технический день: особенно следи за амплитудой и дыханием.';
  return 'Закрепление: работай спокойно, последний подход не должен разваливать технику.';
}

function workoutContextKey(weekIndex, dayIndex, exKey) {
  return `w${weekIndex + 1}-d${dayIndex + 1}-${exKey}`;
}

function getExerciseSets(exKey, weekIndex, dayIndex) {
  const ex = exercises[exKey];
  const maxValue = state.profile[exKey];
  const coeffs = coefficientsFor(maxValue, ex.unit, state.level);
  const keyPrefix = workoutContextKey(weekIndex, dayIndex, exKey);

  return coeffs.map((coeff, index) => {
    const baseTarget = targetFor(maxValue, coeff, weekIndex, ex.unit);
    const target = applyDayAdjustment(baseTarget, dayIndex, ex.unit);
    const rest = restFor(exKey, target, maxValue, index, ex.unit, state.level);
    const doneKey = `${keyPrefix}-s${index + 1}`;
    return {
      index: index + 1,
      target,
      rest,
      doneKey,
      isDone: Boolean(state.completed[doneKey]),
      percent: Math.round((target / Math.max(maxValue, 1)) * 100)
    };
  });
}

function renderPlan() {
  const profileKeys = Object.keys(state.profile || {});
  if (!profileKeys.length) {
    $('#planContainer').addClass('empty-state').html('<h3>План ещё не рассчитан</h3><p>Выбери хотя бы одно упражнение на вкладке «Старт».</p>');
    return;
  }

  if (!profileKeys.includes(state.activeExercise)) {
    state.activeExercise = profileKeys.includes('pushups') ? 'pushups' : profileKeys[0];
    saveState();
  }

  const weekIndex = Number($('#weekSelect').val() || 1) - 1;
  const dayIndex = Number($('#daySelect').val() || 1) - 1;
  const activeKey = state.activeExercise;
  const activeExercise = exercises[activeKey];
  const maxValue = state.profile[activeKey];
  const sets = getExerciseSets(activeKey, weekIndex, dayIndex);
  const total = sets.reduce((sum, set) => sum + set.target, 0);
  const doneCount = sets.filter(set => set.isDone).length;
  const nextSet = sets.find(set => !set.isDone);
  const allDone = !nextSet;
  const contextKey = workoutContextKey(weekIndex, dayIndex, activeKey);
  const isRestingHere = Boolean(timer.contextKey === contextKey && timer.secondsLeft > 0);

  $('#planSummary').text(`${weekNames[weekIndex]}. Сейчас открыт один раздел упражнения — как отдельное окно тренировки.`);

  const exerciseTabs = profileKeys.map(exKey => `
    <button type="button" class="exercise-plan-tab ${exKey === activeKey ? 'active' : ''}" data-ex="${exKey}">
      ${exercises[exKey].name}
    </button>
  `).join('');

  const numberRow = sets.map(set => `
    <button type="button" class="set-number ${set.isDone ? 'done' : ''} ${(!isRestingHere && nextSet && nextSet.doneKey === set.doneKey) ? 'current' : ''}" data-done-key="${set.doneKey}" data-rest="${set.rest}" data-title="${activeExercise.name}: подход ${set.index}" aria-label="Подход ${set.index}: ${set.target} ${activeExercise.unit}">
      <span>${set.target}</span>
    </button>
  `).join('');

  const buttonText = allDone ? 'ВСЁ ГОТОВО' : 'ЗАВЕРШИТЬ';
  const buttonAttrs = allDone
    ? 'disabled'
    : `data-done-key="${nextSet.doneKey}" data-rest="${nextSet.rest}" data-title="${activeExercise.name}: подход ${nextSet.index}"`;
  const restControl = `
    <div class="inline-rest-timer" role="timer" aria-live="polite">
      <span class="inline-rest-label">ОТДЫХ</span>
      <strong id="inlineTimerTime">${formatTime(timer.secondsLeft)}</strong>
      <small>${timer.title || 'Пауза перед следующим подходом'}</small>
      <div class="inline-rest-actions">
        <button type="button" id="pauseInlineTimer">${timer.paused ? 'Продолжить' : 'Пауза'}</button>
        <button type="button" id="skipInlineTimer">Пропустить</button>
      </div>
    </div>
  `;
  const mainControl = isRestingHere
    ? restControl
    : `<button type="button" class="finish-current-set" ${buttonAttrs}>${buttonText}</button>`;
  const nextInfo = allDone
    ? 'Все подходы этого упражнения закрыты. Переключись на следующую вкладку.'
    : isRestingHere
      ? `Идёт пауза. После таймера откроется подход ${nextSet.index}: ${nextSet.target} ${activeExercise.unit}.`
      : `Текущий подход: ${nextSet.target} ${activeExercise.unit}. После нажатия «ЗАВЕРШИТЬ» начнётся пауза ${formatTime(nextSet.rest)}.`;

  $('#planContainer').removeClass('empty-state').html(`
    <div class="training-window">
      <div class="training-topline">
        <div>
          <strong>Неделя ${weekIndex + 1}, день ${dayIndex + 1}</strong>
          <p>${sessionNote(weekIndex, dayIndex)}</p>
        </div>
        <span>Разминка 5–7 мин</span>
      </div>

      <div class="exercise-plan-tabs" role="tablist" aria-label="Упражнения тренировки">
        ${exerciseTabs}
      </div>

      <section class="active-workout-screen" aria-live="polite">
        <p class="active-workout-title">${activeExercise.name.toUpperCase()}</p>
        <p class="active-workout-info">Максимум: ${maxValue} ${activeExercise.unit} · Итого: ${total} ${activeExercise.unit} · Готово: ${doneCount}/${sets.length}</p>

        ${mainControl}

        <div class="set-number-row" aria-label="Подходы">
          ${numberRow}
        </div>

        <div class="active-workout-hint">
          <strong>${nextInfo}</strong>
          <span>Цифры снизу — подходы именно этого упражнения. Нажми вкладку сверху, чтобы открыть другое упражнение.</span>
        </div>
      </section>
    </div>
  `);
}

function generatePlan() {
  clearActiveTimer(false);
  state.profile = collectProfile();
  state.level = $('#levelSelect').val();
  state.frequency = Number($('#frequencySelect').val());
  state.completed = {};
  const keys = Object.keys(state.profile);
  state.activeExercise = keys.includes('pushups') ? 'pushups' : keys[0] || 'pushups';
  saveState();
  buildSelectors();
  renderPlan();
  $('.tab-btn[data-tab="plan"]').trigger('click');
}

function completeSet(doneKey, rest, title) {
  if (!doneKey) return;

  const weekIndex = Number($('#weekSelect').val() || 1) - 1;
  const dayIndex = Number($('#daySelect').val() || 1) - 1;
  const activeKey = state.activeExercise;

  state.completed[doneKey] = true;
  saveState();

  const remainingSets = getExerciseSets(activeKey, weekIndex, dayIndex).filter(set => !set.isDone);
  if (!remainingSets.length) {
    clearActiveTimer(false);
    renderPlan();
    return;
  }

  startTimer(Number(rest), title, workoutContextKey(weekIndex, dayIndex, activeKey));
}

function updateTimerDisplays() {
  const timeText = formatTime(Math.max(0, timer.secondsLeft));
  $('#timerTitle').text(timer.title || 'Готов к работе');
  $('#timerTime').text(timeText);
  $('#inlineTimerTime').text(timeText);
  $('#pauseTimer, #pauseInlineTimer').text(timer.paused ? 'Продолжить' : 'Пауза');
}

function clearActiveTimer(updateScreen = true) {
  clearInterval(timer.interval);
  timer.interval = null;
  timer.secondsLeft = 0;
  timer.total = 0;
  timer.paused = false;
  timer.title = '';
  timer.contextKey = '';
  $('#timerTitle').text('Готов к работе');
  $('#timerTime').text('00:00');
  $('#pauseTimer').text('Пауза');
  if (updateScreen) renderPlan();
}

function finishRestTimer(playSound = true) {
  clearInterval(timer.interval);
  timer.interval = null;
  timer.secondsLeft = 0;
  timer.total = 0;
  timer.paused = false;
  timer.contextKey = '';
  $('#timerTitle').text('Отдых закончен — следующий подход');
  $('#timerTime').text('00:00');
  $('#pauseTimer').text('Пауза');
  if (playSound) beep();
  renderPlan();
}

function startTimer(seconds, title, contextKey) {
  clearInterval(timer.interval);
  timer.secondsLeft = seconds;
  timer.total = seconds;
  timer.title = title;
  timer.contextKey = contextKey;
  timer.paused = false;
  renderPlan();
  updateTimerDisplays();
  timer.interval = setInterval(() => {
    if (timer.paused) return;
    timer.secondsLeft -= 1;
    updateTimerDisplays();
    if (timer.secondsLeft <= 0) {
      finishRestTimer(true);
    }
  }, 1000);
}

function beep() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 720;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.start();
    osc.stop(ctx.currentTime + 0.38);
  } catch (e) {
    console.warn('Звук недоступен', e);
  }
}

function renderExerciseCards() {
  const html = Object.values(exercises).map(ex => `
    <article class="exercise-card">
      <button class="exercise-toggle" type="button">
        <div><h3>${ex.name}</h3><p>${ex.short}</p></div>
        <span class="chevron">+</span>
      </button>
      <div class="exercise-body"><ul>${ex.details.map(item => `<li>${item}</li>`).join('')}</ul></div>
    </article>
  `).join('');
  $('#exerciseCards').html(html);
}

function isStandaloneApp() {
  return window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

function updatePwaStatus() {
  const status = $('#pwaStatus');
  if (!status.length) return;

  if (isStandaloneApp()) {
    status.text('Сайт уже открыт как приложение с домашнего экрана.');
    return;
  }

  if (location.protocol === 'file:') {
    status.text('Сейчас открыт файл. Для иконки и offline-режима лучше выложить сайт на HTTPS, например GitHub Pages или Netlify.');
    return;
  }

  if (window.isSecureContext) {
    status.text('Готово для установки: открой меню Safari и добавь сайт на экран Домой.');
  } else {
    status.text('Сайт откроется на телефоне, но offline-кэш включится только на HTTPS или localhost.');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') {
    updatePwaStatus();
    return;
  }

  navigator.serviceWorker.register('./sw.js')
    .then(() => updatePwaStatus())
    .catch(() => updatePwaStatus());
}

$(function () {
  loadState();
  buildSelectors();
  renderExerciseCards();
  updatePwaStatus();
  registerServiceWorker();
  if (Object.keys(state.profile || {}).length) renderPlan();

  $('.tab-btn').on('click', function () {
    const tab = $(this).data('tab');
    $('.tab-btn').removeClass('active');
    $(this).addClass('active');
    $('.tab-panel').removeClass('active');
    $(`#${tab}`).addClass('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  $('#generateBtn').on('click', generatePlan);
  $('#weekSelect, #daySelect').on('change', renderPlan);

  $(document).on('click', '.exercise-plan-tab', function () {
    state.activeExercise = $(this).data('ex');
    saveState();
    renderPlan();
  });

  $(document).on('click', '.finish-current-set', function () {
    const btn = $(this);
    completeSet(btn.data('done-key'), btn.data('rest'), btn.data('title'));
  });

  $(document).on('click', '.finish-set', function () {
    const btn = $(this);
    const doneKey = btn.closest('.set-item').data('done-key');
    completeSet(doneKey, btn.data('rest'), btn.data('title'));
  });

  function toggleTimerPause() {
    if (!timer.interval) return;
    timer.paused = !timer.paused;
    updateTimerDisplays();
  }

  $('#pauseTimer').on('click', toggleTimerPause);
  $(document).on('click', '#pauseInlineTimer', toggleTimerPause);

  $('#resetTimer').on('click', function () {
    clearActiveTimer(true);
  });

  $(document).on('click', '#skipInlineTimer', function () {
    if (!timer.interval) return;
    finishRestTimer(false);
  });

  $(document).on('click', '.exercise-toggle', function () {
    const card = $(this).closest('.exercise-card');
    card.toggleClass('open');
    card.find('.exercise-body').slideToggle(180);
  });
});

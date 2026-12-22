import { SITE_CONFIG } from './config.js';
import { formatNumber } from './i18n.js';

export function createRoiCalculator({ onApplyEstimate }) {
  const staffInput = document.getElementById('roi-staff-slider');
  const hoursInput = document.getElementById('roi-hours-slider');
  if (!staffInput || !hoursInput) {
    return {
      setLanguage() {},
      getState() {
        return null;
      },
    };
  }

  const staffDisplay = document.getElementById('roi-staff-value');
  const hoursDisplay = document.getElementById('roi-hours-value');
  const monthlyOut = document.getElementById('roi-monthly-hours');
  const productivityOut = document.getElementById('roi-productivity-pct');
  const annualOut = document.getElementById('roi-annual-hours');
  const fteOut = document.getElementById('roi-fte-value');
  const beforeBar = document.getElementById('roi-bar-before');
  const afterBar = document.getElementById('roi-bar-after');
  const beforePctText = document.getElementById('roi-before-pct');
  const afterPctText = document.getElementById('roi-after-pct');
  const presetContainer = document.getElementById('roi-presets');
  const applyBtn = document.getElementById('roi-apply-btn');
  const staffMinEl = document.getElementById('roi-staff-min');
  const staffMaxEl = document.getElementById('roi-staff-max');
  const hoursMinEl = document.getElementById('roi-hours-min');
  const hoursMaxEl = document.getElementById('roi-hours-max');

  let currentLang = SITE_CONFIG.defaultLang;
  let state = {
    staff: Number(staffInput?.value) || 35,
    weeklyHours: Number(hoursInput?.value) || 8,
    monthlySavedHours: 0,
    productivityLift: 0,
  };

  function updateRangeProgress(input) {
    if (!input) return;
    const min = Number(input.min);
    const max = Number(input.max);
    const val = Number(input.value);
    const pct = ((val - min) / (max - min)) * 100;
    input.style.setProperty('--range-progress', `${pct}%`);
  }

  function compute() {
    const { automationEfficiency, weeksPerMonth, standardWeeklyHours } =
      SITE_CONFIG.roiAssumptions;
    const staff = Number(staffInput.value);
    const weeklyHours = Number(hoursInput.value);

    const monthlyRepetitive = staff * weeklyHours * weeksPerMonth;
    const monthlySavedHours = Math.round(monthlyRepetitive * automationEfficiency);
    const annualSavedHours = monthlySavedHours * 12;

    // Effective strategic focus hours before vs after out of 40h week
    const strategicBefore = Math.max(standardWeeklyHours - weeklyHours, 4);
    const savedPerPersonWeekly = weeklyHours * automationEfficiency;
    const productivityLift = Math.round((savedPerPersonWeekly / strategicBefore) * 100);

    // Equivalent full-time employees (160 work hrs/month)
    const fteEquivalent = Math.round((monthlySavedHours / 160) * 10) / 10;

    const beforeRoutinePct = Math.min(Math.round((weeklyHours / standardWeeklyHours) * 100), 100);
    const afterRoutinePct = Math.max(Math.round(beforeRoutinePct * (1 - automationEfficiency)), 3);

    state = {
      staff,
      weeklyHours,
      monthlySavedHours,
      annualSavedHours,
      productivityLift,
      fteEquivalent,
      beforeRoutinePct,
      afterRoutinePct,
    };

    render();
  }

  function render() {
    updateRangeProgress(staffInput);
    updateRangeProgress(hoursInput);

    staffDisplay.textContent = formatNumber(state.staff, currentLang);
    hoursDisplay.textContent = formatNumber(state.weeklyHours, currentLang);
    monthlyOut.textContent = formatNumber(state.monthlySavedHours, currentLang);
    productivityOut.textContent = `+${formatNumber(state.productivityLift, currentLang)}${
      currentLang === 'fa' ? '٪' : '%'
    }`;
    annualOut.textContent = formatNumber(state.annualSavedHours, currentLang);
    fteOut.textContent = formatNumber(state.fteEquivalent, currentLang, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

    beforeBar.style.width = `${state.beforeRoutinePct}%`;
    afterBar.style.width = `${state.afterRoutinePct}%`;
    const pctSymbol = currentLang === 'fa' ? '٪' : '%';
    beforePctText.textContent = `${formatNumber(state.beforeRoutinePct, currentLang)}${pctSymbol}`;
    afterPctText.textContent = `${formatNumber(state.afterRoutinePct, currentLang)}${pctSymbol}`;

    const hrSuffix = currentLang === 'fa' ? ' ساعت' : 'h';
    if (staffMinEl) staffMinEl.textContent = formatNumber(5, currentLang);
    if (staffMaxEl) staffMaxEl.textContent = formatNumber(250, currentLang);
    if (hoursMinEl) hoursMinEl.textContent = `${formatNumber(2, currentLang)}${hrSuffix}`;
    if (hoursMaxEl) hoursMaxEl.textContent = `${formatNumber(20, currentLang)}${hrSuffix}`;

    // Sync active preset styling
    if (presetContainer) {
      presetContainer.querySelectorAll('.preset-pill').forEach((btn) => {
        const match =
          Number(btn.dataset.staff) === state.staff &&
          Number(btn.dataset.hours) === state.weeklyHours;
        btn.classList.toggle('is-active', match);
        btn.setAttribute('aria-pressed', String(match));
      });
    }
  }

  function renderPresets(presets) {
    if (!presetContainer) return;
    presetContainer.innerHTML = '';
    presets.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-pill';
      btn.dataset.staff = String(preset.staff);
      btn.dataset.hours = String(preset.hours);
      btn.textContent = preset.label;
      btn.addEventListener('click', () => {
        staffInput.value = String(preset.staff);
        hoursInput.value = String(preset.hours);
        compute();
      });
      presetContainer.appendChild(btn);
    });
    render();
  }

  staffInput.addEventListener('input', compute);
  hoursInput.addEventListener('input', compute);

  applyBtn?.addEventListener('click', () => {
    if (typeof onApplyEstimate === 'function') {
      onApplyEstimate({ ...state });
    }
    const localForm = document.getElementById('consultation');
    if (localForm) {
      localForm.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.location.href = './contact.html';
    }
  });

  compute();

  return {
    setLanguage(lang, presets) {
      currentLang = lang;
      renderPresets(presets);
    },
    getState() {
      return { ...state };
    },
  };
}

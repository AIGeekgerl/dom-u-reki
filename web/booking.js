(() => {
  'use strict';

  const CFG = {
    millisecondsPerDay: 86_400_000,
    timezone: 'Europe/Moscow',
    minNights: 2,
    weekendStart: 5,
    includedGuests: 4,
    defaultAdults: 2,
    maxExtraGuests: 2,
    maxChildren: 12,
    discountNights: 5,
    rates: { weekday: 5900, weekend: 9900, sunday: 6900, holiday: 9900 },
    extras: { guest: 1000, day: 500, tub: 4500, dog: 1500, deposit: 5000 },
    package: { checkin: '2026-12-31', checkout: '2027-01-03', amount: 55000 },
    // Постоянные даты праздников. Переносы выходных и особые условия подтверждает хозяин.
    holidays: { 1: [1, 2, 3, 4, 5, 6, 7, 8], 2: [23], 3: [8], 5: [1, 9], 6: [12], 11: [4] }
  };

  const maxPaidGuests = CFG.includedGuests + CFG.maxExtraGuests;

  const L = {
    close: 'Закрыть окно',
    arrival: 'Выберите дату заезда',
    departure: 'Выберите выезд — минимум через 2 ночи',
    selectDates: 'Укажите обе даты. Минимальный срок — 2 ночи.',
    nights: { one: 'ночь', few: 'ночи', many: 'ночей', other: 'ночей' },
    guests: { one: 'гость', few: 'гостя', many: 'гостей', other: 'гостей' },
    options: { one: 'опция', few: 'опции', many: 'опций', other: 'опций' },
    estimate: 'Ориентировочная стоимость',
    selectedExtras: 'Доплаты',
    freeChildren: 'Дети до 12 лет',
    free: 'Бесплатно',
    overCapacity: 'Уменьшите число дополнительных гостей с ночёвкой.',
    guestCapacity: 'Проверьте состав гостей',
    adultsLabel: { one: 'взрослый', few: 'взрослых', many: 'взрослых', other: 'взрослых' },
    kidsLabel: { one: 'ребёнок', few: 'ребёнка', many: 'детей', other: 'детей' },
    childrenAge: 'до 12 лет',
    ofWhom: 'из них',
    headcount: 'Всего',
    perNight: 'за ночь',
    perVisit: 'за визит',
    dayVisitSummary: 'без ночёвки',
    rates: { weekday: 'Пн–Чт', weekend: 'Пт–Сб', sunday: 'Воскресенье', holiday: 'Праздничные ночи' },
    package: 'Новогодний пакет до 4 гостей',
    addGuest: 'Дополнительные гости с ночёвкой',
    dayGuests: 'Гости без ночёвки',
    tub: 'Банный чан',
    dog: 'Маленькая собака',
    bikes: 'Велосипеды для взрослых',
    wishes: 'Пожелания',
    deposit: 'Возвратный залог по объявлению Суточно.ру',
    discount: 'Хозяин уточнит скидку от 5 ночей.',
    specialDates: 'Хозяин уточнит стоимость на новогодние даты.',
    dogRate: 'Доплата за собаку рассчитана по нижней границе.',
    copyError: 'Выделите текст и скопируйте его вручную.',
    greeting: 'Здравствуйте! Хочу забронировать «Дом у реки».',
    phone: 'Телефон',
    dates: 'Заезд / выезд',
    datesMissing: 'Даты проживания ещё не выбраны',
    lodgingPrice: 'Стоимость проживания',
    adult: 'взр.',
    children: 'дет.',
    guestsLabel: 'Гости',
    servicesLabel: 'Услуги и пожелания'
  };

  const lang = document.documentElement.lang;
  const number = new Intl.NumberFormat(lang);
  const plurals = new Intl.PluralRules(lang);
  const dayFormat = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const fullFormat = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthFormat = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const todayFormat = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: CFG.timezone
  });

  function dayDate(day) {
    return new Date(day * CFG.millisecondsPerDay);
  }

  function isoDay(day) {
    return dayDate(day).toISOString().slice(0, 10);
  }

  function parseDay(text) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
    const day = Date.parse(text + 'T00:00:00Z') / CFG.millisecondsPerDay;
    return Number.isInteger(day) && isoDay(day) === text ? day : null;
  }

  function currentDay() {
    return parseDay(todayFormat.format(new Date()));
  }

  function monthStart(day, offset = 0) {
    const date = dayDate(day);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1) / CFG.millisecondsPerDay;
  }

  function withMonthOffset(day, offset) {
    const newMonth = monthStart(day, offset);
    const dayIndex = dayDate(day).getUTCDate() - 1;
    return Math.min(newMonth + dayIndex, monthStart(newMonth, 1) - 1);
  }

  const rub = amount => number.format(amount) + ' ₽';
  const counted = (amount, forms) => number.format(amount) + ' ' + forms[plurals.select(amount)];

  function dayKind(day) {
    const weekday = dayDate(day).getUTCDay();
    if (weekday === 0) return 'sunday';
    return weekday >= 5 ? 'weekend' : 'weekday';
  }

  function lodgingLines(start, end) {
    const fullWeeks = Math.floor((end - start) / 7);
    const counts = { weekday: fullWeeks * 4, weekend: fullWeeks * 2, sunday: fullWeeks, holiday: 0 };
    for (let day = start + fullWeeks * 7; day < end; day++) {
      counts[dayKind(day)]++;
    }
    for (let year = dayDate(start).getUTCFullYear(); year <= dayDate(end - 1).getUTCFullYear(); year++) {
      for (const [month, dates] of Object.entries(CFG.holidays)) {
        for (const date of dates) {
          const day = Date.UTC(year, Number(month) - 1, date) / CFG.millisecondsPerDay;
          if (start <= day && day < end) {
            counts[dayKind(day)]--;
            counts.holiday++;
          }
        }
      }
    }
    return Object.entries(counts).filter(([, count]) => count > 0).map(([kind, count]) => [
      L.rates[kind] + ' (' + count + ' × ' + rub(CFG.rates[kind]) + ')',
      count * CFG.rates[kind]
    ]);
  }

  function quote({ checkin, checkout, adults, children = 0, dayGuests = 0, tub = 0, dog = false, tubWhen = '' }) {
    const start = parseDay(checkin);
    const end = parseDay(checkout);
    const nights = start === null || end === null ? 0 : end - start;
    const validDates = nights >= CFG.minNights;
    const packageStart = parseDay(CFG.package.checkin);
    const packageEnd = parseDay(CFG.package.checkout);
    const exactPackage = validDates && start === packageStart && end === packageEnd;
    const overlapsPackage = validDates && start < packageEnd && end > packageStart;
    const overCapacity = adults > maxPaidGuests;
    const extraGuests = Math.max(0, adults - CFG.includedGuests);
    const overnightFee = validDates ? extraGuests * nights * CFG.extras.guest : 0;
    const dayFee = dayGuests * CFG.extras.day;
    const lodging = exactPackage ? [[L.package, CFG.package.amount]] : validDates ? lodgingLines(start, end) : [];
    const stayLines = [...lodging];
    if (overnightFee) {
      stayLines.push([L.addGuest + ' (' + extraGuests + ' × ' + nights + ')', overnightFee]);
    }
    if (validDates && children) stayLines.push([L.freeChildren + ' × ' + children, 0]);
    if (dayFee) stayLines.push([L.dayGuests + ' × ' + dayGuests, dayFee]);

    const serviceLines = [];
    if (tub) {
      const label = L.tub + ' × ' + tub + (tubWhen ? ' (' + tubWhen + ')' : '');
      serviceLines.push([label, tub * CFG.extras.tub]);
    }
    if (dog) serviceLines.push([L.dog, CFG.extras.dog, true]);
    const lines = [...stayLines, ...serviceLines];

    const discount = validDates && !exactPackage && nights >= CFG.discountNights;
    const notes = [];
    if (discount) notes.push(L.discount);
    if (overlapsPackage && !exactPackage) notes.push(L.specialDates);
    if (dog) notes.push(L.dogRate);
    const total = lines.reduce((sum, line) => sum + line[1], 0);
    return { validDates, nights, exactPackage, overlapsPackage, overCapacity,
      extraGuests, overnightFee, dayFee, discount, notes, lodging, stayLines, serviceLines, lines, total };
  }

  function addText(parent, tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return parent.appendChild(node);
  }

  function showCostLines(list, lines) {
    list.replaceChildren();
    list.hidden = !lines.length;
    for (const [label, cost, from] of lines) {
      const row = list.appendChild(document.createElement('li'));
      addText(row, 'span', label);
      if (cost !== undefined) addText(row, 'span', cost === 0 ? L.free : (from ? 'от ' : '') + rub(cost));
    }
  }

  function mount(form) {
    const field = name => form.elements.namedItem(name);
    const fieldValue = (name, fallback = '') => field(name)?.value ?? fallback;
    const amount = (name, fallback = 0) => {
      const value = Number(fieldValue(name, fallback));
      return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
    };
    const flag = name => Boolean(field(name)?.checked);
    const rangeField = form.querySelector('[data-bk-date="range"]');
    const dateValue = rangeField.querySelector('[data-bk-value]');
    const mainButton = form.querySelector('[data-bk-book]');
    const heroEstimate = form.querySelector('[data-bk-estimate]');
    const heroBreakdown = form.querySelector('[data-bk-hero-breakdown]');
    const initial = {
      dates: dateValue.textContent,
      estimate: heroEstimate.textContent,
      amount: form.querySelector('[data-bk-amount]').textContent,
      services: form.querySelector('[data-bk-open="services"] [data-bk-value]').textContent
    };
    const panes = new Map();
    const triggerButtons = [...form.querySelectorAll('[data-bk-open]')];
    let dialog;
    let activeName = '';
    let activeTrigger;
    let visibleMonth = monthStart(currentDay());
    let dateMode = 'checkin';
    let dateError = false;
    let calendarFocus = currentDay();
    let prepared = '';

    function data() {
      const tub = amount('tub');
      return {
        checkin: fieldValue('checkin'), checkout: fieldValue('checkout'),
        adults: amount('adults', CFG.defaultAdults) + amount('extraGuests'),
        children: flag('childrenUnder12') ? amount('children') : 0,
        dayGuests: amount('dayGuests'), tub, dog: flag('dog'),
        tubWhen: tub ? [fieldValue('tubDate'), fieldValue('tubTime')].filter(Boolean).join(' ') : ''
      };
    }

    function wishes(serviceLines) {
      const options = [...serviceLines];
      for (const name of ['selfCheckin', 'documents', 'sup']) {
        const input = field(name);
        if (input?.checked) options.push([input.labels[0].querySelector('span').firstChild.textContent.trim()]);
      }
      if (amount('bikes')) options.push([L.bikes + ' × ' + amount('bikes')]);
      if (fieldValue('comment').trim()) options.push([L.wishes + ' — ' + fieldValue('comment').trim()]);
      return options;
    }

    function guestCostText(result) {
      if (result.overCapacity) return L.guestCapacity;
      if (result.validDates) return rub(result.overnightFee + result.dayFee);
      const parts = [];
      if (result.extraGuests) parts.push(rub(result.extraGuests * CFG.extras.guest) + ' ' + L.perNight);
      if (result.dayFee) parts.push(rub(result.dayFee) + ' ' + L.perVisit);
      return parts.join(' · ') || rub(0);
    }

    function estimateText(result) {
      if (result.overCapacity) return L.guestCapacity;
      if (result.validDates || result.lines.length) {
        return (result.lines.some(line => line[2]) ? 'от ' : '') + rub(result.total);
      }
      return initial.amount;
    }

    function serviceFields() {
      const services = panes.get('services');
      if (!services) return;
      const tubTimes = services.querySelector('[data-bk-tub-times]');
      const tubDate = field('tubDate');
      tubTimes.hidden = !amount('tub');
      tubDate.disabled = tubTimes.hidden;
      field('tubTime').disabled = tubTimes.hidden;
      const stayStart = fieldValue('checkin');
      const stayEnd = fieldValue('checkout');
      tubDate.min = stayStart || isoDay(currentDay());
      tubDate.max = stayEnd;
      if (tubDate.validity.rangeUnderflow || tubDate.validity.rangeOverflow) tubDate.value = '';
    }

    function renderSummary() {
      serviceFields();
      const values = data();
      const result = quote(values);
      const dates = Object.fromEntries(['checkin', 'checkout'].map(name => {
        const day = parseDay(values[name]);
        return [name, day === null ? '' : dayFormat.format(dayDate(day))];
      }));
      dateValue.textContent = dates.checkin ? dates.checkin + ' — ' + (dates.checkout || '…') : initial.dates;
      const guestParts = [];
      if (values.children || values.dayGuests) {
        guestParts.push(number.format(values.adults) + ' ' + L.adult);
        if (values.children) guestParts.push(number.format(values.children) + ' ' + L.children);
        if (values.dayGuests) guestParts.push('+' + number.format(values.dayGuests) + ' ' + L.dayVisitSummary);
      } else {
        guestParts.push(number.format(values.adults) + (values.adults === 1 ? ' взрослый' : ' взрослых'));
      }
      form.querySelector('[data-bk-open="guests"] [data-bk-value]').textContent = guestParts.join(' · ');
      const guestPane = panes.get('guests');
      if (guestPane) {
        const guestMessage = guestPane.querySelector('[data-bk-guest-error]');
        guestMessage.textContent = result.overCapacity ? L.overCapacity : '';
        guestMessage.hidden = !result.overCapacity;
        guestPane.querySelector('[data-bk-guest-cost]').textContent = guestCostText(result);
      }

      const options = wishes(result.serviceLines);
      form.querySelector('[data-bk-open="services"] [data-bk-value]').textContent =
        options.length ? counted(options.length, L.options) : initial.services;

      const nightsText = result.validDates ? counted(result.nights, L.nights) : null;
      const rateText = result.lodging.length === 1 ? result.lodging[0][0] : null;
      heroBreakdown.textContent = [nightsText, rateText].filter(Boolean).join(' · ');
      form.querySelectorAll('[data-bk-estimate]').forEach(label => {
        if (result.validDates) {
          label.textContent = label === heroEstimate ? initial.estimate : L.estimate;
        } else {
          label.textContent = result.lines.length ? L.selectedExtras : L.lodgingPrice;
        }
      });
      form.querySelectorAll('[data-bk-amount]').forEach(output => {
        output.textContent = estimateText(result);
      });
      const contact = panes.get('contact');
      if (contact) {
        const rates = result.overCapacity ? [] : [...result.stayLines];
        if (result.validDates && !result.overCapacity) rates.push([L.deposit + ' (отдельно)', CFG.extras.deposit]);
        showCostLines(contact.querySelector('[data-bk-costs]'), rates);
        showCostLines(contact.querySelector('[data-bk-request-services]'), result.overCapacity ? [] : options);
      }
      form.querySelectorAll('[data-bk-notes]').forEach(note => {
        note.textContent = result.notes.join(' ');
        note.hidden = !result.notes.length;
      });
      return { values, result, options };
    }

    function calendarElement() {
      return panes.get('dates')?.querySelector('[data-bk-calendar]');
    }

    function calendarMin() {
      const checkin = parseDay(fieldValue('checkin'));
      const today = currentDay();
      return dateMode === 'checkout' && checkin !== null ? Math.max(today, checkin + CFG.minNights) : today;
    }

    function calendarInstruction() {
      const calendar = calendarElement();
      if (!calendar) return;
      const label = calendar.querySelector('[data-bk-instruction]');
      label.textContent = dateError ? L.selectDates : dateMode === 'checkin' ? L.arrival : L.departure;
      label.classList.toggle('bk-error', dateError);
    }

    function renderCalendar({ moveFocus = false } = {}) {
      const calendar = calendarElement();
      if (!calendar) return;
      const grid = calendar.querySelector('[data-bk-months]');
      const start = parseDay(fieldValue('checkin'));
      const end = parseDay(fieldValue('checkout'));
      const earliest = calendarMin();
      const today = currentDay();
      const monthTemplate = form.querySelector('[data-bk-month-template]');
      const first = visibleMonth;
      const limit = monthStart(first, 1);
      const fragment = monthTemplate.content.cloneNode(true);
      const title = monthFormat.format(dayDate(first));
      fragment.querySelector('h3').textContent = title[0].toLocaleUpperCase(lang) + title.slice(1);
      const cells = fragment.querySelector('.bk-days');
      cells.setAttribute('aria-label', title);
      const spacerCount = (dayDate(first).getUTCDay() + 6) % 7;
      for (let spacer = 0; spacer < spacerCount; spacer++) {
        const blank = addText(cells, 'span', '\u00a0');
        blank.setAttribute('aria-hidden', 'true');
      }
      for (let day = first; day < limit; day++) {
        const button = addText(cells, 'button', dayDate(day).getUTCDate());
        button.type = 'button';
        button.dataset.bkDay = String(day);
        button.disabled = day < earliest;
        button.tabIndex = -1;
        button.setAttribute('aria-label', fullFormat.format(dayDate(day)));
        button.setAttribute('aria-pressed', String(day === start || day === end));
        if (start !== null && end !== null && start < day && day < end) {
          button.setAttribute('data-bk-in-range', '');
        }
        if (day === today) button.setAttribute('aria-current', 'date');
      }
      grid.replaceChildren(fragment);
      calendar.querySelector('[data-bk-month="-1"]').disabled = visibleMonth <= monthStart(earliest);
      calendarInstruction();
      if (dialog?.open) {
        const visibleDays = [...grid.querySelectorAll('[data-bk-day]:enabled')]
          .filter(button => button.getClientRects().length);
        const focusDay = visibleDays.find(button => Number(button.dataset.bkDay) === calendarFocus) || visibleDays[0];
        if (focusDay) {
          focusDay.tabIndex = 0;
          if (moveFocus) focusDay.focus();
        }
      }
    }

    function chooseRange(start, end) {
      field('checkin').value = start === null ? '' : isoDay(start);
      field('checkout').value = end === null ? '' : isoDay(end);
      dateError = false;
      dateMode = start !== null && end === null ? 'checkout' : 'checkin';
      calendarFocus = dateMode === 'checkout' ? start + CFG.minNights : start ?? currentDay();
      revealMonth(calendarFocus);
      renderSummary();
    }

    function revealMonth(day) {
      if (day < visibleMonth || day >= monthStart(visibleMonth, 1)) visibleMonth = monthStart(day);
    }

    function selectDay(day) {
      if (day < calendarMin()) return;
      const start = parseDay(fieldValue('checkin'));
      if (dateMode === 'checkin' || start === null) {
        chooseRange(day, null);
      } else {
        chooseRange(start, day);
        calendarFocus = day;
        revealMonth(day);
      }
      renderCalendar({ moveFocus: true });
    }

    function navigateMonth(direction) {
      const target = monthStart(visibleMonth, direction);
      if (target < monthStart(calendarMin())) return;
      visibleMonth = target;
      calendarFocus = Math.max(visibleMonth, calendarMin());
      renderCalendar();
    }

    function clearDates() {
      chooseRange(null, null);
      renderCalendar();
    }

    function calendarKeys(event) {
      const cell = event.target.closest('[data-bk-day]');
      if (!cell) return;
      const day = Number(cell.dataset.bkDay);
      const startOfWeek = (dayDate(day).getUTCDay() + 6) % 7;
      const jumps = {
        ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
        Home: -startOfWeek, End: 6 - startOfWeek
      };
      let target;
      if (event.key in jumps) target = day + jumps[event.key];
      if (event.key === 'PageUp') target = withMonthOffset(day, -1);
      if (event.key === 'PageDown') target = withMonthOffset(day, 1);
      if (target === undefined) return;
      event.preventDefault();
      calendarFocus = Math.max(target, calendarMin());
      revealMonth(calendarFocus);
      renderCalendar({ moveFocus: true });
    }

    function stepBounds() {
      const adults = field('adults');
      if (adults) {
        const extra = field('extraGuests');
        const canAdd = amount('adults') === CFG.includedGuests;
        adults.min = amount('extraGuests') ? CFG.includedGuests : 1;
        extra.max = canAdd ? CFG.maxExtraGuests : 0;
        extra.disabled = !canAdd;
      }
      for (const input of form.querySelectorAll('.bk-step input')) {
        const step = input.closest('.bk-step');
        const value = amount(input.name);
        step.querySelector('[data-bk-step="-1"]').disabled = input.disabled || value <= Number(input.min);
        step.querySelector('[data-bk-step="1"]').disabled = input.disabled || input.max !== '' && value >= Number(input.max);
      }
    }

    function setStep(input, value) {
      const min = Number(input.min);
      const max = input.max ? Number(input.max) : Number.MAX_SAFE_INTEGER;
      const bounded = Math.min(max, Math.max(min, Number.isFinite(value) ? Math.trunc(value) : min));
      if (input.valueAsNumber !== bounded) input.value = String(bounded);
      if (input.name === 'children') field('childrenUnder12').checked = bounded > 0;
      stepBounds();
      renderSummary();
    }

    function createDialog() {
      const node = document.createElement('dialog');
      node.className = 'bk-dialog';
      node.id = 'bk-dialog';
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'bk-icon bk-close';
      close.setAttribute('aria-label', L.close);
      close.dataset.bkClose = '';
      node.append(close);
      node.addEventListener('click', event => {
        if (event.target !== node) return;
        const box = node.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) node.close();
      });
      node.addEventListener('close', () => {
        if (node.open) return;
        if (field('phone')) field('phone').required = false;
        if (activeTrigger?.hasAttribute('data-bk-open')) activeTrigger.setAttribute('aria-expanded', 'false');
        activeTrigger?.focus({ preventScroll: true });
        activeName = '';
      });
      form.append(node);
      return node;
    }

    function pane(name) {
      if (!panes.has(name)) {
        dialog ??= createDialog();
        const section = document.createElement('section');
        section.className = 'bk-pane';
        section.hidden = true;
        section.append(form.querySelector('[data-bk-pane="' + name + '"]').content.cloneNode(true));
        const heading = section.querySelector('h2');
        heading.id = 'bk-' + name + '-title';
        heading.tabIndex = -1;
        dialog.append(section);
        panes.set(name, section);
        stepBounds();
      }
      return panes.get(name);
    }

    function showPane(name, trigger) {
      const previousTrigger = activeTrigger;
      const section = pane(name);
      const phone = field('phone');
      for (const item of panes.values()) item.hidden = item !== section;
      if (phone) phone.required = name === 'contact' && section.querySelector('.bk-ready').hidden;
      if (previousTrigger?.hasAttribute('data-bk-open')) previousTrigger.setAttribute('aria-expanded', 'false');
      activeName = name;
      activeTrigger = trigger;
      dialog.dataset.bkKind = name;
      dialog.setAttribute('aria-labelledby', section.querySelector('h2').id);
      if (trigger?.hasAttribute('data-bk-open')) {
        trigger.setAttribute('aria-controls', dialog.id);
        trigger.setAttribute('aria-expanded', 'true');
      }
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      section.querySelector('h2').focus({ preventScroll: true });
      renderSummary();
    }

    function showDates(trigger = rangeField) {
      const start = parseDay(fieldValue('checkin'));
      const end = parseDay(fieldValue('checkout'));
      dateMode = start !== null && end === null ? 'checkout' : 'checkin';
      dateError = false;
      calendarFocus = dateMode === 'checkout' ? calendarMin() : start ?? currentDay();
      visibleMonth = monthStart(calendarFocus);
      showPane('dates', trigger);
      renderCalendar({ moveFocus: true });
    }

    function showContact(trigger = mainButton) {
      const selection = renderSummary();
      if (selection.result.overCapacity) {
        const guestsButton = form.querySelector('[data-bk-open="guests"]');
        showPane('guests', guestsButton);
        const invalid = panes.get('guests').querySelector('input:invalid');
        invalid?.reportValidity();
        return;
      }
      const contact = pane('contact');
      const info = requestInfo(selection);
      contact.querySelector('[data-bk-request-dates]').textContent = info.dates;
      const stayLength = contact.querySelector('[data-bk-request-nights]');
      stayLength.textContent = info.nights;
      stayLength.hidden = !info.nights;
      contact.querySelector('[data-bk-date-action]').hidden = Boolean(info.nights);
      const guestList = contact.querySelector('[data-bk-request-guests]');
      guestList.replaceChildren();
      info.guests.forEach(guest => addText(guestList, 'li', guest));
      contact.querySelector('.bk-contact').hidden = false;
      contact.querySelector('.bk-ready').hidden = true;
      showPane('contact', trigger);
    }

    function requestInfo({ values, result }) {
      const start = parseDay(values.checkin);
      const end = parseDay(values.checkout);
      const hasRange = result.validDates && start >= currentDay();
      const dates = hasRange
        ? fullFormat.format(dayDate(start)) + ' — ' + fullFormat.format(dayDate(end))
        : L.datesMissing;
      const nights = hasRange ? counted(result.nights, L.nights) : '';
      const adultCount = values.adults + values.dayGuests;
      const dayGuests = values.dayGuests ? ', ' + L.ofWhom + ' ' + number.format(values.dayGuests) + ' ' + L.dayVisitSummary : '';
      const guests = [counted(adultCount, L.adultsLabel) + dayGuests];
      if (values.children) {
        guests.push(counted(values.children, L.kidsLabel) + ' ' + L.childrenAge + ' ' + L.free.toLowerCase());
        guests.push(L.headcount + ' ' + counted(adultCount + values.children, L.guests));
      }
      return { dates, guests, nights };
    }

    function applyPane() {
      const section = panes.get(activeName);
      if (activeName === 'guests' && quote(data()).overCapacity) {
        section.querySelector('[data-bk-guest-error]').scrollIntoView({ block: 'nearest' });
        return;
      }
      if (activeName === 'dates' && !quote(data()).validDates) {
        dateError = true;
        calendarInstruction();
        return;
      }
      const invalid = section.querySelector('input:invalid');
      if (invalid) {
        invalid.reportValidity();
        return;
      }
      if (activeName === 'dates' && activeTrigger === mainButton) {
        showContact();
        return;
      }
      dialog.close();
    }

    function prepareRequest(event) {
      event.preventDefault();
      if (activeName !== 'contact' || !dialog.open) return;
      const phone = field('phone');
      if (!phone.reportValidity()) return;
      const selection = renderSummary();
      const { options, result } = selection;
      const info = requestInfo(selection);
      const lines = [
        L.greeting,
        L.phone + ': ' + phone.value.trim(),
        L.dates + ': ' + info.dates + (info.nights ? ' · ' + info.nights + ' (с 16:00 / до 12:00)' : ''),
        L.guestsLabel + ': ' + info.guests.join(' · ')
      ];
      if (options.length) lines.push(L.servicesLabel + ':\n• ' + options.map(([label]) => label).join('\n• '));
      lines.push(L.estimate + ': ' + estimateText(result));
      if (result.notes.length) lines.push(result.notes.join(' '));
      prepared = lines.join('\n');
      const contact = panes.get('contact');
      const whatsapp = contact.querySelector('[data-bk-whatsapp]');
      const target = new URL(whatsapp.href);
      target.searchParams.set('text', prepared);
      whatsapp.href = target.href;
      contact.querySelector('[data-bk-copy-status]').hidden = true;
      contact.querySelector('[data-bk-message]').hidden = true;
      contact.querySelector('.bk-contact').hidden = true;
      phone.required = false;
      contact.querySelector('.bk-ready').hidden = false;
      whatsapp.focus({ preventScroll: true });
    }

    async function copyRequest() {
      const contact = panes.get('contact');
      const status = contact.querySelector('[data-bk-copy-status]');
      const message = contact.querySelector('[data-bk-message]');
      const original = status.dataset.bkSuccess || status.textContent;
      status.dataset.bkSuccess = original;
      try {
        await navigator.clipboard.writeText(prepared);
        status.textContent = original;
        message.hidden = true;
      } catch {
        status.textContent = L.copyError;
        message.textContent = prepared;
        message.hidden = false;
        const range = document.createRange();
        range.selectNodeContents(message);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        message.focus({ preventScroll: true });
      }
      status.hidden = false;
    }

    form.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      const trigger = button.dataset;
      if ('bkDay' in trigger) selectDay(Number(trigger.bkDay));
      if ('bkMonth' in trigger) navigateMonth(Number(trigger.bkMonth));
      if ('bkClear' in trigger) clearDates();
      if ('bkContactDates' in trigger) showDates(mainButton);
      if ('bkDate' in trigger) showDates();
      if ('bkOpen' in trigger && !('bkDate' in trigger)) showPane(trigger.bkOpen, button);
      if ('bkBook' in trigger) showContact();
      if ('bkClose' in trigger) dialog.close();
      if ('bkApply' in trigger) applyPane();
      if ('bkCopy' in trigger) void copyRequest();
      if ('bkEdit' in trigger) {
        const contact = panes.get('contact');
        contact.querySelector('.bk-contact').hidden = false;
        contact.querySelector('.bk-ready').hidden = true;
        field('phone').required = true;
        field('phone').focus();
      }
      if ('bkStep' in trigger) {
        const input = button.closest('.bk-step').querySelector('input');
        setStep(input, amount(input.name, Number(input.min)) + Number(trigger.bkStep));
      }
    });
    form.addEventListener('keydown', calendarKeys);
    form.addEventListener('submit', prepareRequest);
    form.addEventListener('input', event => {
      const input = event.target;
      if (input.name === 'phone') return;
      if (input.name === 'childrenUnder12') {
        setStep(field('children'), input.checked ? Math.max(1, amount('children')) : 0);
        return;
      }
      if (input.closest('.bk-step')) {
        if (input.value !== '') setStep(input, input.valueAsNumber);
      } else {
        renderSummary();
      }
    });
    form.addEventListener('change', event => {
      const input = event.target;
      if (input.closest('.bk-step') && input.value === '') setStep(input, Number(input.min));
      if (input.name === 'tubDate' && !input.validity.valid) input.reportValidity();
    });

    for (const button of triggerButtons) {
      if (button.hasAttribute('aria-haspopup')) button.setAttribute('aria-expanded', 'false');
    }
    const today = currentDay();
    const weekend = today + (CFG.weekendStart - dayDate(today).getUTCDay() + 7) % 7;
    chooseRange(weekend, weekend + CFG.minNights);

    function reveal() {
      form.scrollIntoView({ block: 'center', behavior: 'instant' });
      rangeField.focus({ preventScroll: true });
    }

    function fromCalculator(selection, trigger) {
      reveal();
      const start = parseDay(selection.checkin);
      const end = parseDay(selection.checkout);
      chooseRange(start, end);
      pane('guests');
      field('adults').value = String(Math.min(CFG.includedGuests, selection.adults));
      field('extraGuests').value = String(Math.max(0, selection.adults - CFG.includedGuests));
      field('childrenUnder12').checked = selection.children > 0;
      field('children').value = String(selection.children);
      field('dayGuests').value = String(selection.dayGuests);
      stepBounds();
      showContact(trigger);
    }

    return { reveal, fromCalculator };
  }

  const pageForm = document.querySelector('[data-bk]');
  const controls = pageForm ? mount(pageForm) : {};
  window.houseBooking = { quote, rub, today: () => isoDay(currentDay()), package: CFG.package,
    maxPaidGuests, maxChildren: CFG.maxChildren, ...controls };
})();

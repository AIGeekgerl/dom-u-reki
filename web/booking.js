(() => {
  'use strict';

  const CFG = {
    millisecondsPerDay: 86_400_000,
    timezone: 'Europe/Moscow',
    minNights: 2,
    maxPaidGuests: 4,
    maxChildren: 12,
    includedGuests: 2,
    freeChildAge: 12,
    discountNights: 5,
    rates: { weekday: 5900, weekend: 9900, sunday: 6900, holiday: 9900 },
    extras: { guest: 1000, day: 500, tub: 4500, dog: 1500, deposit: 5000 },
    package: { checkin: '2026-12-31', checkout: '2027-01-03', amount: 55000 },
    // Постоянные даты праздников. Переносы выходных и особые условия подтверждает хозяин.
    holidays: { 1: [1, 2, 3, 4, 5, 6, 7, 8], 2: [23], 3: [8], 5: [1, 9], 6: [12], 11: [4] }
  };

  const L = {
    close: 'Закрыть окно',
    arrival: 'Выберите дату заезда',
    departure: 'Выберите выезд — минимум через 2 ночи',
    selectDates: 'Укажите обе даты. Минимальный срок — 2 ночи.',
    nights: { one: 'ночь', few: 'ночи', many: 'ночей', other: 'ночей' },
    guests: { one: 'гость', few: 'гостя', many: 'гостей', other: 'гостей' },
    options: { one: 'опция', few: 'опции', many: 'опций', other: 'опций' },
    years: { one: 'год', few: 'года', many: 'лет', other: 'лет' },
    child: 'Ребёнок',
    separateBed: 'отдельное спальное место',
    noBed: 'без отдельного места',
    ageMissing: 'Укажите возраст каждого ребёнка',
    estimate: 'Ориентировочная стоимость',
    selectedExtras: 'Доплаты',
    freeChildren: 'Дети до 12 лет',
    free: 'Бесплатно',
    overCapacity: 'До четырёх гостей по взрослому тарифу. Уменьшите число взрослых или детей от 12 лет.',
    guestCapacity: 'Проверьте состав гостей',
    perNight: 'за ночь',
    perVisit: 'за визит',
    dayVisitSummary: 'без ночёвки',
    videoPause: 'Пауза',
    videoPlay: 'Воспроизвести видео',
    videoPhoto: 'Показать фото',
    videoMode: 'Показать видео',
    rates: { weekday: 'Пн–Чт', weekend: 'Пт–Сб', sunday: 'Воскресенье', holiday: 'Праздничные ночи' },
    package: 'Новогодний пакет до 4 гостей',
    addGuest: 'Дополнительные гости с ночёвкой',
    dayGuests: 'Гости без ночёвки',
    tub: 'Банный чан',
    dog: 'Маленькая собака',
    bikes: 'Велосипеды для взрослых',
    arrivalTime: 'Планируемое время приезда',
    wishes: 'Пожелания',
    deposit: 'Возвратный залог по объявлению Суточно.ру',
    discount: 'Хозяин уточнит скидку от 5 ночей.',
    specialDates: 'Хозяин уточнит стоимость на новогодние даты.',
    dogRate: 'Доплата за собаку рассчитана по нижней границе.',
    copyError: 'Выделите текст и скопируйте его вручную.',
    greeting: 'Здравствуйте! Хочу забронировать «Дом у реки».',
    phone: 'Телефон',
    dates: 'Заезд / выезд',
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

  function quote({ checkin, checkout, adults, children = [], dayGuests = 0, tub = 0, dog = false }) {
    const start = parseDay(checkin);
    const end = parseDay(checkout);
    const nights = start === null || end === null ? 0 : end - start;
    const validDates = nights >= CFG.minNights;
    const packageStart = parseDay(CFG.package.checkin);
    const packageEnd = parseDay(CFG.package.checkout);
    const exactPackage = validDates && start === packageStart && end === packageEnd;
    const overlapsPackage = validDates && start < packageEnd && end > packageStart;
    const hasMissingAges = children.some(child => child.age === null);
    const freeChildren = children.filter(child => Number.isInteger(child.age) && child.age < CFG.freeChildAge).length;
    const billable = adults + children.filter(child => child.age >= CFG.freeChildAge).length;
    const overCapacity = billable > CFG.maxPaidGuests;
    const extraGuests = Math.max(0, billable - CFG.includedGuests);
    const overnightFee = validDates && !exactPackage ? extraGuests * nights * CFG.extras.guest : 0;
    const dayFee = dayGuests * CFG.extras.day;
    const lines = exactPackage ? [[L.package, CFG.package.amount]] : validDates ? lodgingLines(start, end) : [];
    if (overnightFee) {
      lines.push([L.addGuest + ' (' + extraGuests + ' × ' + nights + ')', overnightFee]);
    }
    if (validDates && freeChildren) lines.push([L.freeChildren + ' × ' + freeChildren, 0]);
    if (dayFee) lines.push([L.dayGuests + ' × ' + dayGuests, dayFee]);
    if (tub) lines.push([L.tub + ' × ' + tub, tub * CFG.extras.tub]);
    if (dog) lines.push([L.dog, CFG.extras.dog, true]);

    const discount = validDates && !exactPackage && nights >= CFG.discountNights;
    const notes = [];
    if (discount) notes.push(L.discount);
    if (overlapsPackage && !exactPackage) notes.push(L.specialDates);
    if (dog) notes.push(L.dogRate);
    const total = lines.reduce((sum, line) => sum + line[1], 0);
    return { validDates, nights, exactPackage, overlapsPackage, hasMissingAges, overCapacity,
      extraGuests, overnightFee, dayFee, discount, notes, lines, total };
  }

  function addText(parent, tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return parent.appendChild(node);
  }

  function mount(form) {
    const field = name => form.elements.namedItem(name);
    const fieldValue = (name, fallback = '') => field(name)?.value ?? fallback;
    const amount = (name, fallback = 0) => {
      const value = Number(fieldValue(name, fallback));
      return Number.isSafeInteger(value) && value >= 0 ? value : fallback;
    };
    const flag = name => Boolean(field(name)?.checked);
    const dateFields = [...form.querySelectorAll('[data-bk-date]')];
    const mainButton = form.querySelector('[data-bk-book]');
    const initial = {
      dates: dateFields.map(button => button.querySelector('[data-bk-value]').textContent),
      estimate: form.querySelector('[data-bk-estimate]').textContent,
      amount: form.querySelector('[data-bk-amount]').textContent,
      services: form.querySelector('[data-bk-open="services"] [data-bk-value]').textContent
    };
    const rangeField = dateFields.find(button => button.dataset.bkDate === 'range');
    const checkoutField = rangeField || dateFields.find(button => button.dataset.bkDate === 'checkout');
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
      const childCount = amount('children');
      const children = Array.from({ length: childCount }, (_, index) => {
        const input = field('childAge' + (index + 1));
        return {
          age: input?.value && input.validity.valid ? input.valueAsNumber : null,
          bed: flag('childBed' + (index + 1))
        };
      });
      return {
        checkin: fieldValue('checkin'), checkout: fieldValue('checkout'),
        adults: amount('adults', CFG.includedGuests), children,
        dayGuests: amount('dayGuests'), tub: amount('tub'), dog: flag('dog')
      };
    }

    function wishes(values) {
      const options = [];
      if (values.tub) {
        const tubWhen = [fieldValue('tubDate'), fieldValue('tubTime')].filter(Boolean).join(' ');
        options.push(L.tub + ' × ' + values.tub + (tubWhen ? ' (' + tubWhen + ')' : ''));
      }
      if (values.dog) {
        const dogDetails = fieldValue('dogDetails').trim();
        options.push(L.dog + (dogDetails ? ' — ' + dogDetails : ''));
      }
      for (const name of ['selfCheckin', 'documents', 'highChair', 'sup']) {
        const input = field(name);
        if (input?.checked) options.push(input.labels[0].querySelector('span').firstChild.textContent.trim());
      }
      if (amount('bikes')) options.push(L.bikes + ' × ' + amount('bikes'));
      if (fieldValue('arrivalTime')) options.push(L.arrivalTime + ' — ' + fieldValue('arrivalTime'));
      if (fieldValue('comment').trim()) options.push(L.wishes + ' — ' + fieldValue('comment').trim());
      return options;
    }

    function guestCostText(result) {
      if (result.hasMissingAges) return L.ageMissing;
      if (result.overCapacity) return L.guestCapacity;
      if (result.validDates) return rub(result.overnightFee + result.dayFee);
      const parts = [];
      if (result.extraGuests) parts.push(rub(result.extraGuests * CFG.extras.guest) + ' ' + L.perNight);
      if (result.dayFee) parts.push(rub(result.dayFee) + ' ' + L.perVisit);
      return parts.join(' · ') || rub(0);
    }

    function estimateText(result) {
      if (result.overCapacity) return L.guestCapacity;
      if (result.hasMissingAges) return L.ageMissing;
      if (result.validDates || result.lines.length) {
        return (result.lines.some(line => line[2]) ? 'от ' : '') + rub(result.total);
      }
      return initial.amount;
    }

    function serviceFields() {
      const services = panes.get('services');
      if (!services) return;
      const tubTimes = services.querySelector('[data-bk-tub-times]');
      const dogDetails = services.querySelector('[data-bk-dog-details]');
      const tubDate = field('tubDate');
      tubTimes.hidden = !amount('tub');
      dogDetails.hidden = !flag('dog');
      tubDate.disabled = tubTimes.hidden;
      field('tubTime').disabled = tubTimes.hidden;
      field('dogDetails').disabled = dogDetails.hidden;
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
      if (dates.checkin) dates.range = dates.checkin + ' — ' + (dates.checkout || '…');
      dateFields.forEach((button, index) => {
        button.querySelector('[data-bk-value]').textContent = dates[button.dataset.bkDate] || initial.dates[index];
      });
      const guestParts = [];
      if (values.children.length || values.dayGuests) {
        guestParts.push(number.format(values.adults) + ' ' + L.adult);
        if (values.children.length) guestParts.push(number.format(values.children.length) + ' ' + L.children);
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

      const options = wishes(values);
      form.querySelector('[data-bk-open="services"] [data-bk-value]').textContent =
        options.length ? counted(options.length, L.options) : initial.services;

      form.querySelectorAll('[data-bk-estimate]').forEach(label => {
        label.textContent = result.validDates ? L.estimate : result.lines.length ? L.selectedExtras : initial.estimate;
      });
      form.querySelectorAll('[data-bk-amount]').forEach(output => {
        output.textContent = estimateText(result);
      });
      form.querySelectorAll('[data-bk-costs]').forEach(list => {
        list.replaceChildren();
        const lines = result.lines.slice();
        if (result.validDates && panes.get('contact')?.contains(list)) {
          lines.push([L.deposit + ' (отдельно)', CFG.extras.deposit]);
        }
        list.hidden = !lines.length || result.hasMissingAges || result.overCapacity;
        for (const [label, cost, from] of lines) {
          const row = list.appendChild(document.createElement('li'));
          addText(row, 'span', label);
          addText(row, 'span', cost === 0 ? L.free : (from ? 'от ' : '') + rub(cost));
        }
      });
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
      const monthCount = rangeField ? 1 : 2;
      grid.replaceChildren();
      for (let index = 0; index < monthCount; index++) {
        const first = monthStart(visibleMonth, index);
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
        grid.append(fragment);
      }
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
      const shownMonths = rangeField || matchMedia('(width <= 639px)').matches ? 1 : 2;
      if (day < visibleMonth || day >= monthStart(visibleMonth, shownMonths)) visibleMonth = monthStart(day);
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

    function quickDates(choice) {
      const today = currentDay();
      const weekendOffset = (5 - dayDate(today).getUTCDay() + 7) % 7;
      const offsets = { today: 0, tomorrow: 1, weekend: weekendOffset };
      const from = choice === 'clear' ? null : today + offsets[choice];
      const until = from === null ? null : from + CFG.minNights;
      chooseRange(from, until);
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
      for (const input of form.querySelectorAll('.bk-step input')) {
        const step = input.closest('.bk-step');
        const value = amount(input.name);
        step.querySelector('[data-bk-step="-1"]').disabled = value <= Number(input.min);
        step.querySelector('[data-bk-step="1"]').disabled = input.max !== '' && value >= Number(input.max);
      }
      const holder = form.querySelector('[data-bk-children]');
      if (!holder) return;
      const count = amount('children');
      while (holder.children.length > count) holder.lastElementChild.remove();
      while (holder.children.length < count) {
        const index = holder.children.length + 1;
        const fragment = form.querySelector('[data-bk-child]').content.cloneNode(true);
        fragment.querySelector('legend').textContent = L.child + ' ' + index;
        fragment.querySelector('input[type="number"]').name = 'childAge' + index;
        fragment.querySelector('input[type="checkbox"]').name = 'childBed' + index;
        holder.append(fragment);
      }
      holder.hidden = count === 0;
    }

    function setStep(input, value) {
      const min = Number(input.min);
      const max = input.max ? Number(input.max) : Number.MAX_SAFE_INTEGER;
      const bounded = Math.min(max, Math.max(min, Number.isFinite(value) ? Math.trunc(value) : min));
      if (input.valueAsNumber !== bounded) input.value = String(bounded);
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

    function showDates(which, trigger) {
      const start = parseDay(fieldValue('checkin'));
      const end = parseDay(fieldValue('checkout'));
      const choosingEnd = which === 'checkout' || which === 'range' && end === null;
      dateMode = choosingEnd && start !== null ? 'checkout' : 'checkin';
      dateError = false;
      calendarFocus = dateMode === 'checkout' ? end ?? calendarMin() : start ?? currentDay();
      visibleMonth = monthStart(calendarFocus);
      showPane('dates', trigger);
      renderCalendar({ moveFocus: true });
    }

    function showContact(trigger = mainButton) {
      const selection = renderSummary();
      if (!selection.result.validDates || parseDay(selection.values.checkin) < currentDay()) {
        const trigger = selection.values.checkin && parseDay(selection.values.checkin) >= currentDay() ? checkoutField : dateFields[0];
        showDates(trigger.dataset.bkDate, trigger);
        return;
      }
      if (selection.result.hasMissingAges || selection.result.overCapacity) {
        const guestsButton = form.querySelector('[data-bk-open="guests"]');
        showPane('guests', guestsButton);
        const invalid = panes.get('guests').querySelector('input:invalid');
        invalid?.reportValidity();
        return;
      }
      const contact = pane('contact');
      const info = requestInfo(selection);
      contact.querySelector('[data-bk-request-dates]').textContent = info.dates;
      contact.querySelector('[data-bk-request-guests]').textContent = info.guests;
      const list = contact.querySelector('[data-bk-request-services]');
      list.replaceChildren();
      selection.options.forEach(option => addText(list, 'li', option));
      list.hidden = selection.options.length === 0;
      contact.querySelector('.bk-contact').hidden = false;
      contact.querySelector('.bk-ready').hidden = true;
      showPane('contact', trigger);
    }

    function requestInfo({ values, result }) {
      const dates = fullFormat.format(dayDate(parseDay(values.checkin))) + ' — ' +
        fullFormat.format(dayDate(parseDay(values.checkout))) + ' · ' + counted(result.nights, L.nights);
      const guestCount = values.adults + values.children.length;
      const children = values.children.map(child =>
        counted(child.age, L.years) + ', ' + (child.bed ? L.separateBed : L.noBed)
      ).join('; ');
      let guests = counted(guestCount, L.guests) + ' · ' + values.adults + ' ' + L.adult;
      if (values.children.length) guests += ', ' + values.children.length + ' ' + L.children + ' (' + children + ')';
      if (values.dayGuests) guests += ' · ' + L.dayGuests.toLowerCase() + ': ' + values.dayGuests;
      return { dates, guests };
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
        L.dates + ': ' + info.dates + ' (с 16:00 / до 12:00)',
        L.guestsLabel + ': ' + info.guests
      ];
      if (options.length) lines.push(L.servicesLabel + ':\n• ' + options.join('\n• '));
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
      if ('bkQuick' in trigger) quickDates(trigger.bkQuick);
      if ('bkDate' in trigger) showDates(trigger.bkDate, button);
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
    matchMedia('(width <= 639px)').addEventListener('change', () => {
      if (activeName === 'dates' && dialog.open) renderCalendar();
    });
    renderSummary();

    function reveal() {
      form.scrollIntoView({ block: 'center', behavior: 'instant' });
      dateFields[0].focus({ preventScroll: true });
    }

    function fromCalculator(selection, trigger) {
      reveal();
      const start = parseDay(selection.checkin);
      const end = parseDay(selection.checkout);
      chooseRange(start, end);
      pane('guests');
      field('adults').value = String(selection.adults);
      field('children').value = String(selection.children);
      field('dayGuests').value = String(selection.dayGuests);
      stepBounds();
      for (const age of form.querySelectorAll('input[name^=childAge]')) {
        if (age.valueAsNumber >= CFG.freeChildAge) age.value = '';
      }
      showContact(trigger);
    }

    return { reveal, fromCalculator };
  }

  function mountPreview(preview) {
    const video = preview.querySelector('video');
    const actions = preview.querySelector('.bk-preview-controls');
    const playButton = preview.querySelector('[data-bk-video-play]');
    const modeButton = preview.querySelector('[data-bk-video-mode]');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');

    function updateLabels() {
      const shown = video.hasAttribute('data-bk-playing');
      playButton.hidden = !shown;
      playButton.textContent = video.paused ? L.videoPlay : L.videoPause;
      modeButton.textContent = shown ? L.videoPhoto : L.videoMode;
    }

    function showPhoto() {
      video.removeAttribute('data-bk-playing');
      video.pause();
      updateLabels();
    }

    async function showVideo() {
      try {
        await video.play();
        video.setAttribute('data-bk-playing', '');
        updateLabels();
      } catch {
        showPhoto();
      }
    }

    video.addEventListener('loadedmetadata', () => { actions.hidden = false; });
    video.addEventListener('pause', updateLabels);
    video.addEventListener('playing', () => { actions.hidden = false; updateLabels(); });
    video.addEventListener('error', () => { actions.hidden = true; showPhoto(); });
    playButton.addEventListener('click', () => {
      if (video.paused) void showVideo();
      else video.pause();
    });
    modeButton.addEventListener('click', () => {
      if (video.hasAttribute('data-bk-playing')) showPhoto();
      else void showVideo();
    });
    motion.addEventListener('change', () => { if (motion.matches) showPhoto(); });
    if (video.readyState > 0) actions.hidden = false;
    updateLabels();
    if (!motion.matches) void showVideo();
  }

  const preview = document.querySelector('[data-bk-preview]');
  if (preview) mountPreview(preview);

  const pageForm = document.querySelector('[data-bk]');
  const controls = pageForm ? mount(pageForm) : {};
  window.houseBooking = { quote, rub, today: () => isoDay(currentDay()), package: CFG.package,
    maxPaidGuests: CFG.maxPaidGuests, maxChildren: CFG.maxChildren, ...controls };
})();

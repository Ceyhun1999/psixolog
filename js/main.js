(() => {
  'use strict';

  /* ---------- Настройки: меняются в одном месте ---------- */
  // Пустая строка убирает контакт со всего сайта, 'soon' показывает его без ссылки
  const CONTACTS = {
    telegram: 'https://t.me/Elena_99_88',  // из профиля Елены в Telegram
    whatsapp: '',                          // временно скрыт: имя @Elena_99_88 ещё не активно. Когда включится: https://wa.me/Elena_99_88 (номер не показывать)
    max: 'https://max.ru/u/f9LHodD0cOK_5EoeUNIh7w-Lhr1sCFIJB2lFBybu7fYdUFE_Qfz4oMJQAUw',
    instagram: 'https://www.instagram.com/elena28quantum',
  };
  const METRIKA_ID = '';                   // TODO: номер счётчика Яндекс Метрики

  document.querySelectorAll('[data-contact]').forEach((a) => {
    const url = CONTACTS[a.dataset.contact];
    const box = a.closest('li, .or') || a; // .or прячется вместе со словом «или»
    box.hidden = !url;
    a.hidden = !url;
    if (!url || url === 'soon') return;
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.addEventListener('click', () => goal(`click_${a.dataset.contact}`));
  });
  document.querySelector('[data-meta-note]').hidden = !CONTACTS.instagram;

  /* ---------- Отзывы: родная прокрутка и две кнопки ---------- */
  // Ссылка для показа клиенту (?primer): отзывы-образцы без пометки. По обычному адресу пометка видна
  const demoNote = document.querySelector('.says__demo');
  if (demoNote && new URLSearchParams(location.search).has('primer')) demoNote.hidden = true;
  const says = document.querySelector('.says__list');
  if (says) {
    const steps = document.querySelectorAll('[data-say]');
    const start = () => says.getBoundingClientRect().left + parseFloat(getComputedStyle(says).paddingLeft);
    const ends = () => {
      const max = says.scrollWidth - says.clientWidth;
      // aria-disabled, а не disabled: фокус с клавиатуры не теряется на последнем отзыве
      steps.forEach((b) => b.setAttribute('aria-disabled', b.dataset.say < 0 ? says.scrollLeft < 4 : says.scrollLeft > max - 4));
    };
    steps.forEach((b) => b.addEventListener('click', () => {
      const from = start();
      const gaps = [...says.children].map((s) => s.getBoundingClientRect().left - from);
      const by = b.dataset.say > 0 ? gaps.find((g) => g > 8) : gaps.reverse().find((g) => g < -8);
      if (by === undefined) return;
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      says.scrollBy({ left: by, behavior: calm ? 'auto' : 'smooth' });
    }));
    says.addEventListener('scroll', ends, { passive: true });
    new ResizeObserver(ends).observe(says);
  }

  /* ---------- Метрика и цели ----------
     Цели (тип «JavaScript-событие»): open_form, form_sent, click_telegram, click_whatsapp, click_max, click_instagram */
  function goal(name) {
    if (METRIKA_ID && window.ym) window.ym(METRIKA_ID, 'reachGoal', name);
  }
  const store = { // в приватном режиме хранилище может быть закрыто
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* не страшно: спросим ещё раз */ } },
  };
  const startMetrika = () => {
    window.ym = window.ym || function ym(...args) { (window.ym.a = window.ym.a || []).push(args); };
    window.ym.l = Date.now();
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.append(tag);
    // Вебвизор выключен: в форме люди пишут личное, записывать это нельзя
    window.ym(METRIKA_ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  };
  // Баннер cookie. Без Метрики только уведомляет, с Метрикой спрашивает разрешение
  const key = METRIKA_ID ? 'metrika' : 'cookie-note';
  const answer = store.get(key);
  if (METRIKA_ID && answer === 'yes') startMetrika();
  if (!answer) {
    const bar = document.createElement('section');
    bar.className = 'cookie';
    bar.setAttribute('aria-label', 'Уведомление о cookie');
    const more = '<a href="cookies.html">Политика cookie</a>';
    bar.innerHTML = METRIKA_ID
      ? `<p>Можно считать посещения через Яндекс Метрику? Она использует cookie. ${more}</p>`
        + '<div><button class="btn btn--wax" type="button" data-answer="yes">Принять</button>'
        + '<button class="btn btn--line" type="button" data-answer="no">Отказаться</button></div>'
      : `<p>Сайт не следит за вами и не ставит рекламные cookie. В браузере хранится только отметка, что вы прочитали это сообщение. ${more}</p>`
        + '<div><button class="btn btn--wax" type="button" data-answer="ok">Понятно</button></div>';
    bar.addEventListener('click', (e) => {
      const value = e.target.closest('[data-answer]')?.dataset.answer;
      if (!value) return;
      store.set(key, value);
      bar.remove();
      if (value === 'yes') startMetrika();
    });
    // Не закрываем первый экран с кнопкой записи: спрашиваем, когда человек начал читать
    const ask = () => {
      if (window.scrollY < window.innerHeight * 0.5) return;
      window.removeEventListener('scroll', ask);
      document.body.append(bar);
    };
    window.addEventListener('scroll', ask, { passive: true });
    ask();
  }

  /* ---------- Кнопка с соцсетями ---------- */
  const social = document.querySelector('.social');
  const socialBtn = social.querySelector('.social__btn');
  const openSocial = (open) => {
    social.dataset.open = String(open);
    socialBtn.setAttribute('aria-expanded', String(open));
  };
  socialBtn.addEventListener('click', () => openSocial(social.dataset.open !== 'true'));
  document.addEventListener('click', (e) => { if (!social.contains(e.target) || e.target.closest('.social a')) openSocial(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || social.dataset.open !== 'true') return;
    if (social.contains(document.activeElement)) socialBtn.focus();
    openSocial(false);
  });
  social.addEventListener('focusout', (e) => { if (e.relatedTarget && !social.contains(e.relatedTarget)) openSocial(false); });

  /* ---------- Шапка: подложка появляется, как только страница прокручена ---------- */
  const top = document.querySelector('.top');
  const onTop = () => top.classList.toggle('top--clear', window.scrollY < 12);
  onTop();
  window.addEventListener('scroll', onTop, { passive: true });

  /* ---------- Прямая ссылка на формат (#format-son) сразу раскрывает его: для объявлений ---------- */
  const openByHash = () => {
    const el = /^#format-[a-z]+$/.test(location.hash) && document.querySelector(location.hash);
    if (!el) return;
    el.open = true;
    window.ScrollTrigger?.refresh();
    el.scrollIntoView({ behavior: 'instant', block: 'start' });
  };
  window.addEventListener('hashchange', openByHash);
  window.addEventListener('load', openByHash);
  document.querySelectorAll('.price__item, .faq__item').forEach((el) => el.addEventListener('toggle', () => window.ScrollTrigger?.refresh()));

  /* ---------- Движение ---------- */
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    if (window.SplitText) gsap.registerPlugin(SplitText);

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // Плавная прокрутка
      let lenis = null;
      let raf = null;
      if (window.Lenis) {
        lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.11 });
        lenis.on('scroll', ScrollTrigger.update);
        raf = (time) => lenis.raf(time * 1000);
        gsap.ticker.add(raf);
        gsap.ticker.lagSmoothing(0);
        window.pageScroll = lenis; // окно записи останавливает прокрутку страницы
      }

      // Фигура первого экрана дополнительно поворачивается от прокрутки
      gsap.to('.intro__spiral', {
        rotation: 40,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 },
      });

      gsap.to('.intro__dot', { scale: 1.16, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });

      // Постоянное движение: волны, бегущая строка
      window.Waves?.start(); // волны: js/waves.js
      const track = document.querySelector('.run__track');
      let copy = null;
      if (track) {
        copy = track.firstElementChild.cloneNode(true);
        track.appendChild(copy);
        gsap.to(track, { xPercent: -50, duration: 46, ease: 'none', repeat: -1 });
      }

      // Заголовки разделов выходят по строкам, строки прайса по очереди
      if (window.SplitText) {
        gsap.utils.toArray('.h2').forEach((el) => {
          SplitText.create(el, {
            type: 'lines',
            autoSplit: true,
            onSplit: (self) => gsap.from(self.lines, {
              y: 28, autoAlpha: 0, duration: 0.9, stagger: 0.09, ease: 'power3.out',
              scrollTrigger: { trigger: el, start: 'top 86%', once: true },
            }),
          });
        });
      }
      // Тот же «зрачок», что открывает сайт, заливает блок сопровождения
      const escort = document.querySelector('.escort');
      const flood = escort.querySelector('.escort__flood');
      const fitFlood = () => {
        const d = 2 * Math.hypot(escort.offsetWidth / 2, escort.offsetHeight) + 8;
        gsap.set(flood, { width: d, height: d, xPercent: -50, yPercent: -50 });
      };
      escort.classList.add('escort--flood');
      fitFlood();
      ScrollTrigger.addEventListener('refreshInit', fitFlood);
      gsap.fromTo(flood, { scale: 0.03 }, {
        scale: 1, ease: 'power1.in',
        scrollTrigger: { trigger: escort, start: 'top 98%', end: 'top 55%', scrub: 0.3 },
      });

      // Шаги записи: дорожка прорисовывается от заявки к разбору (само движение в CSS)
      const steps = document.querySelector('.steps');
      steps.classList.add('steps--wait');
      ScrollTrigger.create({ trigger: steps, start: 'top 80%', once: true, onEnter: () => steps.classList.remove('steps--wait') });

      gsap.from('.price__item', {
        y: 22, autoAlpha: 0, duration: 0.7, stagger: 0.1, ease: 'power2.out',
        scrollTrigger: { trigger: '.price', start: 'top 82%', once: true },
      });

      return () => {
        ScrollTrigger.removeEventListener('refreshInit', fitFlood);
        escort.classList.remove('escort--flood');
        steps.classList.remove('steps--wait');
        window.Waves?.stop();
        copy?.remove();
        if (lenis) { gsap.ticker.remove(raf); lenis.destroy(); window.pageScroll = null; }
      };
    });
    window.addEventListener('load', () => ScrollTrigger.refresh());
  }

  /* ---------- Поле телефона ---------- */
  const form = document.getElementById('request');
  if (!form) return;
  const phone = form.elements.phone;
  let iti = null;
  let loadPhoneUtils = null;

  const UI_RU = {
    selectedCountryAriaLabel: 'Изменить страну для номера телефона, выбрана ${countryName} (${dialCode})',
    noCountrySelected: 'Выберите страну для номера телефона',
    countryListAriaLabel: 'Список стран',
    searchPlaceholder: 'Поиск страны',
    clearSearchAriaLabel: 'Очистить поиск',
    closeCountrySelectorAriaLabel: 'Закрыть',
    searchEmptyState: 'Ничего не найдено',
    searchSummaryAria(count) {
      if (count === 0) return 'Ничего не найдено';
      const m10 = count % 10;
      const m100 = count % 100;
      if (m10 === 1 && m100 !== 11) return `Найден ${count} результат`;
      if (m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14)) return `Найдено ${count} результата`;
      return `Найдено ${count} результатов`;
    },
  };

  if (window.intlTelInput) {
    iti = window.intlTelInput(phone, {
      initialCountry: 'ru',
      countryOrder: ['ru', 'kz', 'by', 'ae', 'ge', 'am', 'rs', 'tr', 'th', 'de'],
      countryNameLocale: 'ru',
      uiTranslations: UI_RU,
      separateDialCode: true,
      strictMode: true,
      fullscreenParent: form.querySelector('.form__countries'), // на телефоне список стран открывается и внутри окна записи
      hiddenInputs: () => ({ phone: 'phone_full', country: 'phone_country' }),
    });
    // Список стран прокручивается сам, без плавной прокрутки страницы
    document.querySelectorAll('.iti__country-selector, .iti__dropdown-content').forEach((el) => el.setAttribute('data-lenis-prevent', ''));

    // Модуль проверки номера грузим, когда форма близко к экрану
    const utilsUrl = 'https://cdn.jsdelivr.net/npm/intl-tel-input@29.5.13/dist/js/utils.js';
    const loadUtils = loadPhoneUtils = () => window.intlTelInput.attachUtils(() => import(utilsUrl)).catch(() => {});
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          loadUtils();
        }
      }, { rootMargin: '800px 0px' });
      io.observe(form);
    } else {
      loadUtils();
    }
  }

  /* ---------- Окно записи ---------- */
  const modal = document.getElementById('modal');
  if (modal && modal.showModal) {
    const slot = modal.querySelector('.modal__form');
    const gapHolder = document.createElement('div'); // держит место формы в разделе, чтобы страница не прыгала
    let closing = 0;

    const settle = () => { // окно закрыто: форма возвращается в раздел вместе с введённым текстом
      clearTimeout(closing);
      closing = 0;
      modal.classList.remove('modal--closing');
      if (gapHolder.isConnected) gapHolder.replaceWith(form);
      document.documentElement.classList.remove('is-modal');
      window.pageScroll?.start();
    };
    const closeModal = (now) => {
      if (!modal.open || (closing && !now)) return;
      const finish = () => { modal.close(); settle(); };
      if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
      modal.classList.add('modal--closing');
      closing = setTimeout(finish, 240);
    };
    const openModal = () => {
      if (modal.open) return;
      gapHolder.style.height = `${form.offsetHeight}px`;
      form.replaceWith(gapHolder);
      slot.append(form);
      document.documentElement.classList.add('is-modal');
      window.pageScroll?.stop();
      modal.showModal();
      slot.scrollTop = 0;
      if (iti && window.intlTelInput.attachUtils) loadPhoneUtils?.();
    };

    document.querySelectorAll('[data-modal]').forEach((el) => el.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation(); // иначе плавная прокрутка уведёт к разделу
      if (el.dataset.format) form.elements.format.value = el.dataset.format;
      openModal();
      goal('open_form');
    }));
    modal.addEventListener('close', () => { if (!modal.open) settle(); });
    modal.addEventListener('cancel', (e) => { if (e.target === modal) { e.preventDefault(); closeModal(); } });
    modal.querySelector('.modal__close').addEventListener('click', () => closeModal());
    modal.addEventListener('keydown', (e) => { // Esc сначала закрывает список стран, потом окно
      if (e.key !== 'Escape') return;
      const listOpen = form.querySelector('.iti__selected-country[aria-expanded="true"]');
      e.preventDefault();
      if (!listOpen) closeModal();
    }, true);
    let pressed = null; // закрываем, только если и нажали, и отпустили на фоне
    modal.addEventListener('pointerdown', (e) => { pressed = e.target; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal && pressed === modal) closeModal();
      else if (e.target.closest('a[href^="#"]')) closeModal(true);
    });
  }

  /* ---------- Проверка и отправка ---------- */
  const state = document.getElementById('form-state');
  const sendBtn = form.querySelector('.form__send');

  const setError = (input, errId, text) => {
    const box = document.getElementById(errId);
    if (text) {
      input.setAttribute('aria-invalid', 'true');
      box.textContent = text;
      box.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      box.textContent = '';
      box.hidden = true;
    }
    return !text;
  };

  const phoneIsValid = () => {
    const digits = phone.value.replace(/\D/g, '');
    if (!digits) return false;
    if (iti && window.intlTelInput.utils) return iti.isValidNumber() === true;
    return digits.length >= 7; // модуль проверки не загрузился: проверяем только длину
  };

  const checks = [
    () => setError(form.elements.name, 'e-name',
      form.elements.name.value.trim() ? '' : 'Напишите имя.'),
    () => setError(phone, 'e-phone',
      phoneIsValid() ? '' : 'Проверьте номер: он не подходит для выбранной страны.'),
    () => setError(form.querySelector('[name="contact"]'), 'e-way',
      form.elements.contact.value ? '' : 'Выберите, где вам ответить.'),
    () => setError(form.elements.message, 'e-msg',
      form.elements.message.value.trim().length >= 20 ? '' : 'Опишите запрос хотя бы в паре предложений.'),
    () => setError(form.elements.consent, 'e-ok',
      form.elements.consent.checked ? '' : 'Без согласия я не смогу связаться с вами по заявке.'),
  ];

  form.addEventListener('input', (e) => {
    if (e.target.name === 'contact') setError(form.querySelector('[name="contact"]'), 'e-way', '');
    if (e.target.getAttribute('aria-invalid') === 'true') checks.forEach((c) => c());
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const results = checks.map((c) => c());
    if (results.includes(false)) {
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    const data = new FormData(form);
    if (iti && window.intlTelInput.utils) data.set('phone_full', iti.getNumber());

    // Метки рекламы уходят вместе с заявкой: видно, какое объявление её принесло
    const ad = [...new URLSearchParams(location.search)].filter(([k]) => /^(utm_[a-z]+|yclid)$/.test(k));
    if (ad.length) data.set('source', ad.map(([k, v]) => `${k}: ${v}`).join('\n'));

    sendBtn.disabled = true;
    sendBtn.textContent = 'Отправляю заявку…';
    state.textContent = '';

    try {
      const res = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || json.ok !== true) throw new Error('send failed');
      goal('form_sent');
      form.classList.add('form--done');
      state.textContent = `Заявка отправлена. Напишу вам в ${data.get('contact')}.`;
      state.focus?.();
    } catch (err) {
      sendBtn.disabled = false;
      sendBtn.textContent = 'Отправить заявку';
      state.innerHTML = 'Заявка не отправилась: сервер не ответил. Попробуйте ещё раз или '
        + `<a href="${CONTACTS.telegram}" target="_blank" rel="noopener">напишите мне в Telegram</a>`
        + (CONTACTS.max.startsWith('http') ? ` или <a href="${CONTACTS.max}" target="_blank" rel="noopener">в MAX</a>.` : '.');
    }
  });
})();

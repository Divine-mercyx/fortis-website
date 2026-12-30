/* Fortis marketing site — interactions. No dependencies. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Offline notice, and the service worker that replaces the browser's error page ---------- */
  let netBar = null;
  const showNet = () => {
    if (navigator.onLine === false && !netBar) {
      netBar = document.createElement('div');
      netBar.className = 'net-bar';
      netBar.setAttribute('role', 'status');
      netBar.textContent = "You're offline. Pages will load again once you reconnect.";
      document.body.appendChild(netBar);
    } else if (navigator.onLine !== false && netBar) {
      netBar.remove();
      netBar = null;
    }
  };
  window.addEventListener('offline', showNet);
  window.addEventListener('online', showNet);
  showNet();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* the site works without it */ }); });
  }

  /* ---------- Word-by-word headline reveal ---------- */
  $$('.words').forEach((el) => {
    let i = 0;
    const wrap = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement('span');
            w.className = 'w';
            const inner = document.createElement('span');
            inner.textContent = part;
            inner.style.setProperty('--i', i++);
            w.appendChild(inner);
            frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          wrap(child);
        }
      });
    };
    wrap(el);
  });

  /* ---------- Count-up numbers ---------- */
  const countUp = (el) => {
    const target = Number(el.dataset.count);
    if (reduce) { el.textContent = target.toLocaleString('en-US'); return; }
    const start = performance.now();
    const dur = 1600;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * eased).toLocaleString('en-US');
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('in');
      $$('[data-count]', el).forEach(countUp);
      if (el.matches('[data-count]')) countUp(el);
      io.unobserve(el);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -60px 0px' });
  $$('.reveal, .words, .stat, .timeline, [data-win], #wordmark').forEach((el) => io.observe(el));

  /* ---------- Nav: scrolled state + mega menus ---------- */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const menus = $$('[data-menu]');
  const closeMenus = (except) => menus.forEach((m) => {
    if (m === except) return;
    m.classList.remove('open');
    $('.nav-trigger', m).setAttribute('aria-expanded', 'false');
  });
  menus.forEach((m) => {
    const trigger = $('.nav-trigger', m);
    let timer;
    const open = () => { clearTimeout(timer); closeMenus(m); m.classList.add('open'); trigger.setAttribute('aria-expanded', 'true'); };
    const close = () => { timer = setTimeout(() => { m.classList.remove('open'); trigger.setAttribute('aria-expanded', 'false'); }, 160); };
    m.addEventListener('mouseenter', open);
    m.addEventListener('mouseleave', close);
    trigger.addEventListener('click', () => (m.classList.contains('open') ? close() : open()));
    $$('a', m).forEach((a) => a.addEventListener('click', () => closeMenus()));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-menu]')) closeMenus(); });

  /* ---------- Mobile drawer ---------- */
  const drawer = $('#drawer');
  const setDrawer = (open) => {
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  $('#burger').addEventListener('click', () => setDrawer(true));
  $('#drawer-close').addEventListener('click', () => setDrawer(false));
  $$('a', drawer).forEach((a) => a.addEventListener('click', () => setDrawer(false)));

  /* ---------- Story: open the next receipt ---------- */
  const peek = $('#peek');
  if (peek) {
    const FIRST = 10479;
    const MINE = 10482;
    const LIST = [
      ['Bola T.', 'Ikeja Clinic', '₦48,500', 'Blood tests'],
      ['Chidi N.', 'Grace Schools', '₦310,000', 'School fees, 2 children'],
      ['Halima S.', 'Musa S.', '₦15,000', 'For Mum'],
      ['Amaka O. (you)', 'Kemi A.', '₦25,000', 'House rent, part 2'],
      ['Ifeanyi U.', 'QuickCash Loans', '₦72,400', 'Late loan repayment'],
      ['Ngozi E.', 'Barr. Adeyemi', '₦150,000', 'Court case, first payment'],
      ['Sade K.', 'Tobi K.', '₦5,000', 'Transport'],
      ['Yusuf B.', 'Yusuf B.', '₦1,200,000', 'Savings, everything'],
    ];
    const seen = new Set();
    let id = MINE;
    const show = () => {
      const [from, to, amt, why] = LIST[id - FIRST];
      const mine = id === MINE;
      if (!mine) seen.add(id);
      peek.classList.toggle('leak', !mine);
      $('#peek-id').textContent = id;
      $('#peek-owner').textContent = mine ? 'Your receipt' : `${from.split(' ')[0]}'s receipt, not yours`;
      $('#peek-amt').textContent = amt;
      $('#peek-from').textContent = from;
      $('#peek-to').textContent = to;
      $('#peek-for').textContent = why;
      const n = seen.size;
      $('#peek-say').textContent = mine
        ? (n ? `This one is yours. You've also read ${n} that ${n === 1 ? "isn't" : "aren't"}.` : 'This one is yours. Now press the plus button.')
        : (n === 1 ? "You've just read a stranger's receipt. The app didn't stop you." : `That's ${n} strangers now. No alarm has gone off.`);
      $('#peek-prev').disabled = id === FIRST;
      $('#peek-next').disabled = id === FIRST + LIST.length - 1;
    };
    $('#peek-prev').addEventListener('click', () => { id -= 1; show(); });
    $('#peek-next').addEventListener('click', () => { id += 1; show(); });
  }

  /* ---------- Story: a year of releases, 20 a month ---------- */
  const yearmap = $('#yearmap');
  if (yearmap) {
    const TESTED = [8, 235];
    yearmap.innerHTML = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((m, i) => `<div><b>${m}</b>${Array.from({ length: 20 }, (_, k) => {
      const r = i * 20 + k;
      return `<i class="${TESTED.includes(r) ? 't' : r >= 75 && r < 235 ? 'o' : ''}"></i>`;
    }).join('')}</div>`).join('');
  }

  /* ---------- Pricing toggle ---------- */
  $$('[data-bill]').forEach((b) => b.addEventListener('click', () => {
    const yearly = b.dataset.bill === 'y';
    $$('[data-bill]').forEach((x) => x.classList.toggle('on', x === b));
    $$('.price[data-m]').forEach((p) => { p.innerHTML = `${yearly ? p.dataset.y : p.dataset.m}<small>${yearly ? '/yr' : '/mo'}</small>`; });
    $$('.per[data-m]').forEach((p) => { p.textContent = yearly ? p.dataset.y : p.dataset.m; });
  }));

  /* ---------- FAQ accordion ---------- */
  $$('.faq-item').forEach((item) => {
    const q = $('.faq-q', item);
    const a = $('.faq-a', item);
    q.addEventListener('click', () => {
      const open = !item.classList.contains('open');
      item.classList.toggle('open', open);
      q.setAttribute('aria-expanded', String(open));
      a.style.height = open ? `${a.scrollHeight}px` : '0px';
    });
  });

  /* ---------- Early access / contact form ---------- */
  const formWrap = $('#ea-form');
  const form = formWrap && $('form', formWrap);
  if (form) {
    const params = new URLSearchParams(location.search);
    const plan = params.get('plan');
    const topic = params.get('topic');
    if (plan && $('#plan-select')) $('#plan-select').value = plan;
    if (topic) { const r = $(`input[name=topic][value="${CSS.escape(topic)}"]`, form); if (r) r.checked = true; }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true;
      $$('input[required]', form).forEach((input) => {
        const valid = input.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim()) : input.value.trim().length > 1;
        input.closest('.field').classList.toggle('err', !valid);
        if (!valid) ok = false;
      });
      if (!ok) { const bad = $('.field.err input', form); if (bad) bad.focus(); return; }
      const btn = $('button[type=submit]', form);
      const label = btn.firstChild.textContent;
      const problem = $('.form-error', form);
      problem.hidden = true;
      btn.disabled = true;
      btn.firstChild.textContent = 'Sending… ';
      fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      })
        .then((res) => {
          if (!res.ok) throw Object.assign(new Error('not sent'), { status: res.status });
          formWrap.classList.add('sent');
          // The form was tall, so its replacement can end up above the visible part of the page.
          formWrap.style.scrollMarginTop = '110px';
          formWrap.scrollIntoView({ block: 'start' });
        })
        .catch((err) => {
          problem.textContent = err.status === 429
            ? "You've sent several messages already. Please wait ten minutes, then try again."
            : err.status === 400
              ? "Your message wasn't sent. Check your details, and keep the message under 4,000 characters."
              : "Your message wasn't sent. What you typed is still here, so please try again in a few minutes.";
          problem.hidden = false;
        })
        .finally(() => { btn.disabled = false; btn.firstChild.textContent = label; });
    });
    $$('input', form).forEach((i) => i.addEventListener('input', () => { const f = i.closest('.field'); if (f) f.classList.remove('err'); }));
  }

  /* ---------- Copy buttons ---------- */
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); } catch { return; }
    const label = b.lastChild;
    const prev = label.textContent;
    b.classList.add('done'); label.textContent = 'Copied';
    setTimeout(() => { b.classList.remove('done'); label.textContent = prev; }, 1600);
  }));

  /* ---------- Scroll-spy for sub navigation and legal contents ---------- */
  const spyLinks = $$('.subnav a[href^="#"], .toc a[href^="#"]');
  if (spyLinks.length) {
    const targets = spyLinks.map((a) => $(a.getAttribute('href'))).filter(Boolean);
    const setOn = (id) => spyLinks.forEach((a) => {
      const on = a.getAttribute('href') === `#${id}`;
      a.classList.toggle('on', on);
      if (on && a.closest('.subnav')) {
        const bar = a.parentElement;
        const left = a.offsetLeft - bar.clientWidth / 2 + a.clientWidth / 2;
        bar.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
      }
    });
    const spy = () => {
      const y = window.scrollY + 180;
      let current = null;
      targets.forEach((t) => { if (t.getBoundingClientRect().top + window.scrollY <= y) current = t.id; });
      if (current) setOn(current); else spyLinks.forEach((a) => a.classList.remove('on'));
    };
    window.addEventListener('scroll', spy, { passive: true });
    spy();
  }

  /* ---------- Pricing calculator ---------- */
  const calc = $('#calc');
  if (calc) {
    const rel = $('#c-rel'), pt = $('#c-pt'), cost = $('#c-cost');
    let planCost = 5400000;
    const naira = (n) => (n >= 1e6 ? `₦${(n / 1e6).toFixed(1)}m` : `₦${Math.round(n).toLocaleString('en-US')}`);
    const fill = (input) => input.style.setProperty('--p', `${((input.value - input.min) / (input.max - input.min)) * 100}%`);
    const update = () => {
      const perYear = Number(rel.value) * 12;
      const tests = Number(pt.value);
      const ptSpend = tests * Number(cost.value);
      $('#o-rel').textContent = rel.value;
      $('#o-pt').textContent = pt.value;
      $('#o-cost').textContent = naira(Number(cost.value));
      $('#r-total').textContent = perYear.toLocaleString('en-US');
      $('#r-seen').textContent = Math.min(tests, perYear);
      $('#r-gap').firstChild.textContent = Math.max(0, perYear - tests).toLocaleString('en-US');
      $('#r-fortis').textContent = perYear.toLocaleString('en-US');
      $('#r-pt').textContent = naira(ptSpend);
      $('#r-plan').textContent = naira(planCost);
      $('#r-per').textContent = naira(planCost / perYear);
      const share = Math.round((planCost / ptSpend) * 100);
      $('#r-share').textContent = `${share}%`;
      $('#r-meter').style.setProperty('--w', `${Math.min(100, share)}%`);
      [rel, pt, cost].forEach(fill);
    };
    [rel, pt, cost].forEach((i) => i.addEventListener('input', update));
    $$('[data-plan]', calc).forEach((b) => b.addEventListener('click', () => {
      planCost = Number(b.dataset.plan);
      $$('[data-plan]', calc).forEach((x) => x.classList.toggle('on', x === b));
      update();
    }));
    update();
  }

  /* ---------- Release-year tracks (compare page) ---------- */
  $$('[data-track]').forEach((track) => {
    const kind = track.dataset.track;
    const dots = [];
    if (kind === 'releases' || kind === 'fortis') {
      for (let i = 0; i < 200; i++) dots.push({ x: (i + 0.5) / 2, cls: kind === 'releases' ? 'red' : '' });
    } else if (kind === 'pentest') {
      dots.push({ x: 22, cls: 'big' });
    } else if (kind === 'va') {
      [10, 35, 60, 85].forEach((x) => dots.push({ x, cls: 'big' }));
    }
    track.innerHTML = dots.map((d, k) => `<i class="${d.cls}" style="left:${d.x}%;--k:${Math.min(k, 120)}"></i>`).join('');
    if (kind === 'releases') $$('i', track).forEach((d) => { d.style.width = d.style.height = '4px'; d.style.margin = '-2px 0 0 -2px'; d.style.background = 'var(--ink-2)'; });
    if (kind === 'fortis') $$('i', track).forEach((d) => { d.style.width = d.style.height = '5px'; d.style.margin = '-2.5px 0 0 -2.5px'; });
  });

  /* ---------- FAQ search and filter ---------- */
  const faqSearch = $('#faq-search');
  if (faqSearch) {
    let cat = 'all';
    const apply = () => {
      const q = faqSearch.value.trim().toLowerCase();
      let shown = 0;
      $$('.faq-group').forEach((g) => {
        const inCat = cat === 'all' || g.dataset.group === cat;
        let groupShown = 0;
        $$('.faq-item', g).forEach((item) => {
          const match = inCat && (!q || item.textContent.toLowerCase().includes(q));
          item.hidden = !match;
          if (match) groupShown++;
        });
        g.hidden = groupShown === 0;
        shown += groupShown;
      });
      $('#faq-empty').classList.toggle('on', shown === 0);
    };
    faqSearch.addEventListener('input', apply);
    $$('[data-cat]').forEach((b) => b.addEventListener('click', () => {
      cat = b.dataset.cat;
      $$('[data-cat]').forEach((x) => x.classList.toggle('on', x === b));
      apply();
    }));
  }
})();

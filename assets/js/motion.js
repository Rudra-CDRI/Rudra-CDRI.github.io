/* Entrance animations and the swipeable project row.
   Elements are only hidden once this script runs, so the page is complete without it. */
(function () {
  const EASE = 'cubic-bezier(.16,1,.3,1)';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const home = document.body.classList.contains('home');
  const $$ = (q, root = document) => [...root.querySelectorAll(q)];

  function play(el, from, delay = 0, duration = 700) {
    el.style.opacity = '';
    el.animate([{ opacity: 0, ...from }, { opacity: 1, translate: '0 0', scale: '1' }],
      { duration, delay, easing: EASE, fill: 'backwards' });
  }

  // run `show` the first time `el` scrolls into view
  function whenSeen(el, show) {
    const seen = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { seen.disconnect(); show(); }
    }, { rootMargin: '0px 0px -8% 0px' });
    seen.observe(el);
  }

  // one after another, in the order they appear
  function cascade(groupQuery, itemQuery, from, step = 70) {
    $$(groupQuery).forEach(group => {
      const items = $$(itemQuery, group);
      items.forEach(i => { i.style.opacity = 0; });
      whenSeen(group, () => items.forEach((item, n) => play(item, from, n * step)));
    });
  }

  function heroIntro() {
    const name = document.querySelector('.name-geo');
    if (name) {
      // each line of the name rises out of its own mask
      name.setAttribute('aria-label', name.textContent.replace(/\s+/g, ' ').trim());
      const lines = name.innerHTML.split(/<br\s*\/?>/i);
      name.innerHTML = lines.map(l => '<span aria-hidden="true" style="display:block;overflow:hidden;padding:.04em 0;margin:-.04em 0;color:inherit"><span style="display:block;color:inherit">' + l.trim() + '</span></span>').join('');
      $$(':scope > span > span', name).forEach((line, i) =>
        line.animate([{ translate: '0 105%' }, { translate: '0 0' }], { duration: 900, delay: 150 + i * 110, easing: EASE, fill: 'backwards' }));
    }
    const photo = document.querySelector('.photo-outline-wrap');
    const shape = document.querySelector('.geo-solid-shape');
    if (photo) play(photo, { translate: '0 34px', scale: '.96' }, 120, 1000);
    if (shape) play(shape, { translate: '-24px -24px' }, 380, 1100);

    // the photo and the copper block drift a little with the pointer
    const hero = document.getElementById('hero');
    if (hero && photo && shape && !calm && matchMedia('(pointer: fine)').matches) {
      [photo, shape].forEach(el => { el.style.transition = 'transform .6s ' + EASE; });
      hero.addEventListener('mousemove', e => {
        const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
        photo.style.transform = 'translate(' + x * -10 + 'px,' + y * -10 + 'px)';
        shape.style.transform = 'translate(' + x * 18 + 'px,' + y * 18 + 'px)';
      });
      hero.addEventListener('mouseleave', () => { photo.style.transform = shape.style.transform = ''; });
    }
  }

  function projectRail(selector, id, noun) {
    const rail = document.querySelector(selector);
    if (!rail) return;
    const cards = [...rail.children];
    rail.classList.add('is-rail');
    rail.id = id;
    $$('a, img', rail).forEach(el => { el.draggable = false; });
    setTimeout(() => cards.forEach(c => { c.style.transitionDelay = ''; }), 2500);

    const bar = document.createElement('div');
    bar.className = 'rail-bar';
    bar.innerHTML =
      '<div class="rail-track" aria-hidden="true"><div class="rail-thumb"></div></div>' +
      '<button type="button" class="rail-btn rail-arrow" aria-label="Previous ' + noun + '"><i class="fa-solid fa-arrow-left"></i></button>' +
      '<button type="button" class="rail-btn rail-arrow" aria-label="Next ' + noun + '"><i class="fa-solid fa-arrow-right"></i></button>' +
      '<button type="button" class="rail-btn rail-all" aria-controls="' + id + '" aria-expanded="false">See all</button>';
    rail.after(bar);
    const [prev, next, all] = bar.querySelectorAll('button');
    const thumb = bar.querySelector('.rail-thumb');
    const step = () => cards[1].offsetLeft - cards[0].offsetLeft;
    const behavior = 'smooth';
    prev.onclick = () => rail.scrollBy({ left: -step(), behavior });
    next.onclick = () => rail.scrollBy({ left: step(), behavior });

    function update() {
      const max = rail.scrollWidth - rail.clientWidth;
      const size = rail.scrollWidth ? rail.clientWidth / rail.scrollWidth : 1;
      thumb.style.width = size * 100 + '%';
      thumb.style.left = (max > 0 ? rail.scrollLeft / max : 0) * (1 - size) * 100 + '%';
      prev.disabled = rail.scrollLeft < 4;
      next.disabled = rail.scrollLeft > max - 4;
      bar.classList.toggle('fits', rail.classList.contains('is-rail') && max < 4);
      const box = rail.getBoundingClientRect();
      cards.forEach(card => {
        const r = card.getBoundingClientRect();
        const shown = Math.max(0, Math.min(r.right, box.right) - Math.max(r.left, box.left)) / r.width;
        card.classList.toggle('is-off', rail.classList.contains('is-rail') && shown < .65);
      });
    }
    rail.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();

    // "See all" opens the full grid; cards glide from where they were
    all.onclick = () => {
      const before = cards.map(c => c.getBoundingClientRect());
      const open = rail.classList.toggle('is-rail') === false;
      rail.scrollLeft = 0;
      bar.classList.toggle('is-grid', open);
      all.textContent = open ? 'Show less' : 'See all';
      all.setAttribute('aria-expanded', String(open));
      if (!open) rail.scrollIntoView({ block: 'center', behavior: 'instant' });
      update();
      cards.forEach((card, i) => {
        const now = card.getBoundingClientRect();
        card.animate([{ transform: 'translate(' + (before[i].left - now.left) + 'px,' + (before[i].top - now.top) + 'px)' }, { transform: 'none' }],
          { duration: 650, delay: i * 35, easing: EASE, fill: 'backwards' });
      });
    };

    // drag with a mouse the way a finger swipes (touch scrolls natively)
    let start = null, moved = false, last = 0, speed = 0;
    rail.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !rail.classList.contains('is-rail')) return;
      start = { x: e.clientX, left: rail.scrollLeft };
      last = e.clientX; speed = 0; moved = false;
    });
    addEventListener('pointermove', e => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (!moved && Math.abs(dx) > 5) { moved = true; rail.classList.add('dragging'); }
      if (!moved) return;
      rail.scrollLeft = start.left - dx;
      speed = e.clientX - last;
      last = e.clientX;
    });
    addEventListener('pointerup', () => {
      if (!start) return;
      start = null;
      if (!moved) return;
      const target = Math.round((rail.scrollLeft - speed * 12) / step()) * step();
      rail.scrollTo({ left: target, behavior });
      setTimeout(() => rail.classList.remove('dragging'), 450);
    });
    rail.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  }

  if (home) {
    heroIntro();
    projectRail('.projects-stack', 'project-rail', 'projects');
    projectRail('.mini-grid', 'mini-rail', 'mini projects');
    cascade('.skills-grid .skill-card', '.skill-pill', { translate: '0 10px', scale: '.9' }, 35);
    cascade('.course-grid', '.interactive-course', { translate: '0 20px' }, 60);
    cascade('.contact-grid .social-row', '.soc', { translate: '-24px 0' }, 90);
    $$('.tl').forEach(item => cascade.call(null, '#' + (item.id ||= 'tl-' + Math.random().toString(36).slice(2, 7)), '.tl-card', { translate: '40px 0' }));
  } else {
    $$('.main-content img').filter(img => !img.closest('a, button, [onclick]')).forEach(img => {
      img.classList.add('zoomable');
      img.addEventListener('click', () => {
        const box = document.createElement('div');
        box.className = 'lightbox';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-label', img.alt || 'Enlarged image');
        const big = document.createElement('img');
        big.src = img.currentSrc || img.src; big.alt = img.alt;
        box.appendChild(big);
        const close = () => { box.remove(); removeEventListener('keydown', onKey); };
        const onKey = e => { if (e.key === 'Escape') close(); };
        box.addEventListener('click', close);
        addEventListener('keydown', onKey);
        document.body.appendChild(box);
      });
    });
    $$('.proj-header-wrap > *').forEach((el, i) => play(el, { translate: '0 22px' }, i * 90));
    $$('.content-box, .sidebar-section, .cad-card').forEach(box => {
      box.style.opacity = 0;
      whenSeen(box, () => play(box, { translate: '0 30px' }));
    });
  }
})();

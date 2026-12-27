/* Shared by every page: menu, light/dark theme (remembered) and the background grid.
   Loaded as the first thing inside <body> so a saved light theme applies before anything paints. */
(function () {
  const KEY = 'theme';
  const saved = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const isDark = () => document.body.classList.contains('dark');

  function paintButton() {
    const btn = document.getElementById('theme-btn');
    if (!btn) return;
    if (btn.classList.contains('theme-btn-polished')) {
      btn.innerHTML = '<i class="fa-solid fa-' + (isDark() ? 'sun' : 'moon') + '" aria-hidden="true"></i>';
    } else {
      btn.textContent = isDark() ? '\u2600\ufe0f Light' : '\ud83c\udf19 Dark';
    }
  }

  function applySaved() {
    const theme = saved();
    if (theme) document.body.classList.toggle('dark', theme === 'dark');
    paintButton();
  }

  applySaved();
  document.addEventListener('DOMContentLoaded', applySaved);
  window.addEventListener('pageshow', applySaved);   // back/forward navigation
  window.addEventListener('storage', applySaved);    // changed in another tab

  window.toggleDark = function (e) {
    const flip = () => {
      document.body.classList.toggle('dark');
      try { localStorage.setItem(KEY, isDark() ? 'dark' : 'light'); } catch (err) {}
      paintButton();
    };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return flip();

    const x = e && e.clientX ? e.clientX : innerWidth - 40;
    const y = e && e.clientY ? e.clientY : 40;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(flip).ready.then(() => {
      document.documentElement.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 500, easing: 'ease-out', pseudoElement: '::view-transition-new(root)' });
    });
  };

  window.toggleMenu = function () {
    const open = document.getElementById('navLinks').classList.toggle('active');
    const btn = document.querySelector('.menu-toggle');
    if (btn) btn.setAttribute('aria-expanded', String(open));
  };

  // Enter / Space on custom "buttons" such as the coursework cards
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][tabindex]')) {
      e.preventDefault();
      e.target.click();
    }
  });

  // Background grid with a soft glow that follows the pointer
  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('interactive-grid');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const cell = 40;
    const home = document.body.classList.contains('home');
    const mouse = { x: -1000, y: -1000, tx: -1000, ty: -1000, on: false };

    function size() {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      canvas.style.width = innerWidth + 'px';
      canvas.style.height = innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw() {
      mouse.x += (mouse.tx - mouse.x) * 0.15;
      mouse.y += (mouse.ty - mouse.y) * 0.15;
      const dark = isDark();
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.beginPath();
      ctx.lineWidth = home ? 1 : 0.5;
      ctx.strokeStyle = dark ? 'rgba(255,255,255,' + (home ? 0.06 : 0.02) + ')' : 'rgba(0,0,0,' + (home ? 0.08 : 0.03) + ')';
      for (let x = 0; x <= innerWidth; x += cell) { ctx.moveTo(x, 0); ctx.lineTo(x, innerHeight); }
      for (let y = 0; y <= innerHeight; y += cell) { ctx.moveTo(0, y); ctx.lineTo(innerWidth, y); }
      ctx.stroke();

      if (mouse.on) {
        ctx.fillStyle = 'rgba(201,125,78,' + (dark ? 0.08 : 0.05) + ')';
        ctx.fillRect(Math.floor(mouse.x / cell) * cell, Math.floor(mouse.y / cell) * cell, cell, cell);
        const glow = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 160);
        glow.addColorStop(0, dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, innerWidth, innerHeight);
      }
      requestAnimationFrame(draw);
    }

    addEventListener('resize', size);
    addEventListener('mousemove', e => { mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.on = true; });
    addEventListener('mouseout', () => { mouse.on = false; });
    size();
    draw();
  });
})();

/* A two-link planar arm that follows the pointer: inverse kinematics, live joint angles,
   and a square traced with a trapezoidal velocity profile. */
(function () {
  const canvas = document.getElementById('arm-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const out = id => document.getElementById(id);
  const COPPER = '#c97d4e';

  let w = 0, h = 0, base = { x: 0, y: 0 }, L1 = 0, L2 = 0;
  let q1 = 2.2, q2 = -1.4, elbow = -1;          // joint angles (radians) and elbow side
  let target = null, lastInput = -1e9, trail = [], path = null, visible = false, frame = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    base = { x: w / 2, y: h - 34 };
    const reach = Math.min(h - 70, w / 2 - 16);
    L1 = reach * .55; L2 = reach * .45;
    trail = []; path = null;
    draw();
  }

  // targets are measured from the base, y upwards, and kept inside what the arm can reach
  function reachable(x, y) {
    y = Math.max(y, 0);
    const d = Math.hypot(x, y) || 1;
    const k = Math.min(L1 + L2 - 1, Math.max(Math.abs(L1 - L2) + 12, d)) / d;
    return { x: x * k, y: y * k };
  }

  function solve(p) {
    const c2 = Math.max(-1, Math.min(1, (p.x * p.x + p.y * p.y - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
    const t2 = elbow * Math.acos(c2);
    return { t1: Math.atan2(p.y, p.x) - Math.atan2(L2 * Math.sin(t2), L1 + L2 * Math.cos(t2)), t2 };
  }

  // share of an edge covered at time t (0..1): speed up, cruise, slow down
  function trapezoid(t) {
    const a = .3, v = 1 / (1 - a);
    if (t < a) return v * t * t / (2 * a);
    if (t > 1 - a) return 1 - v * (1 - t) * (1 - t) / (2 * a);
    return v * (t - a / 2);
  }

  function squarePoint(now) {
    const s = (L1 + L2) * .42, y0 = (L1 + L2) * .3;
    const corners = [[-s / 2, y0], [s / 2, y0], [s / 2, y0 + s], [-s / 2, y0 + s], [-s / 2, y0]];
    const t = (now - path.start) / 1100;
    if (t >= 4) return null;
    const i = Math.floor(t), k = trapezoid(t - i), a = corners[i], b = corners[i + 1];
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k };
  }

  function draw() {
    const dark = document.body.classList.contains('dark');
    const ink = dark ? '#eeeef2' : '#1c1c1e';
    const faint = dark ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.1)';
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';

    // workspace
    ctx.setLineDash([4, 7]); ctx.strokeStyle = faint; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(base.x, base.y, L1 + L2, Math.PI, 0); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(12, base.y + 14); ctx.lineTo(w - 12, base.y + 14); ctx.stroke();

    // where the tip has been
    for (let i = 1; i < trail.length; i++) {
      ctx.strokeStyle = 'rgba(201,125,78,' + i / trail.length + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
    }

    const elbowPt = { x: base.x + L1 * Math.cos(q1), y: base.y - L1 * Math.sin(q1) };
    const tip = { x: elbowPt.x + L2 * Math.cos(q1 + q2), y: elbowPt.y - L2 * Math.sin(q1 + q2) };
    const link = (a, b, width, colour) => { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    link(base, elbowPt, 14, ink);
    link(elbowPt, tip, 10, COPPER);
    [[base, 13], [elbowPt, 9], [tip, 7]].forEach(([p, r]) => {
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#101010' : '#fff'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = COPPER; ctx.stroke();
    });
    return tip;
  }

  function tick(now) {
    frame = 0;
    if (!visible) return;
    let goal;
    if (path) {
      goal = squarePoint(now);
      if (!goal) { path = null; lastInput = now + 1500; }
    }
    if (!goal) {
      if (target && now - lastInput < 3500) goal = target;
      else goal = { x: Math.sin(now / 1400) * (L1 + L2) * .55, y: (L1 + L2) * (.52 + .18 * Math.sin(now / 700)) };
    }
    const s = solve(reachable(goal.x, goal.y));
    const ease = path ? .6 : .14;
    const turn = d => Math.atan2(Math.sin(d), Math.cos(d));
    q1 += turn(s.t1 - q1) * ease;
    q2 += turn(s.t2 - q2) * ease;
    const tip = draw();
    if (path || (target && now - lastInput < 3500)) trail.push({ x: tip.x, y: tip.y });
    else if (trail.length) trail.shift();
    while (trail.length > (path ? 600 : 40)) trail.shift();
    out('arm-t1').textContent = (q1 * 180 / Math.PI).toFixed(1) + '°';
    out('arm-t2').textContent = (q2 * 180 / Math.PI).toFixed(1) + '°';
    out('arm-xy').textContent = ((tip.x - base.x) / (L1 + L2)).toFixed(2) + ', ' + ((base.y - tip.y) / (L1 + L2)).toFixed(2);
    frame = requestAnimationFrame(tick);
  }

  function point(e) {
    if (path) return;
    const r = canvas.getBoundingClientRect();
    target = { x: e.clientX - r.left - base.x, y: base.y - (e.clientY - r.top) };
    lastInput = performance.now();
  }
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', point);
  out('arm-square').addEventListener('click', () => { trail = []; path = { start: performance.now() }; });
  out('arm-flip').addEventListener('click', () => { elbow = -elbow; });

  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }).observe(canvas);
  addEventListener('resize', resize);
  resize();
})();

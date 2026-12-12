/* Who broke the lines at Euro 2024? — PPEI explorer. Data: StatsBomb Open Data. */
(() => {
  const C = { ink: '#14213d', ink2: '#4a5468', chalk: '#f3f5ef', turf: '#2e6b3e', turf2: '#357a47', gold: '#f2b705', sky: '#3d7dd8', coral: '#e4572e', muted: '#9aa3b2', rule: '#d9ded3' };
  const SEMI = [C.sky, C.coral, '#7b5ea7', '#1b998b'];
  const STAGE = { 1: 'Round of 16', 2: 'Quarter-finals', 3: 'Semi-finals', 4: 'Final' };
  const STAGE_SHORT = { 1: 'R16', 2: 'QF', 3: 'SF', 4: 'Final' };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const f1 = d3.format('.1f'), f2 = d3.format('.2f'), f0 = d3.format(',.0f');
  const $ = (s) => document.querySelector(s);
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); kids.forEach((k) => e.append(k)); return e; };

  // ---------- tooltip ----------
  const tip = el('div', { className: 'tip', hidden: true }); document.body.appendChild(tip);
  const showTip = (ev, lines) => {
    tip.replaceChildren(...lines.map(([t, cls]) => el('div', { className: cls || '', textContent: t })));
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.pageX + 14, y = ev.pageY + 14;
    if (x + w > window.scrollX + document.documentElement.clientWidth - 8) x = ev.pageX - w - 14;
    if (y + h > window.scrollY + window.innerHeight - 8) y = ev.pageY - h - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const hideTip = () => { tip.hidden = true; };

  // ---------- pitch ----------
  let pid = 0;
  function pitch(svg, s, { stripes = true } = {}) {
    const g = svg.append('g');
    g.append('rect').attr('width', 120 * s).attr('height', 80 * s).attr('rx', 3).attr('fill', C.turf);
    if (stripes) for (let i = 0; i < 12; i += 2) g.append('rect').attr('x', i * 10 * s).attr('width', 10 * s).attr('height', 80 * s).attr('fill', C.turf2);
    const L = g.append('g').attr('fill', 'none').attr('stroke', 'rgba(243,245,239,.75)').attr('stroke-width', Math.max(1, s * 0.35));
    const r = (x, y, w, h) => L.append('rect').attr('x', x * s).attr('y', y * s).attr('width', w * s).attr('height', h * s);
    r(0, 0, 120, 80); r(0, 18, 18, 44); r(102, 18, 18, 44); r(0, 30, 6, 20); r(114, 30, 6, 20);
    L.append('line').attr('x1', 60 * s).attr('x2', 60 * s).attr('y2', 80 * s);
    L.append('circle').attr('cx', 60 * s).attr('cy', 40 * s).attr('r', 10 * s);
    [12, 108, 60].forEach((x) => g.append('circle').attr('cx', x * s).attr('cy', 40 * s).attr('r', Math.max(1, s * 0.4)).attr('fill', 'rgba(243,245,239,.75)'));
    return g;
  }
  function arrowDef(svg, color) {
    const id = 'ar' + (++pid);
    svg.append('defs').append('marker').attr('id', id).attr('viewBox', '0 0 10 10').attr('refX', 8).attr('refY', 5)
      .attr('markerWidth', 5).attr('markerHeight', 5).attr('orient', 'auto').append('path').attr('d', 'M0,0L10,5L0,10z').attr('fill', color);
    return `url(#${id})`;
  }
  const width = (node, min = 260) => Math.max(min, node.clientWidth);

  // ---------- state ----------
  const S = { match: null, sel: null, team: '', goals: false, zone: 'e', ver: 1 };
  let D, SUM, PASSES, byMatch, matchById, frameCache = {};

  Promise.all([d3.json('data/summary.json'), d3.json('data/summary_v2.json'), d3.json('data/passes.json')]).then(([sum, sum2, pj]) => {
    SUM = { 1: sum, 2: sum2 }; D = sum;
    const c = pj.cols;
    PASSES = c.v.map((_, i) => {
      const mid = pj.matches[c.m[i]];
      return { i, m: mid, id: c.id[i], key: mid + '-' + c.id[i], team: pj.teams[c.t[i]], opp: pj.teams[c.o[i]], per: c.per[i], min: c.min[i], sec: c.sec[i],
        clock: c.min[i] + ':' + String(c.sec[i]).padStart(2, '0'), passer: pj.players[c.pa[i]], receiver: pj.players[c.re[i]],
        x1: c.x1[i], y1: c.y1[i], x2: c.x2[i], y2: c.y2[i], P: c.P[i], d1: c.d1[i], d2: c.d2[i], v: c.v[i], v1: c.v[i], v2: c.v2[i], w: c.w[i], s: c.s[i], lb: !!c.lb[i], g: c.g[i] };
    });
    byMatch = d3.group(PASSES, (p) => p.m);
    matchById = new Map(D.matches.map((m) => [m.match_id, m]));
    const fin = D.matches.find((m) => m.stage_order === 4);
    S.match = fin.match_id;
    intro(); lab(); hero(fin); zoneLab(); bracket(); per90(); styleMap(); journey(); zones(); clock(); ridge(); players(); topPasses(); games(); renderGame();
    window.addEventListener('resize', debounce(() => { zoneLab(); bracket(); per90(); styleMap(); journey(); zones(); clock(); ridge(); players(); renderGame(true); }, 200));
    navSpy();
    document.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => setVer(+b.dataset.ver)));
  }).catch((e) => {
    document.querySelector('main').prepend(el('p', { className: 'wrap', textContent: 'The data files could not be loaded. If you opened this page straight from your computer, serve the folder over http, for example with "python3 -m http.server".' }));
    console.error(e);
  });
  function debounce(fn, ms) { let t; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; }

  // ---------- intro text ----------
  function intro() {
    const T = D.teams, tot = D.totals;
    const top90 = T[0], topAvg = T.slice().sort((a, b) => b.avg - a.avg)[0], topMed = T.slice().sort((a, b) => b.median - a.median)[0];
    $('#hero-lede').textContent = `${top90.team} broke the lines most often. ${topAvg.team} broke them best. A pass-by-pass look at how teams played through pressure, measured with the Pressure Passing Efficiency Index.`;
    const stats = [[tot.games, 'knockout games'], [f0(tot.line_breaking), 'line-breaking passes'], [f0(tot.scored), 'passes measured']];
    $('#hero-stats').replaceChildren(...stats.map(([b, s]) => el('li', {}, el('b', { textContent: b }), el('span', { textContent: s }))));
    const medRank = T.slice().sort((a, b) => b.median - a.median).findIndex((t) => t.team === top90.team) + 1;
    $('#teams-intro').replaceChildren(
      document.createTextNode(`${top90.team} created ${f1(top90.per90)} PPEI per 90 minutes, more than anyone, by breaking lines ${f1(top90.lb90)} times a game. Their typical line-breaker was ordinary, though: ${top90.team}'s median pass ranks ${ordinal(medRank)} of 16. ${topAvg.team} averaged the most per pass (${f2(topAvg.avg)}), and ${topMed.team} had the cleanest typical pass.`));
    const p = D.players[0];
    $('#players-intro').textContent = `${p.passer} led everyone with ${f1(p.total)} PPEI from ${p.passes} line-breaking passes. The list is full of centre-backs and holding midfielders: breaking the first line usually starts deep.`;
    $('#foot-totals').textContent = `${f0(tot.completed)} completed passes, ${f0(tot.scored)} with usable camera frames, ${f0(tot.line_breaking)} line-breaking.`;
  }
  const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

  // ---------- formula lab ----------
  function lab() {
    const upd = () => {
      const P = +$('#s-p').value, d1 = +$('#s-d1').value, d2 = +$('#s-d2').value;
      const v = P * Math.sqrt((d2 + 1) / (d1 + 1));
      $('#o-p').textContent = P; $('#o-d1').textContent = f1(d1) + ' m'; $('#o-d2').textContent = f1(d2) + ' m'; $('#o-v').textContent = f2(v);
      const all = PASSES.filter((p) => p.lb && p.s === 0).map((p) => p.v1).sort(d3.ascending);
      const pct = Math.round(d3.bisectLeft(all, v) / all.length * 100);
      $('#o-say').textContent = `Better than ${pct}% of the ${f0(all.length)} line-breaking passes in the knockouts (original score).`;
    };
    ['#s-p', '#s-d1', '#s-d2'].forEach((s) => $(s).addEventListener('input', upd)); upd();
  }

  // ---------- hero replay ----------
  function hero(fin) {
    const best = D.match_team.filter((r) => r.match_id === fin.match_id).sort((a, b) => b.best - a.best)[0];
    const pass = PASSES.find((p) => p.m === fin.match_id && p.id === best.best_id);
    $('#hero-caption').replaceChildren(document.createTextNode(`${pass.passer} to ${pass.receiver}, minute ${pass.min + 1} of the final. `), el('b', { textContent: `${pass.P} opponents outplayed, PPEI ${f2(pass.v1)}` }));
    getFrames(fin.match_id).then((F) => {
      const fr = F[pass.id]; if (!fr) return;
      const svg = d3.select('#hero-pitch'); const s = 6; svg.attr('viewBox', `-2 -2 ${120 * s + 4} ${80 * s + 4}`);
      const play = () => {
        svg.selectAll('*').remove(); pitch(svg, s);
        const g = svg.append('g');
        const lo = Math.min(pass.x1, pass.x2), hi = Math.max(pass.x1, pass.x2);
        const band = g.append('rect').attr('x', pass.x1 * s).attr('y', 0).attr('height', 80 * s).attr('width', 0).attr('fill', C.gold).attr('opacity', 0.16);
        const pts = fr[0];
        const dots = g.selectAll('circle.pl').data(pts).join('circle').attr('class', 'pl').attr('cx', (d) => d[0] * s).attr('cy', (d) => d[1] * s).attr('r', (d) => d[2] & 2 ? 11 : 9)
          .attr('fill', (d) => d[2] & 1 ? C.chalk : C.sky).attr('stroke', (d) => d[2] & 1 ? C.coral : C.chalk).attr('stroke-width', (d) => d[2] & 1 ? 3.5 : (d[2] & 2 ? 3 : 0));
        const ball = g.append('circle').attr('r', 6).attr('fill', C.chalk).attr('stroke', C.ink).attr('stroke-width', 1.5).attr('cx', pass.x1 * s).attr('cy', pass.y1 * s);
        const trail = g.append('line').attr('x1', pass.x1 * s).attr('y1', pass.y1 * s).attr('x2', pass.x1 * s).attr('y2', pass.y1 * s).attr('stroke', C.gold).attr('stroke-width', 4).attr('stroke-linecap', 'round');
        const counter = svg.append('text').attr('x', 14).attr('y', 44).attr('fill', C.chalk).style('font', '800 40px "Barlow Condensed", "Arial Narrow", sans-serif').text('P = 0');
        const out = (d) => (d[2] & 1) && !(d[2] & 4) && d[0] > lo && d[0] < hi;
        const finish = () => {
          dots.filter(out).attr('fill', C.gold).attr('stroke', C.gold);
          counter.text(`P = ${pass.P}`); svg.append('text').attr('x', 120 * s - 14).attr('y', 80 * s - 16).attr('text-anchor', 'end').attr('fill', C.gold).style('font', '800 40px "Barlow Condensed", "Arial Narrow", sans-serif').text(`PPEI ${f2(pass.v1)}`);
          const near = (frame) => { const a = frame.find((d) => d[2] & 2); let nd = Infinity, n = null; frame.filter((d) => d[2] & 1).forEach((o) => { const dd = Math.hypot(o[0] - a[0], o[1] - a[1]); if (dd < nd) { nd = dd; n = o; } }); return [a, n, nd]; };
          const [a1, n1, r1] = near(pts);
          g.append('circle').attr('cx', a1[0] * s).attr('cy', a1[1] * s).attr('r', r1 * s).attr('fill', 'none').attr('stroke', C.chalk).attr('stroke-dasharray', '4 5');
          g.append('text').attr('x', a1[0] * s - 30).attr('y', (a1[1] + r1) * s + 26).attr('text-anchor', 'middle').attr('fill', C.chalk).style('font', '700 22px "Barlow Condensed", "Arial Narrow", sans-serif').text(`d₁ ${f1(pass.d1)} m`);
          if (fr[1] && fr[1].length) {
            const [a2, , r2] = near(fr[1]);
            g.append('circle').attr('cx', a2[0] * s).attr('cy', a2[1] * s).attr('r', r2 * s).attr('fill', 'none').attr('stroke', C.gold).attr('stroke-dasharray', '4 5');
            g.append('text').attr('x', a2[0] * s).attr('y', (a2[1] - r2) * s - 10).attr('text-anchor', 'middle').attr('fill', C.gold).style('font', '700 22px "Barlow Condensed", "Arial Narrow", sans-serif').text(`d₂ ${f1(pass.d2)} m`);
          }
        };
        if (reduce) { band.attr('width', (hi - lo) * s); ball.attr('cx', pass.x2 * s).attr('cy', pass.y2 * s); trail.attr('x2', pass.x2 * s).attr('y2', pass.y2 * s); finish(); return; }
        const dur = 2200, t0 = performance.now() + 600;
        const step = (now) => {
          const t = Math.max(0, Math.min(1, (now - t0) / dur)), e = d3.easeCubicInOut(t);
          const bx = pass.x1 + (pass.x2 - pass.x1) * e, by = pass.y1 + (pass.y2 - pass.y1) * e;
          ball.attr('cx', bx * s).attr('cy', by * s); trail.attr('x2', bx * s).attr('y2', by * s); band.attr('width', Math.max(0, (bx - pass.x1) * s));
          const passed = dots.filter((d) => out(d) && d[0] < bx); passed.attr('fill', C.gold).attr('stroke', C.gold);
          counter.text('P = ' + passed.size());
          if (t < 1) requestAnimationFrame(step); else finish();
        };
        requestAnimationFrame(step);
      };
      play(); $('#hero-replay').onclick = play;
      if (reduce) $('#hero-replay').hidden = true;
    });
  }

  function getFrames(mid) {
    if (!frameCache[mid]) frameCache[mid] = d3.json(`data/frames/${mid}.json`);
    return frameCache[mid];
  }

  // ---------- bracket ----------
  function bracket() {
    const host = $('#c-bracket'); host.replaceChildren();
    const M = D.matches, MT = D.match_team;
    const get = (mid, side) => MT.find((r) => r.match_id === mid && r.side === side);
    const fin = M.find((m) => m.stage_order === 4);
    const nodes = []; let slot = 0;
    const build = (m) => {
      const kids = m.stage_order > 1 ? [m.home, m.away].map((t) => M.find((x) => x.stage_order === m.stage_order - 1 && x.winner === t)).filter(Boolean).map(build) : [];
      const n = { m, kids, y: kids.length ? d3.mean(kids, (k) => k.y) : slot++ }; nodes.push(n); return n;
    };
    build(fin);
    const W = Math.max(720, host.clientWidth), gap = 34, nw = (W - gap * 3) / 4, nh = 50, rowH = 64, H = slot * rowH + 40;
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Knockout bracket with each side’s PPEI');
    const X = (so) => (so - 1) * (nw + gap), Y = (n) => 34 + n.y * rowH;
    [1, 2, 3, 4].forEach((so) => svg.append('text').attr('x', X(so)).attr('y', 16).text(STAGE[so]).style('font', '700 17px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink));
    const maxP = d3.max(MT, (r) => r.total), wS = d3.scaleLinear().domain([0, maxP]).range([1.5, 9]);
    for (const n of nodes) for (const k of n.kids) {
      const team = k.m.winner, row = team === n.m.home ? 0 : 1, p = MT.find((r) => r.match_id === k.m.match_id && r.team === team).total;
      const x0 = X(k.m.stage_order) + nw, y0 = Y(k) + nh / 2, x1 = X(n.m.stage_order), y1 = Y(n) + 13 + row * 24;
      svg.append('path').attr('d', `M${x0},${y0}C${x0 + gap / 2},${y0} ${x1 - gap / 2},${y1} ${x1},${y1}`).attr('fill', 'none').attr('stroke', C.gold).attr('stroke-opacity', 0.85).attr('stroke-width', wS(p));
    }
    for (const n of nodes) {
      const m = n.m, g = svg.append('g').attr('transform', `translate(${X(m.stage_order)},${Y(n)})`).style('cursor', 'pointer').attr('tabindex', 0).attr('role', 'button').attr('aria-label', 'Open ' + m.label);
      g.append('rect').attr('width', nw).attr('height', nh).attr('rx', 4).attr('fill', C.chalk).attr('stroke', m.match_id === S.match ? C.ink : (m.stage_order === 4 ? C.gold : 'none')).attr('stroke-width', m.stage_order === 4 ? 3 : 2);
      [['home', m.home, m.home_score, m.home_pens], ['away', m.away, m.away_score, m.away_pens]].forEach(([side, team, sc, pen], i) => {
        const r = get(m.match_id, side), won = m.winner === team, yy = 3 + i * 24, dark = false;
        g.append('rect').attr('x', 3).attr('y', yy).attr('height', 20).attr('rx', 2).attr('width', Math.max(2, (nw - 6) * r.total / maxP)).attr('fill', won ? C.gold : C.muted).attr('opacity', won ? (dark ? 0.45 : 0.55) : 0.3);
        g.append('text').attr('x', 9).attr('y', yy + 15).text(team).attr('fill', dark ? C.chalk : (won ? C.ink : C.ink2)).style('font', `${won ? 700 : 500} 15px "Barlow Condensed", "Arial Narrow", sans-serif`);
        g.append('text').attr('x', nw - 8).attr('y', yy + 15).attr('text-anchor', 'end').attr('fill', dark ? C.chalk : C.ink)
          .style('font', '800 17px "Barlow Condensed", "Arial Narrow", sans-serif').text(sc + (pen != null ? ` (${pen})` : ''));
        g.append('text').attr('x', nw - 58).attr('y', yy + 15).attr('text-anchor', 'end').attr('fill', C.ink2).style('font', '500 13px "Barlow", sans-serif').text(f0(r.total));
      });
      const open = () => { S.match = m.match_id; S.sel = null; S.team = ''; S.goals = false; renderGame(); bracketSel(); $('#explorer').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
      g.on('click', open).on('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } })
        .on('mousemove', (ev) => showTip(ev, [[m.label + (m.shootout ? `, ${m.winner} won on penalties` : '')], [`${m.home}: PPEI ${f1(get(m.match_id, 'home').total)} from ${get(m.match_id, 'home').lb} line-breaking passes`, 'm'], [`${m.away}: PPEI ${f1(get(m.match_id, 'away').total)} from ${get(m.match_id, 'away').lb} line-breaking passes`, 'm']]))
        .on('mouseleave', hideTip);
    }
    const fn = nodes.find((n) => n.m.stage_order === 4);
    svg.append('text').attr('x', X(4) + nw / 2).attr('y', Y(fn) + nh + 30).attr('text-anchor', 'middle').style('font', '800 24px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink).text(`Champions: ${fin.winner}`);
  }
  const bracketSel = () => bracket();

  // ---------- team per 90 ----------
  function per90() {
    const host = $('#c-per90'); host.replaceChildren();
    const rows = D.teams, W = width(host), bh = 26, lw = 104, H = rows.length * bh + 6;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.per90)]).range([0, W - lw - 54]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'PPEI per 90 minutes by team');
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', `translate(0,${i * bh})`);
      g.append('text').attr('x', lw - 10).attr('y', bh / 2 + 5).attr('text-anchor', 'end').text(r.team).attr('fill', C.ink).style('font', `${r.champion ? 700 : 500} 16px "Barlow Condensed", "Arial Narrow", sans-serif`);
      g.append('rect').attr('x', lw).attr('y', 4).attr('height', bh - 9).attr('width', x(r.per90)).attr('rx', 2).attr('fill', r.champion ? C.gold : C.ink).attr('opacity', r.champion ? 1 : 0.85);
      g.append('text').attr('x', lw + x(r.per90) + 6).attr('y', bh / 2 + 5).text(f0(r.per90)).style('font', '600 15px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink);
      g.append('rect').attr('width', W).attr('height', bh).attr('fill', 'transparent')
        .on('mousemove', (ev) => showTip(ev, [[r.team], [`${r.games} ${r.games === 1 ? 'game' : 'games'}, ${r.minutes} minutes`, 'm'], [`${f1(r.per90)} PPEI per 90 from ${f1(r.lb90)} line-breaking passes per 90`], [`${f2(r.avg)} per pass, median ${f2(r.median)}`, 'm']]))
        .on('mouseleave', hideTip);
    });
  }

  // ---------- style map ----------
  const stageCol = (o) => o >= 4 ? C.gold : o === 3 ? C.sky : o === 2 ? C.coral : C.muted;
  function styleMap() {
    $('#l-style').replaceChildren(...[[1, 'Out in round of 16'], [2, 'Out in quarter-finals'], [3, 'Out in semi-finals'], [4, 'Finalists']].map(([o, t]) => el('span', {}, Object.assign(el('i'), { style: `background:${stageCol(o)}` }), t)));
    const host = $('#c-style'); host.replaceChildren();
    const rows = D.teams, W = width(host), H = Math.min(460, Math.max(330, W * 0.72)), mg = { t: 14, r: 16, b: 46, l: 46 };
    const x = d3.scaleLinear().domain(d3.extent(rows, (r) => r.lb90)).nice().range([mg.l, W - mg.r]);
    const y = d3.scaleLinear().domain(d3.extent(rows, (r) => r.avg)).nice().range([H - mg.b, mg.t]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Teams by line-breaking passes per 90 and PPEI per pass');
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).ticks(5));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5));
    svg.append('text').attr('x', W - mg.r).attr('y', H - 8).attr('text-anchor', 'end').text('More line-breaking passes per 90 →');
    svg.append('text').attr('x', mg.l + 6).attr('y', mg.t + 4).text('↑ More PPEI per pass');
    const mx = d3.median(rows, (r) => r.lb90), my = d3.median(rows, (r) => r.avg);
    svg.append('line').attr('x1', x(mx)).attr('x2', x(mx)).attr('y1', mg.t).attr('y2', H - mg.b).attr('stroke', C.rule).attr('stroke-dasharray', '4 4');
    svg.append('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', y(my)).attr('y2', y(my)).attr('stroke', C.rule).attr('stroke-dasharray', '4 4');
    const rS = d3.scaleSqrt().domain([1, 4]).range([7, 15]);
    const sorted = rows.slice().sort((a, b) => b.games - a.games);
    svg.append('g').selectAll('circle').data(sorted).join('circle').attr('cx', (r) => x(r.lb90)).attr('cy', (r) => y(r.avg)).attr('r', (r) => rS(r.games))
      .attr('fill', (r) => stageCol(r.furthest)).attr('fill-opacity', 0.9).attr('stroke', (r) => r.champion ? C.ink : '#fff').attr('stroke-width', (r) => r.champion ? 2.5 : 1.5)
      .on('mousemove', (ev, r) => showTip(ev, [[r.team + (r.champion ? ', champions' : '')], [`Reached the ${STAGE[r.furthest].toLowerCase()}`, 'm'], [`${f1(r.lb90)} line-breaking passes per 90`], [`${f2(r.avg)} PPEI per pass`]]))
      .on('mouseleave', hideTip);
    // labels with collision avoidance
    const boxes = sorted.map((r) => ({ x0: x(r.lb90) - rS(r.games), x1: x(r.lb90) + rS(r.games), y0: y(r.avg) - rS(r.games), y1: y(r.avg) + rS(r.games) }));
    svg.selectAll('text').each(function () { if (!this.closest('.axis')) { const b = this.getBBox(); boxes.push({ x0: b.x, x1: b.x + b.width, y0: b.y, y1: b.y + b.height }); } });
    const clash = (b) => boxes.some((p) => !(b.x1 < p.x0 || b.x0 > p.x1 || b.y1 < p.y0 || b.y0 > p.y1));
    const lg = svg.append('g');
    for (const r of sorted) {
      const cx = x(r.lb90), cy = y(r.avg), rr = rS(r.games);
      const t = lg.append('text').text(r.team).attr('fill', C.ink).style('font', '600 14px "Barlow Condensed", "Arial Narrow", sans-serif').style('pointer-events', 'none');
      const tw = t.node().getComputedTextLength() || r.team.length * 7, th = 12;
      const spots = [[cx + rr + 3, cy + 4, 'start'], [cx - rr - 3, cy + 4, 'end'], [cx, cy - rr - 4, 'middle'], [cx, cy + rr + 13, 'middle']];
      let ok = false;
      for (const [tx, ty, an] of spots) {
        const x0 = an === 'start' ? tx : an === 'end' ? tx - tw : tx - tw / 2, b = { x0, x1: x0 + tw, y0: ty - th, y1: ty + 2 };
        if (!clash(b) && b.x0 >= mg.l && b.x1 <= W && b.y0 >= 0 && b.y1 <= H - mg.b) { t.attr('x', tx).attr('y', ty).attr('text-anchor', an); boxes.push(b); ok = true; break; }
      }
      if (!ok) t.remove();
    }
  }

  // ---------- journey ----------
  function journey() {
    const host = $('#c-journey'); host.replaceChildren();
    const rows = D.match_team.map((r) => ({ ...r, so: matchById.get(r.match_id).stage_order, opp: (() => { const m = matchById.get(r.match_id); return r.team === m.home ? m.away : m.home; })() }));
    const semis = [...new Set(rows.filter((r) => r.so === 3).map((r) => r.team))];
    const W = width(host), H = 360, mg = { t: 16, r: 110, b: 34, l: 46 };
    const x = d3.scalePoint().domain([1, 2, 3, 4]).range([mg.l + 20, W - mg.r]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.per90) * 1.05]).nice().range([H - mg.b, mg.t]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'PPEI per 90 by round for every team');
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - mg.l - mg.r)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).tickFormat((d) => STAGE[d])).call((g) => g.select('.domain').remove());
    const teams = d3.group(rows, (r) => r.team), line = d3.line().x((d) => x(d.so)).y((d) => y(d.per90));
    const order = [...teams.keys()].sort((a, b) => semis.includes(a) - semis.includes(b)), ends = [];
    for (const t of order) {
      const d = teams.get(t).slice().sort((a, b) => a.so - b.so), hi = semis.includes(t), c = hi ? SEMI[semis.indexOf(t)] : '#c3c8bd';
      svg.append('path').datum(d).attr('d', line).attr('fill', 'none').attr('stroke', c).attr('stroke-width', hi ? 3 : 1.4);
      svg.append('g').selectAll('circle').data(d).join('circle').attr('cx', (r) => x(r.so)).attr('cy', (r) => y(r.per90)).attr('r', hi ? 6 : 4)
        .attr('fill', (r) => r.won ? c : '#fff').attr('stroke', c).attr('stroke-width', 2.2).style('cursor', 'pointer')
        .on('mousemove', (ev, r) => showTip(ev, [[`${r.team} v ${r.opp}`], [`${STAGE[r.so]}, ${r.won ? 'went through' : 'knocked out'}`, 'm'], [`${f1(r.per90)} PPEI per 90`]]))
        .on('mouseleave', hideTip).on('click', (ev, r) => { S.match = r.match_id; S.sel = null; renderGame(); bracketSel(); $('#explorer').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
      if (hi) { const l = d[d.length - 1]; ends.push({ t, c, x: x(l.so), y: y(l.per90) }); }
    }
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].x === ends[i - 1].x && ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
    ends.forEach((e) => svg.append('text').attr('x', e.x + 12).attr('y', e.y + 5).text(e.t).attr('fill', e.c).style('font', '700 16px "Barlow Condensed", "Arial Narrow", sans-serif'));
  }

  // ---------- zones ----------
  document.querySelectorAll('[data-zone]').forEach((b) => b.addEventListener('click', () => {
    S.zone = b.dataset.zone; document.querySelectorAll('[data-zone]').forEach((x) => x.setAttribute('aria-pressed', x === b)); zones();
  }));
  function zones() {
    const host = $('#c-zones'); host.replaceChildren();
    const Z = D.zones.filter((z) => z.k === S.zone), mins = new Map(D.teams.map((t) => [t.team, t.minutes]));
    const val = (z) => z.v / mins.get(z.team) * 90, vmax = d3.max(Z, val);
    const grid = el('div', { className: 'smgrid' }); host.appendChild(grid);
    const cells = D.teams.map((t) => { const box = el('div'); grid.appendChild(el('div', {}, el('h4', {}, t.team, el('span', { textContent: f0(t.per90) + ' per 90' })), box)); return [t, box]; });
    for (const [t, box] of cells) {
      const w = width(box, 160), s = w / 120;
      const svg = d3.select(box).append('svg').attr('width', w).attr('height', 80 * s).attr('role', 'img').attr('aria-label', `${t.team}: where line-breaking passes ${S.zone === 'e' ? 'were received' : 'started'}`);
      pitch(svg, s, { stripes: true });
      svg.append('g').selectAll('rect').data(Z.filter((z) => z.team === t.team)).join('rect').attr('x', (z) => z.x * 10 * s).attr('y', (z) => z.y * 10 * s).attr('width', 10 * s).attr('height', 10 * s)
        .attr('fill', C.gold).attr('fill-opacity', (z) => { const t = val(z) / vmax; return t < 0.12 ? 0 : Math.min(1, Math.pow(t, 1.3) * 1.25); })
        .on('mousemove', (ev, z) => showTip(ev, [[t.team], [`${z.n} passes, PPEI ${f1(z.v)}`, 'm'], [`${f1(val(z))} PPEI per 90 in this square`]])).on('mouseleave', hideTip);
      svg.append('path').attr('d', `M${113 * s},${75 * s}L${118 * s},${77.5 * s}L${113 * s},${80 * s}`).attr('fill', C.chalk).attr('opacity', .7);
    }
  }

  // ---------- clock ----------
  function clock() {
    const host = $('#c-clock'); host.replaceChildren();
    const rows = D.clock.filter((r) => r.games > 0), W = width(host), S2 = Math.min(W, 440), H = S2;
    const r0 = S2 * 0.2, r1 = S2 / 2 - 32;
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'PPEI per game in each five-minute spell');
    const g = svg.append('g').attr('transform', `translate(${W / 2},${H / 2})`);
    const ang = d3.scaleLinear().domain([0, 120]).range([0, 2 * Math.PI]), rad = d3.scaleLinear().domain([d3.min(rows, (r) => r.per_game) * 0.6, d3.max(rows, (r) => r.per_game)]).range([r0 + 6, r1]);
    g.append('circle').attr('r', r1 + 4).attr('fill', C.turf);
    g.append('path').attr('d', d3.arc()({ innerRadius: r0, outerRadius: r1 + 4, startAngle: ang(90), endAngle: ang(120) })).attr('fill', C.ink).attr('opacity', .35);
    rad.ticks(3).slice(1).forEach((t) => g.append('circle').attr('r', rad(t)).attr('fill', 'none').attr('stroke', 'rgba(243,245,239,.18)'));
    const mx = d3.max(rows, (r) => r.per_game);
    g.selectAll('path.w').data(rows).join('path').attr('class', 'w').attr('d', (r) => d3.arc()({ innerRadius: r0, outerRadius: rad(r.per_game), startAngle: ang(r.start) + .012, endAngle: ang(r.start + 5) - .012 }))
      .attr('fill', C.gold).attr('fill-opacity', (r) => .35 + .65 * r.per_game / mx)
      .on('mousemove', (ev, r) => showTip(ev, [[`Minutes ${r.start}–${r.start + 5}`], [`${r.games} games reached this spell, ${r.n} line-breaking passes`, 'm'], [`${f1(r.per_game)} PPEI per game`]])).on('mouseleave', hideTip);
    [0, 15, 30, 45, 60, 75, 90, 105].forEach((m) => { const a = ang(m) - Math.PI / 2; g.append('text').attr('x', Math.cos(a) * (r1 + 20)).attr('y', Math.sin(a) * (r1 + 20) + 5).attr('text-anchor', 'middle').text(m + "'").style('font', '600 14px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink); });
    const peak = rows.reduce((a, b) => b.per_game > a.per_game ? b : a);
    g.append('circle').attr('r', r0 - 4).attr('fill', C.chalk);
    g.append('text').attr('text-anchor', 'middle').attr('y', -4).text('Busiest spell').style('font-size', '12px');
    g.append('text').attr('text-anchor', 'middle').attr('y', 20).text(`${peak.start}–${peak.start + 5}'`).style('font', '800 24px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink);
  }

  // ---------- ridgeline ----------
  function ridge() {
    const host = $('#c-ridge'); host.replaceChildren();
    const T = D.teams.slice().sort((a, b) => b.median - a.median), by = d3.group(PASSES.filter((p) => p.lb && p.s === 0), (p) => p.team);
    const W = width(host), rowH = 28, ov = 2.4, mg = { t: rowH * ov, r: 46, b: 34, l: 92 }, H = mg.t + T.length * rowH + mg.b;
    const x = d3.scaleLinear().domain([0, 16]).range([mg.l, W - mg.r]), xs = d3.range(0, 16.01, .2), bw = .7;
    const kde = (v) => xs.map((t) => [t, d3.mean(v, (a) => Math.exp(-.5 * ((t - a) / bw) ** 2))]);
    const curves = T.map((t) => ({ t, c: kde(by.get(t.team).map((p) => Math.min(16, p.v))) })), ymax = d3.max(curves, (c) => d3.max(c.c, (p) => p[1]));
    const yS = d3.scaleLinear().domain([0, ymax]).range([0, rowH * ov]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Distribution of PPEI per line-breaking pass by team');
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).ticks(8));
    curves.forEach(({ t, c }, i) => {
      const base = mg.t + (i + 1) * rowH, g = svg.append('g');
      const col = t.champion ? C.gold : C.turf;
      g.append('path').datum(c).attr('d', d3.area().x((p) => x(p[0])).y0(base).y1((p) => base - yS(p[1])).curve(d3.curveBasis)).attr('fill', col).attr('fill-opacity', .55).attr('stroke', C.chalk).attr('stroke-width', 1.5);
      g.append('line').attr('x1', x(t.median)).attr('x2', x(t.median)).attr('y1', base).attr('y2', base - rowH * .9).attr('stroke', C.ink).attr('stroke-width', 2);
      g.append('text').attr('x', mg.l - 8).attr('y', base - 4).attr('text-anchor', 'end').text(t.team).attr('fill', C.ink).style('font', `${t.champion ? 700 : 500} 15px "Barlow Condensed", "Arial Narrow", sans-serif`);
      g.append('text').attr('x', W - mg.r + 6).attr('y', base - 4).text(f2(t.median)).style('font', '600 14px "Barlow Condensed", "Arial Narrow", sans-serif');
      g.append('rect').attr('x', mg.l).attr('y', base - rowH).attr('width', W - mg.l - mg.r).attr('height', rowH).attr('fill', 'transparent')
        .on('mousemove', (ev) => showTip(ev, [[`${t.team}, ${t.lb} line-breaking passes`], [`Middle half: ${f2(t.q1)} to ${f2(t.q3)}`, 'm'], [`Median ${f2(t.median)}, top 10% above ${f2(t.p90)}`]])).on('mouseleave', hideTip);
    });
    svg.append('text').attr('x', W - mg.r).attr('y', H - 2).attr('text-anchor', 'end').text('PPEI of one pass (above 16 drawn at 16) →');
  }

  // ---------- players ----------
  function players() {
    const host = $('#c-players'); host.replaceChildren();
    const rows = D.players.slice(0, 15), W = width(host), bh = 30, H = rows.length * bh + 4, lw = Math.min(W * .5, 190);
    const x = d3.scaleLinear().domain([0, rows[0].total]).range([0, W - lw - 46]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Top 15 passers by total PPEI');
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', `translate(0,${i * bh})`);
      g.append('text').attr('x', lw - 10).attr('y', 13).attr('text-anchor', 'end').text(r.passer).attr('fill', C.ink).style('font', '600 15px "Barlow Condensed", "Arial Narrow", sans-serif');
      g.append('text').attr('x', lw - 10).attr('y', 26).attr('text-anchor', 'end').text(`${r.team}, ${r.games} games, ${r.passes} passes`).style('font-size', '11px');
      g.append('rect').attr('x', lw).attr('y', 5).attr('height', bh - 12).attr('rx', 2).attr('width', x(r.total)).attr('fill', i === 0 ? C.gold : C.turf);
      g.append('text').attr('x', lw + x(r.total) + 6).attr('y', bh / 2 + 4).text(f0(r.total)).style('font', '600 15px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink);
    });
  }
  function topPasses() {
    const rows = PASSES.filter((p) => p.lb && p.s === 0).sort((a, b) => b.v - a.v).slice(0, 25);
    $('#t-top').replaceChildren(...rows.map((p, i) => {
      const m = matchById.get(p.m), tr = el('tr', { tabIndex: 0 });
      tr.append(el('td', { className: 'rank', textContent: i + 1 }), el('td', {}, el('strong', { textContent: `${p.passer} to ${p.receiver}` }), el('br'), el('small', { textContent: `${p.team}, ${p.min + 1}'` })),
        el('td', { textContent: `${STAGE_SHORT[m.stage_order]} v ${p.opp}` }), el('td', { className: 'n', textContent: p.P }), el('td', { className: 'n v', textContent: f2(p.v) }));
      const go = () => { S.match = p.m; S.sel = p.key; S.team = ''; S.goals = false; renderGame(); bracketSel(); $('#explorer').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
      tr.onclick = go; tr.onkeydown = (ev) => { if (ev.key === 'Enter') go(); };
      return tr;
    }));
  }

  // ---------- version switch ----------
  function setVer(v) {
    if (v === S.ver) return;
    S.ver = v; D = SUM[v];
    PASSES.forEach((p) => { p.v = v === 2 ? p.v2 : p.v1; });
    document.querySelectorAll('[data-ver]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.ver === v));
    document.body.classList.toggle('is-v2', v === 2);
    intro(); bracket(); per90(); styleMap(); journey(); zones(); clock(); ridge(); players(); topPasses(); renderGame();
  }

  // ---------- zone weights (v2) ----------
  function zoneLab() {
    const ZW = SUM[1].zone_weights.rows, host = $('#c-zw'); host.replaceChildren();
    const THIRD = ['From your own third', 'From the middle third', 'From the final third'];
    const grid = el('div', { className: 'zw-grid' }); host.appendChild(grid);
    const boxes = THIRD.map((title) => { const box = el('div'); grid.appendChild(el('figure', {}, el('figcaption', { textContent: title }), box)); return box; });
    THIRD.forEach((title, t) => {
      const box = boxes[t];
      const w = width(box, 220), s = w / 120;
      const svg = d3.select(box).append('svg').attr('width', w).attr('height', 80 * s).attr('role', 'img').attr('aria-label', `Zone weights for passes ${title.toLowerCase()}`);
      pitch(svg, s, { stripes: false });
      const YB = [[0, 18], [18, 44], [62, 18]];
      const cells = ZW.filter((r) => r.start_third === t);
      const g = svg.append('g');
      g.selectAll('rect').data(cells).join('rect').attr('x', (r) => r.end_xband * 20 * s).attr('y', (r) => YB[r.end_yband][0] * s).attr('width', 20 * s).attr('height', (r) => YB[r.end_yband][1] * s)
        .attr('fill', (r) => r.weight >= 1 ? C.gold : C.ink).attr('fill-opacity', (r) => r.passes < 5 ? 0 : (r.weight >= 1 ? Math.min(.95, (r.weight - 1) / 1.5 * .95 + .05) : Math.min(.6, (1 - r.weight) * 3)))
        .attr('stroke', 'rgba(243,245,239,.35)')
        .on('mousemove', (ev, r) => showTip(ev, [[`${title}, into this zone`], [r.passes ? `${f0(r.passes)} passes, ${Math.round(r.raw_rate * 100)}% completed` : 'No passes', 'm'], [`Weight ${f2(r.weight)}`]])).on('mouseleave', hideTip);
      g.append('rect').attr('x', t * 40 * s).attr('width', 40 * s).attr('height', 80 * s).attr('fill', 'none').attr('stroke', C.chalk).attr('stroke-width', 2.5).attr('stroke-dasharray', '6 4').style('pointer-events', 'none');
      if (w >= 250) g.selectAll('text').data(cells.filter((r) => r.passes >= 5)).join('text').attr('x', (r) => (r.end_xband * 20 + 10) * s).attr('y', (r) => (YB[r.end_yband][0] + YB[r.end_yband][1] / 2) * s + 5)
        .attr('text-anchor', 'middle').text((r) => '×' + f1(r.weight)).style('fill', (r) => r.weight >= 1.6 ? C.ink : C.chalk).style('font', '700 14px "Barlow Condensed", "Arial Narrow", sans-serif').style('pointer-events', 'none');
    });
    // who moved: teams
    const h2 = $('#c-slope'); h2.replaceChildren();
    const T1 = SUM[1].teams.map((t) => t.team), T2 = SUM[2].teams.map((t) => t.team);
    const W = width(h2), rowH = 24, H = T1.length * rowH + 30, xl = Math.min(150, W * .36), xr = W - Math.min(150, W * .36);
    const svg = d3.select(h2).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Team ranks by PPEI per 90, original against zone-weighted');
    const yy = (i) => 26 + i * rowH;
    svg.append('text').attr('x', xl).attr('y', 12).attr('text-anchor', 'end').text('Original').style('font', '700 15px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink);
    svg.append('text').attr('x', xr).attr('y', 12).text('Zone-weighted').style('font', '700 15px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink);
    T1.forEach((t, i) => {
      const j = T2.indexOf(t), c = j < i ? C.turf : j > i ? C.coral : '#c3c8bd';
      svg.append('line').attr('x1', xl + 8).attr('x2', xr - 8).attr('y1', yy(i) - 4).attr('y2', yy(j) - 4).attr('stroke', c).attr('stroke-width', j === i ? 1.4 : 3);
      svg.append('text').attr('x', xl).attr('y', yy(i)).attr('text-anchor', 'end').text(`${t} ${i + 1}`).attr('fill', C.ink).style('font', '500 14px "Barlow Condensed", "Arial Narrow", sans-serif');
      svg.append('text').attr('x', xr).attr('y', yy(j)).text(`${j + 1} ${t}`).style('fill', j === i ? C.ink2 : c).style('font', `${j === i ? 500 : 700} 14px "Barlow Condensed", "Arial Narrow", sans-serif`);
    });
    // who moved: players
    const r1 = new Map(SUM[1].players.map((p, i) => [p.passer, i + 1]));
    const top = SUM[2].players.slice(0, 40).map((p, i) => ({ ...p, a: r1.get(p.passer), b: i + 1 })).filter((p) => p.a - p.b >= 3).sort((x, y) => (y.a - y.b) - (x.a - x.b)).slice(0, 8);
    $('#t-climb').replaceChildren(...top.map((p) => el('tr', {}, el('td', {}, el('strong', { textContent: p.passer }), el('br'), el('small', { textContent: p.team })),
      el('td', { className: 'n', textContent: p.a }), el('td', { className: 'n', textContent: p.b }), el('td', { className: 'n v', textContent: '+' + (p.a - p.b) }))));
    // overlap check
    const ok = PASSES.filter((p) => p.s === 0 && p.P > 0), corr = (a, b) => { const ma = d3.mean(a), mb = d3.mean(b); let n = 0, x = 0, y = 0; a.forEach((v, i) => { n += (v - ma) * (b[i] - mb); x += (v - ma) ** 2; y += (b[i] - mb) ** 2; }); return n / Math.sqrt(x * y); };
    const cd2 = corr(ok.map((p) => p.w), ok.map((p) => p.d2)), cv = corr(ok.map((p) => p.v1), ok.map((p) => p.v2));
    $('#zw-check').textContent = `Does the weight just repeat d₂? Barely: across ${f0(ok.length)} forward passes, the zone weight and the receiver's space correlate at ${f2(cd2)}. Hard zones do tend to be tight, but the weight carries information d₂ doesn't. The two versions still agree broadly (correlation ${f2(cv)} pass by pass).`;
  }

  // ---------- game picker ----------
  function games() {
    const host = $('#games'); host.replaceChildren();
    for (const so of [1, 2, 3, 4]) {
      const ul = el('ul');
      D.matches.filter((m) => m.stage_order === so).forEach((m) => {
        const b = el('button', { type: 'button', className: 'game-btn' }, el('span', { textContent: `${m.home} ${m.home_score}–${m.away_score} ${m.away}` }), el('small', { textContent: m.shootout ? 'pens' : '' }));
        b.dataset.mid = m.match_id;
        b.onclick = () => { S.match = m.match_id; S.sel = null; S.team = ''; S.goals = false; renderGame(); bracketSel(); };
        ul.append(el('li', {}, b));
      });
      host.append(el('div', {}, el('h4', { textContent: STAGE[so] }), ul));
    }
  }

  // ---------- one game ----------
  const sideCol = (m, team) => team === m.home ? C.sky : C.coral;
  function renderGame(resizeOnly) {
    const m = matchById.get(S.match), all = byMatch.get(S.match);
    document.querySelectorAll('.game-btn').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mid === S.match));
    const mt = (team) => D.match_team.find((r) => r.match_id === S.match && r.team === team);
    if (!resizeOnly) {
      const side = (team, cls) => {
        const r = mt(team);
        return el('div', { className: 'side ' + cls }, el('h3', {}, Object.assign(el('i'), { style: `background:${sideCol(m, team)}` }), team),
          el('div', { className: 'kpis' }, ...[[r.lb, 'line-breaking'], [f1(r.total), 'total PPEI'], [r.avg != null ? f2(r.avg) : '–', 'per pass'], [r.best != null ? f2(r.best) : '–', 'best pass']].map(([b, s]) => el('div', {}, el('b', { textContent: b }), el('span', { textContent: s })))),
          el('p', { className: 'best', textContent: r.best_by ? `Best: ${r.best_by}` : '' }));
      };
      $('#scoreline').replaceChildren(side(m.home, 'home'), el('div', { className: 'score' }, `${m.home_score}–${m.away_score}`, el('small', { textContent: STAGE[m.stage_order] + (m.shootout ? `, ${m.home_pens}–${m.away_pens} on penalties` : m.extra_time ? ', after extra time' : '') })), side(m.away, 'away'));
      const sel = $('#f-team'); sel.replaceChildren(new Option('Both teams', ''), new Option(m.home, m.home), new Option(m.away, m.away)); sel.value = S.team;
      sel.onchange = () => { S.team = sel.value; passTable(); };
      $('#f-goals').checked = S.goals; $('#f-goals').onchange = (e) => { S.goals = e.target.checked; passTable(); };
      $('#map-h-home').textContent = `${m.home}: line-breaking passes`; $('#map-h-away').textContent = `${m.away}: line-breaking passes`;
      const lg = () => [[m.home, C.sky], [m.away, C.coral]].map(([t, c]) => el('span', {}, Object.assign(el('i'), { style: `background:${c}` }), t));
      $('#l-timeline').replaceChildren(...lg()); $('#l-scatter').replaceChildren(...lg());
      $('#l-frame').replaceChildren(el('span', {}, Object.assign(el('i'), { style: `background:${C.sky}` }), 'Passing team'), el('span', {}, Object.assign(el('i'), { style: `background:#fff;border:2.5px solid ${C.coral};width:9px;height:9px` }), 'Opponent'),
        el('span', {}, Object.assign(el('i'), { style: `background:${C.gold}` }), 'Outplayed opponent'), el('span', {}, Object.assign(el('i'), { style: 'background:rgba(255,255,255,.55);border-radius:2px;outline:1px dashed #4a5468' }), 'Camera view'));
      if (!S.sel || !all.some((p) => p.key === S.sel)) S.sel = (all.filter((p) => p.lb && p.s === 0).sort((a, b) => b.v - a.v)[0] || {}).key;
      passTable();
    }
    showPass(); passMap('home'); passMap('away'); timeline(); gamePlayers(); scatter();
  }
  function passTable() {
    const m = matchById.get(S.match), all = byMatch.get(S.match);
    let rows = S.goals ? all.filter((p) => p.g) : all.filter((p) => p.lb && p.s === 0);
    if (S.team) rows = rows.filter((p) => p.team === S.team);
    rows = S.goals ? rows.slice().sort((a, b) => a.per - b.per || a.min - b.min || a.sec - b.sec) : rows.slice().sort((a, b) => b.v - a.v);
    $('#t-passes').replaceChildren(...(rows.length ? rows : [null]).map((p) => {
      if (!p) return el('tr', {}, el('td', { colSpan: 4, textContent: 'No passes match these filters.' }));
      const tr = el('tr', { tabIndex: 0, className: p.key === S.sel ? 'is-sel' : '' });
      const dot = Object.assign(el('i'), { style: `display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:${sideCol(m, p.team)}` });
      tr.append(el('td', { textContent: p.min + 1 + "'" }), el('td', {}, dot, `${p.passer} to ${p.receiver}`), el('td', { className: 'n', textContent: p.P ?? '–' }), el('td', { className: 'n v', textContent: p.v != null ? f2(p.v) : '–' }));
      const go = () => { S.sel = p.key; document.querySelectorAll('#t-passes tr').forEach((r) => r.classList.toggle('is-sel', r === tr)); showPass(); };
      tr.onclick = go; tr.onkeydown = (ev) => { if (ev.key === 'Enter') go(); };
      return tr;
    }));
  }
  function showPass() {
    const m = matchById.get(S.match), p = byMatch.get(S.match).find((x) => x.key === S.sel);
    const ro = $('#readout'), host = $('#frames');
    if (!p) { ro.replaceChildren(el('p', { textContent: 'Pick a pass from the list.' })); host.replaceChildren(); return; }
    const base = `${p.P} × √((${f2(p.d2)} + 1) ÷ (${f2(p.d1)} + 1)) = ${f2(p.v1)}`;
    const calc = p.s === 0 ? (S.ver === 2 ? `${base}, × zone weight ${f2(p.w)} = ${f2(p.v2)}` : base) : p.s === 1 ? 'The receiver was off camera at the reception, so this pass is not in the totals.' : 'No usable camera frame at this pass, so it cannot be scored.';
    ro.replaceChildren(el('h3', { textContent: `${p.passer} to ${p.receiver}` }), el('p', { className: 'meta', textContent: `${p.team}, minute ${p.min + 1}${p.g ? `, in the move for ${p.g}` : ''}` }),
      el('div', { className: 'nums' }, ...[['P', 'opponents outplayed', p.P], ['d₁', 'metres, passer', p.d1 != null ? f1(p.d1) : '–'], ['d₂', 'metres, receiver', p.d2 != null ? f1(p.d2) : '–'], ...(S.ver === 2 ? [['×', 'zone weight', f2(p.w)]] : []), [S.ver === 2 ? 'PPEI v2' : 'PPEI', '', p.v != null ? f2(p.v) : '–', 'hl']]
        .map(([k, s, v, c]) => el('div', { className: c || '' }, el('b', { textContent: v ?? '–' }), el('span', { textContent: s ? `${k}, ${s}` : k })))),
      el('p', { className: 'calc', textContent: calc }));
    host.replaceChildren(el('p', { className: 'note', textContent: 'Loading player positions…' }));
    getFrames(S.match).then((F) => {
      if (byMatch.get(S.match).find((x) => x.key === S.sel) !== p) return;
      const fr = F[p.id]; host.replaceChildren();
      const figs = [['At the pass: pressure on the passer', 0], ['At the reception: space for the receiver', 1]].map(([cap, mo]) => { const fig = el('figure', {}, el('figcaption', { textContent: cap })); host.append(fig); return [cap, mo, fig]; });
      figs.forEach(([cap, mo, fig]) => {
        const pts = fr && fr[mo]; if (!pts || !pts.length) { fig.append(el('p', { className: 'note', textContent: 'No camera frame at this moment.' })); return; }
        const w = Math.max(240, fig.clientWidth), s = w / 120, svg = d3.select(fig).append('svg').attr('width', w).attr('height', 80 * s).attr('role', 'img').attr('aria-label', `${cap}, ${p.passer} to ${p.receiver}`);
        pitch(svg, s);
        const g = svg.append('g'), area = fr[2 + mo];
        if (area) g.append('path').attr('d', 'M' + area.split(';').map((q) => q.split(',').map((v) => +v * s).join(',')).join('L') + 'Z').attr('fill', 'rgba(255,255,255,.12)').attr('stroke', 'rgba(255,255,255,.5)').attr('stroke-dasharray', '3 3');
        const fwd = p.x2 > p.x1, lo = Math.min(p.x1, p.x2), hi = Math.max(p.x1, p.x2);
        if (mo === 0 && fwd) g.append('rect').attr('x', p.x1 * s).attr('width', (p.x2 - p.x1) * s).attr('height', 80 * s).attr('fill', C.gold).attr('opacity', .18);
        const actor = pts.find((d) => d[2] & 2) || [mo ? p.x2 : p.x1, mo ? p.y2 : p.y1, 2];
        let near = null, nd = Infinity; pts.filter((d) => d[2] & 1).forEach((o) => { const dd = Math.hypot(o[0] - actor[0], o[1] - actor[1]); if (dd < nd) { nd = dd; near = o; } });
        if (near) {
          g.append('circle').attr('cx', actor[0] * s).attr('cy', actor[1] * s).attr('r', nd * s).attr('fill', 'none').attr('stroke', mo ? C.gold : C.chalk).attr('stroke-dasharray', '3 4');
          g.append('line').attr('x1', actor[0] * s).attr('y1', actor[1] * s).attr('x2', near[0] * s).attr('y2', near[1] * s).attr('stroke', mo ? C.gold : C.chalk).attr('stroke-width', 2);
        }
        g.append('line').attr('x1', p.x1 * s).attr('y1', p.y1 * s).attr('x2', p.x2 * s).attr('y2', p.y2 * s).attr('stroke', C.chalk).attr('stroke-width', 2.2).attr('opacity', mo ? .4 : 1).attr('marker-end', arrowDef(svg, C.chalk));
        const att = sideCol(m, p.team), def = sideCol(m, p.opp);
        g.selectAll('circle.pl').data(pts).join('circle').attr('cx', (d) => d[0] * s).attr('cy', (d) => d[1] * s).attr('r', (d) => d[2] & 2 ? 7 : 5.5)
          .attr('fill', (d) => d[2] & 1 ? (mo === 0 && fwd && !(d[2] & 4) && d[0] > lo && d[0] < hi ? C.gold : '#fff') : att)
          .attr('stroke', (d) => d[2] & 1 ? def : (d[2] & 2 ? '#fff' : 'none')).attr('stroke-width', 2.5);
        g.selectAll('text.gk').data(pts.filter((d) => d[2] & 4)).join('text').attr('x', (d) => d[0] * s + 8).attr('y', (d) => d[1] * s + 4).text('GK').attr('fill', C.chalk).style('font-size', '10px');
        if (near) g.append('text').attr('x', (actor[0] + near[0]) / 2 * s + 6).attr('y', (actor[1] + near[1]) / 2 * s - 6).text(`${mo ? 'd₂' : 'd₁'} ${f1(mo ? p.d2 : p.d1)} m`).attr('fill', mo ? C.gold : C.chalk).style('font', '700 15px "Barlow Condensed", "Arial Narrow", sans-serif');
      });
    });
  }
  function passMap(side) {
    const m = matchById.get(S.match), team = side === 'home' ? m.home : m.away, host = $('#c-map-' + side); host.replaceChildren();
    const rows = byMatch.get(S.match).filter((p) => p.lb && p.s === 0 && p.team === team).sort((a, b) => a.v - b.v);
    const w = width(host), s = w / 120, svg = d3.select(host).append('svg').attr('width', w).attr('height', 80 * s).attr('role', 'img').attr('aria-label', `${team}: ${rows.length} line-breaking passes`);
    pitch(svg, s);
    const col = side === 'home' ? '#9cc3ff' : '#ffb39a', mx = d3.max(rows, (r) => r.v) || 1, mk = arrowDef(svg, col), mkG = arrowDef(svg, C.gold);
    const wS = d3.scaleLinear().domain([0, mx]).range([1, 4]), oS = d3.scaleLinear().domain([0, mx]).range([.35, 1]);
    const pos = (sel) => sel.attr('x1', (r) => r.x1 * s).attr('y1', (r) => r.y1 * s).attr('x2', (r) => r.x2 * s).attr('y2', (r) => r.y2 * s);
    const top = rows.slice(-5).map((r) => r.key);
    pos(svg.append('g').selectAll('line').data(rows).join('line')).attr('stroke', (r) => top.includes(r.key) ? C.gold : col).attr('stroke-width', (r) => wS(r.v)).attr('opacity', (r) => oS(r.v)).attr('marker-end', (r) => top.includes(r.key) ? mkG : mk);
    pos(svg.append('g').selectAll('line').data(rows).join('line')).attr('stroke', 'transparent').attr('stroke-width', 12).style('cursor', 'pointer')
      .on('mousemove', (ev, r) => showTip(ev, [[`${r.passer} to ${r.receiver}`], [`Minute ${r.min + 1}, P ${r.P}`, 'm'], [`PPEI ${f2(r.v)}`]])).on('mouseleave', hideTip)
      .on('click', (ev, r) => { S.sel = r.key; S.team = ''; S.goals = false; $('#f-team').value = ''; $('#f-goals').checked = false; passTable(); showPass(); $('#readout').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
  }
  function timeline() {
    const m = matchById.get(S.match), host = $('#c-timeline'); host.replaceChildren();
    const h = D.cumulative[S.match + '|' + m.home], a = D.cumulative[S.match + '|' + m.away], goals = D.goals.filter((g) => g.match_id === S.match);
    const W = width(host), H = 300, mg = { t: 30, r: 50, b: 30, l: 44 };
    const x = d3.scaleLinear().domain([0, h.length - 1]).range([mg.l, W - mg.r]), y = d3.scaleLinear().domain([0, d3.max([...h, ...a]) * 1.05]).nice().range([H - mg.b, mg.t]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', `Running PPEI total for ${m.home} and ${m.away}`);
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - mg.l - mg.r)).tickFormat(''));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).ticks(Math.max(3, W / 80)).tickFormat((d) => d + "'"));
    if (h.length > 95) svg.append('rect').attr('x', x(90)).attr('y', mg.t).attr('width', x(h.length - 1) - x(90)).attr('height', H - mg.t - mg.b).attr('fill', C.chalk);
    goals.forEach((g) => { const gx = x(g.minute - 1); svg.append('line').attr('x1', gx).attr('x2', gx).attr('y1', mg.t - 8).attr('y2', H - mg.b).attr('stroke', sideCol(m, g.team)).attr('stroke-width', 2).attr('stroke-dasharray', '4 3');
      svg.append('text').attr('x', gx).attr('y', mg.t - 14).attr('text-anchor', 'middle').text(`${g.scorer.split(' ').slice(-1)[0]} ${g.minute}'`).style('font', '600 13px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', sideCol(m, g.team)); });
    [[h, C.sky], [a, C.coral]].forEach(([d, c]) => {
      svg.append('path').datum(d).attr('d', d3.line().x((v, i) => x(i)).y((v) => y(v))).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 3);
      svg.append('text').attr('x', x(d.length - 1) + 6).attr('y', y(d[d.length - 1]) + 5).text(f0(d[d.length - 1])).attr('fill', c).style('font', '700 16px "Barlow Condensed", "Arial Narrow", sans-serif');
    });
    const hov = svg.append('line').attr('y1', mg.t).attr('y2', H - mg.b).attr('stroke', C.ink2).attr('opacity', 0);
    svg.append('rect').attr('x', mg.l).attr('y', mg.t).attr('width', W - mg.l - mg.r).attr('height', H - mg.t - mg.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => { const mn = Math.max(0, Math.min(h.length - 1, Math.round(x.invert(d3.pointer(ev)[0])))); hov.attr('x1', x(mn)).attr('x2', x(mn)).attr('opacity', 1);
        showTip(ev, [[`Minute ${mn + 1}`], [`${m.home} ${f1(h[mn])}`], [`${m.away} ${f1(a[mn])}`], ...goals.filter((g) => g.minute - 1 === mn).map((g) => [`Goal: ${g.scorer} (${g.team})`, 'm'])]); })
      .on('mouseleave', () => { hideTip(); hov.attr('opacity', 0); });
  }
  function gamePlayers() {
    const m = matchById.get(S.match), host = $('#c-gplayers'); host.replaceChildren();
    const rows = D.players_match.filter((r) => r.match_id === S.match).slice(0, 12), W = width(host), bh = 26, H = rows.length * bh + 4, lw = Math.min(W * .45, 170);
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.total) || 1]).range([0, W - lw - 44]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Top passers in this game');
    rows.forEach((r, i) => {
      const g = svg.append('g').attr('transform', `translate(0,${i * bh})`);
      g.append('text').attr('x', lw - 8).attr('y', bh / 2 + 5).attr('text-anchor', 'end').text(`${r.passer} (${r.passes})`).attr('fill', C.ink).style('font', '500 15px "Barlow Condensed", "Arial Narrow", sans-serif');
      g.append('rect').attr('x', lw).attr('y', 4).attr('height', bh - 9).attr('rx', 2).attr('width', x(r.total)).attr('fill', sideCol(m, r.team));
      g.append('text').attr('x', lw + x(r.total) + 6).attr('y', bh / 2 + 5).text(f1(r.total)).style('font', '600 14px "Barlow Condensed", "Arial Narrow", sans-serif').attr('fill', C.ink);
    });
  }
  function scatter() {
    const m = matchById.get(S.match), host = $('#c-scatter'); host.replaceChildren();
    const rows = byMatch.get(S.match).filter((p) => p.lb && p.s === 0), W = width(host), H = 330, mg = { t: 12, r: 14, b: 42, l: 42 };
    const lim = Math.min(30, d3.max(rows, (r) => Math.max(r.d1, r.d2)) || 10);
    const x = d3.scaleLinear().domain([0, lim]).nice().range([mg.l, W - mg.r]), y = d3.scaleLinear().domain([0, lim]).nice().range([H - mg.b, mg.t]), r = d3.scaleSqrt().domain([0, 10]).range([0, 9]);
    const svg = d3.select(host).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Passer space against receiver space for line-breaking passes');
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - mg.b})`).call(d3.axisBottom(x).ticks(5));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(5));
    const L = x.domain()[1];
    svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(L)).attr('y2', y(L)).attr('stroke', C.rule).attr('stroke-dasharray', '4 4');
    svg.append('text').attr('x', W - mg.r).attr('y', H - 6).attr('text-anchor', 'end').text('d₁, passer to nearest opponent (m) →');
    svg.append('text').attr('x', mg.l + 6).attr('y', mg.t + 6).text('↑ d₂, receiver to nearest opponent (m)');
    const cl = (v) => Math.min(v, L);
    svg.append('g').selectAll('circle').data(rows.slice().sort((a, b) => b.P - a.P)).join('circle').attr('cx', (d) => x(cl(d.d1))).attr('cy', (d) => y(cl(d.d2))).attr('r', (d) => r(d.P))
      .attr('fill', (d) => sideCol(m, d.team)).attr('fill-opacity', .7).attr('stroke', '#fff').style('cursor', 'pointer')
      .on('mousemove', (ev, d) => showTip(ev, [[`${d.passer} to ${d.receiver}`], [`P ${d.P}, d₁ ${f1(d.d1)} m, d₂ ${f1(d.d2)} m`, 'm'], [`PPEI ${f2(d.v)}`]])).on('mouseleave', hideTip)
      .on('click', (ev, d) => { S.sel = d.key; S.team = ''; S.goals = false; $('#f-team').value = ''; $('#f-goals').checked = false; passTable(); showPass(); $('#readout').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
  }

  // ---------- nav highlight ----------
  function navSpy() {
    const links = [...document.querySelectorAll('.nav a')], secs = links.map((a) => document.querySelector(a.getAttribute('href')));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-40% 0px -55% 0px' });
    secs.forEach((s) => s && io.observe(s));
  }
})();

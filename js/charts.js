/* =========================================================
   Gráficos SVG nativos (sem dependências)
   ========================================================= */
const Charts = {
  niceMax(v) {
    if (v <= 0) return 100;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return m * p;
  },
  axisFmt(v) {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(1).replace('.0', '') + 'mi';
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace('.0', '') + 'k';
    return Math.round(v);
  },

  /* Barras agrupadas */
  w() { return innerWidth < 600 ? Math.max(300, Math.min(420, innerWidth - 48)) : 640; },
  bars({ labels, series, height, width = Charts.w(), highlight = -1 }) {
    height = height || (width < 600 ? 210 : 250);
    const pad = { l: 44, r: 8, t: 12, b: 28 };
    const W = width - pad.l - pad.r, H = height - pad.t - pad.b;
    const max = this.niceMax(Math.max(1, ...series.flatMap(s => s.values)));
    const n = labels.length, gw = W / n, bw = Math.min(22, (gw * .62) / series.length), gap = 4;
    let svg = `<svg viewBox="0 0 ${width} ${height}"><g class="axis">`;
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + H - (H * i) / 4;
      svg += `<line class="gridline" x1="${pad.l}" x2="${width - pad.r}" y1="${y}" y2="${y}" stroke-dasharray="${i ? '3 4' : ''}"/>`;
      svg += `<text x="${pad.l - 8}" y="${y + 4}" text-anchor="end">${this.axisFmt((max * i) / 4)}</text>`;
    }
    labels.forEach((l, i) => {
      svg += `<text x="${pad.l + gw * i + gw / 2}" y="${height - 8}" text-anchor="middle" style="${i === highlight ? 'fill:var(--ink);font-weight:700' : ''}">${l}</text>`;
    });
    svg += `</g>`;
    labels.forEach((l, i) => {
      const groupW = series.length * bw + (series.length - 1) * gap;
      let x = pad.l + gw * i + (gw - groupW) / 2;
      if (i === highlight) svg += `<rect x="${pad.l + gw * i + 4}" y="${pad.t}" width="${gw - 8}" height="${H}" rx="10" fill="var(--surface-2)"/>`;
      series.forEach((s, si) => {
        const v = s.values[i] || 0; const h = Math.max(v > 0 ? 3 : 0, (v / max) * H);
        const tip = `<b>${esc(l)}</b> · ${esc(s.name)}<br>${BRL.format(v)}`;
        svg += `<rect class="bar bar-anim" style="animation-delay:${i * 50 + si * 30}ms" x="${x}" y="${pad.t + H - h}" width="${bw}" height="${h}" rx="${Math.min(6, bw / 2)}" fill="${s.color}" data-tip="${esc(tip)}"/>`;
        x += bw + gap;
      });
    });
    return `<div class="chart">${svg}</svg></div>`;
  },

  /* Linha / área */
  line({ labels, series, height, width = Charts.w(), area = true, zero = false }) {
    height = height || (width < 600 ? 210 : 240);
    const pad = { l: 48, r: 12, t: 14, b: 28 };
    const W = width - pad.l - pad.r, H = height - pad.t - pad.b;
    const all = series.flatMap(s => s.values);
    let min = zero ? Math.min(0, ...all) : Math.min(...all), max = Math.max(...all);
    if (min === max) { max += 1; min -= 1; }
    const span = max - min; min -= span * .08; max += span * .08;
    if (zero && Math.min(...all) >= 0) min = 0;
    const X = i => pad.l + (labels.length === 1 ? W / 2 : (W * i) / (labels.length - 1));
    const Y = v => pad.t + H - ((v - min) / (max - min)) * H;
    let svg = `<svg viewBox="0 0 ${width} ${height}"><defs>`;
    series.forEach((s, si) => {
      svg += `<linearGradient id="lg${si}${s.color.replace(/[^a-z0-9]/gi, "")}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".35"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
    });
    svg += `</defs><g class="axis">`;
    for (let i = 0; i <= 4; i++) {
      const v = min + ((max - min) * i) / 4, y = Y(v);
      svg += `<line class="gridline" x1="${pad.l}" x2="${width - pad.r}" y1="${y}" y2="${y}" stroke-dasharray="3 4"/>`;
      svg += `<text x="${pad.l - 8}" y="${y + 4}" text-anchor="end">${this.axisFmt(v)}</text>`;
    }
    const step = Math.ceil(labels.length / 8);
    labels.forEach((l, i) => { if (i % step === 0 || i === labels.length - 1) svg += `<text x="${X(i)}" y="${height - 8}" text-anchor="middle">${l}</text>`; });
    svg += `</g>`;
    if (min < 0 && max > 0) svg += `<line x1="${pad.l}" x2="${width - pad.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink-3)" stroke-width="1"/>`;
    series.forEach((s, si) => {
      const pts = s.values.map((v, i) => [X(i), Y(v)]);
      const d = this.smooth(pts);
      if (area && si === 0) svg += `<path class="area-anim" d="${d} L ${pts[pts.length - 1][0]} ${pad.t + H} L ${pts[0][0]} ${pad.t + H} Z" fill="url(#lg${si}${s.color.replace(/[^a-z0-9]/gi, "")})"/>`;
      svg += `<path class="line-anim" d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.6}" stroke-linecap="round" ${s.dash ? `stroke-dasharray="${s.dash}" style="animation:none;stroke-dasharray:${s.dash}"` : ''}/>`;
      pts.forEach(([x, y], i) => {
        const tip = `<b>${esc(labels[i])}</b> · ${esc(s.name)}<br>${BRL.format(s.values[i])}`;
        svg += `<circle cx="${x}" cy="${y}" r="10" fill="transparent" data-tip="${esc(tip)}"/>`;
        if (i === pts.length - 1 || s.dots) svg += `<circle cx="${x}" cy="${y}" r="4.5" fill="var(--surface)" stroke="${s.color}" stroke-width="2.5" pointer-events="none"/>`;
      });
    });
    return `<div class="chart">${svg}</svg></div>`;
  },
  smooth(pts) {
    if (pts.length < 2) return `M ${pts[0][0]} ${pts[0][1]}`;
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const t = .18;
      d += ` C ${p1[0] + (p2[0] - p0[0]) * t} ${p1[1] + (p2[1] - p0[1]) * t}, ${p2[0] - (p3[0] - p1[0]) * t} ${p2[1] - (p3[1] - p1[1]) * t}, ${p2[0]} ${p2[1]}`;
    }
    return d;
  },

  /* Donut */
  donut({ items, size = 200, thickness = 26, center = '', centerSub = '' }) {
    const total = items.reduce((s, i) => s + i.value, 0) || 1;
    const r = (size - thickness) / 2, c = size / 2, C = 2 * Math.PI * r;
    let off = 0;
    let svg = `<svg viewBox="0 0 ${size} ${size}"><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${thickness}"/>`;
    svg += `<g transform="rotate(-90 ${c} ${c})">`;
    items.forEach((it, i) => {
      const len = (it.value / total) * C; const gapL = items.length > 1 ? Math.min(3, len / 3) : 0;
      const tip = `<b>${esc(it.label)}</b><br>${BRL.format(it.value)} · ${pct(it.value / total, 1)}`;
      svg += `<circle class="donut-seg" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${it.color}" stroke-width="${thickness}"
        stroke-dasharray="${Math.max(0, len - gapL)} ${C}" stroke-dashoffset="${-off}"data-tip="${esc(tip)}">
        <animate attributeName="stroke-dasharray" from="0 ${C}" to="${Math.max(0, len - gapL)} ${C}" dur=".9s" begin="${i * 0.06}s" fill="freeze" calcMode="spline" keySplines=".2 .8 .2 1"/></circle>`;
      off += len;
    });
    svg += `</g>`;
    svg += `<text x="${c}" y="${c - 2}" text-anchor="middle" font-size="19" font-weight="800" fill="var(--ink)" class="money">${center}</text>`;
    svg += `<text x="${c}" y="${c + 17}" text-anchor="middle" font-size="11" fill="var(--ink-3)">${centerSub}</text></svg>`;
    return `<div class="chart">${svg}</div>`;
  },

  /* Sparkline */
  spark(values, color = 'var(--brand)', w = 300, h = 46) {
    if (values.length < 2) return '';
    const max = Math.max(...values), min = Math.min(...values), sp = max - min || 1;
    const pts = values.map((v, i) => [(w * i) / (values.length - 1), h - 4 - ((v - min) / sp) * (h - 10)]);
    const d = this.smooth(pts);
    const id = 'sp' + Math.random().toString(36).slice(2, 7);
    return `<svg class="kpi-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L ${w} ${h} L 0 ${h} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  },

  /* Anel de pontuação */
  ring(value, { size = 132, stroke = 12, color } = {}) {
    const r = (size - stroke) / 2, C = 2 * Math.PI * r;
    const col = color || (value >= 75 ? 'var(--pos)' : value >= 50 ? 'var(--amber-fill)' : 'var(--neg)');
    const id = 'rg' + Math.random().toString(36).slice(2, 7);
    return `<svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${stroke}"/>
      <circle class="prog" id="${id}" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-target="${C * (1 - value / 100)}"/></svg>`;
  },
  animateRings(root = document) {
    requestAnimationFrame(() => requestAnimationFrame(() => $$('circle.prog', root).forEach(c => c.style.strokeDashoffset = c.dataset.target)));
  },
};

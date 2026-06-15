// Gerador procedural e DETERMINISTICO do fundo decorativo (string SVG).
// Combina silhueta de base (10) x altura x gradiente (3) x motivo de destaque (12)
// x posicao (3) x parametros -> milhares de combinacoes on-brand. Mesma seed (tema)
// -> mesmo fundo (estavel em re-renders); temas diferentes -> fundos diferentes.

type R = () => number;

function mulberry32(seed: number): R {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rint(r: R, lo: number, hi: number): number {
  return Math.floor(lo + r() * (hi - lo + 1));
}
function rf(r: R, lo: number, hi: number): number {
  return lo + r() * (hi - lo);
}
function n(x: number): string {
  return x.toFixed(1);
}

function star(cx: number, cy: number, rad: number, fill: string, op: number): string {
  let pts = "";
  for (let i = 0; i < 10; i++) {
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? rad : rad * 0.45;
    pts += `${n(cx + rr * Math.cos(ang))},${n(cy + rr * Math.sin(ang))} `;
  }
  return `<polygon points="${pts.trim()}" fill="${fill}" opacity="${op}"/>`;
}

function hexagon(cx: number, cy: number, rad: number, stroke: string, op: number): string {
  let pts = "";
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    pts += `${n(cx + rad * Math.cos(a))},${n(cy + rad * Math.sin(a))} `;
  }
  return `<polygon points="${pts.trim()}" fill="none" stroke="${stroke}" stroke-width="2" opacity="${op}"/>`;
}

// Banda inferior: 10 silhuetas bem distintas + altura variavel. Sempre preenche ate o
// rodape com no minimo ~130px de faixa em toda a largura (footer branco legivel).
function bottomBand(r: R, W: number, H: number): string {
  const style = rint(r, 0, 9);
  const lo = H * 0.55;
  const hi = H - 130;
  const Y = (f: number): number => Math.max(lo, Math.min(hi, H * f));
  let top = "";
  if (style === 0) {
    const y = Y(0.83);
    top = `M0,${n(y)} C ${n(W * 0.3)},${n(y - 40)} ${n(W * 0.6)},${n(y + 30)} ${W},${n(y - 20)}`;
  } else if (style === 1) {
    const y = Y(0.62);
    top = `M0,${n(y)} C ${n(W * 0.28)},${n(y - 70)} ${n(W * 0.62)},${n(y + 60)} ${W},${n(y - 30)}`;
  } else if (style === 2) {
    top = `M0,${n(Y(0.6))} L ${W},${n(Y(0.84))}`;
  } else if (style === 3) {
    top = `M0,${n(Y(0.84))} L ${W},${n(Y(0.6))}`;
  } else if (style === 4) {
    const y = Y(0.78);
    top = `M0,${n(y)} C ${n(W * 0.16)},${n(y - 90)} ${n(W * 0.34)},${n(y + 20)} ${n(W * 0.5)},${n(y - 30)} C ${n(W * 0.66)},${n(y - 90)} ${n(W * 0.84)},${n(y + 20)} ${W},${n(y - 20)}`;
  } else if (style === 5) {
    const y = Y(0.8);
    top = `M0,${n(y)} Q ${n(W * 0.5)},${n(Y(0.55))} ${W},${n(y)}`;
  } else if (style === 6) {
    const y = Y(0.8), p = Y(0.62);
    top = `M0,${n(y)} L ${n(W * 0.2)},${n(p)} L ${n(W * 0.4)},${n(y)} L ${n(W * 0.6)},${n(p)} L ${n(W * 0.8)},${n(y)} L ${W},${n(p)}`;
  } else if (style === 7) {
    const a = Y(0.66), b = Y(0.76), c = Y(0.84);
    top = `M0,${n(a)} L ${n(W * 0.34)},${n(a)} L ${n(W * 0.34)},${n(b)} L ${n(W * 0.67)},${n(b)} L ${n(W * 0.67)},${n(c)} L ${W},${n(c)}`;
  } else if (style === 8) {
    top = `M0,${n(Y(0.58))} C ${n(W * 0.4)},${n(Y(0.7))} ${n(W * 0.7)},${n(Y(0.86))} ${W},${n(Y(0.8))}`;
  } else {
    top = `M0,${n(Y(0.82))} C ${n(W * 0.4)},${n(Y(0.76))} ${n(W * 0.7)},${n(Y(0.78))} ${W},${n(Y(0.74))}`;
  }
  return `<path d="${top} L ${W},${H} L 0,${H} Z" fill="url(#wg)"/>`;
}

// Motivo decorativo: posicao (canto direito / esquerdo / espalhado) x 12 familias.
function accentMotif(r: R, W: number, H: number, accent: string): string {
  const anchor = rint(r, 0, 2);
  const yLo = 46;
  const yHi = H * 0.34;
  let xLo: number;
  let xHi: number;
  let cx: number;
  const cy = rf(r, -42, 38);
  if (anchor === 0) {
    xLo = W * 0.5; xHi = W - 46; cx = W + rf(r, -30, 40);
  } else if (anchor === 1) {
    xLo = 50; xHi = W * 0.5; cx = rf(r, -40, 30);
  } else {
    xLo = 70; xHi = W - 50; cx = r() < 0.5 ? W + rf(r, -20, 40) : rf(r, -40, 20);
  }
  const X = () => rf(r, xLo, xHi);
  const Y = () => rf(r, yLo, yHi);
  const op = 0.13;
  const fam = rint(r, 0, 11);
  const out: string[] = [];

  if (fam === 0) {
    for (let i = 0; i < rint(r, 2, 4); i++) {
      out.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(130 + i * 68)}" fill="none" stroke="${accent}" stroke-width="2" opacity="${op}"/>`);
    }
  } else if (fam === 1) {
    const cols = rint(r, 4, 6), rows = rint(r, 2, 3), gap = rf(r, 46, 62);
    const x0 = anchor === 1 ? rf(r, 60, 100) : xLo + rf(r, 0, 40);
    const y0 = rf(r, 64, 100), rad = rf(r, 4, 7);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      out.push(`<circle cx="${n(x0 + i * gap)}" cy="${n(y0 + j * gap)}" r="${n(rad)}" fill="${accent}" opacity="${op + 0.04}"/>`);
    }
  } else if (fam === 2) {
    for (let i = 0; i < rint(r, 5, 9); i++) {
      const s = rf(r, 18, 40), x = X(), y = Y(), rot = rf(r, 0, 45);
      out.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(s)}" height="${n(s)}" rx="4" fill="none" stroke="${accent}" stroke-width="2" opacity="${op}" transform="rotate(${n(rot)} ${n(x + s / 2)} ${n(y + s / 2)})"/>`);
    }
  } else if (fam === 3) {
    for (let i = 0; i < rint(r, 4, 7); i++) out.push(star(X(), Y(), rf(r, 12, 22), accent, op + 0.05));
  } else if (fam === 4) {
    for (let i = 0; i < rint(r, 4, 8); i++) {
      const x = X(), y = Y(), s = rf(r, 16, 32), rot = rf(r, 0, 360);
      out.push(`<path d="M0,${n(-s)} L ${n(s * 0.87)},${n(s * 0.5)} L ${n(-s * 0.87)},${n(s * 0.5)} Z" fill="none" stroke="${accent}" stroke-width="2" opacity="${op}" transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})"/>`);
    }
  } else if (fam === 5) {
    for (let i = 0; i < rint(r, 5, 9); i++) {
      const x = X(), y = Y(), s = rf(r, 8, 16);
      out.push(`<path d="M${n(x - s)},${n(y)} h${n(2 * s)} M${n(x)},${n(y - s)} v${n(2 * s)}" stroke="${accent}" stroke-width="3" opacity="${op + 0.03}" stroke-linecap="round"/>`);
    }
  } else if (fam === 6) {
    out.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(rf(r, 200, 320))}" fill="${accent}" opacity="0.06"/>`);
  } else if (fam === 7) {
    for (let i = 0; i < rint(r, 4, 7); i++) {
      const x = X(), len = rf(r, 60, 140), y = Y();
      out.push(`<line x1="${n(x)}" y1="${n(y)}" x2="${n(x + len * 0.7)}" y2="${n(y - len)}" stroke="${accent}" stroke-width="2.5" opacity="${op}"/>`);
    }
  } else if (fam === 8) {
    for (let i = 0; i < rint(r, 4, 7); i++) out.push(hexagon(X(), Y(), rf(r, 16, 30), accent, op));
  } else if (fam === 9) {
    for (let i = 0; i < rint(r, 3, 5); i++) {
      const rad = 120 + i * 60;
      out.push(`<path d="M ${n(cx - rad)},${n(cy)} A ${n(rad)} ${n(rad)} 0 0 1 ${n(cx)},${n(cy + rad)}" fill="none" stroke="${accent}" stroke-width="2" opacity="${op}"/>`);
    }
  } else if (fam === 10) {
    for (let i = 0; i < rint(r, 5, 9); i++) {
      out.push(`<circle cx="${n(X())}" cy="${n(Y())}" r="${n(rf(r, 8, 30))}" fill="none" stroke="${accent}" stroke-width="2" opacity="${op}"/>`);
    }
  } else {
    for (let i = 0; i < rint(r, 4, 7); i++) {
      const x = X(), y = Y(), s = rf(r, 12, 22), rot = rf(r, -20, 20);
      out.push(`<path d="M${n(-s)},${n(-s)} L ${n(s)},0 L ${n(-s)},${n(s)}" fill="none" stroke="${accent}" stroke-width="2.5" opacity="${op}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${n(x)} ${n(y)}) rotate(${n(rot)})"/>`);
    }
  }
  return out.join("");
}

export function generateDecor(seed: number, primary: string, accent: string, height: number): string {
  const W = 1080;
  const H = height;
  const r = mulberry32(seed);
  // direcao do gradiente (todas terminam escuras o suficiente embaixo p/ o footer)
  const g = rint(r, 0, 2);
  const gattr = g === 0
    ? 'x1="0" y1="0" x2="1" y2="1"'
    : g === 1
      ? 'x1="1" y1="0" x2="0" y2="1"'
      : 'x1="0" y1="0" x2="0" y2="1"';
  const accentSvg = accentMotif(r, W, H, accent);
  const bottomSvg = bottomBand(r, W, H);
  return (
    `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;z-index:0">` +
    `<defs><linearGradient id="wg" ${gattr}><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="${primary}"/></linearGradient></defs>` +
    accentSvg +
    bottomSvg +
    `</svg>`
  );
}

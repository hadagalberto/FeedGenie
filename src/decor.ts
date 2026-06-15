// Gerador procedural e DETERMINISTICO do fundo decorativo (string SVG).
// Combina silhueta de base (6) x motivo de destaque (12) x posicao (3) x parametros
// -> centenas de combinacoes on-brand. Mesma seed (tema) -> mesmo fundo (estavel em
// re-renders); temas diferentes -> fundos diferentes (perfil variado).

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

// Banda inferior (silhueta variada) — sempre preenche ate o rodape e mantem a parte
// de baixo escura (gradiente) para o texto branco do footer ficar legivel.
function bottomBand(r: R, W: number, H: number, primary: string): string {
  const style = rint(r, 0, 5);
  const baseY = rf(r, H * 0.74, H * 0.82);
  let top = "";
  let back = "";
  if (style === 0) {
    const a = rf(r, baseY - 60, baseY - 20);
    const b = rf(r, baseY + 10, baseY + 50);
    top = `M0,${n(baseY)} C ${n(W * 0.3)},${n(a)} ${n(W * 0.6)},${n(b)} ${W},${n(baseY - rf(r, 0, 40))}`;
    back = `M0,${n(baseY + 24)} C ${n(W * 0.35)},${n(a + 30)} ${n(W * 0.6)},${n(b + 30)} ${W},${n(baseY + 10)}`;
  } else if (style === 1) {
    const left = rf(r, baseY - 50, baseY + 40);
    const right = rf(r, baseY - 50, baseY + 40);
    top = `M0,${n(left)} L ${W},${n(right)}`;
    back = `M0,${n(left + 28)} L ${W},${n(right + 28)}`;
  } else if (style === 2) {
    const y = baseY;
    top = `M0,${n(y)} C ${n(W * 0.16)},${n(y - 70)} ${n(W * 0.33)},${n(y + 30)} ${n(W * 0.5)},${n(y - 20)} C ${n(W * 0.66)},${n(y - 70)} ${n(W * 0.84)},${n(y + 30)} ${W},${n(y - 10)}`;
    back = `M0,${n(y + 26)} C ${n(W * 0.16)},${n(y - 40)} ${n(W * 0.33)},${n(y + 56)} ${n(W * 0.5)},${n(y + 6)} C ${n(W * 0.66)},${n(y - 40)} ${n(W * 0.84)},${n(y + 56)} ${W},${n(y + 16)}`;
  } else if (style === 3) {
    const y = baseY + 30;
    top = `M0,${n(y)} Q ${n(W * 0.5)},${n(baseY - 110)} ${W},${n(y)}`;
    back = `M0,${n(y + 24)} Q ${n(W * 0.5)},${n(baseY - 80)} ${W},${n(y + 24)}`;
  } else if (style === 4) {
    const y = baseY;
    top = `M0,${n(y + 20)} C ${n(W * 0.4)},${n(y - 40)} ${n(W * 0.7)},${n(y - 30)} ${W},${n(y - 60)}`;
    back = `M0,${n(y + 44)} C ${n(W * 0.4)},${n(y - 12)} ${n(W * 0.7)},${n(y - 2)} ${W},${n(y - 32)}`;
  } else {
    const y = baseY + 50;
    top = `M0,${n(y)} C ${n(W * 0.3)},${n(y - 30)} ${n(W * 0.6)},${n(y + 20)} ${W},${n(y - 10)}`;
    back = `M0,${n(y + 22)} C ${n(W * 0.3)},${n(y - 8)} ${n(W * 0.6)},${n(y + 42)} ${W},${n(y + 12)}`;
  }
  return (
    `<path d="${back} L ${W},${H} L 0,${H} Z" fill="${primary}" opacity="0.28"/>` +
    `<path d="${top} L ${W},${H} L 0,${H} Z" fill="url(#wg)"/>`
  );
}

// Motivo decorativo: posicao (canto direito / esquerdo / espalhado) x 12 familias.
function accentMotif(r: R, W: number, H: number, accent: string): string {
  const anchor = rint(r, 0, 2); // 0=dir, 1=esq, 2=espalhado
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
  const accentSvg = accentMotif(r, W, H, accent);
  const bottomSvg = bottomBand(r, W, H, primary);
  return (
    `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;z-index:0">` +
    `<defs><linearGradient id="wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="${primary}"/></linearGradient></defs>` +
    accentSvg +
    bottomSvg +
    `</svg>`
  );
}

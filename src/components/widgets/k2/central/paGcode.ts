// Gerado a partir do calibra.html do k2-improvements (porte literal: o g-code sai
// byte a byte igual ao da pagina; o paGcode.spec.ts confere por hash).

const PA_SEG: Record<string, number[]> = { a: [0, 1, 1, 1], b: [1, 1, 1, 0.5], c: [1, 0.5, 1, 0], d: [0, 0, 1, 0], e: [0, 0.5, 0, 0], f: [0, 1, 0, 0.5], g: [0, 0.5, 1, 0.5] }
const PA_GLIFO: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }
export type PadraoOpts = { ini: number, passo: number, n: number, vel: number, accel: number, flow: number, cx: number, cy: number, marca?: number | null }
export type ValOpts = { n: number, noz: number, bed: number, mat: string, placa: string, ini: number, passo: number, cnt: number, vel: number, accel: number, flow: number, marca: number, paAntes: number }

function paNumero (txt: string, nx: number, ny: number, EPM: number) {
  const GW = 2.0; const GH = 3.0; const GAP = 0.9; const g: string[] = []
  let x = nx
  for (const ch of txt) {
    if (ch === '.') {
      g.push('G1 E-0.4 F2400', 'G0 X' + x.toFixed(2) + ' Y' + ny.toFixed(2) + ' F12000', 'G1 E0.4 F2400')
      g.push('G1 X' + (x + 0.7).toFixed(2) + ' Y' + ny.toFixed(2) + ' E' + (0.7 * EPM).toFixed(4) + ' F600')
      x += 1.3 + GAP; continue
    }
    for (const s of (PA_GLIFO[ch] || '')) {
      const c = PA_SEG[s]
      const x1 = x + c[0] * GW; const y1 = ny + c[1] * GH; const x2 = x + c[2] * GW; const y2 = ny + c[3] * GH
      g.push('G1 E-0.4 F2400', 'G0 X' + x1.toFixed(2) + ' Y' + y1.toFixed(2) + ' F12000', 'G1 E0.4 F2400')
      g.push('G1 X' + x2.toFixed(2) + ' Y' + y2.toFixed(2) + ' E' + (Math.hypot(x2 - x1, y2 - y1) * EPM).toFixed(4) + ' F600')
    }
    x += GW + GAP
  }
  return g
}
function paLinhaGcode (o: { z: number, ini: number, passo: number, n: number }) {
  const EPM = 0.05679   // = E1.13573/20mm do Creality (linha ~0.68 x 0.2mm)
  const n = o.n; const y0 = 85.75; const dy = 3.5; const z = o.z
  const xa = 125; const xb = 145; const xc = 185; const xd = 205   // lento 20 / rapido 40 / lento 20
  const g = ['G90', 'G21', 'M83', 'M106 S0']
  g.push('G1 Z' + z.toFixed(2) + ' F600')
  g.push('G1 X' + xa + ' Y' + (y0 - 4).toFixed(2) + ' F27000')                 // prime
  g.push('G1 X' + xd + ' Y' + (y0 - 4).toFixed(2) + ' E' + ((xd - xa) * EPM).toFixed(4) + ' F1000')
  for (let i = 0; i < n; i++) {
    const pa = o.ini + i * o.passo; const y = +(y0 + i * dy).toFixed(2)
    g.push('SET_PRESSURE_ADVANCE ADVANCE=' + pa.toFixed(4))
    g.push('G1 E-1.2 F2400', 'G1 X' + xa + ' Y' + y + ' F27000', 'G1 E1.2 F2400')
    g.push('G1 X' + xb + ' Y' + y + ' E' + ((xb - xa) * EPM).toFixed(4) + ' F600')
    g.push('G1 X' + xc + ' Y' + y + ' E' + ((xc - xb) * EPM).toFixed(4) + ' F6000')
    g.push('G1 X' + xd + ' Y' + y + ' E' + ((xd - xc) * EPM).toFixed(4) + ' F600')
    if (i % 5 === 0 || i === n - 1) g.push(...paNumero(pa.toFixed(3), xd + 4, y - 1.5, EPM))
  }
  g.push('G1 E-1.2 F2400', 'G1 Z' + (z + 5).toFixed(2) + ' F600')
  return g.join('\n')
}
function paValFaixa (c: number) { return { ini: Math.max(0, Math.round((c - 0.012) * 1000) / 1000), passo: 0.002, n: 13 } }

// Padrao de PA do Orca (porte fiel de CalibPressureAdvancePattern::generate_custom_gcodes, libslic3r/calib.cpp):
// moldura + aba com os numeros + chevrons (3 paredes) que se repetem nas 4 camadas, um PA por chevron.
// Na mesma placa, a esquerda: o metodo de LINHAS do Orca (CalibPressureAdvanceLine::print_pa_lines), com a faixa
// padrao dele (0 a 0,1 de 0,002 em 0,002 = 51 linhas).
// o = {ini, passo, n, vel (mm/s), accel, flow, cx, cy, marca (PA medido)}; devolve {gcode, bbox, flowVal, ...}.
// Largura/altura seguem a "SuggestedConfigCalibPAPattern" do Orca (linha 112,5%, 1a camada 140% do bico).
function paPadraoGcode (o: PadraoOpts) {
  const R = (d: number) => d * Math.PI / 180; const fx = (v: number) => v.toFixed(3)
  const WALLS = 3; const SIDE = 30; const ANG = 90; const PSP = 2; const PADH = 1; const PADV = 1; const NL = 4; const DLEN = 2; const DGAP = 1; const MAXN = 5; const ENC = 1 / 3
  const NOZ = 0.4; const lw = NOZ * 1.125; const lw1 = NOZ * 1.4; const h = 0.2; const h1 = 0.2; const FD = 1.75; const RETR = 0.9; const ZHOP = 0.4
  const V1 = 30; const FTRAV = 20000; const n = o.n; const pa = (j: number) => o.ini + j * o.passo
  const spc = (w: number, hh: number) => w - hh * (1 - Math.PI / 4)
  const lsp = spc(lw, h); const lsp1 = spc(lw1, h1); const lspa = lsp / Math.sin(R(ANG) / 2)
  const epm = (w: number, hh: number) => hh * spc(w, hh) * o.flow / (Math.PI * (FD / 2) ** 2)
  const num = (v: number, p?: number) => String(Number(p ? v.toPrecision(v >= 1000 ? p : p - 1) : v.toPrecision(6)))   // std::ostream com setprecision
  let maxLen = num(o.accel).length
  for (let j = 0; j < n; j += 2) maxLen = Math.max(maxLen, num(pa(j)).length)
  maxLen = Math.min(maxLen, MAXN)
  const numH = maxLen * DLEN + (maxLen - 1) * DGAP; const shift = (WALLS - 1) * lsp1 + lw1 + PADH
  const sizeX = n * ((WALLS - 1) * lspa) + (n - 1) * (PSP + lw) + Math.cos(R(ANG) / 2) * SIDE + lsp1 * WALLS
  const printX = sizeX + shift; const frameY = Math.sin(R(ANG) / 2) * SIDE * 2
  const sizeY = frameY + numH + PADV * 2 + lw1
  const LLW = NOZ * 1.5; const SPY = 3.5; const SHORT = 20; const LONG = 40; const GAP = 8             // linhas
  const LN = 51; const lpa = (i: number) => i * 0.002                                           // faixa padrao do Orca: 0 a 0,1
  const lineW = SHORT * 2 + LONG + LLW + 24; const lineH = (LN + 1) * SPY
  const fast = Math.floor(Math.min(o.vel, 15 / (h1 * spc(LLW, h1))))             // teto: 15 mm3/s
  const slow = Math.max(10, fast / 10)
  const lx = o.cx - (lineW + GAP + printX) / 2; const ly = o.cy - lineH / 2 + SPY
  const sx = lx + lineW + GAP; const sy = o.cy - sizeY / 2
  const glyphLen = lw + 2 * DLEN
  const glyphX = (j: number) => sx + shift + j * (WALLS - 1) * lspa + j * lw + j * PSP + WALLS * lspa / 2 - glyphLen / 2
  const flowVal = o.vel * h * spc(lw, h) * o.flow

  const g: string[] = []; let last = [0, 0]
  const toZ = (z: number) => g.push('G1 Z' + z.toFixed(3) + ' F1200')
  const moveTo = (x: number, y: number, z: number, lh: number) => {                        // retrai, (z-hop), viaja, desce, desretrai
    g.push('G1 E-' + RETR + ' F2400')
    if (z > 1e-9 && lh >= 0) { toZ(z); g.push('G0 X' + fx(x) + ' Y' + fx(y) + ' F' + FTRAV); toZ(lh) } else g.push('G0 X' + fx(x) + ' Y' + fx(y) + ' F' + FTRAV)
    g.push('G1 E' + RETR + ' F2400')
    last = [x, y]
  }
  const ext = (x: number, y: number, de: number, f: number) => g.push('G1 X' + fx(x) + ' Y' + fx(y) + ' E' + de.toFixed(5) + ' F' + f)
  const drawLine = (x: number, y: number, w: number, hh: number, f: number) => { ext(x, y, epm(w, hh) * Math.hypot(x - last[0], y - last[1]), f); last = [x, y] }

  // Digito de 2x4 mm. ltr=false: Bottom_To_Top (o do padrao, texto cresce em +Y); ltr=true: Left_To_Right (linhas).
  const digit = (x0: number, y0: number, c: string, e: number, ltr: boolean, F: number) => {
    const L = DLEN; const gap = (ltr ? NOZ : lw) / 2; const dE = e * L; const ex = (p: number[], k: number) => ext(p[0], p[1], k, F); const mv = (p: number[]) => moveTo(p[0], p[1], 0, -1)
    const P = (u: number, v: number) => ltr ? [x0 + v, y0 - u] : [x0 + u, y0 + v]
    const p0 = P(0, 0); const p05 = P(0, L / 2); const p1 = P(0, L); const p2 = P(L, L); const p3 = P(L, 0); const p4 = P(2 * L, 0); const p45 = P(2 * L, L / 2); const p5 = P(2 * L, L)
    const gp03 = P(gap, 0); const gp23 = ltr ? [x0 + L - gap, y0 - L] : [x0 + L, y0 + L + gap]
    switch (c) {
      case '0': mv(p0); ex(p1, dE); ex(p5, 2 * dE); ex(p4, dE); ex(gp03, 2 * dE); break
      case '1': mv(p05); ex(p45, 2 * dE); break
      case '2': mv(p0); ex(p1, dE); ex(p2, dE); ex(p3, dE); ex(p4, dE); ex(p5, dE); break
      case '3': mv(p0); ex(p1, dE); ex(p5, 2 * dE); ex(p4, dE); mv(gp23); ex(p3, dE); break
      case '4': mv(p0); ex(p3, dE); ex(p2, dE); mv(p1); ex(p5, 2 * dE); break
      case '5': mv(p1); ex(p0, dE); ex(p3, dE); ex(p2, dE); ex(p5, dE); ex(p4, dE); break
      case '6': mv(p1); ex(p0, dE); ex(p4, 2 * dE); ex(p5, dE); ex(p2, dE); ex(p3, dE); break
      case '7': mv(p0); ex(p1, dE); ex(p5, 2 * dE); break
      case '8': mv(p2); ex(p3, dE); ex(p4, dE); ex(p5, dE); ex(p1, 2 * dE); ex(p0, dE); ex(p3, dE); break
      case '9': mv(p5); ex(p1, 2 * dE); ex(p0, dE); ex(p3, dE); ex(p2, dE); break
      case '.': mv(p45); ex(P(1.5 * L, L / 2), dE); break
    }
  }
  const number = (x0: number, y0: number, v: number, nlen: number) => {
    const s = num(v, nlen); const e = epm(lw, h)
    for (let i = 0; i < s.length && i < nlen; i++) digit(x0, y0 + i * (DLEN + DGAP), s[i], e, false, V1 * 60)
  }

  // Caixa com perimetros concentricos (+ preenchimento diagonal de 45 graus quando a.filled).
  const box = (minx: number, miny: number, bx: number, by: number, a: { lw: number, hh: number, F: number, per: number, filled: boolean }) => {
    let x = minx; let y = miny; const maxx = minx + bx; const maxy = miny + by; const s45r = Math.sin(R(45))
    const sp = spc(a.lw, a.hh); const F = a.F
    const maxP = Math.trunc(Math.min(Math.floor(bx * s45r) / (sp / s45r), Math.floor(by * s45r) / (sp / s45r)))
    const per = Math.min(a.per, maxP)
    moveTo(minx, miny, 0, -1)
    for (let i = 0; i < per; i++) {
      if (i !== 0) { x += sp; y += sp; moveTo(x, y, 0, -1) }
      y += by - i * sp * 2; drawLine(x, y, a.lw, a.hh, F)
      x += bx - i * sp * 2; drawLine(x, y, a.lw, a.hh, F)
      y -= by - i * sp * 2; drawLine(x, y, a.lw, a.hh, F)
      x -= bx - i * sp * 2; drawLine(x, y, a.lw, a.hh, F)
    }
    if (!a.filled) return
    const s45 = sp / s45r; const bm = sp * (per - 1) + a.lw * (1 - ENC)
    const xmin = minx + bm; const xmax = maxx - bm; const ymin = miny + bm; const ymax = maxy - bm
    const xc = Math.floor((xmax - xmin) / s45); const yc = Math.floor((ymax - ymin) / s45)
    let xr = (xmax - xmin) % s45; let yr = (ymax - ymin) % s45
    x = xmin; y = ymin; moveTo(x, y, 0, -1)
    const tot = xc + yc + (xr + yr >= s45 ? 1 : 0)
    for (let i = 0; i < tot; i++) {
      if (i < Math.min(xc, yc)) {
        if (i % 2 === 0) { x += s45; y = ymin; moveTo(x, y, 0, -1); y += x - xmin; x = xmin; drawLine(x, y, a.lw, a.hh, F) } else { y += s45; x = xmin; moveTo(x, y, 0, -1); x += y - ymin; y = ymin; drawLine(x, y, a.lw, a.hh, F) }
      } else if (i < Math.max(xc, yc)) {
        if (xc > yc) {
          if (i % 2 === 0) { x += s45; y = ymin; moveTo(x, y, 0, -1); x -= ymax - ymin; y = ymax; drawLine(x, y, a.lw, a.hh, F) } else {
            if (i === yc) { x += s45 - yr; yr = 0 } else x += s45
            y = ymax; moveTo(x, y, 0, -1); x += ymax - ymin; y = ymin; drawLine(x, y, a.lw, a.hh, F)
          }
        } else {
          if (i % 2 === 0) {
            x = xmax; if (i === xc) { y += s45 - xr; xr = 0 } else y += s45
            moveTo(x, y, 0, -1); x = xmin; y += xmax - xmin; drawLine(x, y, a.lw, a.hh, F)
          } else { x = xmin; y += s45; moveTo(x, y, 0, -1); x = xmax; y -= xmax - xmin; drawLine(x, y, a.lw, a.hh, F) }
        }
      } else if (i % 2 === 0) {
        x = xmax; if (i === xc) y += s45 - xr; else y += s45
        moveTo(x, y, 0, -1); x -= ymax - y; y = ymax; drawLine(x, y, a.lw, a.hh, F)
      } else {
        if (i === yc) x += s45 - yr; else x += s45
        y = ymax; moveTo(x, y, 0, -1); y -= xmax - x; x = xmax; drawLine(x, y, a.lw, a.hh, F)
      }
    }
  }

  const setPA = (v: number) => g.push('SET_PRESSURE_ADVANCE ADVANCE=' + v.toFixed(4))
  // Seta cheia que marca o valor medido pelo bico (o.marca): ponta em (x,y), corpo para (ux,uy); 1 camada.
  const seta = (x: number, y: number, ux: number, uy: number, F: number) => {
    const w = NOZ * 1.5; const sp = spc(w, h1); const L = 6; const B = 2.2
    for (let k = -3; k <= 3; k++) {
      const off = k * sp; const len = L * (1 - Math.abs(off) / B)
      moveTo(x + ux * L - uy * off, y + uy * L + ux * off, 0, -1)
      drawLine(x + ux * (L - len) - uy * off, y + uy * (L - len) + ux * off, w, h1, F)
    }
  }
  // ---- linhas: lento 20 mm, rapido 40 mm, lento 20 mm; uma linha por PA, numeros a cada duas ----
  const eL = epm(LLW, h1); const Fs = Math.round(slow * 60); const Fq = Math.round(fast * 60)
  const x1 = lx + SHORT; const x2 = x1 + LONG; const x3 = x2 + SHORT; const yTop = ly + LN * SPY
  g.push('; linhas de PA (porte do OrcaSlicer calib.cpp)', ';LAYER_CHANGE', ';Z:' + h1.toFixed(2), 'M204 S' + o.accel)
  setPA(0)
  moveTo(lx, yTop, 0, -1)
  toZ(h1)
  ext(lx, ly, eL * SPY * LN * 1.2, Fs)                        // ancora esquerda
  for (let i = 0; i < LN; i++) {
    const y = ly + i * SPY
    setPA(lpa(i))
    moveTo(lx, y, 0, -1)
    ext(x1, y, eL * SHORT, Fs); ext(x2, y, eL * LONG, Fq); ext(x3, y, eL * SHORT, Fs)
    if (i === 0) { setPA(0); ext(x3, yTop, eL * SPY * LN * 1.2, Fs) }   // ancora direita
  }
  setPA(0)
  const bx0 = x3 + LLW
  box(bx0, ly - SPY, (DLEN + DGAP) * 8, (LN + 1) * SPY, { filled: true, per: 2, hh: h1, lw: LLW, F: Fq })
  if (o.marca != null) seta(bx0 + (DLEN + DGAP) * 8, ly + o.marca / 0.002 * SPY, 1, 0, V1 * 60)   // ao lado dos numeros das linhas
  toZ(h1 * 2)
  for (let i = 0; i < LN; i += 2) {
    const t = num(lpa(i), MAXN)
    for (let k = 0; k < t.length && k < MAXN; k++) digit(bx0 + 3 + LLW + k * (DLEN + DGAP), ly + i * SPY + SPY / 2, t[k], epm(NOZ, h1), true, 3600)
  }
  toZ(2)                                                      // sobe antes de cruzar as linhas

  g.push('; start pressure advance pattern (porte do OrcaSlicer calib.cpp)')
  moveTo(sx, sy, 0, -1)
  toZ(h1)
  setPA(pa(0))
  const a1 = { filled: false, per: WALLS, hh: h1, lw: lw1, F: V1 * 60 }
  box(sx, sy, printX, frameY, a1)
  box(sx, sy + frameY + lsp1, printX, numH + lsp1 + PADV * 2, Object.assign({}, a1, { filled: true }))
  // no padrao a seta fica embaixo da moldura, apontando para o chevron do valor medido
  if (o.marca != null) seta(sx + shift + (o.marca - o.ini) / o.passo * ((WALLS - 1) * lspa + PSP + lw) + lspa, sy, 0, -1, V1 * 60)

  const vF = o.vel * 60
  for (let i = 0; i < NL; i++) {
    const lz = h1 + i * h; const hop = lz + ZHOP
    g.push(';LAYER_CHANGE', ';Z:' + lz.toFixed(2))
    if (i > 0) toZ(lz)
    if (i === 1) {
      g.push('M106 S255', 'M204 S' + o.accel)
      setPA(pa(0))
      const ny = sy + frameY + PADV + lw
      for (let j = 0; j < n; j += 2) number(glyphX(j), ny, pa(j), maxLen)
      number(glyphX(n + 2), ny, flowVal, maxLen)
      number(glyphX(n + 4), ny, o.accel, maxLen)
    }
    let tx = sx + shift; let ty = sy; let side = SIDE
    if (i === 0) {
      const shrink = (lsp1 * (WALLS - 1) + lw1 * (1 - ENC)) / Math.sin(R(ANG) / 2)
      side = SIDE - shrink; tx += shrink * Math.sin(R(90) - R(ANG) / 2); ty += lsp1 * (WALLS - 1) + lw1 * (1 - ENC)
    } else {   // linha de truque (um pouco mais lenta) para o firmware reaplicar aceleracao e fluxo
      g.push('M204 S' + Math.max(1, o.accel - 1))
      moveTo(sx, sy, hop, lz)
      drawLine(sx, sy + frameY, lw, h, Math.max(1, o.vel - 1) * 60)
      g.push('M204 S' + o.accel)
    }
    const ix = tx; const iy = ty
    moveTo(tx, ty, hop, lz)
    for (let j = 0; j < n; j++) {
      setPA(pa(j))
      for (let k = 0; k < WALLS; k++) {
        const f = i === 0 ? V1 * 60 : vF; const hh = i === 0 ? h1 : h
        tx += Math.cos(R(ANG) / 2) * side; ty += Math.sin(R(ANG) / 2) * side; drawLine(tx, ty, lw, hh, f)
        tx -= Math.cos(R(ANG) / 2) * side; ty += Math.sin(R(ANG) / 2) * side; drawLine(tx, ty, lw, hh, f)
        ty = iy
        if (k !== WALLS - 1) { tx += lspa; moveTo(tx, ty, hop, lz) } else if (j !== n - 1) { tx += PSP + lw; moveTo(tx, ty, hop, lz) } else if (i !== NL - 1) { tx = ix; moveTo(tx, ty, hop, lz) }
      }
    }
  }
  setPA(pa(0))
  g.push('G1 E-' + RETR + ' F2400', 'G1 Z' + (h1 + (NL - 1) * h + 5).toFixed(2) + ' F600', 'M106 S0', '; end pressure advance pattern')
  return {
    gcode: g.join('\n'),
    flowVal,
    sizeX: printX,
    sizeY,
    fast,
    slow,
    bbox: { minx: lx - 1, miny: Math.min(ly - SPY, sy) - 1, maxx: sx + printX + 1, maxy: Math.max(ly - SPY + lineH, sy + sizeY) + 1 }
  }
}
const PAV_INICIO = [
  'M73 P0 R32',
  'M106 S0',
  'M106 P2 S0',
  ';TYPE:Custom',
  '; HEADER_BLOCK_START',
  '; generated by Creality_Print V7.3.0.6157 on 2026-12-9 at 2:36:58',
  '; total layer number: 10',
  '; HEADER_BLOCK_END',
  '; SET PRINT AREA MIN AND MAX COORDINATES TO ENABLE ADAPTIVE PROBING',
  '; MINX = @MINX@',
  '; MINY = @MINY@',
  '; MAXX = @MAXX@',
  '; MAXY = @MAXY@',
  '; ===== OrcaSlicer - K2 Plus + CFS + k2-improvements (KAMP adaptativo) =====',
  '; Perfil KAMP: mesh adaptativo (ADAPTIVE=1), z_offset 0 e sem arcos',
  '; G2/G3 na limpeza (key586). Porte fiel do G-code inicial do Creality Print. O cabecalho',
  '; declara Creality_Print V7.3.0.6157 de proposito: o firmware da K2 recusa arquivos sem',
  '; ele (atualize a versao se o Creality Print mudar). Diferencas: o Orca nao tem',
  '; multicolor_method -> o ritual de carga do CFS roda sempre (imprimindo pelo CFS);',
  '; purga inicial de 270 mm (3x90, via K2_FLUSH) - o fatiador nao sabe a cor que sobrou no bico.',
  '; Requisitos: Processo -> Outros -> "Etiquetar objetos" LIGADO;',
  ';             Impressora -> Geral -> "Usar distancias E relativas" LIGADO.',
  '; PLACAS NOMEADAS: adicione PLATE=<nome> no fim da linha do START_PRINT.',
  '; CAMARA: o Orca, com "Ativar controle de temperatura da camara" ligado e camara > 0,',
  '; insere sozinho um M191 (ESPERA a camara chegar) ANTES deste G-code - com PLA a 35 C',
  '; isso travou o inicio por minutos. Ele so faz isso se este G-code NAO tiver uma linha',
  '; que comece com M141/M191 (GCode.cpp: custom_gcode_sets_temperature). A linha abaixo',
  '; desliga esse automatismo; quem cuida da camara e o START_PRINT (so espera acima de 40 C).',
  'M141 S0',
  '@START@',
  '',
  'M83',
  'M8200 P S@N@',
  'M220 S100',
  'G0 Y200 F12000',
  'G0 X10',
  'SET_VELOCITY_LIMIT ACCEL=5000 ACCEL_TO_DECEL=25000',
  'G0 F30000',
  '',
  'M8200 C S0',
  'SET_VELOCITY_LIMIT ACCEL=5000 ACCEL_TO_DECEL=5000',
  'G0 Y345 F18000',
  'G0 X139',
  'G0 Y378',
  'G0 X133',
  'M8200 R',
  'M104 S@TH@',
  'M8200 L I@N@',
  'M106 S0',
  'M106 P2 S0',
  'T@N@',
  '',
  '; FLUSH_START',
  '; Purga inicial LONGA (a cor que sobrou no bico do print anterior e desconhecida pro',
  '; fatiador): 270 mm = 3 blocos de 90, como o original da Creality. K2_FLUSH (start_print.cfg)',
  '; faz fan + pausa + limpeza no batedor entre blocos. Mais/menos: mude o TOTAL.',
  'K2_FLUSH TOTAL=270 OLD_F=249.449 NEW_F=249.449 T_NEW=@NOZ@ T_HIGH=@TH@ RET=2',
  '; FLUSH_END',
  '',
  '; WIPE (arcos G2/G3 trocados por octogonos - key586)',
  'SET_VELOCITY_LIMIT ACCEL=5000 ACCEL_TO_DECEL=5000',
  'G0 X160 F12000',
  'G0 X135',
  'M73 P1 R32',
  '',
  'G0 X160 Y374 F12000',
  'G0 X161.17 Y376.83 F10000',
  'G0 X164 Y378',
  'G0 X166.83 Y376.83',
  'G0 X168 Y374',
  'G0 X166.83 Y371.17',
  'G0 X164 Y370',
  'G0 X161.17 Y371.17',
  'G0 X160 Y374',
  'G0 X170 Y374 F12000',
  'G0 X168.83 Y376.83 F10000',
  'G0 X166 Y378',
  'G0 X163.17 Y376.83',
  'G0 X162 Y374',
  'G0 X163.17 Y371.17',
  'G0 X166 Y370',
  'G0 X168.83 Y371.17',
  'G0 X170 Y374',
  '',
  'G0 X160 Y378 F12000',
  'G0 X133 Y378 F12000',
  'G0 X160 Y378 F12000',
  'G0 X133 Y378 F12000',
  'G0 X160 Y378 F12000',
  'G0 X133 Y378 F12000',
  '',
  'M8200 O',
  'M204 S2000',
  'M83',
  'M109 S@NOZ@',
  'LINE_PURGE',
  'G90',
  'G21',
  'M83 ; use relative distances for extrusion',
  'T@N@',
  'M104 S@NOZ@ ; set nozzle temperature',
  ';filament start gcode',
  ' ',
  'M104 S@NOZ@',
  'M106 S0',
  'M106 P2 S0'
].join('\n')

// Arquivo do job: o mesmo bloco inicial do Orca (START_PRINT ADAPTIVE=1, purga, LINE_PURGE) + o padrao de PA do Orca
// (paPadraoGcode) + descarga no fim. Vai pra tela da impressora como qualquer impressao (upload com print=true).
function paValArquivo (o: ValOpts) {   // o = {n, noz, bed, mat, placa, ini, passo, cnt, vel, accel, flow, paAntes}
  const pad = paPadraoGcode({ ini: o.ini, passo: o.passo, n: o.cnt, vel: o.vel, accel: o.accel, flow: o.flow, marca: o.marca, cx: 175, cy: 175 })
  const A = { minx: Math.floor(pad.bbox.minx), miny: Math.floor(pad.bbox.miny), maxx: Math.ceil(pad.bbox.maxx), maxy: Math.ceil(pad.bbox.maxy) }
  return k2Arquivo(o, 'Validar PA', 'pa_valida_id_0_copy_0', A, [
    ';LAYER_CHANGE', ';Z:0.2', ';HEIGHT:0.2', 'G92 E0',
    'SET_VELOCITY_LIMIT ACCEL=5000 ACCEL_TO_DECEL=5000 MINIMUM_CRUISE_RATIO=0 SQUARE_CORNER_VELOCITY=10',
    'EXCLUDE_OBJECT_START NAME=pa_valida_id_0_copy_0',
    'G90', 'M83', 'G1 Z0.6 F30000',
    pad.gcode,
    'EXCLUDE_OBJECT_END NAME=pa_valida_id_0_copy_0',
    'SET_PRESSURE_ADVANCE ADVANCE=' + o.paAntes.toFixed(4)
  ])
}

// Envelope de um job gerado pela Central: cabecalho que o firmware aceita, o mesmo bloco
// inicial do Orca (START_PRINT ADAPTIVE=1, purga, LINE_PURGE), o corpo e a descarga.
export function k2Arquivo (
  o: { n: number, noz: number, bed: number, mat: string, placa: string, accel: number },
  titulo: string, nome: string, A: { minx: number, miny: number, maxx: number, maxy: number }, corpo: string[]
) {
  const start = 'START_PRINT EXTRUDER_TEMP=' + o.noz + ' BED_TEMP=' + o.bed + ' CHAMBER_TEMP=0 MATERIAL=' + o.mat + ' CURR_BED_TYPE="' + o.placa + '" ADAPTIVE=1'
  const inicio = PAV_INICIO.replace(/@MINX@/g, String(A.minx)).replace(/@MINY@/g, String(A.miny)).replace(/@MAXX@/g, String(A.maxx)).replace(/@MAXY@/g, String(A.maxy))
    .replace(/@START@/g, start).replace(/@TH@/g, String(o.noz + 10)).replace(/@NOZ@/g, String(o.noz)).replace(/@N@/g, String(o.n))
  return [
    '; HEADER_BLOCK_START', '; generated by OrcaSlicer 2.6.0-dev (Central K2 - ' + titulo + ')', '; total layer number: 4',
    '; max_z_height: 0.80', '; filament: ' + (o.n + 1), '; HEADER_BLOCK_END', '',
    '; EXECUTABLE_BLOCK_START',
    'EXCLUDE_OBJECT_DEFINE NAME=' + nome + ' CENTER=' + ((A.minx + A.maxx) / 2) + ',' + ((A.miny + A.maxy) / 2) + ' POLYGON=[[' + A.minx + ',' + A.miny + '],[' + A.maxx + ',' + A.miny + '],[' + A.maxx + ',' + A.maxy + '],[' + A.minx + ',' + A.maxy + '],[' + A.minx + ',' + A.miny + ']]',
    inicio,
    ...corpo,
    'M106 S0', 'M106 P2 S0', ';TYPE:Custom',
    '; DESCARGA: volta a calha e retrai o filamento pro CFS (DXC2_END_UNLOAD, como no card 7)',
    'SET_GCODE_VARIABLE MACRO=DXC2_END_UNLOAD VARIABLE=attempts VALUE=0', 'DXC2_END_UNLOAD',
    '; filament end gcode', 'END_PRINT', 'M73 P100 R0', '; EXECUTABLE_BLOCK_END', '',
    '; CONFIG_BLOCK_START', '; filament_type = ' + o.mat, '; nozzle_temperature = ' + o.noz,
    '; first_layer_temperature = ' + o.noz, '; first_layer_bed_temperature = ' + o.bed, '; curr_bed_type = ' + o.placa,
    '; layer_height = 0.2', '; first_layer_height = 0.200', '; wall_loops = 3', '; outer_wall_acceleration = ' + o.accel, '; bed_shape = 0x0,350x0,350x350,0x350', '; CONFIG_BLOCK_END', ''
  ].join('\n')
}

export { paLinhaGcode, paValFaixa, paPadraoGcode, paValArquivo }

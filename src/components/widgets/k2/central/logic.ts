// Logica pura da aba Nivelamento da Central (porte do calibra.html do
// k2-improvements). Sem Vue nem rede: tudo aqui e testado em logic.spec.ts.
// Os scripts G-code sao IDENTICOS aos da pagina antiga; nao mude um sem o outro.

export const CANTOS = ['screw1', 'screw2', 'screw3', 'screw4'] as const
export type Canto = typeof CANTOS[number]

export type ScrewResult = {
  z?: number,
  sign?: string,
  adjust?: string,
  adjust_raw?: string,
  is_base?: boolean,
  delta?: number,
  spread?: number
}
export type ScrewResults = Record<string, ScrewResult>

// ---------- Veredito dos parafusos (bloco NIVEL-REGRA do calibra.html) ----------
// Regra UNICA, a mesma do screws_tilt_adjust.py (_acao_pt) e do macro
// _RELATORIO_PARAFUSOS. Entrada "VV:MM" (voltas:minutos, 1 min = 6 graus).
// <=3 min = OK; 4-5 = no limite, NAO gire; >=6 = girar.
export function nivelVeredito (raw: string): 'ok' | 'limite' | 'girar' {
  const [v, m] = String(raw).split(':').map(Number)
  const t = v * 60 + m
  return t <= 3 ? 'ok' : t <= 5 ? 'limite' : 'girar'
}

// diferenca z_base - z_canto (mm) -> "VV:MM": voltas = |diff| / 0.7 (passo do M4).
export function nivelRawDeDiff (diff: number): string {
  const adj = Math.abs(diff) < 0.001 ? 0 : Math.abs(diff) / 0.7
  let volt = Math.trunc(adj)
  let min = Math.round((adj - volt) * 60)
  if (min === 60) { volt++; min = 0 }
  return String(volt).padStart(2, '0') + ':' + String(min).padStart(2, '0')
}

// "VV:MM" -> {voltas, graus} (o texto sai do i18n)
export function graus (adjust: string) {
  const [v, m] = adjust.split(':').map(Number)
  return { voltas: v, graus: m * 6 }
}

// mostrador do knob (SVG identico ao da pagina antiga)
export function gaugeSVG (g: number, horario: boolean, cor: string): string {
  const arcDeg = g >= 360 ? (g % 360 || 359.9) : g
  const th = Math.min(arcDeg, 359.9) * Math.PI / 180
  const ex = 50 + (horario ? 1 : -1) * 36 * Math.sin(th)
  const ey = 50 - 36 * Math.cos(th)
  const large = arcDeg > 180 ? 1 : 0
  const sweep = horario ? 1 : 0
  let ticks = ''
  for (let a = 0; a < 360; a += 30) {
    const r = a * Math.PI / 180
    ticks += '<line x1="' + (50 + 40 * Math.sin(r)).toFixed(1) + '" y1="' + (50 - 40 * Math.cos(r)).toFixed(1) +
      '" x2="' + (50 + 46 * Math.sin(r)).toFixed(1) + '" y2="' + (50 - 46 * Math.cos(r)).toFixed(1) +
      '" stroke="' + (a === 0 ? '#eceff1' : '#3c4654') + '" stroke-width="' + (a === 0 ? 3.5 : 2) + '"/>'
  }
  const ang = (horario ? 1 : -1) * Math.min(arcDeg, 359.9)
  const rotSeta = horario ? 90 : -90
  const rotulo = g >= 360 ? Math.floor(g / 360) + 'v+' + Math.round(g % 360) + '°' : Math.round(g) + '°'
  return '<svg class="k2c-gauge" viewBox="0 0 100 100">' +
    '<circle cx="50" cy="50" r="47" fill="#171a21" stroke="#2b313c" stroke-width="2"/>' +
    '<circle cx="50" cy="50" r="43" fill="none" stroke="' + cor + '" stroke-width="2" stroke-dasharray="3 8" opacity="0.65" class="k2c-spin ' + (horario ? 'cw' : 'ccw') + '"/>' + ticks +
    '<path d="M 50 14 A 36 36 0 ' + large + ' ' + sweep + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1) +
    '" fill="none" stroke="' + cor + '" stroke-width="7" stroke-linecap="round"/>' +
    '<g transform="rotate(' + ang.toFixed(1) + ' 50 50)"><polygon points="50,5 44.5,14 55.5,14" fill="' + cor +
    '" transform="rotate(' + rotSeta + ' 50 10)"/></g>' +
    '<text x="50" y="57" text-anchor="middle" font-size="21" font-weight="800" fill="#eceff1">' + rotulo + '</text></svg>'
}

// ---------- Medicao robusta (multi-passe) ----------
export type Agregado = {
  n: number,
  base: Canto,
  em: number,
  [k: string]: { diff: number, spread: number } | number | string
}

export function mediana (a: number[]) {
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

// difs por passe: {base, difs:{screwN: z_base - z_screwN}} ou null se passe invalido
export function difsDoPasse (p: ScrewResults) {
  const kb = CANTOS.find(k => p[k] && p[k].is_base)
  if (!kb || typeof p[kb].z !== 'number') return null
  const d = { base: kb, difs: {} as Record<string, number> }
  for (const k of CANTOS) {
    const z = p[k]?.z
    if (typeof z === 'number') d.difs[k] = (p[kb].z as number) - z
  }
  return d
}

// algum canto divergiu >0,03 mm entre passes validos -> roda o desempate
export function precisaDesempate (passes: ScrewResults[]) {
  const vs = passes.map(difsDoPasse).filter(Boolean) as NonNullable<ReturnType<typeof difsDoPasse>>[]
  return CANTOS.some(k => {
    const ds = vs.map(v => v.difs[k]).filter(x => typeof x === 'number')
    return (ds.length ? Math.max(...ds) - Math.min(...ds) : 0) > 0.03
  })
}

// MEDIANA DAS DIFERENCAS por passe (nunca diferenca de medianas). null = nenhum passe valido
export function agrega (passes: ScrewResults[], em: number): Agregado | null {
  const vs = passes.map(difsDoPasse).filter(Boolean) as NonNullable<ReturnType<typeof difsDoPasse>>[]
  if (!vs.length) return null
  const agg: Agregado = { n: vs.length, base: vs[vs.length - 1].base, em }
  for (const k of CANTOS) {
    const ds = vs.map(v => v.difs[k]).filter(x => typeof x === 'number')
    if (!ds.length) continue
    agg[k] = { diff: mediana(ds), spread: Math.max(...ds) - Math.min(...ds) }
  }
  return agg
}

export function aggCanto (agg: Agregado, k: string) {
  const a = agg[k]
  return a && typeof a === 'object' ? a : null
}

// resultados agregados no formato do screws_tilt_adjust (sign=CW = canto abaixo da base)
export function resultadosDoAgg (agg: Agregado): ScrewResults {
  const res: ScrewResults = {}
  for (const k of CANTOS) {
    const a = aggCanto(agg, k)
    if (!a) continue
    if (k === agg.base) { res[k] = { sign: 'CW', adjust_raw: '00:00', is_base: true }; continue }
    res[k] = {
      delta: Math.abs(a.diff),
      sign: a.diff >= 0 ? 'CW' : 'CCW',
      adjust_raw: nivelRawDeDiff(a.diff),
      is_base: false,
      spread: a.spread
    }
  }
  return res
}

export type CardCanto =
  | { tipo: 'vazio' }
  | { tipo: 'base', spread?: number }
  | { tipo: 'ok' | 'limite', delta: string, spread?: number }
  | { tipo: 'girar', delta: string, spread?: number, sobe: boolean, horario: boolean, ruim: boolean, gg: number, cor: string, raw: string }

// card de um canto (mesma regra do render() da pagina antiga)
export function cardDoCanto (d: ScrewResult | undefined, zbase: number): CardCanto {
  if (!d) return { tipo: 'vazio' }
  if (d.is_base) return { tipo: 'base', spread: d.spread }
  const raw = (d.adjust_raw || d.adjust) as string
  const [v, m] = raw.split(':').map(Number)
  const tot = v * 60 + m
  const ver = nivelVeredito(raw)
  const delta = (d.delta != null ? d.delta : Math.abs((d.z as number) - zbase)).toFixed(3)
  if (ver !== 'girar') return { tipo: ver, delta, spread: d.spread }
  // A instrucao vem da MEDICAO do probe: sign=CW => canto ABAIXO da base => SUBIR.
  // Sentido FECHADO (Klipper screw_thread CW-M4): horario diminui o gap = SOBE.
  // Se o fisico contradisser, e angulo de visao: "se piorar, inverta". NAO inverter.
  const sobe = d.sign === 'CW'
  const horario = sobe
  return {
    tipo: 'girar',
    delta,
    spread: d.spread,
    sobe,
    horario,
    ruim: tot > 20,
    gg: v * 360 + m * 6,
    cor: tot > 20 ? '#e57373' : '#ffb74d',
    raw
  }
}

export function zBase (res: ScrewResults) {
  let zbase = 0
  for (const k in res) if (res[k].is_base && typeof res[k].z === 'number') zbase = res[k].z as number
  return zbase
}

// Wizard: estado dos 4 cantos a partir do agregado (mesma regra dos cards)
export function perfAvalia (agg: Agregado | null) {
  if (!agg) return null
  const cantos: { k: Canto, ok: boolean, base?: boolean, sobe?: boolean, ver?: string, raw?: string, delta?: number, vazio?: boolean }[] = []
  let todosOk = true
  for (const k of CANTOS) {
    const a = aggCanto(agg, k)
    if (!a) { todosOk = false; cantos.push({ k, ok: false, vazio: true }); continue }
    if (k === agg.base) { cantos.push({ k, ok: true, base: true }); continue }
    const diff = Math.abs(a.diff)
    const raw = nivelRawDeDiff(a.diff)
    const ver = nivelVeredito(raw)
    const ok = ver !== 'girar'
    if (!ok) todosOk = false
    cantos.push({ k, ok, sobe: a.diff >= 0, ver, raw, delta: diff })
  }
  return { todosOk, cantos }
}

// ---------- Guardas ----------
// Liberados com impressao em curso/pausada: ajuste fino de Z, gravar variaveis,
// PA, velocidade, rotation_distance, ler o mesh. Todas as linhas precisam casar.
export const LIVRE_IMPRIMINDO = /^(SET_GCODE_OFFSET|SAVE_VARIABLE|SET_PRESSURE_ADVANCE|SET_VELOCITY_LIMIT|SET_EXTRUDER_ROTATION_DISTANCE|Z_OFFSET_APPLY_PROBE|BED_MESH_OUTPUT)(\s|$)/
export const livreImprimindo = (cmd: string) =>
  String(cmd).split('\n').map(l => l.trim()).filter(Boolean).every(l => LIVRE_IMPRIMINDO.test(l))

// erro de rede/timeout: o gcode pode seguir rodando na impressora
export const ehRede = (e: { name?: string, message?: string }) =>
  /abort/i.test(e.name || '') || e.name === 'TypeError' || /timeout|abort/i.test(e.message || '') ||
  /socket/i.test(e.message || '')

// erro de Klipper reiniciando: repete o comando depois do ready (key3, nao key30..key399)
export const ehReinicio = (msg: string) => /not ready|attempting to connect|key3\b/i.test(msg)

// ---------- Comandos ----------
export const nivelaCmd = (bed: number, noz: number, tilt: 0 | 1, samples?: number) =>
  'NIVELA_PARAFUSOS BED_TEMP=' + bed + ' NOZ_TEMP=' + noz + ' TILT=' + tilt + (samples != null ? ' SAMPLES=' + samples : '')

export const ZTILT_CMD = 'BED_MESH_CLEAR\nZ_TILT_ADJUST'
// sem o RESET o KAMP mede so a area dos objetos do ultimo print
export const MESH_CAL_CMD = 'EXCLUDE_OBJECT_DEFINE RESET=1\nBED_MESH_CALIBRATE'
export const MESH_IF_NEEDED_CMD = 'MESH_IF_NEEDED BED_TEMP=60 CHAMBER_TEMP=0'

// ---------- Nivelamento Perfeito (wizard) ----------
export const MM_VOLTA_M4 = 0.7
export const SLIP_LIMIAR = 0.45

export function perfNum (voltas: number, bedIn: number, nozIn: number) {
  const n = Math.round(voltas)
  return {
    n: n >= 2 && n <= 8 ? n : 4,
    bed: Math.min(bedIn >= 0 ? bedIn : 60, 120),
    noz: Math.min(nozIn >= 0 ? nozIn : 140, 180)
  }
}

// ---------- Calibracao pela folha (base DnG-Crafts) ----------
export const PAPEL = {
  z: 0.1,
  sobe: 5,
  fim: 15,
  bed: 60,
  noz: 140,
  fb: { screw1: [45, 28], screw2: [307, 28], screw3: [307, 314], screw4: [45, 314] } as Record<string, number[]>
}
export const PAPEL_PTS = ['center', 'screw1', 'screw2', 'screw3', 'screw4'] as const
export const PAPEL_LS = 'papelterm:feitos'

export function papelNum (zIn: number, bedIn: number, nozIn: number) {
  // piso 0,02: folha 0 significaria comandar contato metal-PEI em cada ponto
  return {
    z: zIn >= 0.02 && zIn <= 0.6 ? zIn : 0.10,
    bed: bedIn >= 0 ? bedIn : 60,
    noz: nozIn >= 0 ? Math.min(nozIn, 180) : 140
  }
}

// progresso salvo: o Centro NUNCA e restaurado (referencia nova a cada Iniciar)
export function papelRestaura (txt: string | null) {
  try {
    const v = JSON.parse(txt || '[]')
    const s = new Set<string>((Array.isArray(v) ? v : []).filter((x: string) => (PAPEL_PTS as readonly string[]).includes(x)))
    s.delete('center')
    return s
  } catch {
    return new Set<string>()
  }
}

// coordenadas dos pontos: [screws_tilt_adjust] do config + centro do axis_min/max
export function papelCoords (stSettings: Record<string, unknown> | undefined, axisMin?: number[], axisMax?: number[]) {
  const c: Record<string, number[]> = {}
  const st = stSettings || {}
  for (const k in PAPEL.fb) {
    const v = st[k]
    c[k] = (Array.isArray(v) && v.length > 1) ? v as number[] : PAPEL.fb[k]
  }
  if (Array.isArray(axisMin) && Array.isArray(axisMax)) {
    c.center = [(axisMin[0] + axisMax[0]) / 2, (axisMin[1] + axisMax[1]) / 2]
  }
  if (!c.center) c.center = [176, 171] // fallback: centro aprox. da K2 Plus
  return c
}

// viagem XY na velocidade da malha (F36000); Z sobe/desce devagar (F300)
export const papelVaiScript = (c: number[], zAlvo: number) =>
  'G90\nG21\nG1 Z' + PAPEL.sobe + ' F300\nG1 X' + c[0] + ' Y' + c[1] + ' F36000\nG1 Z' + zAlvo + ' F300'

// piso duro do ajuste fino: nunca esmaga o bico na mesa
export const papelNudgeAlvo = (z: number, d: number) => Math.max(z + d, 0.02)
export const papelNudgeScript = (alvo: number) => 'G90\nG21\nG1 Z' + alvo.toFixed(3) + ' F100'
// jog: DESCER nunca passa da folha (piso = Z do Centro, ou a folha antes dele)
export const papelJogAlvo = (z: number, d: number, piso: number) => Math.max(z + d, piso)
export const papelJogScript = (alvo: number) => 'G90\nG21\nG1 Z' + alvo.toFixed(3) + ' F300'
export const papelSobeScript = (z: number) => 'G90\nG21\nG1 Z' + (z + 5).toFixed(3) + ' F600'
// TURN_OFF_HEATERS PRIMEIRO: se o G28 falhar, os aquecedores nao ficam ligados
export const PAPEL_FIM_CMD = 'TURN_OFF_HEATERS\nG90\nG21\nG1 Z' + PAPEL.fim + ' F300\nG28'
export const papelZeraCmd = (comMesh: boolean) =>
  'SET_GCODE_OFFSET Z=0 MOVE=0\n' + (comMesh ? 'BED_MESH_PROFILE LOAD=default' : 'BED_MESH_CLEAR')

// guarda de estado: um restart reativou offset ou o mesh default? -> bloqueia
export function papelEstadoMudou (off: number, mesh: string, comMesh: boolean) {
  return Math.abs(off) > 0.0005 || mesh !== (comMesh ? 'default' : '')
}

// Outro print desde o Iniciar? Em 'standby' o print_stats so foi zerado (fim -> standby,
// ou restart): nao prova outra impressao, entao pergunta em vez de abortar.
export function papelPrintMudou (sessao: string | null, agora: string): 'igual' | 'confirma' | 'aborta' {
  if (sessao === agora) return 'igual'
  return agora.startsWith('standby|') ? 'confirma' : 'aborta'
}

// ---------- Z-offset por placa + material (save_variables) ----------
export const ZC_MATS = ['PLA', 'PETG', 'ABS', 'ASA', 'TPU', 'PC', 'PA', 'default']
export const ZC_LS = 'zoffset:placa'
export const PLACA_KEY_RE = /^placa_([a-z0-9_]+)$/
export const ZC_KEY_RE = new RegExp('^zoff_(' + ZC_MATS.map(m => m.toLowerCase()).join('|') + ')_([a-z0-9_]+)$')

export const PLACA_DEFAULTS: Record<string, string> = {
  textured_pei_plate: 'PEI Texturizada (Textured PEI Plate)',
  high_temp_plate: 'PEI Lisa / Alta Temp (High Temp Plate)',
  customized_plate: 'Personalizada (Customized Plate)',
  epoxy_resin_plate: 'Resina Epóxi (Epoxy Resin Plate)',
  cool_plate: 'Fria Lisa (Cool Plate)',
  textured_cool_plate: 'Fria Texturizada (Textured Cool Plate)',
  engineering_plate: 'Engenharia (Engineering Plate)',
  cool_plate_supertack: 'Fria SuperTack (Cool Plate SuperTack)',
  textured: '— genérica texturizada —',
  smooth: '— genérica lisa —'
}

export type Vars = Record<string, unknown>

export function placaNome (labels: Record<string, string>, slug: string) {
  return labels[slug] || slug.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).replace(/\bPei\b/g, 'PEI')
}

// defaults + placas registradas pelo START_PRINT (placa_<slug> = nome real)
export function placasDeVars (vars: Vars) {
  const labels = Object.assign({}, PLACA_DEFAULTS)
  for (const pk in vars) {
    const pm = pk.match(PLACA_KEY_RE)
    const v = vars[pk]
    if (pm && typeof v === 'string' && v.trim()) labels[pm[1]] = v.trim()
  }
  return labels
}

// offset que o START_PRINT vai usar na combinacao (material -> default), ou null
export function zcSalvoDe (vars: Vars, mat: string, placa: string): number | null {
  for (const k of ['zoff_' + mat.toLowerCase() + '_' + placa, 'zoff_default_' + placa]) {
    const v = vars[k]
    if (typeof v === 'number') return v
  }
  return null
}

export function zcNome (labels: Record<string, string>, k: string) {
  const m = k.match(ZC_KEY_RE)
  return m ? m[1].toUpperCase() + ' + ' + placaNome(labels, m[2]) : k
}

export function zcChaves (vars: Vars) {
  return Object.keys(vars).filter(k => ZC_KEY_RE.test(k) && typeof vars[k] === 'number' && isFinite(vars[k] as number)).sort()
}

export function zcPlacaAtual (vars: Vars) {
  const s = vars.cur_placa
  return (typeof s === 'string' && s.trim()) ? s.trim() : null
}

// material da impressao atual -> opcao do select; {fora} se fora da lista; null sem dado
export function zcMatAtual (vars: Vars): string | { fora: string } | null {
  const m = vars.cur_mat
  if (typeof m !== 'string' || !m.trim()) return null
  const up = m.trim().toUpperCase()
  return ZC_MATS.indexOf(up) >= 0 ? up : { fora: up }
}

// valor do mesh no ponto (bilinear na mesh_matrix); null se nao der pra calcular
export function meshNoPonto (m: { mesh_matrix?: number[][], mesh_min?: number[], mesh_max?: number[] } | null | undefined, x: number, y: number) {
  const g = m?.mesh_matrix
  const a = m?.mesh_min
  const b = m?.mesh_max
  if (!g || g.length < 2 || !g[0] || g[0].length < 2 || !a || !b || !(b[0] > a[0]) || !(b[1] > a[1])) return null
  const f = (v: number, lo: number, hi: number, n: number) => Math.min(Math.max((v - lo) / (hi - lo), 0), 1) * (n - 1)
  const px = f(x, a[0], b[0], g[0].length)
  const py = f(y, a[1], b[1], g.length)
  const i = Math.min(Math.floor(px), g[0].length - 2)
  const j = Math.min(Math.floor(py), g.length - 2)
  const dx = px - i
  const dy = py - j
  return (g[j][i] * (1 - dx) + g[j][i + 1] * dx) * (1 - dy) + (g[j + 1][i] * (1 - dx) + g[j + 1][i + 1] * dx) * dy
}

// Salvar o offset com o bico a mais de 60 mm do centro (175,175 na K2 Plus) absorve o erro
// local do mesh: devolve os dados do aviso, ou null perto do centro / sem posicao.
export function longeDoCentro (pos: unknown, mesh: Parameters<typeof meshNoPonto>[0]) {
  if (!Array.isArray(pos) || !isFinite(pos[0]) || !isFinite(pos[1])) return null
  const d = Math.hypot(pos[0] - 175, pos[1] - 175)
  return d > 60 ? { d, x: pos[0] as number, y: pos[1] as number, z: meshNoPonto(mesh, pos[0], pos[1]) } : null
}

// O START_PRINT so aplica o offset da combinacao no fim do preparo: antes do 1o filamento
// extrudado o valor lido ainda e o da impressao anterior (ou 0).
export const offsetAindaNaoAplicado = (ps: { state?: string, filament_used?: number } | undefined) =>
  ps?.state === 'printing' && !(Number(ps.filament_used) > 0)

export const zcSalvarCmd = (k: string, v: number) => 'SAVE_VARIABLE VARIABLE=' + k + ' VALUE=' + v.toFixed(3)
export const zcLimparCmd = (k: string) => 'SAVE_VARIABLE VARIABLE=' + k + ' VALUE=None'
export const zcAplicarCmd = (v: number, homedZ: boolean) => 'SET_GCODE_OFFSET Z=' + v.toFixed(3) + (homedZ ? ' MOVE=1' : '')
export const zAjustaCmd = (d: number) => 'SET_GCODE_OFFSET Z_ADJUST=' + d + ' MOVE=1'

// soak: vazio = automatico (None); 0..60 min
export function soakCmd (t: string) {
  const s = t.trim()
  if (s !== '' && !(+s >= 0 && +s <= 60)) return null
  return 'SAVE_VARIABLE VARIABLE=soak_min VALUE=' + (s === '' ? 'None' : +s)
}

// so aceita um k2_vars.cfg de verdade: [Variables] + linhas "nome = valor"
export function calValida (txt: string) {
  const ls = String(txt).split(/\r?\n/).map(l => l.trim()).filter(l => l && l[0] !== '#')
  return ls[0] === '[Variables]' && ls.slice(1).every(l => /^[a-z0-9_]+\s*=\s*\S/.test(l))
}

// ---------- Assistente de Z-offset (patch de 1a camada real) ----------
export function zwPatch (n: number) {
  const dy = ((n % 5) - 2) * 10 // -20..+20 mm em passos de 10, perto do centro
  const y = 165 + dy
  const x0 = 155
  const x1 = 195
  let g = 'M83\nG90\nG1 Z3 F600\n'
  g += 'G1 X' + x0 + ' Y' + y + ' F9000\n'
  g += 'G1 Z0.2 F600\nG1 E3 F300\n'
  let yy = y
  for (let i = 0; i < 5; i++) {
    g += 'G1 X' + (i % 2 === 0 ? x1 : x0) + ' E1.5 F1200\n'
    if (i < 4) { yy += 2; g += 'G1 Y' + yy + ' E0.08 F1200\n' }
  }
  g += 'G1 E-1 F1800\nG1 Z3 F600\nG90\n'
  return g
}

// mesma preparacao do START_PRINT (mesa, soak, limpeza, Z_TILT, G28 quente, mesh, offset)
export function zwPreparo (bed: number, soak: number, offset: number, escala: number, trim: string) {
  const esc = escala < 1 || trim ? 'BED_MESH_SCALE FACTOR=' + escala + ' TRIM="' + trim + '"\n' : ''
  return 'M140 S' + bed + '\nM104 S140\nM190 S' + bed + '\n' + (soak > 0 ? 'G4 P' + soak * 60000 + '\n' : '') +
    'M109 S140\nBOX_NOZZLE_CLEAN\nM109 S140\nBED_MESH_CLEAR\nZ_TILT_ADJUST\nM109 S140\nG28 Z\nBED_MESH_CLEAR\n' +
    'EXCLUDE_OBJECT_DEFINE RESET=1\nBED_MESH_CALIBRATE\n' + esc + 'SET_GCODE_OFFSET Z=' + offset.toFixed(3) + '\n'
}

// soak so com a mesa fria: valor salvo (teto 60) ou automatico (5 min com mesa >= 80)
export function zwSoak (fria: boolean, vars: Vars, bed: number) {
  if (!fria) return 0
  return typeof vars.soak_min === 'number' ? Math.min(vars.soak_min, 60) : (bed >= 80 ? 5 : 0)
}

// TURN_OFF_HEATERS primeiro: se o Z falhar (sem home), o bico nao fica ligado
export const ZW_FIM_CMD = 'TURN_OFF_HEATERS\nG91\nG1 Z10 F600\nG90'

// ---------- SAVE_CONFIG ----------
// mesh "default" em memoria parcial (sobra de print adaptativo)?
export function meshParcial (profiles: Record<string, { mesh_params?: Record<string, number> }> | undefined, cfg: { mesh_min?: number[], mesh_max?: number[] } | undefined) {
  try {
    const m = ((profiles || {}).default || {}).mesh_params
    const c = cfg as { mesh_min: number[], mesh_max: number[] }
    return !!m && (m.min_x > c.mesh_min[0] + 1 || m.min_y > c.mesh_min[1] + 1 || m.max_x < c.mesh_max[0] - 1 || m.max_y < c.mesh_max[1] - 1)
  } catch {
    return false
  }
}

// ---------- CFS (objeto box) ----------
export const FB_SLOTS = ['A', 'B', 'C', 'D']
const FB_TIPO: Record<string, string> = {
  '000001': 'PLA', '001601': 'PLA', '002001': 'PETG', '003001': 'ABS', '004001': 'TPU', '005001': 'ASA', '006001': 'PA', '007001': 'PC'
}
const fbTipo = (cod: unknown) => (cod == null || cod === '' || cod === '-1') ? null : (FB_TIPO[String(cod)] || ('cod ' + cod))
type BoxUnit = { filament?: unknown, vender?: unknown[], material_type?: unknown[] }

// mapa TNN -> nome do material, a partir do same_material (fonte do firmware)
export function boxSameMaterial (box: Record<string, unknown>) {
  const m: Record<string, string> = {}
  const sm = box.same_material
  if (Array.isArray(sm)) {
    for (const e of sm) {
      if (!Array.isArray(e) || e.length < 4 || !Array.isArray(e[2])) continue
      const nome = String(e[3] || '').trim() || fbTipo(e[0]) || '?'
      for (const t of e[2]) m[String(t)] = nome
    }
  }
  return m
}

function boxPresente (t: BoxUnit, i: number, sm: Record<string, string>, tnn: string) {
  if (sm[tnn]) return true
  if (String((t.vender || [])[i]) === 'none') return false
  const mt = (t.material_type || [])[i]
  return mt != null && String(mt) !== '-1' && String(mt) !== ''
}

// slot carregado no bico segundo o objeto box (ou null)
export function boxAtivoTnn (box: Record<string, unknown> | undefined) {
  if (!box) return null
  const keys = Object.keys(box).filter(k => /^T[1-9]\d*$/.test(k) && box[k] && box[k] !== 'None' && typeof box[k] === 'object')
    .sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10))
  const sm = boxSameMaterial(box)
  for (let n = 0; n < keys.length; n++) {
    const bx = box[keys[n]] as BoxUnit
    let aIdx = -1
    const letra = bx.filament
    if (typeof letra === 'string' && FB_SLOTS.indexOf(letra) >= 0) aIdx = FB_SLOTS.indexOf(letra)
    else if (n === 0) {
      const bf = parseInt(String(box.filament), 10)
      if (!isNaN(bf) && bf >= 0 && bf < 4) aIdx = bf
    }
    if (aIdx >= 0 && boxPresente(bx, aIdx, sm, keys[n] + FB_SLOTS[aIdx])) return keys[n] + FB_SLOTS[aIdx]
  }
  return null
}

// material do slot carregado no T1 (box.T1.filament + same_material) -> opcao ZC_MATS
export function boxMaterialZc (box: Record<string, unknown> | undefined) {
  if (!box || !box.T1 || box.T1 === 'None' || typeof box.T1 !== 'object') return null
  const letra = String((box.T1 as BoxUnit).filament || '').trim().toUpperCase()
  const nome = (boxSameMaterial(box)['T1' + letra] || '').toUpperCase()
  return ZC_MATS.find(m => m !== 'default' && nome.indexOf(m) >= 0) || null
}

// ---------- Mesh ----------
export function meshFaixa (bm: { probed_matrix?: number[][], mesh_matrix?: number[][] } | undefined) {
  const m = bm && (bm.probed_matrix || bm.mesh_matrix)
  if (!m || !m.length || !m[0] || !m[0].length) return null
  let min = Infinity
  let max = -Infinity
  m.forEach(l => l.forEach(v => { if (v < min) min = v; if (v > max) max = v }))
  return { min, max }
}

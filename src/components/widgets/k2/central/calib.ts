// Logica pura da aba Calibracao da Central (porte do calibra.html do
// k2-improvements). Sem Vue nem rede: testado em calib.spec.ts.
// Os scripts G-code sao IDENTICOS aos da pagina antiga; nao mude um sem o outro.

// ---------- Passo a passo do hardware ----------
// a ordem de calibrar nao e a numeracao dos cards (parafusos antes do shaper).
// O progresso fica no banco do Moonraker (k2central/passos), o mesmo da pagina.
export const PASSOS = [
  { id: 'fisico', card: 0 },
  { id: 'correias', card: 1 },
  { id: 'parafusos', card: 4 },
  { id: 'shaper', card: 2 },
  { id: 'pid', card: 3 },
  { id: 'mesh', card: 5 },
  { id: 'zoffset', card: 6 }
]

// ---------- Correias ----------
// a tensao atual e o pull_num; cada bloco termina em "MDL_NAME: mdlx|mdly"
export function parseBelt (msgs: string[]) {
  let pull: number | null = null
  const res: Record<string, number> = {}
  for (const m of msgs) {
    const pm = m.match(/pull_num:\s*(-?\d+(?:\.\d+)?)/i)
    if (pm) pull = parseFloat(pm[1])
    const nm = m.match(/MDL_NAME:\s*(mdlx|mdly)/i)
    if (nm && pull != null) { res[nm[1].toLowerCase()] = pull; pull = null }
  }
  return {
    x: res.mdlx != null ? Math.round(res.mdlx) : null,
    y: res.mdly != null ? Math.round(res.mdly) : null
  }
}

export function beltCmds (x: string, y: string) {
  const cmds: { eixo: string, v: string, cmd: string }[] = []
  for (const [mdl, eixo, t] of [['mdlx', 'X', x], ['mdly', 'Y', y]]) {
    const v = String(t).trim()
    // faixa: stock 140 N, comunidade ~35 N; fora disso e erro de digitacao
    if (/^\d+(?:\.\d+)?$/.test(v) && +v >= 20 && +v <= 200) cmds.push({ eixo, v, cmd: 'BELT_MDL_SET MDL_NAME=' + mdl + ' MDL_N=' + v })
  }
  return cmds
}

// ---------- Input shaper & ressonancia ----------
export const RES_CORES = ['#42a5f5', '#66bb6a', '#ffa726', '#ef5350', '#ab47bc', '#26c6da', '#d4e157', '#8d6e63']

// etiqueta do shaper salvo: "EI/MZV 39/41Hz" (um tipo so quando X e Y sao iguais)
export function shaperTag (i: Record<string, any> | undefined) {
  if (!i) return ''
  const tx = String(i.shaper_type_x || '?').toUpperCase()
  const ty = String(i.shaper_type_y || '?').toUpperCase()
  const fx = i.shaper_freq_x ? Math.round(i.shaper_freq_x) : '?'
  const fy = i.shaper_freq_y ? Math.round(i.shaper_freq_y) : '?'
  return (tx === ty ? tx : tx + '/' + ty) + ' ' + fx + '/' + fy + 'Hz'
}

// CSV do Klipper -> colunas normalizadas em 0..1: psd_* dividem a mesma escala
// (o maior PSD); colunas de shaper (zv, mzv, ei...) ja sao 0..1. null = sem dados.
export function resSeries (colunas: string[], dados: number[][]) {
  if (dados.length < 2 || colunas.length < 2) return null
  const cols = colunas.slice(0, RES_CORES.length + 1)
  const psd = (c: string) => c.indexOf('psd') === 0
  let psdMax = 0
  cols.forEach((c, i) => {
    if (i && psd(c)) for (const l of dados) psdMax = Math.max(psdMax, l[i] || 0)
  })
  psdMax = psdMax || 1
  const source: Record<string, number[]> = { [cols[0]]: dados.map(l => l[0]) }
  let pico: number | null = null
  let picoV = 0
  const series = cols.slice(1).map((nome, n) => {
    const i = n + 1
    source[nome] = dados.map(l => {
      if (nome === 'psd_xyz' && l[i] > picoV) { picoV = l[i]; pico = l[0] }
      return psd(nome) ? (l[i] || 0) / psdMax : Math.max(0, Math.min(1, l[i] || 0))
    })
    return { nome, psd: psd(nome), grossa: nome === 'psd_xyz', cor: RES_CORES[n] }
  })
  return { x: cols[0], fmin: dados[0][0], fmax: dados[dados.length - 1][0] || 1, source, series, pico: pico as number | null }
}

// ---------- PID ----------
export const PIDS = [
  { id: 'mesa', heater: 'heater_bed', alvo: 60, min: 25 },
  { id: 'mesa100', heater: 'heater_bed', alvo: 100, min: 30 },
  { id: 'bico', heater: 'extruder', alvo: 220, min: 25 },
  { id: 'bico260', heater: 'extruder', alvo: 260, min: 30 },
  { id: 'camara', heater: 'chamber_heater', alvo: 50, min: 35 }
]
export const pidCmd = (heater: string, alvo: number) => 'PID_CALIBRATE HEATER=' + heater + ' TARGET=' + alvo

// ---------- Pressure Advance ----------
export const PA_CHIPS = ['0.020', '0.030', '0.038', '0.045', '0.060']
export const PA_TOWER_CMD = 'TUNING_TOWER COMMAND=SET_PRESSURE_ADVANCE PARAMETER=ADVANCE START=0 FACTOR=.005'
export const PA_MATS = ['PLA', 'PETG', 'ABS', 'ASA', 'TPU', 'PC', 'PA', 'default']
export const PA_KEY_RE = /^pa_([a-z0-9-]+)$/
export const PAV_LS = 'k2_pa_medido'
export const PA_KS = [0, 0.02, 0.04, 0.06, 0.08, 0.10]
export const PA_REPS = 4

const lim = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

export const paSetCmd = (v: number | string) => 'SET_PRESSURE_ADVANCE ADVANCE=' + lim(+v, 0, 1).toFixed(3)
export const paMatNome = (k: string) => { const m = k.match(PA_KEY_RE); return m ? m[1].toUpperCase() : k }
export const paChaves = (vars: Record<string, unknown>) =>
  Object.keys(vars).filter(k => PA_KEY_RE.test(k) && typeof vars[k] === 'number' && isFinite(vars[k] as number)).sort()

// slot 0..7 (T<n> no G-code) -> TNN do CFS
export const paTnn = (n: number) => 'T' + (Math.floor(n / 4) + 1) + 'ABCD'[n % 4]

// teste de linha: mesmos limites/padroes dos campos da pagina
export function paLinhaParams (noz: unknown, ini: unknown, passo: unknown, n: unknown) {
  const p = {
    noz: lim(Math.round(Number(noz) || 210), 0, 300),
    ini: lim(Number(ini) || 0, 0, 0.2),
    passo: lim(Number(passo) || 0.002, 0.001, 0.02),
    n: lim(Math.round(Number(n) || 41), 4, 60)
  }
  return { ...p, fim: p.ini + (p.n - 1) * p.passo }
}

export function paValParams (f: { bed: unknown, noz: unknown, placa: string, mat: string, vel: unknown, accel: unknown, flow: unknown }) {
  return {
    bed: lim(Math.round(Number(f.bed) || 50), 0, 110),
    noz: lim(Math.round(Number(f.noz) || 215), 190, 260),
    placa: (f.placa || 'High Temp Plate').replace(/[^a-z0-9 -]/gi, '').trim() || 'High Temp Plate',
    mat: f.mat && f.mat !== 'default' ? f.mat : 'PLA',
    vel: lim(Number(f.vel) || 180, 60, 250),
    accel: lim(Math.round(Number(f.accel) || 10000), 1000, 20000),
    flow: lim(Number(f.flow) || 0.96, 0.8, 1.1)
  }
}

// vai e vem na calha a 2 e 12 mm3/s (o PA so age em movimento com X/Y)
export const PA_MOVES = [0.291, 0.291, 1.746, 1.746, 1.746, 0.291, 0.291, 0.291, 0.291]
  .map((e, i) => 'G1 X' + (i % 2 ? 133 : 141) + ' E' + e + ' F1371').join('\n')
export const paAquecePosCmd = (temp: number) => 'M106 S0\nM109 S' + temp + '\nG90\nBOX_GO_TO_EXTRUDE_POS\nM400'
export const PA_PRIME_CMD = 'M83\nG1 E8 F300\nG1 X133 F6000\n' + PA_MOVES + '\nM400\nG4 P2000'
export const paLeituraCmd = (k: number) =>
  'SET_PRESSURE_ADVANCE ADVANCE=' + k.toFixed(3) + '\nG1 X133 F6000\nM400\nM83\n' + PA_MOVES + '\nREAD_PRES C=3840'
export const PA_DESCARGA_CMD = 'SET_GCODE_VARIABLE MACRO=DXC2_END_UNLOAD VARIABLE=attempts VALUE=0\nDXC2_END_UNLOAD'
export const paFimCmd = (paAntes: number | null) =>
  (paAntes === null ? '' : 'SET_PRESSURE_ADVANCE ADVANCE=' + paAntes.toFixed(4) + '\n') + 'M104 S0\nM107'

// amostras do READ_PRES nas linhas novas do gcode_store; lanca no erro do Klipper
export function parsePresOnda (novas: { message: string }[]) {
  const erro = novas.find(m => m.message.startsWith('!!'))
  if (erro) throw new Error(erro.message)
  for (const m of novas) {
    const onda = m.message.match(/\[PRES_DATA_CH0_FTR_WAVE\]\[([^\]]*)\]/)
    if (onda) return onda[1].split(',').map(Number)
  }
  return null
}

// pontos (PA, erro) do sensor + linha no valor medido
export function paGrafico (pontos: [number, number][], pa: number | null) {
  const max = Math.max(10, ...pontos.map(p => Math.abs(p[1])))
  const x = (k: number) => 30 + k / PA_KS[PA_KS.length - 1] * 270
  const y = (e: number) => 55 - e / max * 45
  return '<svg viewBox="0 0 320 125" style="width:100%;max-width:340px;display:block;margin-top:6px" role="img" aria-label="erro por valor de PA">' +
    '<line x1="30" x2="300" y1="55" y2="55" stroke="currentColor" opacity=".35"/>' +
    pontos.map(p => '<circle cx="' + x(p[0]) + '" cy="' + y(p[1]) + '" r="2.5" fill="currentColor" opacity=".7"/>').join('') +
    (pa === null ? '' : '<line x1="' + x(pa) + '" x2="' + x(pa) + '" y1="8" y2="102" stroke="#22d3ee" stroke-width="2"/>') +
    PA_KS.map(k => '<text x="' + x(k) + '" y="114" font-size="9" fill="currentColor" text-anchor="middle">' + k.toFixed(2) + '</text>').join('') +
    '<text x="2" y="14" font-size="9" fill="currentColor">baixo</text><text x="2" y="102" font-size="9" fill="currentColor">alto</text></svg>'
}

// ---------- rotation_distance guiado ----------
export type RotRes =
  | { tipo: 'vazio' | 'lendo' }
  | { tipo: 'confira', marca: number }
  | { tipo: 'grande', entrou: number, marca: number }
  | { tipo: 'ok' | 'ajustar', entrou: number, dif: number, novo: number }

export function rotCalcula (marcaT: unknown, sobraT: unknown, emUso: number | null): RotRes {
  const marca = parseFloat(String(marcaT))
  const sobra = parseFloat(String(sobraT))
  if (!isFinite(sobra)) return { tipo: 'vazio' }
  if (!(marca > 100) || sobra < 0 || sobra >= marca) return { tipo: 'confira', marca }
  const entrou = marca - sobra
  const dif = entrou - 100
  if (entrou < 70 || entrou > 130) return { tipo: 'grande', entrou, marca }
  if (!emUso) return { tipo: 'lendo' }
  return { tipo: Math.abs(dif) <= 1 ? 'ok' : 'ajustar', entrou, dif, novo: emUso * entrou / 100 }
}

export const EXT100_CMD = 'M109 S220\nG91\nG1 E100 F60\nG90\nM104 S0'
export const rotAplicaCmd = (v: string) =>
  'SET_EXTRUDER_ROTATION_DISTANCE EXTRUDER=extruder DISTANCE=' + v + '\nSAVE_VARIABLE VARIABLE=rot_dist VALUE=' + v
export const rotFabricaCmd = (fab: number) =>
  'SAVE_VARIABLE VARIABLE=rot_dist VALUE=None\nSET_EXTRUDER_ROTATION_DISTANCE EXTRUDER=extruder DISTANCE=' + fab.toFixed(3)

// ---------- Velocidade & aceleracao ----------
export const VEL_PRESETS = [
  { id: 'conservador', accel: 5000, scv: 5 },
  { id: 'medio', accel: 12000, scv: 8 },
  { id: 'rapido', accel: 20000, scv: 10 },
  { id: 'stock', accel: 30000, scv: 10 }
]
export const velCmd = (accel: number, scv: number) => 'SET_VELOCITY_LIMIT ACCEL=' + accel + ' SQUARE_CORNER_VELOCITY=' + scv

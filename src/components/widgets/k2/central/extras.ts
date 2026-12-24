// Diario de falhas, pre-voo, assistente de atolamento e teste de 1a camada: logica pura.
import { k2Arquivo } from './paGcode'
import { zcSalvoDe } from './logic'

// ---------- Atolamento ----------
export const ATOL_COD = [831, 836, 839, 844, 846, 863, 865]

export function codigoAtolamento (cfsKey: unknown, state: string | undefined, msg: string | undefined): number | null {
  // o firmware registra key846 como 2846 (master-server.log): aceita com e sem o milhar
  const n = Number(cfsKey) % 1000
  if (ATOL_COD.includes(n)) return n
  // a mensagem do print so vale enquanto a falha esta de pe
  if (state !== 'paused' && state !== 'error') return null
  const m = /key(\d{3})/.exec(msg || '')
  return m && ATOL_COD.includes(Number(m[1])) ? Number(m[1]) : null
}

// ---------- Diario ----------
export interface Entrada {
  t: number;
  tipo: string;
  arquivo: string;
  codigo: string | null;
  msg: string;
  slot: string | null
  camada: number | null;
  filamento_mm: number;
  bico: number | null;
  bico_alvo: number | null;
  mesa: number | null
  z_offset: number | null;
  sensor: boolean | null;
  umidade: string | number | null;
  linhas: string[]
}
export type Slots = Record<string, { trocas?: number, falhas?: number }>

export function linhasPorSlot (slots: Slots | undefined) {
  return Object.keys(slots || {}).sort().map(tnn => ({ tnn, trocas: slots![tnn].trocas || 0, falhas: slots![tnn].falhas || 0 }))
}

// ---------- Pre-voo ----------
export const UMIDADE_ALTA = 50

// mesma sanitizacao do START_PRINT (nome da placa -> chave zoff_<mat>_<placa>)
export function slugPlaca (nome: string) {
  return nome.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

export type AvisoPreVoo = { codigo: 'sem_zoff', mat: string, placa: string } | { codigo: 'umidade', caixa: string, v: number }

export function preVoo (
  o: { placa: string | null, mat: string, tnns: string[] },
  vars: Record<string, unknown>,
  box: Record<string, unknown> | undefined
): AvisoPreVoo[] {
  const r: AvisoPreVoo[] = []
  const base = o.mat.toLowerCase().split('-')[0].split(' ')[0]
  if (o.placa && base && zcSalvoDe(vars, base, slugPlaca(o.placa)) === null) {
    r.push({ codigo: 'sem_zoff', mat: base.toUpperCase(), placa: o.placa })
  }
  for (const caixa of [...new Set(o.tnns.map(t => t.slice(0, 2)))]) {
    const v = parseFloat(String((box?.[caixa] as { dry_and_humidity?: unknown } | undefined)?.dry_and_humidity))
    if (v > UMIDADE_ALTA) r.push({ codigo: 'umidade', caixa, v })
  }
  return r
}

// ---------- Teste de 1a camada: quadrados em escada de Z ----------
export interface PrimeiraOpts {
  n: number // ferramenta T<n>
  noz: number;
  bed: number;
  mat: string;
  placa: string
  centro: number;
  passo: number;
  qtd: number
}

export const PRIM_LADO = 30
const E_MM = 0.2 * 0.45 / 2.405 * 0.96 // camada x largura / area do filamento x fluxo

export function primeiraValores (o: { centro: number, passo: number, qtd: number }) {
  const meio = Math.floor(o.qtd / 2)
  return Array.from({ length: o.qtd }, (_, i) => +(o.centro + (i - meio) * o.passo).toFixed(3))
}

export function primeiraErro (o: PrimeiraOpts): 'temp' | 'passo' | 'faixa' | null {
  if (!(o.noz >= 170 && o.noz <= 300 && o.bed >= 0 && o.bed <= 110)) return 'temp'
  if (!(o.passo >= 0.005 && o.passo <= 0.05 && o.qtd >= 3 && o.qtd <= 5)) return 'passo'
  // abaixo de -0,15 o bico (camada 0,2) raspa a placa
  return primeiraValores(o).every(v => v >= -0.15 && v <= 0.3) ? null : 'faixa'
}

function segmento (x0: number, y0: number, x1: number, y1: number) {
  const e = Math.hypot(x1 - x0, y1 - y0) * E_MM
  return 'G1 X' + x1.toFixed(3) + ' Y' + y1.toFixed(3) + ' E' + e.toFixed(5)
}

// quadrado cheio; os tracinhos embaixo dizem qual e (1 traco = o 1o da esquerda)
function quadrado (cx: number, cy: number, i: number) {
  const x0 = cx - PRIM_LADO / 2
  const y0 = cy - PRIM_LADO / 2
  const x1 = x0 + PRIM_LADO
  const y1 = y0 + PRIM_LADO
  const g = ['G1 X' + x0.toFixed(3) + ' Y' + y0.toFixed(3) + ' F12000', 'G1 Z0.2 F900', 'G1 E0.8 F2400', 'G1 F1800',
    segmento(x0, y0, x1, y0), segmento(x1, y0, x1, y1), segmento(x1, y1, x0, y1), segmento(x0, y1, x0, y0)]
  let vai = true
  for (let y = y0 + 0.45; y < y1 - 0.2; y += 0.45) {
    const [a, b] = vai ? [x0 + 0.45, x1 - 0.45] : [x1 - 0.45, x0 + 0.45]
    g.push('G1 X' + a.toFixed(3) + ' Y' + y.toFixed(3), segmento(a, y, b, y))
    vai = !vai
  }
  for (let k = 0; k <= i; k++) {
    const x = x0 + 2 + k * 3
    g.push('G1 E-0.8 F2400', 'G1 Z0.8 F900', 'G1 X' + x.toFixed(3) + ' Y' + (y0 - 8).toFixed(3) + ' F12000',
      'G1 Z0.2 F900', 'G1 E0.8 F2400', 'G1 F1800', segmento(x, y0 - 8, x, y0 - 3))
  }
  g.push('G1 E-0.8 F2400', 'G1 Z1 F900')
  return g
}

export function primeiraArquivo (o: PrimeiraOpts) {
  const vals = primeiraValores(o)
  const passoX = PRIM_LADO + 20
  const x0 = 175 - passoX * (vals.length - 1) / 2
  const corpo = ['M83', 'G90', 'G92 E0', 'G1 Z1 F900']
  vals.forEach((z, i) => {
    // offset ABSOLUTO: nao soma com o salvo que o START_PRINT aplicou
    corpo.push('; quadrado ' + (i + 1) + ' offset ' + z.toFixed(3), 'SET_GCODE_OFFSET Z=' + z.toFixed(3), ...quadrado(x0 + passoX * i, 175, i))
  })
  corpo.push('SET_GCODE_OFFSET Z=' + o.centro.toFixed(3), 'G1 Z10 F900')
  const A = {
    minx: Math.floor(x0 - PRIM_LADO / 2),
    maxx: Math.ceil(x0 + passoX * (vals.length - 1) + PRIM_LADO / 2),
    miny: 175 - PRIM_LADO / 2 - 8,
    maxy: 175 + PRIM_LADO / 2
  }
  return k2Arquivo({ ...o, accel: 3000 }, 'Primeira camada', 'primeira_camada_id_0_copy_0', A, corpo)
}

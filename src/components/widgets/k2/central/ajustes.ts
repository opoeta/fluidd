// Funcoes puras das abas "DXC2 e purga" e "Diagnostico" (porte do calibra.html).
import type { K2Slot } from '@/store/k2Device/types'
import { FB_SLOTS } from './logic'

// ---------- DXC2 ----------
// mesma tabela do k2_dxc2.py (FAIXAS)
export const DXC_FAIXAS: Record<string, [number, number]> = {
  Tn_retrude: [-60, 0],
  buffer_empty_len: [0, 60],
  check_cut_pos_x_max: [-12, 0],
  check_cut_pos_x_min: [-15, 0],
  Tn_extrude_temp: [170, 300]
}

// zera o contador de tentativas: sem isso o macro recusa depois de 2 usos
export const DXC_UNLOAD = 'SET_GCODE_VARIABLE MACRO=DXC2_END_UNLOAD VARIABLE=attempts VALUE=0\nDXC2_END_UNLOAD'
export const DXC_TOOLS = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'BOX_CUT_MATERIAL', 'DXC2_END_UNLOAD']
export const dxcToolCmd = (tool: string) => tool === 'DXC2_END_UNLOAD' ? DXC_UNLOAD : tool

// null = pode salvar; senao a chave invalida ou a janela do corte invertida
export function dxcValida (pares: [string, unknown][]): { erro: 'valor', key: string, faixa?: [number, number] } | { erro: 'janela' } | null {
  const j: Record<string, number> = {}
  for (const [key, v] of pares) {
    const t = String(v ?? '').trim()
    const faixa = DXC_FAIXAS[key]
    if (!/^-?\d+(?:\.\d+)?$/.test(t) || (faixa && (+t < faixa[0] || +t > faixa[1]))) return { erro: 'valor', key, faixa }
    j[key] = +t
  }
  return j.check_cut_pos_x_min >= j.check_cut_pos_x_max ? { erro: 'janela' } : null
}

// ---------- Purga ----------
// 0 = o que o fatiador mandar
export const trocaValida = (mm: number) => mm === 0 || (mm >= 40 && mm <= 150)

// ---------- CFS ----------
export interface CfsSlot {
  tnn: string;
  present: boolean;
  type: string | null;
  cor: string | null;
  brand: string | null;
  name: string | null;
  tmin: number | null;
  tmax: number | null;
  pa: number | null;
}

// TNN -> true/false. Anti-fantasma: presenca = vender OU remain_len validos;
// nunca cor/material (RFID latcheado). Sem leitura = nada marcado (fail-open).
export function fbFisicoDe (box: Record<string, unknown> | undefined) {
  const out: Record<string, boolean> = {}
  if (!box) return out
  for (const k of Object.keys(box)) {
    const bx = box[k] as { vender?: unknown, remain_len?: unknown } | null
    if (!/^T[1-9]$/.test(k) || !bx || typeof bx !== 'object') continue
    const vd = bx.vender
    const rl = bx.remain_len
    if (!Array.isArray(vd) && !Array.isArray(rl)) continue
    FB_SLOTS.forEach((letra, i) => {
      const v = String((Array.isArray(vd) ? vd[i] : '') ?? '')
      const r = String((Array.isArray(rl) ? rl[i] : '') ?? '')
      out[k + letra] = (v !== '' && v !== '-1' && v !== 'none' && v !== 'None') || (r !== '' && r !== '-1')
    })
  }
  return out
}

// slots do CFS (sem o externo) com a presenca fisica aplicada
export function cfsSlots (slots: K2Slot[], fisico: Record<string, boolean>): CfsSlot[] {
  return slots.filter(s => !s.external && FB_SLOTS[s.slot_id]).map(s => {
    const tnn = 'T' + s.box_id + FB_SLOTS[s.slot_id]
    const present = s.occupied && fisico[tnn] !== false
    return {
      tnn,
      present,
      type: (present && s.material) || null,
      cor: present && s.has_color !== false && s.color ? s.color : null,
      brand: s.brand || null,
      name: s.name || null,
      tmin: s.min_temp ?? null,
      tmax: s.max_temp ?? null,
      pa: s.pressure ?? null
    }
  }).sort((a, b) => a.tnn.localeCompare(b.tnn))
}

// reservas = mesmo material+cor na MESMA caixa da ativa (a auto-troca e por unidade)
export function runoutCadeia (slots: CfsSlot[], ativoTnn: string | null) {
  const a = slots.find(s => s.tnn === ativoTnn && s.present)
  if (!a) return null
  const caixa = a.tnn.slice(0, -1)
  return {
    ativo: a.tnn,
    reservas: slots.filter(s => s.tnn !== a.tnn && s.tnn.slice(0, -1) === caixa && s.present && s.type === a.type && s.cor === a.cor).map(s => s.tnn)
  }
}

// ---------- Editor do slot (POST /server/k2/cfs/edit -> arquivos do firmware + porta 9999) ----------
export const CFS_MATERIAIS = ['PLA', 'PLA-CF', 'PETG', 'PETG-CF', 'ABS', 'TPU', 'ASA', 'PA', 'PC']
export interface CfsEdicao { material: string, cor: string, marca: string, nome: string, tmin: unknown, tmax: unknown, pa: unknown }
export type CfsCorpo = { tnn: string, materialType: string, color: string, name: string, brand: string, minTemp?: number, maxTemp?: number, pressure?: string }

// temperaturas e PA vazios = o componente usa o padrao do material; preenchidos, tem que ser validos
export function cfsEditCorpo (tnn: string, f: CfsEdicao): { corpo: CfsCorpo } | { erro: 'tnn' | 'material' | 'cor' | 'temp' | 'pa' } {
  if (!/^T[1-4][A-D]$/.test(tnn)) return { erro: 'tnn' }
  const material = String(f.material || '').trim().toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9 +-]{0,19}$/.test(material)) return { erro: 'material' }
  if (!/^#[0-9a-f]{6}$/i.test(f.cor)) return { erro: 'cor' }
  const corpo: CfsCorpo = { tnn, materialType: material, color: f.cor.toLowerCase(), name: String(f.nome || '').trim(), brand: String(f.marca || '').trim() }
  const temp = (v: unknown) => String(v ?? '').trim() === '' ? null : Number(v)
  const tmin = temp(f.tmin)
  const tmax = temp(f.tmax)
  for (const t of [tmin, tmax]) if (t !== null && !(Number.isInteger(t) && t >= 150 && t <= 320)) return { erro: 'temp' }
  if (tmin !== null && tmax !== null && tmin > tmax) return { erro: 'temp' }
  if (tmin !== null) corpo.minTemp = tmin
  if (tmax !== null) corpo.maxTemp = tmax
  const pa = String(f.pa ?? '').trim().replace(',', '.')
  if (pa) {
    if (!/^\d+(?:\.\d+)?$/.test(pa) || +pa > 1) return { erro: 'pa' }
    corpo.pressure = pa
  }
  return { corpo }
}

// chave que o START_PRINT le: material-BASE (PETG-CF -> pa_petg), so [a-z0-9_]
export function paChave (material: string) {
  const base = String(material || '').toLowerCase().split('-')[0].split(' ')[0].replace(/[^a-z0-9_]/g, '')
  return base ? 'pa_' + base : null
}

// "0,04" e "0.040" sao o mesmo PA de "0.04": compara o numero, nao o texto
export const paMudou = (novo: string, aberto: string) => parseFloat(novo) !== parseFloat(aberto)

// ---------- Conferir arquivo x CFS ----------
// Sem mapeamento o firmware usa o indice de ferramenta direto: n -> CFS (n/4)+1, slot ABCD[n%4]
export const idxTnn = (n: number) => 'T' + (Math.floor(n / 4) + 1) + FB_SLOTS[n % 4]

export function matCompat (a: string | null, b: string | null) {
  const x = String(a || '').toUpperCase().replace(/[^A-Z]/g, '')
  const y = String(b || '').toUpperCase().replace(/[^A-Z]/g, '')
  return !x || !y || y.includes(x) || x.includes(y)
}

// guarda so os indices de ferramenta (T<n>, M8200 P S<n>, M8200 L I<n>; o
// "M8200 C S0" do corte NAO conta) e o "; filament_type" do fatiador
export function leitorGcode () {
  const ordem: number[] = []
  let tipos: string[] | null = null
  let placa: string | null = null
  const re = /^(?:T(\d+)|M8200\s+P\s+S(\d+)|M8200\s+L\s+I(\d+))\s*(?:;|$)/
  return {
    linha (l: string) {
      l = l.trim()
      if (!l) return
      const m = re.exec(l)
      if (m) {
        const n = parseInt(m[1] || m[2] || m[3], 10)
        if (!ordem.includes(n)) ordem.push(n)
        return
      }
      if (l.startsWith('; curr_bed_type =')) placa = l.slice(l.indexOf('=') + 1).trim()
      if (l.startsWith('; filament_type =')) tipos = l.slice(l.indexOf('=') + 1).split(';').map(x => x.trim())
    },
    fim: () => ({ ordem, tipos, placa })
  }
}

export type Nivel = 'ok' | 'aviso' | 'erro'
export interface ItemArquivo {
  n: number;
  tnn: string;
  nivel: Nivel;
  codigo: 'indice' | 'sem_cfs' | 'vazio' | 'material' | 'ok';
  pede: string;
  tem: string;
  cor: string | null;
}

export function avaliaArquivo (ordem: number[], tipos: string[] | null, slots: CfsSlot[]): ItemArquivo[] {
  return ordem.map(n => {
    const tnn = n <= 15 ? idxTnn(n) : 'T?'
    const s = slots.find(x => x.tnn === tnn)
    const pede = (tipos && tipos[n]) || ''
    let nivel: Nivel = 'erro'
    let codigo: ItemArquivo['codigo']
    if (n > 15) {
      codigo = 'indice'
    } else if (!s) {
      codigo = 'sem_cfs'
    } else if (!s.present) {
      codigo = 'vazio'
    } else if (pede && s.type && !matCompat(pede, s.type)) {
      nivel = 'aviso'
      codigo = 'material'
    } else {
      nivel = 'ok'
      codigo = 'ok'
    }
    return { n, tnn, nivel, codigo, pede, tem: s?.type || '', cor: s && s.present ? s.cor : null }
  })
}

// ---------- Spoolman ----------
// extra.tag guarda o TNN (ex "T1A"), com as aspas do JSON
export function spoolTnn (sp: { extra?: Record<string, unknown> } | null | undefined) {
  const t = String(sp?.extra?.tag || '').replace(/["\\]/g, '').trim()
  return /^T[1-4][A-D]$/.test(t) ? t : null
}

export function filamentoSpoolman (s: CfsSlot) {
  const material = s.type || ''
  const marca = s.brand && !/^generic$/i.test(s.brand) ? s.brand + ' ' : ''
  const dados: Record<string, unknown> = {
    name: (s.name || '').trim() || marca + material,
    material,
    diameter: 1.75
  }
  if (s.cor) dados.color_hex = s.cor.replace(/^#/, '').toUpperCase().slice(0, 6).padStart(6, '0')
  if (s.tmax) dados.settings_extruder_temp = s.tmax
  return dados
}

// Outro material ou cor no slot = outro rolo: nao reescrever o filament do antigo.
export function filamentoMudou (antigo: { material?: string, color_hex?: string }, dados: Record<string, unknown>) {
  const n = (v: unknown) => String(v || '').toUpperCase()
  return (!!antigo.material && n(antigo.material) !== n(dados.material)) ||
    (!!antigo.color_hex && !!dados.color_hex && n(antigo.color_hex).slice(0, 6) !== n(dados.color_hex))
}

// ---------- Extrusao manual (filamento carregado no bico) ----------
// Bico frio: o Klipper recusa extrudar abaixo do min_extrude_temp; barramos antes em 170 C.
export const EXTRUSAO_MIN_C = 170
export type ExtrusaoCmd = { cmd: string } | { erro: 'mm' | 'vel' | 'frio' }
export function extrusaoCmd (sinal: 1 | -1, mm: number, vel: number, tempAtual: number): ExtrusaoCmd {
  if (!(mm >= 0.1)) return { erro: 'mm' }
  if (!(vel >= 1)) return { erro: 'vel' }
  if (!(tempAtual >= EXTRUSAO_MIN_C)) return { erro: 'frio' }
  return { cmd: 'M83\nG1 E' + (sinal < 0 ? '-' : '') + mm + ' F' + vel }
}
export const aquecerValido = (c: number) => c >= 150 && c <= 300

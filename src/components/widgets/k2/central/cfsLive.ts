// CFS ao vivo pela porta 9999 (protocolo do Creality Print). SO LEITURA: manda apenas
// "get boxsInfo/ReqPrinterPara" e o "ok" do heart_beat; nunca "set". Porte do calibra.html.
// Protocolo conferido no CFSail (military-cat/Mainsail-CFS-Panel, GPL-3.0) e no
// DaviBe92/k2-websocket-re. boxsInfo.materialBoxs[]: type 0 = CFS (id 1..4);
// materials[].state 0=vazio 1=manual 2=RFID 3=alimentando 4=retraindo.
// feedState = etapa da carga/troca (0/3/14 = parado); err.key != 0 = erro da tela.
import Vue from 'vue'

export interface ErroCfs { key: number, value?: string }

export const cfsLive = Vue.observable({
  conectado: false,
  feed: null as number | null,
  err: null as ErroCfs | null,
  fechado: '', // erro que o usuario dispensou (key|texto)
  movendo: '' // slot em carga/retracao agora (ex.: T1B) so se for um unico
})

// etapas que o firmware informa em feedState (as que nao estao aqui viram "etapa N")
export const ETAPAS_CFS = [1, 2, 11, 12, 13, 101, 102, 103, 104, 105, 106, 107, 111, 112, 113, 114, 150, 151, 152, 153, 160, 161, 162, 163]
const PARADO = [0, 3, 14]
const SLOTS = ['A', 'B', 'C', 'D']

interface Material { id?: number, state?: number }
interface Caixa { id?: number, type?: number, materials?: Material[] }
export interface BoxsInfo { materialBoxs?: Caixa[] }

export const etapaAtiva = (feed: number | null, aberto: boolean) =>
  aberto && feed != null && !isNaN(feed) && !PARADO.includes(feed)

export const erroId = (e: ErroCfs | null) => e ? Number(e.key) + '|' + (typeof e.value === 'string' ? e.value.trim() : '') : ''

// 836/839 = entupimento entre o CFS e o sensor de filamento
export const erroEntupimento = (e: ErroCfs | null) => !!e && [836, 839].includes(Number(e.key) % 1000) // % 1000: o firmware registra key836 como 2836

// slot(s) alimentando/retraindo: so devolve o nome quando e exatamente um
export function slotMovendo (info: BoxsInfo | null): string {
  const mov: string[] = []
  for (const bx of info?.materialBoxs || []) {
    const id = Number(bx.id)
    if (Number(bx.type) !== 0 || !(id >= 1 && id <= 4)) continue
    for (const m of bx.materials || []) {
      const i = Number(m.id)
      const st = Number(m.state) || 0
      if (i >= 0 && i <= 3 && (st === 3 || st === 4)) mov.push('T' + id + SLOTS[i])
    }
  }
  return mov.length === 1 ? mov[0] : ''
}

// aplica um delta da 9999 (materialState/boxState) no boxsInfo guardado
export function aplicaDelta (info: BoxsInfo & Record<string, unknown>, d: Record<string, unknown>) {
  const ms = d.materialState as Record<string, unknown> | undefined
  if (ms) {
    for (const bx of info.materialBoxs || []) {
      if (Number(bx.id) !== Number(ms.boxId)) continue
      for (const m of bx.materials || []) {
        if (Number(m.id) !== Number(ms.materialId)) continue
        for (const k of ['state', 'selected', 'type', 'color', 'name']) if (k in ms) (m as Record<string, unknown>)[k] = ms[k]
      }
    }
  }
  const bs = d.boxState as Record<string, unknown> | undefined
  if (bs) {
    const bx = (info.materialBoxs || []).find(b => Number(b.id) === Number(bs.id))
    if (bx) Object.assign(bx, bs)
  }
}

let ws: WebSocket | null = null
let refs = 0
let info: (BoxsInfo & Record<string, unknown>) | null = null
let timerPede = 0
let timerReconecta = 0

function pede () {
  if (ws && ws.readyState === 1) {
    try { ws.send(JSON.stringify({ method: 'get', params: { boxsInfo: 1, ReqPrinterPara: 1 } })) } catch { /* reconecta no onclose */ }
  }
}

function conecta (host: string) {
  if (refs <= 0 || (ws && ws.readyState < 2)) return
  let s: WebSocket
  try { s = new WebSocket('ws://' + host + ':9999') } catch { return }
  ws = s
  s.onopen = () => { cfsLive.conectado = true; pede() }
  s.onmessage = ev => {
    const t = String(ev.data)
    if (t.includes('heart_beat')) { try { s.send('ok') } catch { /* fecha sozinho */ } return }
    let d: Record<string, unknown>
    try { d = JSON.parse(t) as Record<string, unknown> } catch { return }
    if (!d || typeof d !== 'object') return
    if (d.boxsInfo && typeof d.boxsInfo === 'object') info = d.boxsInfo as BoxsInfo & Record<string, unknown>
    if (info) aplicaDelta(info, d)
    if ('feedState' in d) cfsLive.feed = Number(d.feedState)
    if ('err' in d) cfsLive.err = d.err && typeof d.err === 'object' ? d.err as ErroCfs : null
    cfsLive.movendo = slotMovendo(info)
  }
  s.onerror = () => { /* o onclose cuida */ }
  s.onclose = () => {
    if (ws === s) ws = null
    cfsLive.conectado = false
    if (refs > 0) timerReconecta = window.setTimeout(() => conecta(host), 5000)
  }
}

// cada aba/cartao que mostra as faixas chama start e devolve o stop no destroy;
// a conexao fecha quando o ultimo consumidor sai
export function startCfsLive (host: string) {
  refs++
  if (refs === 1) {
    conecta(host)
    timerPede = window.setInterval(pede, 4000)
  }
  let parado = false
  return () => {
    if (parado) return
    parado = true
    if (--refs > 0) return
    clearInterval(timerPede)
    clearTimeout(timerReconecta)
    const s = ws
    ws = null
    info = null
    cfsLive.conectado = false
    cfsLive.feed = null
    cfsLive.err = null
    cfsLive.movendo = ''
    if (s) { s.onclose = null; s.close() }
  }
}

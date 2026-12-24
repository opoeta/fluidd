// Estado e "motor" compartilhados pelos cards da aba Nivelamento da Central.
// Porte do calibra.html: trava/status/roda/guardas/medicao robusta. Os comandos
// vao pelo websocket do Fluidd (printer.gcode.script), o resultado aguarda o fim.
import Vue from 'vue'
import { Component, Mixins } from 'vue-property-decorator'
import axios from 'axios'
import StateMixin from '@/mixins/state'
import {
  agrega, ehRede, ehReinicio, livreImprimindo, nivelaCmd, precisaDesempate, resultadosDoAgg,
  type Agregado, type ScrewResults
} from './logic'

type Modo = 'busy' | 'on' | 'err' | 'ok' | ''

// estado unico da aba (sobrevive a troca de aba enquanto a pagina estiver aberta)
export const k2c = Vue.observable({
  ocupado: false,
  fazendo: '',
  detalhe: '',
  modo: '' as Modo,
  mesaVaziaOk: null as string | null, // ultimo print para o qual a mesa vazia foi confirmada
  perfAtivo: false,
  // paineis abertos do card dos parafusos (sobrevivem a remontagem da pagina)
  perfAberto: false,
  perfNovo: true, // proxima abertura do wizard comeca do zero
  papelAberto: false,
  salvarVisivel: false,
  // nivelamento
  medAgg: null as Agregado | null,
  nivelEm: null as number | null,
  nivelPasses: 0,
  nivelVelho: null as { t: number, msg: string } | null,
  nivelMedindo: false,
  nivelRes: null as ScrewResults | null, // o que os cards mostram (so muda no render)
  agora: Date.now(),
  // aviso "o print pede slot vazio" (aparece no topo das abas)
  cfsAlerta: '',
  // Z da folha mostrado ao vivo (atualizado quando livre e por cada movimento)
  papelZlive: null as number | null
})

const espera = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

@Component({})
export default class K2CentralMixin extends Mixins(StateMixin) {
  get k2 () {
    return k2c
  }

  get k2KlipperOk () {
    return this.k2Ok()
  }

  // leitura direta do store (nao do computed): vale mesmo num componente ja destruido
  k2Ok () {
    return !!this.$typedGetters['socket/getIsConnected'] && !!this.$typedGetters['printer/getKlippyReady']
  }

  k2PcAgora () {
    const s = this.$typedState.printer.printer.print_stats?.state
    return s === 'printing' || s === 'paused'
  }

  k2Status (fazendo: string, detalhe: string | null, modo: Modo) {
    k2c.fazendo = fazendo
    if (detalhe !== null) k2c.detalhe = detalhe
    k2c.modo = modo
  }

  k2Trava (v: boolean) {
    k2c.ocupado = v
  }

  // linha de diagnostico no console do Fluidd (o "logLinha" da pagina antiga)
  k2Log (msg: string) {
    this.$typedDispatch('console/onAddConsoleEntry', { message: msg, type: 'response' })
  }

  // acoes do CFS/assistente: le o estado na hora e recusa imprimindo, pausada ou sem leitura
  async k2NaoImprimindo () {
    try {
      const q = await this.k2Query({ print_stats: ['state'] })
      const s = q.status.print_stats?.state || ''
      if (s !== 'printing' && s !== 'paused') return true
    } catch { /* sem leitura: recusa */ }
    this.k2Status(this.$tc('app.k2.central.st.bloqueado'), this.$tc('app.k2.central.st.bloq_cfs'), 'err')
    return false
  }

  // sem home -> G28 antes (fail-safe: na duvida, homeia)
  async k2PrefixoHome () {
    try {
      const ax = await this.k2HomedAxes()
      return ax.indexOf('x') >= 0 && ax.indexOf('y') >= 0 && ax.indexOf('z') >= 0 ? '' : 'G28\n'
    } catch {
      return 'G28\n'
    }
  }

  // G-code que espera o fim; rejeita com o erro do Klipper ou por timeout (min)
  k2Gcode (script: string, minutos: number): Promise<unknown> {
    this.addConsoleEntry(script)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const e = new Error('timeout')
        e.name = 'AbortError'
        reject(e)
      }, minutos * 60000)
      Vue.$socket.emit('printer.gcode.script', { params: { script } })
        .then(resolve, (e: { message?: string }) => reject(e instanceof Error ? e : new Error(e?.message || String(e))))
        .finally(() => clearTimeout(timer))
    })
  }

  async k2Query (objects: Record<string, string[] | null>) {
    return Vue.$socket.emit('printer.objects.query', { params: { objects } })
  }

  k2FirmwareRestart () {
    return Vue.$socket.emit('printer.firmware_restart', {})
  }

  async k2HomedAxes () {
    const q = await this.k2Query({ toolhead: ['homed_axes'] })
    return String(q.status.toolhead?.homed_axes || '')
  }

  // Guarda de impressao: recusa com impressao em curso OU pausada e sem estado.
  k2SemImpressao () {
    const pc = this.k2PcAgora()
    if (pc || !this.k2Ok()) {
      this.k2Status(this.$tc('app.k2.central.st.bloqueado'),
        pc ? this.$tc('app.k2.central.st.bloq_imprimindo') : this.$tc('app.k2.central.st.bloq_sem_estado'), 'err')
      return false
    }
    return true
  }

  // muda quando outra impressao roda ou o Klipper reinicia
  get k2UltimoPrint (): string {
    const p = this.$typedState.printer.printer.print_stats
    return [p?.state, p?.filename, p?.total_duration].join('|')
  }

  // Guarda de movimento: na 1a acao que move, confirma que a mesa esta vazia.
  async k2PodeMover () {
    if (!this.k2SemImpressao()) return false
    const ultimo = this.k2UltimoPrint
    if (k2c.mesaVaziaOk !== ultimo && !(await this.k2Confirma(this.$tc('app.k2.central.msg.mesa_vazia')))) return false
    k2c.mesaVaziaOk = ultimo
    return true
  }

  async k2Confirma (msg: string) {
    return !!(await this.$confirm(msg, { title: this.$tc('app.general.label.confirm'), color: 'card-heading', icon: '$error' }))
  }

  // confirmacao para acao fora do k2Roda: impressora parada antes E depois do dialogo
  async k2Autoriza (msg: string) {
    if (k2c.ocupado || !(await this.k2NaoImprimindo())) return false
    if (!(await this.k2Confirma(msg))) return false
    return !k2c.ocupado && await this.k2NaoImprimindo()
  }

  // endpoints proprios do Moonraker; erro HTTP vira Error com .status
  async k2Api<T = unknown> (method: 'get' | 'post' | 'delete', path: string, data?: unknown): Promise<T> {
    try {
      const r = await axios({ method, url: this.$typedState.config.apiUrl + path, data })
      return r.data?.result ?? r.data
    } catch (e) {
      const r = (e as { response?: { status?: number, data?: { error?: { message?: string } } } }).response
      if (!r) throw e
      throw Object.assign(new Error(r.data?.error?.message || 'HTTP ' + r.status), { status: r.status })
    }
  }

  // reinicio so do processo do Klipper: o home seguinte pode andar ao contrario.
  // Um FIRMWARE_RESTART depois resolve.
  async k2ResetaMotores () {
    await espera(15000)
    if (!(await this.k2EsperaReady(90000))) { this.k2Log(this.$tc('app.k2.central.log.desligue_chave')); return }
    try {
      await this.k2FirmwareRestart()
      this.k2Log(this.$tc('app.k2.central.log.fw_restart'))
    } catch {
      this.k2Log(this.$tc('app.k2.central.log.fw_restart_falhou'))
    }
  }

  async k2EsperaReady (maxMs: number) {
    const fim = Date.now() + maxMs
    while (Date.now() < fim) {
      if (this.k2Ok()) return true
      await espera(2500)
    }
    return false
  }

  // depois de erro de rede so libera quando a impressora ficar ociosa (2 leituras; teto 20 min)
  async k2EsperaOciosa () {
    this.k2Log(this.$tc('app.k2.central.log.aguarda_ociosa'))
    const fim = Date.now() + 20 * 60000
    let seguidas = 0
    while (seguidas < 2 && Date.now() < fim) {
      await espera(2000)
      try {
        const info = await Vue.$socket.emit('printer.info', {})
        if (info.state !== 'ready') { seguidas++; continue }
        const q = await this.k2Query({ idle_timeout: ['state'] })
        seguidas = q.status.idle_timeout?.state === 'Printing' ? 0 : seguidas + 1
      } catch {
        seguidas = 0
      }
    }
  }

  async k2Roda (cmd: string, fazendo: string, minutos: number, aposOk?: () => unknown) {
    if (!livreImprimindo(cmd) && !this.k2SemImpressao()) return
    this.k2Trava(true)
    this.k2Status(fazendo, this.$tc('app.k2.central.st.acompanhe'), 'busy')
    try {
      try {
        await this.k2Gcode(cmd, minutos)
      } catch (e) {
        if (!ehReinicio((e as Error).message)) throw e
        this.k2Status(this.$tc('app.k2.central.st.reiniciando'), null, 'busy')
        if (!(await this.k2EsperaReady(90000))) throw new Error(this.$tc('app.k2.central.st.nao_ready_90'))
        this.k2Status(fazendo, null, 'busy')
        await this.k2Gcode(cmd, minutos)
      }
      this.k2Status(this.$t('app.k2.central.st.concluido', { x: fazendo }).toString(), this.$tc('app.k2.central.st.pronta_proximo'), 'on')
      if (aposOk) await aposOk()
    } catch (e) {
      const err = e as Error
      if (ehRede(err)) {
        this.k2Status(this.$t('app.k2.central.st.sem_resposta', { x: fazendo }).toString(), this.$tc('app.k2.central.st.pode_seguir'), 'busy')
        await this.k2EsperaOciosa()
      }
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: fazendo }).toString(),
        err.message + (/key22|trigger/i.test(err.message) ? this.$tc('app.k2.central.st.reinicie_chave') : ''), 'err')
      this.k2Log('!! ' + err.message)
      return false // false = o comando foi enviado e falhou (recusa da guarda devolve undefined)
    } finally {
      this.k2Trava(false)
    }
  }

  // ---------- Nivelamento: idade/estado do mapa ----------
  k2NivelMarcaVelho (msg: string) {
    k2c.nivelVelho = { t: Date.now(), msg }
  }

  // pinta os cards: agregado multi-passe se houver, senao o ultimo SCREWS_TILT lido agora
  async k2Render () {
    let res: ScrewResults
    let em: number | null = null
    let passes = 1
    const agg = k2c.medAgg
    if (agg) {
      res = resultadosDoAgg(agg)
      em = agg.em
      passes = agg.n
    } else {
      const q = await this.k2Query({ screws_tilt_adjust: null })
      const s = q.status.screws_tilt_adjust
      if (!s || s.error) return
      res = s.results || {}
      // measured_at (py) e eventtime sao o MESMO relogio do reactor; py antigo nao manda
      if (typeof s.measured_at === 'number' && typeof q.eventtime === 'number') {
        em = Date.now() - Math.max(0, q.eventtime - s.measured_at) * 1000
      }
    }
    if (!Object.keys(res).length) return
    k2c.nivelEm = em
    k2c.nivelPasses = passes
    k2c.nivelRes = res
  }

  async k2LerResults (): Promise<ScrewResults> {
    const q = await this.k2Query({ screws_tilt_adjust: null })
    const s = q.status.screws_tilt_adjust || {}
    if (s.error) throw new Error(this.$tc('app.k2.central.st.sta_erro'))
    return s.results || {}
  }

  // MEDIR robusto: passe 1 (TILT=1, 3 toques), passe 2 (TILT=0), desempate se >0,03 mm.
  // Retorna true/false: em falha o agregado anterior e mantido.
  async k2MedirRobusto (opts?: { bed?: number, noz?: number, tilt1?: number, rotulo?: string, g28?: boolean }) {
    const o = Object.assign({ bed: 60, noz: 140, tilt1: 1, rotulo: this.$tc('app.k2.central.st.medicao'), g28: false }, opts || {})
    if (!this.k2SemImpressao()) return false
    const amostras = o.tilt1 ? 3 : 1
    const anterior = k2c.medAgg
    k2c.medAgg = null
    const passes: ScrewResults[] = []
    let ok = false
    let rede = false
    this.k2Trava(true)
    k2c.nivelMedindo = true
    try {
      if (o.g28) {
        this.k2Status(o.rotulo + ' — home', this.$tc('app.k2.central.st.rehome_mesa'), 'busy')
        await this.k2Gcode('G28', 8)
      }
      this.k2Status(o.rotulo + ' — ' + this.$t('app.k2.central.st.passe', { n: 1 }),
        this.$t(o.tilt1 ? 'app.k2.central.st.passe1_tilt' : 'app.k2.central.st.passe1', {
          noz: o.noz,
          bed: o.bed > 0 ? this.$t('app.k2.central.st.mais_mesa', { bed: o.bed }).toString() : ''
        }).toString(), 'busy')
      await this.k2Gcode(nivelaCmd(o.bed, o.noz, o.tilt1 ? 1 : 0, amostras), 18)
      passes.push(await this.k2LerResults())
      this.k2Status(o.rotulo + ' — ' + this.$t('app.k2.central.st.passe', { n: 2 }), this.$tc('app.k2.central.st.passe2'), 'busy')
      await this.k2Gcode(nivelaCmd(0, o.noz, 0, amostras), 8)
      passes.push(await this.k2LerResults())
      if (precisaDesempate(passes)) {
        this.k2Status(o.rotulo + ' — ' + this.$tc('app.k2.central.st.desempate'), this.$tc('app.k2.central.st.desempate_det'), 'busy')
        await this.k2Gcode(nivelaCmd(0, o.noz, 0, amostras), 8)
        passes.push(await this.k2LerResults())
      }
      const agg = agrega(passes, Date.now())
      if (!agg) throw new Error(this.$tc('app.k2.central.st.sem_base'))
      k2c.medAgg = agg
      k2c.nivelVelho = null
      k2c.nivelMedindo = false
      this.k2Status(this.$t('app.k2.central.st.medicao_ok', { x: o.rotulo, n: agg.n }).toString(), this.$tc('app.k2.central.st.medicao_ok_det'), 'on')
      await this.k2Render()
      ok = true
    } catch (e) {
      const err = e as Error
      k2c.medAgg = anterior
      rede = ehRede(err)
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: o.rotulo.toLowerCase() }).toString(),
        err.message + (rede ? this.$tc('app.k2.central.st.ainda_rodando') : ''), 'err')
      this.k2Log('!! ' + err.message)
      k2c.nivelMedindo = false
      this.k2NivelMarcaVelho(this.$tc('app.k2.central.st.velho_falhou'))
    } finally {
      if (rede) await this.k2EsperaOciosa()
      k2c.nivelMedindo = false
      this.k2Trava(false)
    }
    return ok
  }

  // Re-medir: 1 passe, 1 toque, sem z_tilt (mesma referencia)
  async k2MedirRapido () {
    if (!this.k2SemImpressao()) return false
    let ok = false
    let rede = false
    this.k2Trava(true)
    k2c.nivelMedindo = true
    try {
      this.k2Status(this.$tc('app.k2.central.st.remedir'), this.$tc('app.k2.central.st.remedir_det'), 'busy')
      await this.k2Gcode(nivelaCmd(0, 140, 0, 1), 8)
      k2c.medAgg = null // so invalida o agregado DEPOIS do sucesso
      k2c.nivelVelho = null
      k2c.nivelMedindo = false
      this.k2Status(this.$tc('app.k2.central.st.remedir_ok'), this.$tc('app.k2.central.st.remedir_ok_det'), 'on')
      await this.k2Render()
      ok = true
    } catch (e) {
      const err = e as Error
      rede = ehRede(err)
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.st.remedir_nome') }).toString(),
        err.message + this.$tc('app.k2.central.st.se_timeout'), 'err')
      this.k2Log('!! ' + err.message)
      k2c.nivelMedindo = false
      this.k2NivelMarcaVelho(this.$tc('app.k2.central.st.velho_refalhou'))
    } finally {
      if (rede) await this.k2EsperaOciosa()
      k2c.nivelMedindo = false
      this.k2Trava(false)
    }
    return ok
  }
}

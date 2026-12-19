<template>
  <collapsable-card
    :title="$t('app.k2.central.ajustes.title.cfs')"
    icon="$filament"
    layout-path="central.k2-cfs-card"
  >
    <v-card-text>
      <p class="k2c-dica">
        {{ $t('app.k2.central.ajustes.dica.cfs') }}
      </p>
      <div class="k2c-botoes align-center">
        <v-chip
          v-for="c in clima"
          :key="c.id"
          small
          label
        >
          {{ c.id }} · {{ c.temp }}°C · {{ c.hum }}%
        </v-chip>
        <v-chip
          small
          label
        >
          {{ bico }}
        </v-chip>
        <app-btn
          small
          @click="abreSpoolman"
        >
          {{ spoolman }}
        </app-btn>
      </div>
      <p
        v-if="cadeia"
        class="k2c-det"
      >
        {{ cadeia }}
      </p>

      <div
        v-for="s in presentes"
        :key="s.tnn"
        class="d-flex align-center mt-1"
        style="gap: 8px"
      >
        <span
          class="k2c-sw"
          :style="{ backgroundColor: s.cor || 'transparent' }"
        />
        <span style="flex: 1; min-width: 0">
          <b>{{ s.tnn }}</b> {{ s.type || '—' }}
          <span
            v-if="pesos[s.tnn] != null"
            class="k2c-det"
          >· Spoolman {{ Math.round(pesos[s.tnn]) }} g</span>
        </span>
        <app-btn
          x-small
          outlined
          :disabled="k2.ocupado || !s.type"
          @click="sincroniza(s)"
        >
          {{ $t('app.k2.central.ajustes.btn.sincronizar') }}
        </app-btn>
      </div>

      <div class="k2c-botoes mt-3">
        <app-btn
          small
          :disabled="k2.ocupado || !presentes.length"
          @click="relerRfid"
        >
          {{ $t('app.k2.central.ajustes.btn.rfid_todos') }}
        </app-btn>
        <app-btn
          small
          :disabled="k2.ocupado"
          @click="ferramenta('corte_cfs', 'CALIBRATE_CUT_POS', 'corte', 5)"
        >
          {{ $t('app.k2.central.ajustes.btn.corte') }}
        </app-btn>
        <app-btn
          small
          :disabled="k2.ocupado"
          @click="ferramenta('limpar_bico', 'CX_NOZZLE_CLEAR', 'limpando_bico', 6)"
        >
          {{ $t('app.k2.central.ajustes.btn.limpar_bico') }}
        </app-btn>
      </div>

      <div
        v-if="sensor && sensor.filament_detected"
        class="k2c-painel"
      >
        <b>{{ $t('app.k2.central.cfs.ex_titulo') }}</b>
        <div class="k2c-botoes align-center mt-2">
          <v-text-field
            v-model="exMm"
            type="number"
            step="5"
            :label="$t('app.k2.central.cfs.ex_mm')"
            dense
            hide-details
            outlined
          />
          <v-text-field
            v-model="exVel"
            type="number"
            step="60"
            :label="$t('app.k2.central.cfs.ex_vel')"
            dense
            hide-details
            outlined
          />
          <v-text-field
            v-model="exTemp"
            type="number"
            step="5"
            :label="$t('app.k2.central.cfs.ex_temp')"
            dense
            hide-details
            outlined
          />
        </div>
        <div class="k2c-botoes mt-2">
          <app-btn
            small
            :disabled="k2.ocupado"
            @click="exAquecer"
          >
            {{ $t('app.k2.central.cfs.ex_aquecer') }}
          </app-btn>
          <app-btn
            small
            color="primary"
            :disabled="k2.ocupado"
            @click="extruda(1)"
          >
            {{ $t('app.k2.central.cfs.ex_extrudar') }}
          </app-btn>
          <app-btn
            small
            :disabled="k2.ocupado"
            @click="extruda(-1)"
          >
            {{ $t('app.k2.central.cfs.ex_retrair') }}
          </app-btn>
        </div>
      </div>

      <div class="k2c-painel">
        <b>{{ $t('app.k2.central.ajustes.title.conferir') }}</b>
        <div class="k2c-botoes align-center mt-2">
          <v-select
            v-model="arquivo"
            :items="arquivos"
            :label="$t('app.k2.central.ajustes.label.arquivo')"
            dense
            hide-details
            outlined
            @focus="listaArquivos"
          />
          <app-btn
            color="primary"
            @click="confere(arquivo, false)"
          >
            {{ $t('app.k2.central.ajustes.btn.conferir') }}
          </app-btn>
        </div>
        <div
          v-if="resultado"
          class="k2c-det"
        >
          {{ resultado }}
        </div>
        <div
          v-for="x in itens"
          :key="x.n"
          class="d-flex align-center mt-1"
          style="gap: 8px"
        >
          <span
            class="k2c-sw"
            :style="{ backgroundColor: x.cor || 'transparent' }"
          />
          <span :class="classe(x)">{{ linha(x) }}</span>
        </div>
        <p class="k2c-dica mt-2">
          {{ $t('app.k2.central.ajustes.dica.conferir') }}
        </p>
      </div>
    </v-card-text>

    <v-dialog
      v-model="dialogo"
      max-width="440"
    >
      <v-card>
        <v-card-title>{{ $t('app.k2.central.ajustes.title.spoolman') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="url"
            :label="$t('app.k2.central.ajustes.label.endereco')"
            placeholder="http://10.10.1.254:7912"
            dense
            outlined
          />
          <v-text-field
            v-model="rate"
            type="number"
            min="1"
            max="60"
            :label="$t('app.k2.central.ajustes.label.sincronia')"
            dense
            outlined
          />
          <app-btn
            small
            :loading="escaneando"
            @click="escaneia"
          >
            {{ $t('app.k2.central.ajustes.btn.buscar') }}
          </app-btn>
          <div
            v-if="scanMsg"
            class="k2c-det"
          >
            {{ scanMsg }}
          </div>
          <div
            v-for="a in achados"
            :key="a.url"
            class="mt-1"
          >
            <app-btn
              x-small
              :color="url === a.url ? 'primary' : undefined"
              @click="url = a.url"
            >
              {{ a.url }} · v{{ a.versao || '?' }}
            </app-btn>
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <app-btn @click="dialogo = false">
            {{ $t('app.general.btn.cancel') }}
          </app-btn>
          <app-btn
            color="primary"
            :loading="salvando"
            @click="salvaSpoolman"
          >
            {{ $t('app.k2.central.ajustes.btn.salvar_reiniciar') }}
          </app-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import FilesMixin from '@/mixins/files'
import K2DeviceMixin from '@/mixins/k2-device'
import { boxAtivoTnn } from './logic'
import {
  aquecerValido, avaliaArquivo, cfsSlots, extrusaoCmd, fbFisicoDe, filamentoSpoolman, leitorGcode, runoutCadeia, spoolTnn,
  type CfsSlot, type ItemArquivo
} from './ajustes'

interface Spool { id: number, remaining_weight?: number, extra?: Record<string, unknown>, filament?: { id?: number } }
interface Filamento { id: number, material?: string, color_hex?: string }

// Completa o card nativo de filamento com o que so a pagina antiga tinha. Carregar,
// descarregar, editar e RFID por slot continuam no card nativo (painel principal).
@Component({})
export default class K2CfsCard extends Mixins(K2CentralMixin, FilesMixin, K2DeviceMixin) {
  pesos: Record<string, number> = {}
  spoolman = 'Spoolman'
  dialogo = false
  url = ''
  rate: string | number = 5
  achados: { url: string, versao?: string }[] = []
  scanMsg = ''
  escaneando = false
  salvando = false
  arquivo = ''
  arquivos: string[] = []
  itens: ItemArquivo[] = []
  resultado = ''
  exMm: string | number = 50
  exVel: string | number = 300
  exTemp: string | number = 220
  confAuto = ''
  confTok = 0
  timer = 0

  mounted () {
    this.estadoSpoolman()
    this.lePesos()
    this.listaArquivos()
    this.timer = window.setInterval(() => { this.lePesos() }, 90000)
  }

  beforeDestroy () {
    clearInterval(this.timer)
  }

  get box () {
    return this.$typedState.printer.printer.box as Record<string, unknown> | undefined
  }

  get sensor () {
    return this.$typedState.printer.printer['filament_switch_sensor filament_sensor']
  }

  get slots () {
    return this.deviceReady ? cfsSlots(this.device.slots, fbFisicoDe(this.box)) : []
  }

  get presentes () {
    return this.slots.filter(s => s.present)
  }

  get clima () {
    const box = this.box || {}
    return Object.keys(box).filter(k => /^T[1-9]$/.test(k)).flatMap(id => {
      const b = box[id] as { temperature?: unknown, dry_and_humidity?: unknown, state?: string } | null
      if (!b || typeof b !== 'object' || (b.state && b.state !== 'connect')) return []
      return [{ id, temp: b.temperature ?? '—', hum: b.dry_and_humidity ?? '—' }]
    })
  }

  // "carregado" so quando o sensor do cabecote confirma (box.filament fica velho)
  get ativoTnn () {
    return this.sensor?.filament_detected ? boxAtivoTnn(this.box) : null
  }

  get bico () {
    const k = !this.sensor ? 'bico_q' : this.sensor.filament_detected ? 'bico_com' : 'bico_sem'
    return this.$tc('app.k2.central.ajustes.label.' + k) + (this.ativoTnn ? ' ' + this.ativoTnn : '')
  }

  get cadeia () {
    const c = runoutCadeia(this.slots, this.ativoTnn)
    if (!c) return ''
    if (!c.reservas.length) return this.$tc('app.k2.central.ajustes.label.sem_reserva')
    return this.$t('app.k2.central.ajustes.label.cadeia', { c: [c.ativo, ...c.reservas].join(' → ') }).toString() +
      this.$tc('app.k2.central.ajustes.label.' + (this.device.auto_refill ? 'troca_auto' : 'troca_off'))
  }

  // ---------- Spoolman ----------
  proxy<T> (method: string, path: string, body?: unknown) {
    return this.k2Api<T>('post', '/server/spoolman/proxy',
      { request_method: method, path, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
  }

  async lePesos () {
    try {
      const spools = await this.proxy<Spool[]>('GET', '/v1/spool')
      const pesos: Record<string, number> = {}
      for (const s of spools) {
        const t = spoolTnn(s)
        if (t && s.remaining_weight != null) pesos[t] = s.remaining_weight
      }
      this.pesos = pesos
    } catch { /* sem Spoolman: so nao mostra o peso */ }
  }

  async estadoSpoolman () {
    try {
      const cfg = await this.k2Api<{ server?: string }>('get', '/server/spoolman_admin/config')
      let conectado = false
      try {
        conectado = !!(await this.k2Api<{ spoolman_connected?: boolean }>('get', '/server/spoolman/status')).spoolman_connected
      } catch { /* sem status */ }
      this.spoolman = !cfg.server
        ? this.$tc('app.k2.central.ajustes.label.sp_configurar')
        : 'Spoolman ' + (conectado ? '✓' : '✗')
    } catch {
      this.spoolman = 'Spoolman ?'
    }
  }

  async abreSpoolman () {
    this.achados = []
    this.scanMsg = ''
    try {
      const cfg = await this.k2Api<{ server?: string, sync_rate?: number }>('get', '/server/spoolman_admin/config')
      this.url = cfg.server || ''
      this.rate = cfg.sync_rate || 5
    } catch {
      this.url = ''
    }
    this.dialogo = true
  }

  async escaneia () {
    this.escaneando = true
    this.achados = []
    this.scanMsg = this.$tc('app.k2.central.ajustes.st.varrendo')
    try {
      const r = await this.k2Api<{ encontrados?: { url: string, versao?: string }[], subnet?: string }>('get', '/server/spoolman_admin/scan')
      this.achados = r.encontrados || []
      this.scanMsg = this.achados.length ? '' : this.$t('app.k2.central.ajustes.st.nenhum', { subnet: r.subnet || '?' }).toString()
      if (this.achados.length === 1) this.url = this.achados[0].url
    } catch (e) {
      this.scanMsg = this.$t('app.k2.central.ajustes.st.scan_falhou', { e: (e as Error).message }).toString()
    } finally {
      this.escaneando = false
    }
  }

  async salvaSpoolman () {
    const url = this.url.trim()
    const rate = Math.max(1, Math.min(60, Number(this.rate) || 5))
    if (!url) { this.k2Log(this.$tc('app.k2.central.ajustes.st.sem_endereco')); return }
    this.salvando = true
    try {
      const r = await this.k2Api<{ server: string }>('post', '/server/spoolman_admin/config', { server: url, sync_rate: rate })
      this.k2Log('[SPOOLMAN] servidor gravado: ' + r.server + ' (Moonraker reiniciando)')
      this.dialogo = false
      this.k2Status(this.$tc('app.k2.central.ajustes.st.moon_reiniciando'), this.$tc('app.k2.central.ajustes.st.moon_det'), 'busy')
      for (let i = 0; i < 20; i++) {
        await new Promise(resolve => setTimeout(resolve, 1500))
        try {
          await this.k2Api('get', '/server/info')
          break
        } catch { /* ainda reiniciando */ }
      }
      this.k2Status(this.$tc('app.k2.central.st.pronta'), this.$tc('app.k2.central.ajustes.st.sp_ok'), 'on')
      this.estadoSpoolman()
      this.lePesos()
    } catch (e) {
      this.k2Log('!! falha ao salvar: ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), (e as Error).message, 'err')
    } finally {
      this.salvando = false
    }
  }

  // acha/cria o vendor pela marca (pra aparecer no Spoolman/Orca)
  async vendor (marca: string | null) {
    if (!marca || /^generic$/i.test(marca)) return null
    try {
      const vs = await this.proxy<{ id: number, name?: string }[]>('GET', '/v1/vendor')
      const ex = vs.find(v => (v.name || '').toLowerCase() === marca.toLowerCase())
      return ex ? ex.id : (await this.proxy<{ id: number }>('POST', '/v1/vendor', { name: marca })).id
    } catch {
      return null
    }
  }

  // cria/atualiza o filament e o spool vinculado por extra.tag=TNN
  async sincroniza (s: CfsSlot) {
    if (k2c.ocupado || !s.type) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.ajustes.msg.sincronizar', { tnn: s.tnn }).toString()))) return
    if (k2c.ocupado) return
    this.k2Trava(true)
    try {
      const dados = filamentoSpoolman(s)
      const vid = await this.vendor(s.brand)
      if (vid) dados.vendor_id = vid
      const spool = (await this.proxy<Spool[]>('GET', '/v1/spool')).find(x => spoolTnn(x) === s.tnn)
      let id: number
      let acao = 'atualizado'
      if (spool?.filament?.id) {
        // ja vinculado: atualiza o filament (mantem o peso do spool)
        await this.proxy('PATCH', '/v1/filament/' + spool.filament.id, dados)
        id = spool.id
      } else {
        let fil: Filamento | undefined
        try {
          fil = (await this.proxy<Filamento[]>('GET', '/v1/filament')).find(f =>
            (f.material || '').toUpperCase() === String(dados.material).toUpperCase() &&
            (f.color_hex || '').toUpperCase() === (dados.color_hex || ''))
        } catch { /* sem lista: cria */ }
        if (fil) await this.proxy('PATCH', '/v1/filament/' + fil.id, dados)
        else fil = await this.proxy<Filamento>('POST', '/v1/filament', { density: 1.24, ...dados })
        id = (await this.proxy<Spool>('POST', '/v1/spool', {
          filament_id: fil.id, initial_weight: 1000, remaining_weight: 1000, extra: { tag: JSON.stringify(s.tnn) }
        })).id
        acao = 'criado'
      }
      this.k2Log('[SPOOLMAN] spool ' + acao + ' (#' + id + ') vinculado a ' + s.tnn)
      this.lePesos()
    } catch (e) {
      this.k2Log('// Spoolman nao sincronizado: ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), (e as Error).message, 'err')
    } finally {
      this.k2Trava(false)
    }
  }

  // ---------- Ferramentas do CFS ----------
  // Releitura de RFID pela 9999 (nao move hardware)
  async relerRfid () {
    if (k2c.ocupado) return
    const tnns = this.presentes.map(s => s.tnn)
    this.k2Log('// RFID: relendo ' + tnns.length + ' slot(s) pela porta 9999...')
    for (const tnn of tnns) {
      try {
        await this.k2Api('post', '/server/k2/cfs/rfid', { tnn })
      } catch (e) {
        this.k2Log('!! RFID ' + tnn + ': ' + (e as Error).message)
      }
    }
  }

  async ferramenta (msg: string, cmd: string, st: string, minutos: number) {
    if (!(await this.k2Autoriza(this.$tc('app.k2.central.ajustes.msg.' + msg)))) return
    this.k2Roda(cmd, this.$tc('app.k2.central.ajustes.st.' + st), minutos)
  }

  // ---------- Extrusao manual ----------
  // k2Roda recusa imprimindo/pausada, entao nao precisa de guarda propria
  extruda (sinal: 1 | -1) {
    const t = this.$typedState.printer.printer.extruder?.temperature ?? 0
    const r = extrusaoCmd(sinal, Number(this.exMm), Number(this.exVel), t)
    if ('erro' in r) {
      const msg = r.erro === 'frio'
        ? this.$t('app.k2.central.cfs.ex_frio', { t: Math.round(t) }).toString()
        : this.$tc('app.k2.central.cfs.ex_' + r.erro + '_inv')
      this.k2Status(this.$tc('app.k2.central.st.bloqueado'), msg, 'err')
      this.k2Log('!! ' + msg)
      return
    }
    this.k2Roda(r.cmd, this.$t('app.k2.central.cfs.' + (sinal < 0 ? 'st_retraindo' : 'st_extrudando'), { n: Number(this.exMm) }).toString(), 3)
  }

  exAquecer () {
    const t = Number(this.exTemp)
    if (!aquecerValido(t)) {
      const msg = this.$tc('app.k2.central.cfs.ex_temp_inv')
      this.k2Status(this.$tc('app.k2.central.st.bloqueado'), msg, 'err')
      this.k2Log('!! ' + msg)
      return
    }
    this.k2Roda('M109 S' + t, this.$t('app.k2.central.cfs.st_aquecendo', { t }).toString(), 8)
  }

  // ---------- Conferir arquivo x CFS ----------
  async listaArquivos () {
    try {
      const l = await this.k2Api<{ path: string, modified?: number }[]>('get', '/server/files/list?root=gcodes')
      this.arquivos = l.filter(f => /\.gcode$/i.test(f.path))
        .sort((a, b) => (b.modified || 0) - (a.modified || 0))
        .slice(0, 25)
        .map(f => f.path)
    } catch {
      this.arquivos = []
    }
  }

  // le o gcode inteiro em streaming (arquivos grandes)
  async leArquivo (path: string, prog: (pc: number) => void) {
    const r = await fetch(await this.createFileUrlWithToken(path, 'gcodes'))
    if (!r.ok || !r.body) throw new Error('HTTP ' + r.status)
    const total = parseInt(r.headers.get('Content-Length') || '0', 10)
    const leitor = leitorGcode()
    const rd = r.body.getReader()
    const dec = new TextDecoder()
    let resto = ''
    let lido = 0
    for (;;) {
      const c = await rd.read()
      if (c.done) break
      lido += c.value.length
      resto += dec.decode(c.value, { stream: true })
      const linhas = resto.split('\n')
      resto = linhas.pop() || ''
      linhas.forEach(leitor.linha)
      if (total) prog(Math.round(100 * lido / total))
    }
    leitor.linha(resto)
    return leitor.fim()
  }

  async confere (path: string, auto: boolean) {
    const tok = ++this.confTok
    this.itens = []
    if (!path) { this.resultado = this.$tc('app.k2.central.ajustes.st.escolha'); return }
    if (!this.deviceReady) { this.resultado = this.$tc('app.k2.central.ajustes.st.sem_cfs'); return }
    const lendo = this.$t('app.k2.central.ajustes.st.lendo', { f: path }).toString()
    this.resultado = lendo
    let lido: { ordem: number[], tipos: string[] | null }
    try {
      lido = await this.leArquivo(path, pc => { if (tok === this.confTok) this.resultado = lendo + ' ' + pc + '%' })
    } catch (e) {
      if (tok === this.confTok) this.resultado = this.$t('app.k2.central.ajustes.st.nao_leu', { e: (e as Error).message }).toString()
      return
    }
    if (tok !== this.confTok) return
    const itens = avaliaArquivo(lido.ordem, lido.tipos, this.slots)
    const erros = itens.filter(x => x.nivel === 'erro')
    let k = 'tudo_certo'
    if (!itens.length) k = 'sem_slot'
    else if (erros.length) k = 'com_erro'
    else if (itens.some(x => x.nivel === 'aviso')) k = 'confira'
    this.itens = itens
    this.resultado = path + ': ' + this.$t('app.k2.central.ajustes.st.' + k, { n: erros.length || itens.length }).toString()
    this.k2Log('// CFS x arquivo ' + path + ': ' + (itens.length ? itens.map(x => x.tnn + '=' + x.nivel).join(' ') : 'sem slots'))
    if (auto) {
      k2c.cfsAlerta = erros.length
        ? this.$t('app.k2.central.ajustes.st.alerta', { l: erros.map(x => x.tnn + ' (nº ' + (x.n + 1) + ')').join(', '), f: path }).toString()
        : ''
    }
  }

  classe (x: ItemArquivo) {
    if (x.nivel === 'erro') return 'error--text'
    return x.nivel === 'aviso' ? 'warning--text' : ''
  }

  linha (x: ItemArquivo) {
    return 'nº ' + (x.n + 1) + ' → ' + x.tnn + ' — ' + this.$t('app.k2.central.ajustes.item.' + x.codigo, {
      n: x.n, c: Math.floor(x.n / 4) + 1, pede: x.pede || '—', tem: x.tem || '—'
    }).toString()
  }

  // confere 1x por arquivo quando o print comeca (espera o CFS responder)
  get impressao () {
    const p = this.$typedState.printer.printer.print_stats
    return JSON.stringify([p?.state || '', p?.filename || '', this.deviceReady])
  }

  @Watch('impressao', { immediate: true })
  onImpressao () {
    const p = this.$typedState.printer.printer.print_stats
    const state = p?.state || ''
    if ((state === 'printing' || state === 'paused') && p?.filename && p.filename !== this.confAuto && this.deviceReady) {
      this.confAuto = p.filename
      this.arquivo = p.filename
      if (!this.arquivos.includes(p.filename)) this.arquivos.unshift(p.filename)
      this.confere(p.filename, true)
    }
    if (state === 'standby' || state === 'complete' || state === 'cancelled') {
      this.confAuto = ''
      k2c.cfsAlerta = ''
    }
  }
}
</script>

<style lang="scss">
.k2c-sw { display: inline-block; width: 12px; height: 12px; border-radius: 50%; border: 1px solid #999; flex: none; }
</style>

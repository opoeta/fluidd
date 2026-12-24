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
        v-for="s in slots"
        :key="s.tnn"
        class="d-flex align-center mt-1"
        style="gap: 8px"
      >
        <span
          class="k2c-sw"
          :style="{ backgroundColor: s.cor || 'transparent' }"
        />
        <span style="flex: 1; min-width: 0">
          <b>{{ s.tnn }}</b> {{ s.present ? s.type || '—' : $t('app.k2.label.empty') }}
          <span
            v-if="s.present && meta(s)"
            class="k2c-det"
          >· {{ meta(s) }}</span>
          <span
            v-if="pesos[s.tnn] != null"
            class="k2c-det"
          >· Spoolman {{ Math.round(pesos[s.tnn]) }} g</span>
        </span>
        <app-btn
          x-small
          outlined
          :disabled="k2.ocupado"
          @click="abreEditor(s)"
        >
          {{ $t(s.present ? 'app.general.btn.edit' : 'app.k2.central.cfs.ed_atribuir') }}
        </app-btn>
        <app-btn
          x-small
          outlined
          :disabled="k2.ocupado"
          :title="$t('app.k2.central.cfs.rfid_tit')"
          @click="rfid([s.tnn])"
        >
          RFID
        </app-btn>
        <app-btn
          v-if="s.present"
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
          @click="rfid(presentes.map(s => s.tnn))"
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
        <div
          v-for="a in avisos"
          :key="a"
          class="warning--text mt-1"
        >
          {{ a }}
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

    <v-dialog
      v-model="edAberto"
      max-width="440"
    >
      <v-card>
        <v-card-title>{{ $t('app.k2.central.cfs.ed_titulo', { tnn: edTnn }) }}</v-card-title>
        <v-card-text>
          <div class="k2c-ed">
            <v-select
              v-model="ed.material"
              :items="edMateriais"
              :label="$t('app.k2.label.type')"
              dense
              hide-details
              outlined
            />
            <label class="d-flex align-center">
              {{ $t('app.k2.label.color') }}
              <input
                v-model="ed.cor"
                type="color"
                class="ml-2"
              >
            </label>
            <v-text-field
              v-model="ed.marca"
              :label="$t('app.k2.label.brand')"
              placeholder="Generic"
              dense
              hide-details
              outlined
            />
            <v-text-field
              v-model="ed.nome"
              :label="$t('app.k2.label.name')"
              dense
              hide-details
              outlined
            />
            <v-text-field
              v-model="ed.tmin"
              type="number"
              step="5"
              :label="$t('app.k2.central.cfs.ed_tmin')"
              dense
              hide-details
              outlined
            />
            <v-text-field
              v-model="ed.tmax"
              type="number"
              step="5"
              :label="$t('app.k2.central.cfs.ed_tmax')"
              dense
              hide-details
              outlined
            />
            <v-text-field
              v-model="ed.pa"
              :label="$t('app.k2.label.pressure')"
              placeholder="0.04"
              dense
              hide-details
              outlined
            />
            <v-checkbox
              v-model="edSpoolman"
              :label="$t('app.k2.central.cfs.ed_spoolman')"
              dense
              hide-details
              class="mt-0"
            />
          </div>
          <p class="k2c-dica mt-3 mb-0">
            {{ $t('app.k2.central.cfs.ed_dica') }}
          </p>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <app-btn @click="edAberto = false">
            {{ $t('app.general.btn.cancel') }}
          </app-btn>
          <app-btn
            color="primary"
            :disabled="k2.ocupado"
            :loading="edSalvando"
            @click="salvaEditor"
          >
            {{ $t('app.k2.central.cfs.ed_aplicar') }}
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
  CFS_MATERIAIS, aquecerValido, avaliaArquivo, cfsEditCorpo, cfsSlots, extrusaoCmd, fbFisicoDe, filamentoSpoolman, leitorGcode,
  filamentoMudou, paChave, paMudou, runoutCadeia, spoolTnn,
  type CfsEdicao, type CfsSlot, type ItemArquivo
} from './ajustes'
import { preVoo } from './extras'

interface Spool { id: number, remaining_weight?: number, extra?: Record<string, unknown>, filament?: Partial<Filamento> }
interface Filamento { id: number, material?: string, color_hex?: string }

// Completa o card nativo de filamento com o que so a pagina antiga tinha. Carregar e
// descarregar continuam no card nativo (painel principal); editar o slot (material, cor,
// temperaturas, PA) e reler o RFID ficam aqui, pelos endpoints /server/k2/cfs/*.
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
  edAberto = false
  edTnn = ''
  ed: CfsEdicao = { material: 'PLA', cor: '#22aa55', marca: '', nome: '', tmin: '', tmax: '', pa: '' }
  avisos: string[] = []
  edSpoolman = true
  edPaAberto = '' // PA do slot ao abrir o editor: so grava pa_<material> se mudar
  edSalvando = false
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
      let voltou = false
      for (let i = 0; i < 20 && !voltou; i++) {
        await new Promise(resolve => setTimeout(resolve, 1500))
        try {
          await this.k2Api('get', '/server/info')
          voltou = true
        } catch { /* ainda reiniciando */ }
      }
      if (voltou) this.k2Status(this.$tc('app.k2.central.st.pronta'), this.$tc('app.k2.central.ajustes.st.sp_ok'), 'on')
      else this.k2Status(this.$tc('app.k2.central.ajustes.st.moon_reiniciando'), this.$tc('app.k2.central.ajustes.st.aguarde'), 'busy')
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
  async gravaSpoolman (s: CfsSlot) {
    const dados = filamentoSpoolman(s)
    const vid = await this.vendor(s.brand)
    if (vid) dados.vendor_id = vid
    const spool = (await this.proxy<Spool[]>('GET', '/v1/spool')).find(x => spoolTnn(x) === s.tnn)
    let id: number
    let acao = 'atualizado'
    // outro material/cor = outro rolo: solta a etiqueta do antigo e cria um novo
    const outro = !!spool?.filament && filamentoMudou(spool.filament, dados)
    if (spool && outro) await this.proxy('PATCH', '/v1/spool/' + spool.id, { extra: { tag: JSON.stringify('') } })
    if (spool?.filament?.id && !outro) {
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
      // filament reaproveitado nao e reescrito: outros rolos podem usar
      if (!fil) fil = await this.proxy<Filamento>('POST', '/v1/filament', { density: 1.24, ...dados })
      id = (await this.proxy<Spool>('POST', '/v1/spool', {
        filament_id: fil.id, initial_weight: 1000, remaining_weight: 1000, extra: { tag: JSON.stringify(s.tnn) }
      })).id
      acao = 'criado'
    }
    this.k2Log('[SPOOLMAN] spool ' + acao + ' (#' + id + ') vinculado a ' + s.tnn)
    this.lePesos()
  }

  async sincroniza (s: CfsSlot) {
    if (k2c.ocupado || !s.type) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.ajustes.msg.sincronizar', { tnn: s.tnn }).toString()))) return
    if (k2c.ocupado) return
    this.k2Trava(true)
    try {
      await this.gravaSpoolman(s)
    } catch (e) {
      this.k2Log('// Spoolman nao sincronizado: ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), (e as Error).message, 'err')
    } finally {
      this.k2Trava(false)
    }
  }

  // ---------- Editor do slot ----------
  meta (s: CfsSlot) {
    const m: string[] = []
    if (s.tmin || s.tmax) m.push((s.tmin || '?') + '–' + (s.tmax || '?') + '°C')
    if (s.pa) m.push('PA ' + s.pa.toFixed(3))
    return m.join(' · ')
  }

  get edMateriais () {
    return CFS_MATERIAIS.includes(this.ed.material) ? CFS_MATERIAIS : [this.ed.material, ...CFS_MATERIAIS]
  }

  abreEditor (s: CfsSlot) {
    this.edTnn = s.tnn
    this.ed = {
      material: (s.type || 'PLA').toUpperCase(),
      cor: s.cor && /^#[0-9a-f]{6}$/i.test(s.cor) ? s.cor.toLowerCase() : '#22aa55',
      marca: s.brand || '',
      nome: s.name || '',
      tmin: s.tmin ?? '',
      tmax: s.tmax ?? '',
      pa: s.pa ?? ''
    }
    this.edPaAberto = String(this.ed.pa)
    this.edAberto = true
  }

  // grava no firmware (arquivos + porta 9999), liga o PA ao START_PRINT e atualiza o Spoolman
  async salvaEditor () {
    if (k2c.ocupado) return
    const tnn = this.edTnn
    const r = cfsEditCorpo(tnn, this.ed)
    if ('erro' in r) {
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), this.$tc('app.k2.central.cfs.ed_erro_' + r.erro), 'err')
      return
    }
    const c = r.corpo
    // editar o slot que esta imprimindo muda a cadeia de runout no meio do print
    const bay = this.$typedState.printer.printer.box?.['T' + tnn[1]]?.filament
    const estado = this.$typedState.printer.printer.print_stats?.state
    if (bay === tnn[2] && estado === 'printing') {
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), this.$tc('app.k2.central.pre.slot_em_uso'), 'err')
      return
    }
    // pausada: trocar o rolo para destravar e legitimo, entao confirma em vez de recusar
    if (bay === tnn[2] && estado === 'paused' && !(await this.k2Confirma(this.$tc('app.k2.central.pre.slot_pausado')))) return
    if (k2c.ocupado) return
    this.k2Trava(true)
    this.edSalvando = true
    try {
      const res = await this.k2Api<{ enviado_9999?: boolean }>('post', '/server/k2/cfs/edit', c)
      this.k2Log('// Slot ' + tnn + ' editado' + (res.enviado_9999 ? ' e sincronizado AO VIVO pela porta 9999' : ' (9999 falhou: pode precisar de restart)'))
      // PA do slot -> pa_<material-base> no save_variables (o START_PRINT aplica sozinho).
      // SAVE_VARIABLE e liberado com impressao em curso, como na pagina antiga.
      const chave = c.pressure && paMudou(c.pressure, this.edPaAberto) ? paChave(c.materialType) : null
      if (chave) {
        try {
          await this.k2Gcode('SAVE_VARIABLE VARIABLE=' + chave + ' VALUE=' + c.pressure, 1)
          this.k2Log('// PA ' + c.pressure + ' salvo p/ START_PRINT (' + chave + ')')
        } catch (e) {
          this.k2Log('// PA salvo no CFS, mas ' + chave + ' falhou: ' + (e as Error).message)
        }
      }
      // Spoolman e best-effort: fora do ar nao desfaz a edicao do CFS
      if (this.edSpoolman) {
        try {
          await this.gravaSpoolman({
            tnn,
            present: true,
            type: c.materialType,
            cor: c.color,
            brand: c.brand || null,
            name: c.name || null,
            tmin: c.minTemp ?? null,
            tmax: c.maxTemp ?? null,
            pa: null
          })
        } catch (e) {
          this.k2Log('// Spoolman nao sincronizado: ' + (e as Error).message + ' (edicao do CFS ok)')
        }
      }
      this.edAberto = false
      this.k2Status(this.$t('app.k2.central.cfs.st_editado', { tnn }).toString(),
        this.$tc('app.k2.central.cfs.' + (res.enviado_9999 ? 'det_vivo' : 'det_sem9999')), res.enviado_9999 ? 'on' : 'err')
    } catch (e) {
      this.k2Log('!! editar ' + tnn + ': ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), (e as Error).message, 'err')
    } finally {
      this.edSalvando = false
      this.k2Trava(false)
    }
  }

  // ---------- Ferramentas do CFS ----------
  // Releitura de RFID pela 9999 (nao move hardware), de um slot ou de todos os presentes
  async rfid (tnns: string[]) {
    if (k2c.ocupado) return
    this.k2Log('// RFID: relendo ' + tnns.length + ' slot(s) pela porta 9999...')
    for (const tnn of tnns) {
      try {
        const r = await this.k2Api<{ ok?: boolean }>('post', '/server/k2/cfs/rfid', { tnn })
        if (!r.ok) this.k2Log('!! RFID ' + tnn + ': a porta 9999 nao aceitou o pedido')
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
    this.avisos = []
    if (!path) { this.resultado = this.$tc('app.k2.central.ajustes.st.escolha'); return }
    if (!this.deviceReady) { this.resultado = this.$tc('app.k2.central.ajustes.st.sem_cfs'); return }
    const lendo = this.$t('app.k2.central.ajustes.st.lendo', { f: path }).toString()
    this.resultado = lendo
    let lido: { ordem: number[], tipos: string[] | null, placa: string | null }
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
    this.avisos = preVoo(
      { placa: lido.placa, mat: (lido.tipos && lido.tipos[lido.ordem[0] || 0]) || '', tnns: itens.map(x => x.tnn) },
      this.$typedState.printer.printer.save_variables?.variables || {},
      this.$typedState.printer.printer.box
    ).map(a => this.$t('app.k2.central.pre.' + a.codigo, { ...a }).toString())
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
.k2c-ed { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: center; }
.k2c-sw { display: inline-block; width: 12px; height: 12px; border-radius: 50%; border: 1px solid #999; flex: none; }
</style>

<template>
  <collapsable-card
    :title="$t('app.k2.central.title.zoffset')"
    icon="$zUp"
    layout-path="central.k2-zoffset-card"
  >
    <template #menu>
      <v-chip
        small
        label
        :color="Math.abs(zo) > 0.0005 ? 'success' : undefined"
        class="mx-2"
      >
        {{ zo.toFixed(3) }}
      </v-chip>
    </template>

    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.zoff')"
        class="k2c-dica"
      />
      <div
        class="d-flex flex-wrap align-center"
        style="gap: 6px"
      >
        <span>{{ $t('app.k2.central.label.offset_z') }}</span>
        <app-btn
          v-for="d in [-0.1, -0.05, -0.01, -0.005]"
          :key="d"
          small
          :disabled="k2.ocupado"
          @click="ajusta(d)"
        >
          − {{ Math.abs(d) }}
        </app-btn>
        <b class="k2c-val">{{ zo.toFixed(3) }} mm</b>
        <app-btn
          v-for="d in [0.005, 0.01, 0.05, 0.1]"
          :key="d"
          small
          :disabled="k2.ocupado"
          @click="ajusta(d)"
        >
          + {{ d }}
        </app-btn>
      </div>
      <div class="k2c-botoes mt-3">
        <app-btn
          :disabled="k2.ocupado"
          @click="leAtual"
        >
          <v-icon left>
            $refresh
          </v-icon>
          {{ $t('app.k2.central.btn.zread') }}
        </app-btn>
        <app-btn
          color="success"
          :disabled="k2.ocupado"
          @click="gravaProbe"
        >
          <v-icon left>
            $save
          </v-icon>
          {{ $t('app.k2.central.btn.zapply') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="k2Roda('SET_GCODE_OFFSET Z=0 MOVE=1', $tc('app.k2.central.st.zerando'), 2)"
        >
          {{ $t('app.k2.central.btn.zzero') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="probeAcc"
        >
          {{ $t('app.k2.central.btn.probeacc') }}
        </app-btn>
      </div>

      <p
        v-safe-html="$t('app.k2.central.dica.zoff_camada')"
        class="k2c-dica mt-4"
      />
      <p
        v-safe-html="$t('app.k2.central.dica.zoff_persistir')"
        class="k2c-dica"
      />
      <div
        class="d-flex flex-wrap align-center"
        style="gap: 10px"
      >
        <v-select
          v-model="placa"
          :items="placaItens"
          :label="$t('app.k2.central.label.placa')"
          dense
          hide-details
          outlined
          class="k2c-sel"
          @change="placaMudou"
        />
        <app-btn
          small
          outlined
          :disabled="k2.ocupado"
          @click="usarPlacaAtual"
        >
          <v-icon
            left
            small
          >
            $refresh
          </v-icon>
          {{ $t('app.k2.central.btn.zc_atual') }}
        </app-btn>
        <v-select
          v-model="mat"
          :items="mats"
          :label="$t('app.k2.central.label.material')"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <app-btn
          color="success"
          :disabled="k2.ocupado"
          @click="salvar"
        >
          <v-icon left>
            $save
          </v-icon>
          {{ $t('app.k2.central.btn.zcsave') }}
        </app-btn>
      </div>
      <div class="k2c-det">
        {{ hint }}
      </div>
      <div
        v-safe-html="estado"
        class="k2c-det"
      />
      <div
        class="d-flex flex-wrap align-center mt-1"
        style="gap: 8px"
      >
        <v-text-field
          v-model="soak"
          type="number"
          :label="$t('app.k2.central.label.soak')"
          :placeholder="$t('app.k2.central.label.auto')"
          min="0"
          max="60"
          step="1"
          dense
          hide-details
          outlined
          class="k2c-sel"
          @focus="soakFoco = true"
          @blur="soakFoco = false"
        />
        <app-btn
          small
          outlined
          :disabled="k2.ocupado"
          @click="salvaSoak"
        >
          {{ $t('app.k2.central.btn.soak_ok') }}
        </app-btn>
        <app-btn
          small
          outlined
          :disabled="k2.ocupado"
          @click="baixar"
        >
          {{ $t('app.k2.central.btn.cal_baixa') }}
        </app-btn>
        <app-btn
          small
          outlined
          :disabled="k2.ocupado"
          @click="abreArquivo"
        >
          {{ $t('app.k2.central.btn.cal_volta') }}
        </app-btn>
        <input
          ref="arq"
          type="file"
          accept=".cfg"
          style="display: none"
          @change="restaurar"
        >
      </div>
      <div class="k2c-dica mt-2">
        <template v-if="lista === null">
          {{ listaMsg }}
        </template>
        <template v-else-if="!lista.length">
          {{ $t('app.k2.central.label.zc_nenhum') }}
        </template>
        <template v-else>
          {{ $t('app.k2.central.label.zc_salvos') }}
          <div
            v-for="k in lista"
            :key="k"
            class="mt-1"
          >
            {{ nome(k) }}: <b>{{ Number(vars[k]).toFixed(3) }} mm</b>
            <app-btn
              x-small
              outlined
              :disabled="k2.ocupado"
              @click="aplicaSalvo(k)"
            >
              {{ $t('app.k2.central.btn.aplicar_agora') }}
            </app-btn>
            <app-btn
              x-small
              outlined
              :disabled="k2.ocupado"
              @click="limpaSalvo(k)"
            >
              {{ $t('app.k2.central.btn.limpar') }}
            </app-btn>
          </div>
        </template>
      </div>

      <div class="k2c-painel">
        <b>🎯 {{ $t('app.k2.central.title.assistente') }}</b>
        <p
          v-safe-html="$t('app.k2.central.dica.zw')"
          class="k2c-dica mt-1"
        />
        <div
          class="d-flex flex-wrap align-center"
          style="gap: 8px"
        >
          <v-text-field
            v-model.number="zwTemp"
            type="number"
            :label="$t('app.k2.central.label.temp_c')"
            step="5"
            dense
            hide-details
            outlined
            class="k2c-num"
          />
          <v-text-field
            v-model.number="zwBed"
            type="number"
            :label="$t('app.k2.central.label.mesa_c')"
            step="5"
            dense
            hide-details
            outlined
            class="k2c-num"
          />
          <app-btn
            color="primary"
            :disabled="k2.ocupado"
            @click="zwStart"
          >
            {{ $t('app.k2.central.btn.zw_start') }}
          </app-btn>
          <app-btn
            outlined
            :disabled="k2.ocupado"
            @click="zwRedraw"
          >
            <v-icon left>
              $refresh
            </v-icon>
            {{ $t('app.k2.central.btn.zw_redraw') }}
          </app-btn>
          <app-btn
            color="success"
            :disabled="k2.ocupado"
            @click="salvar"
          >
            <v-icon left>
              $save
            </v-icon>
            {{ $t('app.k2.central.btn.zw_save') }}
          </app-btn>
          <app-btn
            outlined
            :disabled="k2.ocupado"
            @click="zwEnd"
          >
            {{ $t('app.k2.central.btn.zw_end') }}
          </app-btn>
        </div>
        <p
          v-safe-html="$t('app.k2.central.dica.zw_fluxo')"
          class="k2c-dica mt-1"
        />
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import FilesMixin from '@/mixins/files'
import {
  ZC_LS, ZC_MATS, ZC_KEY_RE, ZW_FIM_CMD, boxAtivoTnn, boxMaterialZc, calValida, placaNome, placasDeVars,
  longeDoCentro, offsetAindaNaoAplicado, soakCmd, zAjustaCmd, zcAplicarCmd, zcChaves, zcLimparCmd, zcMatAtual, zcNome, zcPlacaAtual, zcSalvarCmd,
  zcSalvoDe, zwPatch, zwPreparo, zwSoak, PLACA_DEFAULTS, type Vars
} from './logic'

// Z-offset ao vivo (SET_GCODE_OFFSET, transitorio) + persistencia por placa+material
// (SAVE_VARIABLE zoff_<material>_<placa>, aplicado pelo START_PRINT) + assistente.
@Component({})
export default class K2ZOffsetCard extends Mixins(K2CentralMixin, FilesMixin) {
  vars: Vars = {}
  dispo = false
  labels: Record<string, string> = Object.assign({}, PLACA_DEFAULTS)
  placa = 'textured_pei_plate'
  mat = 'PLA'
  lista: string[] | null = null
  listaMsg = ''
  primeira = true
  ponteiro: string | null = null
  imprimindo = false
  soak = ''
  soakFoco = false
  zwTemp = 220
  zwBed = 60
  zwN = 0
  timer = 0

  mats = ZC_MATS

  get zo () {
    const h = this.$typedState.printer.printer.gcode_move?.homing_origin
    return h ? +h[2] : 0
  }

  get placaItens () {
    return Object.keys(this.labels).map(s => ({ value: s, text: this.labels[s] }))
  }

  nome (k: string) {
    return zcNome(this.labels, k)
  }

  pNome (slug: string) {
    return placaNome(this.labels, slug)
  }

  async mounted () {
    this.montaPlacas()
    if (this.k2KlipperOk) this.lerSalvos()
    // releitura periodica: o START_PRINT grava placa/material no inicio do print
    this.timer = window.setInterval(() => { if (this.k2KlipperOk && !k2c.ocupado) this.lerSalvos() }, 10000)
    // material do slot carregado no CFS (box.T1) pre-seleciona; retry cobre o boot
    for (let tent = 0; tent < 3; tent++) {
      try {
        const q = await this.k2Query({ box: null })
        const hit = boxMaterialZc(q.status.box)
        if (hit) this.mat = hit
        break
      } catch {
        if (tent >= 2) break
        await new Promise(resolve => setTimeout(resolve, 6000))
      }
    }
  }

  beforeDestroy () {
    clearInterval(this.timer)
  }

  @Watch('k2KlipperOk')
  onReady (ok: boolean) {
    if (ok) this.lerSalvos() // re-le toda vez que o Klipper fica ready
  }

  // dropdown: preserva a selecao, ou a ultima lembrada; slug sumiu -> o primeiro
  montaPlacas () {
    let alvo = this.placa
    try { const p = localStorage.getItem(ZC_LS); if (p) alvo = p } catch { /* sem localStorage */ }
    const slugs = Object.keys(this.labels)
    this.placa = slugs.indexOf(alvo) >= 0 ? alvo : slugs[0]
  }

  placaMudou () {
    try { localStorage.setItem(ZC_LS, this.placa) } catch { /* sem localStorage */ }
  }

  get estado () {
    if (!this.dispo) return ''
    const v = zcSalvoDe(this.vars, this.mat, this.placa)
    const soak = typeof this.vars.soak_min === 'number' ? this.vars.soak_min + ' min' : this.$tc('app.k2.central.label.soak_auto')
    const f = typeof this.vars.mesh_scale === 'number' ? this.vars.mesh_scale : 1
    return (v === null
      ? this.$t('app.k2.central.label.sem_offset', { combo: this.mat + ' + ' + this.pNome(this.placa) }).toString()
      : this.$t('app.k2.central.label.vai_imprimir', { v: (v >= 0 ? '+' : '') + v.toFixed(3) }).toString()) +
      ' · mesh ×' + f.toFixed(2) + ' · soak ' + soak
  }

  @Watch('vars')
  onVars () {
    if (!this.soakFoco) this.soak = typeof this.vars.soak_min === 'number' ? String(this.vars.soak_min) : ''
  }

  // ---- placa/material da impressao atual (gravados pelo START_PRINT) ----
  selecionaAtual (comMaterial: boolean) {
    const slug = zcPlacaAtual(this.vars)
    const mat = zcMatAtual(this.vars)
    if (slug) {
      if (!(slug in this.labels)) { this.$set(this.labels, slug, this.pNome(slug)); this.montaPlacas() }
      this.placa = slug
      this.placaMudou()
    }
    if (comMaterial && typeof mat === 'string') this.mat = mat
  }

  hint = ''

  atualizaPlacaAtual (auto: boolean, imprimindo: boolean, autoMat?: boolean) {
    const slug = zcPlacaAtual(this.vars)
    const mat = zcMatAtual(this.vars)
    if (!slug) { this.hint = this.$tc('app.k2.central.label.fatiador_nada'); return }
    if (auto) this.selecionaAtual(!!autoMat)
    else if (!(slug in this.labels)) { this.$set(this.labels, slug, this.pNome(slug)); this.montaPlacas() }
    const matTxt = !mat ? this.$tc('app.k2.central.label.material_q') : (typeof mat === 'string' ? mat : this.$t('app.k2.central.label.fora_lista', { m: mat.fora }).toString())
    const sel = this.placa === slug && (typeof mat !== 'string' || this.mat === mat)
    this.hint = this.$tc(imprimindo ? 'app.k2.central.label.fatiador_atual' : 'app.k2.central.label.fatiador_ultima') +
      this.pNome(slug) + ' · ' + matTxt + this.$tc(sel ? 'app.k2.central.label.selecionados' : 'app.k2.central.label.clique_ler')
  }

  async usarPlacaAtual () {
    if (k2c.ocupado) return
    await this.lerSalvos() // AO VIVO: o START_PRINT acabou de gravar cur_placa/cur_mat
    const slug = zcPlacaAtual(this.vars)
    if (!slug) { this.k2Status(this.$tc('app.k2.central.st.placa_desconhecida'), this.$tc('app.k2.central.st.placa_desconhecida_det'), 'err'); return }
    this.selecionaAtual(true)
    this.atualizaPlacaAtual(false, this.imprimindo)
    const mat = zcMatAtual(this.vars)
    const matTxt = typeof mat === 'string' ? mat : (mat ? this.$t('app.k2.central.label.fora_lista_curto', { m: mat.fora }).toString() : '?')
    this.k2Log('// ' + this.$t('app.k2.central.log.fatiador', { p: this.pNome(slug), m: matTxt }))
    this.k2Status(this.$tc('app.k2.central.st.placa_fatiador'), this.pNome(slug) + ' · ' + matTxt, 'ok')
  }

  async lerSalvos () {
    try {
      const q = await this.k2Query({ save_variables: null, print_stats: ['state'] })
      // objeto ausente NAO da erro: o Moonraker OMITE do status
      if (!q || !q.status || !('save_variables' in q.status)) {
        this.dispo = false
        this.lista = null
        this.listaMsg = this.$tc('app.k2.central.label.persist_indisponivel')
        return
      }
      this.dispo = true
      this.vars = q.status.save_variables?.variables || {}
      this.labels = placasDeVars(this.vars)
      this.montaPlacas()
      const imprimindo = (q.status.print_stats?.state || '') === 'printing'
      this.imprimindo = imprimindo
      // auto-seleciona na 1a leitura E quando o ponteiro placa|material muda (print novo)
      const ponteiro = String(this.vars.cur_placa || '') + '|' + String(this.vars.cur_mat || '')
      const mudou = this.ponteiro !== null && ponteiro !== this.ponteiro
      this.atualizaPlacaAtual(this.primeira || mudou, imprimindo, mudou || (this.primeira && imprimindo))
      const slug = zcPlacaAtual(this.vars)
      if (mudou && slug) this.k2Log('// ' + this.$t('app.k2.central.log.nova_combinacao', { p: this.pNome(slug), m: String(this.vars.cur_mat || '?').toUpperCase() }))
      this.ponteiro = ponteiro
      this.primeira = false
      this.lista = zcChaves(this.vars)
    } catch (e) {
      this.lista = null
      this.listaMsg = this.$t('app.k2.central.label.sem_leitura', { e: (e as Error).message }).toString()
    }
  }

  ajusta (d: number) {
    this.k2Roda(zAjustaCmd(d), this.$t('app.k2.central.st.ajustando', { d }).toString(), 2)
  }

  // le AGORA o offset aplicado + o z_offset salvo no probe (os dois, pra nao confundir)
  async leAtual () {
    this.k2Status(this.$tc('app.k2.central.st.lendo_offset'), null, 'busy')
    try {
      const q = await this.k2Query({ gcode_move: null, configfile: ['settings'] })
      const s = q.status || {}
      const zo = s.gcode_move?.homing_origin ? s.gcode_move.homing_origin[2] : 0
      const cfg = s.configfile?.settings || {}
      let salvo: number | null = null
      let sec: string | null = null
      for (const k of ['prtouch_v3', 'prtouch', 'probe', 'bltouch']) {
        if (cfg[k] && cfg[k].z_offset !== undefined && cfg[k].z_offset !== null) { salvo = Number(cfg[k].z_offset); sec = k; break }
      }
      const msg = this.$t('app.k2.central.st.offset_msg', { zo: zo.toFixed(3) }).toString() +
        (salvo !== null ? this.$t('app.k2.central.st.offset_probe', { sec, v: salvo.toFixed(3) }).toString() : '')
      this.k2Log('// Offset Z: ' + msg)
      this.k2Status(this.$tc('app.k2.central.st.offset_lido'), msg, 'on')
      this.lerSalvos()
    } catch (e) {
      this.k2Log('!! ler offset: ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.st.offset_falha'), (e as Error).message, 'err')
    }
  }

  // guarda anti-dupla-aplicacao: fundir no probe COM offsets salvos aplicaria em dobro
  async gravaProbe () {
    const combos = Object.keys(this.vars).filter(k => ZC_KEY_RE.test(k) && typeof this.vars[k] === 'number')
    if (combos.length && !(await this.k2Confirma(this.$t('app.k2.central.msg.dobro', { n: combos.length, lista: combos.map(k => this.nome(k)).join(', ') }).toString()))) return
    this.k2Roda('Z_OFFSET_APPLY_PROBE', this.$tc('app.k2.central.st.gravando_probe'), 3, () => { k2c.salvarVisivel = true })
  }

  async probeAcc () {
    if (await this.k2PodeMover()) this.k2Roda('PROBE_ACCURACY', this.$tc('app.k2.central.st.probe_acc'), 8)
  }

  salvaSoak () {
    if (k2c.ocupado || !this.dispo) return
    const cmd = soakCmd(String(this.soak ?? ''))
    if (!cmd) { this.k2Status(this.$tc('app.k2.central.st.soak_invalido'), this.$tc('app.k2.central.st.soak_invalido_det'), 'err'); return }
    this.k2Roda(cmd, this.$tc('app.k2.central.st.salvando_soak'), 1, () => this.lerSalvos())
  }

  async baixar () {
    const dia = new Date().toISOString().slice(0, 10)
    try {
      for (const nome of ['k2_vars.cfg', 'printer.cfg']) { // printer.cfg leva o bloco SAVE_CONFIG
        const r = await this.serverFilesGet<Blob>('config/' + nome, { responseType: 'blob' })
        const a = document.createElement('a')
        a.href = URL.createObjectURL(r.data)
        a.download = nome.replace('.cfg', '-' + dia + '.cfg')
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      }
      this.k2Log(this.$tc('app.k2.central.log.baixada'))
    } catch (e) {
      this.k2Status(this.$tc('app.k2.central.st.falha_backup'), (e as Error).message, 'err')
      this.k2Log('!! backup: ' + (e as Error).message)
    }
  }

  abreArquivo () {
    if (!k2c.ocupado) (this.$refs.arq as HTMLInputElement).click()
  }

  async envia (nome: string, txt: string) {
    await this.serverFilesUploadPost(new File([txt], nome, { type: 'text/plain' }), '', 'config')
  }

  async restaurar (ev: Event) {
    const inp = ev.target as HTMLInputElement
    const arq = inp.files?.[0]
    inp.value = ''
    if (!arq || k2c.ocupado) return
    const txt = await arq.text()
    if (!calValida(txt)) { this.k2Status(this.$tc('app.k2.central.st.arq_recusado'), this.$tc('app.k2.central.st.arq_recusado_det'), 'err'); return }
    if (!this.k2SemImpressao()) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.restaurar', { arq: arq.name }).toString()))) return
    this.k2Trava(true)
    try {
      let atual: string | null = null
      try {
        atual = (await this.serverFilesGet<string>('config/k2_vars.cfg', { responseType: 'text' })).data
      } catch (e) {
        // so "nao existe" (404) dispensa a copia; qualquer outra falha aborta
        if ((e as { response?: { status?: number } }).response?.status !== 404) throw e
      }
      // falha ao gravar a copia tambem aborta: nunca sobrescrever sem backup
      if (atual !== null) await this.envia('k2_vars.cfg.antes-restauracao', atual)
      await this.envia('k2_vars.cfg', txt)
      await this.k2FirmwareRestart()
      this.k2Log(this.$tc('app.k2.central.log.restaurado'))
      await new Promise(resolve => setTimeout(resolve, 4000))
      await this.k2EsperaReady(90000)
      await this.lerSalvos()
    } catch (e) {
      this.k2Status(this.$tc('app.k2.central.st.falha_restaurar'), (e as Error).message, 'err')
      this.k2Log('!! restaurar: ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  async aplicaSalvo (k: string) {
    if (k2c.ocupado) return
    const v = +(this.vars[k] as number)
    if (!isFinite(v)) return
    // MOVE=1 so com Z homeado (senao "Must home first")
    let homedz = false
    try { homedz = (await this.k2HomedAxes()).indexOf('z') >= 0 } catch { /* sem leitura: nao move */ }
    this.k2Roda(zcAplicarCmd(v, homedz),
      this.$t('app.k2.central.st.aplicando', { v: v.toFixed(3) }).toString() + (homedz ? '' : this.$tc('app.k2.central.st.sem_mover')), 2)
  }

  async limpaSalvo (k: string) {
    if (k2c.ocupado || !ZC_KEY_RE.test(k)) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.limpar', { combo: this.nome(k) }).toString()))) return
    this.k2Roda(zcLimparCmd(k), this.$t('app.k2.central.st.limpando', { combo: this.nome(k) }).toString(), 2, () => this.lerSalvos())
  }

  async salvar () {
    if (k2c.ocupado) return
    if (!this.dispo) {
      this.k2Log(this.$tc('app.k2.central.log.persist'))
      this.k2Status(this.$tc('app.k2.central.st.persist'), this.$tc('app.k2.central.st.persist_det'), 'err')
      this.lerSalvos()
      return
    }
    const placa = this.placa
    const mat = this.mat
    const k = 'zoff_' + mat.toLowerCase() + '_' + placa
    let v: number
    let aviso = ''
    try {
      const q = await this.k2Query({
        gcode_move: ['homing_origin'], print_stats: ['state', 'filament_used'], toolhead: ['position'], bed_mesh: ['mesh_matrix', 'mesh_min', 'mesh_max']
      })
      v = +((q.status.gcode_move?.homing_origin || [0, 0, 0])[2])
      const ps = q.status.print_stats
      if (offsetAindaNaoAplicado(ps)) {
        this.k2Status(this.$tc('app.k2.central.st.offset_preparo'), this.$tc('app.k2.central.st.offset_preparo_det'), 'err')
        return
      }
      const longe = ps?.state === 'printing' ? longeDoCentro(q.status.toolhead?.position, q.status.bed_mesh) : null
      if (longe) {
        aviso = ' ' + this.$t('app.k2.central.msg.salvar_longe', {
          d: longe.d.toFixed(0),
          x: longe.x.toFixed(0),
          y: longe.y.toFixed(0),
          z: longe.z === null ? '?' : (longe.z >= 0 ? '+' : '') + longe.z.toFixed(3)
        })
      }
    } catch (e) {
      this.k2Log('!! salvar offset: ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.st.falha_ler_offset'), (e as Error).message, 'err')
      return
    }
    if (!isFinite(v)) { this.k2Log('!! salvar offset: leitura invalida'); return }
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.salvar', { v: v.toFixed(3), mat, placa: this.pNome(placa) }).toString() + aviso))) return
    this.k2Roda(zcSalvarCmd(k, v), this.$t('app.k2.central.st.salvando_offset', { v: v.toFixed(3), combo: this.nome(k) }).toString(), 2, () => this.lerSalvos())
  }

  // ---- assistente: patch de 1a camada real no centro ----
  async zwStart () {
    if (k2c.ocupado) return
    if (!(await this.k2NaoImprimindo())) { this.k2Log(this.$tc('app.k2.central.log.zw_imprimindo')); return }
    const t = parseFloat(String(this.zwTemp))
    if (!(t >= 150 && t <= 300)) { this.k2Log(this.$tc('app.k2.central.log.zw_temp')); return }
    // box.filament fica velho: so conta como carregado se o sensor do cabecote confirmar
    const sensor = this.$typedState.printer.printer['filament_switch_sensor filament_sensor']
    if (!(boxAtivoTnn(this.$typedState.printer.printer.box) && sensor?.filament_detected !== false) && !(await this.k2Confirma(this.$tc('app.k2.central.msg.sem_filamento')))) return
    const bed = parseFloat(String(this.zwBed))
    if (!(bed >= 0 && bed <= 110)) { this.k2Log(this.$tc('app.k2.central.log.zw_mesa')); return }
    if (!(await this.k2PodeMover())) return
    let fria = false
    try {
      const q = await this.k2Query({ heater_bed: ['temperature'] })
      fria = (q.status.heater_bed as { temperature: number }).temperature < bed - 5
    } catch (e) {
      this.k2Log('!! Z-offset: ' + (e as Error).message)
      return
    }
    await this.lerSalvos()
    const soak = zwSoak(fria, this.vars, bed)
    const off = zcSalvoDe(this.vars, this.mat, this.placa) || 0
    const escala = typeof this.vars.mesh_scale === 'number' ? this.vars.mesh_scale : 1
    const trim = typeof this.vars.mesh_trim === 'string' ? this.vars.mesh_trim.replace(/[^0-9.,-]/g, '') : ''
    const ph = await this.k2PrefixoHome()
    if (ph) this.k2Log(this.$tc('app.k2.central.log.sem_home'))
    this.k2Roda(ph + zwPreparo(bed, soak, off, escala, trim) + 'M109 S' + t + '\n' + zwPatch(this.zwN++),
      this.$tc('app.k2.central.st.zw_preparando'), 30 + soak)
  }

  async zwRedraw () {
    if (k2c.ocupado || !(await this.k2PodeMover())) return
    this.k2Roda(zwPatch(this.zwN++), this.$tc('app.k2.central.st.zw_redesenhando'), 5)
  }

  zwEnd () {
    if (k2c.ocupado) return
    this.k2Roda(ZW_FIM_CMD, this.$tc('app.k2.central.st.zw_encerrando'), 3)
  }
}
</script>

<style lang="scss">
.k2c-sel { max-width: 260px; }
.k2c-val { font-variant-numeric: tabular-nums; min-width: 80px; text-align: center; }
</style>

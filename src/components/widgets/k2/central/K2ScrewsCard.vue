<template>
  <collapsable-card
    :title="$t('app.k2.central.title.parafusos')"
    icon="$tools"
    layout-path="central.k2-screws-card"
  >
    <template #menu>
      <v-chip
        small
        label
        :color="tag.ok ? 'success' : undefined"
        class="mx-2"
      >
        {{ tag.txt }}
      </v-chip>
    </template>

    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.parafusos')"
        class="k2c-dica"
      />
      <div class="k2c-botoes">
        <app-btn
          color="primary"
          :disabled="k2.ocupado || k2.perfAtivo"
          @click="medir"
        >
          <v-icon left>
            $tools
          </v-icon>
          {{ $t('app.k2.central.btn.medir') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado || k2.perfAtivo"
          @click="remedir"
        >
          {{ $t('app.k2.central.btn.remedir') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado || k2.perfAtivo"
          @click="reler"
        >
          <v-icon left>
            $refresh
          </v-icon>
          {{ $t('app.k2.central.btn.reler') }}
        </app-btn>
        <app-btn
          color="error"
          outlined
          :title="$t('app.k2.central.btn.parar_homing_tip')"
          @click="pararHoming"
        >
          <v-icon left>
            $stop
          </v-icon>
          {{ $t('app.k2.central.btn.parar_homing') }}
        </app-btn>
      </div>

      <div
        class="k2c-mesa-wrap"
        :class="{ 'k2c-velho': k2.nivelMedindo || velho }"
      >
        <div
          v-for="k in ['screw4', 'screw3', 'mesa', 'screw1', 'screw2']"
          :key="k"
          :class="k === 'mesa' ? 'k2c-mesa' : ['k2c-canto', cards[k].cls]"
        >
          <template v-if="k === 'mesa'">
            {{ $t('app.k2.central.label.mesa_frente') }}
          </template>
          <template v-else>
            <h3>{{ $t('app.k2.central.canto.' + k) }}</h3>
            <div
              v-if="cards[k].gauge"
              class="d-flex align-center"
              style="gap: 10px"
            >
              <span v-safe-html="cards[k].gauge" />
              <div>
                <div class="k2c-acao">
                  {{ cards[k].acao }}
                </div>
                <div class="k2c-qtd">
                  {{ cards[k].qtd }}
                </div>
                <div
                  v-safe-html="cards[k].det"
                  class="k2c-det"
                />
              </div>
            </div>
            <template v-else>
              <div class="k2c-acao">
                {{ cards[k].acao }}
              </div>
              <div
                v-if="cards[k].det"
                v-safe-html="cards[k].det"
                class="k2c-det"
              />
            </template>
          </template>
        </div>
      </div>
      <div class="k2c-det">
        {{ idade }}
      </div>

      <div class="k2c-botoes mt-3">
        <app-btn
          color="primary"
          :disabled="k2.ocupado"
          @click="togglePerf"
        >
          {{ $t('app.k2.central.btn.perf') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado || k2.perfAtivo"
          @click="ztilt"
        >
          {{ $t('app.k2.central.btn.ztilt') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado || k2.perfAtivo"
          @click="k2.papelAberto = !k2.papelAberto"
        >
          {{ $t('app.k2.central.btn.papel') }}
        </app-btn>
      </div>

      <k2-perf-wizard
        v-if="k2.perfAberto"
        @fechar="perfFecha"
      />
      <k2-paper-panel
        v-if="k2.papelAberto"
        @fechar="k2.papelAberto = false"
      />
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import axios from 'axios'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import K2PerfWizard from './K2PerfWizard.vue'
import K2PaperPanel from './K2PaperPanel.vue'
import { CANTOS, cardDoCanto, gaugeSVG, graus, nivelVeredito, zBase, ZTILT_CMD, type ScrewResult } from './logic'

@Component({ components: { K2PerfWizard, K2PaperPanel } })
export default class K2ScrewsCard extends Mixins(K2CentralMixin) {
  relogio = 0

  mounted () {
    this.relogio = window.setInterval(() => { k2c.agora = Date.now() }, 30000)
    if (this.k2KlipperOk) this.k2Render().catch(() => {})
  }

  beforeDestroy () {
    clearInterval(this.relogio)
  }

  @Watch('k2KlipperOk')
  onReady (ok: boolean) {
    if (ok) this.k2Render().catch(() => {})
  }

  get velho () {
    return !!k2c.nivelVelho && (k2c.nivelEm == null || k2c.nivelEm <= k2c.nivelVelho.t)
  }

  passesTxt (n: number) {
    return this.$tc('app.k2.central.label.passes', n, { n })
  }

  get idade () {
    if (k2c.nivelMedindo) return this.$tc('app.k2.central.label.medindo')
    let s = ''
    if (k2c.nivelEm != null) {
      const min = Math.floor((k2c.agora - k2c.nivelEm) / 60000)
      s = this.$t('app.k2.central.label.medido', {
        quando: min < 1 ? this.$tc('app.k2.central.label.agora') : this.$t('app.k2.central.label.ha_min', { min }).toString()
      }).toString() + ' · ' + this.passesTxt(k2c.nivelPasses)
    } else if (k2c.nivelPasses) {
      s = this.passesTxt(k2c.nivelPasses) + ' · ' + this.$tc('app.k2.central.label.idade_desconhecida')
    }
    if (this.velho && k2c.nivelVelho) s = this.$t('app.k2.central.label.antigo', { msg: k2c.nivelVelho.msg }).toString() + (s ? ' · ' + s : '')
    return s
  }

  // variacao entre passes: >0,03 = instavel (bico sujo/termica/folga), nao parafuso
  rep (d: { spread?: number }) {
    if (d.spread == null) return ''
    return d.spread > 0.03
      ? this.$t('app.k2.central.label.instavel', { d: d.spread.toFixed(3) }).toString()
      : this.$t('app.k2.central.label.entre_passes', { d: d.spread.toFixed(3), n: k2c.medAgg ? k2c.medAgg.n : k2c.nivelPasses || '?' }).toString()
  }

  grausTxt (raw: string) {
    const { voltas, graus: g } = graus(raw)
    if (voltas > 0) return this.$tc('app.k2.central.label.voltas', voltas, { n: voltas }) + (g > 0 ? ' + ' + g + '°' : '')
    return g + '°'
  }

  get cards () {
    const res = k2c.nivelRes || {}
    const zbase = zBase(res)
    const out: Record<string, { cls: string, acao: string, qtd?: string, det?: string, gauge?: string }> = {}
    for (const k of CANTOS) {
      const c = cardDoCanto(res[k] as ScrewResult | undefined, zbase)
      if (c.tipo === 'vazio') out[k] = { cls: '', acao: '—' }
      else if (c.tipo === 'base') out[k] = { cls: 'base', acao: '🔵 BASE', det: this.$tc('app.k2.central.label.referencia') + this.rep(c) }
      else if (c.tipo === 'girar') {
        out[k] = {
          cls: c.ruim ? 'bad' : 'warn',
          gauge: gaugeSVG(c.gg, c.horario, c.cor),
          acao: this.$tc(c.sobe ? 'app.k2.central.label.subir_canto' : 'app.k2.central.label.descer_canto'),
          qtd: this.grausTxt(c.raw),
          det: this.$t('app.k2.central.label.canto_det', {
            lado: this.$tc(c.sobe ? 'app.k2.central.label.baixo' : 'app.k2.central.label.alto'),
            d: c.delta,
            sentido: this.$tc(c.horario ? 'app.k2.central.label.horario' : 'app.k2.central.label.anti_horario')
          }) + this.rep(c)
        }
      } else if (c.tipo === 'ok') out[k] = { cls: 'ok', acao: '✓ OK', det: this.$t('app.k2.central.label.desvio', { d: c.delta }) + this.rep(c) }
      else out[k] = { cls: 'ok', acao: this.$tc('app.k2.central.label.no_limite'), det: this.$t('app.k2.central.label.desvio_nao_gire', { d: c.delta }) + this.rep(c) }
    }
    return out
  }

  // etiqueta: MESMO dado e MESMA regra dos cards
  get tag () {
    const res = k2c.nivelRes
    if (!res || !Object.keys(res).length) return { txt: '—', ok: false }
    let girar = 0
    let total = 0
    for (const k of CANTOS) {
      const d = res[k]
      if (!d || d.is_base) continue
      total++
      if (nivelVeredito((d.adjust_raw || d.adjust) as string) === 'girar') girar++
    }
    return girar
      ? { txt: this.$t('app.k2.central.label.a_ajustar', { g: girar, t: total }).toString(), ok: false }
      : { txt: this.$tc('app.k2.central.label.todos_ok'), ok: true }
  }

  async medir () {
    if (!k2c.ocupado && await this.k2PodeMover()) this.k2MedirRobusto()
  }

  async remedir () {
    if (!k2c.ocupado && await this.k2PodeMover()) this.k2MedirRapido()
  }

  // Reler = buscar do printer AGORA (descarta o agregado em cache)
  reler () {
    k2c.medAgg = null
    this.k2Render().catch(e => this.k2Log('!! ' + (e as Error).message))
  }

  // SEM guarda de ocupado: o proposito e interromper um homing em curso
  async pararHoming () {
    try {
      await axios.post(this.$typedState.config.apiUrl + '/server/k2/abort_homing')
      this.k2Log(this.$tc('app.k2.central.log.parar_homing'))
      this.k2Status(this.$tc('app.k2.central.st.homing_abortado'), this.$tc('app.k2.central.st.motores_off'), 'on')
    } catch (e) {
      const r = (e as { response?: { status?: number, data?: { error?: { message?: string } } } }).response
      this.k2Log(r
        ? this.$t('app.k2.central.log.parar_homing_erro', { e: r.data?.error?.message || ('HTTP ' + r.status) }).toString()
        : '!! Parar Homing: ' + (e as Error).message)
    }
  }

  // Z_TILT nao grava nada, mas troca a referencia: os cards ficam ANTIGOS
  async ztilt () {
    if (k2c.ocupado || !(await this.k2PodeMover())) return
    this.k2NivelMarcaVelho(this.$tc('app.k2.central.st.velho_ztilt'))
    this.k2Roda(ZTILT_CMD, this.$tc('app.k2.central.st.alinhando'), 15)
  }

  async togglePerf () {
    // com comando em curso, abrir/fechar destravaria os botoes com a sonda em movimento
    if (k2c.ocupado) return
    if (k2c.perfAberto) {
      if (k2c.perfAtivo && !(await this.k2Confirma(this.$tc('app.k2.central.msg.fechar_wizard')))) return
      this.perfFecha()
      return
    }
    k2c.perfAtivo = false
    this.k2Trava(false)
    k2c.perfNovo = true
    k2c.perfAberto = true
  }

  perfFecha () {
    k2c.perfAtivo = false
    this.k2Trava(false)
    k2c.perfAberto = false
  }
}
</script>

<style lang="scss">
.k2c-dica { font-size: .85rem; opacity: .85; }
.k2c-botoes { display: flex; flex-wrap: wrap; gap: 8px; }
.k2c-mesa-wrap { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
.k2c-mesa-wrap.k2c-velho { opacity: .45; transition: opacity .3s; }
.k2c-mesa {
  grid-column: 1 / 3;
  text-align: center;
  border: 1.5px dashed rgba(128, 128, 128, .5);
  border-radius: 6px;
  padding: 14px 8px;
  font-weight: 500;
  font-size: .8rem;
  letter-spacing: .05em;
  opacity: .8;
}
.k2c-canto {
  border-radius: 6px;
  padding: 14px;
  border-left: 4px solid #607d8b;
  min-height: 112px;
  background: rgba(128, 128, 128, .08);
  h3 { font-size: .66rem; opacity: .7; margin-bottom: 8px; letter-spacing: .1em; text-transform: uppercase; font-weight: 500; }
  &.ok { border-left-color: var(--v-success-base); .k2c-acao { color: var(--v-success-base); } }
  &.warn { border-left-color: var(--v-warning-base); .k2c-acao { color: var(--v-warning-base); } }
  &.bad { border-left-color: var(--v-error-base); .k2c-acao { color: var(--v-error-base); } }
  &.base { border-left-color: var(--v-primary-base); .k2c-acao { color: var(--v-primary-base); font-size: 1rem; } }
}
.k2c-acao { font-size: 1.14rem; font-weight: 700; }
.k2c-qtd { font-size: .9rem; margin-top: 3px; font-variant-numeric: tabular-nums; }
.k2c-det { font-size: .75rem; margin-top: 6px; opacity: .8; }
.k2c-gauge { width: 80px; height: 80px; flex: none; }
.k2c-spin { transform-box: fill-box; transform-origin: center; animation: k2c-giro 3s linear infinite; }
.k2c-spin.ccw { animation-direction: reverse; }
@keyframes k2c-giro { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .k2c-spin { animation: none; } }
</style>

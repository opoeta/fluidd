<template>
  <collapsable-card
    :title="$t('app.k2.central.title.shaper')"
    icon="$chart"
    layout-path="central.k2-shaper-card"
  >
    <template #menu>
      <v-chip
        small
        label
        :color="etiqueta ? 'success' : undefined"
        class="mx-2"
      >
        {{ etiqueta || '—' }}
      </v-chip>
    </template>

    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.shaper')"
        class="k2c-dica"
      />
      <div class="k2c-botoes">
        <app-btn
          color="primary"
          :disabled="k2.ocupado"
          @click="calibrar"
        >
          {{ $t('app.k2.central.btn.shaper_auto') }}
        </app-btn>
        <app-btn
          v-for="eixo in ['X', 'Y']"
          :key="eixo"
          :disabled="k2.ocupado"
          @click="testar(eixo)"
        >
          {{ $t('app.k2.central.btn.testar_eixo', { eixo }) }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="k2Roda('ACCELEROMETER_QUERY', $tc('app.k2.central.st.accel_query'), 3)"
        >
          {{ $t('app.k2.central.btn.accq') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="k2Roda('MEASURE_AXES_NOISE', $tc('app.k2.central.st.axes_noise'), 5)"
        >
          {{ $t('app.k2.central.btn.axnoise') }}
        </app-btn>
      </div>

      <div
        class="d-flex align-center mt-3"
        style="gap: 8px"
      >
        <v-select
          v-model="arquivo"
          :items="arquivos"
          :label="$t('app.k2.central.label.grafico')"
          :no-data-text="vazio"
          :placeholder="vazio"
          dense
          hide-details
          outlined
          @change="desenha"
        />
        <app-btn
          small
          outlined
          @click="lista"
        >
          <v-icon
            left
            small
          >
            $refresh
          </v-icon>
          {{ $t('app.k2.central.btn.atualizar') }}
        </app-btn>
      </div>
      <template v-if="grafico">
        <app-chart
          :key="arquivo"
          :data="grafico.source"
          :options="opcoes"
          height="260px"
        />
        <div
          v-if="grafico.pico !== null"
          class="k2c-det"
        >
          {{ $t('app.k2.central.label.pico', { f: Math.round(grafico.pico) }) }}
        </div>
      </template>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import axios from 'axios'
import type { EChartsOption } from 'echarts'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { resSeries, shaperTag } from './calib'

// Input shaper + graficos dos CSVs de /tmp (componente k2_resonances do Moonraker).
// SHAPER_CALIBRATE escreve no printer.cfg mesmo sem SAVE_CONFIG.
@Component({})
export default class K2ShaperCard extends Mixins(K2CentralMixin) {
  arquivos: { value: string, text: string }[] = []
  arquivo = ''
  vazio = ''
  grafico: ReturnType<typeof resSeries> = null

  get etiqueta () {
    return shaperTag(this.$typedState.printer.printer.configfile?.settings?.input_shaper as Record<string, unknown> | undefined)
  }

  get url () {
    return this.$typedState.config.apiUrl + '/server/k2/resonances'
  }

  get opcoes (): EChartsOption {
    const g = this.grafico
    if (!g) return {}
    const cor = this.$vuetify.theme.dark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.55)'
    return {
      animation: false,
      grid: { top: 40, left: 8, right: 16, bottom: 24 },
      legend: { top: 0, textStyle: { color: cor } },
      xAxis: { type: 'value', min: g.fmin, max: g.fmax, axisLabel: { color: cor, formatter: '{value}Hz' }, splitLine: { lineStyle: { opacity: 0.15 } } },
      yAxis: { type: 'value', min: 0, max: 1, show: false },
      series: g.series.map(s => ({
        type: 'line' as const,
        name: s.nome,
        showSymbol: false,
        encode: { x: g.x, y: s.nome },
        color: s.cor,
        lineStyle: { width: s.grossa ? 2.5 : 1.2, type: s.psd ? 'solid' as const : 'dashed' as const },
        markLine: s.grossa && g.pico !== null
          ? { silent: true, symbol: 'none', label: { formatter: '~' + Math.round(g.pico) + ' Hz', color: cor }, lineStyle: { color: cor, type: 'dashed' as const }, data: [{ xAxis: g.pico }] }
          : undefined
      }))
    }
  }

  mounted () {
    this.lista()
  }

  @Watch('k2KlipperOk')
  onReady (ok: boolean) {
    if (ok) this.lista()
  }

  async lista () {
    try {
      const r = await axios.get(this.url)
      const d = r.data.result || r.data
      this.arquivos = (d.arquivos || []).map((a: { nome: string, mtime: number }) => ({
        value: a.nome,
        text: a.nome.replace('.csv', '') + ' — ' + new Date(a.mtime * 1000).toLocaleString('pt-BR')
      }))
      this.vazio = this.$tc('app.k2.central.label.sem_csv')
      // como na pagina: a lista relida volta para o primeiro da lista
      this.arquivo = this.arquivos.length ? this.arquivos[0].value : ''
      await this.desenha()
    } catch {
      this.arquivos = []
      this.arquivo = ''
      this.grafico = null
      this.vazio = this.$tc('app.k2.central.label.sem_componente')
    }
  }

  async desenha () {
    if (!this.arquivo) { this.grafico = null; return }
    try {
      const r = await axios.get(this.url + '/csv', { params: { nome: this.arquivo } })
      const j = r.data.result || r.data
      this.grafico = resSeries(j.colunas || [], j.dados || [])
    } catch (e) {
      this.grafico = null
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.arquivo }).toString(), (e as Error).message, 'err')
      this.k2Log('!! grafico: ' + (e as Error).message)
    }
  }

  depois () {
    this.lista()
    k2c.salvarVisivel = true
  }

  async calibrar () {
    if (await this.k2PodeMover()) this.k2Roda('SHAPER_CALIBRATE', this.$tc('app.k2.central.st.shaper'), 20, () => this.depois())
  }

  async testar (eixo: string) {
    if (await this.k2PodeMover()) {
      this.k2Roda('TEST_RESONANCES AXIS=' + eixo, this.$t('app.k2.central.st.ressonancia', { eixo }).toString(), 15, () => this.depois())
    }
  }
}
</script>

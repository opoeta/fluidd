<template>
  <collapsable-card
    :title="$t('app.k2.central.diario.titulo')"
    icon="$history"
  >
    <v-card-text>
      <div class="d-flex align-center flex-wrap mb-2">
        <span class="text--secondary mr-auto">{{ estado }}</span>
        <app-btn
          small
          class="mr-2"
          @click="le"
        >
          {{ $t('app.k2.central.diario.atualizar') }}
        </app-btn>
        <app-btn
          small
          :disabled="!entradas.length && !slots.length"
          @click="limpa"
        >
          {{ $t('app.k2.central.diario.limpar') }}
        </app-btn>
      </div>

      <v-simple-table
        v-if="entradas.length"
        dense
      >
        <thead>
          <tr>
            <th
              v-for="c in colunas"
              :key="c"
            >
              {{ $t('app.k2.central.diario.' + c) }}
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(e, i) in entradas">
            <tr
              :key="e.t + '-' + i"
              class="k2c-clicavel"
              @click="aberta = aberta === i ? -1 : i"
            >
              <td>{{ quando(e.t) }}</td>
              <td>{{ $t('app.k2.central.diario.tipo_' + e.tipo) }}</td>
              <td>{{ e.codigo || '—' }}</td>
              <td>{{ e.slot || '—' }}</td>
              <td>{{ e.z_offset == null ? '—' : e.z_offset.toFixed(3) }}</td>
              <td>{{ temps(e) }}</td>
            </tr>
            <tr
              v-if="aberta === i"
              :key="e.t + '-d' + i"
            >
              <td
                colspan="6"
                class="text-caption py-2"
              >
                <div>{{ e.arquivo }} · {{ $t('app.k2.central.diario.detalhe', { c: e.camada == null ? '—' : e.camada, m: (e.filamento_mm / 1000).toFixed(1) }) }}</div>
                <div>{{ $t('app.k2.central.diario.sensor') }}: {{ sensorTxt(e.sensor) }} · {{ $t('app.k2.central.diario.umidade') }}: {{ e.umidade || '—' }}</div>
                <div
                  v-for="(l, j) in e.linhas"
                  :key="j"
                >
                  {{ l }}
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </v-simple-table>

      <v-simple-table
        v-if="slots.length"
        dense
        class="mt-3"
      >
        <thead>
          <tr>
            <th>{{ $t('app.k2.central.diario.slot') }}</th>
            <th>{{ $t('app.k2.central.diario.trocas') }}</th>
            <th>{{ $t('app.k2.central.diario.falhas') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="s in slots"
            :key="s.tnn"
          >
            <td>{{ s.tnn }}</td>
            <td>{{ s.trocas }}</td>
            <td :class="{ 'error--text': s.falhas }">
              {{ s.falhas }}
            </td>
          </tr>
        </tbody>
      </v-simple-table>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin from './K2CentralMixin'
import { linhasPorSlot, type Entrada, type Slots } from './extras'

const URL = '/server/database/item?namespace=k2_diario'

@Component({})
export default class K2DiarioCard extends Mixins(K2CentralMixin) {
  entradas: Entrada[] = []
  slots: ReturnType<typeof linhasPorSlot> = []
  estado = ''
  aberta = -1
  colunas = ['quando', 'tipo', 'codigo', 'slot', 'z', 'temps']

  get printState () {
    return this.$typedState.printer.printer.print_stats?.state || ''
  }

  // o componente grava alguns instantes depois da pausa
  @Watch('printState')
  onEstado () {
    setTimeout(() => this.le(), 3000)
  }

  created () {
    this.le()
  }

  async le () {
    try {
      const r = await this.k2Api<{ value?: { entradas?: Entrada[], slots?: Slots } }>('get', URL)
      this.entradas = [...(r.value?.entradas || [])].reverse()
      this.slots = linhasPorSlot(r.value?.slots)
      this.estado = this.entradas.length ? '' : this.$tc('app.k2.central.diario.vazio')
    } catch {
      // 404: nada registrado ainda, ou o componente nao esta instalado
      this.entradas = []
      this.slots = []
      this.estado = this.$tc('app.k2.central.diario.vazio')
    }
    this.aberta = -1
  }

  async limpa () {
    if (!(await this.k2Confirma(this.$tc('app.k2.central.diario.confirma_limpar')))) return
    for (const k of ['entradas', 'slots']) {
      try { await this.k2Api('delete', URL + '&key=' + k) } catch { /* chave ainda nao existe */ }
    }
    this.le()
  }

  quando (t: number) {
    return new Date(t * 1000).toLocaleString(this.$i18n.locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  temps (e: Entrada) {
    return Math.round(e.bico || 0) + '/' + Math.round(e.bico_alvo || 0) + ' · ' + Math.round(e.mesa || 0)
  }

  sensorTxt (v: boolean | null) {
    return v == null ? '—' : this.$tc('app.k2.central.atol.' + (v ? 'com' : 'sem'))
  }
}
</script>

<style lang="scss" scoped>
.k2c-clicavel { cursor: pointer; }
</style>

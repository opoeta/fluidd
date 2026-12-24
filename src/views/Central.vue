<template>
  <div>
    <v-tabs
      v-model="aba"
      class="mb-2"
      show-arrows
    >
      <v-tab>{{ $t('app.k2.central.title.aba_nivelamento') }}</v-tab>
      <v-tab>{{ $t('app.k2.central.title.aba_calibracao') }}</v-tab>
      <v-tab>{{ $t('app.k2.central.ajustes.title.aba_dxc') }}</v-tab>
      <v-tab>{{ $t('app.k2.central.ajustes.title.aba_diag') }}</v-tab>
      <v-tab>{{ $t('app.k2.central.diario.titulo') }}</v-tab>
    </v-tabs>

    <v-alert
      v-if="!klippyReady"
      dense
      text
      type="info"
    >
      {{ $t('app.k2.central.msg.klipper_off') }}
    </v-alert>
    <k2-atolamento-card />
    <k2-leveling-tab v-show="aba === 0" />
    <k2-calibration-tab
      v-show="aba === 1"
      @abrir="abre"
    />
    <k2-dxc-tab v-show="aba === 2" />
    <k2-diag-tab v-show="aba === 3" />
    <k2-diario-card v-if="aba === 4" />
  </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import K2LevelingTab from '@/components/widgets/k2/central/K2LevelingTab.vue'
import K2CalibrationTab from '@/components/widgets/k2/central/K2CalibrationTab.vue'
import K2DxcTab from '@/components/widgets/k2/central/K2DxcTab.vue'
import K2DiagTab from '@/components/widgets/k2/central/K2DiagTab.vue'
import K2DiarioCard from '@/components/widgets/k2/central/K2DiarioCard.vue'
import K2AtolamentoCard from '@/components/widgets/k2/central/K2AtolamentoCard.vue'

@Component({ components: { K2LevelingTab, K2CalibrationTab, K2DxcTab, K2DiagTab, K2DiarioCard, K2AtolamentoCard } })
export default class Central extends Mixins(StateMixin) {
  // lembra a ultima aba (a pagina e remontada a cada queda do websocket)
  aba = Math.min(4, Math.max(0, Number(localStorage.getItem('k2_central_aba')) || 0))

  @Watch('aba')
  onAba (v: number) {
    try { localStorage.setItem('k2_central_aba', String(v)) } catch { /* sem localStorage */ }
  }

  // "Abrir" do passo a passo: troca de aba e rola ate o card
  abre (card: number) {
    this.aba = card >= 4 && card <= 6 ? 0 : 1
    // espera a troca de aba terminar antes de rolar
    setTimeout(() => document.getElementById('k2-card-' + card)?.scrollIntoView({ behavior: 'smooth' }), 300)
  }
}
</script>

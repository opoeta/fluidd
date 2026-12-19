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
    </v-tabs>

    <v-alert
      v-if="!klippyReady"
      dense
      text
      type="info"
    >
      {{ $t('app.k2.central.msg.klipper_off') }}
    </v-alert>
    <k2-leveling-tab v-show="aba === 0" />
    <k2-calibration-tab
      v-show="aba === 1"
      @abrir="abre"
    />
    <k2-dxc-tab v-show="aba === 2" />
    <k2-diag-tab v-show="aba === 3" />
  </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import StateMixin from '@/mixins/state'
import K2LevelingTab from '@/components/widgets/k2/central/K2LevelingTab.vue'
import K2CalibrationTab from '@/components/widgets/k2/central/K2CalibrationTab.vue'
import K2DxcTab from '@/components/widgets/k2/central/K2DxcTab.vue'
import K2DiagTab from '@/components/widgets/k2/central/K2DiagTab.vue'

@Component({ components: { K2LevelingTab, K2CalibrationTab, K2DxcTab, K2DiagTab } })
export default class Central extends Mixins(StateMixin) {
  aba = 0

  // "Abrir" do passo a passo: troca de aba e rola ate o card
  abre (card: number) {
    this.aba = card >= 4 && card <= 6 ? 0 : 1
    // espera a troca de aba terminar antes de rolar
    setTimeout(() => document.getElementById('k2-card-' + card)?.scrollIntoView({ behavior: 'smooth' }), 300)
  }
}
</script>

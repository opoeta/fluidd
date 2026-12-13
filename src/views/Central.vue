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
      <v-tab>{{ $t('app.k2.central.title.aba_restante') }}</v-tab>
    </v-tabs>

    <!-- Abas nativas: nivelamento, calibracao, DXC2/purga/CFS e diagnostico -->
    <v-alert
      v-if="aba < 4 && !klippyReady"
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

    <!-- Restante da Central de Calibracao (k2-improvements): pagina propria servida pelo
         mesmo nginx. v-show mantem o iframe vivo ao trocar de aba. -->
    <iframe
      v-show="aba === 4"
      src="calibra.html"
      :title="$t('app.general.title.central').toString()"
      class="central-frame"
      :style="{ height: `calc(100vh - ${$globals.HEADER_HEIGHT}px - 80px)` }"
    />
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

<style scoped>
  .central-frame {
    display: block;
    width: 100%;
    border: 0;
  }
</style>

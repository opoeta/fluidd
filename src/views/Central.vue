<template>
  <div>
    <v-tabs
      v-model="aba"
      class="mb-2"
    >
      <v-tab>{{ $t('app.k2.central.title.aba_nivelamento') }}</v-tab>
      <v-tab>{{ $t('app.k2.central.title.aba_restante') }}</v-tab>
    </v-tabs>

    <!-- Aba nativa: nivelamento (parafusos, mesh, Z-offset por placa) -->
    <v-alert
      v-if="aba === 0 && !klippyReady"
      dense
      text
      type="info"
    >
      {{ $t('app.k2.central.msg.klipper_off') }}
    </v-alert>
    <k2-leveling-tab v-show="aba === 0" />

    <!-- Restante da Central de Calibracao (k2-improvements): pagina propria servida pelo
         mesmo nginx. v-show mantem o iframe vivo ao trocar de aba. -->
    <iframe
      v-show="aba === 1"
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

@Component({ components: { K2LevelingTab } })
export default class Central extends Mixins(StateMixin) {
  aba = 0
}
</script>

<style scoped>
  .central-frame {
    display: block;
    width: 100%;
    border: 0;
  }
</style>

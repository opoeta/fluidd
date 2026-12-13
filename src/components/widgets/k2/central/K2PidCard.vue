<template>
  <collapsable-card
    :title="$t('app.k2.central.title.pid')"
    icon="$fire"
    layout-path="central.k2-pid-card"
  >
    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.pid')"
        class="k2c-dica"
      />
      <div class="k2c-botoes">
        <app-btn
          v-for="p in pids"
          :key="p.id"
          :disabled="k2.ocupado"
          @click="roda(p)"
        >
          {{ $t('app.k2.central.btn.pid_' + p.id) }}
        </app-btn>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { PIDS, pidCmd } from './calib'

@Component({})
export default class K2PidCard extends Mixins(K2CentralMixin) {
  pids = PIDS

  roda (p: typeof PIDS[number]) {
    this.k2Roda(pidCmd(p.heater, p.alvo), this.$t('app.k2.central.st.pid_' + p.id).toString(), p.min, () => { k2c.salvarVisivel = true })
  }
}
</script>

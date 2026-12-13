<template>
  <div>
    <k2-status-card />

    <collapsable-card
      :title="$t('app.k2.central.ajustes.title.diag')"
      icon="$cog"
      layout-path="central.k2-diag-card"
    >
      <v-card-text>
        <p class="k2c-dica">
          {{ $t('app.k2.central.ajustes.dica.diag') }}
        </p>
        <div class="k2c-botoes">
          <app-btn
            v-for="d in diags"
            :key="d.id"
            :disabled="k2.ocupado"
            @click="roda(d)"
          >
            {{ $t('app.k2.central.ajustes.btn.' + d.id) }}
          </app-btn>
        </div>
      </v-card-text>
    </collapsable-card>
  </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin from './K2CentralMixin'
import K2StatusCard from './K2StatusCard.vue'

// Consultas rapidas; o resultado aparece no console do Fluidd.
@Component({ components: { K2StatusCard } })
export default class K2DiagTab extends Mixins(K2CentralMixin) {
  diags = [
    { id: 'endstops', cmd: 'QUERY_ENDSTOPS', move: false },
    { id: 'probe', cmd: 'QUERY_PROBE', move: false },
    { id: 'filamento', cmd: 'QUERY_FILAMENT_SENSOR SENSOR=filament_sensor', move: false },
    { id: 'ventoinhas', cmd: 'QUERY_FAN_CHECK', move: false },
    { id: 'motor_x', cmd: 'STEPPER_BUZZ STEPPER=stepper_x', move: true },
    { id: 'motor_y', cmd: 'STEPPER_BUZZ STEPPER=stepper_y', move: true }
  ]

  async roda (d: { id: string, cmd: string, move: boolean }) {
    if (d.move && !(await this.k2Autoriza(this.$tc('app.k2.central.ajustes.msg.' + d.id)))) return
    this.k2Roda(d.cmd, this.$tc('app.k2.central.ajustes.st.' + d.id), 3)
  }
}
</script>

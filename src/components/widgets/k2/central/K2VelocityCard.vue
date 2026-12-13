<template>
  <collapsable-card
    :title="$t('app.k2.central.title.velocidade')"
    icon="$speedometer"
    layout-path="central.k2-velocity-card"
  >
    <template #menu>
      <v-chip
        v-if="maxAccel"
        small
        label
        color="success"
        class="mx-2"
      >
        {{ Math.round(maxAccel) }} mm/s2
      </v-chip>
    </template>

    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.velocidade')"
        class="k2c-dica"
      />
      <div
        class="d-flex flex-wrap align-center mb-2"
        style="gap: 8px"
      >
        <v-text-field
          v-model="accel"
          type="number"
          label="Accel"
          min="500"
          max="40000"
          step="500"
          dense
          hide-details
          outlined
          class="k2c-num"
          @focus="foco = true"
          @blur="foco = false"
        />
        <v-text-field
          v-model="scv"
          type="number"
          label="SCV"
          min="1"
          max="30"
          step="1"
          dense
          hide-details
          outlined
          class="k2c-num"
          @focus="foco = true"
          @blur="foco = false"
        />
        <app-btn
          color="success"
          :disabled="k2.ocupado"
          @click="aplicar(+accel, +scv)"
        >
          {{ $t('app.k2.central.btn.aplicar') }}
        </app-btn>
      </div>
      <div class="k2c-botoes">
        <app-btn
          v-for="p in presets"
          :key="p.id"
          small
          outlined
          :disabled="k2.ocupado"
          @click="preset(p)"
        >
          {{ $t('app.k2.central.btn.vel_' + p.id) }}
        </app-btn>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin from './K2CentralMixin'
import { VEL_PRESETS, velCmd } from './calib'

// Limites em tempo real (nao gravam no config).
@Component({})
export default class K2VelocityCard extends Mixins(K2CentralMixin) {
  presets = VEL_PRESETS
  accel = ''
  scv = ''
  foco = false

  get maxAccel (): number {
    return this.$typedState.printer.printer.toolhead?.max_accel || 0
  }

  get atualScv (): number {
    return this.$typedState.printer.printer.toolhead?.square_corner_velocity || 5
  }

  // "scv|accel": um watch so para os dois limites
  get limites () {
    return this.maxAccel + '|' + this.atualScv
  }

  @Watch('limites', { immediate: true })
  onLimites () {
    if (this.foco || !this.maxAccel) return
    this.accel = String(Math.round(this.maxAccel))
    this.scv = String(this.atualScv)
  }

  aplicar (accel: number, scv: number) {
    this.k2Roda(velCmd(accel, scv), this.$t('app.k2.central.st.vel', { a: accel, s: scv }).toString(), 2)
  }

  preset (p: typeof VEL_PRESETS[number]) {
    this.accel = String(p.accel)
    this.scv = String(p.scv)
    this.aplicar(p.accel, p.scv)
  }
}
</script>

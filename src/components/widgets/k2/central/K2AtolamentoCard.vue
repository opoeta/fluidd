<template>
  <v-alert
    v-if="codigo && codigo !== dispensado"
    type="warning"
    text
    dismissible
    @input="dispensado = codigo"
  >
    <div class="font-weight-bold">
      {{ $t('app.k2.central.atol.titulo', { c: 'key' + codigo }) }}
    </div>
    <div>{{ $t('app.k2.central.atol.cod_' + codigo) }}</div>
    <div class="mt-1">
      {{ $t('app.k2.central.atol.' + (imprimindo ? 'imprimindo' : pausado ? 'passos_pausa' : 'passos_livre')) }}
    </div>
    <div class="my-1">
      {{ $t('app.k2.central.atol.sensor') }}: <b>{{ $t('app.k2.central.atol.' + (sensor ? 'com' : 'sem')) }}</b>
      · {{ $t('app.k2.central.atol.bico') }}: <b>{{ Math.round(bico) }} °C</b>
    </div>

    <div
      v-if="!imprimindo"
      class="d-flex flex-wrap align-center"
    >
      <app-btn
        small
        class="mr-2 mb-1"
        :disabled="k2.ocupado"
        @click="aquece(220)"
      >
        {{ $t('app.k2.central.atol.aquecer') }}
      </app-btn>
      <app-btn
        v-if="pausado"
        small
        color="primary"
        class="mr-2 mb-1"
        :disabled="k2.ocupado || !sensor"
        @click="continua"
      >
        {{ $t('app.k2.central.atol.continuar') }}
      </app-btn>
      <template v-else>
        <app-btn
          small
          class="mr-2 mb-1"
          :disabled="k2.ocupado"
          @click="descarrega"
        >
          {{ $t('app.k2.central.atol.descarregar') }}
        </app-btn>
        <app-btn
          small
          class="mr-2 mb-1"
          :disabled="k2.ocupado"
          @click="reinicia"
        >
          {{ $t('app.k2.central.atol.reiniciar') }}
        </app-btn>
        <app-btn
          small
          class="mr-2 mb-1"
          :disabled="k2.ocupado || !klippyReady"
          @click="home"
        >
          {{ $t('app.k2.central.atol.home') }}
        </app-btn>
        <v-select
          v-model="ferramenta"
          :items="ferramentas"
          dense
          hide-details
          class="k2c-tn mr-2 mb-1"
        />
        <app-btn
          small
          class="mr-2 mb-1"
          :disabled="k2.ocupado || sensor"
          @click="carrega"
        >
          {{ $t('app.k2.central.atol.carregar') }}
        </app-btn>
        <app-btn
          small
          class="mb-1"
          :disabled="k2.ocupado"
          @click="aquece(0)"
        >
          {{ $t('app.k2.central.atol.desligar') }}
        </app-btn>
      </template>
    </div>
  </v-alert>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin from './K2CentralMixin'
import { cfsLive } from './cfsLive'
import { codigoAtolamento } from './extras'

@Component({})
export default class K2AtolamentoCard extends Mixins(K2CentralMixin) {
  dispensado: number | null = null
  ferramenta = 0
  ferramentas = Array.from({ length: 8 }, (_, i) => ({ text: 'T' + (Math.floor(i / 4) + 1) + 'ABCD'[i % 4], value: i }))

  get printStats () {
    return this.$typedState.printer.printer.print_stats
  }

  get imprimindo () {
    return this.printStats?.state === 'printing'
  }

  get pausado () {
    return this.printStats?.state === 'paused'
  }

  get codigo () {
    return codigoAtolamento(cfsLive.err?.key, this.printStats?.state, this.printStats?.message)
  }

  get sensor (): boolean {
    return !!this.$typedState.printer.printer['filament_switch_sensor filament_sensor']?.filament_detected
  }

  get bico (): number {
    return this.$typedState.printer.printer.extruder?.temperature || 0
  }

  // falha nova (outro codigo ou a mesma depois de sumir) volta a aparecer
  @Watch('codigo')
  onCodigo (v: number | null) {
    if (!v) this.dispensado = null
  }

  async executa (script: string, minutos: number) {
    this.k2Trava(true)
    try {
      await this.k2Gcode(script, minutos)
    } catch (e) {
      this.k2Status(this.$tc('app.k2.central.atol.falhou'), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  aquece (t: number) {
    this.executa('M104 S' + t, 1)
  }

  async continua () {
    if (!(await this.k2Confirma(this.$tc('app.k2.central.atol.conf_continuar')))) return
    if (!this.k2.ocupado) this.executa('RESUME', 10)
  }

  // nunca durante a pausa: home, reiniciar ou carregar ali perde a peca
  async descarrega () {
    if (!(await this.k2PodeMover())) return
    if (!(await this.k2Confirma(this.$tc('app.k2.central.atol.conf_descarregar')))) return
    if (this.k2.ocupado) return
    const home = (await this.k2HomedAxes()).length < 3 ? 'G28\n' : ''
    this.executa(home + 'SET_GCODE_VARIABLE MACRO=DXC2_END_UNLOAD VARIABLE=attempts VALUE=0\nDXC2_END_UNLOAD', 10)
  }

  async reinicia () {
    if (!this.k2SemImpressao()) return
    if (!(await this.k2Confirma(this.$tc('app.k2.central.atol.conf_reiniciar')))) return
    if (!this.k2.ocupado) this.k2FirmwareRestart()
  }

  async home () {
    if (!(await this.k2PodeMover()) || this.k2.ocupado) return
    this.executa('G28', 8)
  }

  async carrega () {
    if (!(await this.k2PodeMover()) || this.k2.ocupado) return
    const home = (await this.k2HomedAxes()).length < 3 ? 'G28\n' : ''
    this.executa(home + 'T' + this.ferramenta, 10)
  }
}
</script>

<style lang="scss" scoped>
.k2c-tn { max-width: 80px; }
</style>

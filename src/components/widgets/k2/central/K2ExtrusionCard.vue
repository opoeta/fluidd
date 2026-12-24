<template>
  <collapsable-card
    :title="$t('app.k2.central.title.extrusora')"
    icon="$extrude"
    layout-path="central.k2-extrusion-card"
  >
    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.extrusora')"
        class="k2c-dica"
      />
      <div
        class="d-flex flex-wrap align-center mb-2"
        style="gap: 8px"
      >
        <span>1. {{ $t('app.k2.central.label.rot_passo1') }}</span>
        <v-text-field
          v-model="marca"
          type="number"
          min="105"
          max="200"
          step="1"
          suffix="mm"
          :aria-label="$t('app.k2.central.label.rot_passo1')"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
      </div>
      <div
        class="d-flex flex-wrap align-center mb-2"
        style="gap: 8px"
      >
        <span>2.</span>
        <app-btn
          :disabled="k2.ocupado"
          @click="extruda"
        >
          {{ $t('app.k2.central.btn.ext100') }}
        </app-btn>
        <span class="k2c-det mt-0">{{ $t('app.k2.central.label.rot_passo2') }}</span>
      </div>
      <div
        class="d-flex flex-wrap align-center"
        style="gap: 8px"
      >
        <span>3. {{ $t('app.k2.central.label.rot_passo3') }}</span>
        <v-text-field
          v-model="sobra"
          type="number"
          min="0"
          step="0.5"
          suffix="mm"
          placeholder="20"
          :aria-label="$t('app.k2.central.label.rot_passo3')"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
      </div>
      <div
        v-safe-html="texto"
        class="my-2"
        :class="classe"
      />
      <div class="k2c-botoes">
        <app-btn
          color="success"
          :disabled="k2.ocupado || res.tipo !== 'ajustar'"
          @click="aplicar"
        >
          <v-icon left>
            $check
          </v-icon>
          {{ $t('app.k2.central.btn.rot_aplicar') }}
        </app-btn>
        <app-btn
          v-if="salvo !== null"
          outlined
          :disabled="k2.ocupado"
          @click="fabrica"
        >
          {{ $t('app.k2.central.btn.rot_fabrica') }}
        </app-btn>
      </div>
      <div class="k2c-det">
        {{ $t('app.k2.central.label.em_uso') }} <b>{{ emUso ? emUso.toFixed(3) : '—' }}</b> {{ origem }}
      </div>
      <p class="k2c-dica mt-2">
        {{ $t('app.k2.central.dica.rot_depois') }}
      </p>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { EXT100_CMD, rotAplicaCmd, rotCalcula, rotFabricaCmd } from './calib'

// O usuario so mede a sobra; grava em save_variables (rot_dist), reaplicado pelo
// _K2_ROT_APLICA no boot e em todo print.
@Component({})
export default class K2ExtrusionCard extends Mixins(K2CentralMixin) {
  marca = '120'
  sobra = ''

  // valor do printer.cfg (fabrica)
  get fab (): number | null {
    const e = this.$typedState.printer.printer.configfile?.settings?.extruder as { rotation_distance?: number } | undefined
    return e?.rotation_distance ? +e.rotation_distance : null
  }

  get salvo (): number | null {
    const v = (this.$typedState.printer.printer as Record<string, any>).save_variables?.variables?.rot_dist
    return typeof v === 'number' && isFinite(v) ? v : null
  }

  get emUso () {
    return this.salvo ?? this.fab
  }

  get origem () {
    if (!this.emUso) return ''
    if (this.salvo === null) return this.$tc('app.k2.central.label.rot_de_fabrica')
    return this.$tc('app.k2.central.label.rot_salvo') +
      (this.fab ? this.$t('app.k2.central.label.rot_salvo_fab', { v: this.fab.toFixed(3) }).toString() : '')
  }

  get res () {
    return rotCalcula(this.marca, this.sobra, this.emUso)
  }

  get classe () {
    return ({ confira: 'error--text', grande: 'error--text', ok: 'success--text', ajustar: 'warning--text', vazio: '', lendo: '' })[this.res.tipo]
  }

  get texto () {
    const r = this.res
    const k = 'app.k2.central.label.rot_' + r.tipo
    if (!('entrou' in r) && r.tipo !== 'confira') return this.$tc(k)
    if (r.tipo === 'confira') return this.$t(k, { marca: r.marca }).toString()
    if (r.tipo === 'grande') return this.$t(k, { marca: r.marca, entrou: r.entrou.toFixed(1) }).toString()
    return this.$t(k, {
      entrou: r.entrou.toFixed(1),
      dif: Math.abs(r.dif).toFixed(1),
      sentido: this.$tc(r.dif > 0 ? 'app.k2.central.label.a_mais' : 'app.k2.central.label.a_menos'),
      novo: r.novo.toFixed(3),
      uso: (this.emUso as number).toFixed(3)
    }).toString()
  }

  async extruda () {
    const ok = await this.k2Roda(EXT100_CMD, this.$tc('app.k2.central.st.ext100'), 8)
    if (ok === false) await this.k2Gcode('G90\nM104 S0', 1).catch(() => {}) // nao deixa o bico a 220
  }

  async aplicar () {
    const r = this.res
    if (r.tipo !== 'ajustar' || k2c.ocupado) return
    if (!(r.novo >= 5 && r.novo <= 9)) { this.k2Status(this.$tc('app.k2.central.st.rot_faixa'), this.$tc('app.k2.central.st.rot_faixa_det'), 'err'); return }
    const v = r.novo.toFixed(3)
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.rot_aplicar', { v, uso: this.emUso ? this.emUso.toFixed(3) : '?' }).toString()))) return
    this.k2Roda(rotAplicaCmd(v), this.$t('app.k2.central.st.rot_aplicando', { v }).toString(), 2, () => { this.sobra = '' })
  }

  async fabrica () {
    const fab = this.fab
    if (k2c.ocupado || !fab) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.rot_fabrica', { v: fab.toFixed(3) }).toString()))) return
    this.k2Roda(rotFabricaCmd(fab), this.$t('app.k2.central.st.rot_fabrica', { v: fab.toFixed(3) }).toString(), 2)
  }
}
</script>

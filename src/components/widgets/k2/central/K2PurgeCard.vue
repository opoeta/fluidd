<template>
  <collapsable-card
    :title="$t('app.k2.central.ajustes.title.purga')"
    icon="$filament"
    layout-path="central.k2-purge-card"
  >
    <v-card-text>
      <b>{{ $t('app.k2.central.ajustes.title.purga_troca') }}</b>
      <p
        v-safe-html="$t('app.k2.central.ajustes.dica.purga_troca')"
        class="k2c-dica"
      />
      <div class="k2c-botoes align-center mb-4">
        <v-chip
          small
          label
          :color="dispo && piso > 0 ? 'success' : undefined"
        >
          {{ trocaStatus }}
        </v-chip>
        <app-btn
          :color="dispo && piso === 70 ? 'primary' : undefined"
          :disabled="k2.ocupado || !dispo"
          @click="trocaSet(70)"
        >
          {{ $t('app.k2.central.ajustes.btn.piso_70') }}
        </app-btn>
        <app-btn
          :color="dispo && piso === 0 ? 'primary' : undefined"
          :disabled="k2.ocupado || !dispo"
          @click="trocaSet(0)"
        >
          {{ $t('app.k2.central.ajustes.btn.fatiador') }}
        </app-btn>
        <v-text-field
          v-model="mm"
          type="number"
          min="40"
          max="150"
          step="5"
          :label="$t('app.k2.central.ajustes.label.outro_piso')"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <app-btn
          :disabled="k2.ocupado || !dispo || String(mm).trim() === ''"
          @click="trocaSet(Math.round(+mm))"
        >
          {{ $t('app.k2.central.ajustes.btn.aplicar') }}
        </app-btn>
      </div>

      <b>{{ $t('app.k2.central.ajustes.title.purga_inicio') }}</b>
      <p
        v-safe-html="$t('app.k2.central.ajustes.dica.purga_inicio')"
        class="k2c-dica"
      />
      <div class="k2c-botoes align-center">
        <v-chip
          small
          label
          :color="chipPurga"
        >
          {{ purgaStatus }}
        </v-chip>
        <app-btn
          :color="dispo && !sempre ? 'primary' : undefined"
          :disabled="k2.ocupado || !dispo"
          @click="purgaSet(0)"
        >
          {{ $t('app.k2.central.ajustes.btn.inteligente') }}
        </app-btn>
        <app-btn
          :color="dispo && sempre ? 'primary' : undefined"
          :disabled="k2.ocupado || !dispo"
          @click="purgaSet(1)"
        >
          {{ $t('app.k2.central.ajustes.btn.sempre') }}
        </app-btn>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2DxcMixin from './K2DxcMixin'
import { k2c } from './K2CentralMixin'
import { trocaValida } from './ajustes'

// save_variables purga_piso (lido pelo K2_FLUSH) e purga_sempre (lido pelo _BOX_PURGE_ON_CHANGE)
@Component({})
export default class K2PurgeCard extends Mixins(K2DxcMixin) {
  vars: Record<string, unknown> = {}
  dispo = false
  mm = ''
  timer = 0

  mounted () {
    if (this.k2KlipperOk) this.ler()
    this.timer = window.setInterval(() => { if (this.k2KlipperOk && !k2c.ocupado) this.ler() }, 10000)
  }

  beforeDestroy () {
    clearInterval(this.timer)
  }

  @Watch('k2KlipperOk')
  onReady (ok: boolean) {
    if (ok) this.ler()
  }

  get piso () {
    return Number(this.vars.purga_piso) || 0
  }

  get sempre () {
    return Number(this.vars.purga_sempre) === 1
  }

  @Watch('piso')
  onPiso (v: number) {
    this.mm = v > 0 ? String(v) : ''
  }

  get trocaStatus () {
    if (!this.dispo) return this.$tc('app.k2.central.label.persist_indisponivel')
    return this.piso > 0
      ? this.$t('app.k2.central.ajustes.label.piso', { mm: this.piso }).toString()
      : this.$tc('app.k2.central.ajustes.label.fatiador')
  }

  get purgaStatus () {
    if (!this.dispo) return this.$tc('app.k2.central.label.persist_indisponivel')
    const k = this.sempre ? 'sempre' : this.dxc.ativo ? 'inteligente' : 'inteligente_sem_dxc'
    return this.$tc('app.k2.central.ajustes.label.' + k)
  }

  get chipPurga () {
    if (!this.dispo) return undefined
    if (this.sempre) return 'warning'
    return this.dxc.ativo ? 'success' : undefined
  }

  async ler () {
    try {
      const q = await this.k2Query({ save_variables: null })
      // objeto ausente NAO da erro: o Moonraker OMITE do status
      this.dispo = 'save_variables' in q.status
      this.vars = q.status.save_variables?.variables || {}
    } catch {
      this.dispo = false
    }
  }

  trocaSet (mm: number) {
    if (k2c.ocupado || !this.dispo) return
    if (!trocaValida(mm)) {
      this.k2Status(this.$tc('app.k2.central.ajustes.st.piso_invalido'), this.$tc('app.k2.central.ajustes.st.piso_invalido_det'), 'err')
      return
    }
    this.k2Roda('SAVE_VARIABLE VARIABLE=purga_piso VALUE=' + mm,
      mm
        ? this.$t('app.k2.central.ajustes.st.piso', { mm }).toString()
        : this.$tc('app.k2.central.ajustes.st.piso_fatiador'), 1, () => this.ler())
  }

  purgaSet (v: 0 | 1) {
    if (k2c.ocupado || !this.dispo) return
    this.k2Roda('SAVE_VARIABLE VARIABLE=purga_sempre VALUE=' + v,
      this.$tc('app.k2.central.ajustes.st.' + (v ? 'purga_sempre' : 'purga_inteligente')), 1, () => this.ler())
  }
}
</script>

<template>
  <collapsable-card
    :title="$t('app.k2.central.ajustes.title.dxc')"
    icon="$mmu"
    layout-path="central.k2-dxc-card"
  >
    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.ajustes.dica.dxc')"
        class="k2c-dica"
      />
      <div class="k2c-botoes align-center">
        <app-btn
          color="primary"
          :disabled="k2.ocupado || !dxc.plugin || !dxc.lido"
          @click="alterna"
        >
          {{ $t('app.k2.central.ajustes.btn.' + (dxc.ativo ? 'dxc_desativar' : 'dxc_ativar')) }}
        </app-btn>
        <v-chip
          small
          label
          :color="dxc.plugin && dxc.ativo ? 'success' : undefined"
        >
          {{ estado }}
        </v-chip>
        <app-btn
          :disabled="k2.ocupado"
          :aria-label="$t('app.general.btn.refresh')"
          @click="dxcAtualiza"
        >
          <v-icon small>
            $refresh
          </v-icon>
        </app-btn>
      </div>

      <template v-if="dxc.plugin && dxc.ativo">
        <p
          v-safe-html="$t('app.k2.central.ajustes.dica.dxc_corte')"
          class="k2c-dica mt-4"
        />
        <div class="k2c-botoes align-center">
          <app-btn
            color="primary"
            :disabled="k2.ocupado"
            @click="calibrar"
          >
            {{ $t('app.k2.central.ajustes.btn.corte') }}
          </app-btn>
          <v-text-field
            v-for="k in janela"
            :key="k"
            v-model="campos[k]"
            type="number"
            step="0.5"
            :label="k"
            dense
            hide-details
            outlined
            class="k2c-dxc-num"
          />
          <app-btn
            color="success"
            :disabled="k2.ocupado"
            @click="salvar(janela, 'salvando_janela')"
          >
            {{ $t('app.k2.central.ajustes.btn.salvar_janela') }}
          </app-btn>
        </div>

        <p
          v-safe-html="$t('app.k2.central.ajustes.dica.dxc_handoff')"
          class="k2c-dica mt-4"
        />
        <div class="k2c-botoes align-center">
          <v-text-field
            v-for="(step, k) in handoff"
            :key="k"
            v-model="campos[k]"
            type="number"
            :step="step"
            :label="k"
            dense
            hide-details
            outlined
            class="k2c-dxc-num"
          />
          <app-btn
            color="success"
            :disabled="k2.ocupado"
            @click="salvar(Object.keys(handoff), 'salvando_handoff')"
          >
            {{ $t('app.k2.central.ajustes.btn.salvar_handoff') }}
          </app-btn>
        </div>

        <p
          v-safe-html="$t('app.k2.central.ajustes.dica.dxc_troca')"
          class="k2c-dica mt-4"
        />
        <div class="k2c-botoes">
          <app-btn
            v-for="t in tools"
            :key="t"
            small
            :disabled="k2.ocupado"
            @click="roda(t)"
          >
            {{ rotulo(t) }}
          </app-btn>
        </div>
      </template>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2DxcMixin from './K2DxcMixin'
import { k2c } from './K2CentralMixin'
import { DXC_TOOLS, dxcToolCmd } from './ajustes'

// Perfil do box.cfg pro kit DXC2 (plugin k2_dxc2) + corte, handoff e troca.
@Component({})
export default class K2DxcCard extends Mixins(K2DxcMixin) {
  tools = DXC_TOOLS
  janela = ['check_cut_pos_x_min', 'check_cut_pos_x_max']
  handoff = { buffer_empty_len: 0.25, Tn_retrude: 1, Tn_extrude_temp: 5 }
  campos: Record<string, string> = {
    check_cut_pos_x_min: '', check_cut_pos_x_max: '', buffer_empty_len: '', Tn_retrude: '', Tn_extrude_temp: ''
  }

  timer = 0

  mounted () {
    this.dxcAtualiza()
    this.timer = window.setInterval(() => { this.dxcAtualiza() }, 30000)
  }

  beforeDestroy () {
    clearInterval(this.timer)
  }

  // so reescreve o campo quando o valor lido muda: o poll nao apaga o que foi digitado
  @Watch('dxc.vals', { immediate: true })
  onVals (v: Record<string, string>, antes?: Record<string, string>) {
    for (const k of Object.keys(this.campos)) {
      if (v[k] !== undefined && v[k] !== antes?.[k]) this.campos[k] = String(v[k])
    }
  }

  get estado () {
    if (!this.dxc.plugin) return this.$tc('app.k2.central.ajustes.label.dxc_ausente')
    if (this.dxc.lido === false) return this.$tc('app.k2.central.ajustes.label.dxc_sem_leitura')
    if (this.dxc.lido === null) return '—'
    const v = this.dxc.vals
    return this.$tc('app.k2.central.ajustes.label.' + (this.dxc.ativo ? 'dxc_on' : 'dxc_off')) +
      (v.Tn_retrude !== undefined ? ' · Tn_retrude ' + v.Tn_retrude + ' · buffer ' + v.buffer_empty_len : '')
  }

  rotulo (t: string) {
    if (t === 'BOX_CUT_MATERIAL') return this.$tc('app.k2.central.ajustes.btn.cortar')
    if (t === 'DXC2_END_UNLOAD') return this.$tc('app.k2.central.ajustes.btn.unload_dxc')
    return t
  }

  alterna () {
    const ativar = !this.dxc.ativo
    this.dxcAlterna(ativar, this.$tc('app.k2.central.ajustes.msg.' + (ativar ? 'dxc_ativar' : 'dxc_desativar')))
  }

  async calibrar () {
    if (!(await this.k2Autoriza(this.$tc('app.k2.central.ajustes.msg.corte')))) return
    this.k2Roda('CALIBRATE_CUT_POS', this.$tc('app.k2.central.ajustes.st.corte'), 5, () => this.dxcAtualiza())
  }

  salvar (chaves: string[], msg: string) {
    this.dxcSalvar(chaves.map(k => [k, this.campos[k]]), this.$tc('app.k2.central.ajustes.st.' + msg))
  }

  async roda (tool: string) {
    if (k2c.ocupado || !(await this.k2Autoriza(this.$t('app.k2.central.ajustes.msg.tool', { cmd: tool }).toString()))) return
    // carregar sem home deixa o cabecote sem posicao e derruba o Klipper: G28 antes do T<n>
    const pre = /^T\d$/.test(tool) ? await this.k2PrefixoHome() : ''
    this.k2Roda(pre + dxcToolCmd(tool), 'DXC2: ' + tool, 12, () => this.dxcAtualiza())
  }
}
</script>

<style lang="scss">
.k2c-dxc-num { max-width: 180px; }
</style>

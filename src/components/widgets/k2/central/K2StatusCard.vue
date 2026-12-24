<template>
  <div>
    <v-alert
      v-if="k2.cfsAlerta"
      dense
      text
      type="warning"
      dismissible
      @input="k2.cfsAlerta = ''"
    >
      {{ k2.cfsAlerta }}
    </v-alert>
    <v-alert
      v-if="vivo"
      dense
      text
      type="info"
    >
      <b>CFS{{ cfs.movendo ? ' ' + cfs.movendo : '' }}:</b> {{ etapa }}
      <small>({{ cfs.feed }})</small>
    </v-alert>
    <v-alert
      v-if="erroTxt"
      dense
      text
      type="error"
      dismissible
      @input="fechaErro"
    >
      <b>{{ $t('app.k2.central.cfs.erro', { k: cfs.err?.key }) }}</b>{{ erroTxt }}
      <template v-if="entupido">
        — {{ $t('app.k2.central.cfs.entupimento') }}
      </template>
    </v-alert>
    <v-card
      outlined
      class="k2c-status mb-2 mb-md-4 px-3 py-2"
    >
      <span
        class="k2c-dot"
        :class="estado.modo"
      />
      <div class="k2c-status-txt">
        <b>{{ estado.titulo }}</b>
        <span class="k2c-det mt-0">{{ estado.detalhe }}</span>
      </div>
      <app-btn
        v-if="k2.salvarVisivel"
        color="success"
        :disabled="k2.ocupado"
        @click="salvar"
      >
        <v-icon left>
          $save
        </v-icon>
        {{ $t('app.k2.central.btn.salvar') }}
      </app-btn>
    </v-card>
  </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { meshParcial } from './logic'
import { cfsLive, erroEntupimento, erroId, etapaAtiva, startCfsLive } from './cfsLive'

// Barra de status + SALVAR, a mesma nas abas nativas da Central.
@Component({})
export default class K2StatusCard extends Mixins(K2CentralMixin) {
  parar: (() => void) | null = null

  // faixas ao vivo do CFS pela porta 9999 (so leitura), no topo de todas as abas
  mounted () {
    let host = window.location.hostname
    try { host = new URL(this.$typedState.config.apiUrl).hostname || host } catch { /* apiUrl relativa */ }
    this.parar = startCfsLive(host)
  }

  beforeDestroy () {
    this.parar?.()
  }

  get cfs () {
    return cfsLive
  }

  // Fora de uma acao a barra segue a impressora (como o polling da pagina antiga): um
  // "Concluido" velho nao pode ficar com o Klipper caido ou no meio de um print.
  // Uma falha fica ate a proxima acao.
  get estado () {
    const p = this.$typedState.printer.printer
    if (k2c.ocupado) return { titulo: k2c.fazendo, detalhe: p.display_status?.message || k2c.detalhe, modo: k2c.modo }
    if (k2c.modo === 'err') return { titulo: k2c.fazendo, detalhe: k2c.detalhe, modo: k2c.modo }
    if (!this.k2KlipperOk) return { titulo: this.$tc('app.k2.central.st.klipper_fora'), detalhe: this.$tc('app.k2.central.st.klipper_fora_det'), modo: 'err' }
    if (this.k2PcAgora()) return { titulo: this.$tc('app.k2.central.st.imprimindo'), detalhe: this.$tc('app.k2.central.st.imprimindo_det'), modo: 'busy' }
    const quente = (p.extruder?.target ?? 0) > 0 || (p.heater_bed?.target ?? 0) > 0
    return {
      titulo: k2c.fazendo || this.$tc('app.k2.central.st.pronta'),
      detalhe: [k2c.detalhe, quente ? this.$tc('app.k2.central.st.aquecedores') : ''].filter(Boolean).join(' · '),
      modo: k2c.modo
    }
  }

  get vivo () {
    return etapaAtiva(cfsLive.feed, cfsLive.conectado)
  }

  get etapa () {
    const f = cfsLive.feed
    const k = 'app.k2.central.cfs.etapa_' + f
    return this.$te(k) ? this.$tc(k) : this.$t('app.k2.central.cfs.etapa_n', { n: f }).toString()
  }

  get erroTxt () {
    const e = cfsLive.err
    if (!e || !Number(e.key) || erroId(e) === cfsLive.fechado) return ''
    const det = typeof e.value === 'string' ? e.value.trim() : ''
    return det ? ': ' + det : ' (' + this.$tc('app.k2.central.cfs.veja_tela') + ')'
  }

  get entupido () {
    return erroEntupimento(cfsLive.err)
  }

  fechaErro () {
    cfsLive.fechado = erroId(cfsLive.err)
  }

  // mesh "default" parcial (sobra de print adaptativo) seria gravado no printer.cfg
  async salvar () {
    let parcial = false
    try {
      const q = await this.k2Query({ bed_mesh: ['profiles'], configfile: ['settings'] })
      parcial = meshParcial(q.status.bed_mesh?.profiles, q.status.configfile?.settings?.bed_mesh)
    } catch { /* sem leitura: segue como na pagina antiga */ }
    if (parcial && !(await this.k2Confirma(this.$tc('app.k2.central.msg.mesh_parcial')))) return
    k2c.salvarVisivel = false
    this.k2Roda('SAVE_CONFIG', this.$tc('app.k2.central.st.salvando_config'), 3, () => this.k2ResetaMotores())
  }
}
</script>

<style lang="scss">
.k2c-status { display: flex; align-items: center; gap: 10px; }
.k2c-status-txt { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.k2c-dot { width: 10px; height: 10px; border-radius: 50%; background: #9e9e9e; flex: none; }
.k2c-dot.on, .k2c-dot.ok { background: var(--v-success-base); }
.k2c-dot.busy { background: var(--v-warning-base); }
.k2c-dot.err { background: var(--v-error-base); }
</style>

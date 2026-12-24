<template>
  <collapsable-card
    :title="$t('app.k2.central.title.correias')"
    icon="$tune"
    layout-path="central.k2-belt-card"
  >
    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.correias')"
        class="k2c-dica"
      />
      <div
        class="d-flex flex-wrap align-center"
        style="gap: 8px"
      >
        <app-btn
          :disabled="k2.ocupado"
          @click="ler"
        >
          <v-icon left>
            $refresh
          </v-icon>
          {{ $t('app.k2.central.btn.belt_ler') }}
        </app-btn>
        <v-text-field
          v-model="x"
          type="number"
          step="5"
          :label="$t('app.k2.central.label.tensao', { eixo: 'X' })"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <v-text-field
          v-model="y"
          type="number"
          step="5"
          :label="$t('app.k2.central.label.tensao', { eixo: 'Y' })"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <app-btn
          color="success"
          :disabled="k2.ocupado"
          @click="aplicar"
        >
          <v-icon left>
            $check
          </v-icon>
          {{ $t('app.k2.central.btn.aplicar') }}
        </app-btn>
      </div>
      <div class="k2c-det">
        {{ saida }}
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import Vue from 'vue'
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { beltCmds, parseBelt } from './calib'

// Tensor de correia motorizado (BELT_MDL_*).
@Component({})
export default class K2BeltCard extends Mixins(K2CentralMixin) {
  x = ''
  y = ''
  saida = ''

  async ler () {
    if (k2c.ocupado) return
    try {
      await this.k2Gcode('BELT_MDL_INFO MDL_NAME=mdlx', 1)
      await this.k2Gcode('BELT_MDL_INFO MDL_NAME=mdly', 1)
      const d = await Vue.$socket.emit('server.gcode_store', { params: { count: 60 } })
      const { x, y } = parseBelt((d.gcode_store || []).map(m => m.message))
      this.saida = this.$t('app.k2.central.label.tensao_atual', { x: x != null ? x + ' N' : '?', y: y != null ? y + ' N' : '?' }).toString()
      if (x != null && !String(this.x).trim()) this.x = String(x)
      if (y != null && !String(this.y).trim()) this.y = String(y)
      this.k2Log('// ' + this.saida)
    } catch (e) {
      this.k2Log('!! belt: ' + (e as Error).message)
    }
  }

  async aplicar () {
    if (k2c.ocupado) return
    if (!(await this.k2NaoImprimindo())) { this.k2Log(this.$tc('app.k2.central.log.impressao_abortado')); return }
    const cmds = beltCmds(this.x, this.y)
    if (!cmds.length) {
      // o console nao fica mais na mesma tela: o aviso vai tambem para a barra de status
      const msg = this.$tc('app.k2.central.log.belt_informe')
      this.k2Status(this.$tc('app.k2.central.st.bloqueado'), msg.replace(/^!! /, ''), 'err')
      this.k2Log(msg)
      return
    }
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.belt', { x: cmds.map(c => c.eixo + '=' + c.v + 'N').join(' ') }).toString()))) return
    this.k2Trava(true)
    try {
      for (const c of cmds) {
        await this.k2Gcode(c.cmd, 2)
        this.k2Log('// ' + c.cmd)
      }
      this.k2Status(this.$tc('app.k2.central.st.tensao_ok'), this.$tc('app.k2.central.st.tensao_ok_det'), 'on')
      setTimeout(() => this.ler(), 1500)
    } catch (e) {
      this.k2Log('!! belt set: ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.st.tensao_falha'), (e as Error).message, 'err')
    } finally {
      this.k2Trava(false)
    }
  }
}
</script>

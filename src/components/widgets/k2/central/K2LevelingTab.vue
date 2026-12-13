<template>
  <div>
    <v-card
      outlined
      class="k2c-status mb-2 mb-md-4 px-3 py-2"
    >
      <span
        class="k2c-dot"
        :class="k2.modo"
      />
      <div class="k2c-status-txt">
        <b>{{ k2.fazendo || $t('app.k2.central.st.pronta') }}</b>
        <span class="k2c-det mt-0">{{ k2.detalhe }}</span>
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

    <v-row :dense="$vuetify.breakpoint.smAndDown">
      <v-col
        cols="12"
        lg="6"
      >
        <k2-screws-card class="mb-2 mb-md-4" />
        <k2-z-offset-card class="mb-2 mb-md-4" />
      </v-col>
      <v-col
        cols="12"
        lg="6"
      >
        <k2-mesh-card class="mb-2 mb-md-4" />
        <bed-mesh-card
          v-if="supportsBedMesh"
          fullscreen
        />
      </v-col>
    </v-row>
  </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import K2ScrewsCard from './K2ScrewsCard.vue'
import K2MeshCard from './K2MeshCard.vue'
import K2ZOffsetCard from './K2ZOffsetCard.vue'
import BedMeshCard from '@/components/widgets/bedmesh/BedMeshCard.vue'
import { meshParcial } from './logic'

@Component({ components: { K2ScrewsCard, K2MeshCard, K2ZOffsetCard, BedMeshCard } })
export default class K2LevelingTab extends Mixins(K2CentralMixin) {
  get supportsBedMesh () {
    return this.$typedGetters['mesh/getSupportsBedMesh']
  }

  // SAVE_CONFIG reinicia so o processo do Klipper: o home seguinte pode andar ao
  // contrario. Um FIRMWARE_RESTART depois resolve.
  async resetaMotores () {
    await new Promise(resolve => setTimeout(resolve, 15000))
    if (!(await this.k2EsperaReady(90000))) { this.k2Log(this.$tc('app.k2.central.log.desligue_chave')); return }
    try {
      await this.k2FirmwareRestart()
      this.k2Log(this.$tc('app.k2.central.log.fw_restart'))
    } catch {
      this.k2Log(this.$tc('app.k2.central.log.fw_restart_falhou'))
    }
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
    this.k2Roda('SAVE_CONFIG', this.$tc('app.k2.central.st.salvando_config'), 3, () => this.resetaMotores())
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

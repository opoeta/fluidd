<template>
  <collapsable-card
    :title="$t('app.k2.central.title.mesh')"
    icon="$bedMesh"
    layout-path="central.k2-mesh-card"
  >
    <template #menu>
      <v-chip
        small
        label
        :color="faixa ? 'success' : undefined"
        class="mx-2"
      >
        {{ faixa ? (faixa.max - faixa.min).toFixed(3) + ' mm' : $t('app.k2.central.label.sem_mesh') }}
      </v-chip>
    </template>

    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.mesh')"
        class="k2c-dica"
      />
      <div
        v-if="faixa"
        class="k2c-det mb-2"
      >
        min {{ faixa.min.toFixed(3) }} · max {{ faixa.max.toFixed(3) }}
      </div>
      <div class="k2c-botoes">
        <app-btn
          color="primary"
          :disabled="k2.ocupado"
          @click="criar"
        >
          <v-icon left>
            $bedMesh
          </v-icon>
          {{ $t('app.k2.central.btn.mesh_criar') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="seNecessario"
        >
          {{ $t('app.k2.central.btn.mesh_60') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="k2Roda('BED_MESH_OUTPUT', $tc('app.k2.central.st.mesh_lendo'), 2)"
        >
          {{ $t('app.k2.central.btn.mesh_valores') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="k2Roda('BED_MESH_CLEAR', $tc('app.k2.central.st.mesh_limpando'), 2)"
        >
          {{ $t('app.k2.central.btn.mesh_limpar') }}
        </app-btn>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { MESH_CAL_CMD, MESH_IF_NEEDED_CMD, meshFaixa } from './logic'

// O desenho da malha e o card nativo do Fluidd (BedMeshCard), ao lado.
@Component({})
export default class K2MeshCard extends Mixins(K2CentralMixin) {
  get faixa () {
    return meshFaixa(this.$typedState.printer.printer.bed_mesh)
  }

  async criar () {
    if (await this.k2PodeMover()) {
      this.k2Roda(MESH_CAL_CMD, this.$tc('app.k2.central.st.mesh_criando'), 25, () => { k2c.salvarVisivel = true })
    }
  }

  async seNecessario () {
    if (await this.k2PodeMover()) this.k2Roda(MESH_IF_NEEDED_CMD, this.$tc('app.k2.central.st.mesh_60'), 25)
  }
}
</script>

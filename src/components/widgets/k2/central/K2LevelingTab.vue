<template>
  <div>
    <k2-status-card />

    <v-row :dense="$vuetify.breakpoint.smAndDown">
      <v-col
        cols="12"
        lg="6"
      >
        <div
          id="k2-card-4"
          class="mb-2 mb-md-4"
        >
          <k2-screws-card />
        </div>
        <div
          id="k2-card-6"
          class="mb-2 mb-md-4"
        >
          <k2-z-offset-card />
        </div>
      </v-col>
      <v-col
        cols="12"
        lg="6"
      >
        <div
          id="k2-card-5"
          class="mb-2 mb-md-4"
        >
          <k2-mesh-card />
        </div>
        <bed-mesh-card
          v-if="supportsBedMesh"
          fullscreen
        />
      </v-col>
    </v-row>
  </div>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'
import K2StatusCard from './K2StatusCard.vue'
import K2ScrewsCard from './K2ScrewsCard.vue'
import K2MeshCard from './K2MeshCard.vue'
import K2ZOffsetCard from './K2ZOffsetCard.vue'
import BedMeshCard from '@/components/widgets/bedmesh/BedMeshCard.vue'

@Component({ components: { K2StatusCard, K2ScrewsCard, K2MeshCard, K2ZOffsetCard, BedMeshCard } })
export default class K2LevelingTab extends Vue {
  get supportsBedMesh () {
    return this.$typedGetters['mesh/getSupportsBedMesh']
  }
}
</script>

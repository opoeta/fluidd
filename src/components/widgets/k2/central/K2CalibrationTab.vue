<template>
  <div>
    <k2-status-card />

    <v-row :dense="$vuetify.breakpoint.smAndDown">
      <v-col
        cols="12"
        lg="6"
      >
        <k2-steps-card
          class="mb-2 mb-md-4"
          @abrir="$emit('abrir', $event)"
        />
        <div
          id="k2-card-1"
          class="mb-2 mb-md-4"
        >
          <k2-belt-card />
        </div>
        <div
          id="k2-card-2"
          class="mb-2 mb-md-4"
        >
          <k2-shaper-card />
        </div>
        <div
          id="k2-card-3"
          class="mb-2 mb-md-4"
        >
          <k2-pid-card />
        </div>
      </v-col>
      <v-col
        cols="12"
        lg="6"
      >
        <k2-pa-card class="mb-2 mb-md-4" />
        <k2-extrusion-card class="mb-2 mb-md-4" />
        <k2-primeira-camada-card class="mb-2 mb-md-4" />
        <k2-velocity-card class="mb-2 mb-md-4" />
      </v-col>
    </v-row>
  </div>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'
import K2StatusCard from './K2StatusCard.vue'
import K2StepsCard from './K2StepsCard.vue'
import K2BeltCard from './K2BeltCard.vue'
import K2ShaperCard from './K2ShaperCard.vue'
import K2PidCard from './K2PidCard.vue'
import K2PaCard from './K2PaCard.vue'
import K2ExtrusionCard from './K2ExtrusionCard.vue'
import K2VelocityCard from './K2VelocityCard.vue'
import K2PrimeiraCamadaCard from './K2PrimeiraCamadaCard.vue'

@Component({
  components: { K2StatusCard, K2StepsCard, K2BeltCard, K2ShaperCard, K2PidCard, K2PaCard, K2ExtrusionCard, K2VelocityCard, K2PrimeiraCamadaCard }
})
export default class K2CalibrationTab extends Vue {}
</script>

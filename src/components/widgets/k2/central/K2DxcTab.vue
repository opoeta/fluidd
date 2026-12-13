<template>
  <div>
    <k2-status-card />

    <v-row :dense="$vuetify.breakpoint.smAndDown">
      <v-col
        cols="12"
        lg="6"
      >
        <k2-purge-card class="mb-2 mb-md-4" />
        <k2-dxc-card class="mb-2 mb-md-4" />
        <k2-dxc-wizard-card class="mb-2 mb-md-4" />
      </v-col>
      <v-col
        cols="12"
        lg="6"
      >
        <k2-cfs-card class="mb-2 mb-md-4" />
        <k2-features-card class="mb-2 mb-md-4" />
      </v-col>
    </v-row>
  </div>
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'
import K2StatusCard from './K2StatusCard.vue'
import K2PurgeCard from './K2PurgeCard.vue'
import K2DxcCard from './K2DxcCard.vue'
import K2DxcWizardCard from './K2DxcWizardCard.vue'
import K2CfsCard from './K2CfsCard.vue'
import K2FeaturesCard from './K2FeaturesCard.vue'

@Component({
  components: { K2StatusCard, K2PurgeCard, K2DxcCard, K2DxcWizardCard, K2CfsCard, K2FeaturesCard }
})
export default class K2DxcTab extends Vue {}
</script>

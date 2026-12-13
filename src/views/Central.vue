<template>
  <!-- Central de Calibracao (k2-improvements): pagina propria servida pelo mesmo nginx -->
  <iframe
    src="calibra.html"
    :title="$t('app.general.title.central').toString()"
    class="central-frame"
    :style="{ height: `calc(100vh - ${$globals.HEADER_HEIGHT}px - 32px)` }"
  />
</template>

<script lang="ts">
import { Component, Vue } from 'vue-property-decorator'

@Component({})
export default class Central extends Vue {
}
</script>

<style scoped>
  .central-frame {
    display: block;
    width: 100%;
    border: 0;
  }
</style>

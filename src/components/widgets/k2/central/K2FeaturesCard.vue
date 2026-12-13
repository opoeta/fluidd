<template>
  <collapsable-card
    :title="$t('app.k2.central.ajustes.title.recursos')"
    icon="$chip"
    layout-path="central.k2-features-card"
  >
    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.ajustes.dica.recursos')"
        class="k2c-dica"
      />
      <div class="k2c-botoes align-center">
        <v-chip
          small
          label
        >
          {{ estado }}
        </v-chip>
        <app-btn
          :disabled="k2.ocupado"
          :aria-label="$t('app.general.btn.refresh')"
          @click="atualiza"
        >
          <v-icon small>
            $refresh
          </v-icon>
        </app-btn>
      </div>
      <div
        v-for="(f, key) in lista"
        :key="key"
        class="k2c-painel d-flex align-center"
        style="gap: 10px"
      >
        <div style="flex: 1; min-width: 0">
          <b>{{ f.label }}</b>
          <v-chip
            x-small
            label
            class="ml-2"
            :color="f.active ? 'success' : undefined"
          >
            {{ $t('app.k2.central.ajustes.label.' + (f.active ? 'ativo' : 'inativo')) }}
          </v-chip>
          <div class="k2c-det mt-0">
            {{ f.desc }}
          </div>
        </div>
        <app-btn
          small
          :color="f.active ? undefined : 'primary'"
          :disabled="k2.ocupado"
          @click="alterna(key, f)"
        >
          {{ $t('app.k2.central.ajustes.btn.' + (f.active ? 'desativar' : 'ativar')) }}
        </app-btn>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'

interface Feature { label: string, desc: string, active: boolean }

// Liga/desliga, com backup, recursos que trocam .py do Klipper (componente k2_features).
@Component({})
export default class K2FeaturesCard extends Mixins(K2CentralMixin) {
  lista: Record<string, Feature> = {}
  falha = ''
  timer = 0

  mounted () {
    this.atualiza()
    this.timer = window.setInterval(() => { if (!k2c.ocupado) this.atualiza() }, 30000)
  }

  beforeDestroy () {
    clearInterval(this.timer)
  }

  get estado () {
    if (this.falha) return this.$tc('app.k2.central.ajustes.label.' + this.falha)
    return this.$t('app.k2.central.ajustes.label.recursos', { n: Object.keys(this.lista).length }).toString()
  }

  async atualiza () {
    try {
      const d = await this.k2Api<{ features?: Record<string, Feature> }>('get', '/server/k2/features')
      this.lista = d.features || {}
      this.falha = ''
    } catch (e) {
      if ((e as { status?: number }).status) {
        this.lista = {}
        this.falha = 'plugin_ausente'
      } else {
        this.falha = 'sem_leitura'
      }
    }
  }

  async alterna (key: string, f: Feature) {
    const ativar = !f.active
    const msg = this.$t('app.k2.central.ajustes.msg.' + (ativar ? 'feat_ativar' : 'feat_desativar'), { x: f.label || key }).toString()
    if (!(await this.k2Autoriza(msg))) return
    this.k2Trava(true)
    this.k2Status(this.$tc('app.k2.central.ajustes.st.' + (ativar ? 'feat_ativando' : 'feat_desativando')),
      this.$tc('app.k2.central.ajustes.st.feat_reiniciando'), 'busy')
    try {
      await this.k2Api('post', '/server/k2/features', { feature: key, action: ativar ? 'enable' : 'disable' })
      this.k2Log('// recurso ' + key + ' ' + (ativar ? 'ativado' : 'desativado') + ' — Klipper reiniciando')
      await this.k2ResetaMotores() // espera o klippy voltar e manda FIRMWARE_RESTART (senao o home pode inverter)
      await new Promise(resolve => setTimeout(resolve, 4000))
      if (await this.k2EsperaReady(120000)) this.k2Status(this.$tc('app.k2.central.st.pronta'), this.$tc('app.k2.central.ajustes.st.feat_aplicado'), 'on')
      else this.k2Status(this.$tc('app.k2.central.ajustes.st.klipper_reiniciando'), this.$tc('app.k2.central.ajustes.st.aguarde'), 'busy')
    } catch (e) {
      this.k2Log('!! recurso ' + key + ': ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.feat_falha'), (e as Error).message, 'err')
    } finally {
      this.k2Trava(false)
      this.atualiza()
    }
  }
}
</script>

<template>
  <collapsable-card
    :title="$t('app.k2.central.title.passos')"
    icon="$check"
    layout-path="central.k2-steps-card"
  >
    <template #menu>
      <v-chip
        small
        label
        class="mx-2"
      >
        {{ total }}/{{ passos.length }}
      </v-chip>
    </template>

    <v-card-text>
      <div
        v-for="(p, i) in passos"
        :key="p.id"
        class="d-flex align-center mb-1"
        style="gap: 8px"
      >
        <v-checkbox
          :input-value="!!feitos[p.id]"
          :aria-label="$t('app.k2.central.passo.' + p.id)"
          class="mt-0 pt-0"
          dense
          hide-details
          @change="marca(p.id, $event)"
        />
        <div style="flex: 1; min-width: 0">
          <b :class="{ 'primary--text': p.id === proximo }">{{ i + 1 }}. {{ $t('app.k2.central.passo.' + p.id) }}</b>
          <div class="k2c-det mt-0">
            {{ feitos[p.id] ? $t('app.k2.central.label.feito_em', { d: feitos[p.id] }) : $t('app.k2.central.passo.' + p.id + '_det') }}
          </div>
        </div>
        <app-btn
          v-if="p.card"
          small
          outlined
          @click="$emit('abrir', p.card)"
        >
          {{ $t('app.k2.central.btn.abrir') }}
        </app-btn>
      </div>
      <div
        class="d-flex align-center mt-2"
        style="gap: 8px"
      >
        <app-btn
          small
          outlined
          @click="zera"
        >
          {{ $t('app.k2.central.btn.recomecar') }}
        </app-btn>
        <span class="k2c-det mt-0">{{ msg }}</span>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import Vue from 'vue'
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin from './K2CentralMixin'
import { PASSOS } from './calib'

// Progresso no banco do Moonraker (k2central/passos): o mesmo da pagina antiga.
@Component({})
export default class K2StepsCard extends Mixins(K2CentralMixin) {
  passos = PASSOS
  feitos: Record<string, string> = {}
  msg = ''

  get total () {
    return PASSOS.filter(p => this.feitos[p.id]).length
  }

  get proximo () {
    return PASSOS.find(p => !this.feitos[p.id])?.id
  }

  mounted () {
    this.ler()
  }

  @Watch('socketConnected')
  onConectado (ok: boolean) {
    if (ok) this.ler()
  }

  async ler () {
    try {
      const r = await Vue.$socket.emit('server.database.get_item', { params: { namespace: 'k2central', key: 'passos' }, suppressError: true })
      this.feitos = (r.value || {}) as Record<string, string>
    } catch { /* nunca marcou nada (ou sem conexao) */ }
  }

  async grava () {
    try {
      await Vue.$socket.emit('server.database.post_item', { params: { namespace: 'k2central', key: 'passos', value: this.feitos } })
      this.msg = ''
    } catch (e) {
      this.msg = this.$t('app.k2.central.label.nao_salvou', { e: (e as { message?: string }).message }).toString()
    }
  }

  marca (id: string, on: unknown) {
    if (on) this.$set(this.feitos, id, new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }))
    else this.$delete(this.feitos, id)
    this.grava()
  }

  async zera () {
    if (!(await this.k2Confirma(this.$tc('app.k2.central.msg.zera_passos')))) return
    this.feitos = {}
    this.grava()
  }
}
</script>

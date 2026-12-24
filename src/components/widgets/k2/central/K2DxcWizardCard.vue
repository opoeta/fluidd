<template>
  <collapsable-card
    :title="$t('app.k2.central.ajustes.title.wiz')"
    icon="$tools"
    layout-path="central.k2-dxc-wizard-card"
  >
    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.ajustes.dica.wiz')"
        class="k2c-dica"
      />
      <v-alert
        v-if="!dxc.plugin"
        dense
        text
        type="warning"
      >
        {{ $t('app.k2.central.ajustes.msg.wiz_sem_plugin') }}
      </v-alert>
      <template v-else>
        <div class="k2c-botoes">
          <v-chip
            v-for="(k, i) in passos"
            :key="k"
            small
            :color="i === passo ? 'primary' : undefined"
            @click="vai(i)"
          >
            {{ i + 1 }}. {{ $t('app.k2.central.ajustes.wiz.' + k) }}
          </v-chip>
        </div>

        <div class="k2c-painel">
          <template v-if="atual === 'ativar'">
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.' + (dxc.ativo ? 'ativo' : 'inativo'))"
              class="k2c-dica"
            />
            <app-btn
              v-if="!dxc.ativo"
              color="primary"
              :disabled="k2.ocupado || !dxc.lido"
              @click="ativar"
            >
              {{ $t('app.k2.central.ajustes.btn.wiz_ativar') }}
            </app-btn>
          </template>

          <template v-else-if="atual === 'mecanica'">
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.mecanica_det')"
              class="k2c-dica"
            />
            <v-checkbox
              v-for="(ok, i) in itens"
              :key="i"
              :input-value="ok"
              :label="$t('app.k2.central.ajustes.wiz.item' + (i + 1))"
              dense
              hide-details
              @change="$set(itens, i, !!$event)"
            />
            <p class="k2c-dica mt-2">
              {{ $t('app.k2.central.ajustes.wiz.marque') }}
            </p>
          </template>

          <template v-else-if="atual === 'corte'">
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.corte_det')"
              class="k2c-dica"
            />
            <div class="k2c-botoes align-center">
              <app-btn
                color="primary"
                :disabled="k2.ocupado"
                @click="calibrar"
              >
                {{ $t('app.k2.central.ajustes.btn.corte') }}
              </app-btn>
              <v-text-field
                v-model="campos.check_cut_pos_x_min"
                type="number"
                step="0.5"
                label="check_cut_pos_x_min"
                dense
                hide-details
                outlined
                class="k2c-dxc-num"
              />
              <v-text-field
                v-model="campos.check_cut_pos_x_max"
                type="number"
                step="0.5"
                label="check_cut_pos_x_max"
                dense
                hide-details
                outlined
                class="k2c-dxc-num"
              />
              <app-btn
                color="success"
                :disabled="k2.ocupado"
                @click="salvar(['check_cut_pos_x_min', 'check_cut_pos_x_max'], 'salvando_janela')"
              >
                {{ $t('app.k2.central.ajustes.btn.salvar_janela') }}
              </app-btn>
            </div>
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.corte_dica')"
              class="k2c-dica mt-2"
            />
          </template>

          <template v-else-if="atual === 'engate'">
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.engate_det')"
              class="k2c-dica"
            />
            <div class="k2c-botoes align-center">
              <v-select
                v-model="slotN"
                :items="slotItens"
                label="Slot"
                dense
                hide-details
                outlined
                class="k2c-dxc-num"
              />
              <app-btn
                color="primary"
                :disabled="k2.ocupado"
                @click="carregar"
              >
                {{ $t('app.k2.central.ajustes.btn.carregar_slot') }}
              </app-btn>
              <v-text-field
                v-model="campos.buffer_empty_len"
                type="number"
                step="0.25"
                label="buffer_empty_len"
                dense
                hide-details
                outlined
                class="k2c-dxc-num"
              />
              <app-btn
                color="success"
                :disabled="k2.ocupado"
                @click="salvar(['buffer_empty_len'], 'salvando_buffer')"
              >
                {{ $t('app.k2.central.ajustes.btn.salvar_buffer') }}
              </app-btn>
            </div>
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.engate_dica')"
              class="k2c-dica mt-2"
            />
          </template>

          <template v-else-if="atual === 'retracao'">
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.retracao_det')"
              class="k2c-dica"
            />
            <div class="k2c-botoes align-center">
              <app-btn
                color="primary"
                :disabled="k2.ocupado"
                @click="descarregar('descarregar', 'descarregando')"
              >
                {{ $t('app.k2.central.ajustes.btn.descarregar') }}
              </app-btn>
              <v-text-field
                v-model="campos.Tn_retrude"
                type="number"
                step="1"
                label="Tn_retrude"
                dense
                hide-details
                outlined
                class="k2c-dxc-num"
              />
              <app-btn
                color="success"
                :disabled="k2.ocupado"
                @click="salvar(['Tn_retrude'], 'salvando_retracao')"
              >
                {{ $t('app.k2.central.ajustes.btn.salvar_retracao') }}
              </app-btn>
            </div>
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.retracao_dica')"
              class="k2c-dica mt-2"
            />
          </template>

          <template v-else-if="atual === 'temp'">
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.temp_det')"
              class="k2c-dica"
            />
            <div class="k2c-botoes align-center">
              <v-text-field
                v-model="campos.Tn_extrude_temp"
                type="number"
                step="5"
                label="Tn_extrude_temp (°C)"
                dense
                hide-details
                outlined
                class="k2c-dxc-num"
              />
              <app-btn
                color="success"
                :disabled="k2.ocupado"
                @click="salvar(['Tn_extrude_temp'], 'salvando_temp')"
              >
                {{ $t('app.k2.central.ajustes.btn.salvar_temp') }}
              </app-btn>
            </div>
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.temp_dica')"
              class="k2c-dica mt-2"
            />
          </template>

          <template v-else>
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.teste_det')"
              class="k2c-dica"
            />
            <div class="k2c-botoes">
              <app-btn
                color="primary"
                :disabled="k2.ocupado"
                @click="comoTestar"
              >
                {{ $t('app.k2.central.ajustes.btn.como_testar') }}
              </app-btn>
              <app-btn
                :disabled="k2.ocupado"
                @click="descarregar('unload_final', 'unload_final')"
              >
                {{ $t('app.k2.central.ajustes.btn.unload_final') }}
              </app-btn>
            </div>
            <v-alert
              v-if="como"
              dense
              text
              type="info"
              class="mt-2"
            >
              <span v-safe-html="$t('app.k2.central.ajustes.wiz.como')" />
            </v-alert>
            <p
              v-safe-html="$t('app.k2.central.ajustes.wiz.teste_dica')"
              class="k2c-dica mt-2"
            />
          </template>
        </div>

        <div class="k2c-botoes mt-3 align-center">
          <app-btn
            :disabled="passo === 0"
            @click="vai(passo - 1)"
          >
            {{ $t('app.k2.central.ajustes.btn.anterior') }}
          </app-btn>
          <app-btn
            v-if="passo < passos.length - 1"
            color="primary"
            :disabled="bloqueado"
            @click="vai(passo + 1)"
          >
            {{ $t('app.k2.central.ajustes.btn.proximo') }}
          </app-btn>
          <span class="k2c-det mt-0">{{ passo + 1 }}/{{ passos.length }}</span>
        </div>
      </template>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2DxcMixin from './K2DxcMixin'
import { k2c } from './K2CentralMixin'
import { k2Estado } from './estado'
import { DXC_UNLOAD, idxTnn } from './ajustes'

const PADRAO: Record<string, number> = {
  check_cut_pos_x_min: -9.5, check_cut_pos_x_max: -5.0, buffer_empty_len: 23.25, Tn_retrude: -18, Tn_extrude_temp: 220
}

// Ordem segura (ref. Tinman): mecanica, corte, engate, retracao, temperatura, teste.
// Nada roda sozinho: cada corte/troca e disparado e assistido.
const wiz = k2Estado(() => ({
  passo: 0,
  itens: [false, false, false, false, false],
  campos: {} as Record<string, string>,
  slotN: 0,
  como: false,
  leu: false,
  iniciado: false
}))

@Component({})
export default class K2DxcWizardCard extends Mixins(K2DxcMixin, wiz.mixin) {
  passos = ['ativar', 'mecanica', 'corte', 'engate', 'retracao', 'temp', 'teste']
  declare passo: number
  declare itens: boolean[]
  declare campos: Record<string, string>
  declare slotN: number
  declare como: boolean
  declare leu: boolean
  declare iniciado: boolean
  slotItens = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ value: i, text: idxTnn(i) + ' (T' + i + ')' }))

  // so na 1a vez: remontado (queda do websocket), o assistente continua no mesmo passo
  created () {
    // remontado: a 1a leitura do box.cfg pode ter chegado com o card fora da tela
    if (this.iniciado) return this.onLido(this.dxc.lido === true)
    this.iniciado = true
    this.leu = this.dxc.lido === true
    this.vai(0)
  }

  get atual () {
    return this.passos[this.passo]
  }

  get bloqueado () {
    return (this.passo === 0 && !this.dxc.ativo) || (this.passo === 1 && !this.itens.every(Boolean))
  }

  // cada passo abre com os valores atuais do [box] e os checks desmarcados
  vai (i: number) {
    this.passo = Math.max(0, Math.min(this.passos.length - 1, i))
    this.itens = [false, false, false, false, false]
    this.slotN = 0
    this.como = false
    this.preenche()
  }

  preenche () {
    const campos: Record<string, string> = {}
    for (const k of Object.keys(PADRAO)) {
      const v = parseFloat(this.dxc.vals[k])
      campos[k] = String(isNaN(v) ? PADRAO[k] : v)
    }
    this.campos = campos
  }

  // 1a leitura do box.cfg chegando depois: atualiza os padroes
  // So na 1a leitura boa: uma falha de rede no meio nao pode apagar o que foi digitado.
  @Watch('dxc.lido')
  onLido (v: boolean | null) {
    if (!v || this.leu) return
    this.leu = true
    this.preenche()
  }

  ativar () {
    this.dxcAlterna(true, this.$tc('app.k2.central.ajustes.msg.dxc_ativar'))
  }

  async calibrar () {
    if (!(await this.k2Autoriza(this.$tc('app.k2.central.ajustes.msg.wiz_corte')))) return
    this.k2Roda('CALIBRATE_CUT_POS', this.$tc('app.k2.central.ajustes.st.corte'), 5, () => this.dxcAtualiza())
  }

  salvar (chaves: string[], msg: string) {
    this.dxcSalvar(chaves.map(k => [k, this.campos[k]]), this.$tc('app.k2.central.ajustes.st.' + msg))
  }

  // BOX_LOAD_MATERIAL TNN= derruba o Klipper; T<n> (dxc2.cfg -> CODEX_CFS_SELECT) passa o TNN.
  // Depois de descarga que falhou o CFS fica com estado velho: FIRMWARE_RESTART + G28 antes.
  async carregar () {
    const n = this.slotN
    if (!(n >= 0 && n <= 7)) return
    if (!(await this.k2Autoriza(this.$t('app.k2.central.ajustes.msg.carregar', { n }).toString()))) return
    const pre = await this.k2PrefixoHome()
    if (k2c.ocupado) return
    this.k2Roda(pre + 'T' + n, this.$t('app.k2.central.ajustes.st.carregando', { n }).toString(), 12, () => this.dxcAtualiza())
  }

  async descarregar (msg: string, st: string) {
    if (!(await this.k2Autoriza(this.$tc('app.k2.central.ajustes.msg.' + msg)))) return
    this.k2Roda(DXC_UNLOAD, this.$tc('app.k2.central.ajustes.st.' + st), 8, () => this.dxcAtualiza())
  }

  async comoTestar () {
    if (!(await this.k2NaoImprimindo())) return
    this.como = true
    this.k2Log(this.$tc('app.k2.central.ajustes.st.verificacao'))
  }
}
</script>

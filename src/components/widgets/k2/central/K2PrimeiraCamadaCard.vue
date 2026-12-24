<template>
  <collapsable-card
    :title="$t('app.k2.central.prim.titulo')"
    icon="$fileCode"
  >
    <v-card-text>
      <p class="text--secondary mb-2">
        {{ $t('app.k2.central.prim.dica') }}
      </p>
      <div class="k2c-prim">
        <v-select
          v-model="n"
          :items="ferramentas"
          :label="$t('app.k2.central.prim.slot')"
          dense
          hide-details
        />
        <v-select
          v-model="mat"
          :items="materiais"
          :label="$t('app.k2.central.prim.material')"
          dense
          hide-details
          @change="puxaCentro"
        />
        <v-select
          v-model="placa"
          :items="placas"
          :label="$t('app.k2.central.prim.placa')"
          dense
          hide-details
          @change="puxaCentro"
        />
        <v-text-field
          v-for="c in campos"
          :key="c"
          v-model="v[c]"
          :label="$t('app.k2.central.prim.' + c)"
          type="number"
          dense
          hide-details
        />
      </div>
      <div class="my-2">
        {{ $t('app.k2.central.prim.valores', { v: valores.map((x, i) => (i + 1) + ': ' + x.toFixed(3)).join(' · ') }) }}
      </div>
      <app-btn
        color="primary"
        small
        :disabled="k2.ocupado || enviando || !klippyReady"
        :loading="enviando"
        @click="imprime"
      >
        {{ $t('app.k2.central.prim.imprimir') }}
      </app-btn>

      <div
        v-if="teste"
        class="mt-3"
      >
        <div>{{ $t('app.k2.central.prim.escolha') }} ({{ teste.mat }} · {{ nomes[teste.placa] || teste.placa }})</div>
        <app-btn
          v-for="(x, i) in teste.valores"
          :key="i"
          small
          class="mr-2 mt-1"
          :disabled="k2.ocupado"
          @click="salva(x)"
        >
          {{ (i + 1) + ': ' + x.toFixed(3) }}
        </app-btn>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin from './K2CentralMixin'
import FilesMixin from '@/mixins/files'
import { primeiraArquivo, primeiraErro, primeiraValores, slugPlaca, type PrimeiraOpts } from './extras'
import { PLACA_DEFAULTS, ZC_MATS, placasDeVars, zcPlacaAtual, zcSalvoDe } from './logic'

const LS = 'k2_primeira'
interface Teste { valores: number[], mat: string, placa: string }

@Component({})
export default class K2PrimeiraCamadaCard extends Mixins(K2CentralMixin, FilesMixin) {
  n = 0
  mat = 'PLA'
  placa = 'textured_pei_plate'
  v: Record<string, string> = { noz: '220', bed: '55', centro: '0', passo: '0.02', qtd: '5' }
  campos = ['noz', 'bed', 'centro', 'passo', 'qtd']
  materiais = ZC_MATS.filter(m => m !== 'default')
  ferramentas = Array.from({ length: 8 }, (_, i) => ({ text: 'T' + (Math.floor(i / 4) + 1) + 'ABCD'[i % 4], value: i }))
  enviando = false
  teste: Teste | null = null // o que foi impresso: a escolha salva no material e placa DELE

  get vars (): Record<string, unknown> {
    return this.$typedState.printer.printer.save_variables?.variables || {}
  }

  get nomes (): Record<string, string> {
    return placasDeVars(this.vars)
  }

  get placas () {
    return Object.keys(this.nomes).map(k => ({ text: this.nomes[k], value: k }))
  }

  get opts (): PrimeiraOpts {
    // nome real gravado pelo START_PRINT; nos defaults vem entre parenteses
    const nome = String(this.vars['placa_' + this.placa] || /\(([^)]+)\)/.exec(PLACA_DEFAULTS[this.placa] || '')?.[1] || this.placa)
    return {
      n: this.n,
      mat: this.mat,
      placa: slugPlaca(nome) === this.placa ? nome : this.placa,
      noz: parseFloat(this.v.noz),
      bed: parseFloat(this.v.bed),
      centro: parseFloat(this.v.centro),
      passo: parseFloat(this.v.passo),
      qtd: parseInt(this.v.qtd, 10)
    }
  }

  get valores () {
    const o = this.opts
    return primeiraErro(o) ? [] : primeiraValores(o)
  }

  created () {
    try {
      const s = JSON.parse(localStorage.getItem(LS) || 'null') as Teste | null
      if (s?.valores) this.teste = s
    } catch { /* sem localStorage */ }
  }

  // abre sempre na placa e no material do ultimo print: offset de outra placa arranharia a mesa
  @Watch('atual', { immediate: true })
  onAtual () {
    const p = zcPlacaAtual(this.vars)
    const m = String(this.vars.cur_mat || '').toUpperCase()
    if (p) this.placa = p
    if (this.materiais.includes(m)) this.mat = m
    this.puxaCentro()
  }

  get atual () {
    return String(this.vars.cur_placa) + '|' + String(this.vars.cur_mat)
  }

  puxaCentro () {
    const z = zcSalvoDe(this.vars, this.mat.toLowerCase(), this.placa)
    this.v.centro = String(z ?? 0)
  }

  async imprime () {
    const o = this.opts
    const erro = primeiraErro(o)
    if (erro) {
      this.k2Status(this.$tc('app.k2.central.prim.titulo'), this.$tc('app.k2.central.prim.erro_' + erro), 'err')
      return
    }
    if (!(await this.k2Confirma(this.$t('app.k2.central.prim.confirma', {
      tnn: this.ferramentas[o.n].text, mat: o.mat, noz: o.noz, bed: o.bed, placa: this.nomes[this.placa]
    }).toString()))) return
    if (!(await this.k2PodeMover()) || this.enviando) return
    this.enviando = true
    try {
      await this.serverFilesUploadPost(new File([primeiraArquivo(o)], 'primeira_camada.gcode', { type: 'application/octet-stream' }), '', 'gcodes', true)
      this.teste = { valores: primeiraValores(o), mat: this.mat, placa: this.placa }
      try { localStorage.setItem(LS, JSON.stringify(this.teste)) } catch { /* sem localStorage */ }
      this.k2Status(this.$tc('app.k2.central.prim.titulo'), this.$tc('app.k2.central.prim.enviado'), 'on')
    } catch (e) {
      this.k2Status(this.$tc('app.k2.central.prim.titulo'), (e as Error).message, 'err')
    } finally {
      this.enviando = false
    }
  }

  async salva (z: number) {
    const t = this.teste
    if (!t) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.prim.salvar', { z: z.toFixed(3), mat: t.mat, placa: this.nomes[t.placa] || t.placa }).toString()))) return
    this.executaSalva('SAVE_VARIABLE VARIABLE=zoff_' + t.mat.toLowerCase() + '_' + t.placa + ' VALUE=' + z.toFixed(3), z)
  }

  async executaSalva (cmd: string, z: number) {
    try {
      await this.k2Gcode(cmd, 1)
      this.v.centro = String(z)
      this.k2Status(this.$tc('app.k2.central.prim.titulo'), this.$t('app.k2.central.prim.salvo', { z: z.toFixed(3) }).toString(), 'on')
    } catch (e) {
      this.k2Status(this.$tc('app.k2.central.prim.titulo'), (e as Error).message, 'err')
    }
  }
}
</script>

<style lang="scss" scoped>
.k2c-prim { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: end; }
</style>

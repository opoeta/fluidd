<template>
  <collapsable-card
    :title="$t('app.k2.central.title.pa')"
    icon="$printer3dNozzle"
    layout-path="central.k2-pa-card"
  >
    <template #menu>
      <v-chip
        v-if="paAtual !== null"
        small
        label
        color="success"
        class="mx-2"
      >
        {{ paAtual.toFixed(3) }}
      </v-chip>
    </template>

    <v-card-text>
      <p
        v-safe-html="$t('app.k2.central.dica.pa')"
        class="k2c-dica"
      />
      <div
        class="d-flex flex-wrap align-center mb-2"
        style="gap: 8px"
      >
        <v-text-field
          v-model="painput"
          type="number"
          label="Advance"
          min="0"
          max="1"
          step="0.001"
          dense
          hide-details
          outlined
          class="k2c-num"
          @focus="foco = true"
          @blur="foco = false"
        />
        <app-btn
          color="success"
          :disabled="k2.ocupado"
          @click="aplica(painput)"
        >
          {{ $t('app.k2.central.btn.aplicar') }}
        </app-btn>
        <b class="k2c-val">{{ paAtual !== null ? paAtual.toFixed(3) : '—' }}</b>
      </div>
      <div class="k2c-botoes">
        <app-btn
          v-for="v in chips"
          :key="v"
          x-small
          outlined
          :disabled="k2.ocupado"
          @click="preset(v)"
        >
          {{ v }}
        </app-btn>
      </div>

      <!-- Medir pelo sensor do bico -->
      <p
        v-safe-html="$t('app.k2.central.dica.pa_sensor')"
        class="k2c-dica mt-4"
      />
      <div
        class="d-flex flex-wrap align-center"
        style="gap: 8px"
      >
        <v-select
          v-model="slot"
          :items="slots"
          label="Slot"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <v-text-field
          v-model="pacTemp"
          type="number"
          :label="$t('app.k2.central.label.bico_c')"
          min="190"
          max="270"
          step="5"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <app-btn
          color="primary"
          :disabled="k2.ocupado"
          @click="medir"
        >
          {{ $t('app.k2.central.btn.pa_medir') }}
        </app-btn>
        <app-btn
          outlined
          :disabled="!pac.rodando || pac.parar"
          @click="pac.parar = true"
        >
          {{ $t('app.k2.central.btn.parar') }}
        </app-btn>
      </div>
      <div class="k2c-det">
        <template v-if="pac.texto">
          {{ pac.texto }}
        </template>
        <template v-if="pac.res">
          <template v-if="pac.res.pa === null">
            {{ $t('app.k2.central.label.pa_sem', { m: motivo(pac.res.motivo) }) }}
          </template>
          <template v-else>
            <b>{{ $t('app.k2.central.label.pa_medido', { v: pac.res.pa.toFixed(3) }) }}</b>
            <span v-if="pac.res.faixa">
              {{ $t('app.k2.central.label.pa_rodadas', { a: pac.res.faixa[0].toFixed(3), b: pac.res.faixa[1].toFixed(3) }) }}
            </span>
            <app-btn
              x-small
              outlined
              :disabled="k2.ocupado"
              @click="aplica(pac.res.pa)"
            >
              {{ $t('app.k2.central.btn.aplicar_agora') }}
            </app-btn>
          </template>
          <!-- svg gerado em calib.ts, so com numeros -->
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div v-html="grafico" />
        </template>
      </div>

      <!-- Teste de linha -->
      <p
        v-safe-html="$t('app.k2.central.dica.pa_linha')"
        class="k2c-dica mt-4"
      />
      <div
        class="d-flex flex-wrap align-center mb-2"
        style="gap: 8px"
      >
        <v-text-field
          v-for="c in camposLinha"
          :key="c.k"
          v-model="linha[c.k]"
          type="number"
          :label="$t('app.k2.central.label.' + c.label)"
          :min="c.min"
          :max="c.max"
          :step="c.step"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
      </div>
      <div class="k2c-botoes">
        <app-btn
          color="primary"
          :disabled="k2.ocupado"
          @click="paLinha"
        >
          {{ $t('app.k2.central.btn.pa_linha') }}
        </app-btn>
        <app-btn
          :disabled="k2.ocupado"
          @click="torre"
        >
          {{ $t('app.k2.central.btn.pa_torre') }}
        </app-btn>
      </div>

      <!-- Validar PA (job na tela) -->
      <p
        v-safe-html="$t('app.k2.central.dica.pa_validar')"
        class="k2c-dica mt-4"
      />
      <div
        class="d-flex flex-wrap align-center"
        style="gap: 8px"
      >
        <v-text-field
          v-for="c in camposValida"
          :key="c.k"
          v-model="valida[c.k]"
          :type="c.k === 'placa' ? 'text' : 'number'"
          :label="$t('app.k2.central.label.' + c.label)"
          :min="c.min"
          :max="c.max"
          :step="c.step"
          dense
          hide-details
          outlined
          :class="c.k === 'placa' ? 'k2c-sel' : 'k2c-num'"
        />
        <app-btn
          color="primary"
          :disabled="k2.ocupado || pav.medido === null || pav.enviando"
          @click="paValida"
        >
          {{ $t('app.k2.central.btn.pa_validar') }}
        </app-btn>
      </div>
      <div class="k2c-det">
        {{ pav.texto || faixaTexto }}
      </div>

      <!-- PA salvo por material -->
      <p
        v-safe-html="$t('app.k2.central.dica.pa_salvar')"
        class="k2c-dica mt-4"
      />
      <div
        class="d-flex flex-wrap align-center"
        style="gap: 8px"
      >
        <v-select
          v-model="mat"
          :items="mats"
          :label="$t('app.k2.central.label.material')"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <v-text-field
          v-model="paVal"
          type="number"
          label="PA"
          min="0"
          max="1"
          step="0.001"
          dense
          hide-details
          outlined
          class="k2c-num"
        />
        <app-btn
          color="success"
          :disabled="k2.ocupado"
          @click="salvar"
        >
          <v-icon left>
            $save
          </v-icon>
          {{ $t('app.k2.central.btn.pa_salvar') }}
        </app-btn>
      </div>
      <div class="k2c-dica mt-2">
        <template v-if="!vars">
          {{ $t('app.k2.central.label.persist_indisponivel') }}
        </template>
        <template v-else-if="!salvos.length">
          {{ $t('app.k2.central.label.pa_nenhum') }}
        </template>
        <template v-else>
          {{ $t('app.k2.central.label.pa_salvos') }}
          <div
            v-for="k in salvos"
            :key="k"
            class="mt-1"
          >
            {{ nome(k) }}: <b>{{ Number(vars[k]).toFixed(4) }}</b>
            <app-btn
              x-small
              outlined
              :disabled="k2.ocupado"
              @click="aplicaSalvo(k)"
            >
              {{ $t('app.k2.central.btn.aplicar_agora') }}
            </app-btn>
            <app-btn
              x-small
              outlined
              :disabled="k2.ocupado"
              @click="limpaSalvo(k)"
            >
              {{ $t('app.k2.central.btn.limpar') }}
            </app-btn>
          </div>
        </template>
      </div>
    </v-card-text>
  </collapsable-card>
</template>

<script lang="ts">
import Vue from 'vue'
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import FilesMixin from '@/mixins/files'
import {
  PA_CHIPS, PA_DESCARGA_CMD, PA_KEY_RE, PA_KS, PA_MATS, PA_PRIME_CMD, PA_REPS, PA_TOWER_CMD, PAV_LS,
  paAquecePosCmd, paChaves, paFimCmd, paGrafico, paLeituraCmd, paLinhaParams, paMatNome, paSetCmd, paTnn,
  paValParams, parsePresOnda
} from './calib'
import { paAnalisa, type PaDado } from './paCalc'
import { paLinhaGcode, paValArquivo, paValFaixa } from './paGcode'

const espera = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// fora do componente: a medicao e o job continuam se o usuario trocar de pagina
const pac = Vue.observable({
  rodando: false,
  parar: false,
  texto: '',
  slot: 0, // slot medido: tem que sobreviver junto com o resultado
  res: null as ReturnType<typeof paAnalisa> | null
})
const pav = Vue.observable({
  medido: null as number | null,
  enviando: false,
  texto: ''
})

const MOTIVOS: Record<string, string> = {
  'sinal fraco - o filamento extrudou?': 'pa_sinal_fraco',
  'o erro nao cruzou zero entre os valores testados': 'pa_sem_zero'
}

@Component({})
export default class K2PaCard extends Mixins(K2CentralMixin, FilesMixin) {
  pac = pac
  pav = pav
  chips = PA_CHIPS
  mats = PA_MATS
  slots = [0, 1, 2, 3, 4, 5, 6, 7].map(n => ({ value: n, text: paTnn(n) }))
  painput = '0.038'
  foco = false
  pacTemp = '220'
  linha = { ini: '0', passo: '0.002', n: '41', noz: '210' }
  valida = { bed: '50', noz: '215', placa: 'High Temp Plate', vel: '180', accel: '10000', flow: '0.96' }
  mat = 'PLA'
  paVal = '0.038'

  camposLinha: { k: 'ini' | 'passo' | 'n' | 'noz', label: string, min: number, max: number, step: number }[] = [
    { k: 'ini', label: 'inicio', min: 0, max: 0.2, step: 0.002 },
    { k: 'passo', label: 'passo', min: 0.001, max: 0.02, step: 0.001 },
    { k: 'n', label: 'linhas', min: 4, max: 60, step: 1 },
    { k: 'noz', label: 'bico_c', min: 0, max: 300, step: 5 }
  ]

  camposValida: { k: 'bed' | 'noz' | 'placa' | 'vel' | 'accel' | 'flow', label: string, min?: number, max?: number, step?: number }[] = [
    { k: 'bed', label: 'mesa_c', min: 0, max: 110, step: 5 },
    { k: 'noz', label: 'bico_c', min: 190, max: 260, step: 5 },
    { k: 'placa', label: 'placa' },
    { k: 'vel', label: 'vel', min: 60, max: 250, step: 10 },
    { k: 'accel', label: 'acel', min: 1000, max: 20000, step: 1000 },
    { k: 'flow', label: 'fluxo', min: 0.8, max: 1.1, step: 0.01 }
  ]

  get paAtual (): number | null {
    const v = this.$typedState.printer.printer.extruder?.pressure_advance
    return v === undefined || v === null ? null : +v
  }

  @Watch('paAtual', { immediate: true })
  onPa () {
    if (!this.foco && this.paAtual !== null) this.painput = this.paAtual.toFixed(3)
  }

  // null = [save_variables] ausente na impressora
  get vars (): Record<string, unknown> | null {
    const sv = (this.$typedState.printer.printer as Record<string, any>).save_variables
    return sv ? sv.variables || {} : null
  }

  get salvos () {
    return this.vars ? paChaves(this.vars) : []
  }

  get grafico () {
    return pac.res ? paGrafico(pac.res.pontos, pac.res.pa) : ''
  }

  get faixaTexto () {
    if (pav.medido === null) return this.$tc('app.k2.central.label.pav_meca')
    const f = paValFaixa(pav.medido)
    return this.$t('app.k2.central.label.pav_faixa', { v: pav.medido.toFixed(3), a: f.ini.toFixed(3), b: (f.ini + (f.n - 1) * f.passo).toFixed(3) }).toString()
  }

  get slot () {
    return pac.slot
  }

  set slot (v: number) {
    pac.slot = v
  }

  mounted () {
    // voltou a pagina com uma medicao feita: o campo de salvar nao pode voltar ao padrao
    if (pac.res?.pa != null) this.paVal = pac.res.pa.toFixed(3)
    if (pav.medido !== null) return
    try {
      const g = JSON.parse(localStorage.getItem(PAV_LS) || 'null') as { pa?: number } | null
      if (typeof g?.pa === 'number' && g.pa >= 0 && g.pa <= 1) pav.medido = g.pa
    } catch { /* sem localStorage */ }
  }

  nome (k: string) {
    return paMatNome(k)
  }

  motivo (m: string) {
    return MOTIVOS[m] ? this.$tc('app.k2.central.label.' + MOTIVOS[m]) : m
  }

  aplica (v: number | string) {
    const cmd = paSetCmd(v)
    this.k2Roda(cmd, this.$t('app.k2.central.st.pa_aplicando', { v: cmd.split('=')[1] }).toString(), 2)
  }

  preset (v: string) {
    this.painput = v
    this.aplica(v)
  }

  torre () {
    this.k2Roda(PA_TOWER_CMD, this.$tc('app.k2.central.st.pa_torre'), 3)
  }

  async salvar () {
    if (k2c.ocupado) return
    if (!this.vars) { this.k2Status(this.$tc('app.k2.central.st.persist'), this.$tc('app.k2.central.st.persist_det'), 'err'); return }
    const mat = this.mat
    const v = +this.paVal
    if (!isFinite(v) || v < 0 || v > 1) { this.k2Status(this.$tc('app.k2.central.st.pa_invalido'), this.$tc('app.k2.central.st.pa_invalido_det'), 'err'); return }
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.pa_salvar', { v: v.toFixed(4), mat }).toString()))) return
    this.k2Roda('SAVE_VARIABLE VARIABLE=pa_' + mat.toLowerCase() + ' VALUE=' + v.toFixed(4),
      this.$t('app.k2.central.st.pa_salvando', { v: v.toFixed(4), mat }).toString(), 2)
  }

  aplicaSalvo (k: string) {
    const v = +(this.vars?.[k] as number)
    if (k2c.ocupado || !isFinite(v)) return
    this.k2Roda('SET_PRESSURE_ADVANCE ADVANCE=' + v.toFixed(4), this.$t('app.k2.central.st.pa_aplicando_salvo', { v: v.toFixed(4) }).toString(), 2)
  }

  async limpaSalvo (k: string) {
    if (k2c.ocupado || !PA_KEY_RE.test(k)) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.pa_limpar', { mat: paMatNome(k) }).toString()))) return
    this.k2Roda('SAVE_VARIABLE VARIABLE=' + k + ' VALUE=None', this.$t('app.k2.central.st.pa_limpando', { mat: paMatNome(k) }).toString(), 2)
  }

  // ---------- teste de linha ----------
  async paLinha () {
    if (k2c.ocupado || !(await this.k2PodeMover())) return
    const p = paLinhaParams(this.linha.noz, this.linha.ini, this.linha.passo, this.linha.n)
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.pa_linha', {
      ini: p.ini.toFixed(3), fim: p.fim.toFixed(3), n: p.n, passo: p.passo.toFixed(3), noz: p.noz
    }).toString()))) return
    // o campo acompanha o PA ativo e mudaria a cada linha do teste: guarda o valor de antes
    const paAntes = this.paAtual ?? (+this.painput || 0.038)
    this.k2Trava(true)
    this.k2Status(this.$tc('app.k2.central.st.pa_linha'), this.$t('app.k2.central.st.pa_linha_det', { noz: p.noz, n: p.n }).toString(), 'busy')
    try {
      await this.k2Gcode('M104 S' + p.noz, 1)
      if ((await this.k2HomedAxes()).length < 3) await this.k2Gcode('G28', 8)
      await this.k2Gcode('M109 S' + p.noz, 8)
      await this.k2Gcode(paLinhaGcode({ z: 0.2, ini: p.ini, passo: p.passo, n: p.n }), 10)
      await this.k2Gcode('SET_PRESSURE_ADVANCE ADVANCE=' + paAntes.toFixed(3), 1) // restaura o PA de antes do teste
      this.k2Status(this.$tc('app.k2.central.st.pa_linha_ok'), this.$tc('app.k2.central.st.pa_linha_ok_det'), 'on')
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.st.pa_linha') }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
      await this.k2Gcode('SET_PRESSURE_ADVANCE ADVANCE=' + paAntes.toFixed(3), 1).catch(() => {})
    } finally {
      this.k2Trava(false)
    }
  }

  // ---------- PA medido pela celula de carga ----------
  async paStatus (): Promise<Record<string, any>> {
    const q = await this.k2Query({
      print_stats: ['state'],
      toolhead: ['position'],
      extruder: ['pressure_advance'],
      'filament_switch_sensor filament_sensor': ['filament_detected']
    })
    return q.status
  }

  // roda o script (termina em READ_PRES) e devolve as amostras
  async paLeSensor (script: string) {
    const antes = (await Vue.$socket.emit('server.gcode_store', { params: { count: 1 } })).gcode_store
    const t0 = antes.length ? antes[antes.length - 1].time : 0
    await this.k2Gcode(script, 3)
    for (let tent = 0; tent < 8; tent++) {
      const d = await Vue.$socket.emit('server.gcode_store', { params: { count: 60 } })
      const onda = parsePresOnda(d.gcode_store.filter(m => m.time > t0))
      if (onda) return onda
      await espera(700)
    }
    throw new Error(this.$tc('app.k2.central.st.pa_sensor_mudo'))
  }

  // leitura previa de "Medir" e "Validar": null = sem leitura ou impressao em curso
  async paPronto (titulo: string) {
    let s: Record<string, any>
    try {
      s = await this.paStatus()
    } catch (e) {
      this.k2Status(titulo, this.$t('app.k2.central.st.sem_leitura_imp', { e: (e as Error).message }).toString(), 'err')
      return null
    }
    if (['printing', 'paused'].includes(s.print_stats.state)) {
      this.k2Status(titulo, this.$tc('app.k2.central.st.pa_imprimindo'), 'err')
      return null
    }
    return s
  }

  async medir () {
    if (k2c.ocupado) return
    const n = this.slot
    const tnn = paTnn(n)
    const temp = Math.max(190, Math.min(270, Math.round(+this.pacTemp || 220)))
    let s = await this.paPronto(this.$tc('app.k2.central.btn.pa_medir'))
    if (!s) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.pa_medir', { tnn, temp }).toString()))) return
    if (k2c.ocupado) return
    const dados: PaDado[] = []
    let paAntes: number | null = null
    let ok = false
    pac.parar = false
    pac.rodando = true
    pac.res = null
    this.k2Trava(true)
    const passo = (k: string, p?: Record<string, unknown>) => {
      pac.texto = this.$t('app.k2.central.st.' + k, p || {}).toString()
      this.k2Status(this.$t('app.k2.central.st.pa_medindo', { tnn }).toString(), pac.texto, 'busy')
    }
    try {
      passo('pa_carregando')
      await this.k2Gcode((await this.k2PrefixoHome()) + 'T' + n, 12)
      passo('pa_calha')
      await this.k2Gcode(paAquecePosCmd(temp), 6)
      s = await this.paStatus()
      if (!s['filament_switch_sensor filament_sensor'].filament_detected) throw new Error(this.$tc('app.k2.central.st.pa_nao_chegou'))
      if (!(s.toolhead.position[1] > 370 && Math.abs(s.toolhead.position[0] - 133) < 3)) throw new Error(this.$tc('app.k2.central.st.pa_fora_calha'))
      paAntes = s.extruder.pressure_advance
      await this.k2Gcode(PA_PRIME_CMD, 3)
      for (let rep = 0; rep < PA_REPS; rep++) {
        for (const k of (rep % 2 ? [...PA_KS].reverse() : PA_KS)) {
          if (pac.parar) throw new Error(this.$tc('app.k2.central.st.pa_parado'))
          if ((await this.paStatus()).print_stats.state === 'printing') throw new Error(this.$tc('app.k2.central.st.pa_comecou'))
          passo('pa_lendo', { i: dados.length + 1, t: PA_KS.length * PA_REPS, k: k.toFixed(2) })
          const w = await this.paLeSensor(paLeituraCmd(k))
          dados.push({ k, rep, w })
          await this.k2Gcode('M400', 1)
        }
      }
      passo('pa_descarregando')
      await this.k2Gcode(PA_DESCARGA_CMD, 8)
      ok = true
    } catch (e) {
      const msg = (e as Error).message
      this.k2Status(this.$tc('app.k2.central.st.pa_falhou'), msg, 'err')
      this.k2Log('!! ' + msg)
      pac.texto = this.$t('app.k2.central.st.pa_interrompida', { e: msg }).toString()
    } finally {
      // devolve o PA que estava e desliga o aquecimento, com ou sem erro
      try {
        // socket caido: o M104 S0 se perderia. Espera reconectar (ate 60 s) antes de desligar.
        for (let i = 0; i < 24 && !this.$typedGetters['socket/getIsConnected']; i++) await espera(2500)
        await this.k2Gcode(paFimCmd(paAntes), 1)
      } catch (e) {
        const msg = this.$t('app.k2.central.st.pa_bico_ligado', { e: (e as Error).message }).toString()
        this.k2Status(this.$tc('app.k2.central.st.pa_falhou'), msg, 'err')
        this.k2Log('!! ' + msg)
      }
      pac.rodando = false
      this.k2Trava(false)
    }
    if (!ok) return
    const r = paAnalisa(dados)
    pac.res = r
    pac.texto = ''
    if (r.pa === null) {
      this.k2Status(this.$tc('app.k2.central.st.pa_sem_resultado'), this.motivo(r.motivo), 'err')
    } else {
      this.paVal = r.pa.toFixed(3) // o painput nao: ele mostra o PA ativo
      pav.medido = r.pa // libera o "Validar PA"
      pav.texto = ''
      try { localStorage.setItem(PAV_LS, JSON.stringify({ pa: r.pa, ts: Date.now() })) } catch { /* sem localStorage */ }
      this.k2Status(this.$t('app.k2.central.label.pa_medido', { v: r.pa.toFixed(3) }).toString(), this.$tc('app.k2.central.st.pa_nada_salvo'), 'on')
    }
  }

  // ---------- Validar PA: job com linhas + padrao do Orca ----------
  async paValida () {
    const c = pav.medido
    if (c === null || k2c.ocupado || pav.enviando) return
    const f = paValFaixa(c)
    const p = paValParams({ ...this.valida, mat: this.mat })
    const n = this.slot
    const tnn = paTnn(n)
    const s = await this.paPronto(this.$tc('app.k2.central.btn.pa_validar'))
    if (!s) return
    if (!(await this.k2Confirma(this.$t('app.k2.central.msg.pa_validar', {
      v: c.toFixed(3), tnn, n: f.n, a: f.ini.toFixed(3), b: (f.ini + (f.n - 1) * f.passo).toFixed(3), vel: p.vel, accel: p.accel, bed: p.bed, noz: p.noz, placa: p.placa
    }).toString()))) return
    if (!(await this.k2PodeMover())) return
    const txt = paValArquivo({ n, ...p, ini: f.ini, passo: f.passo, cnt: f.n, marca: c, paAntes: s.extruder.pressure_advance })
    pav.enviando = true
    try {
      this.k2Status(this.$tc('app.k2.central.btn.pa_validar'), this.$tc('app.k2.central.st.pav_enviando'), 'busy')
      await this.serverFilesUploadPost(new File([txt], 'validar_pa.gcode', { type: 'application/octet-stream' }), '', 'gcodes', true)
      pav.texto = this.$tc('app.k2.central.st.pav_enviado')
      await this.paAcompanha(tnn, c)
    } catch (e) {
      const r = (e as { response?: { data?: { error?: { message?: string } } } }).response
      const msg = r?.data?.error?.message || (e as Error).message
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.btn.pa_validar') }).toString(), msg, 'err')
      this.k2Log('!! ' + msg)
      pav.texto = this.$t('app.k2.central.st.pav_falhou', { e: msg }).toString()
    } finally {
      pav.enviando = false
    }
  }

  async paAcompanha (tnn: string, c: number) {
    let visto = false
    let vazio = 0
    for (let i = 0; i < 1080; i++) { // ate 90 min
      await espera(5000)
      let q: Record<string, any>
      try { q = await this.paStatus() } catch { continue }
      const st = q.print_stats.state
      if (st === 'printing' || st === 'paused') {
        visto = true
        this.k2Status(this.$t('app.k2.central.st.pav_validando', { tnn }).toString(), this.$tc(st === 'paused' ? 'app.k2.central.st.pav_pausada' : 'app.k2.central.st.pav_imprimindo'), 'busy')
      } else if (!visto && ++vazio > 12) {
        throw new Error(this.$t('app.k2.central.st.pav_nao_iniciou', { st }).toString())
      } else if (visto) {
        if (st === 'complete') {
          const preso = q['filament_switch_sensor filament_sensor'].filament_detected
          pav.texto = this.$t('app.k2.central.st.pav_fim', {
            filamento: this.$tc(preso ? 'app.k2.central.st.pav_preso' : 'app.k2.central.st.pav_devolvido'), v: c.toFixed(3)
          }).toString()
          this.k2Status(this.$tc('app.k2.central.st.pav_ok'), this.$tc('app.k2.central.st.pav_ok_det'), 'on')
        } else {
          pav.texto = this.$t('app.k2.central.st.pav_outro', { st }).toString()
          this.k2Status(this.$tc('app.k2.central.btn.pa_validar') + ': ' + st, this.$tc('app.k2.central.st.pav_veja'), 'err')
        }
        return
      }
    }
  }
}
</script>

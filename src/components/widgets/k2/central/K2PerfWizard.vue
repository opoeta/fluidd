<template>
  <div class="k2c-painel">
    <p
      v-safe-html="dica"
      class="k2c-dica"
    />
    <div
      v-if="estado === 'intro'"
      class="d-flex flex-wrap mb-2"
      style="gap: 14px"
    >
      <v-text-field
        v-model.number="bed"
        type="number"
        :label="$t('app.k2.central.label.mesa_c')"
        step="5"
        min="0"
        max="110"
        dense
        hide-details
        outlined
        class="k2c-num"
      />
      <v-text-field
        v-model.number="noz"
        type="number"
        :label="$t('app.k2.central.label.bico_c')"
        step="5"
        min="0"
        max="180"
        dense
        hide-details
        outlined
        class="k2c-num"
      />
    </div>

    <!-- passo 2: quantas voltas soltar -->
    <div
      v-if="estado === 'loosen'"
      class="d-flex align-center mb-2"
      style="gap: 8px"
    >
      <b>{{ $t('app.k2.central.perf.passo2') }}</b>
      <v-select
        v-model="voltas"
        :items="[2, 3, 4]"
        dense
        hide-details
        outlined
        class="k2c-num"
      />
      <b>{{ $t('app.k2.central.perf.voltas_ah') }}</b>
    </div>

    <!-- checklist dos 4 parafusos (apertar / soltar) -->
    <div
      v-if="estado === 'bottom' || estado === 'loosen'"
      class="k2c-botoes"
    >
      <app-btn
        v-for="k in ordem"
        :key="k"
        :color="marcado.includes(k) ? 'success' : undefined"
        :disabled="k2.ocupado"
        @click="marca(k)"
      >
        {{ (marcado.includes(k) ? '✓ ' : '') + $t('app.k2.central.ponto.' + k) }}
      </app-btn>
    </div>

    <div class="k2c-botoes mt-2">
      <app-btn
        v-for="(b, i) in botoes"
        :key="i"
        :color="b.principal ? 'primary' : undefined"
        :disabled="k2.ocupado"
        @click="b.fn"
      >
        {{ b.txt }}
      </app-btn>
    </div>
    <div
      v-safe-html="prog"
      class="k2c-dica mt-2"
    />
  </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { k2Estado } from './estado'
import { CANTOS, MM_VOLTA_M4, SLIP_LIMIAR, graus, nivelaCmd, perfAvalia, perfNum, type Canto } from './logic'

// Nivelamento Perfeito: zero mecanico (aperta -> solta N voltas) + curso/fuga por
// parafuso (aperta 1 volta e mede quanto o canto SOBE; ~0,7 mm/volta = ok).
// Toda sondagem e na SUBIDA a partir da posicao de trabalho. Os botoes que mexem
// nos fusos ficam travados durante o wizard (k2.perfAtivo).
type Estado = 'intro' | 'falhou' | 'medir' | 'ajusta' | 'feito' | 'bottom' | 'loosen' | 'slip' | 'calib'
type Botao = { txt: string, fn: () => unknown, principal?: boolean }

const perf = k2Estado(() => ({
  estado: 'intro' as Estado,
  modo: 'nivela' as 'nivela' | 'direto' | 'fuga',
  marcado: [] as Canto[],
  base: null as Record<string, number> | null,
  mmv: {} as Record<string, number>,
  slipIdx: 0,
  slipFase: 'aperta' as 'aperta' | 'solta',
  voltas: 4,
  bed: 60,
  noz: 140,
  falha: null as [string, boolean, boolean?] | null
}))

@Component({})
export default class K2PerfWizard extends Mixins(K2CentralMixin, perf.mixin) {
  declare estado: Estado
  declare modo: 'nivela' | 'direto' | 'fuga'
  declare marcado: Canto[]
  declare base: Record<string, number> | null
  declare mmv: Record<string, number>
  declare slipIdx: number
  declare slipFase: 'aperta' | 'solta'
  declare voltas: number
  declare bed: number
  declare noz: number
  declare falha: [string, boolean, boolean?] | null

  // aberto pelo botao = comeca do zero (mantem as temperaturas e voltas digitadas);
  // remontado no meio (queda do websocket) = continua de onde estava
  created () {
    if (!k2c.perfNovo) return
    k2c.perfNovo = false
    perf.zera(['voltas', 'bed', 'noz'])
  }

  ordem = CANTOS

  get cfg () {
    return perfNum(this.voltas, +this.bed, +this.noz)
  }

  nome (k: string) {
    return this.$tc('app.k2.central.ponto.' + k)
  }

  t (k: string, p?: Record<string, unknown>) {
    return this.$t('app.k2.central.perf.' + k, p).toString()
  }

  marca (k: Canto) {
    if (k2c.ocupado) return
    const i = this.marcado.indexOf(k)
    if (i >= 0) this.marcado.splice(i, 1)
    else this.marcado.push(k)
  }

  get avalia () {
    return perfAvalia(k2c.medAgg)
  }

  resumo () {
    const av = this.avalia
    if (!av) return ''
    return av.cantos.map(c => {
      const ic = c.base ? '🔵' : c.ok ? '✓' : (c.sobe ? '⬆️' : '⬇️')
      let txt: string
      if (c.vazio) txt = this.t('sem_leitura')
      else if (c.base) txt = this.t('base_ref')
      else if (c.ver === 'ok') txt = this.t('ok_desvio', { d: (c.delta as number).toFixed(3) })
      else if (c.ver === 'limite') txt = this.t('limite_desvio', { d: (c.delta as number).toFixed(3) })
      else {
        const { voltas, graus: g } = graus(c.raw as string)
        const qtd = voltas > 0 ? this.$tc('app.k2.central.label.voltas', voltas, { n: voltas }) + (g > 0 ? ' + ' + g + '°' : '') : g + '°'
        txt = this.t(c.sobe ? 'subir_qtd' : 'descer_qtd', { q: qtd })
      }
      return '<div>' + ic + ' <b>' + this.nome(c.k) + '</b>: ' + txt + '</div>'
    }).join('')
  }

  linhasMMv () {
    let s = ''
    for (const k of CANTOS) {
      const v = this.mmv[k]
      if (v == null) continue
      const slip = v < SLIP_LIMIAR
      s += '<div>' + (slip ? '⚠️ ' : '✓ ') + '<b>' + this.nome(k) + '</b>: ' + v.toFixed(2) + ' mm/volta' +
        (v < 0 ? ' ' + this.t('desceu') : slip ? ' ' + this.t('em_falso') : '') + '</div>'
    }
    return s
  }

  get dica () {
    const cfg = this.cfg
    switch (this.estado) {
      case 'intro': return this.t('intro', { noz: cfg.noz, bed: cfg.bed > 0 ? this.t('mais_mesa', { bed: cfg.bed }) : '' })
      case 'falhou': return this.t('falhou')
      case 'medir': return this.t('medindo')
      case 'ajusta': return !this.avalia ? this.t('nao_completou') : this.avalia.todosOk ? this.t('nivelada') : this.t('gire')
      case 'feito': return this.t('feito')
      case 'bottom': return this.t('passo1')
      case 'loosen': return this.t('passo2_det', { n: cfg.n })
      case 'slip': {
        const k = CANTOS[this.slipIdx]
        if (this.slipFase === 'aperta') return this.t('teste_aperta', { i: this.slipIdx + 1, nome: this.nome(k) })
        const v = this.mmv[k]
        const slip = v < SLIP_LIMIAR
        return (slip ? '⚠️ ' : '✓ ') + '<b>' + this.nome(k) + ': ' + v.toFixed(2) + ' mm/volta</b>' +
          (v < 0 ? this.t('teste_desceu') : slip ? this.t('teste_falso') : '. ') + this.t('teste_solte', { nome: this.nome(k) })
      }
      case 'calib': {
        const ruim = CANTOS.filter(k => this.mmv[k] != null && this.mmv[k] < SLIP_LIMIAR).length
        return this.t('curso', { mm: MM_VOLTA_M4 }) + (ruim ? this.t('curso_ruim', { n: ruim }) : this.t('curso_ok'))
      }
    }
    return ''
  }

  get prog () {
    switch (this.estado) {
      case 'intro': return this.t('aviso_zero')
      case 'ajusta': return this.resumo()
      case 'slip': case 'calib': return this.linhasMMv()
    }
    return ''
  }

  get botoes (): Botao[] {
    const fechar = { txt: this.t('fechar'), fn: () => this.$emit('fechar') }
    const cfg = this.cfg
    switch (this.estado) {
      case 'intro': return [
        { txt: this.t('btn_nivelar'), fn: () => this.comeca('direto'), principal: true },
        { txt: this.t('btn_zero'), fn: () => this.comeca('nivela') },
        { txt: this.t('btn_fuga'), fn: () => this.comeca('fuga') },
        fechar
      ]
      case 'falhou': return [
        { txt: this.t('btn_medir_novo'), fn: () => this.mede(...(this.falha || [this.t('rot_nivelamento'), true] as [string, boolean])), principal: true },
        fechar
      ]
      case 'ajusta': {
        const av = this.avalia
        if (!av) return [{ txt: this.t('btn_medir_novo'), fn: () => this.mede(this.t('rot_nivelamento'), true), principal: true }, fechar]
        if (av.todosOk) {
          return [
            { txt: this.t('btn_concluir'), fn: () => this.concluir(), principal: true },
            { txt: this.t('btn_medir_novo'), fn: () => this.mede(this.t('rot_confirmacao'), false) }
          ]
        }
        return [{ txt: this.t('btn_ja_girei'), fn: () => this.mede(this.t('rot_remedicao'), false), principal: true }, fechar]
      }
      case 'feito': return [{ txt: this.t('fechar'), fn: () => this.$emit('fechar'), principal: true }]
      case 'bottom': return this.marcado.length === 4
        ? [{ txt: this.t('btn_apertei'), fn: () => { this.estado = 'loosen'; this.marcado = [] }, principal: true }]
        : []
      case 'loosen': return this.marcado.length === 4
        ? [{
            txt: this.t(this.modo === 'fuga' ? 'btn_soltei_ref' : 'btn_soltei_nivelar', { n: cfg.n }),
            fn: () => (this.modo === 'fuga' ? this.ref() : this.mede(this.t('rot_nivelamento'), true, true)), // g28: a mesa se moveu
            principal: true
          }]
        : []
      case 'slip': {
        if (this.slipFase === 'aperta') return [{ txt: this.t('btn_apertei1'), fn: () => this.slipMede(), principal: true }]
        const ultimo = this.slipIdx >= 3
        return [{
          txt: this.t(ultimo ? 'btn_soltei_resultado' : 'btn_soltei_proximo'),
          fn: () => {
            if (ultimo) this.estado = 'calib'
            else { this.slipIdx++; this.slipFase = 'aperta' }
          },
          principal: true
        }]
      }
      case 'calib': {
        const ruim = CANTOS.some(k => this.mmv[k] != null && this.mmv[k] < SLIP_LIMIAR)
        return [
          { txt: this.t('btn_nivelar_agora'), fn: () => this.mede(this.t('rot_nivelamento'), true), principal: true },
          ...(ruim ? [{ txt: this.t('btn_retestar'), fn: () => this.comeca('fuga') }] : []),
          fechar
        ]
      }
    }
    return []
  }

  // mede os 4 cantos (TILT=1 alinha os fusos; re-medicoes TILT=0) reusando o MEDIR robusto
  async mede (rotulo: string, tilt1: boolean, g28?: boolean) {
    const cfg = this.cfg
    this.estado = 'medir'
    const ok = await this.k2MedirRobusto({ bed: tilt1 ? cfg.bed : 0, noz: cfg.noz, tilt1: tilt1 ? 1 : 0, rotulo, g28: !!g28 })
    this.falha = ok ? null : [rotulo, tilt1, g28]
    this.estado = ok ? 'ajusta' : 'falhou'
  }

  // final: desliga os aquecedores (o NIVELA deixa ligados) e afasta o bico
  async concluir () {
    if (k2c.ocupado || !this.k2SemImpressao()) return
    this.k2Trava(true)
    try {
      await this.k2Gcode('TURN_OFF_HEATERS\nG90\nG1 Z30 F600', 2)
      this.k2Status(this.t('st_concluido'), this.t('st_aquecedores_off'), 'on')
      this.estado = 'feito'
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.t('rot_concluir') }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  async comeca (modo: 'nivela' | 'direto' | 'fuga') {
    if (!(await this.k2PodeMover())) return
    const cfg = this.cfg
    this.modo = modo
    this.base = null
    this.mmv = {}
    this.slipIdx = 0
    this.slipFase = 'aperta'
    this.marcado = []
    k2c.perfAtivo = true
    this.k2Trava(true)
    this.k2Status(this.t('rot_nivelamento'), this.$t('app.k2.central.st.aquecendo_bico', {
      noz: cfg.noz, bed: cfg.bed > 0 ? this.$t('app.k2.central.st.mais_mesa', { bed: cfg.bed }).toString() : ''
    }).toString(), 'busy')
    try {
      if (cfg.bed > 0) await this.k2Gcode('M140 S' + cfg.bed, 1)
      await this.k2Gcode('M104 S' + cfg.noz, 1)
      await this.k2Gcode('M109 S' + cfg.noz, 10)
      if ((await this.k2HomedAxes()).length < 3) await this.k2Gcode('G28', 8)
      if (modo === 'direto') {
        this.k2Trava(false) // o MEDIR robusto gere a propria trava
        await this.mede(this.t('rot_nivelamento'), true)
      } else {
        // apertar tudo SOBE a mesa: tira o bico de perto antes
        if ((await this.k2HomedAxes()).indexOf('z') >= 0) await this.k2Gcode('G90\nG1 Z50 F600', 2)
        this.estado = 'bottom'
        this.marcado = []
        this.k2Status(this.t(modo === 'fuga' ? 'rot_fuga' : 'rot_nivelamento'), this.t('st_aperte'), 'on')
      }
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.t('rot_nivelamento').toLowerCase() }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  async medeCantos () {
    const res = await this.k2LerResults()
    const z: Record<string, number> = {}
    for (const k of CANTOS) if (res[k] && typeof res[k].z === 'number') z[k] = res[k].z as number
    if (Object.keys(z).length < 4) throw new Error(this.t('incompleta'))
    return z
  }

  // referencia: G28 completo ANTES do Z_TILT (a mesa se moveu), depois NIVELA TILT=1
  async ref () {
    const cfg = this.cfg
    this.k2Trava(true)
    this.k2Status(this.t('rot_referencia'), this.t('st_referencia'), 'busy')
    try {
      await this.k2Gcode('G28', 8)
      await this.k2Gcode(nivelaCmd(cfg.bed, cfg.noz, 1), 18)
      this.base = await this.medeCantos()
      this.estado = 'slip'
      this.slipIdx = 0
      this.slipFase = 'aperta'
      this.k2Status(this.t('st_ref_ok'), this.t('st_ref_ok_det'), 'on')
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.t('rot_referencia').toLowerCase() }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  async slipMede () {
    if (!this.k2SemImpressao()) return
    const cfg = this.cfg
    const k = CANTOS[this.slipIdx]
    this.k2Trava(true)
    this.k2Status(this.t('st_teste', { i: this.slipIdx + 1 }), this.t('st_teste_det', { nome: this.nome(k) }), 'busy')
    try {
      if (!this.base) throw new Error(this.t('ref_perdida'))
      if ((await this.k2HomedAxes()).indexOf('z') < 0) throw new Error(this.t('perdeu_home'))
      // TILT=0: mesma referencia, fusos fixos
      await this.k2Gcode(nivelaCmd(0, cfg.noz, 0), 8)
      const z = await this.medeCantos()
      // sinal PRESERVADO: apertar 1 volta DEVE subir (~+0,7); negativo = soltou
      this.$set(this.mmv, k, z[k] - this.base[k])
      this.slipFase = 'solta'
      this.k2Status(this.t('st_teste_ok', { i: this.slipIdx + 1 }), this.mmv[k].toFixed(2) + ' mm/volta', 'on')
    } catch (e) {
      const m = (e as Error).message
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.t('rot_teste') }).toString(),
        m + (/abort|timeout/i.test(m) ? this.t('pode_seguir') : ''), 'err')
      this.k2Log('!! ' + m)
    } finally {
      this.k2Trava(false)
    }
  }
}
</script>

<style lang="scss">
.k2c-painel { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(128, 128, 128, .3); }
.k2c-num { max-width: 110px; }
</style>

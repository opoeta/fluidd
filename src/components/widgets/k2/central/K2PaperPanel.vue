<template>
  <div class="k2c-painel">
    <p
      v-safe-html="$t('app.k2.central.dica.papel')"
      class="k2c-dica"
    />
    <div
      class="d-flex flex-wrap align-center mb-2"
      style="gap: 14px"
    >
      <v-text-field
        v-model.number="cfgZ"
        type="number"
        :label="$t('app.k2.central.label.folha_mm')"
        step="0.01"
        min="0.02"
        max="0.6"
        dense
        hide-details
        outlined
        class="k2c-num"
      />
      <v-text-field
        v-model.number="cfgBed"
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
        v-model.number="cfgNoz"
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
      <v-checkbox
        v-model="cfgMesh"
        :label="$t('app.k2.central.label.conferir_mesh')"
        :title="$t('app.k2.central.label.conferir_mesh_tip')"
        dense
        hide-details
        class="mt-0"
      />
    </div>

    <div
      v-if="!nav"
      class="k2c-botoes"
    >
      <app-btn
        color="primary"
        :disabled="k2.ocupado"
        @click="prep(true)"
      >
        <v-icon left>
          $fire
        </v-icon>
        {{ $t('app.k2.central.btn.papel_quente') }}
      </app-btn>
      <app-btn
        :disabled="k2.ocupado"
        @click="prep(false)"
      >
        <v-icon left>
          $snowflake
        </v-icon>
        {{ $t('app.k2.central.btn.papel_frio') }}
      </app-btn>
    </div>

    <template v-else>
      <p
        v-safe-html="dicaPonto"
        class="k2c-dica"
      />
      <div class="k2c-botoes">
        <app-btn
          v-for="(p, i) in pts"
          :key="p"
          :color="feito.includes(p) ? 'success' : (p === 'center' || atual === p ? 'primary' : undefined)"
          :outlined="atual === p"
          :disabled="k2.ocupado"
          @click="vai(p)"
        >
          {{ (i ? ['', '①', '②', '③', '④'][i] + ' ' : '') + $t('app.k2.central.ponto.' + p) + (p === 'center' ? ' (ref.)' : '') }}
        </app-btn>
      </div>
      <template v-if="ctl">
        <div
          class="d-flex flex-wrap align-center mt-3"
          style="gap: 6px"
        >
          <span class="k2c-det mt-0">{{ $t('app.k2.central.label.z_vivo') }} <b>{{ zLiveTxt }}</b> mm</span>
          <app-btn
            v-for="d in [-0.05, -0.02, -0.01, 0.01, 0.02, 0.05]"
            :key="d"
            small
            outlined
            :disabled="k2.ocupado"
            @click="nudge(d)"
          >
            {{ (d === -0.05 ? 'Z ' : '') + (d > 0 ? '+' : '−') + Math.abs(d).toFixed(2).replace('.', ',') }}
          </app-btn>
          <app-btn
            color="primary"
            :disabled="k2.ocupado"
            @click="marcaOk"
          >
            <v-icon left>
              $check
            </v-icon>
            {{ $t('app.k2.central.btn.marcar_ok') }}
          </app-btn>
        </div>
        <div
          class="d-flex flex-wrap align-center mt-2"
          style="gap: 6px"
        >
          <span class="k2c-det mt-0">{{ $t('app.k2.central.label.mesa') }}</span>
          <app-btn
            v-for="d in [-1, -0.5, 0.5, 1]"
            :key="d"
            small
            outlined
            :disabled="k2.ocupado"
            @click="jog(d)"
          >
            {{ jogTxt(d) }}
          </app-btn>
          <span class="k2c-det mt-0">{{ $t('app.k2.central.label.descer_para') }}</span>
        </div>
      </template>
      <div class="k2c-botoes mt-2">
        <app-btn
          outlined
          :disabled="k2.ocupado"
          @click="sobe"
        >
          {{ $t('app.k2.central.btn.papel_sobe') }}
        </app-btn>
        <app-btn
          outlined
          :disabled="k2.ocupado"
          @click="valida"
        >
          {{ $t('app.k2.central.btn.papel_validar') }}
        </app-btn>
        <app-btn
          outlined
          :disabled="k2.ocupado"
          @click="fim"
        >
          <v-icon left>
            $check
          </v-icon>
          {{ $t('app.k2.central.btn.papel_fim') }}
        </app-btn>
      </div>
      <div class="k2c-dica mt-1">
        {{ $t('app.k2.central.label.pontos_conferidos', { n: feito.length }) }}{{ feito.length >= 5 ? $t('app.k2.central.label.pode_encerrar') : '' }}
      </div>
    </template>
  </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { k2Estado } from './estado'
import {
  PAPEL_FIM_CMD, PAPEL_LS, PAPEL_PTS, papelCoords, papelEstadoMudou, papelJogAlvo, papelJogScript,
  papelNudgeAlvo, papelNudgeScript, papelNum, papelPrintMudou, papelRestaura, papelSobeScript, papelVaiScript, papelZeraCmd
} from './logic'

// Calibracao pela folha (base DnG-Crafts/K2-Leveling): aquece o BICO (ele e o
// probe), home quente, Z_TILT, zera offset + mesh e leva o bico a Z=folha no
// Centro (referencia) e em cada canto. Progresso salvo no navegador.
const papel = k2Estado(() => ({
  cfgZ: 0.10,
  cfgBed: 60,
  cfgNoz: 140,
  cfgMesh: false,
  nav: false,
  ctl: false,
  feito: [] as string[],
  atual: null as string | null,
  zref: null as number | null, // Z acertado no Centro: os cantos vao a ESSE Z
  mesaQuente: true,
  comMesh: false,
  sessao: null as string | null, // print que ja tinha rodado no Iniciar
  xy: null as Record<string, number[]> | null
}))

@Component({})
export default class K2PaperPanel extends Mixins(K2CentralMixin, papel.mixin) {
  declare cfgZ: number
  declare cfgBed: number
  declare cfgNoz: number
  declare cfgMesh: boolean
  declare nav: boolean
  declare ctl: boolean
  declare feito: string[]
  declare atual: string | null
  declare zref: number | null
  declare mesaQuente: boolean
  declare comMesh: boolean
  declare sessao: string | null
  declare xy: Record<string, number[]> | null

  pts = PAPEL_PTS

  get cfg () {
    return papelNum(+this.cfgZ, +this.cfgBed, +this.cfgNoz)
  }

  created () {
    // retoma progresso salvo (reload/queda no meio do processo)
    if (this.nav || this.feito.length) return // sessao em curso nesta pagina: o estado ja esta aqui
    const salvo = papelRestaura(this.lsLe())
    if (salvo.size > 0 && salvo.size < PAPEL_PTS.length) {
      this.feito = [...salvo]
      this.k2Log(this.$t('app.k2.central.log.papel_restaurado', { n: salvo.size }).toString())
    }
  }

  lsLe () {
    try { return localStorage.getItem(PAPEL_LS) } catch { return null }
  }

  salva () {
    try { localStorage.setItem(PAPEL_LS, JSON.stringify(this.feito)) } catch { /* sem localStorage */ }
  }

  get nomeAtual () {
    return this.atual ? this.$tc('app.k2.central.ponto.' + this.atual) : ''
  }

  // Z ao vivo: segue o toolhead so com a Central livre (um poll em voo traria posicao velha)
  get toolheadZ () {
    return this.$typedState.printer.printer.gcode_move?.gcode_position?.[2]
  }

  @Watch('toolheadZ', { immediate: true })
  onZ (z?: number) {
    if (!k2c.ocupado && typeof z === 'number') k2c.papelZlive = z
  }

  get zLiveTxt () {
    return k2c.papelZlive == null ? '—' : k2c.papelZlive.toFixed(3)
  }

  get dicaPonto () {
    if (!this.atual) return this.$tc('app.k2.central.papel.escolha')
    return '<b>' + this.nomeAtual + ':</b> ' + this.$tc(this.comMesh
      ? 'app.k2.central.papel.dica_mesh'
      : (this.atual === 'center' ? 'app.k2.central.papel.dica_centro' : 'app.k2.central.papel.dica_canto'))
  }

  jogTxt (d: number) {
    const n = Math.abs(d).toString().replace('.', ',')
    if (d === -1) return this.$t('app.k2.central.btn.descer_1').toString()
    if (d === 1) return this.$t('app.k2.central.btn.subir_1').toString()
    return (d < 0 ? '▼ ' : '▲ ') + n
  }

  async coords () {
    if (this.xy) return this.xy
    try {
      const q = await this.k2Query({ configfile: ['settings'], toolhead: ['axis_minimum', 'axis_maximum'] })
      const th = q.status.toolhead || {}
      this.xy = papelCoords(q.status.configfile?.settings?.screws_tilt_adjust, th.axis_minimum, th.axis_maximum)
    } catch {
      this.xy = papelCoords(undefined)
    }
    return this.xy
  }

  // posicao Z REAL lida agora + guarda de estado (restart reativou offset/mesh?)
  async zReal () {
    // outro print desde o Iniciar: pode haver peca na mesa
    const mudou = papelPrintMudou(this.sessao, this.k2UltimoPrint)
    if (mudou === 'confirma' && await this.k2Confirma(this.$tc('app.k2.central.papel.print_zerado'))) {
      this.sessao = this.k2UltimoPrint
    } else if (mudou !== 'igual') {
      this.nav = false
      this.ctl = false
      throw new Error(this.$tc('app.k2.central.papel.print_mudou'))
    }
    const q = await this.k2Query({ gcode_move: ['homing_origin', 'gcode_position'], bed_mesh: ['profile_name'] })
    const off = (q.status.gcode_move?.homing_origin || [0, 0, 0])[2] || 0
    const mesh = q.status.bed_mesh?.profile_name || ''
    if (papelEstadoMudou(off, mesh, this.comMesh)) {
      throw new Error(this.$t('app.k2.central.papel.estado_mudou', {
        off: off.toFixed(3), mesh: mesh ? this.$t('app.k2.central.papel.mesh_ativo', { m: mesh }).toString() : ''
      }).toString())
    }
    const p = q.status.gcode_move?.gcode_position // toolhead.position ja vem com a malha somada
    if (!Array.isArray(p)) throw new Error(this.$tc('app.k2.central.papel.sem_posicao'))
    k2c.papelZlive = p[2]
    return p[2] as number
  }

  async vai (k: string) {
    const nome = this.$tc('app.k2.central.ponto.' + k)
    const zAlvo = (k !== 'center' && this.zref != null) ? this.zref : this.cfg.z
    if (!this.k2SemImpressao()) return
    this.atual = k
    this.k2Trava(true)
    this.k2Status(this.$t('app.k2.central.papel.st_folha', { nome }).toString(), this.$t('app.k2.central.papel.st_movendo', { z: zAlvo }).toString(), 'busy')
    try {
      await this.zReal()
      const c = (await this.coords())[k]
      await this.k2Gcode(papelVaiScript(c, zAlvo), 3)
      this.ctl = true
      this.k2Status(this.$t('app.k2.central.papel.st_papel', { nome }).toString(), this.$tc('app.k2.central.papel.st_sinta'), 'on')
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.papel.rot_papel') }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  async prep (quente: boolean) {
    if (!(await this.k2PodeMover())) return
    this.k2Trava(true)
    const cfg = this.cfg
    this.zref = null // referencia nova: re-acertar o Centro
    this.sessao = this.k2UltimoPrint
    this.mesaQuente = quente
    if (this.feito.length >= PAPEL_PTS.length) this.feito = []
    this.feito = this.feito.filter(p => p !== 'center') // o Centro e sempre re-conferido
    this.salva()
    const rot = this.$tc('app.k2.central.papel.rot')
    this.k2Status(rot, this.$t(quente ? 'app.k2.central.papel.st_aquece_quente' : 'app.k2.central.papel.st_aquece_frio', { noz: cfg.noz, bed: cfg.bed }).toString(), 'busy')
    try {
      // o BICO aquece SEMPRE (e o probe); "mesa fria" so pula a MESA
      if (quente) await this.k2Gcode('M140 S' + cfg.bed, 1)
      await this.k2Gcode('M104 S' + cfg.noz, 1)
      await this.k2Gcode('M109 S' + cfg.noz, 10)
      if ((await this.k2HomedAxes()).length < 3) await this.k2Gcode('G28', 8)
      if (quente) await this.k2Gcode('M190 S' + cfg.bed, 12)
      // alinha os fusos ANTES de nivelar os knobs e re-homeia Z ja quente
      this.k2Status(rot, this.$tc('app.k2.central.papel.st_ztilt'), 'busy')
      await this.k2Gcode('BED_MESH_CLEAR\nZ_TILT_ADJUST\nG28 Z', 8)
      this.comMesh = this.cfgMesh
      await this.k2Gcode(papelZeraCmd(this.comMesh), 2)
      this.nav = true
      this.k2Trava(false)
      await this.vai(PAPEL_PTS.find(p => !this.feito.includes(p)) || 'center')
    } catch (e) {
      this.k2Trava(false)
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.papel.rot').toLowerCase() }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    }
  }

  async nudge (d: number) {
    if (k2c.ocupado || !this.k2SemImpressao()) return
    this.k2Trava(true)
    try {
      const alvo = papelNudgeAlvo(await this.zReal(), d)
      await this.k2Gcode(papelNudgeScript(alvo), 1)
      k2c.papelZlive = alvo
      this.k2Status(this.$t('app.k2.central.papel.st_folha', { nome: this.nomeAtual }).toString(),
        'Z=' + alvo.toFixed(3) + 'mm — ' + this.$tc('app.k2.central.papel.st_leia') + (alvo === 0.02 ? this.$tc('app.k2.central.papel.piso_seg') : ''), 'on')
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.papel.rot_ajuste') }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  // jog da mesa: DESCER nunca passa da folha (piso = Z do Centro, ou a folha)
  async jog (d: number) {
    if (k2c.ocupado || !this.k2SemImpressao()) return
    this.k2Trava(true)
    try {
      const piso = this.zref != null ? this.zref : this.cfg.z
      const alvo = papelJogAlvo(await this.zReal(), d, piso)
      await this.k2Gcode(papelJogScript(alvo), 2)
      k2c.papelZlive = alvo
      const bateu = d < 0 && alvo === piso
      this.k2Status(this.$t('app.k2.central.papel.st_folha', { nome: this.nomeAtual }).toString(),
        this.$t('app.k2.central.papel.st_mesa_z', { z: alvo.toFixed(2) }).toString() + (bateu ? this.$tc('app.k2.central.papel.piso_folha') : ''), 'on')
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.papel.rot_mover') }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  marcaOk () {
    if (!this.atual || k2c.ocupado) return
    if (this.atual === 'center' && k2c.papelZlive != null) this.zref = +k2c.papelZlive.toFixed(3)
    if (!this.feito.includes(this.atual)) this.feito.push(this.atual)
    this.salva()
    const prox = PAPEL_PTS.find(p => !this.feito.includes(p))
    if (prox) this.vai(prox)
    else this.k2Status(this.$tc('app.k2.central.papel.rot_folha'), this.$tc('app.k2.central.papel.st_todos'), 'on')
  }

  // fecha o loop: mede com o probe (TILT=0, mesmas temperaturas da sessao)
  async valida () {
    if (k2c.ocupado || !(await this.k2PodeMover())) return
    if (!(await this.k2Confirma(this.$tc('app.k2.central.msg.tire_folha')))) return
    const cfg = this.cfg
    this.k2MedirRobusto({ bed: this.mesaQuente ? cfg.bed : 0, noz: cfg.noz, tilt1: 0, rotulo: this.$tc('app.k2.central.papel.rot_validacao') })
  }

  async sobe () {
    if (k2c.ocupado || !this.k2SemImpressao()) return
    this.k2Trava(true)
    try {
      const z = await this.zReal()
      await this.k2Gcode(papelSobeScript(z), 1)
      k2c.papelZlive = z + 5
      this.k2Status(this.$tc('app.k2.central.papel.rot_folha'), this.$t('app.k2.central.papel.st_subiu', { z: (z + 5).toFixed(2) }).toString(), 'on')
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.papel.rot_subir') }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }

  async fim () {
    if (!this.k2SemImpressao()) return
    this.k2Trava(true)
    try {
      await this.k2Gcode(PAPEL_FIM_CMD, 8)
      this.feito = []
      this.salva()
      this.atual = null
      this.nav = false
      this.ctl = false
      this.k2Status(this.$tc('app.k2.central.papel.st_encerrada'), this.$tc('app.k2.central.papel.st_encerrada_det'), 'on')
      this.$emit('fechar')
    } catch (e) {
      this.k2Status(this.$t('app.k2.central.st.falhou', { x: this.$tc('app.k2.central.papel.rot_encerrar') }).toString(), (e as Error).message, 'err')
      this.k2Log('!! ' + (e as Error).message)
    } finally {
      this.k2Trava(false)
    }
  }
}
</script>

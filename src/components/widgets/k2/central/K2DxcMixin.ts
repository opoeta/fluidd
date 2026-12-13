// Estado e acoes do DXC2 (plugin k2_dxc2), usados pelo card, pela rotina guiada e pela purga.
import Vue from 'vue'
import { Component, Mixins } from 'vue-property-decorator'
import K2CentralMixin, { k2c } from './K2CentralMixin'
import { dxcValida } from './ajustes'

export const dxc = Vue.observable({
  ativo: false,
  plugin: true,
  lido: null as boolean | null, // null = ainda nao leu; false = sem leitura
  vals: {} as Record<string, string>
})

@Component({})
export default class K2DxcMixin extends Mixins(K2CentralMixin) {
  get dxc () {
    return dxc
  }

  async dxcAtualiza () {
    try {
      const d = await this.k2Api<{ active?: boolean, values?: Record<string, string> }>('get', '/server/k2/dxc2')
      dxc.ativo = !!d.active
      dxc.vals = d.values || {}
      dxc.plugin = true
      dxc.lido = true
    } catch (e) {
      if ((e as { status?: number }).status) dxc.plugin = false
      else dxc.lido = false
    }
  }

  // box.cfg alterado: o firmware precisa reiniciar
  async dxcRestart (msg: string) {
    this.k2Status(msg, this.$tc('app.k2.central.ajustes.st.dxc_reiniciando'), 'busy')
    try { await this.k2FirmwareRestart() } catch { /* a queda da conexao e esperada */ }
    await new Promise(resolve => setTimeout(resolve, 4000)) // o estado ainda diz ready ate ver a queda
    if (await this.k2EsperaReady(90000)) this.k2Status(this.$tc('app.k2.central.st.pronta'), this.$tc('app.k2.central.ajustes.st.dxc_aplicado'), 'on')
    else this.k2Status(this.$tc('app.k2.central.ajustes.st.fw_reiniciando'), this.$tc('app.k2.central.ajustes.st.aguarde'), 'busy')
    await this.dxcAtualiza()
  }

  async dxcAlterna (ativar: boolean, pergunta: string) {
    if (!(await this.k2Autoriza(pergunta))) return
    this.k2Trava(true)
    try {
      const res = await this.k2Api<{ backup?: string }>('post', '/server/k2/dxc2', { action: ativar ? 'enable' : 'disable' })
      this.k2Log('// DXC2 ' + (ativar ? 'ativado' : 'desativado') + (res.backup ? ' (backup ' + res.backup + ')' : ''))
      await this.dxcRestart(this.$tc('app.k2.central.ajustes.st.' + (ativar ? 'dxc_ativando' : 'dxc_desativando')))
    } catch (e) {
      this.k2Log('!! DXC2: ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.dxc_falha'), (e as Error).message, 'err')
    } finally {
      this.k2Trava(false)
    }
  }

  async dxcSalvar (pares: [string, string][], msg: string) {
    if (k2c.ocupado) return
    const erro = dxcValida(pares)
    if (erro) {
      const m = erro.erro === 'janela'
        ? this.$tc('app.k2.central.ajustes.st.janela')
        : this.$t('app.k2.central.ajustes.st.valor_invalido', { k: erro.key }).toString() +
          (erro.faixa ? this.$t('app.k2.central.ajustes.st.faixa', { a: erro.faixa[0], b: erro.faixa[1] }).toString() : '')
      this.k2Log('!! ' + m)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), m, 'err')
      return
    }
    if (!(await this.k2Autoriza(this.$tc('app.k2.central.ajustes.msg.dxc_salvar')))) return
    this.k2Trava(true)
    try {
      for (const [key, v] of pares) {
        const value = String(v).trim()
        await this.k2Api('post', '/server/k2/dxc2', { action: 'set', key, value })
        this.k2Log('// ' + key + '=' + value)
      }
      await this.dxcRestart(msg)
    } catch (e) {
      this.k2Log('!! ' + (e as Error).message)
      this.k2Status(this.$tc('app.k2.central.ajustes.st.falha_salvar'), (e as Error).message, 'err')
    } finally {
      this.k2Trava(false)
    }
  }
}

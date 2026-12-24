// O estado dos paineis (assistente DXC2, wizard, folha) tem que sobreviver a remontagem do componente.
import { Component, Mixins } from 'vue-property-decorator'
import { k2Estado } from '../estado'

const est = k2Estado(() => ({ passo: 0, itens: [false, false], bed: 60 }))

@Component({})
class Painel extends Mixins(est.mixin) {
  declare passo: number
  declare itens: boolean[]
  declare bed: number

  render () {
    return null
  }
}

describe('k2Estado', () => {
  it('guarda os campos fora do componente e zera so o que nao e configuracao', () => {
    const a = new Painel()
    expect(a.passo).toBe(0)
    a.passo = 3
    a.bed = 55
    a.$set(a.itens, 1, true)
    a.$destroy()
    a.passo = 4 // acao em curso terminando depois de a pagina ser desmontada
    const b = new Painel()
    expect([b.passo, b.bed, b.itens]).toEqual([4, 55, [false, true]])
    est.zera(['bed'])
    expect([b.passo, b.bed, b.itens]).toEqual([0, 55, [false, false]])
  })
})

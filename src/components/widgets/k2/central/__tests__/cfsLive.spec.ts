import { describe, expect, it } from 'vitest'
import { aplicaDelta, erroEntupimento, erroId, etapaAtiva, slotMovendo, type BoxsInfo } from '../cfsLive'

const info = (): BoxsInfo & Record<string, unknown> => ({
  materialBoxs: [
    { id: 1, type: 0, materials: [{ id: 0, state: 2 }, { id: 1, state: 3 }, { id: 2, state: 0 }, { id: 3, state: 1 }] },
    { id: 9, type: 1, materials: [{ id: 0, state: 3 }] } // nao e CFS
  ]
})

describe('CFS ao vivo (9999)', () => {
  it('faixa so com a 9999 aberta e etapa fora de 0/3/14', () => {
    expect(etapaAtiva(107, true)).toBe(true)
    expect(etapaAtiva(107, false)).toBe(false)
    expect([0, 3, 14, null].map(f => etapaAtiva(f, true))).toEqual([false, false, false, false])
  })

  it('nomeia o slot so quando exatamente um esta alimentando/retraindo', () => {
    expect(slotMovendo(info())).toBe('T1B')
    const i = info()
    aplicaDelta(i, { materialState: { boxId: 1, materialId: 0, state: 4 } })
    expect(slotMovendo(i)).toBe('')
    aplicaDelta(i, { materialState: { boxId: 1, materialId: 1, state: 2 } })
    aplicaDelta(i, { materialState: { boxId: 1, materialId: 0, state: 2 } })
    expect(slotMovendo(i)).toBe('')
    expect(slotMovendo(null)).toBe('')
  })

  it('erro: id para dispensar e dica de entupimento 836/839', () => {
    expect(erroId({ key: 836, value: ' x ' })).toBe('836|x')
    expect(erroId(null)).toBe('')
    expect([836, 839, 2836, 22].map(key => erroEntupimento({ key }))).toEqual([true, true, true, false])
  })
})

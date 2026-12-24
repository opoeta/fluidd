import { describe, expect, it } from 'vitest'
import {
  codigoAtolamento, linhasPorSlot, preVoo, primeiraArquivo, primeiraErro, primeiraValores, slugPlaca
} from '../extras'

const op = { n: 0, noz: 215, bed: 50, mat: 'PLA', placa: 'Textured PEI Plate', centro: 0.06, passo: 0.02, qtd: 5 }

describe('atolamento', () => {
  it('codigo do CFS vale sempre; o da mensagem so com o print parado', () => {
    expect(codigoAtolamento(836, 'standby', '')).toBe(836)
    expect(codigoAtolamento(2846, 'standby', '')).toBe(846)
    expect(codigoAtolamento(null, 'paused', '{"code":"key846"}')).toBe(846)
    expect(codigoAtolamento(null, 'printing', 'key846')).toBeNull()
    expect(codigoAtolamento(null, 'error', 'key111')).toBeNull()
  })
})

describe('pre-voo', () => {
  it('avisa Z-offset que falta e umidade alta', () => {
    expect(slugPlaca('Textured PEI Plate')).toBe('textured_pei_plate')
    const box = { T1: { dry_and_humidity: '58' }, T2: { dry_and_humidity: '30' } }
    const o = { placa: 'Textured PEI Plate', mat: 'PLA-CF', tnns: ['T1A', 'T1B', 'T2A'] }
    expect(preVoo(o, {}, box).map(a => a.codigo)).toEqual(['sem_zoff', 'umidade'])
    expect(preVoo(o, { zoff_pla_textured_pei_plate: 0.07 }, {})).toEqual([])
  })
})

describe('diario', () => {
  it('ordena os slots e zera o que falta', () => {
    expect(linhasPorSlot({ T2A: { falhas: 1 }, T1B: { trocas: 3 } })).toEqual([
      { tnn: 'T1B', trocas: 3, falhas: 0 }, { tnn: 'T2A', trocas: 0, falhas: 1 }
    ])
  })
})

describe('primeira camada', () => {
  it('escada de offsets absolutos em volta do centro', () => {
    expect(primeiraValores(op)).toEqual([0.02, 0.04, 0.06, 0.08, 0.1])
    const g = primeiraArquivo(op)
    expect(g.match(/^SET_GCODE_OFFSET Z=.*/gm)).toEqual(
      ['0.020', '0.040', '0.060', '0.080', '0.100', '0.060'].map(v => 'SET_GCODE_OFFSET Z=' + v))
    expect(g).toContain('START_PRINT EXTRUDER_TEMP=215')
    expect(g.indexOf('DXC2_END_UNLOAD')).toBeGreaterThan(g.lastIndexOf('SET_GCODE_OFFSET'))
    expect(g).not.toMatch(/NaN|undefined/)
    // tudo dentro da mesa
    for (const m of g.split('; quadrado 1')[1].matchAll(/^G1 X([\d.]+) Y([\d.]+)/gm)) {
      expect(+m[1]).toBeLessThanOrEqual(350)
      expect(+m[2]).toBeLessThanOrEqual(378)
    }
  })
  it('recusa valores perigosos', () => {
    expect(primeiraErro(op)).toBeNull()
    expect(primeiraErro({ ...op, centro: 0.4 })).toBe('faixa')
    expect(primeiraErro({ ...op, centro: -0.12 })).toBe('faixa')
    expect(primeiraErro({ ...op, passo: 0.1 })).toBe('passo')
    expect(primeiraErro({ ...op, noz: 20 })).toBe('temp')
  })
})

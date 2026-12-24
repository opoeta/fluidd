import { describe, expect, it } from 'vitest'
import {
  filamentoMudou,
  DXC_UNLOAD, aquecerValido, cfsEditCorpo, paChave, paMudou, avaliaArquivo, extrusaoCmd, cfsSlots, dxcToolCmd, dxcValida, fbFisicoDe, filamentoSpoolman, leitorGcode,
  runoutCadeia, spoolTnn, trocaValida
} from '../ajustes'
import type { K2Slot } from '@/store/k2Device/types'

const slot = (boxId: number, slotId: number, extra: Partial<K2Slot> = {}): K2Slot => ({
  box_id: boxId, slot_id: slotId, external: false, label: '', material: 'PLA', name: '', color: '#FF0000', occupied: true, percent: null, humidity: null, ...extra
})

describe('DXC2', () => {
  it('valida faixa, formato e janela do corte', () => {
    expect(dxcValida([['check_cut_pos_x_min', '-9.5'], ['check_cut_pos_x_max', '-5']])).toBeNull()
    expect(dxcValida([['check_cut_pos_x_min', '-95']])).toMatchObject({ erro: 'valor', key: 'check_cut_pos_x_min' })
    expect(dxcValida([['buffer_empty_len', '']])).toMatchObject({ erro: 'valor' })
    expect(dxcValida([['check_cut_pos_x_min', '-5'], ['check_cut_pos_x_max', '-5']])).toEqual({ erro: 'janela' })
  })

  it('unload zera as tentativas antes', () => {
    expect(dxcToolCmd('DXC2_END_UNLOAD')).toBe(DXC_UNLOAD)
    expect(DXC_UNLOAD.split('\n')).toEqual(['SET_GCODE_VARIABLE MACRO=DXC2_END_UNLOAD VARIABLE=attempts VALUE=0', 'DXC2_END_UNLOAD'])
    expect(dxcToolCmd('T3')).toBe('T3')
  })

  it('piso de purga', () => {
    expect([0, 40, 150].every(trocaValida)).toBe(true)
    expect([39, 151, -1, NaN].some(trocaValida)).toBe(false)
  })
})

describe('CFS', () => {
  const fisico = fbFisicoDe({ T1: { vender: ['x', '-1', 'x', 'x'], remain_len: ['50', '-1', '50', '50'] }, filament: 0 })
  const slots = cfsSlots([
    slot(1, 0), slot(1, 1), slot(1, 2), slot(1, 3, { color: '#00FF00' }), slot(2, 0),
    slot(1, 0, { external: true })
  ], fisico)

  it('presenca fisica derruba o fantasma', () => {
    expect(fisico).toEqual({ T1A: true, T1B: false, T1C: true, T1D: true })
    expect(slots.map(s => s.tnn + (s.present ? '+' : '-'))).toEqual(['T1A+', 'T1B-', 'T1C+', 'T1D+', 'T2A+'])
  })

  it('cadeia de runout na mesma caixa, mesmo material e cor', () => {
    expect(runoutCadeia(slots, 'T1A')).toEqual({ ativo: 'T1A', reservas: ['T1C'] })
    expect(runoutCadeia(slots, 'T1B')).toBeNull()
    expect(runoutCadeia(slots, null)).toBeNull()
  })

  it('le as ferramentas do gcode e confere com os slots', () => {
    const l = leitorGcode()
    for (const x of ['M8200 C S0', 'T0', 'M8200 P S1 ; troca', 'M8200 L I3', 'T0', 'T9', 'G1 X1', '; filament_type = PETG;PLA;PLA;PLA']) l.linha(x)
    const lido = l.fim()
    expect(lido.ordem).toEqual([0, 1, 3, 9])
    expect(avaliaArquivo(lido.ordem, lido.tipos, slots).map(i => i.tnn + ':' + i.codigo))
      .toEqual(['T1A:material', 'T1B:vazio', 'T1D:ok', 'T3B:sem_cfs'])
    expect(avaliaArquivo([16], null, slots)[0].codigo).toBe('indice')
  })

  it('spoolman: tag e filament', () => {
    expect(spoolTnn({ extra: { tag: '"T1A"' } })).toBe('T1A')
    expect(spoolTnn({ extra: { tag: '"abc"' } })).toBeNull()
    expect(filamentoSpoolman({ ...slots[0], brand: 'Creality', tmax: 230 })).toEqual({
      name: 'Creality PLA', material: 'PLA', diameter: 1.75, color_hex: 'FF0000', settings_extruder_temp: 230
    })
  })
})

describe('extrusao manual', () => {
  it('monta o gcode em modo relativo e recusa bico frio e valores ruins', () => {
    expect(extrusaoCmd(1, 50, 300, 220)).toEqual({ cmd: 'M83\nG1 E50 F300' })
    expect(extrusaoCmd(-1, 10, 120, 200)).toEqual({ cmd: 'M83\nG1 E-10 F120' })
    expect(extrusaoCmd(1, 50, 300, 169)).toEqual({ erro: 'frio' })
    expect(extrusaoCmd(1, 0, 300, 220)).toEqual({ erro: 'mm' })
    expect(extrusaoCmd(1, 5, NaN, 220)).toEqual({ erro: 'vel' })
  })

  it('aquecer so entre 150 e 300', () => {
    expect([149, 150, 300, 301].map(aquecerValido)).toEqual([false, true, true, false])
  })
})

describe('Editor do slot do CFS', () => {
  const f = { material: 'petg-cf', cor: '#22AA55', marca: ' Creality ', nome: '', tmin: '', tmax: '', pa: '' }

  it('monta o corpo do POST /server/k2/cfs/edit so com o que foi preenchido', () => {
    expect(cfsEditCorpo('T1A', f)).toEqual({ corpo: { tnn: 'T1A', materialType: 'PETG-CF', color: '#22aa55', name: '', brand: 'Creality' } })
    expect(cfsEditCorpo('T2D', { ...f, tmin: '220', tmax: 270, pa: '0,045' })).toEqual({
      corpo: { tnn: 'T2D', materialType: 'PETG-CF', color: '#22aa55', name: '', brand: 'Creality', minTemp: 220, maxTemp: 270, pressure: '0.045' }
    })
  })

  it('recusa slot, material, cor, temperatura e PA invalidos', () => {
    expect(cfsEditCorpo('T5A', f)).toEqual({ erro: 'tnn' })
    expect(cfsEditCorpo('T1A', { ...f, material: 'PLA;M112' })).toEqual({ erro: 'material' })
    expect(cfsEditCorpo('T1A', { ...f, cor: 'red' })).toEqual({ erro: 'cor' })
    expect(cfsEditCorpo('T1A', { ...f, tmin: '100' })).toEqual({ erro: 'temp' })
    expect(cfsEditCorpo('T1A', { ...f, tmin: '250', tmax: '240' })).toEqual({ erro: 'temp' })
    expect(cfsEditCorpo('T1A', { ...f, tmax: '220.5' })).toEqual({ erro: 'temp' })
    expect(cfsEditCorpo('T1A', { ...f, pa: '1.5' })).toEqual({ erro: 'pa' })
    expect(cfsEditCorpo('T1A', { ...f, pa: '0.04 ; G28' })).toEqual({ erro: 'pa' })
  })

  it('PA vai para a chave do material-base que o START_PRINT le', () => {
    expect(paChave('PETG-CF')).toBe('pa_petg')
    expect(paChave('Hyper PLA')).toBe('pa_hyper')
    expect(paChave('PLA')).toBe('pa_pla')
    expect(paChave('-')).toBeNull()
  })

  it('PA so conta como mudado quando o numero muda', () => {
    expect(paMudou('0.04', '0.04')).toBe(false)
    expect(paMudou('0.040', '0.04')).toBe(false) // "0,040" chega normalizado pelo cfsEditCorpo
    expect(paMudou('0.045', '0.04')).toBe(true)
    expect(paMudou('0', '')).toBe(true) // slot sem PA: 0 digitado e mudanca
  })
})

describe('filamentoMudou', () => {
  const antigo = { material: 'PLA', color_hex: 'FF0000' }
  it('rolo trocado vs mesma edicao', () => {
    expect(filamentoMudou(antigo, { material: 'PETG', color_hex: 'FF0000' })).toBe(true)
    expect(filamentoMudou(antigo, { material: 'PLA', color_hex: '000000' })).toBe(true)
    expect(filamentoMudou(antigo, { material: 'pla', color_hex: 'ff0000' })).toBe(false)
    expect(filamentoMudou({}, { material: 'PLA', color_hex: '000000' })).toBe(false)
  })
})

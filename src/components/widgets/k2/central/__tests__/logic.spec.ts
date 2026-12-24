// Comparacao com o comportamento do calibra.html (dev-mock/test_parafusos.js e
// test_guardas.js do k2-improvements), mais os scripts G-code que precisam ser identicos.
import {
  agrega, boxAtivoTnn, boxMaterialZc, calValida, cardDoCanto, ehRede, ehReinicio, livreImprimindo,
  longeDoCentro, meshNoPonto, offsetAindaNaoAplicado,
  meshParcial, nivelRawDeDiff, nivelVeredito, papelCoords, papelEstadoMudou, papelJogAlvo, papelNudgeAlvo, papelPrintMudou,
  papelNum, papelRestaura, papelVaiScript, perfAvalia, perfNum, placasDeVars, precisaDesempate,
  resultadosDoAgg, soakCmd, zcMatAtual, zcNome, zcSalvoDe, zwPatch, zwPreparo, zwSoak, PAPEL_FIM_CMD,
  MESH_CAL_CMD, nivelaCmd, type ScrewResults
} from '../logic'

const raw = (t: number) => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')

describe('veredito dos parafusos (NIVEL-REGRA)', () => {
  it('<=3 min ok, 4-5 limite, >=6 girar', () => {
    for (let t = 0; t <= 130; t++) {
      expect(nivelVeredito(raw(t))).toBe(t <= 3 ? 'ok' : t <= 5 ? 'limite' : 'girar')
    }
    expect(nivelVeredito('00:60')).toBe('girar') // o py pode mandar 00:60
  })

  it('diff (mm) -> VV:MM com 0,7 mm/volta e rollover de 60 min', () => {
    expect(nivelRawDeDiff(0.0005)).toBe('00:00')
    expect(nivelRawDeDiff(-0.035)).toBe('00:03')
    expect(nivelRawDeDiff(0.7)).toBe('01:00')
    expect(nivelRawDeDiff(0.6999)).toBe('01:00')
  })
})

describe('convencao SUBIR/DESCER (fechada: CW = SUBIR = horario)', () => {
  it('canto abaixo da base (sign CW) -> SUBIR girando horario', () => {
    const c = cardDoCanto({ sign: 'CW', adjust_raw: '00:30', delta: 0.35 }, 0)
    expect(c).toMatchObject({ tipo: 'girar', sobe: true, horario: true, ruim: true, gg: 180 })
  })

  it('canto acima da base (sign CCW) -> DESCER girando anti-horario', () => {
    const c = cardDoCanto({ sign: 'CCW', adjust_raw: '00:10', delta: 0.117 }, 0)
    expect(c).toMatchObject({ tipo: 'girar', sobe: false, horario: false, ruim: false, cor: '#ffb74d' })
  })

  it('agregado: diff = z_base - z_canto > 0 vira CW (SUBIR)', () => {
    const passe = (z1: number): ScrewResults => ({
      screw1: { z: z1 }, screw2: { z: 0, is_base: true }, screw3: { z: 0.2 }, screw4: { z: 0.01 }
    })
    const agg = agrega([passe(-0.3), passe(-0.31)], 1)
    expect(agg).not.toBeNull()
    const res = resultadosDoAgg(agg!)
    expect(res.screw1).toMatchObject({ sign: 'CW', is_base: false })
    expect(res.screw3).toMatchObject({ sign: 'CCW' })
    expect(res.screw2).toMatchObject({ is_base: true, adjust_raw: '00:00' })
    expect(cardDoCanto(res.screw4, 0).tipo).toBe('ok')
    const av = perfAvalia(agg)!
    expect(av.todosOk).toBe(false)
    expect(av.cantos.find(c => c.k === 'screw1')).toMatchObject({ sobe: true, ok: false })
  })
})

describe('medicao robusta', () => {
  const p = (z: number): ScrewResults => ({ screw1: { z: 0, is_base: true }, screw2: { z }, screw3: { z: 0 }, screw4: { z: 0 } })

  it('mediana das diferencas por passe e spread', () => {
    const agg = agrega([p(0.1), p(0.2), p(0.12)], 5)!
    expect(agg.n).toBe(3)
    expect(agg.base).toBe('screw1')
    const a = agg.screw2 as { diff: number, spread: number }
    expect(a.diff).toBeCloseTo(-0.12)
    expect(a.spread).toBeCloseTo(0.1)
  })

  it('desempate so quando um canto diverge >0,03 mm', () => {
    expect(precisaDesempate([p(0.1), p(0.12)])).toBe(false)
    expect(precisaDesempate([p(0.1), p(0.14)])).toBe(true)
  })

  it('passe sem base valida e descartado', () => {
    expect(agrega([{ screw1: { z: 1 } }], 0)).toBeNull()
  })

  it('comandos do NIVELA_PARAFUSOS iguais aos da pagina antiga', () => {
    expect(nivelaCmd(60, 140, 1, 3)).toBe('NIVELA_PARAFUSOS BED_TEMP=60 NOZ_TEMP=140 TILT=1 SAMPLES=3')
    expect(nivelaCmd(0, 140, 0, 1)).toBe('NIVELA_PARAFUSOS BED_TEMP=0 NOZ_TEMP=140 TILT=0 SAMPLES=1')
    expect(nivelaCmd(60, 140, 1)).toBe('NIVELA_PARAFUSOS BED_TEMP=60 NOZ_TEMP=140 TILT=1') // wizard (referencia)
  })
})

describe('guardas', () => {
  it('liberados imprimindo: so ajuste de Z/variaveis/PA/leitura do mesh', () => {
    expect(livreImprimindo('SET_GCODE_OFFSET Z_ADJUST=0.01 MOVE=1')).toBe(true)
    expect(livreImprimindo('SAVE_VARIABLE VARIABLE=x VALUE=1\nBED_MESH_OUTPUT')).toBe(true)
    expect(livreImprimindo('SET_GCODE_OFFSET Z=0 MOVE=1\nG28')).toBe(false)
    expect(livreImprimindo('BED_MESH_CALIBRATE')).toBe(false)
    expect(livreImprimindo('SAVE_CONFIG')).toBe(false)
  })

  it('rede/timeout e reinicio do Klipper', () => {
    expect(ehRede(new TypeError('Failed to fetch'))).toBe(true)
    expect(ehRede({ name: 'AbortError', message: 'timeout' })).toBe(true)
    expect(ehRede(new Error('Socket disconnected'))).toBe(true)
    expect(ehRede(new Error('key33: x'))).toBe(false)
    expect(ehReinicio('Klippy not ready')).toBe(true)
    expect(ehReinicio('key3: x')).toBe(true)
    expect(ehReinicio('key33: x')).toBe(false) // key33 nao e key3: falha direto
  })

  it('SAVE_CONFIG: mesh default parcial e detectado', () => {
    const cfg = { mesh_min: [5, 5], mesh_max: [345, 345] }
    expect(meshParcial({ default: { mesh_params: { min_x: 5, min_y: 5, max_x: 345, max_y: 345 } } }, cfg)).toBe(false)
    expect(meshParcial({ default: { mesh_params: { min_x: 82, min_y: 83, max_x: 268, max_y: 267 } } }, cfg)).toBe(true)
    expect(meshParcial(undefined, cfg)).toBe(false)
  })

  it('mesh da mesa toda nao herda objetos do print anterior', () => {
    expect(MESH_CAL_CMD).toBe('EXCLUDE_OBJECT_DEFINE RESET=1\nBED_MESH_CALIBRATE')
  })
})

describe('wizard e folha', () => {
  it('limites das entradas', () => {
    expect(perfNum(9, 900, 900)).toEqual({ n: 4, bed: 120, noz: 180 })
    expect(perfNum(3, -1, -1)).toEqual({ n: 3, bed: 60, noz: 140 })
    expect(papelNum(0, 60, 250)).toEqual({ z: 0.1, bed: 60, noz: 180 })
    expect(papelNum(0.15, -5, -5)).toEqual({ z: 0.15, bed: 60, noz: 140 })
  })

  it('pisos: ajuste fino nunca abaixo de 0,02 e jog nunca abaixo da folha', () => {
    expect(papelNudgeAlvo(0.03, -0.05)).toBe(0.02)
    expect(papelJogAlvo(0.5, -1, 0.1)).toBe(0.1)
    expect(papelJogAlvo(0.5, 1, 0.1)).toBe(1.5)
  })

  it('progresso restaurado nunca inclui o Centro', () => {
    expect([...papelRestaura('["center","screw1","xx"]')]).toEqual(['screw1'])
    expect(papelRestaura('lixo').size).toBe(0)
  })

  it('coordenadas do config, centro do curso e fallback', () => {
    const c = papelCoords({ screw1: [10, 20] }, [0, 0], [350, 340])
    expect(c.screw1).toEqual([10, 20])
    expect(c.screw2).toEqual([307, 28])
    expect(c.center).toEqual([175, 170])
    expect(papelCoords(undefined).center).toEqual([176, 171])
  })

  it('scripts de movimento identicos', () => {
    expect(papelVaiScript([45, 28], 0.1)).toBe('G90\nG21\nG1 Z5 F300\nG1 X45 Y28 F36000\nG1 Z0.1 F300')
    expect(PAPEL_FIM_CMD).toBe('TURN_OFF_HEATERS\nG90\nG21\nG1 Z15 F300\nG28')
  })

  it('guarda de estado da folha', () => {
    expect(papelEstadoMudou(0, '', false)).toBe(false)
    expect(papelEstadoMudou(0.05, '', false)).toBe(true)
    expect(papelEstadoMudou(0, 'default', false)).toBe(true)
    expect(papelEstadoMudou(0, 'default', true)).toBe(false)
  })

  it('print zerado para standby pergunta; outro print aborta', () => {
    expect(papelPrintMudou('complete|a.gcode|100', 'complete|a.gcode|100')).toBe('igual')
    expect(papelPrintMudou('complete|a.gcode|100', 'standby||0')).toBe('confirma')
    expect(papelPrintMudou('complete|a.gcode|100', 'complete|b.gcode|200')).toBe('aborta')
    expect(papelPrintMudou('standby||0', 'printing|b.gcode|3')).toBe('aborta')
  })
})

describe('Z-offset por placa', () => {
  it('offset salvo: material, senao default, senao nada', () => {
    expect(zcSalvoDe({ zoff_pla_a: 0.1, zoff_default_a: 0.2 }, 'PLA', 'a')).toBe(0.1)
    expect(zcSalvoDe({ zoff_default_a: 0.2 }, 'PETG', 'a')).toBe(0.2)
    expect(zcSalvoDe({}, 'PLA', 'a')).toBeNull()
  })

  it('placas auto-registradas e nomes', () => {
    const l = placasDeVars({ placa_minha_placa: 'Minha Placa', placa_x: '', outra: 'y' })
    expect(l.minha_placa).toBe('Minha Placa')
    expect(l.x).toBeUndefined()
    expect(zcNome(l, 'zoff_pla_minha_placa')).toBe('PLA + Minha Placa')
    expect(zcNome(l, 'zoff_petg_smooth_pei')).toBe('PETG + Smooth PEI')
  })

  it('material da impressao atual', () => {
    expect(zcMatAtual({ cur_mat: 'pla' })).toBe('PLA')
    expect(zcMatAtual({ cur_mat: 'pvb' })).toEqual({ fora: 'PVB' })
    expect(zcMatAtual({})).toBeNull()
  })

  it('soak: vazio = None, faixa 0..60', () => {
    expect(soakCmd('')).toBe('SAVE_VARIABLE VARIABLE=soak_min VALUE=None')
    expect(soakCmd('5')).toBe('SAVE_VARIABLE VARIABLE=soak_min VALUE=5')
    expect(soakCmd('61')).toBeNull()
    expect(zwSoak(false, { soak_min: 10 }, 100)).toBe(0)
    expect(zwSoak(true, {}, 100)).toBe(5)
    expect(zwSoak(true, { soak_min: 90 }, 60)).toBe(60)
  })

  it('restaurar: so um k2_vars.cfg de verdade', () => {
    expect(calValida('[Variables]\nmesh_scale = 1.0\nmesh_trim = None\n')).toBe(true)
    expect(calValida('[printer]\nkinematics = corexy\n')).toBe(false)
    expect(calValida('[Variables]\n[gcode_macro X]\n')).toBe(false)
  })

  it('assistente: mesma ordem do START_PRINT, escala so quando ligada', () => {
    const g = zwPreparo(60, 0, 0.035, 1, '').trim().split('\n')
    expect(g.indexOf('Z_TILT_ADJUST')).toBeLessThan(g.indexOf('G28 Z'))
    expect(g.indexOf('G28 Z')).toBeLessThan(g.indexOf('BED_MESH_CALIBRATE'))
    expect(g[g.indexOf('BED_MESH_CALIBRATE') - 1]).toBe('EXCLUDE_OBJECT_DEFINE RESET=1')
    expect(g[g.length - 1]).toBe('SET_GCODE_OFFSET Z=0.035')
    expect(g.some(l => /^(?:G4|BED_MESH_SCALE)/.test(l))).toBe(false)
    expect(zwPreparo(100, 5, 0, 0.5, '')).toContain('G4 P300000\n')
    expect(zwPreparo(60, 0, 0, 0.5, '')).toContain('BED_MESH_SCALE FACTOR=0.5')
  })

  it('patch anda em Y a cada redesenho', () => {
    expect(zwPatch(0)).toContain('G1 X155 Y145 F9000')
    expect(zwPatch(2)).toContain('G1 X155 Y165 F9000')
    expect(zwPatch(5)).toBe(zwPatch(0))
  })
})

describe('CFS (objeto box)', () => {
  const box = {
    filament: '1',
    same_material: [['000001', '0FF0000', ['T1B'], 'Hyper PLA']],
    T1: { filament: 'B', vender: ['none', 'Creality', 'none', 'none'], material_type: ['-1', '000001', '-1', '-1'] }
  }

  it('slot carregado e material', () => {
    expect(boxAtivoTnn(box)).toBe('T1B')
    expect(boxMaterialZc(box)).toBe('PLA')
    expect(boxAtivoTnn({ T1: { filament: 'A', vender: ['none'] } })).toBeNull()
    expect(boxAtivoTnn(undefined)).toBeNull()
  })
})

describe('Salvar o Z-offset durante a impressao', () => {
  const mesh = { mesh_matrix: [[0, 0.1], [0.2, 0.3]], mesh_min: [0, 0], mesh_max: [350, 350] }

  it('mesh bilinear no ponto', () => {
    expect(meshNoPonto(mesh, 0, 0)).toBeCloseTo(0)
    expect(meshNoPonto(mesh, 350, 350)).toBeCloseTo(0.3)
    expect(meshNoPonto(mesh, 175, 175)).toBeCloseTo(0.15)
    expect(meshNoPonto(null, 1, 1)).toBeNull()
  })

  it('avisa so longe do centro', () => {
    expect(longeDoCentro([175, 200, 0.2], mesh)).toBeNull()
    expect(longeDoCentro(undefined, mesh)).toBeNull()
    const l = longeDoCentro([350, 175, 0.2], mesh)
    expect(l?.d).toBeCloseTo(175)
    expect(l?.z).toBeCloseTo(0.2)
  })

  it('recusa enquanto o START_PRINT prepara', () => {
    expect(offsetAindaNaoAplicado({ state: 'printing', filament_used: 0 })).toBe(true)
    expect(offsetAindaNaoAplicado({ state: 'printing', filament_used: 12.5 })).toBe(false)
    expect(offsetAindaNaoAplicado({ state: 'paused', filament_used: 0 })).toBe(false)
    expect(offsetAindaNaoAplicado({ state: 'standby' })).toBe(false)
    expect(offsetAindaNaoAplicado(undefined)).toBe(false)
  })
})

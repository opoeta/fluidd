// Comparacao com o comportamento do calibra.html (dev-mock/test_pa.js do
// k2-improvements), mais o g-code que precisa sair identico.
import { createHash } from 'node:crypto'
import {
  PA_MOVES, beltCmds, paChaves, paFimCmd, paLeituraCmd, paLinhaParams, paSetCmd, paTnn, paValParams, parseBelt,
  parsePresOnda, resSeries, rotAplicaCmd, rotCalcula, shaperTag
} from '../calib'
import { paAnalisa, paErro } from '../paCalc'
import { paLinhaGcode, paValArquivo } from '../paGcode'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')

describe('g-code de PA identico ao da pagina antiga', () => {
  // hashes tirados das funcoes originais do calibra.html com os mesmos parametros
  it('teste de linha', () => {
    expect(sha(paLinhaGcode({ z: 0.2, ini: 0, passo: 0.002, n: 41 })))
      .toBe('12b32ce2ff08f7cad1ad950a3831866579bcb16c31855c0ba410f3712404fccc')
  })

  it('job do Validar PA', () => {
    expect(sha(paValArquivo({ n: 4, noz: 215, bed: 50, mat: 'PLA', placa: 'High Temp Plate', ini: 0.04, passo: 0.002, cnt: 13, marca: 0.052, vel: 180, accel: 10000, flow: 0.96, paAntes: 0.038 })))
      .toBe('65ee9b58c0e39ddec9d9ee371974635ffaba0b2c8aae5d108d5ccfbd9957ac15')
  })
})

describe('PA pela celula de carga', () => {
  // sinal sintetico: pressao = atraso de 1a ordem (tau) sobre v + k*dv/dt. O PA certo e k = tau.
  const FS = 1280
  const TAU = 0.05
  let semente = 1
  const ruido = () => ((semente = (semente * 48271) % 2147483647) / 2147483647 - 0.5) * 2000
  const onda = (k: number, atraso: number) => {
    const v = (t: number) => { t -= atraso; return t < 0.2 ? 1 : t < 1.25 ? 6 : t < 2.65 ? 1 : 0 }
    const liso = (t: number) => { let s = 0; for (let i = 0; i < 20; i++) s += v(t - i / 1000); return s / 20 }
    const w: number[] = []
    let p = liso(-0.5)
    for (let n = -FS / 2; n < 3 * FS; n++) {
      const t = n / FS
      p += (liso(t) + k * (liso(t) - liso(t - 1 / FS)) * FS - p) / (TAU * FS)
      if (n >= 0) w.push(Math.round(500000 + 30000 * p + ruido()))
    }
    return w
  }
  const varre = (ks: number[], atraso: number) => [0, 1, 2, 3].flatMap(rep => ks.map(k => ({ k, rep, w: onda(k, atraso) })))

  it('acha o PA com latencias diferentes', () => {
    for (const atraso of [0, -0.15, 0.4]) {
      const r = paAnalisa(varre([0, 0.02, 0.04, 0.06, 0.08, 0.1], atraso))
      expect(Math.abs((r.pa as number) - TAU)).toBeLessThanOrEqual(0.007)
    }
  }, 60000)

  it('nao inventa valor', () => {
    expect(paAnalisa(varre([0, 0.01, 0.02], 0)).pa).toBeNull()
    expect(paErro(new Array(3840).fill(500000))).toBeNull()
  }, 60000)

  it('le a onda do READ_PRES e propaga o erro do Klipper', () => {
    expect(parsePresOnda([{ message: '// [PRES_DATA_CH0_FTR_WAVE][1,2,3]' }])).toEqual([1, 2, 3])
    expect(parsePresOnda([{ message: '// ok' }])).toBeNull()
    expect(() => parsePresOnda([{ message: '!! falhou' }])).toThrow('falhou')
  })

  it('comandos e limites', () => {
    expect(PA_MOVES.split('\n')[0]).toBe('G1 X141 E0.291 F1371')
    expect(paLeituraCmd(0.02).startsWith('SET_PRESSURE_ADVANCE ADVANCE=0.020\nG1 X133 F6000\nM400\nM83\n')).toBe(true)
    expect(paLeituraCmd(0.02).endsWith('\nREAD_PRES C=3840')).toBe(true)
    expect(paFimCmd(null)).toBe('M104 S0\nM107')
    expect(paFimCmd(0.04)).toBe('SET_PRESSURE_ADVANCE ADVANCE=0.0400\nM104 S0\nM107')
    expect(paSetCmd('2')).toBe('SET_PRESSURE_ADVANCE ADVANCE=1.000')
    expect([paTnn(0), paTnn(3), paTnn(4), paTnn(7)]).toEqual(['T1A', 'T1D', 'T2A', 'T2D'])
    expect(paLinhaParams('', '', '', '')).toMatchObject({ noz: 210, ini: 0, passo: 0.002, n: 41 })
    expect(paValParams({ bed: '999', noz: '100', placa: 'A; #*', mat: 'default', vel: '', accel: '1', flow: '9' }))
      .toEqual({ bed: 110, noz: 190, placa: 'A', mat: 'PLA', vel: 180, accel: 1000, flow: 1.1 })
    expect(paChaves({ pa_pla: 0.04, pa_petg: null, 'pa_pla-cf': 0.05, zoff_pla_x: 1 })).toEqual(['pa_pla', 'pa_pla-cf'])
  })
})

describe('correias, shaper e extrusora', () => {
  it('parseia o BELT_MDL_INFO', () => {
    expect(parseBelt(['pull_num: 139.6', 'MDL_NAME: mdlx', 'pull_num: 35', 'MDL_NAME: mdly'])).toEqual({ x: 140, y: 35 })
    expect(parseBelt([])).toEqual({ x: null, y: null })
    expect(beltCmds('1400', '5')).toEqual([])
    expect(beltCmds('35', 'abc')).toEqual([{ eixo: 'X', v: '35', cmd: 'BELT_MDL_SET MDL_NAME=mdlx MDL_N=35' }])
  })

  it('normaliza o CSV de ressonancia e acha o pico', () => {
    const r = resSeries(['freq', 'psd_x', 'psd_xyz', 'mzv'], [[5, 1, 2, 2], [10, 2, 8, 0.5]])
    expect(r?.pico).toBe(10)
    expect(r?.source.psd_xyz).toEqual([0.25, 1])
    expect(r?.source.mzv).toEqual([1, 0.5])
    expect(resSeries(['freq'], [])).toBeNull()
    expect(shaperTag({ shaper_type_x: 'ei', shaper_type_y: 'mzv', shaper_freq_x: 39.2, shaper_freq_y: 41 })).toBe('EI/MZV 39/41Hz')
  })

  it('rotation_distance pela sobra', () => {
    expect(rotCalcula('120', '', 7).tipo).toBe('vazio')
    expect(rotCalcula('120', '130', 7).tipo).toBe('confira')
    expect(rotCalcula('200', '20', 7).tipo).toBe('grande')
    expect(rotCalcula('120', '20', null).tipo).toBe('lendo')
    expect(rotCalcula('120', '20.5', 7).tipo).toBe('ok')
    expect(rotCalcula('120', '15', 7)).toMatchObject({ tipo: 'ajustar', novo: 7.35 })
    expect(rotAplicaCmd('7.350')).toBe('SET_EXTRUDER_ROTATION_DISTANCE EXTRUDER=extruder DISTANCE=7.350\nSAVE_VARIABLE VARIABLE=rot_dist VALUE=7.350')
  })
})

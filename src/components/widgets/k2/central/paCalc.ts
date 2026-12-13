// PA medido pela celula de carga (bloco PA-CALC do calibra.html, porte literal).
export type PaPonto = [number, number]
export type PaDado = { k: number, rep: number, w: number[] }
const PA_FS = 1280
function paErro (w: number[]) {                       // erro da descida em ms, ou null se nao achar o degrau
  const soma = [0]; w.forEach(v => soma.push(soma[soma.length - 1] + v))
  const med = (a: number, b: number) => (soma[Math.round(b * PA_FS)] - soma[Math.round(a * PA_FS)]) / (Math.round(b * PA_FS) - Math.round(a * PA_FS))
  const liso = (j: number) => (soma[j + 32] - soma[j - 32]) / 64
  // a latencia da leitura varia: acha a maior queda dentro da janela
  let j0 = 0; let queda = 0
  for (let j = Math.round(0.3 * PA_FS); j < Math.min(w.length - 96, Math.round(2.4 * PA_FS)); j++) {
    const d = liso(j - 64) - liso(j + 64)
    if (d > queda) { queda = d; j0 = j }
  }
  const t0 = j0 / PA_FS
  if (queda < 20000 || t0 < 0.3 || t0 + 0.75 > w.length / PA_FS) return null
  const meio = (med(t0 - 0.14, t0 - 0.08) + med(t0 + 0.4, t0 + 0.6)) / 2
  let j = Math.round((t0 - 0.1) * PA_FS)
  while (j < j0 + 256 && liso(j) > meio) j++
  const t = j / PA_FS; const p0 = med(t - 0.14, t - 0.08); const p1 = med(t + 0.5, t + 0.7); const d = p1 - p0
  if (-d < 20000) return null
  let falta = 0; let sobra = 0
  for (let i = j; i < Math.round((t + 0.4) * PA_FS); i++) falta += p1 - w[i]
  for (let i = Math.round((t - 0.08) * PA_FS); i < j; i++) sobra += w[i] - p0
  return (falta - sobra) / PA_FS / d * 1000
}
function paZero (pontos: PaPonto[]) {                  // PA onde o erro cruza zero (reta nos pontos em volta)
  const ks = [...new Set(pontos.map(p => p[0]))].sort((a, b) => a - b)
  const m = ks.map((k: number) => { const v = pontos.filter(p => p[0] === k); return v.reduce((s, p) => s + p[1], 0) / v.length })
  const i = m.findIndex((v, n) => n > 0 && v <= 0 && m[n - 1] > 0)
  if (i < 0) return null
  // os extremos saturam: ajusta so do ponto antes do cruzamento -1 ate o depois +1
  const usar = pontos.filter(p => p[0] >= ks[Math.max(0, i - 2)] && p[0] <= ks[Math.min(ks.length - 1, i + 1)])
  const mx = usar.reduce((s, p) => s + p[0], 0) / usar.length; const my = usar.reduce((s, p) => s + p[1], 0) / usar.length
  const a = usar.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / usar.reduce((s, p) => s + (p[0] - mx) ** 2, 0)
  const z = mx - my / a
  return a < 0 && z >= ks[0] && z <= ks[ks.length - 1] ? z : null
}
function paAnalisa (dados: PaDado[]): { pa: number | null, motivo: string, pontos: PaPonto[], faixa: number[] | null } {                // dados = [{k, rep, w}]
  const todos = dados.map(d => ({ k: d.k, rep: d.rep, e: paErro(d.w) }))
  const bons = todos.filter(d => d.e !== null)
  const pontos = bons.map(d => [d.k, d.e] as PaPonto)
  if (bons.length < todos.length * 0.8) return { pa: null, motivo: 'sinal fraco - o filamento extrudou?', pontos, faixa: null }
  const z = paZero(pontos)
  if (z === null) return { pa: null, motivo: 'o erro nao cruzou zero entre os valores testados', pontos, faixa: null }
  const porRep = [...new Set(bons.map(d => d.rep))].map(r => paZero(bons.filter(d => d.rep === r).map(d => [d.k, d.e] as PaPonto))).filter(v => v !== null) as number[]
  return { pa: Math.round(z * 1000) / 1000, motivo: '', pontos, faixa: porRep.length ? [Math.min(...porRep), Math.max(...porRep)] : null }
}

export { paErro, paZero, paAnalisa }

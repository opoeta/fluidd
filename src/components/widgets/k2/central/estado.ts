import Vue, { type VueConstructor } from 'vue'

// Estado de um painel FORA do componente: a pagina e remontada a cada queda do websocket
// e a cada troca de rota, e uma acao em curso ainda precisa gravar o seu fim. O mixin
// expoe cada campo como computed (get/set); o componente so declara os tipos (declare).
export function k2Estado<T extends Record<string, unknown>> (inicial: () => T) {
  const st = Vue.observable(inicial()) as Record<string, unknown>
  const computed: Record<string, { get: () => unknown, set: (v: unknown) => void }> = {}
  for (const k of Object.keys(st)) computed[k] = { get: () => st[k], set: v => { st[k] = v } }
  return {
    mixin: Vue.extend({ computed }) as VueConstructor<Vue>,
    // volta ao inicial, menos os campos de configuracao que o usuario digitou
    zera (manter: string[] = []) {
      const n = inicial()
      for (const k of Object.keys(n)) if (!manter.includes(k)) st[k] = n[k]
    }
  }
}

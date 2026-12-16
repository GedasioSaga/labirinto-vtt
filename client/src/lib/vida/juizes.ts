import { type JuizDaFicha, juizDepois, novoJuiz } from '../../regras/vida/juiz'
import type { FichaComVida } from './fichas'
import { type EventoDoGuarda, GUARDA, vistaDoJuiz } from './guarda'

/** R4.1, "Só me avisa": quem viu quem, até quando a linha fica no cartão do mestre. */
export type VistosDosGuardas = ReadonlyArray<{ readonly guarda: string; readonly ficha: string; readonly ate: number }>

/**
 * R4.2: o juiz de cada ficha que um guarda tem na mão, depois do tique ou do clique. A pega que o guarda largou (soltou,
 * esqueceu, a luta acabou) recomeça: a ficha pode ser pega de novo. Sem alcance nem pega, o juiz sai.
 */
export function juizesDepois(fichas: ReadonlyMap<string, FichaComVida>, antes: ReadonlyMap<string, JuizDaFicha>, agora: number): Map<string, JuizDaFicha> {
  const quem = new Set(antes.keys())
  for (const f of fichas.values()) if (f.guarda?.alvo !== undefined) quem.add(f.guarda.alvo)
  const juizes = new Map<string, JuizDaFicha>()
  for (const ficha of quem) {
    const vista = vistaDoJuiz(fichas, ficha)
    let q = antes.get(ficha) ?? novoJuiz(ficha)
    if (q.fim === 'pega' && vista.presaPor === null && vista.emLutaCom === null) q = novoJuiz(ficha)
    q = juizDepois(q, vista, agora)
    if (q.fim !== null || q.alcance !== null) juizes.set(ficha, q)
  }
  return juizes
}

/** R4.1, "Só me avisa": a linha do cartão dura `GUARDA.avisoMs`. */
export function vistosDepois(antes: VistosDosGuardas, eventos: readonly EventoDoGuarda[], agora: number): VistosDosGuardas {
  const novos = eventos.flatMap((e) => (e.tipo === 'viu' && e.ficha !== undefined ? [{ guarda: e.guarda, ficha: e.ficha, ate: agora + GUARDA.avisoMs }] : []))
  const valem = antes.filter((v) => v.ate > agora)
  return novos.length === 0 && valem.length === antes.length ? antes : [...valem.filter((v) => !novos.some((n) => n.guarda === v.guarda)), ...novos]
}

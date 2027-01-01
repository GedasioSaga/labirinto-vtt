/** OS MUNDOS JÁ ERGUIDOS nesta página: a tela do mestre, a cidade que nasce de um lugar e a folha da jogadora perguntam ao mesmo lugar. */
import type { MundoDaCena } from '../types/mapa/mundo'
import type { Mundo, ReceitaDoMundo } from '../regras/mundo/tipos'
import { operarioDaConta } from './operarios'

const GUARDADOS = 2

/** O que muda o mundo erguido. O resto da cena (estilo, segredo, viagem) não o refaz. */
export const receitaDaCena = ({ semente, escolhas, gestos, nomes, reinos, pecas, soltos }: MundoDaCena): ReceitaDoMundo => ({ semente, escolhas, gestos: gestos ?? [], ajustes: { nomes, reinos, pecas, soltos } })
export const partesDoErguido = (c: MundoDaCena): readonly unknown[] => [c.semente, c.escolhas, c.gestos, c.nomes, c.reinos, c.pecas, c.soltos]
/** A cena nunca muda por dentro, então comparar as partes pela identidade basta. */
export const mesmoErguido = (a: MundoDaCena, b: MundoDaCena): boolean => { const q = partesDoErguido(b); return partesDoErguido(a).every((v, i) => v === q[i]) }
export const mesmoChao = (a: MundoDaCena, b: MundoDaCena): boolean => a.semente === b.semente && a.escolhas === b.escolhas && a.gestos === b.gestos

let guardados: { cena: MundoDaCena; mundo: Promise<Mundo> }[] = []
export function erguer(cena: MundoDaCena): Promise<Mundo> {
  const ja = guardados.find((g) => mesmoErguido(g.cena, cena))
  if (ja) return ja.mundo
  const novo = { cena, mundo: operarioDaConta().pedir('mundo', { receita: receitaDaCena(cena) }) }
  guardados = [novo, ...guardados].slice(0, GUARDADOS)
  // O que falhou não fica guardado: a próxima vez tenta de novo.
  novo.mundo.catch(() => { guardados = guardados.filter((g) => g !== novo) })
  return novo.mundo
}

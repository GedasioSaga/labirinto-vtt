import type { ItemDoQuadro, QuadroDaPeca, QuemVeNoQuadro } from '../../types/mapa/quadro'
import { chaveDoNome, ehBilheteDela } from './estado'
import type { CoisaNaVista, FioNaVista } from './vista'

/**
 * O QUADRO COMO O MESTRE O VÊ (29/12/2026): tudo o que está preso, com o que ainda está escondido marcado à parte. Só para a tela
 * dele: a mensagem à jogadora e o "Ver como" saem de `vista.ts`.
 */

export interface QuadroInteiro {
  coisas: CoisaNaVista[]
  fios: FioNaVista[]
  escondidas: ReadonlySet<string>
}

/** `tituloDe`: o nome de agora do verbete. Sem ele (Prelúdio fechado, verbete apagado), o cartão se lê pela cópia. */
export function quadroInteiro(quadro: QuadroDaPeca, tituloDe: (verbeteId: string) => string | undefined): QuadroInteiro {
  const coisas = quadro.itens.map((coisa): CoisaNaVista => {
    const lugar = { id: coisa.id, x: coisa.x, y: coisa.y }
    if (coisa.tipo === 'foto') return { ...lugar, tipo: 'foto', imagem: coisa.imagem, ...(coisa.legenda === undefined ? {} : { legenda: coisa.legenda }) }
    if (coisa.tipo === 'bilhete') return { ...lugar, tipo: 'bilhete', texto: coisa.texto, ...(coisa.de === undefined ? {} : { de: coisa.de }) }
    const titulo = tituloDe(coisa.verbeteId)?.trim() ?? ''
    return { ...lugar, tipo: 'cartao', nome: titulo === '' ? coisa.copia : titulo, verbeteId: coisa.verbeteId }
  })
  return { coisas, fios: quadro.fios, escondidas: new Set(quadro.itens.filter(({ vistoPor }) => vistoPor === undefined).map(({ id }) => id)) }
}

/** Os nomes que o mestre pode escolher: quem está na mesa e quem o quadro já conhece, cada pessoa uma vez. */
export function nomesParaRevelar(quadro: QuadroDaPeca, naMesa: readonly string[]): string[] {
  const doQuadro = quadro.itens.flatMap((coisa) => [...(Array.isArray(coisa.vistoPor) ? coisa.vistoPor : []), ...(ehBilheteDela(coisa) ? [coisa.de] : [])])
  const porChave = new Map<string, string>()
  for (const nome of [...naMesa, ...doQuadro]) {
    const chave = chaveDoNome(nome)
    if (chave !== '' && !porChave.has(chave)) porChave.set(chave, nome)
  }
  return [...porChave.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** Tocar num nome: entra na lista ou sai dela. Quem já era de todos passa a ser só de quem foi tocado. */
export function alternandoNome(vistoPor: ItemDoQuadro['vistoPor'], nome: string): QuemVeNoQuadro {
  const lista = Array.isArray(vistoPor) ? vistoPor : []
  const chave = chaveDoNome(nome)
  return lista.some((um) => chaveDoNome(um) === chave) ? lista.filter((um) => chaveDoNome(um) !== chave) : [...lista, nome]
}

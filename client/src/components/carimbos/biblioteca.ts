/**
 * O QUE A BIBLIOTECA DE CARIMBOS MOSTRA (22/12/2026, item 16). Pura: os azulejos de cada lado, a busca e as setas.
 *
 * DECISÃO DO CLAUDE: dois lados, "Vistos de cima" e "Vistos de lado". São duas perspectivas, e quem monta uma cena quer
 * uma ou outra; os objetos de antes ficam onde estavam, na mesma ordem. Do lado de cima são quase duzentas peças, e por
 * isso cada família é um azulejo só, com as versões dela numa tira que abre embaixo.
 */
import { FAMILIAS_VISTAS_DE_CIMA, GRUPOS_VISTOS_DE_CIMA } from '../../carimbos/pintados/tabela'
import { semAcento } from '../../lib/semAcento'

export interface PecaDoAzulejo {
  readonly id: string
  readonly nome: string
}

export interface Azulejo {
  /** O escrito embaixo dele: o nome curto da família; achado pela busca numa versão, o nome dela. */
  readonly nome: string
  /** A que aparece no azulejo e é escolhida no clique. */
  readonly cara: PecaDoAzulejo
  /** Todas as versões, a cara inclusive. */
  readonly versoes: readonly PecaDoAzulejo[]
  /** O que a busca lê além dos nomes: o grupo e as palavras do dia a dia. */
  readonly palavras: string
}

export interface Bloco {
  /** `null` = o bloco único, sem título. */
  readonly titulo: string | null
  readonly azulejos: readonly Azulejo[]
}

export function azulejoDeUma(peca: PecaDoAzulejo): Azulejo {
  return { nome: peca.nome, cara: peca, versoes: [peca], palavras: '' }
}

export const BLOCOS_VISTOS_DE_CIMA: readonly Bloco[] = GRUPOS_VISTOS_DE_CIMA.map((grupo) => ({
  titulo: grupo.nome,
  azulejos: FAMILIAS_VISTAS_DE_CIMA.filter((familia) => familia.grupo === grupo.id && familia.antiga !== true).map((familia) => {
    const versoes = Object.entries(familia.pecas).map(([id, { nome }]) => ({ id, nome }))
    return { nome: familia.nome, cara: versoes[0], versoes, palavras: `${familia.nome} ${grupo.nome} ${familia.busca}` }
  }),
}))

/**
 * Os azulejos que têm todas as palavras da busca, sem acento. A versão que casa pelo nome vira a cara ("neve" mostra a
 * copa nevada); quem casa só pelas palavras da família fica com a cara de sempre.
 */
export function acharNosBlocos(blocos: readonly Bloco[], busca: string): Bloco[] {
  const termos = semAcento(busca).split(/\s+/).filter((termo) => termo !== '')
  const acha = (texto: string): boolean => {
    const limpo = semAcento(texto)
    return termos.every((termo) => limpo.includes(termo))
  }
  const achado = (a: Azulejo): Azulejo[] => {
    const cara = a.versoes.find((v) => acha(v.nome)) ?? a.versoes.find((v) => acha(`${v.nome} ${a.palavras}`))
    return cara === undefined ? [] : [{ ...a, cara, nome: cara === a.versoes[0] ? a.nome : cara.nome }]
  }
  return blocos.map((b) => ({ ...b, azulejos: b.azulejos.flatMap(achado) })).filter((b) => b.azulejos.length > 0)
}

/** As colunas da grade (o CSS usa as mesmas três). */
export const COLUNAS = 3

/** O azulejo a que a tecla leva, ou `null`. Cada bloco começa numa linha nova: subir e descer é por linha, não de três em três. */
export function vizinhoNaGrade(blocos: readonly Bloco[], atual: number, tecla: string): number | null {
  const linhas: number[][] = []
  let total = 0
  for (const { azulejos } of blocos) {
    for (let i = 0; i < azulejos.length; i += COLUNAS) linhas.push(azulejos.slice(i, i + COLUNAS).map((_, k) => total + i + k))
    total += azulejos.length
  }
  if (total === 0) return null
  if (tecla === 'Home') return 0
  if (tecla === 'End') return total - 1
  if (tecla === 'ArrowRight') return Math.min(total - 1, atual + 1)
  if (tecla === 'ArrowLeft') return Math.max(0, atual - 1)
  if (tecla !== 'ArrowDown' && tecla !== 'ArrowUp') return null
  const linha = linhas.findIndex((l) => l.includes(atual))
  const alvo = linhas.at(tecla === 'ArrowDown' ? linha + 1 : Math.max(0, linha - 1))
  // Na última linha, descer leva ao último; na primeira, subir leva ao primeiro.
  if (alvo === undefined) return total - 1
  if (tecla === 'ArrowUp' && linha <= 0) return 0
  return alvo[Math.min(linhas[linha].indexOf(atual), alvo.length - 1)]
}

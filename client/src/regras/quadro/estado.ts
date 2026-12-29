import { nameSkeleton } from '../../lib/chat'
import { versaoEmVigor } from '../../lib/mobilia/versoes'
import type { Prop } from '../../types/map'
import type { BilheteDoQuadro, ItemDoQuadro, QuadroDaPeca, QuemVeNoQuadro } from '../../types/mapa/quadro'

/**
 * O QUADRO DE INVESTIGAÇÃO (29/12/2026): quando ele se olha, quem vê cada coisa e como o papel fica preso. Pura, igual para o
 * mestre e a jogadora. O que sai para ela é só de `vista.ts`.
 */

export const TIPO_DO_QUADRO = 'quadroDeInvestigacao'
/** Com o pano por cima não há o que ler: a peça não se olha, e quem estava olhando fecha. */
const VERSAO_COBERTA = 'coberto'
/** Bilhetes presos por uma jogadora num quadro. */
export const BILHETES_POR_JOGADORA_MAX = 6

export const ehQuadro = (tipo: string | undefined): boolean => tipo === TIPO_DO_QUADRO

/** O quadro que se olha agora; `null` = enfeite, desligado ou coberto. */
export function quadroLigado(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'quadro' | 'hidden'>): QuadroDaPeca | null {
  if (!ehQuadro(prop.mobilia) || prop.quadro === undefined || prop.quadro.desligado === true || prop.hidden === true) return null
  return versaoEmVigor(prop.mobilia, prop.mobiliaVersao) === VERSAO_COBERTA ? null : prop.quadro
}

/** O bilhete que uma jogadora prendeu; o do mestre não tem `de`. */
export const ehBilheteDela = (coisa: ItemDoQuadro): coisa is BilheteDoQuadro & { de: string } => coisa.tipo === 'bilhete' && coisa.de !== undefined

/** O nome como o quadro o compara: sem maiúscula, acento nem espaço de sobra, o mesmo de quem volta à mesa. */
export const chaveDoNome = (nome: string): string => nameSkeleton(nome)

/** Esta pessoa já vê a coisa? `chave` é o nome por `chaveDoNome`. */
export function jaVe(vistoPor: QuemVeNoQuadro | undefined, chave: string): boolean {
  if (vistoPor === undefined || chave === '') return false
  return vistoPor === 'todos' || vistoPor.some((nome) => chaveDoNome(nome) === chave)
}

const MAIOR_GIRO = 4

/** Quantos graus o papel fica torto: sai do id, para ser o mesmo nas duas telas sem ir na mensagem. */
export function giroDoPapel(id: string): number {
  let conta = 0
  for (let i = 0; i < id.length; i++) conta = (conta * 31 + id.charCodeAt(i)) % 9973
  return Math.round(((conta / 9973) * 2 - 1) * MAIOR_GIRO * 10) / 10
}

/** Os lugares em que um papel novo pode cair, do meio para fora: longe da borda, para ele caber inteiro. */
const COLUNAS = [500, 320, 680, 160, 840]
const LINHAS = [500, 260, 740]
/** Mais longe que isto já não se encosta em nada: o primeiro lugar assim serve. */
const LONGE = 320

/** O lugar mais folgado entre as coisas dadas. Para o bilhete de uma jogadora, só as que ELA vê: o vazio de uma coisa escondida contaria dela. */
export function vagaLivre(coisas: readonly Pick<ItemDoQuadro, 'x' | 'y'>[]): { x: number; y: number } {
  let melhor = { x: COLUNAS[0], y: LINHAS[0] }
  let folga = -1
  for (const y of LINHAS) {
    for (const x of COLUNAS) {
      const perto = Math.min(LONGE, ...coisas.map((coisa) => Math.hypot(coisa.x - x, coisa.y - y)))
      if (perto > folga) {
        folga = perto
        melhor = { x, y }
      }
    }
  }
  return melhor
}

/** "5 coisas, 2 reveladas". Só do mestre. */
export function resumoDoQuadro({ itens }: QuadroDaPeca): string {
  if (itens.length === 0) return 'Nada preso ainda'
  const reveladas = itens.filter(({ vistoPor }) => vistoPor !== undefined).length
  const coisas = itens.length === 1 ? '1 coisa' : `${itens.length} coisas`
  if (reveladas === 0) return `${coisas}, nenhuma revelada`
  return `${coisas}, ${reveladas === 1 ? '1 revelada' : `${reveladas} reveladas`}`
}

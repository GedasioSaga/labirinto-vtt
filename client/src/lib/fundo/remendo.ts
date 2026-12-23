/**
 * O REMENDO DA IMAGEM (22/12/2026, item 27b): o quarto de casa que a jogadora vê mas cujo desenho contaria um segredo sai
 * com o desenho de um chão que ela já conhece. Um buraco, uma cor lisa ou o piso errado mostraria onde está a sala secreta.
 * Pura.
 *
 * Um lugar por vez: os quartos vizinhos andam juntos, com o mesmo passo (`passoDoRemendo.ts`), e cada um só aceita o chão que
 * devia estar ali (`chaoEmVolta.ts`).
 */
import type { AparenciaDosQuartos } from './aparencia'
import { chaoDeCadaQuarto, chaoLivre, type QuartosEmVolta, vizinhosDe } from './chaoEmVolta'
import { estranhezaDaFonte, fonteLivre, melhorPasso, type Passo } from './passoDoRemendo'
import type { GradeDeQuartos } from './quartosDeCasa'

/** Até onde se procura um quarto solto, em quartos. */
const ALCANCE_DO_SOLTO = 64
/** O que um passo não tapa ganha outro; depois destas voltas, o que sobrou copia o quarto mais perto. */
const VOLTAS = 6
/**
 * O pedaço até este tamanho, em quartos, segue o remendo em volta mesmo estranhando um pouco o chão: um retalho chama mais
 * atenção. O piso errado estranha bem mais que isto.
 */
const RETALHO = { quartos: 6, estranheza: 2 }

export interface PedidoDeRemendo {
  readonly grade: GradeDeQuartos
  readonly aparencia: AparenciaDosQuartos
  readonly quartos: QuartosEmVolta
  /** Os quartos por tapar agora. */
  readonly alvos: readonly number[]
  /** O passo de cada quarto já tapado: o remendo que cresce continua do mesmo lugar. */
  readonly tapadosAntes: ReadonlyMap<number, Passo>
}

/** Os quartos separados em lugares: cada um é um grupo de vizinhos. */
function lugares(quartos: ReadonlySet<number>, grade: GradeDeQuartos): number[][] {
  const soltos = new Set(quartos)
  const grupos: number[][] = []
  for (const primeiro of soltos) {
    const grupo = new Set([primeiro])
    for (const quarto of grupo) for (const vizinho of vizinhosDe(quarto, grade)) if (soltos.has(vizinho)) grupo.add(vizinho)
    for (const quarto of grupo) soltos.delete(quarto)
    grupos.push([...grupo])
  }
  return grupos
}

/** O quarto que serve mais perto, em anéis cada vez maiores. */
function quartoMaisPerto(quarto: number, grade: GradeDeQuartos, serve: (quarto: number) => boolean): Passo | null {
  const coluna = quarto % grade.colunas
  const linha = Math.floor(quarto / grade.colunas)
  for (let raio = 1; raio <= ALCANCE_DO_SOLTO; raio += 1) {
    for (let dy = -raio; dy <= raio; dy += 1) {
      const saltar = Math.abs(dy) === raio ? 1 : raio * 2
      for (let dx = -raio; dx <= raio; dx += saltar) {
        const [c, l] = [coluna + dx, linha + dy]
        if (c >= 0 && l >= 0 && c < grade.colunas && l < grade.linhas && serve(l * grade.colunas + c)) return { dx, dy }
      }
    }
  }
  return null
}

/** De onde vem o desenho de cada alvo. Quem ficou de fora não tem ainda chão conhecido por perto. */
export function escolherRemendos({ grade, aparencia, quartos, alvos, tapadosAntes }: PedidoDeRemendo): Map<number, Passo> {
  const escolhidos = new Map<number, Passo>()
  const faltam = new Set(alvos)
  const livre = (quarto: number): boolean => chaoLivre(quartos, quarto)
  const chaoDe = chaoDeCadaQuarto(aparencia, grade, quartos)
  const passoDe = (quarto: number): Passo | undefined => escolhidos.get(quarto) ?? tapadosAntes.get(quarto)

  const tapar = (lugar: readonly number[], passo: Passo, teto = 1): void => {
    for (const quarto of lugar) {
      if (!faltam.has(quarto) || !fonteLivre(quarto, passo, grade, livre)) continue
      if (estranhezaDaFonte(quarto, passo, { grade, aparencia, chaoDe }) > teto) continue
      escolhidos.set(quarto, passo)
      faltam.delete(quarto)
    }
  }

  for (let volta = 0; volta < VOLTAS && faltam.size > 0; volta += 1) {
    for (const lugar of lugares(faltam, grade)) {
      const encostados = lugar.flatMap((quarto) => vizinhosDe(quarto, grade).map(passoDe)).filter((passo) => passo !== undefined)
      for (const passo of new Set(encostados)) tapar(lugar, passo, lugar.length <= RETALHO.quartos ? RETALHO.estranheza : 1)
      const bloco = lugar.filter((quarto) => faltam.has(quarto))
      const passo = bloco.length === 0 ? null : melhorPasso({ grade, aparencia, bloco, livre, chaoDe })
      if (passo !== null) tapar(bloco, passo)
    }
  }
  for (const quarto of faltam) {
    const doComodo = chaoDe(quarto)?.doComodo
    const passo =
      (doComodo === undefined ? null : quartoMaisPerto(quarto, grade, (q) => livre(q) && doComodo(q))) ??
      quartoMaisPerto(quarto, grade, livre) ??
      quartoMaisPerto(quarto, grade, (q) => quartos.emprestam[q] === 1)
    if (passo !== null) escolhidos.set(quarto, passo)
  }
  return escolhidos
}

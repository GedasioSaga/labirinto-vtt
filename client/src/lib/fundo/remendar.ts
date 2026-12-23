/**
 * DE ONDE VEM CADA REMENDO (23/12/2026, tirado de `net/sessao/fundoNaSessao.ts`): a parede lisa por cima da porta secreta, o
 * chão por cima do resto, e o tom acertado com o que está em volta. A mesma conta para a tela da jogadora e para a imagem
 * exportada (`fundoDaImagem.ts`). Pura.
 */
import type { AparenciaDosQuartos } from './aparencia'
import { chaoLivre, type QuartosEmVolta } from './chaoEmVolta'
import { NADA, type QuartosDaJogadora, REMENDO } from './conhecido'
import { type Emenda, emendasDosRemendos } from './emendas'
import type { ParedesTapadas } from './paredesTapadas'
import type { Passo } from './passoDoRemendo'
import type { GradeDeQuartos } from './quartosDeCasa'
import { escolherRemendos } from './remendo'
import { remendosDeParede } from './remendoDaParede'

export interface PedidoDeRemendos {
  readonly grade: GradeDeQuartos
  /** `null` = a imagem ainda não foi olhada: nenhum quarto ganha remendo. */
  readonly aparencia: AparenciaDosQuartos | null
  readonly vista: Pick<QuartosDaJogadora, 'quartos' | 'emprestam' | 'proibidos'>
  readonly emVolta: QuartosEmVolta
  readonly tapadas: ParedesTapadas
  /** Os já escolhidos ficam; os novos entram aqui. */
  readonly passos: Map<number, Passo>
  /** Os copiados ao longo da parede. */
  readonly deParede: Set<number>
  readonly jaForam: ReadonlyMap<number, readonly Emenda[]>
}

/**
 * Escolhe os remendos que faltam. O quarto sem chão conhecido de onde copiar volta a `NADA` em `vista.quartos`: melhor vazio
 * do que contar o segredo. Devolve as emendas dos que ainda não foram, ou `null` sem a aparência da imagem.
 */
export function remendar({ grade, aparencia, vista, emVolta, tapadas, passos, deParede, jaForam }: PedidoDeRemendos): Map<number, readonly Emenda[]> | null {
  const { quartos, emprestam, proibidos } = vista
  const alvos: number[] = []
  emVolta.tapados.forEach((tapado, q) => {
    if (tapado === 1 && !passos.has(q)) alvos.push(q)
  })
  if (aparencia !== null && alvos.length > 0) {
    for (const [quarto, passo] of remendosDeParede({ grade, aparencia, quartos: emVolta, proibidos, tapadas, alvos }, passos)) {
      passos.set(quarto, passo)
      deParede.add(quarto)
    }
    const deChao = alvos.filter((alvo) => !passos.has(alvo))
    for (const [alvo, passo] of escolherRemendos({ grade, aparencia, quartos: emVolta, alvos: deChao, tapadosAntes: passos })) passos.set(alvo, passo)
  }
  for (const alvo of alvos) if (!passos.has(alvo)) quartos[alvo] = NADA
  if (aparencia === null) return null
  const livre = (vizinho: number, quarto: number): boolean => chaoLivre(emVolta, vizinho) || (deParede.has(quarto) && emprestam[vizinho] === 1 && tapadas.lisos[vizinho] === 1)
  return emendasDosRemendos({ grade, aparencia, quartos, passos, jaForam, livre })
}

/** 1 = o desenho do quarto contaria um segredo. */
export const tapadosDe = (quartos: Uint8Array): Uint8Array => quartos.map((quarto) => (quarto === REMENDO ? 1 : 0))

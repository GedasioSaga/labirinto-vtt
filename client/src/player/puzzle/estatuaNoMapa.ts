/**
 * ESTÁTUAS NO MAPA, a tela do jogador (01/12). Puro: quais estátuas a ficha
 * dele alcança agora (encostada de lado, em linha reta) e o texto da resposta
 * do host. Quem confere de verdade é o host (`net/puzzleNoHost.ts`).
 */
import { textoDaRecusaDoPuzzle, type PuzzleHostMessage } from '../../net/protocoloDoPuzzle'
import { casaDoPonto, PASSO_NO_MAPA } from '../../puzzles/estatuas/noMapa'
import { TEXTO_DO_DESFECHO_PADRAO } from '../../puzzles/padroes'
import { DIRECOES_DA_BOLINHA, type DirecaoDaBolinha } from '../../puzzles/tipos'
import type { Prop, Token } from '../../types/map'

/** Uma estátua ao lado da ficha: para onde ela vai se empurrada e, se a galeria deixa, se puxada. */
export interface EstatuaAoAlcance {
  propId: string
  tokenId: string
  nome: string
  /** O lado da estátua visto da ficha (empurrar a leva para lá). */
  lado: DirecaoDaBolinha
  puxar: boolean
}

const OPOSTO: Readonly<Record<DirecaoDaBolinha, DirecaoDaBolinha>> = { cima: 'baixo', baixo: 'cima', direita: 'esquerda', esquerda: 'direita' }

export function ladoOposto(lado: DirecaoDaBolinha): DirecaoDaBolinha {
  return OPOSTO[lado]
}

/** O nome que a tela mostra: o rótulo do jogador, ou "Estátua". */
function nomeDaEstatua(prop: Pick<Prop, 'playerLabel'>): string {
  const rotulo = typeof prop.playerLabel === 'string' ? prop.playerLabel.trim() : ''
  return rotulo === '' ? 'Estátua' : rotulo
}

/**
 * As estátuas que andam (`Prop.empurravel`, do recorte) encostadas numa ficha
 * dele, de lado (nunca na diagonal). `fichaEscolhida` presente: só ela conta.
 */
export function estatuasAoAlcance(props: readonly Prop[], tokens: readonly Token[], minhas: readonly string[], grid: number, fichaEscolhida?: string): EstatuaAoAlcance[] {
  if (!(grid > 0)) return []
  const fichas = tokens.filter((t) => minhas.includes(t.id) && (fichaEscolhida === undefined || t.id === fichaEscolhida))
  const saida: EstatuaAoAlcance[] = []
  for (const prop of props) {
    if (prop.empurravel === undefined) continue
    const casa = casaDoPonto(prop.x, prop.y, grid)
    for (const ficha of fichas) {
      const daFicha = casaDoPonto(ficha.x, ficha.y, grid)
      const lado = DIRECOES_DA_BOLINHA.find((d) => daFicha.col + PASSO_NO_MAPA[d].dx === casa.col && daFicha.row + PASSO_NO_MAPA[d].dy === casa.row)
      if (lado === undefined) continue
      saida.push({ propId: prop.id, tokenId: ficha.id, nome: nomeDaEstatua(prop), lado, puxar: prop.empurravel === 'puxar' })
      break
    }
  }
  return saida
}

/** A resposta do host ao empurrão em texto; `null` = nada a dizer (a vista e o fechado não vêm por aqui). */
export function avisoDaEstatua(msg: PuzzleHostMessage): { tipo: 'recusa' | 'castigo' | 'resolvido'; texto: string } | null {
  switch (msg.type) {
    case 'puzzle.recusado':
      return { tipo: 'recusa', texto: textoDaRecusaDoPuzzle(msg.motivo) }
    case 'puzzle.castigo':
      return { tipo: 'castigo', texto: msg.castigo.texto.trim() === '' ? 'Nada acontece.' : msg.castigo.texto }
    case 'puzzle.resolvido': {
      const texto = msg.texto.trim() === '' ? TEXTO_DO_DESFECHO_PADRAO : msg.texto
      return { tipo: 'resolvido', texto: msg.abriuPorta ? `${texto} A porta abriu.` : texto }
    }
    default:
      return null
  }
}

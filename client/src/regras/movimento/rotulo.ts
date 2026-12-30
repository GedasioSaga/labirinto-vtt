/** O QUE SE LÊ DO MOVIMENTO (22/12/2026, item 22): o selo da altura, o resumo do menu e o que vai a cada jogador. Pura. */
import type { MapData, Token } from '../../types/map'
import type { JeitoDeAndar, MovimentoDaFicha } from '../../types/mapa/movimento'
import { veiculoNoArDe } from '../veiculo/noAr'
import { alturaDaFicha } from './altura'
import { jeitoDe } from './jeito'

/** O nome de cada jeito nas telas. */
export const NOME_DO_JEITO: Readonly<Record<JeitoDeAndar, string>> = { andar: 'Anda', nadar: 'Nada', voar: 'Voa', escalar: 'Escala' }
/** Como o resumo diz o que ela está fazendo, no ar e no chão. */
const FAZENDO: Readonly<Record<JeitoDeAndar, string>> = { andar: 'No chão', nadar: 'Nadando', voar: 'Voando', escalar: 'Escalando' }

/** "9", "4,5". */
export function numeroDeCasas(casas: number): string {
  return casas.toLocaleString('pt-BR', { maximumFractionDigits: 1, useGrouping: false })
}

/** O selo da altura: "▲ 2". `null` = no chão. */
export function seloDaAltura(ficha: Pick<Token, 'movimento'>): string | null {
  const altura = alturaDaFicha(ficha)
  return altura > 0 ? `▲ ${numeroDeCasas(altura)}` : null
}

/** Põe a altura na primeira linha dos selos da ficha. No chão, o MESMO texto. A bordo do que voa também: o número é um só por nave, o dela. */
export function textoComAltura(selos: string, ficha: Pick<Token, 'id' | 'movimento'>, map: Pick<MapData, 'tokens' | 'grid'>): string {
  const selo = veiculoNoArDe(map, ficha) === null ? seloDaAltura(ficha) : null
  if (selo === null) return selos
  return selos === '' ? selo : `${selo}\n${selos}`
}

/** O que o cartão "Movimento" diz fechado: "No chão", "Nadando", "Voando a 2 casas". */
export function resumoDoMovimento(ficha: Pick<Token, 'movimento'>): string {
  const altura = alturaDaFicha(ficha)
  const jeito = jeitoDe(ficha)
  if (altura === 0) return FAZENDO[jeito]
  const casas = `${numeroDeCasas(altura)} ${altura === 1 ? 'casa' : 'casas'}`
  return jeito === 'andar' ? `A ${casas} do chão` : `${FAZENDO[jeito]} a ${casas}`
}

/**
 * O movimento da ficha como um jogador o recebe. A dona recebe tudo (a tela dela troca o jeito); os outros, só a altura,
 * que todos veem na ficha (a de quem voa sem número gravado também): o jeito e o que a dona pode ligar são dela e do
 * mestre.
 */
export function movimentoParaOJogador(movimento: MovimentoDaFicha | undefined, daDona: boolean): MovimentoDaFicha | undefined {
  if (movimento === undefined) return undefined
  const { jeito, altura, doDono } = movimento
  if (!daDona) {
    const noAr = alturaDaFicha({ movimento })
    return noAr > 0 ? { altura: noAr } : undefined
  }
  return { ...(jeito === undefined ? {} : { jeito }), ...(altura === undefined ? {} : { altura }), ...(doDono === undefined ? {} : { doDono: [...doDono] }) }
}

/**
 * ESTANTE CURVA, para sala redonda, vista de cima (22/12/2026, item 16 do goal, família "Estantes que emendam"): a
 * estante que acompanha a parede da torre. Um arco de 45 graus com 0,6 casa de fundo: as TÁBUAS e os filetes seguem a
 * curva, a franja de LOMBADAS fica do lado de dentro, virada para o meio da sala, e as duas pontas, cortadas na direção
 * do centro, têm a CABECEIRA de madeira que marca a quina.
 *
 * ONDE SE USA: torre, sala redonda, observatório. A PAREDE fica no alto da pegada. O raio sai da largura: 4 casas dão
 * parede de 5,2 casas de raio, e 3,83 casas dão 5 certas. Oito peças iguais, cada uma girada 45 graus a mais que a
 * outra, fecham a volta; o arco de 30 graus tem o MESMO raio, para caber entre uma porta e outra.
 *
 * A 25% DE ZOOM sobra a meia-lua fina de madeira com a franja de riscos coloridos por dentro.
 *
 * Material: `madeira`. As outras versões estão em `versoes/estanteCurvaVersoes.ts`.
 */
import {
  arrumar, ESCURO_DA_ESTANTE, FUNDO, madeiraDaEstante, porCorrida, sombraDaEstante, trechoEmArco, vaoComLivros, type Arco, type Corrida, type Trecho,
} from './apoioDasEstantes'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Cena } from './motor'

/** A franja de livros da curva (px): 0,12 casa. */
export const FRANJA_DA_CURVA = 6.72
/** A cabeceira de cada ponta (px). */
export const CABECEIRA = 3
const GRAU = Math.PI / 180
/** Meia volta do arco inteiro. */
const MEIO_ARCO = 22.5 * GRAU

/** A semente dos livros da curva. */
export const SEMENTE_DA_CURVA = 6700

/** O arco mais aberto que ainda se mede (rad): daqui para baixo a estante já é reta. */
const QUASE_RETO = 0.02

/**
 * O arco de `graus` com a parede no alto da pegada. O raio é o do arco de 45 graus que ocupa a largura inteira; na pegada
 * rasa demais para ele descer com os `fundo` px da estante, o arco se abre até caber.
 */
export function arcoNaPegada({ hw, h, hh }: ContextoDoMovel, graus = 45, fundo = FUNDO): Arco {
  const meio = Math.max(QUASE_RETO, Math.min(MEIO_ARCO, 2 * Math.atan(Math.max(0, h - fundo) / hw)))
  const raio = hw / Math.sin(meio)
  return { cx: 0, cy: -hh + raio, raio, meio: (meio * graus) / 45 }
}

export interface EstanteEmArco extends Partial<Omit<Corrida, 'trechos' | 'livros'>> {
  readonly arco: Arco
  readonly livros?: Corrida['livros']
  readonly sem?: number
  /** A altura do corpo (casas); 0 = sem sombra própria no chão. */
  readonly altura?: number
}

/** A estante em arco, da parede para dentro, com a sombra dela. */
export function porEmArco(c: ContextoDoMovel, cena: Cena, { arco, sem = SEMENTE_DA_CURVA, altura, ...q }: EstanteEmArco): Trecho {
  const [fundo, franja] = [q.fundo ?? FUNDO, q.franja ?? FRANJA_DA_CURVA]
  const trecho = trechoEmArco(arco, fundo - franja / 2, c.giro)
  if (altura !== 0) sombraDaEstante(c, cena, trecho.corpo(fundo), altura, trecho.dentro)
  porCorrida(c, cena, {
    m: madeiraDaEstante(c.m.madeira),
    cabeceira: CABECEIRA,
    livros: (p) => arrumar(p, vaoComLivros(sem)),
    ...q,
    trechos: [trecho],
    fundo,
    franja,
  })
  return trecho
}

export const montarEstanteCurva: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_ESTANTE
  porEmArco(c, cena, { arco: arcoNaPegada(c) })
}

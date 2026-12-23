/**
 * ALVO DE TREINO E FLECHA CAÍDA (22/12/2026, item 16 do goal, 0,8 x 0,4 casa): o alvo de palha visto de cima, para o pátio
 * de treino, o quartel e o beco. Este arquivo é a 1ª versão, o alvo ENCOSTADO NA PAREDE com duas flechas; o par de discos
 * pequenos, o alvo caído, a flecha solta e as três flechas moram em `versoes/alvoDeParedeVersoes.ts`, e o desenho do disco
 * e da flecha, em `apoioDoTreino.ts`. O alvo de frente, em pé no cavalete, é outra peça (`alvoDeArcoEFlecha`).
 *
 * COMO LÊ a 25% de zoom: uma meia-lua clara rente à parede com um olho vermelho no meio e dois riscos que saem dela. São
 * os riscos que dizem alvo: sem eles o disco achatado é uma almofada.
 *
 * O lado de cima da peça é a PAREDE: o disco é cortado reto ali. Lugares: `madeira` (o pé do alvo, que também dá o tom da
 * haste das flechas) e `pintura` (os anéis e a pena-guia).
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import type { Ponto } from './formas'
import type { Cena } from './motor'
import { madeiraCrua } from './apoioDosCaixotes'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { alvoEncostado, flechaCravada, hasteDe, tabua, type Patio } from './apoioDoTreino'

/** A medida em que o alvo é desenhado (px do protótipo); a beira de cima é a parede. */
const PEGADA_DO_ALVO: Ponto = [44.8, 22.4]
export const PAREDE = -PEGADA_DO_ALVO[1] / 2
/** O escuro levantado destas peças: o marrom apagado da palha na sombra. */
const ESCURO_DA_PALHA = [0x4a, 0x3e, 0x30] as const
/** A direção da ponta de uma flecha cravada na parede de cima. */
export const PARA_A_PAREDE = -Math.PI / 2

/** Monta uma versão: o desenho na medida de partida, com a madeira e a tinta que o mestre escolheu. */
export function treino(c: ContextoDoMovel, cena: Cena, desenhar: (q: Patio) => void): void {
  cena.corDoPiso = ESCURO_DA_PALHA
  noTamanho(c, cena, PEGADA_DO_ALVO, (alvo) => desenhar({ c, cena: alvo, madeira: madeiraCrua(c.m.madeira), haste: hasteDe(c.m.madeira), pintura: c.m.pintura.rgb }))
}

export const montarAlvoDeParede: MontarMovel = (c, cena) => {
  treino(c, cena, (q) => {
    // Os dois pés, que saem para a frente, o disco e a travessa que o escora.
    for (const x of [-9.6, 9.6]) tabua(q, { x, y: 6, ang: Math.PI / 2 }, [4.4, 1.6], 9901 + x, 2.6)
    alvoEncostado(q, { x: 0, y: -1.5, R: 19.6, achata: 0.385, grossura: 3.5, parede: PAREDE, alto: 40, sem: 9902, furos: [[-9.6, 3.4], [2.6, -11]] })
    tabua(q, { x: 0, y: 6.9, ang: 0 }, [13.4, 1.45], 9903, 3.4, 1.06)
    // Nenhuma das duas no olho vermelho: é ele que diz alvo de longe, e a flecha em cima o tapava.
    flechaCravada(q, { x: -6.6, y: -2.2, ang: PARA_A_PAREDE + 0.14 }, 12.2, 9904)
    flechaCravada(q, { x: 9.4, y: 0.4, ang: PARA_A_PAREDE - 0.22 }, 10, 9905, { falha: 0.5 })
  })
}

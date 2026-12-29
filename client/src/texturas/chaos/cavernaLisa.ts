/**
 * CAVERNA LISA COM TRINCAS FINAS (22/12/2026): o chão calmo de gruta. Pedra quase lisa, em aguada, com trincas de um fio em
 * V, Y e L que quase fecham um caquinho, juntas em moitas; entre uma moita e outra, nada. É o chão do salão grande, da
 * galeria e da batalha dentro da caverna: a rocha de caverna, com degrau e fenda em toda parte, cansa em área grande.
 *
 * COMO LÊ A 25% DE ZOOM: pedra lavada, com nuvens largas de tom e nenhuma linha. A trinca só aparece de perto.
 *
 * A MOITA DE TRINCAS NÃO MORA NO LADRILHO: ele tem trinca em mais lugares do que se vê, e é a vida do chão que apaga umas
 * e deixa outras, pelo lugar no mapa. Moita desenhada aqui voltaria a cada oito casas.
 */
import { rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { aguada, entre, mancha, meioTom, noLadrilho, partir, pintarTrinca, tingir, trincar, vezes, type TintaDaTrinca } from './_chaoDeCaverna'
import { chaoVelho, formaDaPeca, type CorDoChao } from './_pisosGastos'

/** A pedra calma: a da caverna com cristais e a da úmida são esta, com outra cor. */
export interface Pedra {
  readonly semente: number
  readonly base: Rgb
  readonly funda: Rgb
  readonly clara: Rgb
  readonly outra: Rgb
  readonly trinca: Rgb
  /** Quanto do chão tem trinca: soma no ruído que junta as moitas. */
  readonly trincada: number
}

export const lisa = (p: Pedra): CorDoChao => {
  const tinta: TintaDaTrinca = { raiz: p.trinca, ponta: meioTom(p.trinca, p.base), beico: vezes(p.base, 1.16), alfa: 0.95, acende: 0.5, longe: 0.013 }
  const moita = mancha(5, 2, p.semente + 60, 0.06 - p.trincada, 0.3 - p.trincada)
  return chaoVelho({
    semente: p.semente,
    grao: 0.02,
    fundo: aguada({
      semente: p.semente,
      base: p.base,
      pincel: 0.06,
      aspero: 0.03,
      lavagens: [
        { cor: p.outra, nuvens: 5, oitavas: 2, de: 0.02, ate: 0.35, forca: 0.6, rumo: 1 },
        { cor: p.funda, nuvens: 4, oitavas: 3, de: 0, ate: 0.22, forca: 0.5, rumo: 1 },
        { cor: p.clara, nuvens: 5, oitavas: 3, de: 0.02, ate: 0.22, forca: 0.4, rumo: -1 },
      ],
    }),
    pecas: () => {
      const { cacos, juntas } = partir(p.semente + 30, 1.4, 1, (x, y) => 0.42 - 0.16 * moita(x, y))
      const sorte = sorteador(p.semente + 50)
      const tons = cacos.flatMap((c) => {
        const luz = entre(sorte, -1, 1)
        const quanto = moita(noLadrilho(c.x), noLadrilho(c.y))
        return quanto < 0.2 || Math.abs(luz) < 0.25 ? [] : [tingir(c, 1 + luz * 0.06 * quanto)]
      })
      const trincas = trincar(juntas, { semente: p.semente + 40, folga: 0.09, quanto: moita, inteiras: 24, grossura: 0.0125, braco: [0.1, 0.46], lados: [0.55, 0.3], abre: 0.12, quina: 0.5 })
      return [...tons, ...trincas.flatMap((t) => pintarTrinca(t, tinta))]
    },
  })
}

export const AZULADA: Pedra = { semente: 7504, base: rgb('#6d7682'), funda: rgb('#626b77'), clara: rgb('#78818c'), outra: rgb('#6b7179'), trinca: rgb('#4c535e'), trincada: 0.1 }
export const ESVERDEADA: Pedra = { semente: 7514, base: rgb('#6b7168'), funda: rgb('#60665d'), clara: rgb('#767c73'), outra: rgb('#6e6e65'), trinca: rgb('#4a4f48'), trincada: 0.1 }
const PETROLEO: Pedra = { semente: 7724, base: rgb('#3f5a5c'), funda: rgb('#375053'), clara: rgb('#4a6668'), outra: rgb('#455759'), trinca: rgb('#283d40'), trincada: 0.1 }
const LILAS: Pedra = { semente: 7534, base: rgb('#77707c'), funda: rgb('#6b6470'), clara: rgb('#827b87'), outra: rgb('#786f76'), trinca: rgb('#544e59'), trincada: 0.1 }
/** A mesma pedra da azulada, quase sem trinca: as duas se pintam lado a lado sem mudar de cor. */
const QUASE_LISA: Pedra = { ...AZULADA, semente: 7544, trincada: -0.12 }

const NOME = 'Caverna lisa'
const GRUPO = 'caverna-lisa'
/** As nuvens de duas a quatro casas e o apagar das trincas, pelo lugar no mapa. */
export const VIDA_DA_PEDRA = { tom: [-3, 1, 4], luz: 0.02, moita: [-10, -10, -10], broto: [9, 9, 9], ralo: 0.3 } as const

export const textura = formaDaPeca(GRUPO, NOME, 'caverna-lisa', 'Cinza-azulada', lisa(AZULADA), { ...VIDA_DA_PEDRA, meio: AZULADA.base })
export const esverdeada = formaDaPeca(GRUPO, NOME, 'caverna-lisa-esverdeada', 'Esverdeada', lisa(ESVERDEADA), { ...VIDA_DA_PEDRA, tom: [1, 2, -4], meio: ESVERDEADA.base })
export const petroleo = formaDaPeca(GRUPO, NOME, 'caverna-lisa-petroleo', 'Petróleo', lisa(PETROLEO), { ...VIDA_DA_PEDRA, tom: [-3, 1, 2], moita: [-8, -8, -8], broto: [8, 9, 9], meio: PETROLEO.base })
export const lilas = formaDaPeca(GRUPO, NOME, 'caverna-lisa-lilas', 'Lilás', lisa(LILAS), { ...VIDA_DA_PEDRA, tom: [3, -2, 2], meio: LILAS.base })
export const quaseLisa = formaDaPeca(GRUPO, NOME, 'caverna-lisa-quase-lisa', 'Quase lisa', lisa(QUASE_LISA), { ...VIDA_DA_PEDRA, meio: QUASE_LISA.base })

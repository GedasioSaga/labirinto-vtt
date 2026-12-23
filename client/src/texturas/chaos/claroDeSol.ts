/**
 * CLARO DE SOL (22/12/2026), a textura. APOSENTADA no mesmo dia: a luz do sol agora é um carimbo
 * (`carimbos/pintados/claroDeSol.ts`). O pincel abre em 80% de força, a luz pintada fica por baixo da pedra e do móvel, e a
 * mancha lia como tinta no chão. O painel não a oferece mais; o mapa que já foi pintado com ela abre igual.
 *
 * Não é chão, é luz para pintar POR CIMA do chão pronto, com o pincel e de 20 a 40% de força: a
 * clareira da mata, o largo da vila, a faixa entre a cerca e as casas, o claro embaixo do buraco no teto da gruta. É o par
 * da Sombra lisa (`sombraLisa.ts`): uma clareia, a outra escurece. As irmãs: o claro do dia, creme, para a neve e a areia
 * (onde o amarelo suja), e o claro de luar, verde-água.
 *
 * Como lê a 35% de zoom: o chão de baixo, mais claro e mais quente, sem mancha nem beira que se note.
 *
 * Uma cor só, mas não chapada. A 30% de força sobra um terço de qualquer diferença daqui, então a nuvem é mais funda do que
 * parece no cartão, e quase toda no azul: a luz fica mais ou menos dourada sem ficar mais escura, que é como o sol muda no
 * chão. Ela mora na `vida`, que vem da posição no mapa: numa clareira de vinte casas não há nuvem que se repita. O ladrilho
 * só guarda uma onda larga e um grão de meio nível, que desmancha o degrau entre um tom e o vizinho.
 */
import type { DefinicaoDeTextura } from '../embutidas'
import type { VidaDoChao } from '../meioTermo/chaoNoMundo'
import { empacotar, fbm, hash, rgb, type Rgb } from '../ruido'

/** O claro de uma hora: a cor da luz, e para onde ela vai no miolo de cada nuvem (o que soma em cada canal). */
interface Claro {
  readonly luz: Rgb
  readonly funda: Rgb
  readonly palida: Rgb
}

const DE_SOL: Claro = { luz: rgb('#f0e2a0'), funda: [-6, -13, -30], palida: [4, 7, 26] }
const DO_DIA: Claro = { luz: rgb('#f3e9d0'), funda: [-4, -8, -20], palida: [2, 4, 12] }
const DE_LUAR: Claro = { luz: rgb('#b9e0d8'), funda: [-15, -8, -3], palida: [13, 7, 7] }

/** A onda larga do ladrilho: três no lado dele (uma a cada 2,7 casas) e quantos níveis ela põe ou tira de cada canal. */
const ONDA = { vezes: 3, oitavas: 1, niveis: [1, 2, 5] } as const
/** O grão, em níveis de cor para cada lado, e a malha dele: um ponto por pixel do ladrilho. */
const GRAO = { niveis: 0.5, malha: 512 } as const

/** O ladrilho em px: a luz não tem detalhe miúdo, e o de 1024 dos chãos custava quatro vezes mais para o mesmo desenho. */
const LADO = 512

function naVolta(t: number): number {
  return t - Math.floor(t)
}

function corDo(claro: Claro, semente: number): (u: number, v: number) => number {
  return (u, v) => {
    const uu = naVolta(u)
    const vv = naVolta(v)
    const onda = Math.max(-1, Math.min(1, fbm(uu, vv, ONDA.vezes, ONDA.oitavas, semente) * 2))
    const grao = (hash(Math.floor(uu * GRAO.malha), Math.floor(vv * GRAO.malha), semente + 1) - 0.5) * 2 * GRAO.niveis
    return empacotar([claro.luz[0] + onda * ONDA.niveis[0] + grao, claro.luz[1] + onda * ONDA.niveis[1] + grao, claro.luz[2] + onda * ONDA.niveis[2] + grao])
  }
}

/** A nuvem de duas a quatro casas e a deriva larga, que não repetem: metade da nuvem, para o claro não mudar de cor de uma ponta à outra do mapa. */
function vidaDo({ luz, funda, palida }: Claro): VidaDoChao {
  return { tom: [palida[0] / 2, palida[1] / 2, palida[2] / 2], luz: 0.004, moita: funda, broto: palida, meio: luz, ralo: 1 }
}

function claroDe(id: string, nome: string, claro: Claro, semente: number): DefinicaoDeTextura {
  return { id, nome: 'Claro de sol', escala: 64, casas: 8, lado: LADO, forma: { grupo: 'claro-de-sol', nome }, cor: corDo(claro, semente), vida: vidaDo(claro), aposentada: true }
}

export const textura = claroDe('claro-de-sol', 'De sol', DE_SOL, 15610)
export const doDia = claroDe('claro-de-sol-dia', 'Do dia', DO_DIA, 15620)
export const deLuar = claroDe('claro-de-sol-luar', 'De luar', DE_LUAR, 15630)

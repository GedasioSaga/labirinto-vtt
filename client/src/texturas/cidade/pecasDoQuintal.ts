/**
 * AS PEÇAS DO QUINTAL (P30): os móveis e as copas do programa que aparecem nos fundos das casas e na praça, e as torres da muralha, pintados uma vez e
 * guardados com as versões menores. Cada desenho entra pelo módulo dele: o índice dos móveis traria todos para o worker.
 */
import { carimbo as abertaVerde } from '../../carimbos/pintados/copaAberta'
import { carimbo as grandeVerde, tresLobulos } from '../../carimbos/pintados/copaGrande'
import { aneis, carimbo as redondaVerde, meiaLuz, oliva } from '../../carimbos/pintados/copaRedonda'
import { bolinha, carimbo as moitaVerde, comprida } from '../../carimbos/pintados/moitaDensa'
import type { NomeDaPecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import { LUGARES_DE_MATERIAL, ehMaterial } from '../meioTermo/materiais'
import { montarBancoDePraca } from '../meioTermo/moveis/bancoDePraca'
import { montarBarraca } from '../meioTermo/moveis/barraca'
import { montarBarril } from '../meioTermo/moveis/barril'
import { montarCanteiroDeFlores } from '../meioTermo/moveis/canteiroDeFlores'
import { montarCarroca } from '../meioTermo/moveis/carroca'
import { montarChafariz } from '../meioTermo/moveis/chafariz'
import { G, materialDaPeca, type MateriaisDoMovel, type MontarMovel } from '../meioTermo/moveis/contexto'
import { montarEstatua } from '../meioTermo/moveis/estatua'
import { montarGalinheiro } from '../meioTermo/moveis/galinheiro'
import { montarHorta } from '../meioTermo/moveis/horta'
import { montarLaranjeiraEmCanteiro } from '../meioTermo/moveis/laranjeiraEmCanteiro'
import { criarPecas, pintarCena, type Cena } from '../meioTermo/moveis/motor'
import { montarPoco } from '../meioTermo/moveis/poco'
import { montarTorreDePedra } from '../meioTermo/moveis/torreDePedra'
import { montarTroncos } from '../meioTermo/moveis/troncos'
import { montarVaralDeRoupa } from '../meioTermo/moveis/varalDeRoupa'
import { metadeDaImagem, type ImagemDoNivel } from './imagemDoNivel'

/** Pixels por casa da grade no nível 0 do azulejo. */
export const PX = 40
/** Quantas vezes a peça se divide ao meio: de longe ela cintilaria. */
const METADES = 6

export interface PecaPintada {
  /** Do meio da peça ao canto da imagem, em px do nível 0. */
  readonly x: number
  readonly y: number
  readonly L: number
  readonly A: number
  readonly mips: readonly ImagemDoNivel[]
}

type TipoDoMovel = Extract<TipoMobilia, keyof typeof LUGARES_DE_MATERIAL>

/** O material de fábrica de cada lugar do móvel, como em `moveis/index.ts` sem escolha nenhuma. */
function materiaisDeFabrica(tipo: TipoDoMovel): MateriaisDoMovel {
  const lugares = LUGARES_DE_MATERIAL[tipo]
  const madeira = lugares.find((l) => l.id === 'madeira')?.padrao
  return Object.fromEntries(lugares.map((l) => [l.id, materialDaPeca(ehMaterial(l.padrao) ? l.padrao : madeira !== undefined && ehMaterial(madeira) ? madeira : 'carvalho')]))
}

const movel = (tipo: TipoDoMovel, montar: MontarMovel, casasW: number, casasH: number, giro: number, semente: number) => (): Cena => {
  const [w, h] = [casasW * G, casasH * G]
  const cena: Cena = { partes: [], sombras: [] }
  montar({ w, h, hw: w / 2, hh: h / 2, g: G, lado: 'lado', m: materiaisDeFabrica(tipo), peca: criarPecas(semente), forma: 'retangular', curva: 0, variante: 0, giro, tracado: undefined, vista: undefined }, cena)
  return cena
}

/** As do quintal, que vão no arquivo pelo número, e as torres da muralha, que não são quintal. */
export type NomeDaPecaPintada = NomeDaPecaDoQuintal | 'torre' | 'torreao'

/** Os dois jeitos da peça comprida (0 e 90) têm a mesma pegada: no de 90 a luz já conta com o quarto de volta. */
const CENAS: Readonly<Record<NomeDaPecaPintada, () => Cena>> = {
  torre: movel('torreDePedra', montarTorreDePedra, 4, 4, 0, 3),
  torreao: movel('torreDePedra', montarTorreDePedra, 3, 3, 0, 5),
  barraca0: movel('barraca', montarBarraca, 2, 2, 0, 3),
  barraca1: movel('barraca', montarBarraca, 2, 2, 0, 8),
  carroca: movel('carroca', montarCarroca, 2, 3, 0, 3),
  banco0: movel('bancoDePraca', montarBancoDePraca, 2, 1, 0, 3),
  banco90: movel('bancoDePraca', montarBancoDePraca, 2, 1, 90, 4),
  canteiro: movel('canteiroDeFlores', montarCanteiroDeFlores, 2, 2, 0, 3),
  poco: movel('poco', montarPoco, 2, 2, 0, 3),
  estatua: movel('estatua', montarEstatua, 2, 2, 0, 3),
  chafariz: movel('chafariz', montarChafariz, 4, 4, 0, 3),
  laranjeira: movel('laranjeiraEmCanteiro', montarLaranjeiraEmCanteiro, 2, 2, 0, 3),
  barril: movel('barril', montarBarril, 1, 1, 0, 3),
  horta0: movel('horta', montarHorta, 3, 2, 0, 3),
  horta90: movel('horta', montarHorta, 3, 2, 90, 5),
  galinheiro0: movel('galinheiro', montarGalinheiro, 3, 2, 0, 3),
  galinheiro90: movel('galinheiro', montarGalinheiro, 3, 2, 90, 4),
  troncos0: movel('troncos', montarTroncos, 2, 1, 0, 3),
  troncos90: movel('troncos', montarTroncos, 2, 1, 90, 4),
  varal0: movel('varalDeRoupa', montarVaralDeRoupa, 3, 1, 0, 3),
  varal90: movel('varalDeRoupa', montarVaralDeRoupa, 3, 1, 90, 5),
  copa0: () => redondaVerde.cena(0.4, 2),
  copa1: () => meiaLuz.cena(1.7, 5),
  copa2: () => oliva.cena(2.9, 7),
  copa3: () => aneis.cena(0.9, 4),
  copa4: () => grandeVerde.cena(0.2, 3),
  copa5: () => tresLobulos.cena(1.3, 6),
  copa6: () => abertaVerde.cena(2.2, 2),
  moita0: () => moitaVerde.cena(0.3, 2),
  moita1: () => comprida.cena(0.1, 4),
  moita2: () => bolinha.cena(0, 3),
}

/** O giro que falta à imagem: a peça em pé guarda só o que sobra do quarto de volta. */
export const giroDaImagem = (nome: NomeDaPecaPintada): number => (nome.endsWith('90') ? Math.PI / 2 : 0)
export const ehCopa = (nome: NomeDaPecaDoQuintal): boolean => nome.startsWith('copa') || nome.startsWith('moita')

const prontas = new Map<NomeDaPecaPintada, PecaPintada>()

/** A peça pintada, com a cor já vezes a opacidade. Pintada no primeiro uso. */
export function pecaDoQuintal(nome: NomeDaPecaPintada): PecaPintada {
  const pronta = prontas.get(nome)
  if (pronta !== undefined) return pronta
  const escala = PX / G
  const { limites, pixels } = pintarCena(CENAS[nome](), escala)
  const px = new Float32Array(limites.W * limites.H * 4)
  for (let o = 0; o < px.length; o += 4) {
    const a = pixels[o + 3] / 255
    for (let k = 0; k < 3; k += 1) px[o + k] = pixels[o + k] * a
    px[o + 3] = a
  }
  const mips: ImagemDoNivel[] = [{ L: limites.W, A: limites.H, x: 0, y: 0, px }]
  for (let m = 1; m <= METADES && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  const peca: PecaPintada = { x: limites.x0 * escala, y: limites.y0 * escala, L: limites.W, A: limites.H, mips }
  prontas.set(nome, peca)
  return peca
}

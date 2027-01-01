/**
 * AS PEÇAS DO QUINTAL (P30): os móveis e as copas do programa que aparecem nos fundos das casas e na praça, e as torres da muralha, pintados uma vez e
 * guardados com as versões menores. Cada desenho entra pelo módulo dele: o índice dos móveis traria todos para o worker.
 */
import { carimbo as abertaVerde } from '../../carimbos/pintados/copaAberta'
import { carimbo as grandeVerde, tresLobulos } from '../../carimbos/pintados/copaGrande'
import { aneis, carimbo as redondaVerde, meiaLuz, oliva } from '../../carimbos/pintados/copaRedonda'
import { bolinha, carimbo as moitaVerde, comprida } from '../../carimbos/pintados/moitaDensa'
import { carimbo as palmeira } from '../../carimbos/pintados/palmeiraDeCima'
import { ardosia as pedraDeArdosia, carimbo as pedraDeMargem } from '../../carimbos/pintados/pedraDeMargem'
import { areia as pedraDeAreia } from '../../carimbos/pintados/pedraMedia'
import { terra as rochedoDeTerra } from '../../carimbos/pintados/rochedoFacetado'
import type { NomeDaPecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import { LUGARES_DE_MATERIAL, ehMaterial } from '../meioTermo/materiais'
import { montarBancoDePraca } from '../meioTermo/moveis/bancoDePraca'
import { montarBancaDeFrutas } from '../meioTermo/moveis/bancaDeFrutas'
import { montarBarcoComVela } from '../meioTermo/moveis/barcoComVela'
import { montarBarraca } from '../meioTermo/moveis/barraca'
import { montarBarril } from '../meioTermo/moveis/barril'
import { montarBarrilDePeixe } from '../meioTermo/moveis/barrilDePeixe'
import { montarBote } from '../meioTermo/moveis/bote'
import { montarCaixoteDePeixe } from '../meioTermo/moveis/caixoteDePeixe'
import { montarCanteiroDeFlores } from '../meioTermo/moveis/canteiroDeFlores'
import { montarCarroca } from '../meioTermo/moveis/carroca'
import { montarChafariz } from '../meioTermo/moveis/chafariz'
import { G, materialDaPeca, type MateriaisDoMovel, type MontarMovel } from '../meioTermo/moveis/contexto'
import { montarCordasEnroladas } from '../meioTermo/moveis/cordasEnroladas'
import { montarEstatua } from '../meioTermo/moveis/estatua'
import { montarGalinheiro } from '../meioTermo/moveis/galinheiro'
import { montarGuindasteDePorto } from '../meioTermo/moveis/guindasteDePorto'
import { montarHorta } from '../meioTermo/moveis/horta'
import { montarJangada } from '../meioTermo/moveis/jangada'
import { montarLaranjeiraEmCanteiro } from '../meioTermo/moveis/laranjeiraEmCanteiro'
import { criarPecas, pintarCena, type Cena } from '../meioTermo/moveis/motor'
import { montarNavioAtracado } from '../meioTermo/moveis/navioAtracado'
import { montarPilhaDeCaixas } from '../meioTermo/moveis/pilhaDeCaixas'
import { montarPoco } from '../meioTermo/moveis/poco'
import { montarRedeDePesca } from '../meioTermo/moveis/redeDePesca'
import { montarSacosDeGrao } from '../meioTermo/moveis/sacosDeGrao'
import { montarToldoListrado } from '../meioTermo/moveis/toldoListrado'
import { montarTorreDePedra } from '../meioTermo/moveis/torreDePedra'
import { montarMuroEmRuina } from '../meioTermo/moveis/muroEmRuina'
import { montarTorreEmRuina } from '../meioTermo/moveis/torreEmRuina'
import { montarTroncos } from '../meioTermo/moveis/troncos'
import { montarVaralDeRoupa } from '../meioTermo/moveis/varalDeRoupa'
import { versoesDoBarcoComVela } from '../meioTermo/moveis/versoes/barcoComVelaVersoes'
import { versoesDoNavioAtracado } from '../meioTermo/moveis/versoes/navioAtracadoVersoes'
import { mistura } from '../../regras/cidade/contas'
import { PLANTAS_DO_SUL } from './branca/pecasBrancas'
import { metadeDaImagem, type ImagemDoNivel } from './imagemDoNivel'
import { PINHEIROS } from './imperio/pinheiros'
import { PECAS_DO_TERRENO, alturaDaPecaDoTerreno, comSombraNoChao } from './terreno/pecasDoTerreno'
import { PX } from './medida'
import { pintarPorRelevo, type Planta } from './relevo'

export { PX }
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

function montada(montar: MontarMovel, casasW: number, casasH: number, giro: number, semente: number, m: MateriaisDoMovel): Cena {
  const [w, h] = [casasW * G, casasH * G]
  const cena: Cena = { partes: [], sombras: [] }
  montar({ w, h, hw: w / 2, hh: h / 2, g: G, lado: 'lado', m, peca: criarPecas(semente), forma: 'retangular', curva: 0, variante: 0, giro, tracado: undefined, vista: undefined }, cena)
  return cena
}

const movel = (tipo: TipoDoMovel, montar: MontarMovel, casasW: number, casasH: number, giro: number, semente: number) => (): Cena => montada(montar, casasW, casasH, giro, semente, materiaisDeFabrica(tipo))

/** Os materiais dos barcos: eles não estão no catálogo de móveis com os lugares de material deles. */
const DOS_BARCOS: MateriaisDoMovel = {
  madeira: materialDaPeca('carvalho'), pano: materialDaPeca('linho'), pedra: materialDaPeca('granito'), ferragens: materialDaPeca('ferro'), corda: materialDaPeca('corda'),
}

type Rumos<N extends string> = Readonly<Record<`${N}${0 | 90 | 180 | 270}`, () => Cena>>

const emGraus = (montar: MontarMovel, casasW: number, casasH: number, giro: number, semente: number) => (): Cena => montada(montar, casasW, casasH, giro, semente, DOS_BARCOS)

/** O barco e o guindaste nos quatro quartos de volta: viram para qualquer lado, e a luz neles erra no máximo 45 graus. */
function nosQuatroRumos<N extends string>(nome: N, montar: MontarMovel, casasW: number, casasH: number, semente: number): Rumos<N> {
  const rumo = (giro: number): (() => Cena) => emGraus(montar, casasW, casasH, giro, semente)
  return { [`${nome}0`]: rumo(0), [`${nome}90`]: rumo(90), [`${nome}180`]: rumo(180), [`${nome}270`]: rumo(270) } as Rumos<N> // as: o TypeScript não junta o nome genérico às quatro chaves escritas aqui
}

/** As que o pintor desenha direto no azulejo (`branca/enfeitesBrancos.ts`, `terreno/pintorDoTerreno.ts`): não têm imagem guardada. */
type NoAzulejo = 'sol0' | 'sol1' | 'farolete' | 'campanario' | 'moinho' | 'moinhoVirado' | 'moinhoParado' | 'puas'
const NO_AZULEJO: Readonly<Record<NoAzulejo, true>> = { sol0: true, sol1: true, farolete: true, campanario: true, moinho: true, moinhoVirado: true, moinhoParado: true, puas: true }
/** As do quintal, que vão no arquivo pelo número, e as torres da muralha, que não são quintal. */
export type NomeDaPecaPintada = Exclude<NomeDaPecaDoQuintal, NoAzulejo> | 'torre' | 'torreao'
export const temImagem = (nome: NomeDaPecaDoQuintal): nome is Exclude<NomeDaPecaDoQuintal, NoAzulejo> => !Object.hasOwn(NO_AZULEJO, nome)

/** As que são pintadas ponto a ponto, pela altura de cada um. */
const DE_RELEVO = { ...PLANTAS_DO_SUL, ...PINHEIROS, ...PECAS_DO_TERRENO }
type NomeDeRelevo = keyof typeof DE_RELEVO
const ehDeRelevo = (nome: string): nome is NomeDeRelevo => Object.hasOwn(DE_RELEVO, nome)

/** Os dois jeitos da peça comprida (0 e 90) têm a mesma pegada: no de 90 a luz já conta com o quarto de volta. */
const CENAS: Readonly<Record<Exclude<NomeDaPecaPintada, NomeDeRelevo>, () => Cena>> = {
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
  ...nosQuatroRumos('navio', montarNavioAtracado, 13, 4.2, 3),
  ...nosQuatroRumos('navioDeDois', versoesDoNavioAtracado.dois, 10, 3.6, 4),
  ...nosQuatroRumos('pesqueiro', versoesDoNavioAtracado.pesca, 7, 2.8, 5),
  ...nosQuatroRumos('veleiro', montarBarcoComVela, 5, 2.4, 3),
  ...nosQuatroRumos('cargueiro', versoesDoBarcoComVela.carregado, 5.4, 2.6, 6),
  ...nosQuatroRumos('velaAberta', versoesDoBarcoComVela.aberta, 5.4, 2.8, 4),
  ...nosQuatroRumos('balsa', montarJangada, 5.5, 3.4, 3),
  ...nosQuatroRumos('bote', montarBote, 3, 1.4, 3),
  ...nosQuatroRumos('guindaste', montarGuindasteDePorto, 3, 2, 3),
  guindaste: emGraus(montarGuindasteDePorto, 3, 2, 0, 3),
  torreEmRuina: emGraus(montarTorreEmRuina, 5, 5, 0, 3),
  muroEmRuina0: movel('muroEmRuina', montarMuroEmRuina, 3, 2, 0, 3),
  muroEmRuina1: movel('muroEmRuina', montarMuroEmRuina, 2, 2, 90, 6),
  caixas: movel('pilhaDeCaixas', montarPilhaDeCaixas, 2, 2, 0, 3),
  sacos: movel('sacosDeGrao', montarSacosDeGrao, 1, 1, 0, 3),
  cordas: movel('cordasEnroladas', montarCordasEnroladas, 1, 1, 0, 3),
  barrilDePeixe: movel('barrilDePeixe', montarBarrilDePeixe, 1, 1, 0, 3),
  caixoteDePeixe: movel('caixoteDePeixe', montarCaixoteDePeixe, 1, 0.7, 0, 3),
  banca: movel('bancaDeFrutas', montarBancaDeFrutas, 2, 1, 0, 3),
  toldo: movel('toldoListrado', montarToldoListrado, 2, 2, 0, 3),
  rede: movel('redeDePesca', montarRedeDePesca, 2, 1, 0, 3),
  palmeira0: () => palmeira.cena(0.3, 2),
  palmeira1: () => palmeira.cena(2.1, 5),
  rochaDoMar0: () => pedraDeMargem.cena(0.2, 2),
  rochaDoMar1: () => pedraDeArdosia.cena(1.4, 5),
  rochedo: () => rochedoDeTerra.cena(1.2, 4),
  pedraDaPraia: () => pedraDeAreia.cena(0, 3),
}

/** O giro que falta à imagem: a peça em pé guarda só o que sobra do quarto de volta. */
export const giroDaImagem = (nome: NomeDaPecaPintada): number => (Number(/(?:90|180|270)$/.exec(nome)?.[0] ?? 0) * Math.PI) / 180
export const ehCopa = (nome: NomeDaPecaDoQuintal): boolean => nome.startsWith('copa') || nome.startsWith('moita') || nome.startsWith('palmeira') || nome.startsWith('pinheiro')

const prontas = new Map<NomeDaPecaPintada, PecaPintada>()

/** A peça pintada, com a cor já vezes a opacidade. Pintada no primeiro uso. */
export function pecaDoQuintal(nome: NomeDaPecaPintada): PecaPintada {
  const pronta = prontas.get(nome)
  if (pronta !== undefined) return pronta
  const peca = ehDeRelevo(nome) ? deRelevo(DE_RELEVO[nome](), Object.hasOwn(PECAS_DO_TERRENO, nome) ? alturaDaPecaDoTerreno(nome) : 0) : daCena(CENAS[nome]())
  prontas.set(nome, peca)
  return peca
}

function comMetades(L: number, A: number, px: Float32Array): readonly ImagemDoNivel[] {
  const mips: ImagemDoNivel[] = [{ L, A, x: 0, y: 0, px }]
  for (let m = 1; m <= METADES && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  return mips
}

/** `altura`: a de quem traz a sombra pintada no chão; 0 = o pintor é que a põe, se a peça tem. */
function deRelevo(planta: Planta, altura: number): PecaPintada {
  const pintada = pintarPorRelevo(planta)
  const { L, A, px } = altura === 0 ? pintada : comSombraNoChao(pintada, altura)
  return { x: -L / 2, y: -A / 2, L, A, mips: comMetades(L, A, px) }
}

function daCena(cena: Cena): PecaPintada {
  const escala = PX / G
  const { limites, pixels } = pintarCena(cena, escala)
  const px = new Float32Array(limites.W * limites.H * 4)
  for (let o = 0; o < px.length; o += 4) {
    const a = pixels[o + 3] / 255
    for (let k = 0; k < 3; k += 1) px[o + k] = pixels[o + k] * a
    px[o + 3] = a
  }
  return { x: limites.x0 * escala, y: limites.y0 * escala, L: limites.W, A: limites.H, mips: comMetades(limites.W, limites.H, px) }
}

const caiadas = new Map<NomeDaPecaPintada, PecaPintada>()
/** Quanto o casco clareia em cada cor, e quanto ele fica da madeira de sempre. */
const [CAL_NO_CASCO, DE_CAL] = [[1.9, 1.86, 1.74], 0.72]

/** O navio de casco caiado do porto branco: o de sempre, com a madeira puxada para o claro. */
export function navioCaiado(nome: NomeDaPecaPintada): PecaPintada {
  const pronta = caiadas.get(nome)
  if (pronta !== undefined) return pronta
  const deMadeira = pecaDoQuintal(nome)
  const mips = deMadeira.mips.map((m) => {
    const px = new Float32Array(m.px)
    for (let o = 0; o < px.length; o += 4) {
      const luz = px[o] * 0.36 + px[o + 1] * 0.5 + px[o + 2] * 0.14
      for (let k = 0; k < 3; k += 1) px[o + k] = mistura(px[o + k], Math.min(250 * px[o + 3], luz * CAL_NO_CASCO[k]), DE_CAL)
    }
    return { ...m, px }
  })
  const peca = { ...deMadeira, mips }
  caiadas.set(nome, peca)
  return peca
}

/**
 * O PINTOR DA CIDADE (P30): as casas e os quintais entram, um azulejo de 256 x 256 sai, com a cor já vezes a opacidade e
 * o resto transparente. Tudo em bytes, sem canvas: corre no worker (`azulejos.worker.ts`) e nos testes.
 *
 * São dois andares: o QUINTAL (terra pisada, pátio, mureta, objetos, puxado, copas), embaixo de quem anda, e o TELHADO
 * (sombra da casa, telhados do mais baixo ao mais alto, chaminé, mansarda), por cima. O telhado é pintado já no giro
 * final: imagem girada leva a luz para o lado errado.
 *
 * A MURALHA (P32, `pintorDaMuralha.ts`) é do andar do telhado, por cima das casas: quem passa no portão vai por baixo.
 *
 * Embaixo dos dois vai a RUA (P45), com a conta do protótipo: a menor distância até todos os trechos, e por isso o
 * cruzamento é uma rua só, sem emenda. O Caminho comum continua sendo do terreno; aqui ele só abre a terra pisada.
 */
import { COR_DA_SOMBRA_RGB, DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import { pieceBounds, pieceDistance } from '../../lib/floorSdf'
import type { ModeloDoTeto } from '../../lib/telhado/paletas'
import { lerBlocoDoQuintal, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { Blocos, caixaDosPontos, cantosDoRetangulo, comprimento, distanciaAoTrecho, distanciaDaLinha, entre, mistura, sorte, suave, type Caixa, type Cantos, type Ponto } from '../../regras/cidade/contas'
import { ESTILO_DE_FABRICA, ehTintaBranca, tintasEmNumeros, vesteDaTinta, vesteDoAnexo, type Cor, type VesteDaCasa } from '../../regras/cidade/estilo'
import type { PilhaDeCorpos } from '../../regras/cidade/imperio/corpos'
import type { TelhaDoImperio } from '../../regras/cidade/imperio/estilos'
import type { PisoNoQuintal } from '../../regras/cidade/imperio/pecasEmBytes'
import { ruido } from '../../regras/cidade/mar/curvas'
import { folgaDaPeca } from './folgaDaPeca'
import { criarPintorDoTerreno, type TerrenoNoPintor } from './terreno/pintorDoTerreno'
import { PRIMEIRA_VILA, cantosDoLugar, lerPintura, telhaDaTinta } from '../../regras/cidade/modelos'
import { BORDA_DA_RUA, CHAOS_DA_RUA, type ChaoDaRua } from '../../regras/cidade/ruas'
import type { FloorPiece } from '../../types/map'
import type { BlocoDoQuintal, CasaVista, PecaDoMuro } from '../../types/mapa/cidade'
import type { TintasDoEstilo } from '../../types/mapa/estiloDaCidade'
import type { ImperioVisto } from '../../types/mapa/imperio'
import { texturaDoCatalogo } from '../catalogo'
import { LADO_DO_LADRILHO, pixelsDoLadrilho } from '../ladrilhos'
import { pintarPedaco, sementeDoChao, torcaoDaTextura, type ChaoDaTextura } from '../meioTermo/chaoNoMundo'
import { comecarTelhado } from '../telhado'
import { LAJE, SEM_ESTILO, criarEnfeitesBrancos, laje } from './branca/enfeitesBrancos'
import { contornoDaSombra, pintarTelhadoBranco } from './branca/telhadoBranco'
import { SOMBRA_AZUL } from './branca/tom'
import { distanciaAoConvexo, varrer } from './contornoConvexo'
import { metadeDoTelhado, type TelhadoDoNivel } from './imagemDoNivel'
import { corDoMuro, criarPintorDaCapital } from './imperio/pintorDaCapital'
import { pintarTelhadoDaCapital } from './imperio/telhadosDaCapital'
import { PX, ehCopa, giroDaImagem, navioCaiado, pecaDoQuintal, temImagem, type NomeDaPecaPintada } from './pecasDoQuintal'
import { criarPintorDaMuralha } from './pintorDaMuralha'
import { criarPintorDasObras, type ObraNoPintor } from './pintorDasObras'

export const LADO_DO_AZULEJO = 256
const S = LADO_DO_AZULEJO
/** O nível 0 tem 40 px por casa da grade; cada nível acima, a metade. O -1 é o de perto. */
export const NIVEL_DE_PERTO = -1
export const NIVEL_DE_LONGE = 5
export const ladoEmCasas = (nivel: number): number => (S * 2 ** nivel) / PX

/** O 'terreno' fica embaixo de todo o chão, e só a cidade no deserto ou na areia de ferro o tem. */
export type AndarDaCidade = 'terreno' | 'rua' | 'quintal' | 'telhado'

export interface RuaNoPintor {
  readonly linha: readonly Ponto[]
  readonly largura: number
  /** Rua de terra: o chão em volta dela também é pisado. */
  readonly terra: boolean
  /** O chão, quando quem a desenha é este pintor; ausente = o terreno a desenha. */
  readonly pintada?: ChaoDaRua
  /** Quanto a beira ondula, de 0 a 1. */
  readonly borda?: number
  /** O chão que o mestre pôs por cima dela depois, pelo id: ali ela não aparece. */
  readonly tampas?: readonly string[]
  /** Os lados do mapa, em casas, na rua que chega à borda dele: a ponta redonda não passa dela. Ausente = não chega, ou o mestre a puxou para fora. */
  readonly mapa?: LadosDoMapa
}

export type LadosDoMapa = readonly [largura: number, altura: number]

export interface CenaDoPintor {
  readonly casas: readonly CasaVista['c'][]
  readonly quintal: readonly BlocoDoQuintal[]
  /** As peças das muralhas; ausente = nenhuma. */
  readonly muro?: readonly PecaDoMuro[]
  /** Na ordem do chão do mapa: entre duas de mesma largura, a mais nova fica por cima. */
  readonly ruas: readonly RuaNoPintor[]
  /** As pontes, os píeres, o cais e o penhasco (P46); ausente = nenhum. */
  readonly obras?: readonly ObraNoPintor[]
  /** As peças de que alguma rua fala em `tampas`, em px do mapa, com `grade` px por casa. */
  readonly tampas?: { readonly grade: number; readonly pecas: readonly FloorPiece[] }
  /** As tintas da cidade branca; ausente = a de telhas. */
  readonly estilo?: TintasDoEstilo
  /** O estilo e a riqueza da capital (P57); ausente = não é uma. */
  readonly imperio?: ImperioVisto
  /** O que está de pé nos monumentos e nos aquedutos, em números. */
  readonly pilhas?: readonly PilhaDeCorpos[]
  /** O deserto ou a areia de ferro em volta; ausente = grama. */
  readonly terreno?: TerrenoNoPintor
  /** A página desenha as pás dos moinhos girando; ausente = elas entram paradas no azulejo. */
  readonly girando?: true
}

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** O beiral que o programa põe em volta do telhado, em px do nível 0: o contorno entra encolhido para ele caber no lote. */
const BEIRAL = 8
const FORCA_DA_SOMBRA = 0.4
/** Quanto a beira da rua da cidade escurece, e quanto o meio dela clareia. */
const SARJETA = 0.2
const MEIO_GASTO = 0.07
const GUARDA_DE_TELHADOS = 40 * 1024 * 1024
/** O claro e o escuro das leiras de cada planta: o trigo, a verdura, a terra arada e o pasto. */
const TINTAS_DA_ROCA: readonly (readonly [claro: readonly [number, number, number], escuro: readonly [number, number, number]])[] = [
  [[178, 158, 104], [156, 134, 84]], [[130, 154, 92], [112, 138, 80]], [[150, 122, 90], [130, 102, 72]], [[146, 164, 100], [132, 152, 92]],
]
/** Quanto sobra em volta da casa na imagem guardada, em pixels do nível: a beira macia. */
const SOBRA_DO_TELHADO = 3
const GUARDA_DE_CHAO = 60
const PEDRA = [168, 162, 150] as const
const SEBE = [92, 128, 74] as const
/** Até onde a terra em volta da casa é pisada, em casas da grade. */
const ALCANCE_DA_TERRA = 6.5
/** Quanto do vizinho uma coisa ainda pinta (sombra e terra), em casas: quem repinta por caixa usa esta folga. */
export const FOLGA_DA_PINTURA = 7.5

/** A areia da praia cobre a rua que chega na ponte: perto assim da ponta dela, em casas, a rua é pintada de novo por cima. */
export const ALCANCE_DA_RUA_NA_AREIA = 8

/** As lajotas do programa são quase brancas, e a pedra da rua sai apagada: o protótipo acerta a luz de cada chão. */
const LUZ_DO_CHAO: Readonly<Record<ChaoDaRua, number>> = { 'terra-batida': 0.9, cascalho: 0.98, paralelepipedo: 1.1, lajotas: 0.82 }
/** A beira nítida de um chão: nunca menos que isto, em casas. */
const BEIRA_NITIDA = 0.05
/** A tampa come a rua um pouco para dentro da beira dela: nunca sobra fresta entre as duas. */
const RECUO_DA_TAMPA = 0.15
/** Longe assim da beira, em casas, a rua não pinta nada. */
const FOLGA_DA_RUA = 0.6
const TERRA_DA_RUA = CHAOS_DA_RUA.indexOf('terra-batida')
/** Os chãos que ele pede ao catálogo: os das ruas e a areia da cidade branca. */
type ChaoPintado = ChaoDaRua | 'areia'
const SEM_CHAO = 255
/** Quanto a relva do sul é seca, a cor da palha, e a da terra em volta das casas brancas. */
const SECO = 0.42
const PALHA: Cor = [184, 172, 120]
const TERRA_CLARA: Cor = [122, 117, 108]

interface Telhado {
  readonly cantos: Cantos
  readonly pintura: number
  readonly telha: ModeloDoTeto | TelhaDoImperio
  /** A casa grande da capital: quatro alas em volta de um pátio. */
  readonly patio?: true
  readonly cor: string
  readonly altura: number
  readonly claro: number
  readonly quente: number
  /** A casa branca: a forma dela, no lugar da telha. */
  readonly veste?: VesteDaCasa
}

interface TrechoDeRua {
  readonly a: Ponto
  readonly b: Ponto
  readonly r: number
}

type Tampa = (x: number, y: number) => number

/** Fora do mapa é uma tampa sem beira: a rua acaba ali num corte reto, sem a sarjeta escura. */
const foraDoMapa = ([largura, altura]: LadosDoMapa): Tampa => (x, y) => (x < 0 || y < 0 || x > largura || y > altura ? -9 : 9)

interface TrechoPintado extends TrechoDeRua {
  /** A posição em `CHAOS_DA_RUA`: é o que o azulejo guarda por pixel. */
  readonly chao: number
  /** Quanto a beira ondula: 1 na rua da ferramenta. */
  readonly onda: number
  readonly ordem: number
  readonly tampas: readonly Tampa[]
}

interface TerraPisada {
  readonly x0: number
  readonly y0: number
  readonly L: number
  readonly A: number
  readonly terra: Float32Array
}

export interface Azulejo {
  readonly nivel: number
  readonly i: number
  readonly j: number
  readonly passo: number
  readonly x0: number
  readonly y0: number
  readonly caixa: Caixa
}

/** O puxado é um telhado mais baixo, encostado no fundo da casa. */
const TELHAS_DO_PUXADO: readonly (readonly [ModeloDoTeto, string])[] = [['tabuinhas', '#7f7062'], ['madeira', '#7b776e'], ['telhas', '#8a5a46'], ['palha', '#a39478']]

function telhadoDaCasa([x, y, giro, modelo, pintura, tinta]: CasaVista['c']): Telhado {
  const cantos = cantosDoLugar({ x, y, giro, modelo })
  const [A, B, , D] = cantos
  const area = comprimento(B[0] - A[0], B[1] - A[1]) * comprimento(D[0] - A[0], D[1] - A[1])
  const [kx, ky] = [Math.round(A[0] * 8), Math.round(A[1] * 8)]
  const h = sorte(3, kx, ky)
  const claro = 0.93 + sorte(4, kx, ky) * 0.15
  if (ehTintaBranca(tinta)) return telhadoVestido(cantos, vesteDaTinta(tinta, x, y), claro)
  const [telha, cor] = telhaDaTinta(tinta)
  return { cantos, pintura, telha, cor, ...(modelo >= PRIMEIRA_VILA ? { patio: true } as const : {}), altura: 0.75 + area / 95 + (h < 0.22 ? 0.35 : 0) + h * 0.12, claro, quente: (h - 0.5) * 0.07 }
}

const telhadoVestido = (cantos: Cantos, veste: VesteDaCasa, claro: number): Telhado => ({ cantos, veste, claro, altura: veste.alto, pintura: 0, telha: 'telhas', cor: '', quente: 0 })

function telhadoDoPuxado({ tipo, x, y, giro, frente, fundo, jeito }: Extract<PecaDoQuintal, { tipo: 'puxado' | 'anexo' }>, branco: boolean): Telhado {
  if (tipo === 'anexo' || branco) return telhadoVestido(cantosDoRetangulo(x, y, giro, frente, fundo), vesteDoAnexo(jeito), 0.94 + (jeito % 10) / 80)
  const [telha, cor] = TELHAS_DO_PUXADO[jeito % 4]
  return { cantos: cantosDoRetangulo(x, y, giro, frente, fundo), pintura: jeito % 3 === 0 ? 0 : 1 + (jeito % 2) * 3, telha, cor, altura: 0.45, claro: 0.92 + (jeito % 10) / 80, quente: 0 }
}

/** As mansardas de um telhado: duas aguinhas viradas para fora, no meio da descida. */
function mansardas(t: Telhado): Telhado[] {
  const { mansarda, atraves, aguas } = lerPintura(t.pintura)
  if (!mansarda || aguas === 0) return []
  const [A, B, C, D] = t.cantos
  const [cx, cy] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
  const w = comprimento(B[0] - A[0], B[1] - A[1])
  const d = comprimento(D[0] - A[0], D[1] - A[1])
  const giro = Math.atan2(B[1] - A[1], B[0] - A[0])
  // Ao comprido da cumeeira ficam em fila; para baixo, a meio caminho do beiral.
  const comprido = atraves ? d : w
  const descida = (atraves ? w : d) / 2
  const quantas = comprido > 7 ? 2 : 1
  const lados = sorte(5, Math.round(cx * 8), Math.round(cy * 8)) < 0.4 ? [1, -1] : [1]
  const fundo = Math.min(1.9, descida * 0.72)
  return lados.flatMap((lado) =>
    Array.from({ length: quantas }, (_, k) => {
      const u = ((k + 0.5) / quantas - 0.5) * comprido * 0.8
      const v = lado * descida * 0.52
      const [px, py] = atraves ? [v, u] : [u, v]
      const [x, y] = [cx + px * Math.cos(giro) - py * Math.sin(giro), cy + px * Math.sin(giro) + py * Math.cos(giro)]
      const cantos = atraves ? cantosDoRetangulo(x, y, giro, fundo, 1.35) : cantosDoRetangulo(x, y, giro, 1.35, fundo)
      return { ...t, cantos, pintura: atraves ? 1 : 4, claro: t.claro * 1.03 }
    }),
  )
}

export interface PintorDaCidade {
  trocarCena: (cena: CenaDoPintor) => void
  /** RGBA com a cor já vezes a opacidade; `null` = nada ali. */
  pintarAzulejo: (andar: AndarDaCidade, nivel: number, i: number, j: number) => Uint8Array | null
}

export function criarPintor(): PintorDaCidade {
  const chaos = new Map<ChaoPintado, ChaoDaTextura>()
  const pedacos = new Map<string, Uint8ClampedArray>()
  const telhadosPintados = new Map<string, TelhadoDoNivel>()
  let bytesDosTelhados = 0
  let telhados = new Blocos<Telhado>(16)
  let puxados = new Blocos<Telhado>(16)
  let pecas = new Blocos<PecaDoQuintal>(16)
  /** O arco, a torre do sino e o moinho: por cima de quem anda. */
  let altas = new Blocos<PecaDoQuintal>(16)
  /** As tintas das casas brancas: também as que a jogadora lembra de quando a cidade era assim. */
  let tintas = tintasEmNumeros(ESTILO_DE_FABRICA)
  let branco = false
  let girando = false
  let tintaDaSombra: Cor = COR_DA_SOMBRA_RGB
  /** As que o terreno pinta. */
  let ruas = new Blocos<TrechoDeRua>(16)
  let pintadas = new Blocos<TrechoPintado>(16)
  /** Das `pintadas`, as que chegam numa ponte ou num píer. */
  let naAreia = new Blocos<TrechoPintado>(16)
  let pisada: TerraPisada = { x0: 0, y0: 0, L: 0, A: 0, terra: new Float32Array(0) }

  // Os mesmos rascunhos para todos os azulejos: alocar 1 MB a cada um seria o trabalho do coletor de lixo.
  const cor = new Float32Array(S * S * 3)
  const alfa = new Float32Array(S * S)
  const sombra = new Float32Array(S * S)
  const dono = new Int16Array(S * S)
  const daRua = new Float32Array(S * S)
  const doChao = new Uint8Array(S * S)
  const aOnda = new Float32Array(S * S)
  const ferramentas = { lado: S, cadaPixel, por, escurecer, somarSombra, desenharPeca, ruido }
  const daMuralha = criarPintorDaMuralha(ferramentas)
  const dasObras = criarPintorDasObras({ ...ferramentas, pedaco })
  const daAreia = criarPintorDoTerreno({ lado: S, cor, alfa, cadaPixel, desenharPeca })
  const daCapital = criarPintorDaCapital({ lado: S, sombra, cadaPixel, por, escurecer })
  const daBranca = criarEnfeitesBrancos({ cadaPixel, por, escurecer, cor, alfa })

  /** Chama `f(índice, x, y)` em cada pixel do azulejo dentro da caixa (em casas). */
  function cadaPixel(T: Azulejo, [x0, y0, x1, y1]: Caixa, f: (q: number, x: number, y: number) => void): void {
    const px0 = Math.max(0, Math.floor((x0 - T.x0) / T.passo))
    const px1 = Math.min(S - 1, Math.ceil((x1 - T.x0) / T.passo))
    const py1 = Math.min(S - 1, Math.ceil((y1 - T.y0) / T.passo))
    for (let py = Math.max(0, Math.floor((y0 - T.y0) / T.passo)); py <= py1; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = px0; px <= px1; px += 1) f(py * S + px, T.x0 + (px + 0.5) * T.passo, y)
    }
  }

  /** Cobre o pixel com uma tinta, na fração `f`. */
  function por(q: number, r: number, g: number, b: number, f: number): void {
    const c = q * 3
    cor[c] = mistura(cor[c], r, f)
    cor[c + 1] = mistura(cor[c + 1], g, f)
    cor[c + 2] = mistura(cor[c + 2], b, f)
    alfa[q] += (1 - alfa[q]) * f
  }
  function escurecer(q: number, f: number): void {
    por(q, tintaDaSombra[0], tintaDaSombra[1], tintaDaSombra[2], f)
  }

  // -------------------------------------------------------------- a cena

  /** Quanto do chão virou terra, por casa da grade: 1 junto da casa e da rua de terra, some em ~6 casas. */
  function terraPisada(cena: CenaDoPintor): TerraPisada {
    // A casa em cima da ponte não tem chão em volta.
    const pontes = (cena.obras ?? []).filter((o) => o.tipo === 'casas')
    const naPonte = (x: number, y: number): boolean => pontes.some(({ linha, largura }) => distanciaDaLinha(linha, x, y) < largura / 2)
    const cantos = cena.casas.flatMap(([x, y, giro, modelo]) => (pontes.length > 0 && naPonte(x, y) ? [] : [cantosDoLugar({ x, y, giro, modelo })]))
    if (cantos.length === 0) return { x0: 0, y0: 0, L: 0, A: 0, terra: new Float32Array(0) }
    const caixa = caixaDosPontos(cantos.flat(), ALCANCE_DA_TERRA + 2)
    const [x0, y0] = [Math.floor(caixa[0]), Math.floor(caixa[1])]
    const [L, A] = [Math.ceil(caixa[2]) - x0 + 1, Math.ceil(caixa[3]) - y0 + 1]
    const d = new Float32Array(L * A).fill(20)
    const marcar = (x: number, y: number): void => {
      const [i, j] = [Math.round(x) - x0, Math.round(y) - y0]
      if (i >= 0 && j >= 0 && i < L && j < A) d[j * L + i] = 0
    }
    for (const [a, b, , e] of cantos) {
      for (let u = 0; u <= 1.01; u += 0.16) for (let v = 0; v <= 1.01; v += 0.16) marcar(a[0] + (b[0] - a[0]) * u + (e[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (e[1] - a[1]) * v)
    }
    for (const r of cena.ruas) if (r.terra) for (const [x, y] of r.linha) marcar(x, y)
    const passa = (q: number, v: number, custo: number): void => {
      if (d[v] + custo < d[q]) d[q] = d[v] + custo
    }
    for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) { const q = j * L + i; passa(q, q - 1, 1); passa(q, q - L, 1); passa(q, q - L - 1, 1.41); passa(q, q - L + 1, 1.41) }
    for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) { const q = j * L + i; passa(q, q + 1, 1); passa(q, q + L, 1); passa(q, q + L + 1, 1.41); passa(q, q + L - 1, 1.41) }
    const terra = d.map((v) => 1 - suave(0.4, ALCANCE_DA_TERRA, v))
    tirarDoMar(cena.obras ?? [], { x0, y0, L, A, terra })
    return { x0, y0, L, A, terra }
  }

  /** A terra pisada para na pedra: do cais e do penhasco para fora é água. Na praia a casa já nasce longe dela. */
  function tirarDoMar(obras: readonly ObraNoPintor[], { x0, y0, L, A, terra }: TerraPisada): void {
    const daBeira = obras.filter((o) => o.tipo === 'cais' || o.tipo === 'costao')
    if (daBeira.length === 0) return
    const perto = new Float32Array(L * A).fill(ALCANCE_DA_TERRA + 2)
    const fora = new Uint8Array(L * A)
    for (const { linha, mar = 1 } of daBeira) {
      for (let k = 1; k < linha.length; k += 1) {
        const [a, b] = [linha[k - 1], linha[k]]
        const caixa = caixaDosPontos([a, b], ALCANCE_DA_TERRA + 2)
        for (let j = Math.max(0, Math.floor(caixa[1]) - y0); j <= Math.min(A - 1, Math.ceil(caixa[3]) - y0); j += 1) {
          for (let i = Math.max(0, Math.floor(caixa[0]) - x0); i <= Math.min(L - 1, Math.ceil(caixa[2]) - x0); i += 1) {
            const [x, y, q] = [i + x0, j + y0, j * L + i]
            const longe = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
            if (longe >= perto[q]) continue
            perto[q] = longe
            fora[q] = ((y - a[1]) * (b[0] - a[0]) - (x - a[0]) * (b[1] - a[1])) * mar > 0 ? 1 : 0
          }
        }
      }
    }
    for (let q = 0; q < fora.length; q += 1) if (fora[q] === 1) terra[q] = 0
  }

  /** A distância até cada tampa, em casas da grade. */
  function tampasDaCena({ tampas }: CenaDoPintor): ReadonlyMap<string, Tampa> {
    if (tampas === undefined) return new Map()
    const { grade, pecas: doMapa } = tampas
    return new Map(doMapa.map((peca) => {
      const b = pieceBounds(peca)
      const longe = (x: number, y: number): boolean => x < b.minX || y < b.minY || x > b.maxX || y > b.maxY
      return [peca.id, (x: number, y: number) => (longe(x * grade, y * grade) ? FOLGA_DA_RUA : pieceDistance(peca, x * grade, y * grade, grade) / grade)]
    }))
  }

  function trocarCena(cena: CenaDoPintor): void {
    telhados = new Blocos(16)
    puxados = new Blocos(16)
    pecas = new Blocos(16)
    ruas = new Blocos(16)
    pintadas = new Blocos(16)
    naAreia = new Blocos(16)
    altas = new Blocos(16)
    branco = cena.estilo !== undefined
    girando = cena.girando === true
    tintas = tintasEmNumeros(cena.estilo ?? ESTILO_DE_FABRICA)
    tintaDaSombra = branco ? SOMBRA_AZUL : COR_DA_SOMBRA_RGB
    dasObras.trocar(cena.obras ?? [], cena.estilo?.pier === 'pedra')
    const pontas = dasObras.pontas()
    const pisos: PisoNoQuintal[] = []
    for (const c of cena.casas) {
      const t = telhadoDaCasa(c)
      telhados.por(caixaDosPontos(t.cantos, t.veste === undefined ? 2.5 : 4.7), t)
    }
    for (const bloco of cena.quintal) {
      for (const p of lerBlocoDoQuintal(bloco)) {
        if (p.tipo === 'puxado' || p.tipo === 'anexo') {
          const t = telhadoDoPuxado(p, branco)
          puxados.por(caixaDosPontos(t.cantos, 1.9), t)
        } else if (p.tipo === 'piso') pisos.push(p)
        else {
          const folga = folgaDaPeca(p)
          const alta = p.tipo === 'arco' || (p.tipo === 'objeto' && (p.peca === 'campanario' || p.peca === 'moinho'))
          const noAndar = alta ? altas : pecas
          noAndar.por([p.x - folga, p.y - folga, p.x + folga, p.y + folga], p)
        }
      }
    }
    const tampas = tampasDaCena(cena)
    cena.ruas.forEach(({ linha, largura, pintada, borda = BORDA_DA_RUA, tampas: porCima = [], mapa }, ordem) => {
      const r = largura / 2
      const daRuaToda = { r, chao: pintada === undefined ? SEM_CHAO : CHAOS_DA_RUA.indexOf(pintada), onda: borda / BORDA_DA_RUA, ordem, tampas: [...porCima.flatMap((id) => tampas.get(id) ?? []), ...(mapa === undefined ? [] : [foraDoMapa(mapa)])] }
      for (let i = 1; i < linha.length; i += 1) {
        const [a, b] = [linha[i - 1], linha[i]]
        if (pintada === undefined) ruas.por(caixaDosPontos([a, b], r + 1), { a, b, r })
        else {
          const trecho: TrechoPintado = { a, b, ...daRuaToda }
          const caixa = caixaDosPontos([a, b], r + 1)
          pintadas.por(caixa, trecho)
          if (pontas.some(([x, y]) => distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) < ALCANCE_DA_RUA_NA_AREIA)) naAreia.por(caixa, trecho)
        }
      }
    })
    daMuralha.trocar(cena.muro ?? [], branco ? tintas : undefined, cena.imperio === undefined ? undefined : corDoMuro(cena.imperio))
    daCapital.trocar(cena, pisos)
    daAreia.trocar(cena)
    // No deserto e na areia de ferro o chão pisado já vem com a areia, na cor dela.
    pisada = cena.terreno === undefined ? terraPisada(cena) : { ...pisada, L: 0 }
  }

  // -------------------------------------------------------------- o chão

  function chaoDoPrograma(id: ChaoPintado): ChaoDaTextura {
    const guardado = chaos.get(id)
    if (guardado !== undefined) return guardado
    const t = texturaDoCatalogo(id)
    if (t === null) throw new Error(`o catálogo não tem o chão ${id}`)
    const lado = t.lado ?? LADO_DO_LADRILHO
    const chao: ChaoDaTextura = { ladrilho: { lado, pixels: pixelsDoLadrilho(t.cor, lado) }, ladoNoMundo: t.casas === undefined ? 200 : t.casas * PX, semente: sementeDoChao(id), torcao: torcaoDaTextura(t), manchas: false, vida: t.vida }
    chaos.set(id, chao)
    return chao
  }

  function pedaco(id: ChaoPintado, { nivel, i, j }: Azulejo): Uint8ClampedArray {
    const chave = `${id}|${nivel}|${i}|${j}`
    const guardado = pedacos.get(chave)
    if (guardado !== undefined) return guardado
    const p = pintarPedaco(chaoDoPrograma(id), { i, j, nivel })
    pedacos.set(chave, p)
    for (const velha of pedacos.keys()) {
      if (pedacos.size <= GUARDA_DE_CHAO) break
      pedacos.delete(velha)
    }
    return p
  }

  // -------------------------------------------------------------- as ruas

  /** A distância até a beira da rua mais perto e o chão de cada pixel. `false` = nenhuma rua aqui. */
  function medirRuas(T: Azulejo, de: Blocos<TrechoPintado> = pintadas): boolean {
    // A mais larga por cima: no cruzamento é ela que passa, e a estreita encosta. As lajotas são praça: por cima de todas.
    const peso = ({ r, chao }: TrechoPintado): number => r + (CHAOS_DA_RUA[chao] === 'lajotas' ? 9 : 0)
    const daqui = [...de.perto(T.caixa)].sort((p, q) => peso(p) - peso(q) || p.ordem - q.ordem)
    if (daqui.length === 0) return false
    daRua.fill(9)
    doChao.fill(SEM_CHAO)
    for (const { a, b, r, chao, onda, tampas } of daqui) {
      cadaPixel(T, caixaDosPontos([a, b], r + FOLGA_DA_RUA), (q, x, y) => {
        let d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) - r
        for (const tampa of tampas) d = Math.max(d, -RECUO_DA_TAMPA - tampa(x, y))
        if (d < daRua[q]) daRua[q] = d
        if (d >= 0.02 && doChao[q] !== SEM_CHAO) return
        doChao[q] = chao
        aOnda[q] = onda
      })
    }
    return true
  }

  /** A distância até a beira já comida pelo tempo: régua no chão é cara de computador. */
  const beiraDaRua = (q: number, x: number, y: number): number => daRua[q] + (ruido(x * 1.1, y * 1.1) * (doChao[q] === TERRA_DA_RUA ? 0.42 : 0.16) + ruido(x * 5, y * 5) * 0.1) * aOnda[q]

  /** Quanto a rua cobre do que está embaixo. A de terra some na grama aos poucos e nunca a tapa de todo. */
  const cobreDaRua = (q: number, d: number, nitido: number): number => (doChao[q] === TERRA_DA_RUA ? (branco ? 1 : 0.8) * (1 - suave(-nitido, nitido + 0.28, d)) : 1 - suave(-nitido, nitido, d))

  function pintarRuas(T: Azulejo, de: Blocos<TrechoPintado> = pintadas): boolean {
    if (!medirRuas(T, de)) return false
    const nitido = Math.max(T.passo * 0.7, BEIRA_NITIDA)
    const deCadaChao: (Uint8ClampedArray | undefined)[] = []
    cadaPixel(T, T.caixa, (q, x, y) => {
      if (daRua[q] > FOLGA_DA_RUA) return
      const d = beiraDaRua(q, x, y)
      const cobre = cobreDaRua(q, d, nitido)
      if (cobre <= 0) return
      const chao = CHAOS_DA_RUA[doChao[q]]
      if (branco) {
        porLaje(q, x, y, d, T.passo, chao === 'lajotas', cobre)
        return
      }
      const tinta = (deCadaChao[doChao[q]] ??= pedaco(chao, T))
      // A sarjeta escura na beira, o meio gasto de tanto pisar e manchas largas.
      const luz = LUZ_DO_CHAO[chao] * (1 - SARJETA * suave(-0.38, -0.02, d)) * (1 + 0.05 * suave(0.5, 1.6, -d)) * (1 + ruido(x * 0.6, y * 0.6) * 0.09)
      const o = q * 4
      const [r, g, b] = daAreia.daTerraDaRua(chao, tinta[o] * luz + 3, tinta[o + 1] * luz, tinta[o + 2] * luz - 4)
      por(q, r, g, b, cobre)
    })
    return true
  }

  /** A laje clara da cidade branca, com a beira um pouco mais escura. */
  function porLaje(q: number, x: number, y: number, d: number, passo: number, grande: boolean, cobre: number): void {
    laje(x, y, passo, grande)
    const f = 1 - 0.13 * suave(-0.4, -0.02, d)
    por(q, LAJE[0] * f, LAJE[1] * f, LAJE[2] * f, cobre)
  }

  /** A relva seca e a terra clara do sul, na conta do protótipo; longe das casas ela volta a ser a do mapa. */
  function porTerraClara(q: number, x: number, y: number, areia: Uint8ClampedArray, n: number, quanto: number, livre: number): void {
    const perto = suave(0.02, 0.3, quanto) * livre
    const luz = 0.9 + ruido(x * 0.21, y * 0.21) * 0.07
    por(q, PALHA[0] * luz, PALHA[1] * luz, PALHA[2] * luz, entre(SECO + n * 0.5, 0, 0.8) * perto)
    const m = entre(quanto * 0.62 + n * 0.55 * Math.min(1, quanto * 2) + 0.14 + (quanto > 0.12 ? SECO * 1.5 * quanto : 0), 0, 0.96) * perto
    const o = q * 4
    por(q, areia[o] * 0.45 + TERRA_CLARA[0], areia[o + 1] * 0.45 + TERRA_CLARA[1], areia[o + 2] * 0.45 + TERRA_CLARA[2], m)
  }

  function pintarTerra(T: Azulejo): void {
    const { x0, y0, L, A, terra } = pisada
    if (L < 2 || T.caixa[2] < x0 || T.caixa[3] < y0 || T.caixa[0] > x0 + L || T.caixa[1] > y0 + A) return
    // A rua da cidade está embaixo desta faixa: a terra só entra onde ela não cobre.
    const comRuas = medirRuas(T)
    const nitido = Math.max(T.passo * 0.7, BEIRA_NITIDA)
    // O Caminho do mapa fica à vista: a terra para na beira dele.
    const doCaminho = sombra
    doCaminho.fill(9)
    for (const { a, b, r } of ruas.perto(T.caixa)) {
      cadaPixel(T, caixaDosPontos([a, b], r + 0.5), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) - r
        if (d < doCaminho[q]) doCaminho[q] = d
      })
    }
    let tinta: Uint8ClampedArray | null = null
    cadaPixel(T, [x0, y0, x0 + L - 1, y0 + A - 1], (q, x, y) => {
      const ix = entre(Math.floor(x - x0), 0, L - 2)
      const iy = entre(Math.floor(y - y0), 0, A - 2)
      const k = iy * L + ix
      const fx = entre(x - x0 - ix, 0, 1)
      const quanto = mistura(mistura(terra[k], terra[k + 1], fx), mistura(terra[k + L], terra[k + L + 1], fx), entre(y - y0 - iy, 0, 1))
      if (quanto <= 0.02) return
      const livre = comRuas && daRua[q] <= FOLGA_DA_RUA ? 1 - cobreDaRua(q, beiraDaRua(q, x, y), nitido) : 1
      if (livre <= 0) return
      if (doCaminho[q] < 0) gastarOCaminho(q, doCaminho[q], suave(0.02, 0.3, quanto) * livre)
      const n = ruido(x * 0.21, y * 0.21) * 0.7 + ruido(x * 0.83 + 40, y * 0.83) * 0.5
      if (branco) {
        porTerraClara(q, x, y, (tinta ??= pedaco('areia', T)), n, quanto, suave(-0.12, 0.16, doCaminho[q]) * livre)
        return
      }
      const m = entre(quanto * 0.62 + n * 0.55 * Math.min(1, quanto * 2), 0, 0.86) * suave(-0.12, 0.16, doCaminho[q]) * livre
      if (m <= 0.004) return
      tinta ??= pedaco('terra-batida', T)
      const o = q * 4
      por(q, tinta[o] * 0.94, tinta[o + 1] * 0.94, tinta[o + 2] * 0.94, m)
    })
  }

  /** A sarjeta e o meio gasto no Caminho que serve de rua. Some longe das casas: na estrada ninguém calçou nada. */
  function gastarOCaminho(q: number, d: number, forca: number): void {
    const sarjeta = SARJETA * suave(-0.38, -0.02, d) * forca
    if (sarjeta > 0) por(q, 0, 0, 0, sarjeta)
    const meio = MEIO_GASTO * suave(0.5, 1.6, -d) * forca
    if (meio > 0) por(q, 255, 250, 238, meio)
  }

  function pintarPatio(T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'patio' }>): void {
    const qual: ChaoDaRua = e.jeito % 2 === 1 ? 'lajotas' : 'cascalho'
    const luzDoChao = LUZ_DO_CHAO[qual]
    const nitido = Math.max(T.passo * 0.7, BEIRA_NITIDA)
    const tinta = branco ? null : pedaco(qual, T)
    cadaPixel(T, [e.x - e.raio - 1, e.y - e.raio - 1, e.x + e.raio + 1, e.y + e.raio + 1], (q, x, y) => {
      const a = Math.atan2(y - e.y, x - e.x)
      // A beira come o chão aos poucos: régua no chão é cara de computador.
      const d = comprimento(x - e.x, y - e.y) - e.raio * (0.94 + 0.1 * Math.sin(a * 3 + e.jeito)) + ruido(x * 1.1, y * 1.1) * 0.16 + ruido(x * 5, y * 5) * 0.1
      const cobre = 1 - suave(-nitido, nitido, d)
      if (cobre <= 0) return
      if (tinta === null) {
        porLaje(q, x, y, d, T.passo, qual === 'lajotas', cobre)
        return
      }
      const luz = luzDoChao * (1 - 0.2 * suave(-0.38, -0.02, d)) * (1 + 0.05 * suave(0.5, 1.6, -d)) * (1 + ruido(x * 0.6, y * 0.6) * 0.09)
      const o = q * 4
      por(q, tinta[o] * luz + 3, tinta[o + 1] * luz, tinta[o + 2] * luz - 4, cobre)
    })
  }

  /** Um pedaço de tira de roça, com as leiras atravessadas nela. */
  function pintarRoca(T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'roca' }>): void {
    const [ux, uy] = [Math.cos(e.giro), Math.sin(e.giro)]
    const [claro, escuro] = TINTAS_DA_ROCA[e.planta]
    const [w, d] = [e.frente / 2, e.fundo / 2]
    // De longe as leiras viram um tom só: sem isto elas cintilam.
    const longe = entre(T.passo * 3 - 0.4, 0, 1)
    cadaPixel(T, caixaDosPontos(cantosDoRetangulo(e.x, e.y, e.giro, e.frente, e.fundo), 0.5), (q, x, y) => {
      const u = (x - e.x) * ux + (y - e.y) * uy
      const v = (y - e.y) * ux - (x - e.x) * uy
      const naEmenda = v * e.metade + d
      if (naEmenda < 0) return
      const cobre = suave(-0.1, 0.35, Math.min(w - Math.abs(u), d - v * e.metade) + ruido(x * 0.9, y * 0.9) * 0.5)
      if (cobre <= 0) return
      const leira = (0.5 + 0.5 * Math.cos((y * ux - x * uy) * 7.4 + ruido(x, y) * 1.5)) * (1 - longe) + 0.5 * longe
      const luz = 0.97 + ruido(x * 0.4, y * 0.4) * 0.16 + ruido(x * 5, y * 5) * 0.12
      por(q, mistura(escuro[0], claro[0], leira) * luz, mistura(escuro[1], claro[1], leira) * luz, mistura(escuro[2], claro[2], leira) * luz, cobre * 0.92)
    })
  }

  /** Mureta de pedra ou sebe entre os lotes. */
  function pintarMureta(T: Azulejo, e: Extract<PecaDoQuintal, { tipo: 'mureta' }>): void {
    const [ux, uy] = [Math.cos(e.giro), Math.sin(e.giro)]
    const l = e.comp
    const a: Ponto = [e.x - (ux * l) / 2, e.y - (uy * l) / 2]
    const b: Ponto = [e.x + (ux * l) / 2, e.y + (uy * l) / 2]
    const r = e.sebe ? 0.34 : 0.2
    const tinta = e.sebe ? SEBE : PEDRA
    cadaPixel(T, caixaDosPontos([a, b], 0.9), (q, x, y) => {
      const s = (x - a[0]) * ux + (y - a[1]) * uy
      const v = (y - a[1]) * ux - (x - a[0]) * uy
      const incha = e.sebe ? ruido(s * 2.6, l) * 0.22 : 0
      const longe = comprimento(v, Math.max(0, -s, s - l))
      const f = (1 - suave(r - 0.05, r + 0.16, distanciaAoTrecho(x - SX * 0.22, y - SY * 0.22, a[0], a[1], b[0], b[1]))) * 0.3
      if (f > 0) escurecer(q, f)
      const cobre = 1 - suave(r + incha - T.passo * 0.7, r + incha + T.passo * 0.7, longe)
      if (cobre <= 0) return
      const junta = e.sebe ? 1 : 1 - 0.2 * suave(0.36, 0.5, Math.abs(((s / 0.62) % 1) - 0.5))
      const luz = (1 - ((v * (ux * SY - uy * SX)) / r) * 0.16 + ruido(x * 5, y * 5) * 0.22) * junta
      por(q, tinta[0] * luz, tinta[1] * luz, tinta[2] * luz, cobre)
    })
  }

  // -------------------------------------------------------------- as sombras

  /** A sombra de um contorno convexo: o contorno varrido na direção do sol, com a beira macia. */
  function somarSombra(T: Azulejo, P: readonly Ponto[], comprida: number, macia: number, forca: number): void {
    const varrido = varrer(P, comprida)
    cadaPixel(T, caixaDosPontos(varrido, macia), (q, x, y) => {
      const d = distanciaAoConvexo(varrido, x, y)
      if (d <= -macia) return
      const f = suave(-macia, macia, d) * forca
      if (f > sombra[q]) sombra[q] = f
    })
  }

  function sombraDosTelhados(T: Azulejo, lista: readonly Telhado[]): void {
    for (const t of lista) {
      const contorno = t.veste === undefined ? t.cantos : contornoDaSombra(t.cantos, t.veste)
      somarSombra(T, contorno, t.altura, 0.16, t.veste === undefined ? FORCA_DA_SOMBRA : 0.5)
      // A beirada escura em volta assenta a casa no chão.
      somarSombra(T, contorno, 0, 0.55, 0.3)
    }
  }

  function sombraDaCopa(T: Azulejo, e: ObjetoComImagem): void {
    const { L, A } = pecaDoQuintal(e.peca)
    const r = (Math.min(L, A) / 2 / PX) * e.tam * 0.86
    const [cx, cy] = [e.x + SX * r * 0.42, e.y + SY * r * 0.42]
    cadaPixel(T, [cx - r - 0.4, cy - r - 0.4, cx + r + 0.4, cy + r + 0.4], (q, x, y) => {
      const f = (1 - suave(r - 0.25, r + 0.3, comprimento(x - cx, y - cy))) * 0.34
      if (f > sombra[q]) sombra[q] = f
    })
  }

  function assentarSombras(): void {
    for (let q = 0; q < S * S; q += 1) if (sombra[q] > 0.004) escurecer(q, sombra[q])
  }

  // -------------------------------------------------------------- os telhados

  /** O telhado pronto num nível, com x e y em pixels do nível. */
  function telhadoNoNivel(t: Telhado, nivel: number): TelhadoDoNivel {
    const { veste } = t
    const chave = veste === undefined ? `${t.cantos.join()}|${t.pintura}|${t.telha}|${t.cor}|${nivel}|${t.patio ?? ''}` : `${t.cantos.join()}|${Object.values(veste).join()}|${tintas.parede.join()}|${tintas.tinta.join()}|${nivel}`
    const guardado = telhadosPintados.get(chave)
    if (guardado !== undefined) {
      telhadosPintados.delete(chave)
      telhadosPintados.set(chave, guardado)
      return guardado
    }
    const img = nivel > 2 ? metadeDoTelhado(telhadoNoNivel(t, nivel - 1)) : veste === undefined ? pintarTelhaNoNivel(t, nivel) : pintarTelhadoBranco(t.cantos, veste, nivel, tintas)
    telhadosPintados.set(chave, img)
    bytesDosTelhados += img.px.byteLength
    for (const [velha, saindo] of telhadosPintados) {
      if (bytesDosTelhados <= GUARDA_DE_TELHADOS) break
      telhadosPintados.delete(velha)
      bytesDosTelhados -= saindo.px.byteLength
    }
    return img
  }

  /** O telhado curvo, o terraço e a vila são da capital; o resto, a telha do programa. */
  function pintarTelhaNoNivel(t: Telhado, nivel: number): TelhadoDoNivel {
    const { telha, patio = false } = t
    if (telha === 'curva' || telha === 'terraco' || (patio && telha === 'telhas')) return pintarTelhadoDaCapital({ cantos: t.cantos, pintura: t.pintura, telha, cor: t.cor, patio }, nivel)
    return pintarTelhadoNoNivel(t, telha, nivel)
  }

  /**
   * Quatro águas é o telhado do programa. As outras duas formas saem dele: esticado meia largura para cada ponta da
   * cumeeira e cortado no tamanho certo, sobram só as duas águas; um quarto, a meia-tacaniça.
   */
  function pintarTelhadoNoNivel(t: Telhado, telha: ModeloDoTeto, nivel: number): TelhadoDoNivel {
    const u = 2 ** nivel
    const { aguas, atraves } = lerPintura(t.pintura)
    const [A, B, C, D] = t.cantos.map(([x, y]): Ponto => [x * PX, y * PX])
    const w = comprimento(B[0] - A[0], B[1] - A[1])
    const d = comprimento(D[0] - A[0], D[1] - A[1])
    const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
    const estica = (aguas === 1 ? 0.5 : aguas === 2 ? 0.27 : 0) * (atraves ? w : d)
    const [eu, ev] = atraves ? [0, estica] : [estica, 0]
    const encolhe = Math.min(BEIRAL - 2, w / 4, d / 4)
    const canto = (p: Ponto, su: number, sv: number) => ({ x: p[0] + ux * su * (eu - encolhe) + vx * sv * (ev - encolhe), y: p[1] + uy * su * (eu - encolhe) + vy * sv * (ev - encolhe) })
    const poligono = [canto(A, -1, -1), canto(B, 1, -1), canto(C, 1, 1), canto(D, -1, 1)]
    const comeco = comecarTelhado(poligono, telha, t.cor, 1 / u).imagem
    // A imagem cai na grade de pixels do nível: anda menos de um pixel da tela.
    const [ax, ay] = [Math.round(comeco.origemX / u) * u - comeco.origemX, Math.round(comeco.origemY / u) * u - comeco.origemY]
    const pintura = comecarTelhado(poligono.map((p) => ({ x: p.x + ax, y: p.y + ay })), telha, t.cor, 1 / u)
    const { largura, altura, origemX, origemY, pixels } = pintura.imagem
    // Só o pedaço da casa: guardado inteiro, o telhado esticado de perto enchia a guarda, e cada azulejo o pintava de novo.
    const [xs, ys] = [[A[0], B[0], C[0], D[0]], [A[1], B[1], C[1], D[1]]]
    const i0 = Math.max(0, Math.floor((Math.min(...xs) + ax - origemX) / u) - SOBRA_DO_TELHADO)
    const j0 = Math.max(0, Math.floor((Math.min(...ys) + ay - origemY) / u) - SOBRA_DO_TELHADO)
    const i1 = Math.min(largura, Math.ceil((Math.max(...xs) + ax - origemX) / u) + SOBRA_DO_TELHADO)
    const j1 = Math.min(altura, Math.ceil((Math.max(...ys) + ay - origemY) / u) + SOBRA_DO_TELHADO)
    const [L, H] = [Math.max(0, i1 - i0), Math.max(0, j1 - j0)]
    pintura.pintarLinhas(j1)
    const px = new Uint8ClampedArray(L * H * 4)
    for (let j = j0; j < j1; j += 1) {
      const y = origemY + (j + 0.5) * u - ay
      for (let i = i0; i < i1; i += 1) {
        const o = (j * largura + i) * 4
        if (pixels[o + 3] === 0) continue
        const x = origemX + (i + 0.5) * u - ax
        const pu = (x - A[0]) * ux + (y - A[1]) * uy
        const pv = (x - A[0]) * vx + (y - A[1]) * vy
        const borda = Math.min(pu, w - pu, pv, d - pv) + 1.5
        const a = (pixels[o + 3] / 255) * entre(borda / u + 0.5, 0, 1)
        if (a <= 0) continue
        // A ponta da empena leva a tábua escura que arremata a telha cortada.
        const ponta = atraves ? Math.min(pv, d - pv) : Math.min(pu, w - pu)
        const luz = aguas === 0 ? 1 : 1 - 0.3 * (1 - suave(0.5, 3.4, ponta))
        const n = ((j - j0) * L + i - i0) * 4
        for (let k = 0; k < 3; k += 1) px[n + k] = pixels[o + k] * luz * a
        px[n + 3] = a * 255
      }
    }
    return { L, A: H, x: Math.round(origemX / u) + i0, y: Math.round(origemY / u) + j0, px }
  }

  function carimbarTelhado(T: Azulejo, t: Telhado, marca: number): void {
    const img = telhadoNoNivel(t, T.nivel)
    const ox = img.x - T.i * S
    const oy = img.y - T.j * S
    const fr = t.claro * (1 + t.quente)
    const fb = t.claro * (1 - t.quente)
    for (let j = Math.max(0, -oy); j < Math.min(img.A, S - oy); j += 1) {
      for (let i = Math.max(0, -ox); i < Math.min(img.L, S - ox); i += 1) {
        const o = (j * img.L + i) * 4
        const a = img.px[o + 3] / 255
        if (a <= 0) continue
        const q = (j + oy) * S + i + ox
        const x = T.x0 + (i + ox) * T.passo
        const y = T.y0 + (j + oy) * T.passo
        // Fuligem e limo em manchas largas: cada telhado envelhece no seu lugar.
        const idade = 1 + ruido(x * 0.55 + 9, y * 0.55) * 0.13 + ruido(x * 1.9, y * 1.9 + 7) * 0.1
        // Um pouco de cinza em todos: 300 telhas na cor cheia gritam juntas.
        const cinza = (img.px[o] * 0.3 + img.px[o + 1] * 0.59 + img.px[o + 2] * 0.11) * 0.14
        const c = q * 3
        cor[c] = cor[c] * (1 - a) + (img.px[o] * 0.86 + cinza) * fr * idade
        cor[c + 1] = cor[c + 1] * (1 - a) + (img.px[o + 1] * 0.86 + cinza) * t.claro * idade
        cor[c + 2] = cor[c + 2] * (1 - a) + (img.px[o + 2] * 0.86 + cinza) * fb * idade
        alfa[q] += (1 - alfa[q]) * a
        if (a > 0.5) dono[q] = marca
      }
    }
  }

  /** O telhado branco no chão: a cal envelhece em manchas claras, sem o cinza que acalma a telha. */
  function carimbarBranco(T: Azulejo, t: Telhado, marca: number): void {
    const img = telhadoNoNivel(t, T.nivel)
    const [ox, oy] = [img.x - T.i * S, img.y - T.j * S]
    const claro = 1 + (t.claro - 1) * 0.35
    for (let j = Math.max(0, -oy); j < Math.min(img.A, S - oy); j += 1) {
      for (let i = Math.max(0, -ox); i < Math.min(img.L, S - ox); i += 1) {
        const o = (j * img.L + i) * 4
        const a = img.px[o + 3] / 255
        if (a <= 0) continue
        const q = (j + oy) * S + i + ox
        const luz = claro * (1 + ruido((T.x0 + (i + ox) * T.passo) * 0.5 + 9, (T.y0 + (j + oy) * T.passo) * 0.5) * 0.07)
        for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = cor[q * 3 + k] * (1 - a) + img.px[o + k] * luz
        alfa[q] += (1 - alfa[q]) * a
        if (a > 0.5) dono[q] = marca
      }
    }
  }

  /** A sombra da casa mais alta no telhado do vizinho: é o que tira a cara de carimbo da fila. `ordem` = do mais baixo ao mais alto. */
  function sombraNosVizinhos(T: Azulejo, t: Telhado, ordem: readonly Telhado[], varrido: readonly Ponto[], macia: number, forca: number): void {
    cadaPixel(T, caixaDosPontos(varrido, 0.2), (q, x, y) => {
      const baixo = dono[q]
      if (baixo < 0 || t.altura - ordem[baixo].altura < 0.06) return
      const f = suave(-macia, macia, distanciaAoConvexo(varrido, x, y)) * forca
      if (f > 0) escurecer(q, f)
    })
  }

  function pintarTelhados(T: Azulejo, lista: readonly Telhado[]): void {
    dono.fill(-1)
    const ordem = [...lista].sort((a, b) => a.altura - b.altura || a.cantos[0][0] - b.cantos[0][0] || a.cantos[0][1] - b.cantos[0][1])
    ordem.forEach((t, marca) => {
      if (t.veste !== undefined) {
        // No branco é a sombra azul de um cubo no outro que mostra os degraus da vila.
        sombraNosVizinhos(T, t, ordem, varrer(contornoDaSombra(t.cantos, t.veste), 0.5 + t.altura * 0.42), 0.08, 0.5)
        carimbarBranco(T, t, marca)
        return
      }
      sombraNosVizinhos(T, t, ordem, varrer(t.cantos, 0.42), 0.1, 0.34)
      carimbarTelhado(T, t, marca)
      if (lerPintura(t.pintura).chamine) pintarChamine(T, t)
      for (const m of mansardas(t)) {
        const casco = varrer(m.cantos, 0.3)
        cadaPixel(T, caixaDosPontos(casco, 0.1), (q, x, y) => {
          const f = suave(-0.08, 0.08, distanciaAoConvexo(casco, x, y)) * 0.36
          if (f > 0) escurecer(q, f)
        })
        carimbarTelhado(T, m, marca)
      }
    })
  }

  /** Chaminé de pedra junto da cumeeira. A do programa cairia fora do corte da telha de duas águas. */
  function pintarChamine(T: Azulejo, t: Telhado): void {
    const [A, B, , D] = t.cantos
    const h = sorte(9, Math.round(A[0] * 8), Math.round(A[1] * 8))
    const longe = (h < 0.5 ? 0.26 : 0.74) + (h - 0.5) * 0.1
    const desce = h * 7 - Math.floor(h * 7) < 0.5 ? 0.36 : 0.64
    const [u, v] = lerPintura(t.pintura).atraves ? [desce, longe] : [longe, desce]
    const x = A[0] + (B[0] - A[0]) * u + (D[0] - A[0]) * v
    const y = A[1] + (B[1] - A[1]) * u + (D[1] - A[1]) * v
    const giro = Math.atan2(B[1] - A[1], B[0] - A[0])
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const no = (dx: number, dy: number): number => Math.max(Math.abs(dx * co + dy * si), Math.abs(dy * co - dx * si))
    cadaPixel(T, [x - 0.7, y - 0.7, x + 1.1, y + 1.3], (q, px, py) => {
      const d = no(px - x, py - y)
      if (d > 0.3) {
        const daSombra = Math.min(no(px - x - SX * 0.25, py - y - SY * 0.25), no(px - x - SX * 0.5, py - y - SY * 0.5))
        const f = (1 - suave(0.22, 0.36, daSombra)) * 0.36
        if (f > 0) escurecer(q, f)
      }
      const cobre = 1 - suave(0.32 - T.passo * 0.6, 0.32 + T.passo * 0.6, d)
      if (cobre <= 0) return
      const boca = 1 - suave(0.13, 0.13 + Math.max(0.05, T.passo), d)
      const luz = 1.02 - ((px - x) * SX + (py - y) * SY) * 0.5
      por(q, mistura(PEDRA[0] * luz, 52, boca), mistura(PEDRA[1] * luz, 50, boca), mistura(PEDRA[2] * luz, 48, boca), cobre)
    })
  }

  // -------------------------------------------------------------- os objetos

  function desenharPeca(T: Azulejo, e: Omit<Extract<PecaDoQuintal, { tipo: 'objeto' }>, 'tipo' | 'peca'> & { readonly peca: NomeDaPecaPintada }): void {
    const peca = branco && e.peca.startsWith('navio') ? navioCaiado(e.peca) : pecaDoQuintal(e.peca)
    const { x, y, tam } = e
    const giro = e.giro + giroDaImagem(e.peca)
    const alcance = (Math.hypot(Math.max(-peca.x, peca.x + peca.L), Math.max(-peca.y, peca.y + peca.A)) / PX) * tam
    const co = Math.cos(giro) / tam
    const si = Math.sin(giro) / tam
    const m = entre(Math.round(Math.log2((2 ** T.nivel / tam) * 0.9)), 0, peca.mips.length - 1)
    const { L, A, px } = peca.mips[m]
    const e2 = 1 / 2 ** m
    cadaPixel(T, [x - alcance, y - alcance, x + alcance, y + alcance], (q, wx, wy) => {
      const dx = (wx - x) * PX
      const dy = (wy - y) * PX
      const u = (dx * co + dy * si - peca.x) * e2 - 0.5
      const v = (dy * co - dx * si - peca.y) * e2 - 0.5
      if (u < -1 || v < -1 || u >= L || v >= A) return
      const iu = Math.floor(u)
      const iv = Math.floor(v)
      const [fu, fv] = [u - iu, v - iv]
      let [r, g, b, a] = [0, 0, 0, 0]
      for (let k = 0; k < 4; k += 1) {
        const xx = iu + (k & 1)
        const yy = iv + (k >> 1)
        if (xx < 0 || yy < 0 || xx >= L || yy >= A) continue
        const p = ((k & 1) === 1 ? fu : 1 - fu) * (k >> 1 === 1 ? fv : 1 - fv)
        const o = (yy * L + xx) * 4
        r += px[o] * p
        g += px[o + 1] * p
        b += px[o + 2] * p
        a += px[o + 3] * p
      }
      if (a <= 0.003) return
      const c = q * 3
      cor[c] = cor[c] * (1 - a) + r
      cor[c + 1] = cor[c + 1] * (1 - a) + g
      cor[c + 2] = cor[c + 2] * (1 - a) + b
      alfa[q] += (1 - alfa[q]) * a
    })
  }

  // -------------------------------------------------------------- o azulejo

  function pintarObjeto(T: Azulejo, e: Objeto): void {
    if (e.peca === 'farolete') daBranca.farolete(T, e, branco ? tintas : SEM_ESTILO)
    else if (e.peca === 'sol0' || e.peca === 'sol1') daBranca.sol(T, e, e.peca === 'sol1', tintas)
    else if (branco && (e.peca === 'toldo' || e.peca === 'barraca0' || e.peca === 'barraca1')) daBranca.toldo(T, e, tintas)
    else if (comImagem(e)) desenharPeca(T, e)
  }

  /** O arco, a torre do sino e, por último, o moinho: a varanda dele passa por cima da muralha. */
  function pintarAltas(T: Azulejo, daqui: readonly PecaDoQuintal[]): void {
    const naOrdem = [...daqui].sort((a, b) => a.y - b.y || a.x - b.x)
    for (const e of naOrdem) if (e.tipo === 'objeto' && e.peca === 'campanario') daBranca.campanario(T, e, tintas)
    for (const e of naOrdem) if (e.tipo === 'objeto' && e.peca === 'moinho') daBranca.moinho(T, e, branco ? tintas : null, girando ? null : e.giro)
  }

  function pintarQuintal(T: Azulejo): boolean {
    const daqui = [...pecas.perto(T.caixa)].sort((a, b) => a.y - b.y || a.x - b.x)
    const baixos = [...puxados.perto(T.caixa)]
    pintarTerra(T)
    pintarRuas(T, naAreia)
    if (dasObras.temAqui(T)) dasObras.pintar(T)
    daCapital.pintarBeiraDoCanal(T)
    daCapital.pintarPisos(T)
    daAreia.invadir(T)
    const daArena = daCapital.temAqui(T, true)
    if (daqui.length === 0 && baixos.length === 0 && !daArena) return true
    for (const e of daqui) if (e.tipo === 'roca') pintarRoca(T, e)
    for (const e of daqui) if (e.tipo === 'patio') pintarPatio(T, e)
    for (const e of daqui) {
      if (e.tipo === 'mureta') pintarMureta(T, e)
      else if (e.tipo === 'escada') daBranca.escada(T, e, tintas)
      else if (e.tipo === 'objeto' && !ehCopa(e.peca)) {
        pintarObjeto(T, e)
        daAreia.naPeca(T, e)
      }
    }
    const copas = daqui.flatMap((e) => (e.tipo === 'objeto' && ehCopa(e.peca) && comImagem(e) ? [e] : []))
    sombra.fill(0)
    sombraDosTelhados(T, baixos)
    for (const e of copas) sombraDaCopa(T, e)
    if (daArena) daCapital.somarSombras(T, true)
    assentarSombras()
    pintarTelhados(T, baixos)
    if (daArena) daCapital.pintarCorpos(T, true)
    for (const e of copas) desenharPeca(T, e)
    return true
  }

  function pintarCasas(T: Azulejo): boolean {
    const daqui = [...telhados.perto(T.caixa)]
    const comMuro = daMuralha.temAqui(T)
    const comObra = daCapital.temAqui(T, false)
    const doAlto = altas.perto(T.caixa)
    if (daqui.length === 0 && !comMuro && !comObra && doAlto.length === 0) return false
    sombra.fill(0)
    sombraDosTelhados(T, daqui)
    if (comMuro) daMuralha.somarSombras(T)
    if (comObra) daCapital.somarSombras(T, false)
    assentarSombras()
    pintarTelhados(T, daqui)
    for (const e of doAlto) if (e.tipo === 'arco') daBranca.arco(T, e, tintas)
    if (comMuro) daMuralha.pintar(T)
    if (comObra) daCapital.pintarCorpos(T, false)
    pintarAltas(T, doAlto)
    daAreia.porCima(T)
    return true
  }

  const pintarOAndar: Readonly<Record<AndarDaCidade, (T: Azulejo) => boolean>> = { terreno: daAreia.pintarChao, rua: (T) => pintarRuas(T) && daCapital.pintarAvenidas(T), quintal: pintarQuintal, telhado: pintarCasas }

  return {
    trocarCena,
    pintarAzulejo(andar, nivel, i, j) {
      const lado = ladoEmCasas(nivel)
      const [x0, y0] = [i * lado, j * lado]
      const T: Azulejo = { nivel, i, j, passo: lado / S, x0, y0, caixa: [x0, y0, x0 + lado, y0 + lado] }
      cor.fill(0)
      alfa.fill(0)
      if (!pintarOAndar[andar](T)) return null
      const bytes = new Uint8Array(S * S * 4)
      let tem = false
      for (let q = 0; q < S * S; q += 1) {
        const a = Math.round(alfa[q] * 255)
        if (a === 0) continue
        tem = true
        // A cor nunca passa da opacidade: na beira, o que passasse brilharia.
        for (let k = 0; k < 3; k += 1) bytes[q * 4 + k] = Math.min(a, Math.max(0, Math.round(cor[q * 3 + k])))
        bytes[q * 4 + 3] = a
      }
      return tem ? bytes : null
    },
  }
}

type Objeto = Extract<PecaDoQuintal, { tipo: 'objeto' }>
type ObjetoComImagem = Objeto & { readonly peca: NomeDaPecaPintada }
const comImagem = (e: Objeto): e is ObjetoComImagem => temImagem(e.peca)

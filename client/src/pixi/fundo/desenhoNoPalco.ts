/**
 * O CONTRATO de um desenho do fundo da cena no palco, e a conta de onde ele cai na tela. `pixi/fundoDaCena.ts` escolhe o
 * desenho e o põe nas duas cópias (a de baixo do mundo e a do "Fundo no lugar do escuro"); quem desenha só cumpre isto.
 * Três jeitos: o ladrilho de antes (`ladrilhoNoPalco.ts`), o macio, que a placa calcula (`fundoMacio.ts`), e o pintado, com as
 * peças em canvas (`fundoPintado.ts`).
 */
import type { Container } from 'pixi.js'
import type { PedidoDoLadrilho } from '../../lib/vista/fundos/ladrilho'
import type { FundoEscolhido, MapaDoFundo } from '../fundoDaCena'

/** O que o mestre escolheu e muda o desenho em si; o tamanho do mapa entra porque o desenho cobre o mapa inteiro. */
export interface PedidoDoDesenho extends PedidoDoLadrilho {
  /** O lado maior do mapa, em casas. */
  readonly lado: number
  readonly tamanho: number
}

export interface CameraDoFundo {
  readonly x: number
  readonly y: number
  readonly escala: number
}

export interface QuadroDoFundo {
  readonly tela: { readonly width: number; readonly height: number }
  readonly camera: CameraDoFundo
  readonly mapa: MapaDoFundo
  readonly efeito: Pick<FundoEscolhido, 'tamanho' | 'mexe'>
  /** Uma imagem de passagem (o "Exportar imagem"): só desenha, não pede pedaço novo. */
  readonly dePassagem: boolean
}

/** O que o relógio do fundo (`relogioDoFundo.ts`) manda ao desenho. Tudo em zero = o fundo parado, como nasceu. */
export interface MovimentoDoFundo {
  /** Segundos de vida das ondas, das nuvens e do vento. */
  readonly fase: number
  /** A força da vida, de 0 a 1. */
  readonly forca: number
  /** Quantas casas do MAPA o veículo já andou, de lado e de alto. */
  readonly casas: readonly [number, number]
  /** Casas por segundo agora. */
  readonly velocidade: number
  /** O quarto de volta que a frente do veículo pede ao ladrilho, em radianos. */
  readonly giro: number
  /** Anda, ou ainda freia. */
  readonly viajando: boolean
  /** Já andou desde que este fundo entrou. */
  readonly correu: boolean
  /** Segundos desde o último aviso. */
  readonly dt: number
}

export interface DesenhoNoPalco {
  /** Um nó por cópia. O segundo pinta por trás do mapa: nele, o que fica na frente entra ANTES. */
  readonly nos: readonly [Container, Container]
  /** Quanto do "Escuro" já está nas cores deste desenho. */
  readonly escuroDeFabrica: number
  /** Muda na hora (cor, hora, desfoque) sem desenhar de novo? `false` = precisa de um desenho novo. */
  aceitar(pedido: PedidoDoDesenho): boolean
  /** A tinta de uma cópia, em frações por canal; passa de 1 quando o "Escuro" fica abaixo do de fábrica. */
  tingir(copia: 0 | 1, tinta: readonly [number, number, number]): void
  sincronizar(quadro: QuadroDoFundo): void
  /** O fundo se mexe: guarda para o próximo quadro. `true` = ainda está trocando de desenho e precisa de mais quadros. */
  mover?(movimento: MovimentoDoFundo): boolean
  /**
   * Antes do "Exportar imagem": pinta o que a imagem pede e a tela não tem. O que volta solta isso. Ausente = o desenho já sai
   * nítido em qualquer tamanho.
   */
  prepararImagem?(quadro: QuadroDoFundo): Promise<() => void>
  destruir(): void
}

/** O mapa em que os desenhos foram compostos, em casas. */
const LADO_DE_REFERENCIA = 200
/** O "Tamanho" e o "Mexe" da Altura "Alta", em que as nuvens e as estrelas foram compostas. */
const TAMANHO_DE_REFERENCIA = 46
const MEXE_DE_REFERENCIA = 42
/** O tamanho puxa um pouco menos que a conta reta: em 100% uma nuvem só tomaria a tela. */
const FORCA_DO_TAMANHO = 0.8
/** Num mapa pequeno o desenho encolhe até aqui: 30 x 30 vê uma nuvem inteira, e não a barriga dela. */
const MENOR_ESCALA = 0.55
/** "Mexe" 100: rente, sem fundura nenhuma. */
const RENTE = 1e6

/** A escala que o tamanho do MAPA pede: mapa maior, desenho maior, com a mesma composição. */
export const escalaDoMapa = (lado: number): number => (lado >= LADO_DE_REFERENCIA ? lado / LADO_DE_REFERENCIA : Math.max(MENOR_ESCALA, Math.sqrt(lado / LADO_DE_REFERENCIA)))
export const escalaDoTamanho = (tamanho: number): number => (Math.max(1, tamanho) / TAMANHO_DE_REFERENCIA) ** FORCA_DO_TAMANHO

/** A imagem de um mapa inteiro mostra o céu, o mar e a areia como uma tela deste lado, em px. */
const LADO_DA_IMAGEM_NA_TELA = 1000

/**
 * O quadro com que o desenho macio faz a conta. A lente lê o tamanho da casa em px: numa imagem com o dobro dos px, a nuvem
 * sairia noutra composição, e não a mesma mais nítida. Então a conta é a de uma tela menor, e o desenho sai `k` vezes maior.
 */
export function quadroDaImagem(quadro: QuadroDoFundo): { readonly quadro: QuadroDoFundo; readonly k: number } {
  const { tela, camera } = quadro
  const k = quadro.dePassagem ? Math.max(1, Math.max(tela.width, tela.height) / LADO_DA_IMAGEM_NA_TELA) : 1
  if (k === 1) return { quadro, k }
  return { quadro: { ...quadro, tela: { width: tela.width / k, height: tela.height / k }, camera: { x: camera.x / k, y: camera.y / k, escala: camera.escala / k } }, k }
}

export interface LenteDoFundo {
  /** O ponto do desenho no meio da tela, em casas do desenho, contadas do meio do mapa. */
  readonly meio: readonly [number, number]
  readonly pxPorCasa: number
  readonly escala: number
  /** Multiplica a fundura de cada camada: muito = ela anda junto do mapa. */
  readonly fundura: number
}

/** O ponto do MAPA no meio da tela, em casas, contado do meio dele. */
function meioDaTela({ tela, camera, mapa }: QuadroDoFundo): [number, number] {
  const eixo = (daTela: number, origem: number, doMapa: number) => ((daTela / 2 - origem) / camera.escala - Math.floor(doMapa / mapa.casa / 2) * mapa.casa) / mapa.casa
  return [eixo(tela.width, camera.x, mapa.largura), eixo(tela.height, camera.y, mapa.altura)]
}

/**
 * Onde o desenho macio cai: a câmera desce de verdade, então cada camada recua conforme o zoom. "Mexe" de 42 a 100 achata a
 * fundura até ficar rente ao mapa; abaixo de 42, o desenho vai ficando preso à tela.
 */
export function lenteDoFundo(quadro: QuadroDoFundo): LenteDoFundo {
  const { efeito, camera, mapa } = quadro
  const lado = Math.max(mapa.largura, mapa.altura) / mapa.casa
  const escala = escalaDoMapa(lado) * escalaDoTamanho(efeito.tamanho)
  const mexe = Math.min(100, Math.max(0, efeito.mexe))
  const acompanha = Math.min(1, mexe / MEXE_DE_REFERENCIA)
  const referencia = MEXE_DE_REFERENCIA / (100 - MEXE_DE_REFERENCIA)
  const fundura = mexe >= 100 ? RENTE : Math.min(RENTE, Math.max(1, mexe / (100 - mexe) / referencia))
  const [x, y] = meioDaTela(quadro)
  return { meio: [(x * acompanha) / escala, (y * acompanha) / escala], pxPorCasa: camera.escala * mapa.casa, escala, fundura }
}

/** O lado do desenho pintado, em casas dele: encolhido pelo "Tamanho", ele ainda cobre o mapa inteiro. */
export const ladoDoDesenho = (lado: number, tamanho: number): number => Math.ceil(Math.max(lado, (lado * 100) / Math.max(1, tamanho)) / 8) * 8

/** Onde o canto do desenho pintado cai na tela: o meio dele no meio do mapa, a mesma conta do ladrilho. */
export function lugarDoPintado({ tela, camera, mapa, efeito }: QuadroDoFundo, ladoDoPlano: number): { x: number; y: number; escala: number } {
  const escala = (efeito.tamanho / 100) * camera.escala * mapa.casa
  const eixo = (origem: number, doMapa: number, daTela: number) => {
    const naTela = origem + Math.floor(doMapa / mapa.casa / 2) * mapa.casa * camera.escala
    return daTela / 2 + (naTela - daTela / 2) * (efeito.mexe / 100) - (ladoDoPlano / 2) * escala
  }
  return { escala, x: eixo(camera.x, mapa.largura, tela.width), y: eixo(camera.y, mapa.altura, tela.height) }
}

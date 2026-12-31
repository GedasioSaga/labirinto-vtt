import { BufferImageSource, Texture } from 'pixi.js'
import { FATIA_DO_LADRILHO_MS } from '../texturas/ladrilhos'
import { escalaDoNivel, GRADE_DE_REFERENCIA, montarCena, preparoDaCena, type ParteDoMovel } from '../texturas/meioTermo/moveis'
import { G } from '../texturas/meioTermo/moveis/contexto'
import { BYTES_DE_TRABALHO_POR_PIXEL, limitesDaCena, pintarCenaEmPassos, type Cena, type LimitesDaImagem } from '../texturas/meioTermo/moveis/motor'
import { assinarMoveisDesenhados, BYTES_DE_TRABALHO_DO_DESENHADO, pintarMovelDesenhado, raioDoHaloDoLampiao } from '../texturas/desenhado/moveis'
import { planejarMovel } from '../texturas/desenhado/movel'
import type { PlanoDaPlanta } from '../texturas/desenhado/trecho'
import { chaveDoMovel, NIVEL_MAXIMO, textoDaChave, type ChaveDoMovel, type MovelParaImagem } from './moveis/chaveDoMovel'
import { chaveDaPlanta, chaveDesenhada, ehPlanta, textoDaChaveDesenhada, type ChaveDaPlanta, type ChaveDesenhada } from './moveis/chaveDesenhada'
import { chaveDoMovelDeImagem } from './moveis/chaveDeImagem'
import { cabeOutroDesenho } from './moveis/quadroDosMoveis'
import { ehMovelDeImagem } from '../lib/mobilia/moveisDeImagem'
import { temEfeitos } from '../lib/mobilia/efeitosDaPeca'

// A CHAVE DA IMAGEM (Fase 3, 11/12/2026) mora em `moveis/chaveDoMovel.ts` e a do Desenhado em
// `moveis/chaveDesenhada.ts`; o raster reexporta o que era público daqui.
export { chaveDoMovel, desvioDaSombraDaPeca, giroDaImagem, NIVEL_MAXIMO, nivelDeResolucao, parteParadaDoMovel, PASSO_DA_CURVA, PASSO_DA_FLECHA, PASSO_DAS_CASAS, SEMENTES, subidaDoVaporNaTresQuartos, subidasNaTresQuartos, textoDaChave, type ChaveDoMovel, type MovelParaImagem, type VistaDoMapa } from './moveis/chaveDoMovel'
export { chaveDaPlanta, chaveDesenhada, type ChaveDaPlanta, type ChaveDesenhada } from './moveis/chaveDesenhada'

// O MÓVEL QUE MEXE (I0-e, 29/11/2026): a tela (`pecasQueMexem.ts`, `vaporDosMoveis.ts`) lê o registro por este
// módulo, que já carrega sob demanda; nada do desenho dos móveis entra no pacote de partida.
export { movelQueMexe, vaporDoMovel, TIPOS_COM_PECA_QUE_MEXE, TIPOS_COM_VAPOR, type MovelQueMexe, type PecaQueMexe, type VaporDoMovel } from '../texturas/meioTermo/moveis/pecasQueMexem'
export type { ParteDoMovel } from '../texturas/meioTermo/moveis'
// A mancha de cor no lugar do móvel enquanto a imagem não vem (o motor dos móveis já mora neste chunk).
export { manchaDoMovel } from './sombra/silhuetaDoMovel'

/**
 * IMAGEM PRONTA DOS MÓVEIS do Meio-Termo (plano
 * `docs/planos/meio-termo-texturas-objetos-2026-10-23.md`, seções 2 e 5, MT2).
 *
 * Cada móvel vira a CHAVE da imagem: {tipo, vista do mapa, Frente/Lado,
 * materiais, forma, curva (de 5 em 5 graus), pegada em casas (de 0,1 em 0,1),
 * nível de resolução 1|2|3}. Móveis com a mesma chave dividem a mesma imagem;
 * a semente do veio é o hash da chave SEM o nível, para o veio não pular ao
 * mudar o zoom. Só a CHAVE arredonda a pegada: o desenho usa o tamanho exato
 * do primeiro móvel que pediu a imagem (o baú de 1 x 0,6 sai 1 x 0,6).
 *
 * Quem desenha abre uma PASSADA por dono (o `Graphics`): o que ele pede e o
 * que ele cola ficam contados por dono. Assim:
 * - a FILA (fatias de 8 ms, o ritmo de `texturas/ladrilhos.ts`) pula a imagem
 *   que nenhum dono pediu na última passada (o zoom que cruza os níveis 1, 2 e
 *   3 não gera os três);
 * - pronta a imagem, o dono que a pediu é chamado para se repintar (sai o
 *   desenho de linhas provisório; a chave de repintura do jogador não muda);
 * - a imagem COLADA na tela nunca sai do cache: tirá-la não devolvia memória (a
 *   textura só pode ser destruída quando ninguém mais a cola) e, no passo
 *   seguinte do zoom, o dono não a achava mais e voltava ao desenho de linhas.
 *   Num mapa com centenas de peças as imagens de perto passam do teto, e cada
 *   troca de nível, e cada Salvar (a miniatura), punha o mapa INTEIRO em linhas
 *   por 15 a 35 s (23/12/2026);
 * - a que sai é destruída na hora (`destroy(true)`, que solta a cópia da placa:
 *   a fonte de bytes não tem coleta automática no Pixi 8);
 * - os pixels só são alocados quando a pintura começa: a troca de nível pede
 *   centenas de imagens de uma vez, e reservar todas no pedido pedia mais de
 *   100 MB num passo só;
 * - a imagem que falha (sem memória, desenho com defeito) sai da frente das
 *   outras, vai para o registro de erros e é tentada de novo mais tarde
 *   (`falhou`): a fila nunca para por causa de uma;
 * - a cena com conta cara antes das peças (a montanha, 16/11/2026: o relevo da
 *   grande leva dezenas de ms) não é montada no pedido: o PREPARO dela anda na
 *   fila, em passos, e só então a cena é montada e pintada (`comecarDepois`).
 *   Montada no pedido, abrir um mapa com 7 montanhas travava a tela de uma vez.
 *
 * Cache LRU por bytes, 64 MB no computador e 24 MB com `pointer: coarse`:
 * conta a imagem duas vezes (os bytes na CPU e a cópia na placa) e o buffer
 * de trabalho da imagem que está sendo pintada. A poda não tira a imagem em
 * pintura, nem a da passada aberta, nem a que algum dono pediu ou colou na
 * última passada dele. Dentro de uma passada ela espera a próxima fatia da
 * fila: a miniatura da cena troca o palco e o devolve no mesmo passo
 * (`canvas/imagemDaCena.ts`), e podar no meio jogava fora as imagens da tela.
 */

/**
 * Tipos de comprimento livre (a cerca): a imagem é cortada em LADRILHOS de até
 * `LADO_MAXIMO_DA_IMAGEM` de lado e a escala do nível só cai quando a soma dos
 * pixels passa de `PIXELS_MAXIMOS_EM_LADRILHOS`. Numa imagem só, cortada no
 * lado máximo, a cerca de 20 casas no nível 3 saía com 0,91 pixel por px em
 * vez de 2,68 (mourão e fio viravam borrão) e a de 100 no nível 1, com 0,18.
 * A sebe e o tapete longo (MT5) também têm comprimento livre e saem do mesmo jeito.
 */
// O muro de fogo (15/11/2026) também: o traço do mestre atravessa o mapa, e a caixa dele é a do traço inteiro.
// As peças grandes da leva de 14/12/2026 também: os mapas as esticam até 24 casas, e numa imagem só de 1024 px elas saíam
// borradas de perto. O prédio, a estufa, o canhão de casamata, o de muralha e a torreta cabem na imagem no tamanho de fábrica.
const TIPOS_EM_LADRILHOS: ReadonlySet<string> = new Set([
  'cerca', 'sebe', 'tapeteLongo', 'muroDeFogo',
  'tubulao', 'tubulaoVertical', 'feixeDeCanos', 'chamineIndustrial', 'caldeiraColossal', 'vigaTrelicada', 'guardaCorpoDeAco', 'guindasteDeTorre',
  'canhaoColossal', 'canhaoColossalDeFrente', 'torreaoComCanhao', 'lanceDeDegraus', 'frontaoDeTemplo',
  // A leva de 15/12/2026: as que os mapas esticam além de 1024 px a 300% (o desenhista de cada uma pediu).
  'cubaDeComposto', 'cupulaBlindada', 'dinamoGigante', 'mastroDeSinais', 'relogioEmblema', 'rodaDeEmpurrar', 'tanqueDeVidro',
  // Os tapetes que viram passadeira (22/12/2026): esticados no corredor, saíam borrados de perto numa imagem só.
  'tapeteLiso', 'tapeteRasgado',
])
const MEGABYTE = 1024 * 1024
export const TETO_NO_COMPUTADOR = 64 * MEGABYTE
export const TETO_NO_TOQUE = 24 * MEGABYTE
/**
 * Lado máximo da imagem em pixels: móvel enorme ganha menos pixels por px, não
 * uma textura que a placa recusa. 1024 e não 2048: o buffer de trabalho tem 24
 * bytes por pixel (24 MB a 1024 x 1024; seriam 96 MB a 2048).
 */
export const LADO_MAXIMO_DA_IMAGEM = 1024
/**
 * Teto de pixels de um móvel em ladrilhos, todos somados: o de uma imagem do
 * lado máximo (4 MB de RGBA, 8 MB com as duas cópias), então a cerca longa
 * nunca pesa mais que um móvel enorme pesava. Medido (a escala que sobra, da
 * do nível; antes, numa imagem só): cerca reta de até 40 casas nos níveis 1 a
 * 3 e de 100 no nível 1, 1,00; de 100 casas no nível 3, 0,79 (antes 0,07).
 * LIMITE: a curva conta a caixa inteira, com o miolo vazio do arco: 40 casas
 * com 90° no nível 3 saem com 0,35 (antes 0,17); 100 casas com 180°, 0,10.
 */
export const PIXELS_MAXIMOS_EM_LADRILHOS = LADO_MAXIMO_DA_IMAGEM * LADO_MAXIMO_DA_IMAGEM
const BYTES_POR_PIXEL = 4
/** A imagem pronta mora duas vezes: os bytes na CPU e a cópia na placa. */
const COPIAS_DA_IMAGEM = 2
/** A imagem ainda sem pixels (na fila, ou depois de uma falha). */
const SEM_PIXELS = new Uint8ClampedArray(0)
/** A espera até tentar de novo a imagem que falhou: 1 s, 4 s, 16 s e daí em diante de minuto em minuto. */
const ESPERA_DA_FALHA_MS = 1000
const ESPERA_DA_FALHA_VEZES = 4
const ESPERA_DA_FALHA_MAXIMA_MS = 60_000

/** O teto de bytes do aparelho: menor com dedo (celular, tablet). */
export function tetoDeBytesDoAparelho(): number {
  const toque = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  return toque ? TETO_NO_TOQUE : TETO_NO_COMPUTADOR
}

/** Um pedaço da imagem com textura própria: onde ele fica (px do protótipo) e o tamanho dele em pixels. */
export interface LadrilhoDaImagem {
  readonly textura: Texture
  readonly limites: LimitesDaImagem
}

/** A imagem de um móvel, pronta ou ainda na fila, e onde ela fica em px do protótipo. */
export interface ImagemDoMovel {
  /** A textura do primeiro ladrilho: a imagem inteira, no móvel que não é cortado. */
  readonly textura: Texture
  /** A imagem inteira (todos os ladrilhos juntos). */
  readonly limites: LimitesDaImagem
  /** Os pedaços a colar: um só (a imagem inteira) ou, na cerca longa, os ladrilhos que têm alguma coisa. */
  readonly ladrilhos: readonly LadrilhoDaImagem[]
  /** Pixels da imagem por px do protótipo. */
  readonly S: number
  /** A pegada (exata) em que a imagem foi desenhada. */
  readonly casasW: number
  readonly casasH: number
  readonly nivel: number
  readonly pronta: boolean
  /**
   * O giro que a imagem já traz pintado, em graus: a tela gira só `rotation - giroPintado`.
   * O Atual: o quarto de volta na placa de seta e nos móveis derivados (`giroDaImagem`); 0 no resto. O Desenhado: o quarto de volta
   * de todo móvel (CONTRATO 10.8, item 1); a cerca por peças, o giro inteiro.
   */
  readonly giroPintado: number
  /** O quarto de volta pintado é ímpar: o x da imagem corre na altura do objeto. */
  readonly trocaEixos: boolean
  /**
   * DESENHADO (F3d): a sombra À PARTE, a cobertura em branco pré-multiplicado, nos mesmos
   * limites do corpo. O palco a põe na camada única das sombras dos móveis (`drawProps.ts`),
   * a 0,25: duas sombras que se cruzam não escurecem em dobro. Ausente = a sombra está na
   * imagem (o Atual, o tapete, os pratos).
   */
  readonly sombra?: LadrilhoDaImagem
  /** O vaso (CONTRATO 9.4): a imagem nunca gira, em giro nenhum (a forma já vem do giro). */
  readonly naoGira?: boolean
}

/**
 * Onde colar a imagem (ou um ladrilho dela, `parte`), em px de mundo em volta
 * do centro do objeto: a pegada desenhada esticada até o tamanho dele.
 */
export function retanguloNoMundo(imagem: ImagemDoMovel, largura: number, altura: number, parte: LimitesDaImagem = imagem.limites): { x: number; y: number; w: number; h: number } {
  const kx = imagem.trocaEixos ? altura / (imagem.casasH * G) : largura / (imagem.casasW * G)
  const ky = imagem.trocaEixos ? largura / (imagem.casasW * G) : altura / (imagem.casasH * G)
  const { x0, y0, W, H } = parte
  return { x: x0 * kx, y: y0 * ky, w: (W / imagem.S) * kx, h: (H / imagem.S) * ky }
}

/** Um ladrilho em pixels da imagem inteira: o canto (múltiplo do lado máximo) e o tamanho. */
export interface CorteDaImagem {
  readonly i0: number
  readonly j0: number
  readonly W: number
  readonly H: number
}

/** O ladrilho em px do protótipo: os mesmos pontos de amostra da imagem inteira, a partir do canto dele. */
function limitesDoCorte(limites: LimitesDaImagem, corte: CorteDaImagem, S: number): LimitesDaImagem {
  if (corte.i0 === 0 && corte.j0 === 0 && corte.W === limites.W && corte.H === limites.H) return limites
  return { x0: limites.x0 + corte.i0 / S, y0: limites.y0 + corte.j0 / S, W: corte.W, H: corte.H }
}

/**
 * Corta a imagem em ladrilhos de até `LADO_MAXIMO_DA_IMAGEM`, com o canto em
 * múltiplo dele: o ruído de arredondamento (de 64 em 64 pixels) e os pontos
 * de amostra continuam os da imagem inteira, sem emenda.
 */
function cortarEmLadrilhos(limites: LimitesDaImagem): CorteDaImagem[] {
  const L = LADO_MAXIMO_DA_IMAGEM
  const cortes: CorteDaImagem[] = []
  for (let j0 = 0; j0 < limites.H; j0 += L) {
    for (let i0 = 0; i0 < limites.W; i0 += L) cortes.push({ i0, j0, W: Math.min(L, limites.W - i0), H: Math.min(L, limites.H - j0) })
  }
  return cortes
}

/** O passo extra quando o arredondamento dos limites ainda deixa a imagem acima do teto. */
const AJUSTE_DA_ESCALA = 0.99

/**
 * A escala e os ladrilhos de um tipo de comprimento livre (a cerca): a escala
 * do nível inteira enquanto a imagem couber em `PIXELS_MAXIMOS_EM_LADRILHOS`;
 * acima disso, cai o necessário.
 */
export function escalaEmLadrilhos(nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem; cortes: CorteDaImagem[] } {
  let S = escalaDoNivel(nivel)
  let limites = limitesDaCena(cena, S)
  if (limites.W * limites.H > PIXELS_MAXIMOS_EM_LADRILHOS) {
    S *= Math.sqrt(PIXELS_MAXIMOS_EM_LADRILHOS / (limites.W * limites.H))
    limites = limitesDaCena(cena, S)
    while (limites.W * limites.H > PIXELS_MAXIMOS_EM_LADRILHOS) {
      S *= AJUSTE_DA_ESCALA
      limites = limitesDaCena(cena, S)
    }
  }
  return { S, limites, cortes: cortarEmLadrilhos(limites) }
}

/** A escala, a imagem inteira e os cortes de qualquer móvel: um corte só, fora a cerca. */
export function escalaECortes(tipo: string, nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem; cortes: CorteDaImagem[] } {
  if (TIPOS_EM_LADRILHOS.has(tipo)) return escalaEmLadrilhos(nivel, cena)
  const { S, limites } = escalaELimites(nivel, cena)
  return { S, limites, cortes: [{ i0: 0, j0: 0, W: limites.W, H: limites.H }] }
}

interface Entrada extends ImagemDoMovel {
  readonly chave: string
  /** A cena adiada (`comecarDepois`) só ganha a imagem depois do preparo: até lá, nenhum ladrilho e limites vazios. */
  textura: Texture
  limites: LimitesDaImagem
  ladrilhos: readonly LadrilhoDaImagem[]
  S: number
  /** Bytes da imagem pronta (as duas cópias). */
  bytes: number
  /** Bytes do buffer de trabalho enquanto ela é pintada. */
  bytesDeTrabalho: number
  /** A cena adiada, antes de montada: os pixels que a imagem terá, pela pegada (para a prévia do nível 1). */
  pixelsPrevistos?: number
  /** Começa a pintura do zero, a cada tentativa: o gerador que lançou não anda mais. */
  pintar: () => Generator<void, void, void>
  /** A pintura em andamento. */
  passos: Generator<void, void, void> | null
  /** Quantas vezes seguidas a pintura falhou. */
  falhas: number
  pronta: boolean
  /** Começou a pintar: o buffer de trabalho existe. */
  emPintura: boolean
  /** Saiu do cache e foi destruída; a fila pula. */
  retirada: boolean
  /** Quantos donos pediram esta imagem na última passada deles. */
  pedidos: number
  /** Quantos donos a colam agora (na última passada deles). */
  colagens: number
  /** Pedida fora de passada (teste, pré-carga): a fila não pula por falta de dono. */
  avulsa: boolean
  /** Só vai fazer falta mais tarde (o veículo virado para outro lado): espera as que já deviam estar na tela. */
  semPressa: boolean
}

/** Como a imagem é pedida: com a prévia do nível 1 se ela for grande, sem ela (há outra arte na tela), ou de reserva, para depois. */
export type JeitoDePedir = 'comPrevia' | 'semPrevia' | 'reserva'

/** A pintura da imagem que já está pronta. */
function* nadaAPintar(): Generator<void, void, void> {}

/** O estado da imagem que acaba de entrar na fila. */
const NA_FILA = { passos: null, falhas: 0, pronta: false, emPintura: false, retirada: false, pedidos: 0, colagens: 0, avulsa: false, semPressa: false }

/** O que um dono pediu e colou na última passada, e como chamá-lo para se repintar. */
interface Dono {
  readonly pedidas: ReadonlySet<Entrada>
  readonly coladas: ReadonlySet<Entrada>
  readonly repintar: () => void
}

interface PassadaAberta {
  readonly dono: object
  readonly pedidas: Set<Entrada>
  readonly coladas: Set<Entrada>
  readonly repintar: () => void
}

/** O que a silhueta precisa numa passada: a imagem pedida e a que dá para colar já (ela, pronta, ou a de outro nível). */
export interface ImagemParaDesenhar {
  readonly pedida: ImagemDoMovel
  readonly mostrar: ImagemDoMovel | null
}

export interface OpcoesDoRaster {
  readonly tetoDeBytes?: number
  /** Agenda a próxima fatia (padrão: `setTimeout(…, 0)`, que dá a vez ao navegador). */
  readonly agendar?: (fatia: () => void) => void
  readonly agora?: () => number
  readonly fatiaMs?: number
  /** Chama daqui a `ms` (padrão: `setTimeout`): a nova tentativa da imagem que falhou. */
  readonly esperar?: (tentar: () => void, ms: number) => void
  /** Cabe montar mais um desenho no pedido? Senão ele é montado na fila (padrão: sempre cabe). */
  readonly cabeMontar?: () => boolean
}

/** A escala da imagem no nível, menor se o móvel for tão grande que passaria do lado máximo. */
export function escalaELimites(nivel: number, cena: Cena): { S: number; limites: LimitesDaImagem } {
  let S = escalaDoNivel(nivel)
  let limites = limitesDaCena(cena, S)
  const maior = Math.max(limites.W, limites.H)
  if (maior > LADO_MAXIMO_DA_IMAGEM) {
    // A conta dos limites arredonda para cima: um pixel de folga garante o lado máximo.
    S *= (LADO_MAXIMO_DA_IMAGEM - 1) / maior
    limites = limitesDaCena(cena, S)
  }
  return { S, limites }
}

/**
 * Uma textura transparente e ainda SEM PIXELS (`darPixels` os aloca). Os bytes entram já multiplicados pelo alfa (a
 * pintura compõe assim): a placa não multiplica de novo.
 */
function texturaSemPixels(width: number, height: number): Texture {
  return new Texture({ source: new BufferImageSource({ resource: SEM_PIXELS, width, height, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
}

/** Aloca os pixels da textura, no começo da pintura dela. */
function darPixels(textura: Texture): Uint8ClampedArray {
  const { source } = textura
  const pixels = new Uint8ClampedArray(source.width * source.height * BYTES_POR_PIXEL)
  source.resource = pixels
  return pixels
}

/** Pinta os ladrilhos um depois do outro, uma linha por passo (a textura sobe só no fim de todos). */
function* pintarLadrilhosEmPassos(cena: Cena, S: number, ladrilhos: readonly LadrilhoDaImagem[]): Generator<void, void, void> {
  for (const l of ladrilhos) yield* pintarCenaEmPassos(cena, S, l.limites, darPixels(l.textura), true)
}

/** A cena do móvel, sem a sombra no chão quando a chave pede (as sombras novas do mapa, `pixi/sombra/`). */
function cenaDaChave(chave: ChaveDoMovel): Cena {
  const cena = montarCena(chave.desenho)
  return chave.semChao === true ? { ...cena, sombras: [] } : cena
}

/** A imagem de uma cena montada: a escala, os ladrilhos (texturas ainda sem pixels) e os bytes que ela terá. */
function imagemDaCena(chave: ChaveDoMovel, cena: Cena): {
  S: number
  limites: LimitesDaImagem
  ladrilhos: LadrilhoDaImagem[]
  bytes: number
  bytesDeTrabalho: number
} {
  const { S, limites, cortes } = escalaECortes(chave.desenho.tipo, chave.nivel, cena)
  const ladrilhos = cortes.map((corte) => {
    const parte = limitesDoCorte(limites, corte, S)
    return { textura: texturaSemPixels(parte.W, parte.H), limites: parte }
  })
  const pixels = ladrilhos.map((l) => l.limites.W * l.limites.H)
  return {
    S,
    limites,
    ladrilhos,
    bytes: pixels.reduce((soma, n) => soma + n, 0) * BYTES_POR_PIXEL * COPIAS_DA_IMAGEM,
    // Um ladrilho por vez: o buffer de trabalho é o do maior.
    bytesDeTrabalho: Math.max(...pixels) * BYTES_DE_TRABALHO_POR_PIXEL,
  }
}

/**
 * Caça 12/11 (O5): acima disto (pixels da imagem pedida, somados os ladrilhos), o móvel sem imagem nenhuma pronta
 * pinta antes o nível 1 e afia depois. A torre de pedra 3 x 3 de perto (nível 3, 3/4, grade 64) tem ~654 mil e levava
 * 1,3 s para aparecer; a prévia dela tem 1/9 disso. Barril, mesa e poço ficam abaixo: não pintam duas vezes.
 */
export const PIXELS_PARA_PREVIA = 250_000

/** As texturas da imagem: os ladrilhos e a sombra à parte. */
function texturasDe(e: ImagemDoMovel): Texture[] {
  const doCorpo = e.ladrilhos.map((l) => l.textura)
  return e.sombra === undefined ? doCorpo : [...doCorpo, e.sombra.textura]
}

function pixelsDaImagem(e: Pick<Entrada, 'ladrilhos' | 'pixelsPrevistos'>): number {
  if (e.ladrilhos.length === 0) return e.pixelsPrevistos ?? 0
  let soma = 0
  for (const l of e.ladrilhos) soma += l.limites.W * l.limites.H
  return soma
}

/** Os outros níveis, do mais perto para o mais longe (o de cima primeiro no empate: mais nítido). */
function niveisVizinhos(nivel: number): number[] {
  const vizinhos: number[] = []
  for (let d = 1; d < NIVEL_MAXIMO; d += 1) {
    if (nivel + d <= NIVEL_MAXIMO) vizinhos.push(nivel + d)
    if (nivel - d >= 1) vizinhos.push(nivel - d)
  }
  return vizinhos
}

/**
 * As imagens que servem no lugar da pedida enquanto ela pinta: a de outro nível e, sem nenhuma, a mesma peça com (ou
 * sem) a sombra no chão. Ligar as sombras da cena troca a chave de todas as peças de uma vez. Na máquina, também a acesa no lugar da
 * apagada: ligar ou desligar o fogo na ficha não a troca pela mancha.
 */
function chavesParecidas(chave: ChaveDoMovel): ChaveDoMovel[] {
  const { semChao, ...comChao } = chave
  const outroChao: ChaveDoMovel = semChao === true ? comChao : { ...chave, semChao: true }
  const vizinhos = niveisVizinhos(chave.nivel)
  const daMesma = [...vizinhos.map((nivel) => ({ ...chave, nivel })), outroChao, ...vizinhos.map((nivel) => ({ ...outroChao, nivel }))]
  if (!temEfeitos(chave.desenho.tipo)) return daMesma
  const { apagada, ...acesa } = chave.desenho
  const outraLuz: ChaveDoMovel = { ...chave, desenho: apagada === true ? acesa : { ...acesa, apagada: true } }
  return [...daMesma, outraLuz, ...vizinhos.map((nivel) => ({ ...outraLuz, nivel }))]
}

export class RasterDosMoveis {
  /** Imagens começadas (cada uma é gerada uma vez só enquanto estiver no cache). */
  geradas = 0
  /** Imagens que terminaram de gerar. */
  prontas = 0
  /** Texturas destruídas (saíram do cache e ninguém mais as cola). */
  destruidas = 0
  /** Imagens que a fila pulou porque nenhum dono as pediu na última passada. */
  puladas = 0
  private bytesNoCache = 0
  private readonly cache = new Map<string, Entrada>()
  private readonly fila: Entrada[] = []
  private readonly donos = new Map<object, Dono>()
  /** A entrada de cada imagem devolvida (a imagem É a entrada, vista só pelo lado público). */
  private readonly entradas = new WeakMap<ImagemDoMovel, Entrada>()
  private aberta: PassadaAberta | null = null
  /** Os donos que, na última passada deles, pintaram outra coisa porque o arquivo do desenho ainda chega (o Desenhado e o móvel de imagem). */
  private readonly esperandoODesenhado = new Map<object, () => void>()
  /** O que cada dono de `segurarPedidas` segura: as peças de então e o que cada uma pedia. */
  private readonly seguradas = new Map<object, ReadonlyMap<object, ReadonlySet<Entrada>>>()
  /** DESENHADO: as chaves cuja conta não tem a forma (ou não cabe): ficam no Atual sem tentar de novo. */
  private readonly semPlano = new Set<string>()
  /** Os tipos cujo desenho nem chegou a ser montado: cada um vai uma vez só ao registro de erros. */
  private readonly comDefeito = new Set<string>()
  private bombaAgendada = false
  private readonly tetoDeBytes: number
  private readonly agendar: (fatia: () => void) => void
  private readonly agora: () => number
  private readonly fatiaMs: number
  private readonly esperar: (tentar: () => void, ms: number) => void
  private readonly cabeMontar: () => boolean

  constructor(opcoes: OpcoesDoRaster = {}) {
    this.tetoDeBytes = opcoes.tetoDeBytes ?? tetoDeBytesDoAparelho()
    this.agendar = opcoes.agendar ?? ((fatia) => setTimeout(fatia, 0))
    this.agora = opcoes.agora ?? (() => performance.now())
    this.fatiaMs = opcoes.fatiaMs ?? FATIA_DO_LADRILHO_MS
    this.esperar = opcoes.esperar ?? ((tentar, ms) => setTimeout(tentar, ms))
    this.cabeMontar = opcoes.cabeMontar ?? (() => true)
    // O raster vive a sessão inteira (um por janela): a assinatura não precisa sair.
    assinarMoveisDesenhados(() => this.repintarQuemEsperava())
  }

  get bytes(): number {
    return this.bytesNoCache
  }

  get teto(): number {
    return this.tetoDeBytes
  }

  /** Tem a imagem desta chave guardada? (Não mexe na ordem do LRU.) */
  guardada(chave: string): boolean {
    return this.cache.has(chave)
  }

  /** Quantas imagens esperam na fila (a que está sendo pintada conta). */
  get naFila(): number {
    return this.fila.length
  }

  /**
   * Abre a passada de um dono (o `Graphics` que vai se pintar). Tudo o que ele
   * pedir e colar até `fecharPassada` substitui o da passada anterior dele.
   * `repintar` é chamado quando uma imagem que ele pediu fica pronta.
   */
  abrirPassada(dono: object, repintar: () => void): void {
    if (this.aberta !== null) this.fecharPassada()
    this.esperandoODesenhado.delete(dono)
    this.aberta = { dono, pedidas: new Set(), coladas: new Set(), repintar }
  }

  /** Fecha a passada aberta: acerta as contagens do que o dono pede e cola. */
  fecharPassada(): void {
    const aberta = this.aberta
    if (aberta === null) return
    this.aberta = null
    const antes = this.donos.get(aberta.dono)
    this.trocarContagens(antes?.pedidas, aberta.pedidas, 'pedidos')
    this.trocarContagens(antes?.coladas, aberta.coladas, 'colagens')
    if (aberta.pedidas.size === 0 && aberta.coladas.size === 0) this.donos.delete(aberta.dono)
    else this.donos.set(aberta.dono, { pedidas: aberta.pedidas, coladas: aberta.coladas, repintar: aberta.repintar })
  }

  /** O dono sumiu (o `Graphics` foi destruído): o que ele pedia e colava deixa de contar. */
  soltarDono(dono: object): void {
    if (this.aberta?.dono === dono) this.aberta = null
    this.esperandoODesenhado.delete(dono)
    this.seguradas.delete(dono)
    const antes = this.donos.get(dono)
    if (antes === undefined) return
    this.donos.delete(dono)
    this.trocarContagens(antes.pedidas, new Set(), 'pedidos')
    this.trocarContagens(antes.coladas, new Set(), 'colagens')
  }

  /**
   * Segura para `dono` tudo o que os outros donos pedem agora: a imagem exportada espera por elas (`canvas/esperaDasPecas.ts`).
   * A peça cujo arquivo ainda chega (o móvel de imagem, o do pacote Desenhado) não pede nada, e conta do mesmo jeito.
   */
  segurarPedidas(dono: object): void {
    this.fecharPassada()
    const antes = this.donos.get(dono)
    const pecas = new Map<object, ReadonlySet<Entrada>>()
    for (const peca of this.esperandoODesenhado.keys()) pecas.set(peca, new Set())
    for (const [peca, { pedidas }] of this.donos) if (peca !== dono) pecas.set(peca, pedidas)
    const pedidas = new Set([...pecas.values()].flatMap((daPeca) => [...daPeca]))
    this.trocarContagens(antes?.pedidas, pedidas, 'pedidos')
    this.donos.set(dono, { pedidas, coladas: new Set(), repintar: () => undefined })
    this.seguradas.set(dono, pecas)
  }

  /** Quantas das peças que o dono segura ainda não têm o desenho pronto. */
  faltam(dono: object): number {
    return [...(this.seguradas.get(dono) ?? [])].filter(([peca, pedidas]) => this.esperandoODesenhado.has(peca) || [...pedidas].some((e) => !e.pronta && !e.retirada)).length
  }

  private trocarContagens(antes: ReadonlySet<Entrada> | undefined, depois: ReadonlySet<Entrada>, campo: 'pedidos' | 'colagens'): void {
    for (const e of depois) if (antes === undefined || !antes.has(e)) e[campo] += 1
    if (antes === undefined) return
    for (const e of antes) if (!depois.has(e)) e[campo] -= 1
    // O que este dono largou pode sair: quem poda é a próxima fatia (a miniatura larga e pega de volta no mesmo passo).
    if (this.bytesNoCache > this.tetoDeBytes) this.agendarBomba()
  }

  /**
   * A imagem do móvel nesta câmera: a guardada, ou uma nova, transparente,
   * que entra na fila. `null` = o tipo ainda não tem desenho com textura.
   */
  imagemDoMovel(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos'): ImagemDoMovel | null {
    const chave = chaveDoMovel(prop, cameraScale, rendererResolution, vista)
    if (chave === null) return null
    return this.pedir(chave)
  }

  /**
   * A imagem pedida e a que dá para colar já: ela mesma se pronta; senão a
   * pronta de outro nível do mesmo desenho (a troca de zoom não volta ao
   * desenho de linhas); senão nenhuma. `null` = fica o desenho de linhas: o
   * tipo não tem textura, ou o desenho dele quebrou (uma peça com defeito não
   * derruba a passada, que ainda tem as outras para pintar).
   */
  imagemParaDesenhar(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos', gradeDoMapa?: number, parte?: ParteDoMovel, jeito: JeitoDePedir = 'comPrevia'): ImagemParaDesenhar | null {
    try {
      return this.procurarImagem(prop, cameraScale, rendererResolution, vista, gradeDoMapa, parte, jeito)
    } catch (erro) {
      const tipo = prop.mobilia ?? ''
      if (!this.comDefeito.has(tipo)) console.error(`[móveis] o desenho de ${tipo} não montou; fica o de linhas`, erro)
      this.comDefeito.add(tipo)
      return null
    }
  }

  private procurarImagem(prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista: 'tres-quartos' | undefined, gradeDoMapa: number | undefined, parte: ParteDoMovel | undefined, jeito: JeitoDePedir): ImagemParaDesenhar | null {
    // A parte do móvel que mexe (I0-e) só existe no Atual: o Desenhado não tem as peças separadas.
    // O móvel de imagem (20/12/2026, `moveis/chaveDeImagem.ts`) vai pelo caminho da planta em qualquer estilo.
    const desenhada =
      parte !== undefined ? null
      : ehMovelDeImagem(prop.mobilia) ? chaveDoMovelDeImagem(prop, cameraScale, rendererResolution, gradeDoMapa)
      : ehPlanta(prop.mobilia) ? chaveDaPlanta(prop, cameraScale, rendererResolution, vista, gradeDoMapa)
      : chaveDesenhada(prop, cameraScale, rendererResolution, vista, gradeDoMapa)
    if (desenhada === 'esperando' && this.aberta !== null) this.esperandoODesenhado.set(this.aberta.dono, this.aberta.repintar)
    if (desenhada !== null && desenhada !== 'esperando') {
      const pronta = this.imagemDesenhada(desenhada, prop, cameraScale, rendererResolution, vista)
      if (pronta !== null) return pronta
    }
    const chave = chaveDoMovel(prop, cameraScale, rendererResolution, vista, parte)
    if (chave === null) return null
    const pedida = this.pedir(chave)
    pedida.semPressa = jeito === 'reserva' && (pedida.semPressa || pedida.pedidos === 0)
    if (pedida.pronta) return { pedida, mostrar: pedida }
    for (const parecida of chavesParecidas(chave)) {
      const vizinha = this.cache.get(textoDaChave(parecida))
      if (vizinha !== undefined && vizinha.pronta) {
        this.tocar(vizinha)
        return { pedida, mostrar: vizinha }
      }
    }
    if (jeito === 'comPrevia') this.pedirPrevia(chave, pedida)
    return { pedida, mostrar: null }
  }

  /**
   * Caça 12/11 (O5): nenhum nível pronto e a imagem pedida é grande. O nível 1 do mesmo móvel entra na fila logo
   * antes da pedida e conta como pedido deste dono: quando ele fica pronto, o dono se repinta e cola o nível 1 (a
   * mesma imagem, menos nítida) até a pedida chegar. A ordem das outras imagens na fila não muda.
   */
  private pedirPrevia(chave: ChaveDoMovel, pedida: Entrada): void {
    if (chave.nivel <= 1 || pedida.emPintura || pedida.retirada || pixelsDaImagem(pedida) <= PIXELS_PARA_PREVIA) return
    const previa = this.pedir({ ...chave, nivel: 1 })
    if (previa.pronta || previa.emPintura || previa.retirada) return
    const naFilaPrevia = this.fila.indexOf(previa)
    const naFilaPedida = this.fila.indexOf(pedida)
    if (naFilaPedida < 0 || (naFilaPrevia >= 0 && naFilaPrevia < naFilaPedida)) return
    if (naFilaPrevia >= 0) this.fila.splice(naFilaPrevia, 1)
    this.fila.splice(this.fila.indexOf(pedida), 0, previa)
  }

  /**
   * DESENHADO: a imagem pedida e a que dá para colar já: ela, a pronta de outro nível,
   * ou a do Atual do mesmo móvel (já guardada) enquanto a Desenhada pinta. `null` = a
   * conta não tem a forma pedida: fica o Atual.
   */
  private imagemDesenhada(cd: ChaveDesenhada | ChaveDaPlanta, prop: MovelParaImagem, cameraScale: number, rendererResolution: number, vista?: 'tres-quartos'): ImagemParaDesenhar | null {
    const texto = textoDaChaveDesenhada(cd)
    if (this.semPlano.has(texto)) return null
    const pedida = this.cache.get(texto) ?? this.comecarDesenhado(texto, cd)
    if (pedida === null) return null
    this.tocar(pedida)
    if (this.aberta !== null) this.aberta.pedidas.add(pedida)
    else pedida.avulsa = true
    if (pedida.pronta) return { pedida, mostrar: pedida }
    for (const nivel of niveisVizinhos(cd.nivel)) {
      const vizinha = this.cache.get(textoDaChaveDesenhada({ texto: cd.texto, nivel }))
      if (vizinha !== undefined && vizinha.pronta) {
        this.tocar(vizinha)
        return { pedida, mostrar: vizinha }
      }
    }
    const atual = chaveDoMovel(prop, cameraScale, rendererResolution, vista)
    if (atual !== null) {
      for (const nivel of [atual.nivel, ...niveisVizinhos(atual.nivel)]) {
        const doAtual = this.cache.get(textoDaChave({ ...atual, nivel }))
        if (doAtual !== undefined && doAtual.pronta) {
          this.tocar(doAtual)
          return { pedida, mostrar: doAtual }
        }
      }
    }
    return { pedida, mostrar: null }
  }

  /**
   * A imagem Desenhada nova, transparente, na fila. A escala é a do nível (o nível 1 = 50
   * px por casa, um pixel por px de mundo), menor se a camada passaria do lado máximo.
   */
  private comecarDesenhado(texto: string, cd: ChaveDesenhada | ChaveDaPlanta): Entrada | null {
    if ('planejar' in cd) return this.comecarPlanta(texto, cd)
    const S0 = escalaDoNivel(cd.nivel)
    // O nível conta px de tela por 50 px de mundo; numa grade maior a casa ocupa mais tela.
    const pxDoNivel = S0 * G * (cd.grade / GRADE_DE_REFERENCIA)
    const raioDoHalo = cd.halo === 'lampiao' ? raioDoHaloDoLampiao(cd.pedido.casasW, cd.pedido.casasH, pxDoNivel) + 1 : 0
    let plano = planejarMovel(cd.movel, cd.pedido, pxDoNivel, raioDoHalo)
    if (plano !== null && Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) {
      const px = (pxDoNivel * (LADO_MAXIMO_DA_IMAGEM - 8)) / Math.max(plano.W, plano.H)
      plano = planejarMovel(cd.movel, cd.pedido, px, cd.halo === 'lampiao' ? raioDoHaloDoLampiao(cd.pedido.casasW, cd.pedido.casasH, px) + 1 : 0)
    }
    if (plano === null || Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) {
      this.semPlano.add(texto)
      return null
    }
    const halo = cd.halo
    return this.registrarDesenhada(texto, cd.nivel, cd.pedido.casasW, cd.pedido.casasH, plano, {
      trocaEixos: plano.cerca === undefined && (plano.giroPintado / 90) % 2 === 1,
      naoGira: false,
      comSombra: cd.sombraAParte,
      pintar: (pixels, sombra) => pintarMovelDesenhado(plano, halo, pixels, sombra ?? undefined),
    })
  }

  /**
   * A PLANTA Desenhada nova (sebe, jardineira, vaso; F3d), na fila: a conta dela
   * (`texturas/desenhado/trecho.ts`, `vaso.ts`) no nível pedido, menor se passaria do lado máximo.
   */
  private comecarPlanta(texto: string, cd: ChaveDaPlanta): Entrada | null {
    const pxDoNivel = escalaDoNivel(cd.nivel) * G * (cd.grade / GRADE_DE_REFERENCIA)
    let plano = cd.planejar(pxDoNivel)
    if (plano !== null && Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) plano = cd.planejar((pxDoNivel * (LADO_MAXIMO_DA_IMAGEM - 8)) / Math.max(plano.W, plano.H))
    if (plano === null || Math.max(plano.W, plano.H) > LADO_MAXIMO_DA_IMAGEM) {
      this.semPlano.add(texto)
      return null
    }
    const pintar = plano.pintar
    return this.registrarDesenhada(texto, cd.nivel, cd.casasW, cd.casasH, plano, {
      trocaEixos: false,
      naoGira: cd.naoGira,
      comSombra: true,
      pintar: (pixels, sombra) => pintar(pixels, sombra ?? new Uint8ClampedArray(pixels.length)),
    })
  }

  /** A entrada Desenhada (móvel ou planta): o corpo e, com `comSombra`, a textura da sombra à parte. */
  private registrarDesenhada(
    texto: string,
    nivel: number,
    casasW: number,
    casasH: number,
    plano: Pick<PlanoDaPlanta, 'W' | 'H' | 'cx' | 'cy' | 'pxPorCasa' | 'giroPintado'>,
    como: { trocaEixos: boolean; naoGira: boolean; comSombra: boolean; pintar: (pixels: Uint8ClampedArray, sombra: Uint8ClampedArray | null) => Generator<void, void, void> },
  ): Entrada {
    const S = plano.pxPorCasa / G
    const textura = texturaSemPixels(plano.W, plano.H)
    const limites: LimitesDaImagem = { x0: -plano.cx / S, y0: -plano.cy / S, W: plano.W, H: plano.H }
    const sombra = como.comSombra ? { textura: texturaSemPixels(plano.W, plano.H), limites } : undefined
    const entrada: Entrada = {
      chave: texto,
      textura,
      ladrilhos: [{ textura, limites }],
      limites,
      S,
      casasW,
      casasH,
      nivel,
      giroPintado: plano.giroPintado,
      trocaEixos: como.trocaEixos,
      ...(sombra !== undefined ? { sombra } : {}),
      ...(como.naoGira ? { naoGira: true } : {}),
      bytes: plano.W * plano.H * BYTES_POR_PIXEL * (sombra === undefined ? 1 : 2) * COPIAS_DA_IMAGEM,
      bytesDeTrabalho: plano.W * plano.H * BYTES_DE_TRABALHO_DO_DESENHADO,
      pintar: () => como.pintar(darPixels(textura), sombra === undefined ? null : darPixels(sombra.textura)),
      ...NA_FILA,
    }
    return this.registrar(texto, entrada)
  }

  /** As imagens de um tipo Desenhado chegaram: quem pintou o Atual esperando por elas repinta. */
  private repintarQuemEsperava(): void {
    const repinturas = [...this.esperandoODesenhado.values()]
    this.esperandoODesenhado.clear()
    for (const repintar of repinturas) repintar()
  }

  /** O dono da passada aberta colou esta imagem: ela não é destruída enquanto ele a colar. */
  marcarColada(imagem: ImagemDoMovel): void {
    const entrada = this.entradas.get(imagem)
    if (entrada !== undefined && !entrada.retirada) this.aberta?.coladas.add(entrada)
  }

  private pedir(chave: ChaveDoMovel): Entrada {
    const texto = textoDaChave(chave)
    const entrada = this.cache.get(texto) ?? this.comecar(texto, chave)
    this.tocar(entrada)
    if (this.aberta !== null) this.aberta.pedidas.add(entrada)
    else entrada.avulsa = true
    return entrada
  }

  /** Usada agora: vai para o fim da fila do LRU. */
  private tocar(entrada: Entrada): void {
    this.cache.delete(entrada.chave)
    this.cache.set(entrada.chave, entrada)
  }

  private comecar(texto: string, chave: ChaveDoMovel): Entrada {
    if (preparoDaCena(chave.desenho) !== null || !this.cabeMontar()) return this.comecarDepois(texto, chave)
    const cena = cenaDaChave(chave)
    const imagem = imagemDaCena(chave, cena)
    const entrada: Entrada = {
      chave: texto,
      textura: imagem.ladrilhos[0].textura,
      ladrilhos: imagem.ladrilhos,
      limites: imagem.limites,
      S: imagem.S,
      ...this.pegadaDaChave(chave),
      bytes: imagem.bytes,
      bytesDeTrabalho: imagem.bytesDeTrabalho,
      pintar: () => pintarLadrilhosEmPassos(cena, imagem.S, imagem.ladrilhos),
      ...NA_FILA,
    }
    return this.registrar(texto, entrada)
  }

  /** O que a imagem guarda da chave: a pegada, o nível e o giro pintado. */
  private pegadaDaChave(chave: ChaveDoMovel): Pick<Entrada, 'casasW' | 'casasH' | 'nivel' | 'giroPintado' | 'trocaEixos'> {
    return {
      casasW: chave.desenho.casasW,
      casasH: chave.desenho.casasH,
      nivel: chave.nivel,
      giroPintado: chave.desenho.giro ?? 0,
      // Quarto ímpar pintado: o x da imagem corre na altura do objeto (o mesmo do Desenhado).
      trocaEixos: ((chave.desenho.giro ?? 0) / 90) % 2 === 1,
    }
  }

  /**
   * A cena com PREPARO (a montanha), ou a que não coube no quadro: a entrada entra na fila sem imagem (nenhum ladrilho, nenhum byte) e os passos
   * dela são o preparo, a cena montada com o que ele guardou e a pintura. Assim o pedido (a passada de desenho, ao
   * abrir o mapa ou ao pôr a peça) não monta relevo nenhum, e a conta cara anda nas fatias de 8 ms da fila.
   */
  private comecarDepois(texto: string, chave: ChaveDoMovel): Entrada {
    const S = escalaDoNivel(chave.nivel)
    const ladoPrevisto = (casas: number): number => Math.min(LADO_MAXIMO_DA_IMAGEM, Math.ceil(casas * G * S))
    const entrada: Entrada = {
      chave: texto,
      textura: Texture.EMPTY,
      ladrilhos: [],
      limites: { x0: 0, y0: 0, W: 0, H: 0 },
      S,
      ...this.pegadaDaChave(chave),
      bytes: 0,
      bytesDeTrabalho: 0,
      pixelsPrevistos: ladoPrevisto(chave.desenho.casasW) * ladoPrevisto(chave.desenho.casasH),
      pintar: () => this.prepararEPintar(entrada, chave),
      ...NA_FILA,
    }
    return this.registrar(texto, entrada)
  }

  /** Os passos da cena adiada: o preparo, a imagem (as contas de bytes passam a valer) e a pintura. */
  private *prepararEPintar(entrada: Entrada, chave: ChaveDoMovel): Generator<void, void, void> {
    yield* preparoDaCena(chave.desenho) ?? []
    const cena = cenaDaChave(chave)
    const imagem = imagemDaCena(chave, cena)
    // A fila só anda com a entrada em pintura (o buffer de trabalho já conta): troca o zero pelo de verdade.
    this.bytesNoCache += imagem.bytes - entrada.bytes
    if (entrada.emPintura) this.bytesNoCache += imagem.bytesDeTrabalho - entrada.bytesDeTrabalho
    entrada.textura = imagem.ladrilhos[0].textura
    entrada.ladrilhos = imagem.ladrilhos
    entrada.limites = imagem.limites
    entrada.S = imagem.S
    entrada.bytes = imagem.bytes
    entrada.bytesDeTrabalho = imagem.bytesDeTrabalho
    entrada.pixelsPrevistos = undefined
    yield
    yield* pintarLadrilhosEmPassos(cena, imagem.S, imagem.ladrilhos)
  }

  private registrar(texto: string, entrada: Entrada): Entrada {
    this.geradas += 1
    this.entradas.set(entrada, entrada)
    this.cache.set(texto, entrada)
    this.bytesNoCache += entrada.bytes
    // Dentro de uma passada a poda espera a fatia (`bombear`): ver o cabeçalho.
    if (this.aberta === null) this.podar(entrada)
    this.fila.push(entrada)
    this.agendarBomba()
    return entrada
  }

  /**
   * Em uso agora: algum dono a pediu ou a cola desde a última passada dele, ou
   * a passada aberta já a pediu ou colou. A só colada é a de outro nível no
   * lugar da pedida, enquanto ela não fica pronta.
   */
  private emUso(e: Entrada): boolean {
    if (e.pedidos > 0 || e.colagens > 0) return true
    return this.aberta !== null && (this.aberta.pedidas.has(e) || this.aberta.coladas.has(e))
  }

  /**
   * Tira as mais antigas até caber no teto. Fica a que acabou de entrar
   * (`poupar`, mesmo sozinha acima dele), a que está sendo pintada e a que
   * está em uso; sai a pronta (ou a que nem começou e ninguém pede). Sem
   * `poupar` (na fatia da fila) só sai a pronta: das outras a fila cuida.
   */
  private podar(poupar: Entrada | null): void {
    if (this.bytesNoCache <= this.tetoDeBytes) return
    for (const e of [...this.cache.values()]) {
      if (this.bytesNoCache <= this.tetoDeBytes) return
      if (e === poupar || e.emPintura || this.emUso(e) || (poupar === null && !e.pronta)) continue
      this.retirar(e)
    }
  }

  private retirar(e: Entrada): void {
    if (e.retirada) return
    e.retirada = true
    this.cache.delete(e.chave)
    this.bytesNoCache -= e.bytes
    if (e.emPintura) {
      e.emPintura = false
      this.bytesNoCache -= e.bytesDeTrabalho
    }
    this.destruidas += 1
    for (const t of texturasDe(e)) t.destroy(true)
  }

  private agendarBomba(): void {
    if (this.bombaAgendada) return
    this.bombaAgendada = true
    this.agendar(() => this.bombear())
  }

  /** Ninguém quer mais: nenhum dono a pediu na última passada (e não foi pedida avulsa). */
  private abandonada(e: Entrada): boolean {
    return !e.avulsa && !this.emUso(e)
  }

  /** Com seis naves na cena, as três viradas de reserva da primeira passavam na frente do que as outras cinco deviam estar mostrando. */
  private comPressaNaFrente(): void {
    if (this.fila[0]?.semPressa !== true || this.fila[0].emPintura) return
    const comPressa = this.fila.findIndex((e) => !e.semPressa)
    if (comPressa > 0) this.fila.unshift(...this.fila.splice(comPressa, 1))
  }

  /**
   * Uma fatia: poda o que os donos largaram e anda as imagens da fila, uma
   * linha por vez, até passar de `fatiaMs` (ao menos uma linha por fatia, para
   * a fila sempre andar). Pula a que saiu do cache e a que nenhum dono pediu na
   * última passada; no fim chama para se repintar os donos que pediram as que
   * ficaram prontas. Nada do que lança aqui para a fila nem os outros donos.
   */
  private bombear(): void {
    this.comPressaNaFrente()
    this.bombaAgendada = false
    this.podar(null)
    const inicio = this.agora()
    let primeira = true
    const aRepintar = new Set<Dono>()
    while (this.fila.length > 0) {
      if (!primeira && this.agora() - inicio >= this.fatiaMs) break
      primeira = false
      const entrada = this.fila[0]
      if (entrada.retirada || this.abandonada(entrada)) {
        this.fila.shift()
        if (!entrada.retirada) {
          this.puladas += 1
          this.retirar(entrada)
        }
        continue
      }
      if (!entrada.emPintura) {
        entrada.emPintura = true
        this.bytesNoCache += entrada.bytesDeTrabalho
      }
      try {
        const passos = (entrada.passos ??= entrada.pintar())
        let passo = passos.next()
        while (passo.done !== true && this.agora() - inicio < this.fatiaMs) passo = passos.next()
        if (passo.done !== true) break
      } catch (erro) {
        this.falhou(entrada, erro)
        continue
      }
      this.fila.shift()
      entrada.emPintura = false
      this.bytesNoCache -= entrada.bytesDeTrabalho
      entrada.pronta = true
      entrada.passos = null
      // Solta a cena montada, que a pintura guardava: a imagem pronta não precisa mais dela.
      entrada.pintar = nadaAPintar
      this.prontas += 1
      for (const t of texturasDe(entrada)) t.source.update()
      for (const dono of this.donos.values()) if (dono.pedidas.has(entrada)) aRepintar.add(dono)
    }
    if (this.fila.length > 0) this.agendarBomba()
    for (const dono of aRepintar) {
      try {
        dono.repintar()
      } catch (erro) {
        console.error('[móveis] o objeto não se repintou com a imagem pronta', erro)
      }
    }
  }

  /**
   * A pintura da primeira da fila lançou (sem memória para o buffer, desenho com defeito): ela sai da frente das
   * outras, devolve o que alocou e volta à fila mais tarde, cada vez mais espaçado. Enquanto espera, continua no
   * cache: o dono que a pede de novo não a recomeça.
   */
  private falhou(entrada: Entrada, erro: unknown): void {
    console.error(`[móveis] a imagem ${entrada.chave} falhou; as outras seguem e ela será tentada de novo`, erro)
    this.fila.shift()
    entrada.emPintura = false
    this.bytesNoCache -= entrada.bytesDeTrabalho
    entrada.passos = null
    for (const t of texturasDe(entrada)) t.source.resource = SEM_PIXELS
    const ms = Math.min(ESPERA_DA_FALHA_MAXIMA_MS, ESPERA_DA_FALHA_MS * ESPERA_DA_FALHA_VEZES ** entrada.falhas)
    entrada.falhas += 1
    this.esperar(() => {
      if (entrada.retirada) return
      this.fila.push(entrada)
      this.agendarBomba()
    }, ms)
  }
}

let padrao: RasterDosMoveis | null = null

/** O raster da sessão (criado na primeira imagem pedida). */
export function rasterDosMoveis(): RasterDosMoveis {
  padrao ??= new RasterDosMoveis({ cabeMontar: cabeOutroDesenho })
  return padrao
}

/** Troca o raster da sessão num teste (fila controlada, teto pequeno); `null` volta ao padrão. */
export function trocarRasterNoTeste(raster: RasterDosMoveis | null): void {
  padrao = raster
}

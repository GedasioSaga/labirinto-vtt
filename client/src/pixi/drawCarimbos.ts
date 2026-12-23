import { CanvasSource, Container, ImageSource, Sprite, Texture } from 'pixi.js'
import type { Carimbo, CarimboImportado, MapData } from '../types/map'
import { ehTipoImportado, imagemNoGiro, mesmosCarimbos, radianosDoImportado, varianteDoGiro } from '../lib/carimbos'
import { rotationDelta } from '../lib/roomRotation'
import { andarDoCarimbo } from '../regras/carimbosDeCima'
import { unidadeDoRelevo } from '../lib/relevo'
import { desenhadoLigado } from '../lib/estiloDoMapa'
import { assinarPeriodoDaSombra, forcaDaSombraAgora } from '../lib/sombra'
import { assinarCarimbos, carimboDoCatalogo } from '../carimbos/catalogo'
import { ALFA_DA_SOMBRA, assarDesenho, assarImagem, matrizDaSombra, QUADRO_DA_SOMBRA, type ArteEmTela, type QuadroDaArte } from '../carimbos/arte'
import {
  ALFA_DA_SOMBRA_DESENHADA,
  assinarCarimbosDesenhados,
  ehCarimboDesenhado,
  formaDoGiro,
  pedirCarimboDesenhado,
  quadroDoCorpo,
  silhuetaDaForma,
  type CarimboCarregado,
} from '../texturas/desenhado/carimbos'
import { createBrilhoDosCarimbos, type BrilhoNoPalco } from './brilhoDosCarimbos'
import type { MovimentoDasChamas } from './chamasDasFogueiras'

/**
 * CARIMBOS no palco (`lib/carimbos.ts`): os objetos que o mestre soltou,
 * acima do chão, das texturas, do relevo, da borda das regiões e dos
 * caminhos, e ABAIXO de paredes, nomes, pinos e fichas — tudo o que se lê
 * continua por cima.
 *
 * Três camadas, de baixo para cima, como no protótipo Diorama:
 * 1. o CHÃO: os objetos rentes ao chão (a poça), que as sombras cobrem;
 * 2. as SOMBRAS: todas numa camada só, pintada em pedaços (`LADO_DO_PEDACO`
 *    px do protótipo do relevo) com a silhueta opaca de cada sombra e posta
 *    no palco com a transparência uma vez só — duas sombras que se cruzam não
 *    escurecem duas vezes, e o palco desenha meia dúzia de imagens, não mil;
 * 3. os CORPOS: um sprite por objeto, todos da mesma textura por desenho (o
 *    Pixi os junta num lote), de trás (norte) para a frente (sul);
 * 4. o BRILHO (14/11/2026): a parte que acende do carimbo que tem `brilho` (a
 *    brasa da rocha vulcânica), somada por cima dos corpos e pulsando
 *    (`pixi/brilhoDosCarimbos.ts`).
 *
 * NADA é redesenhado por quadro: os sprites e os pedaços mudam só quando os
 * objetos mudam, e só o pedaço que mudou é pintado de novo. Troca de cena
 * solta tudo da anterior na hora.
 *
 * DESENHADO (CONTRATO.md 9.4, `texturas/desenhado/carimbos.ts`): no mapa
 * Desenhado os 12 carimbos do pacote trocam o assado de hoje pelas imagens do
 * pacote, nas mesmas três camadas. A imagem nunca gira: o giro escolhe a
 * forma, e o espelho diagonal é a imagem transposta no sprite (sem textura a
 * mais). A sombra é a silhueta do mesmo desenho, com o quadro dela. Enquanto a
 * imagem não chega (ou se não vier) o objeto sai no Atual; quando chega, as
 * artes do Atual daquele tipo saem da placa (o Desenhado troca, não soma).
 *
 * VISTO DE CIMA (22/12/2026, item 16; `carimbos/pintados/`): a peça é pintada fora da thread da página e chega depois,
 * primeiro um esboço em poucos texels, para a cena aparecer inteira logo, e em seguida a arte cheia no lugar dele. As que
 * chegam juntas entram num redesenho só. A copa cobre o que está embaixo dela, ao norte ou ao sul (`andarDoCarimbo`).
 * Na peça de linha (o cordão de hera) o sprite gira no que falta do rumo pintado até o giro dela (`imagemNoGiro`).
 */

/** Lado do desenho de cada objeto, em texels: nítido de perto no editor (o celular passa menos). */
export const LADO_DA_ARTE = 256
/** Lado do pedaço de sombra, em px do protótipo do relevo (`unidadeDoRelevo`): um mapa inteiro dá uns 5 × 4. */
const LADO_DO_PEDACO = 256
/**
 * Resolução do pedaço de sombra, em texels (2 por px do protótipo; lado em
 * potência de 2, para o mipmap valer em qualquer placa): a sombra é macia. No
 * pior caso medido (2.000 objetos espalhados pelo mapa inteiro, 39 pedaços),
 * 512² dá ~39 MB de placa — por isso o celular usa a metade do lado (~10 MB).
 */
export const TEXELS_DO_PEDACO = 512
/** Num mapa pequeno, o pedaço nunca fica menor que umas células (senão viram centenas). */
const PEDACO_MINIMO_EM_CELULAS = 8
/** O objeto que a borracha vai tirar fica assim, enquanto o mestre ainda não soltou. */
const ALFA_DE_QUEM_SAI = 0.28
/** O corpo do carimbo que virou copa: só para não sumir de vez na clareira. */
const ALFA_DO_CORPO_SOB_A_COPA = 0.22
/** As artes que chegam a menos disto da anterior esperam e entram juntas: a mata que abre não redesenha uma a uma. */
const ESPERA_DO_LOTE_MS = 80
/** Na prévia a ordem é um número só: o andar pesa mais que qualquer `y` do mapa. */
const PESO_DO_ANDAR = 1e7

export interface ArteNoPalco {
  corpo: Texture
  quadro: QuadroDaArte
  /** A silhueta da sombra (`carimbos/arte.ts`), ou `null` no objeto do chão. */
  sombra: CanvasImageSource | null
  /** O quadro da silhueta, em unidades a partir do pé; ausente = `QUADRO_DA_SOMBRA` (o Atual). */
  quadroDaSombra?: { esquerda: number; topo: number; largura: number; altura: number }
  chao: boolean
  /** A imagem vai transposta, (u, v) -> (v, u): o espelho diagonal do Desenhado (CONTRATO 9.4). */
  transposta?: boolean
  /** A parte que acende (`DefinicaoDeCarimbo.brilho`), no mesmo quadro e lado do corpo; ausente = nada acende. */
  brilho?: Texture
  /** O rumo (graus) em que a imagem foi pintada: o sprite gira no que falta até o giro do objeto. Ausente = não gira. */
  rumo?: number
}

export interface EntradaDosCarimbos {
  /** Id da cena (`MapData.id`): cena nova solta os objetos da anterior na hora. */
  cena: string
  mapa: Pick<MapData, 'width' | 'height' | 'grid'>
  /** Os objetos que ESTA tela recebeu (no jogador, os do recorte dele). */
  carimbos: readonly Carimbo[] | undefined
  importados: readonly CarimboImportado[] | undefined
  /** `false` = sem a camada de sombras (o modo leve do jogador: os objetos ficam, a memória dos pedaços sai). */
  sombras?: boolean
  /**
   * COPAS (22/12/2026, item 20): destes ficam a sombra e um corpo fraco (`ALFA_DO_CORPO_SOB_A_COPA`), porque a copa
   * cheia é desenhada lá em cima: o tronco segue legível na clareira. Ausente = nenhum.
   */
  fantasmas?: ReadonlySet<string>
}

export interface MedidaDosCarimbos {
  ms: number
  objetos: number
  pedacos: number
}

export interface OpcoesDosCarimbos {
  /** Lado em texels do desenho de cada objeto. */
  ladoDaArte?: number
  /** Resolução do pedaço de sombra. */
  texelsDoPedaco?: number
  aoDesenhar?: (medida: MedidaDosCarimbos) => void
  /** Avisado quando a camada passa a ter algo (ou nada): o jogador esconde junto o contêiner com a máscara do conhecido. */
  aoMudarVisibilidade?: (visivel: boolean) => void
  /** Os testes trocam a arte (não há canvas no jsdom). `null` = o objeto não sai. */
  assar?: AssarCarimbo
  /** Os testes trocam a pintura do pedaço de sombra. */
  pintarPedaco?: (pedaco: PedacoDeSombra) => Texture | null
  /** O relógio do brilho que pulsa (`brilhoDosCarimbos.ts`), o mesmo das chamas. Ausente = o brilho fica parado. */
  movimento?: MovimentoDasChamas
}

/** A arte na hora, ou depois (Promise). Na que vem depois, `aoEsbocar` pode entregar antes a mesma arte em poucos texels. */
export type AssarCarimbo = (
  tipo: string,
  variante: number,
  importado: CarimboImportado | undefined,
  aoEsbocar: (esboco: ArteNoPalco) => void,
) => ArteNoPalco | null | Promise<ArteNoPalco | null>

/**
 * O giro de uma sombra no mundo: `rad` em volta do ponto (`px`, `py`). Só o
 * importado tem — a imagem dele gira de verdade (`posicionar`).
 */
export interface GiroDaSombra {
  rad: number
  px: number
  py: number
}

/** Uma sombra a pintar: a silhueta na caixa SEM giro e, no importado girado, o giro dela. */
export interface SombraNoPedaco {
  silhueta: CanvasImageSource
  x: number
  y: number
  largura: number
  altura: number
  giro?: GiroDaSombra
}

/** Um pedaço da camada de sombras: a caixa no mundo e as sombras que caem nele. */
export interface PedacoDeSombra {
  x: number
  y: number
  lado: number
  texels: number
  sombras: SombraNoPedaco[]
  /** A textura que este pedaço já tinha: a pintura padrão repinta a tela dela no lugar, sem alocar outra. */
  textura?: Texture
}

export interface CarimbosRenderer {
  readonly camada: Container
  atualizar: (entrada: EntradaDosCarimbos | null) => void
  /**
   * PRÉVIA do gesto, por cima de tudo da camada: os objetos que o spray vai
   * soltar (já com o desenho e a sombra deles) e os que a borracha vai tirar
   * (apagados), antes de o mestre soltar o botão.
   */
  mostrarPrevia: (novos: readonly Carimbo[], apagando: ReadonlySet<string>, importados: readonly CarimboImportado[] | undefined) => void
  limparPrevia: () => void
  destruir: () => void
}

/** Lado do pedaço no mundo. */
export function ladoDoPedacoNoMundo(mapa: Pick<MapData, 'width' | 'height' | 'grid'>): number {
  return Math.max(LADO_DO_PEDACO * unidadeDoRelevo(mapa), PEDACO_MINIMO_EM_CELULAS * mapa.grid)
}

function texturaDaTela(tela: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
}

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolver) => {
    const img = new Image()
    img.onload = () => resolver(img)
    img.onerror = () => resolver(null)
    img.src = src
  })
}

function paraOPalco(arte: ArteEmTela): ArteNoPalco {
  return { corpo: texturaDaTela(arte.corpo), quadro: arte.quadro, sombra: arte.sombra, chao: arte.chao }
}

/** A arte de verdade: do catálogo (na hora; o visto de cima, depois) ou da imagem importada (depois que ela abre). */
function assarPadrao(lado: number): AssarCarimbo {
  return (tipo, variante, importado, aoEsbocar) => {
    const seHouver = (arte: ArteEmTela | null): ArteNoPalco | null => (arte === null ? null : paraOPalco(arte))
    if (importado !== undefined) {
      return carregarImagem(importado.imagem).then((img) => (img === null ? null : seHouver(assarImagem(img, img.naturalWidth, img.naturalHeight, lado))))
    }
    const definicao = carimboDoCatalogo(tipo)
    if (definicao === null) return null
    // A peça de várias casas pede mais texels; o celular, que pede menos de tudo, leva a mesma proporção.
    const ladoDele = Math.round((lado * (definicao.ladoDaArte ?? LADO_DA_ARTE)) / LADO_DA_ARTE)
    if ('pintar' in definicao) return definicao.pintar(variante, ladoDele, (esboco) => aoEsbocar(paraOPalco(esboco))).then(seHouver)
    const giro = (variante * Math.PI) / 4
    const arte = seHouver(assarDesenho(definicao.desenhar, definicao.sombra, giro, variante, ladoDele, definicao.quadro))
    if (arte === null || definicao.brilho === undefined) return arte
    // O brilho numa tela transparente própria, no mesmo quadro (o desenho dele apaga o que o corpo da frente cobre).
    const brilho = assarDesenho(definicao.brilho, 'nenhuma', giro, variante, ladoDele, definicao.quadro)
    return brilho === null ? arte : { ...arte, brilho: texturaDaTela(brilho.corpo) }
  }
}

/** A pintura padrão do pedaço: as silhuetas numa tela opaca, na resolução do pedaço. */
function pintarPedacoPadrao(pedaco: PedacoDeSombra): Texture | null {
  const anterior = pedaco.textura?.source.resource
  const tela = anterior instanceof HTMLCanvasElement && anterior.width === pedaco.texels ? anterior : document.createElement('canvas')
  tela.width = pedaco.texels
  tela.height = pedaco.texels
  const g = tela.getContext('2d')
  if (g === null) return null
  g.clearRect(0, 0, pedaco.texels, pedaco.texels)
  const k = pedaco.texels / pedaco.lado
  for (const s of pedaco.sombras) {
    if (s.giro === undefined) {
      g.drawImage(s.silhueta, (s.x - pedaco.x) * k, (s.y - pedaco.y) * k, s.largura * k, s.altura * k)
      continue
    }
    // A silhueta do importado girado: gira em volta do meio da sombra, como o corpo em volta do dele.
    g.save()
    g.translate((s.giro.px - pedaco.x) * k, (s.giro.py - pedaco.y) * k)
    g.rotate(s.giro.rad)
    g.drawImage(s.silhueta, (s.x - s.giro.px) * k, (s.y - s.giro.py) * k, s.largura * k, s.altura * k)
    g.restore()
  }
  if (pedaco.textura !== undefined && tela === anterior) {
    // A mesma tela: só sobe os pixels novos para a placa de vídeo.
    pedaco.textura.source.update()
    return pedaco.textura
  }
  return texturaDaTela(tela)
}

/** A arte guardada: pronta (ou o esboço dela), assando (a imagem importada abrindo, o visto de cima na fila) ou sem jeito (`null`). */
type Guardada = ArteNoPalco | null | 'assando'

const noRumo = (arte: ArteNoPalco | null, rumo: number | undefined): ArteNoPalco | null => (arte === null || rumo === undefined ? arte : { ...arte, rumo })

/** O objeto da prévia não andou, não girou nem mudou de tamanho desde o passo anterior: o sprite dele fica. */
const noMesmoLugar = (a: Carimbo, b: Carimbo): boolean =>
  a.tipo === b.tipo && a.x === b.x && a.y === b.y && a.giro === b.giro && a.tamanho === b.tamanho

/** Quanto o sprite gira, em radianos, para a imagem pintada no rumo da arte chegar ao giro do objeto. */
const radianosQueFaltam = (c: Carimbo, { rumo }: ArteNoPalco): number => (rumo === undefined ? 0 : (rotationDelta(rumo, c.giro) * Math.PI) / 180)

interface PedacoNoPalco {
  sprite: Sprite
  assinatura: string
}

function mesmosIds(a: ReadonlySet<string> | undefined, b: ReadonlySet<string> | undefined): boolean {
  if (a === b) return true
  return a !== undefined && b !== undefined && a.size === b.size && [...a].every((id) => b.has(id))
}

export function createCarimbosRenderer(opcoes: OpcoesDosCarimbos = {}): CarimbosRenderer {
  const camada = new Container()
  camada.eventMode = 'none'
  camada.label = 'carimbos'
  const chao = new Container()
  chao.label = 'carimbos-chao'
  const sombras = new Container()
  sombras.label = 'carimbos-sombras'
  // A força da sombra única no período da tela (`lib/sombra.ts`): mais fraca à tarde e à noite.
  const aplicarForcaDaSombra = () => {
    sombras.alpha = forcaDaSombraAgora(desenhadoAgora ? ALFA_DA_SOMBRA_DESENHADA : ALFA_DA_SOMBRA)
  }
  sombras.alpha = forcaDaSombraAgora(ALFA_DA_SOMBRA)
  sombras.once('destroyed', assinarPeriodoDaSombra(aplicarForcaDaSombra))
  const corpos = new Container()
  corpos.label = 'carimbos-corpos'
  const rascunho = new Container()
  rascunho.label = 'carimbos-rascunho'
  const rascunhoSombras = new Container()
  const rascunhoCorpos = new Container()
  rascunhoCorpos.sortableChildren = true
  rascunho.addChild(rascunhoSombras, rascunhoCorpos)
  // A prévia muda a cada passo do spray: num grupo próprio, mexer nela não
  // obriga o Pixi a refazer os lotes do mapa inteiro (como o rascunho do editor).
  rascunho.enableRenderGroup()
  // O brilho logo acima dos corpos: soma por cima do desenho de cada um.
  const brilho = createBrilhoDosCarimbos({ movimento: opcoes.movimento })
  camada.addChild(chao, sombras, corpos, brilho.camada, rascunho)

  const ladoDaArte = opcoes.ladoDaArte ?? LADO_DA_ARTE
  const texelsDoPedaco = opcoes.texelsDoPedaco ?? TEXELS_DO_PEDACO
  const assar = opcoes.assar ?? assarPadrao(ladoDaArte)
  const pintarPedaco = opcoes.pintarPedaco ?? pintarPedacoPadrao

  /** Artes por `tipo#variante` (o importado tem uma só, variante 0). */
  const artes = new Map<string, Guardada>()
  /**
   * Muda quando uma arte fica pronta ou o catálogo muda: o mesmo mapa é
   * desenhado de novo. NÃO entra na assinatura do pedaço de sombra — senão
   * qualquer arte nova repintaria o mapa inteiro de sombras.
   */
  let versaoDasArtes = 0
  /**
   * Identidade de cada arte, para a assinatura do pedaço: a arte refeita (o
   * pacote trocou o desenho) ganha número novo, e só os pedaços com objeto
   * dela são repintados. WeakMap: a arte que sai do cache leva o número junto.
   */
  const idDaArte = new WeakMap<ArteNoPalco, number>()
  let proximoIdDaArte = 0
  /** Texturas da silhueta para a prévia (a camada de sombras usa a tela direto). */
  const sombrasDaPrevia = new Map<ArteNoPalco, Texture>()
  const objetos = new Map<string, Sprite>()
  const pedacos = new Map<string, PedacoNoPalco>()
  const previa = new Map<string, { carimbo: Carimbo; arte: ArteNoPalco; corpo: Sprite; sombra: Sprite | null }>()
  /** O que a prévia em curso mostra: a arte que chega no meio do gesto a refaz. */
  let gesto: { novos: readonly Carimbo[]; importados: readonly CarimboImportado[] | undefined } | null = null
  let apagandoAgora: ReadonlySet<string> = new Set()
  /** Quem está saindo num traço da borracha vence a copa. */
  const alfaDoCorpo = (id: string): number => {
    if (apagandoAgora.has(id)) return ALFA_DE_QUEM_SAI
    return desenhada?.entrada.fantasmas?.has(id) === true ? ALFA_DO_CORPO_SOB_A_COPA : 1
  }
  let destruido = false
  let visivel = false
  let ultima: EntradaDosCarimbos | null = null
  /** O redesenho marcado para o lote de artes que está chegando, e quando saiu o último. */
  let lote: ReturnType<typeof setTimeout> | null = null
  let ultimoLote = -Infinity
  let desenhada: { entrada: EntradaDosCarimbos; versao: number; desenhado: boolean } | null = null
  /** Texturas que saíram do cache (pacote novo) e ainda podem estar em sprites: soltas no próximo desenho. */
  const aposentadas: Texture[] = []
  /**
   * Texturas (sombras e corpos) de artes aposentadas que a prévia de um traço EM CURSO ainda mostra:
   * destruir agora derrubaria o laço de render (o sprite lê a textura a cada
   * quadro). Saem quando a prévia acaba (`limparPrevia`).
   */
  const sombrasPresasNaPrevia: Texture[] = []
  /** DESENHADO: a textura de cada arquivo (`tipo#arquivo`), a mesma para a forma com e sem espelho. */
  const texturasDesenhadas = new Map<string, Texture>()
  /** DESENHADO: a arte de cada forma (`tipo#arquivo`, mais `#t` quando transposta). */
  const artesDesenhadas = new Map<string, ArteNoPalco>()
  /** DESENHADO: de que carga saíram as artes de cada tipo (o carregador pode soltar e baixar de novo). */
  const cargaDoTipo = new Map<string, CarimboCarregado>()
  /** A cena e o estilo do último desenho (a prévia pede as artes no meio do traço). */
  let cenaAtual = ''
  let desenhadoAgora = false
  /** O corpo e o brilho da arte saem da placa no próximo desenho (algum sprite ainda pode usá-los agora). */
  function aposentarTexturas(arte: ArteNoPalco): void {
    aposentadas.push(arte.corpo)
    if (arte.brilho !== undefined) aposentadas.push(arte.brilho)
  }
  function aposentarSombraDaPrevia(arte: ArteNoPalco): void {
    const textura = sombrasDaPrevia.get(arte)
    if (textura === undefined) return
    sombrasDaPrevia.delete(arte)
    const emUso = [...previa.values()].some((item) => item.sombra?.texture === textura)
    if (emUso) sombrasPresasNaPrevia.push(textura)
    else textura.destroy(true)
  }

  const pararDeOuvir = assinarCarimbos(() => {
    // Os do pacote saem do cache (o desenho pode ter mudado); os embutidos ficam.
    for (const [chave, guardada] of [...artes]) {
      const tipo = chave.slice(0, chave.lastIndexOf('#'))
      if (ehTipoImportado(tipo) || carimboDoCatalogo(tipo)?.origem === 'embutido') continue
      if (guardada !== null && guardada !== 'assando') {
        aposentarTexturas(guardada)
        // Sem isto a silhueta da arte velha ficava na memória de vídeo até o palco morrer.
        aposentarSombraDaPrevia(guardada)
      }
      artes.delete(chave)
    }
    versaoDasArtes += 1
    if (ultima !== null) atualizar(ultima)
  })
  // DESENHADO: a imagem de um tipo chegou; quem saiu no Atual no lugar dele repinta.
  const pararDeOuvirODesenhado = assinarCarimbosDesenhados(() => {
    versaoDasArtes += 1
    if (ultima !== null) atualizar(ultima)
  })

  /** As artes do Atual deste tipo saem da placa: o Desenhado dele chegou (troca, não soma). */
  function aposentarAtualDe(tipo: string): void {
    for (let v = 0; v < 8; v += 1) {
      const chave = `${tipo}#${v}`
      const guardada = artes.get(chave)
      if (guardada === undefined || guardada === 'assando') continue
      if (guardada !== null) {
        aposentarTexturas(guardada)
        aposentarSombraDaPrevia(guardada)
      }
      artes.delete(chave)
    }
  }

  /** As artes do Desenhado saem (do tipo dado, ou todas): estilo trocado, ou carga nova do tipo. */
  function aposentarDesenhado(tipo?: string): void {
    const doTipo = (chave: string) => tipo === undefined || chave.slice(0, chave.indexOf('#')) === tipo
    for (const [chave, arte] of [...artesDesenhadas]) {
      if (!doTipo(chave)) continue
      aposentarSombraDaPrevia(arte)
      artesDesenhadas.delete(chave)
    }
    for (const [chave, textura] of [...texturasDesenhadas]) {
      if (!doTipo(chave)) continue
      aposentadas.push(textura)
      texturasDesenhadas.delete(chave)
    }
    if (tipo === undefined) cargaDoTipo.clear()
    else cargaDoTipo.delete(tipo)
  }

  /**
   * A arte Desenhada do objeto (CONTRATO 9.4), ou `null` (cena fora do
   * Desenhado, tipo sem desenho no pacote, imagem ainda chegando): aí sai o Atual.
   */
  function arteDesenhada(tipo: string, giro: number): ArteNoPalco | null {
    if (!desenhadoAgora || !ehCarimboDesenhado(tipo)) return null
    const carga = pedirCarimboDesenhado(tipo, cenaAtual)
    if (carga === null) return null
    if (cargaDoTipo.get(tipo) !== carga) {
      aposentarDesenhado(tipo)
      cargaDoTipo.set(tipo, carga)
    }
    const t = carga.textura
    const forma = formaDoGiro(varianteDoGiro(giro), t.variacoes, t.espelho)
    const chaveDaTextura = `${tipo}#${forma.arquivo}`
    const chave = forma.espelho ? `${chaveDaTextura}#t` : chaveDaTextura
    const pronta = artesDesenhadas.get(chave)
    if (pronta !== undefined) return pronta
    const imagem = carga.imagens.at(forma.arquivo)
    if (imagem === undefined) return null
    let corpo = texturasDesenhadas.get(chaveDaTextura)
    if (corpo === undefined) {
      // Mipmap ligado (CONTRATO 9.4): de longe a imagem cai na cor média dela, sem cintilar.
      corpo = new Texture({ source: new ImageSource({ resource: imagem, autoGenerateMipmaps: true, scaleMode: 'linear' }) })
      texturasDesenhadas.set(chaveDaTextura, corpo)
    }
    const silhueta = t.sombra.jeito === 'nenhuma' ? null : silhuetaDaForma(carga, forma)
    const arte: ArteNoPalco = {
      corpo,
      quadro: quadroDoCorpo(t),
      sombra: silhueta === null ? null : silhueta.tela,
      quadroDaSombra: silhueta === null ? undefined : silhueta.quadro,
      chao: t.sombra.jeito === 'nenhuma',
      transposta: forma.espelho,
    }
    artesDesenhadas.set(chave, arte)
    aposentarAtualDe(tipo)
    return arte
  }

  function mudarVisibilidade(agora: boolean): void {
    if (agora === visivel) return
    visivel = agora
    opcoes.aoMudarVisibilidade?.(agora)
  }

  function arteDe(carimbo: Carimbo, importados: readonly CarimboImportado[] | undefined): ArteNoPalco | null {
    const { tipo } = carimbo
    const desenhada = arteDesenhada(tipo, carimbo.giro)
    if (desenhada !== null) return desenhada
    const importado = ehTipoImportado(tipo) ? importados?.find((c) => c.id === tipo) : undefined
    // Importado que não veio com o mapa (desfeito, de outra cena): não sai.
    if (ehTipoImportado(tipo) && importado === undefined) return null
    const { variante, rumo } = importado === undefined ? imagemNoGiro(carimbo) : { variante: 0, rumo: undefined }
    const chave = `${tipo}#${variante}`
    const guardada = artes.get(chave)
    if (guardada !== undefined) return guardada === 'assando' ? null : guardada
    const feita = assar(tipo, variante, importado, (esboco) => receberArte(chave, noRumo(esboco, rumo)))
    if (!(feita instanceof Promise)) {
      const pronta = noRumo(feita, rumo)
      artes.set(chave, pronta)
      return pronta
    }
    artes.set(chave, 'assando')
    void feita.then(
      (arte) => receberArte(chave, noRumo(arte, rumo)),
      () => receberArte(chave, null),
    )
    return null
  }

  /** A arte que chegou depois: a imagem que abriu, o esboço do visto de cima ou a arte inteira dele. */
  function receberArte(chave: string, arte: ArteNoPalco | null): void {
    if (destruido) {
      arte?.corpo.destroy(true)
      arte?.brilho?.destroy(true)
      return
    }
    const anterior = artes.get(chave)
    if (arte === null) {
      // Falhou: o esboço que já está na tela fica.
      if (anterior === 'assando') artes.set(chave, null)
      return
    }
    if (anterior !== undefined && anterior !== null && anterior !== 'assando') {
      // A silhueta do esboço vale para a arte inteira: com o número dele, nenhum pedaço de sombra é repintado.
      if (anterior.sombra === arte.sombra) idDaArte.set(arte, identidadeDaArte(anterior))
      aposentarTexturas(anterior)
      aposentarSombraDaPrevia(anterior)
    }
    artes.set(chave, arte)
    versaoDasArtes += 1
    marcarRedesenho()
  }

  /** A primeira arte aparece na hora; as que chegam coladas nela esperam o lote. */
  function marcarRedesenho(): void {
    if (lote !== null) return
    const falta = ultimoLote + ESPERA_DO_LOTE_MS - performance.now()
    if (falta <= 0) {
      redesenharComAsNovas()
      return
    }
    lote = setTimeout(() => {
      lote = null
      redesenharComAsNovas()
    }, falta)
  }

  function redesenharComAsNovas(): void {
    ultimoLote = performance.now()
    // A prévia primeiro: ela solta o esboço, e o desenho do mapa já pode tirá-lo da placa.
    if (gesto !== null) {
      esvaziarPrevia()
      mostrarPrevia(gesto.novos, apagandoAgora, gesto.importados)
    }
    if (ultima !== null) atualizar(ultima)
  }

  /**
   * O sprite no lugar do objeto: a base na âncora, o quadro na escala do
   * tamanho. TRANSPOSTA (o espelho diagonal do Desenhado): girar 90° com o y
   * invertido leva o texel (u, v) a (v, u); a âncora no texel (ancora.y,
   * ancora.x) põe o pé onde o contrato manda, (x + s·(v - ancora.x), y + s·(u - ancora.y)).
   */
  /** `textura`: a do corpo, ou a do brilho, que tem o mesmo quadro (o sprite do brilho fica em cima do corpo). */
  function posicionar(sprite: Sprite, c: Carimbo, arte: ArteNoPalco, textura: Texture = arte.corpo): void {
    if (sprite.texture !== textura) sprite.texture = textura
    const q = arte.quadro
    const transposta = arte.transposta === true
    const ancoraX = -q.esquerda / q.lado
    const ancoraY = -q.topo / q.lado
    sprite.anchor.set(transposta ? ancoraY : ancoraX, transposta ? ancoraX : ancoraY)
    sprite.position.set(c.x, c.y)
    const lado = q.lado * c.tamanho
    // A escala sempre posta inteira (o `width` do Pixi guarda o sinal de antes: a forma transposta deixaria o y invertido).
    sprite.scale.set(lado / textura.orig.width, (transposta ? -lado : lado) / textura.orig.height)
    // O IMPORTADO não tem oito desenhos: gira a imagem em volta do meio. De verdade só com o giro
    // livre (o mestre girou, alças de 16/11/2026); sem ele, a inclinação leve de antes.
    sprite.rotation = transposta ? Math.PI / 2 : ehTipoImportado(c.tipo) ? radianosDoImportado(c) : radianosQueFaltam(c, arte)
  }

  function caixaDaSombra(c: Carimbo, arte: ArteNoPalco): { x: number; y: number; largura: number; altura: number } {
    const q = arte.quadroDaSombra ?? QUADRO_DA_SOMBRA
    return { x: c.x + q.esquerda * c.tamanho, y: c.y + q.topo * c.tamanho, largura: q.largura * c.tamanho, altura: q.altura * c.tamanho }
  }

  /**
   * O giro da sombra do importado: a silhueta é o corpo empurrado pelo sol
   * (`matrizDaSombra('solta')`), então gira em volta do meio dela — o corpo
   * gira, e a sombra continua caindo para o mesmo lado. Sem giro livre, a
   * sombra reta de antes (a inclinação de uns graus nunca a girou): `undefined`.
   */
  function giroDaSombra(c: Carimbo): GiroDaSombra | undefined {
    if (!ehTipoImportado(c.tipo) || c.giroLivre !== true || c.giro === 0) return undefined
    const empurrao = matrizDaSombra('solta')
    return { rad: (c.giro * Math.PI) / 180, px: c.x + empurrao[4] * c.tamanho, py: c.y + empurrao[5] * c.tamanho }
  }

  /** A caixa que a sombra ocupa no mundo, já girada: é por ela que o pedaço sabe que a sombra cai nele. */
  function cercaDaSombra(caixa: { x: number; y: number; largura: number; altura: number }, giro: GiroDaSombra | undefined): typeof caixa {
    if (giro === undefined) return caixa
    const cos = Math.cos(giro.rad)
    const sin = Math.sin(giro.rad)
    const xs: number[] = []
    const ys: number[] = []
    for (const [x, y] of [[caixa.x, caixa.y], [caixa.x + caixa.largura, caixa.y], [caixa.x, caixa.y + caixa.altura], [caixa.x + caixa.largura, caixa.y + caixa.altura]]) {
      xs.push(giro.px + (x - giro.px) * cos - (y - giro.py) * sin)
      ys.push(giro.py + (x - giro.px) * sin + (y - giro.py) * cos)
    }
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    return { x: minX, y: minY, largura: Math.max(...xs) - minX, altura: Math.max(...ys) - minY }
  }

  function sombraNoPedaco(c: Carimbo, arte: ArteNoPalco, silhueta: CanvasImageSource): SombraNoPedaco {
    const giro = giroDaSombra(c)
    return giro === undefined ? { silhueta, ...caixaDaSombra(c, arte) } : { silhueta, ...caixaDaSombra(c, arte), giro }
  }

  function identidadeDaArte(arte: ArteNoPalco): number {
    const conhecida = idDaArte.get(arte)
    if (conhecida !== undefined) return conhecida
    proximoIdDaArte += 1
    idDaArte.set(arte, proximoIdDaArte)
    return proximoIdDaArte
  }

  function soltarPedaco(chave: string): void {
    const pedaco = pedacos.get(chave)
    if (pedaco === undefined) return
    pedaco.sprite.texture.destroy(true)
    pedaco.sprite.destroy()
    pedacos.delete(chave)
  }

  function limparTudo(): void {
    for (const sprite of objetos.values()) sprite.destroy()
    objetos.clear()
    brilho.sincronizar([])
    for (const chave of [...pedacos.keys()]) soltarPedaco(chave)
    limparPrevia()
    mudarVisibilidade(false)
  }

  /** Repinta só os pedaços cujas sombras mudaram. */
  function desenharSombras(lista: ReadonlyArray<{ c: Carimbo; arte: ArteNoPalco }>, mapa: EntradaDosCarimbos['mapa']): void {
    const lado = ladoDoPedacoNoMundo(mapa)
    const porPedaco = new Map<string, { ix: number; iy: number; itens: Array<{ c: Carimbo; arte: ArteNoPalco }> }>()
    for (const item of lista) {
      if (item.arte.sombra === null) continue
      const caixa = cercaDaSombra(caixaDaSombra(item.c, item.arte), giroDaSombra(item.c))
      for (let ix = Math.floor(caixa.x / lado); ix <= Math.floor((caixa.x + caixa.largura) / lado); ix++) {
        for (let iy = Math.floor(caixa.y / lado); iy <= Math.floor((caixa.y + caixa.altura) / lado); iy++) {
          const chave = `${ix},${iy}`
          const grupo = porPedaco.get(chave)
          if (grupo === undefined) porPedaco.set(chave, { ix, iy, itens: [item] })
          else grupo.itens.push(item)
        }
      }
    }
    for (const chave of [...pedacos.keys()]) if (!porPedaco.has(chave)) soltarPedaco(chave)
    for (const [chave, grupo] of porPedaco) {
      const assinatura = `${lado}|${grupo.itens.map(({ c, arte }) => `${c.id}:${c.tipo}:${c.x}:${c.y}:${c.tamanho}:${c.giro}${c.giroLivre === true ? 'L' : ''}:${identidadeDaArte(arte)}`).join(' ')}`
      const existente = pedacos.get(chave)
      if (existente?.assinatura === assinatura) continue
      const pedaco: PedacoDeSombra = {
        x: grupo.ix * lado,
        y: grupo.iy * lado,
        lado,
        texels: texelsDoPedaco,
        sombras: grupo.itens.flatMap(({ c, arte }) => (arte.sombra === null ? [] : [sombraNoPedaco(c, arte, arte.sombra)])),
        textura: existente?.sprite.texture,
      }
      const textura = pintarPedaco(pedaco)
      if (textura === null) continue
      if (existente !== undefined) {
        if (existente.sprite.texture !== textura) {
          existente.sprite.texture.destroy(true)
          existente.sprite.texture = textura
        }
        existente.assinatura = assinatura
      } else {
        const sprite = new Sprite(textura)
        sprite.label = `pedaco-${chave}`
        sombras.addChild(sprite)
        pedacos.set(chave, { sprite, assinatura })
      }
      const atual = pedacos.get(chave)
      if (atual === undefined) continue
      atual.sprite.position.set(pedaco.x, pedaco.y)
      atual.sprite.width = lado
      atual.sprite.height = lado
    }
  }

  function desenhar(entrada: EntradaDosCarimbos): void {
    const inicio = performance.now()
    cenaAtual = entrada.cena
    // Fora do Desenhado as imagens do pacote saem da placa (voltar a ele baixa do cache do carregador).
    if (!desenhadoAgora && texturasDesenhadas.size > 0) aposentarDesenhado()
    // Uma camada só para todas as sombras: no Desenhado, a transparência do contrato.
    aplicarForcaDaSombra()
    const lista = entrada.carimbos ?? []
    const prontos: Array<{ c: Carimbo; arte: ArteNoPalco }> = []
    for (const c of lista) {
      const arte = arteDe(c, entrada.importados)
      if (arte !== null) prontos.push({ c, arte })
    }
    const vivos = new Set(prontos.map(({ c }) => c.id))
    for (const [id, sprite] of [...objetos]) {
      if (vivos.has(id)) continue
      sprite.destroy()
      objetos.delete(id)
    }
    // De trás (norte) para a frente (sul): quem está mais embaixo cobre quem está atrás. A copa cobre os dois.
    const ordem = [...prontos].sort((a, b) => andarDoCarimbo(a.c.tipo) - andarDoCarimbo(b.c.tipo) || a.c.y - b.c.y || a.c.x - b.c.x)
    chao.removeChildren()
    corpos.removeChildren()
    for (const { c, arte } of ordem) {
      let sprite = objetos.get(c.id)
      if (sprite === undefined) {
        sprite = new Sprite(arte.corpo)
        objetos.set(c.id, sprite)
      }
      posicionar(sprite, c, arte)
      sprite.alpha = alfaDoCorpo(c.id)
      ;(arte.chao ? chao : corpos).addChild(sprite)
    }
    // O BRILHO dos que têm (antes de soltar as texturas aposentadas: o sprite do brilho troca para a nova aqui).
    const comBrilho: BrilhoNoPalco[] = []
    for (const { c, arte } of prontos) {
      const textura = arte.brilho
      if (textura !== undefined) comBrilho.push({ id: c.id, textura, posicionar: (sprite) => posicionar(sprite, c, arte, textura) })
    }
    brilho.sincronizar(comBrilho)
    brilho.esmaecer(apagandoAgora, ALFA_DE_QUEM_SAI)
    if (entrada.sombras === false) for (const chave of [...pedacos.keys()]) soltarPedaco(chave)
    else desenharSombras(prontos, entrada.mapa)
    // Nenhum sprite do mapa usa mais as texturas que o pacote novo (ou o Desenhado que
    // chegou) aposentou; a do objeto que a prévia de um traço em curso ainda mostra sai ao fim dele.
    const naPrevia = new Set([...previa.values()].map((item) => item.corpo.texture))
    for (const textura of aposentadas.splice(0)) {
      if (naPrevia.has(textura)) sombrasPresasNaPrevia.push(textura)
      else textura.destroy(true)
    }
    mudarVisibilidade(objetos.size > 0)
    opcoes.aoDesenhar?.({ ms: performance.now() - inicio, objetos: objetos.size, pedacos: pedacos.size })
  }

  function mesmaEntrada(a: EntradaDosCarimbos, b: EntradaDosCarimbos): boolean {
    if (a.cena !== b.cena || a.mapa.width !== b.mapa.width || a.mapa.height !== b.mapa.height || a.mapa.grid !== b.mapa.grid) return false
    if ((a.sombras ?? true) !== (b.sombras ?? true)) return false
    if (!mesmosCarimbos(a.carimbos, b.carimbos)) return false
    if (!mesmosIds(a.fantasmas, b.fantasmas)) return false
    const ia = a.importados ?? []
    const ib = b.importados ?? []
    return ia.length === ib.length && ia.every((c, i) => c === ib[i] || (c.id === ib[i].id && c.imagem === ib[i].imagem))
  }

  function atualizar(entrada: EntradaDosCarimbos | null): void {
    if (destruido) return
    ultima = entrada
    if (entrada === null || entrada.carimbos === undefined || entrada.carimbos.length === 0) {
      desenhada = null
      limparTudo()
      return
    }
    // O estilo é lido na hora (`lib/estiloDoMapa.ts`): trocar Atual por Desenhado repinta o mesmo mapa.
    desenhadoAgora = desenhadoLigado()
    if (desenhada !== null && desenhada.versao === versaoDasArtes && desenhada.desenhado === desenhadoAgora && mesmaEntrada(desenhada.entrada, entrada)) {
      // O mesmo conteúdo em referências novas (o mapa do jogador): guarda as novas, e a próxima conferência sai barata.
      desenhada.entrada = entrada
      return
    }
    // Cena nova: os objetos da anterior saem NA HORA (não ficam por cima do mapa novo).
    if (desenhada !== null && desenhada.entrada.cena !== entrada.cena) limparTudo()
    desenhada = { entrada, versao: versaoDasArtes, desenhado: desenhadoAgora }
    desenhar(entrada)
  }

  function sombraDaPrevia(arte: ArteNoPalco): Texture | null {
    if (arte.sombra === null) return null
    const pronta = sombrasDaPrevia.get(arte)
    if (pronta !== undefined) return pronta
    if (!(arte.sombra instanceof HTMLCanvasElement)) return null
    const textura = texturaDaTela(arte.sombra)
    sombrasDaPrevia.set(arte, textura)
    return textura
  }

  function mostrarPrevia(novos: readonly Carimbo[], apagando: ReadonlySet<string>, importados: readonly CarimboImportado[] | undefined): void {
    if (destruido) return
    gesto = { novos, importados }
    if (apagando !== apagandoAgora) {
      apagandoAgora = apagando
      for (const [id, sprite] of objetos) sprite.alpha = alfaDoCorpo(id)
      brilho.esmaecer(apagando, ALFA_DE_QUEM_SAI)
    }
    const vivos = new Set(novos.map((c) => c.id))
    for (const [id, item] of [...previa]) {
      if (vivos.has(id)) continue
      item.corpo.destroy()
      item.sombra?.destroy()
      previa.delete(id)
    }
    for (const c of novos) {
      const antes = previa.get(c.id)
      // O módulo da ponta do fio anda com a mão: até a imagem do rumo novo chegar, a que ele já mostrava gira no lugar dela.
      const arte = arteDe(c, importados) ?? antes?.arte ?? null
      if (arte === null || (antes?.arte === arte && noMesmoLugar(antes.carimbo, c))) continue
      antes?.corpo.destroy()
      antes?.sombra?.destroy()
      const corpo = new Sprite(arte.corpo)
      posicionar(corpo, c, arte)
      const texturaDaSombra = sombraDaPrevia(arte)
      let sombra: Sprite | null = null
      if (texturaDaSombra !== null) {
        sombra = new Sprite(texturaDaSombra)
        const caixa = caixaDaSombra(c, arte)
        const giro = giroDaSombra(c)
        sombra.width = caixa.largura
        sombra.height = caixa.altura
        if (giro === undefined) sombra.position.set(caixa.x, caixa.y)
        else {
          // A mesma volta da pintura do pedaço: em torno do meio da sombra.
          sombra.anchor.set((giro.px - caixa.x) / caixa.largura, (giro.py - caixa.y) / caixa.altura)
          sombra.position.set(giro.px, giro.py)
          sombra.rotation = giro.rad
        }
        sombra.alpha = sombras.alpha
        rascunhoSombras.addChild(sombra)
      }
      // De trás para a frente também na prévia (o Pixi ordena pelo zIndex).
      corpo.zIndex = andarDoCarimbo(c.tipo) * PESO_DO_ANDAR + c.y
      previa.set(c.id, { carimbo: c, arte, corpo, sombra })
      rascunhoCorpos.addChild(corpo)
    }
  }

  function esvaziarPrevia(): void {
    for (const item of previa.values()) {
      item.corpo.destroy()
      item.sombra?.destroy()
    }
    previa.clear()
  }

  function limparPrevia(): void {
    gesto = null
    esvaziarPrevia()
    for (const textura of sombrasPresasNaPrevia.splice(0)) textura.destroy(true)
    if (apagandoAgora.size > 0) {
      apagandoAgora = new Set()
      for (const [id, sprite] of objetos) sprite.alpha = alfaDoCorpo(id)
      brilho.esmaecer(apagandoAgora, ALFA_DE_QUEM_SAI)
    }
  }

  return {
    camada,
    atualizar,
    mostrarPrevia,
    limparPrevia,
    destruir: () => {
      destruido = true
      if (lote !== null) clearTimeout(lote)
      pararDeOuvir()
      pararDeOuvirODesenhado()
      limparTudo()
      // O brilho sai antes da camada (o `destroy` com filhos não o destrói de novo).
      brilho.destruir()
      for (const guardada of artes.values()) {
        if (guardada === null || guardada === 'assando') continue
        guardada.corpo.destroy(true)
        guardada.brilho?.destroy(true)
      }
      artes.clear()
      for (const textura of texturasDesenhadas.values()) textura.destroy(true)
      texturasDesenhadas.clear()
      artesDesenhadas.clear()
      cargaDoTipo.clear()
      for (const textura of sombrasDaPrevia.values()) textura.destroy(true)
      sombrasDaPrevia.clear()
      for (const textura of sombrasPresasNaPrevia.splice(0)) textura.destroy(true)
      for (const textura of aposentadas.splice(0)) textura.destroy(true)
      camada.destroy({ children: true })
    },
  }
}

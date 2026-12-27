/**
 * O FUNDO DA CENA NO PALCO (26/12/2026): o que fica atrás de tudo no mapa, na tela da jogadora e na do mestre, com a mesma
 * conta. Só entra no palco com fundo escolhido. É o primeiro filho dele, por baixo do mundo: aparece onde não há chão, e a
 * névoa continua valendo por cima.
 *
 * - FUNDO NO LUGAR DO ESCURO (`noEscuro`, só na tela da jogadora): o de baixo do mundo fica igual, então o que ela vê ou
 *   lembra não muda num ponto sequer. A névoa apaga só o nunca visto, e uma segunda cópia do mesmo desenho entra logo DEPOIS
 *   do mundo, pintando por trás (`pintarPorTras.ts`): ela só aparece nesse buraco. Como a luz da cena não a alcança, a tinta
 *   da hora vai nela inteira. O erro que isto fechou (27/12/2026): o escuro do lembrado apagava o mapa, e o mar entrava no barco.
 * - Um dos 15 fundos: o ladrilho (`lib/vista/fundos/ladrilho.ts`) repetido na tela inteira por um `TilingSprite`. Antes de
 *   cada quadro ele lê a câmera do mundo (`onRender`): sem relógio próprio, tela parada continua sem redesenhar.
 * - Uma das três vistas do alto, só no editor (`comVistasDoAlto`): a jogadora a desenha em DOM, como antes.
 * - A tinta da cena (tarde, noite) só cobre o retângulo do mapa (`mapaDeLuz.ts`); aqui ela cobre o resto do fundo, para a
 *   noite não acabar numa linha reta na borda do mapa.
 */
import { CanvasSource, Container, Graphics, type GraphicsContext, Sprite, Texture, TilingSprite } from 'pixi.js'
import type { PedidoDoLadrilho } from '../lib/vista/fundos/ladrilho'
import { lugarDaPaisagem, paisagemComEfeito } from '../lib/vista/paisagemNaTela'
import { ehFundoDaCena, FICHA_DO_FUNDO } from '../regras/fundoDaCena'
import type { Periodo } from '../types/map'
import type { Tinta } from './mapaDeLuz'
import { definirPorTras } from './pintarPorTras'

/** O fundo como o mestre o escolheu, já com o efeito da altura (`efeitoDeFora`). */
export interface FundoEscolhido {
  readonly paisagem: string
  readonly cor?: string
  readonly hora?: Periodo
  readonly tamanho: number
  readonly desfoque: number
  readonly escuro: number
  readonly mexe: number
}

/** O mapa por cima do fundo: o tamanho e a casa, em px de mundo. */
export interface MapaDoFundo {
  readonly largura: number
  readonly altura: number
  readonly casa: number
}

/** A luz da cena: a hora dela e a tinta que o mapa de luz põe por cima (`null` = nenhuma). */
export interface LuzNoFundo {
  readonly periodo: Periodo
  readonly tinta: Pick<Tinta, 'rgb' | 'alfa'> | null
}

/** Arrastando a cor, o desenho espera a mão parar este tanto (ms): redesenhar a cada valor travaria o arrasto. */
const MAO_PARADA_MS = 120

/** Sem tinta é dia, como na sombra (`definirPeriodoDaSombra`). */
export const luzDaTinta = (tinta: Tinta | null): LuzNoFundo => ({ periodo: tinta?.periodo ?? 'dia', tinta })

export const mapaDoFundo = ({ width, height, grid }: { readonly width: number; readonly height: number; readonly grid: number }): MapaDoFundo => ({ largura: width * grid, altura: height * grid, casa: grid })

/**
 * O fundo no lugar do escuro: `false` = só embaixo do mundo; `true` = também no nunca visto, que a névoa apagou;
 * `'soNoNuncaVisto'` = só nele (no alto, o que o mapa deixa vazio mostra o piso de baixo, e não o fundo).
 */
export type NoLugarDoEscuro = boolean | 'soNoNuncaVisto'

export interface FundoDaCenaNoPalco {
  readonly camada: Container
  mostrar(fundo: FundoEscolhido | null, mapa: MapaDoFundo, noEscuro?: NoLugarDoEscuro): void
  iluminar(luz: LuzNoFundo): void
  /** Roda `fn` com o fundo cobrindo uma imagem deste tamanho, e não a tela (o "Exportar imagem"), sem a tinta da hora. */
  comTamanho<T>(tamanho: { width: number; height: number }, fn: () => T): T
  destruir(): void
}

interface Opcoes {
  readonly palco: Container
  readonly mundo: Container
  readonly tela: () => { readonly width: number; readonly height: number }
  /** O editor desenha aqui também as três vistas do alto. */
  readonly comVistasDoAlto?: boolean
  /** O que a jogadora já conhece, em px do mundo (a máscara da névoa). Só o `'soNoNuncaVisto'` a usa. */
  readonly conhecido?: GraphicsContext
  /** O fundo pronto entrou na tela (a prova lê). */
  readonly aoTrocar?: (paisagem: string) => void
}

/** O escuro dos ajustes puxa para esta cor, a mesma das vistas do alto. */
const ESCURO = [6, 8, 14] as const
/** Até onde a tinta da cena vai fora do mapa, em px de mundo: mais longe do que a câmera chega. */
const LONGE = 200_000
const DIA: LuzNoFundo = { periodo: 'dia', tinta: null }

const juntar = (canal: (i: number) => number): number => [0, 1, 2].reduce<number>((cor, i) => (cor << 8) | Math.round(Math.min(255, Math.max(0, canal(i)))), 0)
const canalDe = (rgb: number, i: number): number => (rgb >> (16 - i * 8)) & 0xff
const BRANCO = 0xffffff
const tintaDoEscuro = (escuro: number): number => juntar((i) => 255 + ((ESCURO[i] ?? 0) - 255) * (escuro / 100))
const tintaDaHora = ({ tinta }: LuzNoFundo): number => (tinta === null ? BRANCO : juntar((i) => 255 + (canalDe(tinta.rgb, i) - 255) * tinta.alfa))
const vezes = (a: number, b: number): number => juntar((i) => (canalDe(a, i) * canalDe(b, i)) / 255)

/** O ladrilho pedido: a hora do fundo é a escolhida ou a da cena; quando é a mesma da cena, quem escurece é a tinta dela. */
export function pedidoDoLadrilho(fundo: FundoEscolhido, luz: LuzNoFundo): PedidoDoLadrilho | null {
  if (!ehFundoDaCena(fundo.paisagem)) return null
  const hora = fundo.hora ?? luz.periodo
  return {
    fundo: fundo.paisagem,
    ...(fundo.cor === undefined ? {} : { cor: fundo.cor }),
    hora,
    jaEscuro: luz.tinta !== null && hora === luz.periodo,
    desfoque: fundo.desfoque,
  }
}

/**
 * Onde o ladrilho cai na tela: o meio dele no meio do mapa (o trilho, a rua e a ponte atravessam o mapa pelo meio). `mexe`
 * 100 anda junto do mapa, casa por casa; menos que isso fica para trás, como coisa que está longe.
 */
export function lugarDoLadrilho(
  { tamanho, mexe }: Pick<FundoEscolhido, 'tamanho' | 'mexe'>,
  mapa: MapaDoFundo,
  camera: { readonly x: number; readonly y: number; readonly escala: number },
  tela: { readonly width: number; readonly height: number },
  ladrilho: { readonly casas: readonly [number, number]; readonly pontosPorCasa: number },
): { escala: number; x: number; y: number } {
  const escala = ((tamanho / 100) * camera.escala * mapa.casa) / ladrilho.pontosPorCasa
  const eixo = (origem: number, doMapa: number, daTela: number, casas: number) => {
    const meioDoMapa = Math.floor(doMapa / mapa.casa / 2) * mapa.casa
    const naTela = origem + meioDoMapa * camera.escala
    return daTela / 2 + (naTela - daTela / 2) * (mexe / 100) - (casas / 2) * ladrilho.pontosPorCasa * escala
  }
  return { escala, x: eixo(camera.x, mapa.largura, tela.width, ladrilho.casas[0]), y: eixo(camera.y, mapa.altura, tela.height, ladrilho.casas[1]) }
}

/** Uma cópia do desenho no palco. As duas usam a mesma textura. */
interface Copia {
  readonly no: Container
  /** A hora da cena vai nela inteira (`true`) ou só no que passa do mapa (`foraDoMapa`). */
  readonly comHora: boolean
  liso: Sprite | null
  ladrilho: TilingSprite | null
}

export function criarFundoDaCena({ palco, mundo, tela, comVistasDoAlto = false, conhecido, aoTrocar }: Opcoes): FundoDaCenaNoPalco {
  const camada = new Container()
  camada.label = 'fundoDaCena'
  camada.eventMode = 'none'
  camada.visible = false
  const noNuncaVisto = new Container()
  noNuncaVisto.label = 'fundoNoNuncaVisto'
  noNuncaVisto.eventMode = 'none'
  definirPorTras(noNuncaVisto, true)
  const copias: readonly Copia[] = [
    { no: camada, comHora: false, liso: null, ladrilho: null },
    { no: noNuncaVisto, comHora: true, liso: null, ladrilho: null },
  ]

  let fundo: FundoEscolhido | null = null
  let mapa: MapaDoFundo = { largura: 1, altura: 1, casa: 1 }
  let luz = DIA
  let noEscuro: NoLugarDoEscuro = false
  let mascara: Graphics | null = null
  let tamanhoDaImagem: { width: number; height: number } | null = null
  let destruido = false
  /** O que está na tela agora, além da cor lisa de espera: o ladrilho ou uma vista do alto. */
  let ladrilho: { textura: Texture; casas: readonly [number, number]; pontosPorCasa: number } | null = null
  let vista: Sprite | null = null
  let foraDoMapa: Graphics | null = null
  let chaveNaTela = ''
  let chavePedida = ''
  let chaveDoMapa = ''
  /** Um desenho por vez: arrastar a cor pede dezenas, e só o último interessa. */
  let desenhando = false
  let mudouEm = 0

  const soltarVista = () => {
    vista?.destroy({ texture: true, textureSource: true })
    vista = null
  }
  const soltarLadrilho = () => {
    for (const copia of copias) {
      copia.ladrilho?.destroy()
      copia.ladrilho = null
    }
    ladrilho?.textura.destroy(true)
    ladrilho = null
  }

  const sincronizar = () => {
    if (fundo === null) return
    const { width, height } = tamanhoDaImagem ?? tela()
    const camera = { x: mundo.position.x, y: mundo.position.y, escala: mundo.scale.x }
    const lugar = ladrilho === null ? null : lugarDoLadrilho(fundo, mapa, camera, { width, height }, ladrilho)
    for (const { liso, ladrilho: no } of copias) {
      if (liso !== null && (liso.width !== width || liso.height !== height)) liso.setSize(width, height)
      if (no === null || lugar === null) continue
      if (no.width !== width || no.height !== height) no.setSize(width, height)
      no.tileScale.set(lugar.escala)
      no.tilePosition.set(lugar.x, lugar.y)
    }
    if (vista !== null) {
      const lugar = lugarDaPaisagem(camera, fundo.tamanho, vista.texture, width, height)
      vista.position.set(lugar.x, lugar.y)
      if (vista.width !== lugar.largura || vista.height !== lugar.altura) vista.setSize(lugar.largura, lugar.altura)
    }
    if (foraDoMapa !== null) {
      foraDoMapa.position.set(camera.x, camera.y)
      foraDoMapa.scale.set(camera.escala)
    }
  }
  camada.onRender = sincronizar
  noNuncaVisto.onRender = sincronizar

  /** A tinta da cena no fundo que passa do mapa: os quatro lados em volta dele, só na cópia de baixo do mundo. */
  function pintarForaDoMapa(): void {
    if (luz.tinta === null || fundo === null) {
      if (foraDoMapa !== null) foraDoMapa.visible = false
      return
    }
    if (foraDoMapa === null) {
      foraDoMapa = new Graphics()
      foraDoMapa.blendMode = 'multiply'
      camada.addChild(foraDoMapa)
      chaveDoMapa = ''
    }
    const { largura: w, altura: h } = mapa
    if (chaveDoMapa !== `${w}|${h}`) {
      chaveDoMapa = `${w}|${h}`
      foraDoMapa.clear()
        .rect(-LONGE, -LONGE, w + LONGE * 2, LONGE)
        .rect(-LONGE, h, w + LONGE * 2, LONGE)
        .rect(-LONGE, 0, LONGE, h)
        .rect(w, 0, LONGE, h)
        .fill(0xffffff)
    }
    foraDoMapa.visible = true
    foraDoMapa.tint = tintaDaHora(luz)
  }

  /** O "Escuro" do painel e, na cópia do nunca visto, a hora da cena. */
  const tintaDoFundo = ({ comHora }: Copia): number => vezes(tintaDoEscuro(fundo?.escuro ?? 0), comHora ? tintaDaHora(luz) : BRANCO)

  function porLiso(cor: string): void {
    for (const copia of copias) {
      copia.liso ??= copia.no.addChildAt(new Sprite(Texture.WHITE), 0)
      copia.liso.tint = vezes(Number.parseInt(cor.slice(1), 16), tintaDoFundo(copia))
      copia.liso.visible = true
    }
  }

  function tirarLiso(): void {
    for (const { liso } of copias) if (liso !== null) liso.visible = false
  }

  async function trazerLadrilho(pedido: PedidoDoLadrilho, chave: string): Promise<void> {
    if (desenhando) return
    desenhando = true
    try {
      // Só no ajuste do fundo que já está na tela; fundo novo entra na hora.
      while (chaveNaTela.includes(`"${pedido.fundo}"`) && performance.now() - mudouEm < MAO_PARADA_MS) await new Promise((pronto) => setTimeout(pronto, MAO_PARADA_MS))
      await desenharLadrilho(pedido, chave)
    } finally {
      desenhando = false
      const atual = fundo === null || destruido ? null : pedidoDoLadrilho(fundo, luz)
      // Mudou enquanto desenhava: agora é a vez do último pedido.
      if (atual !== null && chavePedida !== chave && chavePedida !== chaveNaTela) await trazerLadrilho(atual, chavePedida)
    }
  }

  async function desenharLadrilho(pedido: PedidoDoLadrilho, chave: string): Promise<void> {
    // A arte só desce para quem tem fundo na cena: a página da jogadora não a carrega à toa.
    const { ladrilhoDoFundo, CASAS_DE_ALTURA, CASAS_DE_LARGURA, PONTOS_POR_CASA } = await import('../lib/vista/fundos/ladrilho')
    if (destruido || chavePedida !== chave) return
    const imagem = await ladrilhoDoFundo(pedido)
    // Enquanto desenhava, o mestre já pediu outro: vale o último.
    if (imagem === null || destruido || chavePedida !== chave || fundo === null) return
    const textura = new Texture({ source: new CanvasSource({ resource: imagem, autoGenerateMipmaps: true }) })
    soltarLadrilho()
    ladrilho = { textura, casas: [CASAS_DE_LARGURA, CASAS_DE_ALTURA], pontosPorCasa: PONTOS_POR_CASA }
    for (const copia of copias) {
      copia.ladrilho = new TilingSprite({ texture: textura, width: 1, height: 1 })
      copia.ladrilho.tint = tintaDoFundo(copia)
      copia.no.addChildAt(copia.ladrilho, 0)
    }
    tirarLiso()
    chaveNaTela = chave
    sincronizar()
    aoTrocar?.(pedido.fundo)
  }

  /** Só no nunca visto: a máscara do que ela conhece, ao contrário, presa ao mundo para andar com a câmera. */
  function recortar(): void {
    const pede = noEscuro === 'soNoNuncaVisto' && conhecido !== undefined
    if (pede === (mascara !== null)) return
    if (!pede) {
      noNuncaVisto.mask = null
      mascara?.destroy()
      mascara = null
      return
    }
    mascara = new Graphics(conhecido)
    mascara.eventMode = 'none'
    mundo.addChildAt(mascara, 0)
    noNuncaVisto.setMask({ mask: mascara, inverse: true })
  }

  function atualizar(): void {
    const mostra = fundo !== null && (ehFundoDaCena(fundo.paisagem) || comVistasDoAlto)
    camada.visible = mostra
    // Só entra no palco com fundo escolhido: sem fundo, o mundo continua a ser o primeiro filho dele.
    camada.removeFromParent()
    noNuncaVisto.removeFromParent()
    recortar()
    if (mostra && noEscuro !== 'soNoNuncaVisto') palco.addChildAt(camada, 0)
    if (mostra && noEscuro !== false) palco.addChildAt(noNuncaVisto, palco.getChildIndex(mundo) + 1)
    if (fundo === null || !mostra) {
      chavePedida = ''
      chaveNaTela = ''
      soltarLadrilho()
      soltarVista()
      aoTrocar?.('')
      return
    }
    pintarForaDoMapa()
    const pedido = pedidoDoLadrilho(fundo, luz)
    if (pedido === null) {
      soltarLadrilho()
      tirarLiso()
      const chave = JSON.stringify([fundo.paisagem, fundo.cor, fundo.hora, fundo.desfoque, fundo.escuro])
      chavePedida = chave
      if (chave !== chaveNaTela) {
        const imagem = paisagemComEfeito(fundo)
        soltarVista()
        vista = imagem === null ? null : new Sprite(Texture.from(imagem, true))
        if (vista !== null) camada.addChildAt(vista, 0)
        chaveNaTela = chave
        aoTrocar?.(fundo.paisagem)
      }
      sincronizar()
      return
    }
    soltarVista()
    const chave = JSON.stringify(pedido)
    for (const copia of copias) if (copia.ladrilho !== null) copia.ladrilho.tint = tintaDoFundo(copia)
    if (ladrilho === null) porLiso(fundo.cor ?? FICHA_DO_FUNDO[pedido.fundo].cor)
    if (chave !== chavePedida) {
      chavePedida = chave
      mudouEm = performance.now()
      if (chave !== chaveNaTela) {
        trazerLadrilho(pedido, chave).catch((erro: unknown) => {
          // Fica a cor lisa: o mapa não pode cair por causa do fundo.
          console.error('[fundo] o desenho do fundo da cena falhou', erro)
        })
      }
    }
    sincronizar()
  }

  return {
    camada,
    mostrar(novo, novoMapa, novoNoEscuro = false) {
      fundo = novo
      mapa = novoMapa
      noEscuro = novoNoEscuro
      atualizar()
    },
    iluminar(nova) {
      const igual = nova.periodo === luz.periodo && nova.tinta?.rgb === luz.tinta?.rgb && nova.tinta?.alfa === luz.tinta?.alfa
      if (igual) return
      luz = nova
      if (fundo !== null) atualizar()
    },
    comTamanho(tamanho, fn) {
      tamanhoDaImagem = tamanho
      const tintaAVista = foraDoMapa?.visible ?? false
      if (foraDoMapa !== null) foraDoMapa.visible = false
      sincronizar()
      try {
        return fn()
      } finally {
        tamanhoDaImagem = null
        if (foraDoMapa !== null) foraDoMapa.visible = tintaAVista
        sincronizar()
      }
    },
    destruir() {
      destruido = true
      soltarLadrilho()
      soltarVista()
      for (const { no } of copias) {
        no.onRender = null
        no.destroy({ children: true })
      }
    },
  }
}

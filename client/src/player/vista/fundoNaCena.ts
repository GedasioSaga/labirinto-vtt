/**
 * A IMAGEM DE FUNDO DO MESTRE na tela do jogador (22/12/2026, item 27b): por cima da cor do mapa e embaixo de todo o
 * resto, só os pedaços que chegaram.
 *
 * As casas das folhas são coladas em placas de 8 x 8 casas, na posição delas no mapa: casa vizinha fica ao lado de casa
 * vizinha na mesma textura, e a imagem afastada não mostra emenda. `data-fundo` no invólucro = casas desenhadas (prova).
 */
import { CanvasSource, Container, type Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import type { FundoHostMessage } from '../../net/protocoloDoFundo'
import type { FundoRecebido } from '../conexao/despachoDoFundo'

/** A faixa `mapBackground` (`lib/camadas/ordem.ts`): a cor do mapa e, por cima dela, a imagem. */
export function criarFaixaDoFundo(cor: Graphics): Container {
  const faixa = new Container()
  faixa.label = 'mapBackground'
  faixa.eventMode = 'none'
  faixa.addChild(cor)
  return faixa
}

const ROTULO_DA_IMAGEM = 'imagemDoMestre'

/** Algum pedaço da imagem do mestre já está nesta faixa? */
export const temImagemDoMestre = (faixa: Container): boolean => (faixa.getChildByLabel(ROTULO_DA_IMAGEM)?.children.length ?? 0) > 0

export interface FundoNaCena {
  mostrar: (fundo: FundoRecebido | undefined, grid: number) => void
  destruir: () => void
}

const CASAS_POR_PLACA = 8
/** A beira da placa repete a vizinha: o filtro da placa de vídeo lê um px para fora, e sem isto apareceria uma linha. */
const BEIRA = 4

interface Placa {
  readonly coluna: number
  readonly linha: number
  readonly tela: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly fonte: CanvasSource
}

const chaveDe = (coluna: number, linha: number): string => `${coluna},${linha}`

/** Os quatro lados: para onde fica a vizinha. */
const LADOS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const // as const: os pares são literais, lidos por posição

async function abrirFolha({ folha }: FundoHostMessage): Promise<HTMLImageElement> {
  const imagem = new Image()
  imagem.src = folha
  await imagem.decode()
  return imagem
}

export interface LugarDoFundo {
  readonly pai: Container
  readonly el: HTMLElement
  /** O primeiro pedaço entrou, ou a imagem saiu: a grade cobre o mapa todo só com imagem (`gradeNoMapaInteiro`). */
  readonly aoMudarDeTer?: () => void
}

export function criarFundoNaCena({ pai, el, aoMudarDeTer }: LugarDoFundo): FundoNaCena {
  const camada = new Container()
  camada.label = ROTULO_DA_IMAGEM
  pai.addChild(camada)
  const placas = new Map<string, Placa>()
  const casas = new Set<string>()
  let coladas = new Set<FundoHostMessage>()
  /** Muda a cada limpeza: a folha que ainda estava abrindo não pinta por cima do lugar novo. */
  let rodada = 0
  let vezAtual: string | null = null
  let ladoAtual = 0
  /** Uma folha por vez e na ordem: a casa que volta tem de ficar por cima. */
  let fila: Promise<void> = Promise.resolve()

  const limpar = (): void => {
    rodada += 1
    coladas = new Set()
    const tinha = casas.size > 0
    casas.clear()
    placas.clear()
    for (const filho of camada.removeChildren()) filho.destroy({ texture: true, textureSource: true })
    delete el.dataset.fundo
    if (tinha) aoMudarDeTer?.()
  }

  const placaEm = (coluna: number, linha: number, lado: number, grid: number): Placa | null => {
    const pronta = placas.get(chaveDe(coluna, linha))
    if (pronta !== undefined) return pronta
    const miolo = CASAS_POR_PLACA * lado
    const tela = document.createElement('canvas')
    tela.width = miolo + BEIRA * 2
    tela.height = miolo + BEIRA * 2
    const ctx = tela.getContext('2d')
    if (ctx === null) return null
    const fonte = new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear', addressMode: 'clamp-to-edge' })
    const sprite = new Sprite(new Texture({ source: fonte, frame: new Rectangle(BEIRA, BEIRA, miolo, miolo) }))
    sprite.position.set(coluna * CASAS_POR_PLACA * grid, linha * CASAS_POR_PLACA * grid)
    sprite.scale.set(grid / lado)
    camada.addChild(sprite)
    const placa = { coluna, linha, tela, ctx, fonte }
    placas.set(chaveDe(coluna, linha), placa)
    return placa
  }

  /** A beira ganha a última fileira da própria placa e, por cima, o começo da vizinha, se ela já chegou. */
  const costurarBeira = ({ coluna, linha, tela, ctx }: Placa, lado: number): void => {
    const miolo = CASAS_POR_PLACA * lado
    for (const [dc, dl] of LADOS) {
      const deitada = dl !== 0
      const [largura, altura] = deitada ? [miolo, BEIRA] : [BEIRA, miolo]
      const x = dc === 1 ? BEIRA + miolo : dc === -1 ? 0 : BEIRA
      const y = dl === 1 ? BEIRA + miolo : dl === -1 ? 0 : BEIRA
      ctx.clearRect(x, y, largura, altura)
      const ultimaX = dc === 1 ? BEIRA + miolo - 1 : BEIRA
      const ultimaY = dl === 1 ? BEIRA + miolo - 1 : BEIRA
      ctx.drawImage(tela, ultimaX, ultimaY, deitada ? miolo : 1, deitada ? 1 : miolo, x, y, largura, altura)
      const vizinha = placas.get(chaveDe(coluna + dc, linha + dl))
      if (vizinha === undefined) continue
      // O começo da vizinha, do lado que encosta nesta.
      ctx.drawImage(vizinha.tela, dc === -1 ? miolo : BEIRA, dl === -1 ? miolo : BEIRA, largura, altura, x, y, largura, altura)
    }
  }

  const colar = (folha: FundoHostMessage, imagem: HTMLImageElement, grid: number): void => {
    const { lado, colunas } = folha
    const primeira = casas.size === 0
    const mexidas = new Set<Placa>()
    folha.casas.forEach(([c, l], i) => {
      const [coluna, linha] = [Math.floor(c / CASAS_POR_PLACA), Math.floor(l / CASAS_POR_PLACA)]
      const placa = placaEm(coluna, linha, lado, grid)
      if (placa === null) return
      const x = BEIRA + (c - coluna * CASAS_POR_PLACA) * lado
      const y = BEIRA + (l - linha * CASAS_POR_PLACA) * lado
      placa.ctx.clearRect(x, y, lado, lado)
      placa.ctx.drawImage(imagem, (i % colunas) * lado, Math.floor(i / colunas) * lado, lado, lado, x, y, lado, lado)
      casas.add(chaveDe(c, l))
      mexidas.add(placa)
      // A casa na beira da placa aparece também na beira da vizinha.
      for (const [dc, dl] of LADOS) {
        const vizinha = placas.get(chaveDe(Math.floor((c + dc) / CASAS_POR_PLACA), Math.floor((l + dl) / CASAS_POR_PLACA)))
        if (vizinha !== undefined) mexidas.add(vizinha)
      }
    })
    for (const placa of mexidas) {
      costurarBeira(placa, lado)
      placa.fonte.update()
    }
    el.dataset.fundo = String(casas.size)
    if (primeira) aoMudarDeTer?.()
  }

  const abrirEColar = async (folha: FundoHostMessage, grid: number, daRodada: number): Promise<void> => {
    if (daRodada !== rodada) return
    try {
      const imagem = await abrirFolha(folha)
      if (daRodada === rodada) colar(folha, imagem, grid)
    } catch {
      // Folha estragada no caminho: estas casas ficam com a cor do mapa, e as outras folhas seguem.
    }
  }

  return {
    mostrar(fundo, grid) {
      const vez = fundo === undefined ? null : `${fundo.lugar}|${fundo.vez}|${grid}`
      if (vez !== vezAtual) {
        limpar()
        vezAtual = vez
      }
      if (fundo === undefined) return
      camada.alpha = fundo.forca / 100
      for (const folha of fundo.folhas) {
        if (coladas.has(folha)) continue
        if (folha.lado !== ladoAtual) {
          limpar()
          ladoAtual = folha.lado
        }
        coladas.add(folha)
        const daRodada = rodada
        fila = fila.then(() => abrirEColar(folha, grid, daRodada))
      }
    },
    destruir() {
      casas.clear()
      limpar()
      camada.destroy()
    },
  }
}

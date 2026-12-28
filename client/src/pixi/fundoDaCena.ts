/**
 * O FUNDO DA CENA NO PALCO (26/12/2026): o que fica atrás de tudo no mapa, na tela da jogadora e na do mestre, com a mesma
 * conta. Só entra no palco com fundo escolhido. É o primeiro filho dele, por baixo do mundo: aparece onde não há chão, e a
 * névoa continua valendo por cima.
 *
 * - O DESENHO (27/12/2026, `fundo/criarDesenho.ts`): os fundos grandes cobrem o mapa inteiro sem repetir, macios (a placa
 *   calcula) ou pintados aos pedaços; os outros, e a placa que não aguenta, usam o ladrilho. Aqui só se escolhe, se põe nas
 *   duas cópias e se lê a câmera do mundo antes de cada quadro (`onRender`): sem relógio próprio, tela parada continua sem
 *   redesenhar.
 * - FUNDO NO LUGAR DO ESCURO (`noEscuro`, só na tela da jogadora): o de baixo do mundo fica igual, então o que ela vê ou
 *   lembra não muda num ponto sequer. A névoa apaga só o nunca visto, e uma segunda cópia do mesmo desenho entra logo DEPOIS
 *   do mundo, pintando por trás (`pintarPorTras.ts`): ela só aparece nesse buraco. Como a luz da cena não a alcança, a tinta
 *   da hora vai nela inteira. O erro que isto fechou (27/12/2026): o escuro do lembrado apagava o mapa, e o mar entrava no barco.
 * - Uma das três vistas do alto, só no editor (`comVistasDoAlto`): a jogadora a desenha em DOM, como antes.
 * - O FUNDO QUE SE MEXE (27/12/2026, `fundo/relogioDoFundo.ts`): as ondas e o vento (`FundoEscolhido.vida`) e o fundo que corre
 *   com o veículo (`viajar`). Só então há relógio, e ele para sozinho.
 * - A tinta da cena (tarde, noite) no fundo que está embaixo do mundo é a do mapa de luz (`mapaDeLuz.ts`, `alemDaBorda`), que
 *   com fundo passa da borda do mapa: a noite não acaba nem emenda numa linha reta.
 */
import { Container, Graphics, type GraphicsContext, type Renderer, Sprite, Texture } from 'pixi.js'
import { lugarDaPaisagem, paisagemComEfeito } from '../lib/vista/paisagemNaTela'
import { ehFundoDaCena, familiaDoFundo, FICHA_DO_FUNDO, vidaDoFundo } from '../regras/fundoDaCena'
import type { ViagemDaCena } from '../regras/veiculo/viagem'
import type { Periodo } from '../types/map'
import type { CameraDoFundo, DesenhoNoPalco, PedidoDoDesenho } from './fundo/desenhoNoPalco'
import { criarRelogioDoFundo, type MovimentoNoPalco } from './fundo/relogioDoFundo'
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
  /** "O fundo se mexe", de 10 a 100; ausente = parado. */
  readonly vida?: number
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

/** O fundo ou o mapa entrou há menos que isto (ms): o veículo já vinha andando, então o fundo aparece correndo, sem arrancar. */
const ACABOU_DE_ENTRAR_MS = 1000
/** Arrastando a cor, o desenho espera a mão parar este tanto (ms): redesenhar a cada valor travaria o arrasto. */
const MAO_PARADA_MS = 120
/** O "Exportar imagem" espera o desenho que ainda está a caminho até este tanto (ms); depois sai com o que há na tela. */
const ESPERA_DA_IMAGEM_MS = 20_000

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
  /** O veículo em volta da cena anda: o fundo corre. `null` = parou, ou não há veículo. */
  viajar(viagem: ViagemDaCena | null): void
  /** Roda `fn` com o fundo cobrindo uma imagem deste tamanho, e não a tela (o "Exportar imagem"), sem a tinta da hora. */
  comTamanho<T>(tamanho: { width: number; height: number }, fn: () => T): T
  /**
   * Antes do "Exportar imagem": espera o desenho a caminho e pinta o que a imagem pede e a tela não tem. O que volta solta
   * isso, depois da imagem tirada.
   */
  prepararImagem(tamanho: { width: number; height: number }, camera: CameraDoFundo): Promise<() => void>
  destruir(): void
}

interface Opcoes {
  readonly palco: Container
  readonly mundo: Container
  readonly tela: () => { readonly width: number; readonly height: number }
  /** Quem calcula os fundos grandes. Sem ele (teste), só o ladrilho. */
  readonly renderer?: Renderer
  /** O editor desenha aqui também as três vistas do alto. */
  readonly comVistasDoAlto?: boolean
  /** O que a jogadora já conhece, em px do mundo (a máscara da névoa). Só o `'soNoNuncaVisto'` a usa. */
  readonly conhecido?: GraphicsContext
  /** O que o fundo usa para se mexer. Ausente = parado para sempre. */
  readonly movimento?: MovimentoNoPalco
  /** O fundo pronto entrou na tela, ou chegou mais um pedaço dele: quem chama pede um quadro (a prova lê o nome). */
  readonly aoTrocar?: (paisagem: string) => void
  /** Começou (`true`) ou acabou (`false`) de fazer um desenho: o painel do mestre avisa enquanto dura. */
  readonly aoPintar?: (pintando: boolean) => void
}

/** O escuro dos ajustes puxa para esta cor, a mesma das vistas do alto. */
const ESCURO = [6, 8, 14] as const
const DIA: LuzNoFundo = { periodo: 'dia', tinta: null }

type Fracoes = readonly [number, number, number]
const BRANCO: Fracoes = [1, 1, 1]
const vezes = (a: Fracoes, b: Fracoes): Fracoes => [a[0] * b[0], a[1] * b[1], a[2] * b[2]]
const emFracoes = (rgb: number): Fracoes => [((rgb >> 16) & 0xff) / 255, ((rgb >> 8) & 0xff) / 255, (rgb & 0xff) / 255]
const emNumero = (cor: Fracoes): number => cor.reduce((n, c) => (n << 8) | Math.round(Math.min(1, Math.max(0, c)) * 255), 0)
/** Abaixo de zero (o desenho já nasceu mais escuro que o pedido), a tinta clareia. */
const tintaDoEscuro = (escuro: number): Fracoes => {
  const canal = (i: 0 | 1 | 2) => 1 + (ESCURO[i] / 255 - 1) * (escuro / 100)
  return [canal(0), canal(1), canal(2)]
}
const tintaDaHora = ({ tinta }: LuzNoFundo): Fracoes => {
  if (tinta === null) return BRANCO
  const [r, g, b] = emFracoes(tinta.rgb)
  const canal = (c: number) => 1 + (c - 1) * tinta.alfa
  return [canal(r), canal(g), canal(b)]
}

/** O desenho pedido: a hora do fundo é a escolhida ou a da cena; quando é a mesma da cena, quem escurece é a tinta dela. */
export function pedidoDoDesenho(fundo: FundoEscolhido, luz: LuzNoFundo, mapa: MapaDoFundo): PedidoDoDesenho | null {
  if (!ehFundoDaCena(fundo.paisagem)) return null
  const hora = fundo.hora ?? luz.periodo
  return {
    fundo: fundo.paisagem,
    ...(fundo.cor === undefined ? {} : { cor: fundo.cor }),
    hora,
    jaEscuro: luz.tinta !== null && hora === luz.periodo,
    desfoque: fundo.desfoque,
    lado: Math.ceil(Math.max(mapa.largura, mapa.altura) / mapa.casa),
    tamanho: fundo.tamanho,
  }
}

/** Uma cópia do desenho no palco. */
interface Copia {
  readonly no: Container
  /** A hora da cena vai nela (`true`), ou quem escurece é o mapa de luz, que está por cima (`false`). */
  readonly comHora: boolean
  liso: Sprite | null
}

export function criarFundoDaCena({ palco, mundo, tela, renderer, comVistasDoAlto = false, conhecido, movimento, aoTrocar, aoPintar }: Opcoes): FundoDaCenaNoPalco {
  const camada = new Container()
  camada.label = 'fundoDaCena'
  camada.eventMode = 'none'
  camada.visible = false
  const noNuncaVisto = new Container()
  noNuncaVisto.label = 'fundoNoNuncaVisto'
  noNuncaVisto.eventMode = 'none'
  definirPorTras(noNuncaVisto, true)
  const copias: readonly [Copia, Copia] = [{ no: camada, comHora: false, liso: null }, { no: noNuncaVisto, comHora: true, liso: null }]

  let fundo: FundoEscolhido | null = null
  let mapa: MapaDoFundo = { largura: 1, altura: 1, casa: 1 }
  let luz = DIA
  let noEscuro: NoLugarDoEscuro = false
  let mascara: Graphics | null = null
  let tamanhoDaImagem: { width: number; height: number } | null = null
  let destruido = false
  /** O que está na tela agora, além da cor lisa de espera: um dos 15 desenhos ou uma vista do alto. */
  let desenho: DesenhoNoPalco | null = null
  let vista: Sprite | null = null
  let chaveNaTela = ''
  let chavePedida = ''
  /** Um desenho por vez: arrastar a cor pede dezenas, e só o último interessa. */
  let desenhando = false
  /** Termina quando o último desenho pedido chegou (ou falhou). */
  let aCaminho: Promise<void> = Promise.resolve()
  let mudouEm = 0
  const relogio = movimento === undefined ? null : criarRelogioDoFundo(movimento)
  let viagem: ViagemDaCena | null = null
  let entrouEm = Number.NEGATIVE_INFINITY

  const soltarVista = () => {
    vista?.destroy({ texture: true, textureSource: true })
    vista = null
  }
  const soltarDesenho = () => {
    relogio?.entregar(null)
    desenho?.destruir()
    desenho = null
  }

  /** A vida e a viagem que valem para o fundo de agora. */
  function animar(): void {
    const vivo = fundo !== null && vidaDoFundo(fundo.paisagem) !== null
    relogio?.viver(vivo ? fundo?.vida : undefined)
    relogio?.viajar(fundo === null ? null : viagem, familiaDoFundo(fundo?.paisagem), performance.now() - entrouEm < ACABOU_DE_ENTRAR_MS)
  }

  const sincronizar = () => {
    if (fundo === null) return
    const { width, height } = tamanhoDaImagem ?? tela()
    const camera = { x: mundo.position.x, y: mundo.position.y, escala: mundo.scale.x }
    for (const { liso } of copias) if (liso !== null && (liso.width !== width || liso.height !== height)) liso.setSize(width, height)
    desenho?.sincronizar({ tela: { width, height }, camera, mapa, efeito: fundo, dePassagem: tamanhoDaImagem !== null })
    if (vista !== null) {
      const lugar = lugarDaPaisagem(camera, fundo.tamanho, vista.texture, width, height)
      vista.position.set(lugar.x, lugar.y)
      if (vista.width !== lugar.largura || vista.height !== lugar.altura) vista.setSize(lugar.largura, lugar.altura)
    }
  }
  camada.onRender = sincronizar
  noNuncaVisto.onRender = sincronizar

  /** O "Escuro" do painel e, na cópia do nunca visto, a hora da cena. */
  const tintaDoFundo = ({ comHora }: Copia, deFabrica: number): Fracoes => vezes(tintaDoEscuro((fundo?.escuro ?? 0) - deFabrica), comHora ? tintaDaHora(luz) : BRANCO)

  function tingirDesenho(): void {
    for (const i of [0, 1] as const) desenho?.tingir(i, tintaDoFundo(copias[i], desenho.escuroDeFabrica))
  }

  function porLiso(cor: string): void {
    for (const copia of copias) {
      copia.liso ??= copia.no.addChildAt(new Sprite(Texture.WHITE), 0)
      copia.liso.tint = emNumero(vezes(emFracoes(Number.parseInt(cor.slice(1), 16)), tintaDoFundo(copia, 0)))
      copia.liso.visible = true
    }
  }

  function tirarLiso(): void {
    for (const { liso } of copias) if (liso !== null) liso.visible = false
  }

  async function trazerDesenho(pedido: PedidoDoDesenho, chave: string): Promise<void> {
    desenhando = true
    try {
      // Só no ajuste do fundo que já está na tela; fundo novo entra na hora.
      while (chaveNaTela.includes(`"${pedido.fundo}"`) && performance.now() - mudouEm < MAO_PARADA_MS) await new Promise((pronto) => setTimeout(pronto, MAO_PARADA_MS))
      await desenhar(pedido, chave)
    } finally {
      desenhando = false
      const atual = fundo === null || destruido ? null : pedidoDoDesenho(fundo, luz, mapa)
      // Mudou enquanto desenhava: agora é a vez do último pedido.
      if (atual !== null && chavePedida !== chave && chavePedida !== chaveNaTela) await trazerDesenho(atual, chavePedida)
    }
  }

  async function desenhar(pedido: PedidoDoDesenho, chave: string): Promise<void> {
    // Enquanto desenhava, o mestre já pediu outro: vale o último.
    const vale = () => !destruido && chavePedida === chave && fundo !== null
    // A arte só desce para quem tem fundo na cena: a página da jogadora não a carrega à toa.
    const { criarDesenho } = await import('./fundo/criarDesenho')
    if (!vale()) return
    const novo = await criarDesenho(pedido, { renderer, vale, aoMudar: () => { if (!destruido) aoTrocar?.(pedido.fundo) }, viajando: () => relogio?.viajando() === true })
    if (novo === null) return
    if (!vale()) {
      novo.destruir()
      return
    }
    soltarDesenho()
    desenho = novo
    for (const i of [0, 1] as const) copias[i].no.addChildAt(novo.nos[i], 0)
    tingirDesenho()
    relogio?.entregar(novo)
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
      soltarDesenho()
      soltarVista()
      aoTrocar?.('')
      return
    }
    const pedido = pedidoDoDesenho(fundo, luz, mapa)
    if (pedido === null) {
      soltarDesenho()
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
    tingirDesenho()
    if (desenho === null) porLiso(fundo.cor ?? FICHA_DO_FUNDO[pedido.fundo].cor)
    if (chave !== chavePedida) {
      chavePedida = chave
      mudouEm = performance.now()
      // O que está na tela muda sozinho (cor, hora): sem desenho novo. Só se nada está a caminho, senão o velho voltaria.
      if (desenho?.aceitar(pedido) === true) chaveNaTela = chave
      else if (chave !== chaveNaTela && !desenhando) {
        // Com um já a caminho, ele mesmo pega este pedido quando termina.
        aoPintar?.(true)
        aCaminho = trazerDesenho(pedido, chave)
          .catch((erro: unknown) => {
            // Fica a cor lisa: o mapa não pode cair por causa do fundo.
            console.error('[fundo] o desenho do fundo da cena falhou', erro)
          })
          .finally(() => { if (!destruido) aoPintar?.(false) })
      }
    }
    sincronizar()
  }

  /** A placa voltou de uma queda: o que ela tinha calculado se perdeu. */
  const refazer = () => {
    soltarDesenho()
    chaveNaTela = ''
    chavePedida = ''
    if (fundo !== null) atualizar()
  }
  // Guardado agora: quando isto se desfaz, o renderer pode já não ter canvas.
  const canvas = renderer?.canvas
  canvas?.addEventListener('webglcontextrestored', refazer)

  return {
    camada,
    mostrar(novo, novoMapa, novoNoEscuro = false) {
      const entrou = novo?.paisagem !== fundo?.paisagem || novoMapa.largura !== mapa.largura || novoMapa.altura !== mapa.altura || novoMapa.casa !== mapa.casa
      fundo = novo
      mapa = novoMapa
      noEscuro = novoNoEscuro
      if (entrou) {
        entrouEm = performance.now()
        relogio?.recomecar()
      }
      atualizar()
      animar()
    },
    viajar(nova) {
      viagem = nova
      animar()
    },
    iluminar(nova) {
      const igual = nova.periodo === luz.periodo && nova.tinta?.rgb === luz.tinta?.rgb && nova.tinta?.alfa === luz.tinta?.alfa
      if (igual) return
      luz = nova
      if (fundo !== null) atualizar()
    },
    comTamanho(tamanho, fn) {
      tamanhoDaImagem = tamanho
      sincronizar()
      try {
        return fn()
      } finally {
        tamanhoDaImagem = null
        sincronizar()
      }
    },
    async prepararImagem(tamanho, camera) {
      if (desenhando) await Promise.race([aCaminho, new Promise<void>((pronto) => setTimeout(pronto, ESPERA_DA_IMAGEM_MS))])
      if (fundo === null || desenho?.prepararImagem === undefined) return () => undefined
      return desenho.prepararImagem({ tela: tamanho, camera, mapa, efeito: fundo, dePassagem: true })
    },
    destruir() {
      if (desenhando) aoPintar?.(false)
      destruido = true
      canvas?.removeEventListener('webglcontextrestored', refazer)
      soltarDesenho()
      relogio?.destruir()
      soltarVista()
      for (const { no } of copias) {
        no.onRender = null
        no.destroy({ children: true })
      }
    },
  }
}

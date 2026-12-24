import { BlurFilter, Color, ColorMatrixFilter, Container, Graphics, Rectangle } from 'pixi.js'
import type { AlturaDoPiso, FloorPiece, MapData } from '../types/map'
import { desenhadoLigado } from '../lib/estiloDoMapa'
import { EFEITO_DA_ALTURA } from '../lib/terrenoAlto'
import type { ModoDoAndarDeBaixo } from '../stores/andarDeBaixoNoEditorStore'
import { assinarTexturas } from '../texturas/catalogo'
import { assinarDesenhado } from '../texturas/desenhado/carregador'
import type { PintarAndar, PinturaDoAndar } from './andarDeBaixo/pinturaDoAndar'
import { chaveDaPintura, type ChaveDaPintura, mesmaChave } from './andarDeBaixo/plano'

/**
 * TERRENO ALTO NO EDITOR (pedido de 14/11/2026): ao desenhar o 1º piso (a
 * muralha), o mestre vê o andar de baixo por baixo, para acertar um em cima do
 * outro. Desde 23/12/2026 ("mesmo tendo textura o andar de cima fica sem nada")
 * ele aparece como é: texturas pintadas, terreno, água, paredes e móveis
 * (`andarDeBaixo/pinturaDoAndar.ts`), Borrado ou Nítido como o mestre escolheu
 * neste computador (`stores/andarDeBaixoNoEditorStore.ts`), ou escondido.
 *
 * Desempenho: nada disto é redesenhado a cada quadro. A pintura sai em fatias,
 * fora do palco, e só é refeita quando o andar de baixo muda. Enquanto ela não
 * chega, aparece uma PLANTA simples (chão, salas e paredes). As fichas ficam à
 * parte: a do térreo que anda refaz só a textura pequena delas. No Borrado,
 * cada parte é guardada já borrada (`cacheAsTexture`, lado máximo
 * `LADO_MAXIMO_DA_PLANTA`): o quadro do editor não borra de novo.
 */

/** Lado máximo da textura da planta, em pixels: borrada, mais resolução não aparece. */
const LADO_MAXIMO_DA_PLANTA = 2048
/** O borrão no editor, em casas por altura: distância, sem deixar de reconhecer o móvel e a trilha de baixo (com 0,25 o baú virava mancha). */
const BORRAO_EM_CASAS: Readonly<Record<AlturaDoPiso, number>> = { baixa: 0.05, media: 0.1, alta: 0.2 }
/** Opacidade da planta inteira: guia por baixo, não o piso de cima. */
const ALFA_DA_PLANTA = 0.85
const COR_DA_PAREDE = 0xd9d2c3
const COR_DA_FICHA = 0xe0a44a
const COR_DO_BURACO = 0x1d1d1d
const PASSOS_DA_ELIPSE = 24
/** A folga antes de pintar: a troca de andar já é um quadro pesado, e uma rajada de mudanças vira uma pintura só. */
export const FOLGA_DA_PINTURA_MS = 200
/** Arte que não chegou a tempo: pinta de novo daqui a pouco, no máximo estas vezes. */
const FOLGA_DA_PINTURA_INCOMPLETA_MS = 5000
const TENTATIVAS_DA_PINTURA = 3

export interface EntradaDoPisoDeBaixo {
  /** O mapa recortado no andar de baixo (`mapaDoPiso`). */
  readonly mapa: MapData
  /** O número desse andar. */
  readonly piso: number
  /** A altura do andar em edição, que está acima dele. */
  readonly altura: AlturaDoPiso
  readonly modo: ModoDoAndarDeBaixo
}

export interface PisoDeBaixoNoEditor {
  /** Vai no mundo do editor, logo acima do fundo e abaixo do chão do piso em edição. */
  readonly camada: Container
  /** `null` = nada por baixo agora (térreo, ou exportando a imagem). */
  atualizar(entrada: EntradaDoPisoDeBaixo | null): void
  /** Quem pinta o andar com tudo o que ele tem. Sem ninguém, fica a planta simples. `aoPintar` recebe quanto demorou. */
  ligarPintor(pintar: PintarAndar, aoPintar?: (ms: number) => void): void
}

/** Uma parte da planta guardada em textura, com o borrão e a cor da altura DENTRO do que é guardado. */
interface ParteBorrada {
  readonly guardada: Container
  readonly borrado: Container
  readonly desenho: Graphics
  readonly borrao: BlurFilter
  readonly cor: ColorMatrixFilter
}

function criarParteBorrada(pai: Container): ParteBorrada {
  // Os filtros ficam DENTRO do que é guardado em textura: borra uma vez, não a cada quadro.
  const guardada = new Container()
  const borrado = new Container()
  const desenho = new Graphics()
  borrado.addChild(desenho)
  guardada.addChild(borrado)
  pai.addChild(guardada)
  // `clipToViewport: false`: guardando em textura, o Pixi 8 corta a área do filtro no tamanho da TELA
  // (`rootViewPort`) dividido pela resolução da textura; com a planta reduzida (0,32 num mapa 100x100)
  // só o canto de cima à esquerda do térreo saía, e o resto ficava vazio (o fundo cinza do editor).
  const borrao = new BlurFilter({ strength: 0, quality: 3, resolution: 'inherit', clipToViewport: false })
  const cor = new ColorMatrixFilter({ clipToViewport: false })
  borrado.filters = [borrao, cor]
  return { guardada, borrado, desenho, borrao, cor }
}

/** Aplica o efeito da `altura` e guarda a parte de novo numa textura de `resolucao`. */
function guardarBorrada(parte: ParteBorrada, altura: AlturaDoPiso, grade: number, resolucao: number): void {
  const efeito = EFEITO_DA_ALTURA[altura]
  parte.borrao.strength = BORRAO_EM_CASAS[altura] * grade
  parte.cor.reset()
  parte.cor.brightness(efeito.brilho, true)
  parte.cor.saturate(efeito.saturacao - 1, true)
  parte.borrado.filters = [parte.borrao, parte.cor]
  parte.guardada.tint = 0xffffff
  parte.guardada.cacheAsTexture(false)
  parte.guardada.cacheAsTexture({ resolution: resolucao, antialias: false })
}

/** O brilho da altura como tinta: no Nítido não há filtro nem textura do tamanho do mapa. */
function tintaDaAltura(altura: AlturaDoPiso): number {
  return Math.round(EFEITO_DA_ALTURA[altura].brilho * 255) * 0x010101
}

/** Lugar e tamanho de cada ficha, achatados: duas listas iguais aqui dão a mesma camada de fichas. */
function assinaturaDasFichas(tokens: MapData['tokens']): number[] {
  return tokens.flatMap((t) => [t.x, t.y, t.size])
}

function mesmaLista(a: readonly unknown[] | null, b: readonly unknown[]): boolean {
  return a !== null && a.length === b.length && a.every((v, i) => v === b[i])
}

/**
 * A caixa das fichas com folga para o borrão: a textura guardada tem o tamanho
 * do desenho (o Pixi não soma o `padding` do filtro), e sem folga o borrão de
 * cada ficha sairia cortado num quadrado.
 */
function caixaDasFichas(tokens: MapData['tokens'], grade: number, folga: number): Rectangle {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const t of tokens) {
    const raio = raioDaFicha(t.size, grade)
    minX = Math.min(minX, t.x - raio)
    minY = Math.min(minY, t.y - raio)
    maxX = Math.max(maxX, t.x + raio)
    maxY = Math.max(maxY, t.y + raio)
  }
  return new Rectangle(minX - folga, minY - folga, maxX - minX + folga * 2, maxY - minY + folga * 2)
}

function raioDaFicha(tamanho: number, grade: number): number {
  return (Math.max(0.25, tamanho) * grade * 0.8) / 2
}

export function criarPisoDeBaixoNoEditor(): PisoDeBaixoNoEditor {
  const camada = new Container()
  camada.label = 'piso-de-baixo'
  camada.eventMode = 'none'
  camada.visible = false
  camada.alpha = ALFA_DA_PLANTA
  const chao = criarParteBorrada(camada)
  const nitida = new Container()
  camada.addChild(nitida)
  const fichas = criarParteBorrada(camada)
  let ultimaChaveDoChao: readonly unknown[] | null = null
  let ultimaChaveDasFichas: readonly unknown[] | null = null

  let pintar: PintarAndar | null = null
  let avisarPintura: ((ms: number) => void) | undefined
  let atual: EntradaDoPisoDeBaixo | null = null
  let pintura: { feita: PinturaDoAndar; chave: ChaveDaPintura; mapa: string; piso: number; nitida: boolean } | null = null
  /** O que está sendo pintado, ou esperando a folga. Trocar o objeto cancela o anterior (`vale`). */
  let pedido: { chave: ChaveDaPintura; timer: ReturnType<typeof setTimeout> | null; tentativa: number } | null = null

  const cancelarPedido = (): void => {
    const timer = pedido?.timer ?? null
    if (timer !== null) clearTimeout(timer)
    pedido = null
  }
  const soltarPintura = (): void => {
    pintura?.feita.soltar()
    pintura = null
    // A textura borrada dela vai junto; `mostrarChao` guarda a próxima.
    chao.guardada.cacheAsTexture(false)
    ultimaChaveDoChao = null
  }
  const agendar = (chave: ChaveDaPintura, tentativa: number, folga: number): void => {
    cancelarPedido()
    const este: NonNullable<typeof pedido> = { chave, tentativa, timer: null }
    este.timer = setTimeout(() => {
      este.timer = null
      pintarAgora(este).catch((erro: unknown) => {
        // A planta simples (ou a pintura anterior) fica na tela; a próxima mudança tenta de novo.
        if (pedido === este) pedido = null
        console.warn('[andar-de-baixo] a pintura do andar de baixo falhou; fica a planta simples', erro)
      })
    }, folga)
    pedido = este
  }
  const pintarAgora = async (este: NonNullable<typeof pedido>): Promise<void> => {
    if (pintar === null || atual === null) return
    const { mapa, piso, modo } = atual
    const inicio = performance.now()
    const feita = await pintar({ mapa, piso, nitido: modo === 'nitido', vale: () => pedido === este })
    if (pedido !== este) {
      feita?.soltar()
      return
    }
    pedido = null
    if (feita === null) return
    soltarPintura()
    pintura = { feita, chave: este.chave, mapa: mapa.id, piso, nitida: modo === 'nitido' }
    mostrarChao(atual)
    avisarPintura?.(performance.now() - inicio)
    if (feita.incompleta && este.tentativa < TENTATIVAS_DA_PINTURA) agendar(este.chave, este.tentativa + 1, FOLGA_DA_PINTURA_INCOMPLETA_MS)
  }
  /** Pinta de novo se o que está na tela (ou a caminho) não é mais este andar. */
  const pedirPintura = ({ mapa, piso, modo }: EntradaDoPisoDeBaixo): void => {
    if (pintar === null) return
    const chave = chaveDaPintura(mapa, piso, modo === 'nitido')
    if (pedido !== null && mesmaChave(pedido.chave, chave)) return
    if (pintura !== null && mesmaChave(pintura.chave, chave)) {
      cancelarPedido()
      return
    }
    agendar(chave, 1, FOLGA_DA_PINTURA_MS)
  }

  /** O chão do andar: a pintura dele, ou a planta simples enquanto ela não chega. */
  const mostrarChao = ({ mapa, piso, altura, modo }: EntradaDoPisoDeBaixo): void => {
    // A pintura de um instante atrás serve até a nova ficar pronta; a de outro andar, de outra cena ou de outro modo, não.
    if (pintura !== null && (pintura.mapa !== mapa.id || pintura.piso !== piso || pintura.nitida !== (modo === 'nitido'))) soltarPintura()
    const pintado = pintura?.feita.no
    if (pintado !== undefined && modo === 'nitido') {
      nitida.addChild(pintado)
      nitida.tint = tintaDaAltura(altura)
      chao.guardada.visible = false
      chao.guardada.cacheAsTexture(false)
      ultimaChaveDoChao = null
      return
    }
    chao.guardada.visible = true
    const resolucao = resolucaoDaPlanta(mapa)
    const chaveDoChao = pintado === undefined ? [mapa.floor, mapa.regions, mapa.walls, mapa.grid, mapa.width, mapa.height, mapa.floorStyle.fillColor, altura] : [pintado, altura]
    if (mesmaLista(ultimaChaveDoChao, chaveDoChao)) return
    ultimaChaveDoChao = chaveDoChao
    if (pintado === undefined) desenharChao(chao.desenho, mapa)
    else {
      chao.desenho.clear()
      chao.borrado.addChild(pintado)
    }
    guardarBorrada(chao, altura, mapa.grid, resolucao)
  }

  const mostrarFichas = ({ mapa, altura, modo }: EntradaDoPisoDeBaixo): void => {
    const resolucao = resolucaoDaPlanta(mapa)
    // Pelo lugar das fichas, não pela referência da lista: a ficha do PISO DE CIMA que o mestre arrasta
    // troca a lista inteira do mapa, mas não mexe na planta de baixo.
    const chaveDasFichas = [mapa.grid, altura, modo, resolucao, ...assinaturaDasFichas(mapa.tokens)]
    if (mesmaLista(ultimaChaveDasFichas, chaveDasFichas)) return
    ultimaChaveDasFichas = chaveDasFichas
    desenharFichas(fichas.desenho, mapa)
    fichas.guardada.visible = mapa.tokens.length > 0
    if (mapa.tokens.length === 0 || modo === 'nitido') {
      fichas.guardada.cacheAsTexture(false)
      fichas.borrado.filters = []
      fichas.guardada.tint = tintaDaAltura(altura)
      return
    }
    // Folga de 2x o borrão (o `padding` do `BlurFilter`), em casas do mundo mesmo com a textura reduzida.
    fichas.guardada.boundsArea = caixaDasFichas(mapa.tokens, mapa.grid, (BORRAO_EM_CASAS[altura] * mapa.grid * 2) / resolucao)
    guardarBorrada(fichas, altura, mapa.grid, resolucao)
  }

  const atualizar: PisoDeBaixoNoEditor['atualizar'] = (entrada) => {
    atual = entrada?.modo === 'oculto' ? null : entrada
    camada.visible = atual !== null
    if (atual === null) {
      // No térreo a pintura espera guardada, e a volta é na hora; escondido de propósito, a memória é devolvida.
      cancelarPedido()
      if (entrada !== null) soltarPintura()
      return
    }
    mostrarChao(atual)
    mostrarFichas(atual)
    pedirPintura(atual)
  }

  /** Arte nova no catálogo (o pacote chegou, a imagem do Desenhado abriu): o mapa é o mesmo, a pintura não. */
  const refazerPelaArte = (): void => {
    if (pintura !== null) pintura.chave = []
    if (atual === null) return
    cancelarPedido()
    pedirPintura(atual)
  }
  const pararDeOuvir = [assinarTexturas(refazerPelaArte), assinarDesenhado(() => { if (desenhadoLigado()) refazerPelaArte() })]
  // A camada mora no palco do editor, e o `app.destroy` dele a solta com os filhos: aqui só para o que está fora dele.
  camada.once('destroyed', () => {
    atual = null
    cancelarPedido()
    for (const parar of pararDeOuvir) parar()
  })

  return {
    camada,
    atualizar,
    ligarPintor: (novo, aoPintar) => {
      pintar = novo
      avisarPintura = aoPintar
      if (atual !== null) pedirPintura(atual)
    },
  }
}

/** px da textura guardada por px do mundo: o mapa grande sai reduzido até caber em `LADO_MAXIMO_DA_PLANTA`. */
function resolucaoDaPlanta(mapa: MapData): number {
  return Math.min(1, LADO_MAXIMO_DA_PLANTA / Math.max(1, mapa.width * mapa.grid, mapa.height * mapa.grid))
}

/** Os pontos de `pontos` girados `graus` em volta de (`cx`, `cy`), achatados para o `poly` do Pixi. */
function girados(pontos: readonly { x: number; y: number }[], cx: number, cy: number, graus: number): number[] {
  const rad = (graus * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return pontos.flatMap((p) => {
    const dx = p.x - cx
    const dy = p.y - cy
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]
  })
}

/** Uma peça do chão, aproximada pela forma (sem borda irregular nem arredondamento: vai borrada). */
function desenharPeca(g: Graphics, peca: FloorPiece, cor: number): void {
  const s = peca.shape
  const giro = peca.rotation ?? 0
  switch (s.kind) {
    case 'rect': {
      const cantos = [
        { x: s.cx - s.w / 2, y: s.cy - s.h / 2 },
        { x: s.cx + s.w / 2, y: s.cy - s.h / 2 },
        { x: s.cx + s.w / 2, y: s.cy + s.h / 2 },
        { x: s.cx - s.w / 2, y: s.cy + s.h / 2 },
      ]
      g.poly(girados(cantos, s.cx, s.cy, giro), true).fill({ color: cor })
      return
    }
    case 'ellipse': {
      const pontos = Array.from({ length: PASSOS_DA_ELIPSE }, (_, i) => {
        const a = (i / PASSOS_DA_ELIPSE) * Math.PI * 2
        return { x: s.cx + Math.cos(a) * s.rx, y: s.cy + Math.sin(a) * s.ry }
      })
      g.poly(girados(pontos, s.cx, s.cy, giro), true).fill({ color: cor })
      return
    }
    case 'polygon': {
      const lados = Math.max(3, Math.round(s.sides))
      const pontos = Array.from({ length: lados }, (_, i) => {
        const a = (i / lados) * Math.PI * 2 - Math.PI / 2
        return { x: s.cx + Math.cos(a) * s.radius, y: s.cy + Math.sin(a) * s.radius }
      })
      g.poly(girados(pontos, s.cx, s.cy, giro), true).fill({ color: cor })
      return
    }
    case 'corridor': {
      for (let i = 1; i < s.points.length; i += 1) {
        const a = s.points[i - 1]
        const b = s.points[i]
        if (a === undefined || b === undefined) continue
        g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: Math.max(1, (a.width + b.width) / 2), color: cor, cap: 'round', join: 'round' })
      }
      return
    }
    case 'blocos': {
      for (const c of s.cells) g.rect(c.col * s.cell, c.row * s.cell, s.cell, s.cell)
      if (s.cells.length > 0) g.fill({ color: cor })
      return
    }
    case 'poly': {
      if (s.points.length < 3) return
      const xs = s.points.map((p) => p.x)
      const ys = s.points.map((p) => p.y)
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2
      g.poly(girados(s.points, cx, cy, giro), true).fill({ color: cor })
      return
    }
  }
}

/** O chão da planta do piso de baixo: chão na ordem (o buraco por cima), salas e paredes. */
function desenharChao(g: Graphics, mapa: MapData): void {
  g.clear()
  const corDoChao = new Color(mapa.floorStyle.fillColor).toNumber()
  for (const peca of mapa.floor) {
    if (peca.hidden === true) continue
    desenharPeca(g, peca, peca.op === 'subtract' ? COR_DO_BURACO : peca.fillColor === undefined ? corDoChao : new Color(peca.fillColor).toNumber())
  }
  for (const sala of mapa.regions) {
    if (sala.points.length < 3) continue
    const pontos = sala.points.flatMap((p) => [p.x, p.y])
    g.poly(pontos, true).fill({ color: new Color(sala.fillColor).toNumber(), alpha: 0.55 })
  }
  const largura = Math.max(2, mapa.grid * 0.12)
  for (const w of mapa.walls) g.moveTo(w.x1, w.y1).lineTo(w.x2, w.y2)
  if (mapa.walls.length > 0) g.stroke({ width: largura, color: COR_DA_PAREDE, cap: 'round' })
}

/** As fichas da planta do piso de baixo, à parte do chão (`assinaturaDasFichas`). */
function desenharFichas(g: Graphics, mapa: MapData): void {
  g.clear()
  for (const t of mapa.tokens) g.circle(t.x, t.y, raioDaFicha(t.size, mapa.grid))
  if (mapa.tokens.length > 0) g.fill({ color: COR_DA_FICHA })
}

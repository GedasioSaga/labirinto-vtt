import { CanvasSource, Container, Graphics, Sprite, Texture, type Ticker } from 'pixi.js'
import {
  ANCORA_X,
  ANCORA_Y,
  ANCORA_Y_DA_MARCA,
  LADO_DA_MARCA_CASAS,
  LADO_DO_BONECO_CASAS,
  degrauDoCarimbo,
  type SinalDaMarca,
  type PosturaDoBoneco,
  texturaDoBoneco,
  texturasDasMarcas,
} from './bonecoDaGente'
import { AMPLITUDE_PARADA, novoPasso, passoNoQuadro, type PassoVivo } from './passoDoBoneco'
import { lerAparencia } from '../../lib/vida/gente/aparencia'
import { SONDA_LIGADA } from '../../lib/sondaDeDesempenho'

/**
 * A CAMADA DA VIDA (R0.3 da rotina de NPC): a gente de fundo, os cones dos guardas, as ondas do barulho e as marcas
 * "?"/"!" sobre a cabeça, num container só (as marcas podem ir para outra faixa, acima das fichas: `paiDasMarcas`). É a MESMA camada no mestre (`pixi/canvas/desenho/genteNoMapa.ts`) e na
 * jogadora (`player/vista/genteNaCena.ts`); quem chama já entrega tudo em px de mundo, recortado para quem vê.
 *
 * Por tique (5 por segundo) entra a lista nova; entre um tique e o outro, cada boneco desliza em linha reta e balança
 * o corpo (o do protótipo). Sem nada a mostrar, a camada fica vazia e o relógio não roda: mapa sem vida não paga nada.
 * Sem store, sem rede: só desenha o que recebe.
 */

/** Um boneco a desenhar: `id` estável enquanto ele estiver à vista (o número dele na jogadora, o id no mestre). */
export interface PessoaNoDesenho {
  readonly id: number
  readonly x: number
  readonly y: number
  readonly aparencia: number
  /** Cidade viva, C4: sentado numa cadeira (o boneco sentado, sem balanço). Ausente = em pé. */
  readonly sentado?: boolean
  /** Deitado na cama (o morador): para onde a cabeça aponta, em radianos. Ausente = de pé ou sentado. */
  readonly deitado?: number
}

/** Um cone de guarda: `[ox, oy, x1, y1, x2, y2, ...]` em px de mundo, a ponta primeiro. */
export type ConeNoDesenho = readonly number[]

/** Uma marca sobre a cabeça de uma ficha (que segue a ficha de tique em tique). */
export interface MarcaNoDesenho {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly sinal: SinalDaMarca
}

/**
 * Uma onda do barulho, casa por casa (o `onda` do protótipo): o custo até cada casa de uma caixa, `-1` onde o som não
 * chega (ou onde quem vê não vê). A frente anda 16 casas por segundo e some em 1,8 s depois de meio segundo.
 */
export interface OndaNoDesenho {
  readonly id: number
  readonly coluna: number
  readonly linha: number
  readonly largura: number
  readonly altura: number
  readonly custo: Float32Array
  readonly alcance: number
}

export interface VidaNoDesenho {
  readonly gente: readonly PessoaNoDesenho[]
  readonly cones: readonly ConeNoDesenho[]
  readonly marcas: readonly MarcaNoDesenho[]
  readonly ondas: readonly OndaNoDesenho[]
}

export const VIDA_VAZIA: VidaNoDesenho = { gente: [], cones: [], marcas: [], ondas: [] }

export interface CamadaDaGente {
  readonly container: Container
  /** Um tique novo: `casa` é o tamanho da casa em px de mundo. */
  mostrar(vida: VidaNoDesenho, casa: number): void
  destruir(): void
  /** Quanto o último `mostrar` levou (ms), para a medida do R0.3. */
  readonly ultimoMostrarMs: number
  /** Cada `mostrar` (ms), só com a sonda ligada: o spec `desempenho/peso-da-rotina.spec.ts` lê. */
  readonly mostrarMs: number[]
  /** Quantos bonecos estão na tela agora. */
  readonly quantas: number
  /** Quantos cones estão desenhados agora. */
  readonly quantosCones: number
  /** Só com a sonda ligada: o pedaço de cada `mostrar` gasto nos cones, nas marcas e nas ondas (ms). */
  readonly avisosMs: number[]
  /** Quantas marcas e quantas ondas novas chegaram e foram desenhadas desde o começo (a medida do R0.3). */
  readonly marcasDesenhadas: number
  readonly ondasDesenhadas: number
  /** O lado do carimbo em uso (px da tela) e quantas vezes o zoom trocou de carimbo (a prova da volta 3 lê). */
  readonly ladoDoCarimbo: number
  readonly trocasDeCarimbo: number
}

export interface OpcoesDaCamadaDaGente {
  /** O relógio por quadro (no mestre, o `desenho.relogio`, que pede o quadro enquanto há alguém inscrito). */
  ticker: Pick<Ticker, 'add' | 'remove'>
  reducedMotion: () => boolean
  agora?: () => number
  /** Onde as marcas moram. Ausente = junto com a gente, embaixo das fichas. */
  paiDasMarcas?: Container
  /** Onde a ficha `id` está desenhada agora; `null` = fora da tela, e a marca dela some no mesmo quadro. */
  ondeEstaAFicha?: (id: string) => { readonly x: number; readonly y: number } | null
}

/**
 * O deslize dura o intervalo entre os dois últimos tiques (perto de 200 ms) para as marcas, e entre as duas últimas
 * mudanças da gente (perto de 400 ms) para os bonecos, dentro destes limites.
 */
const DESLIZE_MIN_MS = 120
const DESLIZE_MAX_MS = 600
const DESLIZE_PADRAO_MS = 200
/** Andou menos que isto (casas) no tique: está parado e não balança. */
const PARADO_CASAS = 0.02
/** As ondas (o protótipo): a frente em casas por segundo, o tempo cheio e o sumiço. */
const FRENTE_CASAS_POR_S = 16
const ONDA_CHEIA_S = 0.5
const ONDA_SOME_S = 1.8
const COR_DA_ONDA: readonly [number, number, number] = [226, 100, 90]
/** O cone: a mesma tinta dos olhos do guarda do editor (`drawNpcWatch.ts`). */
const COR_DO_CONE = 0xf2c94c
const ALFA_DO_CONE = 0.14
const ALFA_DO_CONTORNO_DO_CONE = 0.45
/** A marca entra crescendo de 80% em 0,16 s e aparece em 0,1 s (o protótipo). */
const MARCA_CRESCE_S = 0.16
const MARCA_APARECE_S = 0.1
/** O zoom parado há este tempo pinta o atlas do tamanho novo (a roda não repinta a cada degrau). */
const ESPERA_DO_ZOOM_MS = 150

interface Deslize {
  sprite: Sprite
  deX: number
  deY: number
  paraX: number
  paraY: number
  desde: number
  andando: boolean
}

/**
 * O boneco desliza no intervalo entre duas mudanças da GENTE (`duracao`, ms), não entre dois `mostrar`: a gente anda a
 * cada 400 ms (escada do R0.3, degrau 3), e o `mostrar` vem a cada tique (os cones) ou quando outra coisa da tela muda.
 * Um `mostrar` com o boneco no mesmo alvo não mexe no deslize dele.
 */
interface Pessoa extends Deslize {
  duracao: number
  /** O balanço do passo (`passoDoBoneco.ts`) e a força dele, que vem da área pela aparência. */
  passo: PassoVivo
  forca: number
  /** A aparência do fio: escolhe a textura de novo quando o zoom troca o tamanho do carimbo. */
  aparencia: number
  /** Sentado ou deitado: a textura dele, sem balanço. */
  postura: PosturaDoBoneco
  /** O giro de quem está deitado, com a cabeça para o travesseiro; 0 nos outros. */
  giro: number
}

interface MarcaViva extends Omit<Deslize, 'andando'> {
  nasceu: number
  sinal: SinalDaMarca
  /** O quanto a marca já cresceu (0,8 a 1), para a escala acompanhar o zoom. */
  cresce: number
}

interface OndaViva {
  readonly onda: OndaNoDesenho
  readonly nasceu: number
  readonly tela: HTMLCanvasElement | null
  readonly pixels: ImageData | null
  readonly fonte: CanvasSource | null
  readonly sprite: Sprite
}

export function criarCamadaDaGente(opcoes: OpcoesDaCamadaDaGente): CamadaDaGente {
  const agora = opcoes.agora ?? (() => performance.now())
  const container = new Container()
  container.eventMode = 'none'
  container.label = 'vida'
  const cones = new Graphics()
  const ondasNo = new Container()
  const pessoasNo = new Container()
  const marcasNo = new Container()
  container.addChild(cones, ondasNo, pessoasNo)
  ;(opcoes.paiDasMarcas ?? container).addChild(marcasNo)

  const pessoas = new Map<number, Pessoa>()
  const sobra: Sprite[] = []
  const marcas = new Map<string, MarcaViva>()
  const ondas = new Map<number, OndaViva>()
  let casa = 1
  let ultimoTique: number | null = null
  let deslizeMs = DESLIZE_PADRAO_MS
  /** Quando a gente mudou pela última vez (algum boneco com alvo novo) e o intervalo entre as duas últimas mudanças. */
  let ultimaMudancaDaGente: number | null = null
  let cadenciaDaGente = DESLIZE_PADRAO_MS
  let ligado = false
  /** O instante do último quadro do relógio (para o passo); `null` com o relógio parado. */
  let ultimoQuadro: number | null = null
  let ultimoMostrarMs = 0
  let conesDesenhados = 0
  const mostrarMs: number[] = []
  const avisosMs: number[] = []
  let marcasDesenhadas = 0
  let ondasDesenhadas = 0
  /**
   * O TAMANHO NA TELA (volta 3 do conselho: o boneco saía borrado). `zoom` é px do aparelho por px de mundo, lido do
   * container a cada quadro desenhado. As texturas em uso têm `ladoDoBoneco` e `ladoDaMarca` px; a escala põe o boneco
   * no pixel inteiro mais perto do tamanho de agora, então, com a textura do zoom de agora, 1 texel = 1 px.
   */
  let resolucao = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  let zoom = resolucao
  let zoomVisto = false
  let ladoDoBoneco = 0
  let ladoDaMarca = 0
  let ladoPedido: number | null = null
  let pedidoDesde = 0
  let trocasDeCarimbo = 0

  const ladosNaTela = (): { boneco: number; marca: number } => ({
    boneco: degrauDoCarimbo(LADO_DO_BONECO_CASAS * casa * zoom),
    marca: degrauDoCarimbo(LADO_DA_MARCA_CASAS * casa * zoom),
  })
  const escalaDoBoneco = (): number => ladosNaTela().boneco / (zoom * ladoDoBoneco)
  const escalaDaMarca = (cresce: number): number => (cresce * ladosNaTela().marca) / (zoom * ladoDaMarca)
  const reescalar = (): void => {
    const escala = escalaDoBoneco()
    for (const p of pessoas.values()) p.sprite.scale.set(escala)
    for (const m of marcas.values()) m.sprite.scale.set(escalaDaMarca(m.cresce))
  }
  /** Todos os bonecos e marcas passam juntos para as texturas do tamanho de agora. */
  const trocarOsCarimbos = (): void => {
    const lados = ladosNaTela()
    ladoDoBoneco = lados.boneco
    ladoDaMarca = lados.marca
    ladoPedido = null
    trocasDeCarimbo += 1
    for (const p of pessoas.values()) p.sprite.texture = texturaDoBoneco(p.aparencia, ladoDoBoneco, p.postura)
    for (const m of marcas.values()) m.sprite.texture = texturasDasMarcas(ladoDaMarca)[m.sinal]
  }
  /**
   * O zoom mudou? A escala acompanha na hora (o boneco cresce com a câmera); o atlas do tamanho novo só é pintado com o
   * tamanho parado há `ESPERA_DO_ZOOM_MS`. O primeiro quadro desenhado troca na hora (antes dele o zoom é um palpite).
   */
  const conferirOZoom = (desenhando: boolean): void => {
    const mundo = container.worldTransform
    const novo = Math.hypot(mundo.a, mundo.b) * resolucao
    if (!(novo > 0)) return
    const mudou = novo !== zoom
    zoom = novo
    const alvo = ladosNaTela().boneco
    const primeiro = ladoDoBoneco === 0 || (desenhando && !zoomVisto)
    if (desenhando) zoomVisto = true
    if (alvo === ladoDoBoneco) ladoPedido = null
    else if (primeiro || (ladoPedido === alvo && agora() - pedidoDesde >= ESPERA_DO_ZOOM_MS)) {
      trocarOsCarimbos()
      reescalar()
      return
    } else if (ladoPedido !== alvo) {
      ladoPedido = alvo
      pedidoDesde = agora()
    }
    if (mudou) reescalar()
  }
  /**
   * A marca vai na cabeça da ficha DESENHADA, a cada quadro que sai: no deslize próprio, no compasso do tique, ela se
   * adiantava ou se atrasava da ficha e entrava por baixo do balão da fala. Sem a ficha na tela, a marca também não fica.
   */
  const seguirAsFichas = (): void => {
    if (opcoes.ondeEstaAFicha === undefined) return
    for (const [id, m] of marcas) {
      const la = opcoes.ondeEstaAFicha(id)
      m.sprite.visible = la !== null
      if (la !== null) m.sprite.position.set(la.x, la.y)
    }
  }
  container.onRender = (renderer) => {
    resolucao = renderer.resolution
    conferirOZoom(true)
    seguirAsFichas()
  }

  const ligar = (): void => {
    if (ligado) return
    ligado = true
    opcoes.ticker.add(quadro)
  }
  const desligar = (): void => {
    if (!ligado) return
    ligado = false
    opcoes.ticker.remove(quadro)
  }

  const novoBoneco = (): Sprite => {
    const s = sobra.pop() ?? new Sprite(Texture.WHITE)
    s.anchor.set(ANCORA_X, ANCORA_Y)
    s.alpha = 0.94
    s.roundPixels = true
    s.visible = true
    pessoasNo.addChild(s)
    return s
  }

  function quadro(): void {
    const t = agora()
    const dtMs = ultimoQuadro === null ? 0 : t - ultimoQuadro
    ultimoQuadro = t
    const calmo = opcoes.reducedMotion()
    let mexe = false
    for (const p of pessoas.values()) {
      const k = Math.min(1, (t - p.desde) / p.duracao)
      const x = p.deX + (p.paraX - p.deX) * k
      const y = p.deY + (p.paraY - p.deY) * k
      // Anda enquanto desliza; a velocidade (casas/s) dá o ritmo do passo e o lado para onde o corpo pende.
      const andando = p.andando && k < 1 && p.postura === 'emPe'
      const porS = casa > 0 && p.duracao > 0 ? 1000 / (casa * p.duracao) : 0
      const pose = passoNoQuadro(p.passo, {
        dtMs,
        andando,
        velocidade: Math.hypot(p.paraX - p.deX, p.paraY - p.deY) * porS,
        velocidadeX: (p.paraX - p.deX) * porS,
        forca: p.forca,
        calmo,
      })
      p.sprite.position.set(x, y - pose.subida * casa)
      p.sprite.rotation = p.postura === 'deitado' ? p.giro : pose.giro
      if (andando || k < 1 || p.passo.amplitude > AMPLITUDE_PARADA) mexe = true
    }
    for (const m of marcas.values()) {
      const k = Math.min(1, (t - m.desde) / deslizeMs)
      m.sprite.position.set(m.deX + (m.paraX - m.deX) * k, m.deY + (m.paraY - m.deY) * k)
      const idade = (t - m.nasceu) / 1000
      const cresce = calmo || idade >= MARCA_CRESCE_S ? 1 : 0.8 + 0.2 * (1 - (1 - idade / MARCA_CRESCE_S) ** 3)
      m.cresce = cresce
      m.sprite.scale.set(escalaDaMarca(cresce))
      m.sprite.alpha = calmo ? 1 : Math.min(1, idade / MARCA_APARECE_S)
      if (k < 1 || idade < MARCA_CRESCE_S) mexe = true
    }
    for (const viva of ondas.values()) {
      if (pintarOnda(viva, (t - viva.nasceu) / 1000, calmo)) mexe = true
      else {
        viva.sprite.destroy()
        viva.fonte?.destroy()
        ondas.delete(viva.onda.id)
      }
    }
    if (!mexe) {
      desligar()
      ultimoQuadro = null
    }
  }

  const mostrarGente = (lista: readonly PessoaNoDesenho[], t: number): void => {
    const vistos = new Set<number>()
    const escala = escalaDoBoneco()
    // A gente mudou (alguém com alvo novo)? Então o deslize de quem mudou dura o intervalo entre as duas últimas mudanças.
    const mudou = lista.some((p) => {
      const antes = pessoas.get(p.id)
      return antes === undefined || antes.paraX !== p.x || antes.paraY !== p.y
    })
    if (mudou) {
      const intervalo = ultimaMudancaDaGente === null ? null : t - ultimaMudancaDaGente
      if (intervalo !== null && intervalo <= DESLIZE_MAX_MS) cadenciaDaGente = Math.max(DESLIZE_MIN_MS, intervalo)
      ultimaMudancaDaGente = t
    }
    for (const p of lista) {
      vistos.add(p.id)
      const antes = pessoas.get(p.id)
      const postura: PosturaDoBoneco = p.deitado !== undefined ? 'deitado' : p.sentado === true ? 'sentado' : 'emPe'
      // O boneco deitado é pintado com a cabeça para cima (-90 graus).
      const giro = p.deitado === undefined ? 0 : p.deitado + Math.PI / 2
      const textura = texturaDoBoneco(p.aparencia, ladoDoBoneco, postura)
      const forca = lerAparencia(p.aparencia).forcaDoBalanco
      if (antes === undefined) {
        const sprite = novoBoneco()
        sprite.texture = textura
        sprite.scale.set(escala)
        sprite.position.set(p.x, p.y)
        sprite.rotation = giro
        pessoas.set(p.id, { sprite, deX: p.x, deY: p.y, paraX: p.x, paraY: p.y, desde: t, andando: false, duracao: cadenciaDaGente, passo: novoPasso(p.id), forca, aparencia: p.aparencia, postura, giro })
        continue
      }
      antes.sprite.texture = textura
      if (antes.postura !== postura || antes.giro !== giro) antes.sprite.rotation = giro
      antes.postura = postura
      antes.giro = giro
      antes.sprite.scale.set(escala)
      antes.forca = forca
      antes.aparencia = p.aparencia
      // O mesmo alvo: o deslize dele segue como estava; se já chegou, parou de andar (e de balançar).
      if (antes.paraX === p.x && antes.paraY === p.y) {
        if (t - antes.desde >= antes.duracao) antes.andando = false
        continue
      }
      const k = Math.min(1, (t - antes.desde) / antes.duracao)
      const x = antes.deX + (antes.paraX - antes.deX) * k
      const y = antes.deY + (antes.paraY - antes.deY) * k
      antes.duracao = cadenciaDaGente
      antes.andando = Math.hypot(p.x - x, p.y - y) > PARADO_CASAS * casa
      antes.deX = x
      antes.deY = y
      antes.paraX = p.x
      antes.paraY = p.y
      antes.desde = t
    }
    for (const [id, p] of pessoas) {
      if (vistos.has(id)) continue
      pessoasNo.removeChild(p.sprite)
      p.sprite.visible = false
      sobra.push(p.sprite)
      pessoas.delete(id)
    }
  }

  const mostrarMarcas = (lista: readonly MarcaNoDesenho[], t: number): void => {
    const vistas = new Set<string>()
    for (const m of lista) {
      vistas.add(m.id)
      const textura = texturasDasMarcas(ladoDaMarca)[m.sinal]
      const antes = marcas.get(m.id)
      if (antes === undefined) {
        const sprite = new Sprite(textura)
        const cresce = opcoes.reducedMotion() ? 1 : 0.8
        sprite.anchor.set(0.5, ANCORA_Y_DA_MARCA)
        sprite.roundPixels = true
        sprite.position.set(m.x, m.y)
        sprite.scale.set(escalaDaMarca(cresce))
        marcasNo.addChild(sprite)
        marcas.set(m.id, { sprite, deX: m.x, deY: m.y, paraX: m.x, paraY: m.y, desde: t, nasceu: t, sinal: m.sinal, cresce })
        marcasDesenhadas += 1
        continue
      }
      const k = Math.min(1, (t - antes.desde) / deslizeMs)
      antes.sprite.texture = textura
      antes.sinal = m.sinal
      antes.deX += (antes.paraX - antes.deX) * k
      antes.deY += (antes.paraY - antes.deY) * k
      antes.paraX = m.x
      antes.paraY = m.y
      antes.desde = t
    }
    for (const [id, m] of marcas) {
      if (vistas.has(id)) continue
      m.sprite.destroy()
      marcas.delete(id)
    }
  }

  const mostrarCones = (lista: readonly ConeNoDesenho[]): void => {
    if (lista.length === 0 && conesDesenhados === 0) return
    cones.clear()
    for (const cone of lista) {
      if (cone.length < 6) continue
      cones.poly([...cone], true)
    }
    if (lista.length > 0) cones.fill({ color: COR_DO_CONE, alpha: ALFA_DO_CONE }).stroke({ color: COR_DO_CONE, alpha: ALFA_DO_CONTORNO_DO_CONE, width: 0.03 * casa })
    conesDesenhados = lista.length
  }

  const mostrarOndas = (lista: readonly OndaNoDesenho[], t: number): void => {
    for (const onda of lista) {
      if (ondas.has(onda.id) || onda.largura <= 0 || onda.altura <= 0) continue
      const tela = typeof document === 'undefined' ? null : document.createElement('canvas')
      const q = tela?.getContext('2d') ?? null
      if (tela !== null) {
        tela.width = onda.largura
        tela.height = onda.altura
      }
      const fonte = tela === null || q === null ? null : new CanvasSource({ resource: tela, scaleMode: 'nearest' })
      const sprite = new Sprite(fonte === null ? Texture.EMPTY : new Texture({ source: fonte }))
      sprite.position.set(onda.coluna * casa, onda.linha * casa)
      sprite.scale.set(casa)
      ondasNo.addChild(sprite)
      ondas.set(onda.id, { onda, nasceu: t, tela, pixels: q === null ? null : q.createImageData(onda.largura, onda.altura), fonte, sprite })
      ondasDesenhadas += 1
    }
  }

  return {
    container,
    get ultimoMostrarMs() {
      return ultimoMostrarMs
    },
    mostrarMs,
    get quantas() {
      return pessoas.size
    },
    get quantosCones() {
      return conesDesenhados
    },
    avisosMs,
    get marcasDesenhadas() {
      return marcasDesenhadas
    },
    get ondasDesenhadas() {
      return ondasDesenhadas
    },
    get ladoDoCarimbo() {
      return ladoDoBoneco
    },
    get trocasDeCarimbo() {
      return trocasDeCarimbo
    },
    mostrar(vida, novaCasa) {
      const comeco = performance.now()
      const t = agora()
      if (novaCasa > 0) casa = novaCasa
      conferirOZoom(false)
      if (ultimoTique !== null) deslizeMs = Math.min(DESLIZE_MAX_MS, Math.max(DESLIZE_MIN_MS, t - ultimoTique))
      ultimoTique = vida.gente.length > 0 ? t : null
      mostrarGente(vida.gente, t)
      const comecoDosAvisos = performance.now()
      mostrarMarcas(vida.marcas, t)
      mostrarCones(vida.cones)
      mostrarOndas(vida.ondas, t)
      if (SONDA_LIGADA) avisosMs.push(performance.now() - comecoDosAvisos)
      if (pessoas.size > 0 || marcas.size > 0 || ondas.size > 0) ligar()
      ultimoMostrarMs = performance.now() - comeco
      if (SONDA_LIGADA) mostrarMs.push(ultimoMostrarMs)
    },
    destruir() {
      desligar()
      marcasNo.destroy({ children: true })
      container.destroy({ children: true })
      for (const s of sobra) s.destroy()
      for (const o of ondas.values()) o.fonte?.destroy()
      pessoas.clear()
      marcas.clear()
      ondas.clear()
    },
  }
}

/** Pinta a onda no instante `idade` (s); `false` = já sumiu. */
function pintarOnda(viva: OndaViva, idade: number, calmo: boolean): boolean {
  const some = Math.max(0, 1 - Math.max(0, idade - ONDA_CHEIA_S) / ONDA_SOME_S)
  if (some <= 0) return false
  const { onda, pixels, fonte, tela } = viva
  if (pixels === null || fonte === null || tela === null) return true
  const frente = calmo ? Number.POSITIVE_INFINITY : idade * FRENTE_CASAS_POR_S
  const dados = pixels.data
  const [r, g, b] = COR_DA_ONDA
  for (let i = 0; i < onda.custo.length; i += 1) {
    const d = onda.custo[i] ?? -1
    const o = i * 4
    if (d < 0 || d > frente) {
      dados[o + 3] = 0
      continue
    }
    const borda = Math.max(0, 1 - (frente - d) / 3)
    dados[o] = r
    dados[o + 1] = g
    dados[o + 2] = b
    dados[o + 3] = Math.round(255 * ((1 - d / onda.alcance) * 0.2 + 0.05 + borda * 0.2) * some)
  }
  tela.getContext('2d')?.putImageData(pixels, 0, 0)
  fonte.update()
  return true
}

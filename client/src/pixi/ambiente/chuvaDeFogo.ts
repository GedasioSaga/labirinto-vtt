import { CanvasSource, Container, Graphics, Particle, ParticleContainer, Rectangle, Texture } from 'pixi.js'
import type { AbrigoDoAmbiente } from '../../lib/abrigoDoAmbiente'
import {
  AJUSTE_DA_CHUVA_DE_FOGO,
  criarTesteDoAbrigo,
  pedrasNoInstante,
  type EntradaDaChuvaDeFogo,
  type PedraDeFogo,
  type VistaDaChuva,
} from '../../regras/chuvaDeFogo'
import type { RegionPoint } from '../../types/map'

/**
 * CHUVA DE FOGO no palco (mecânica 7, 15/12/2026): pedras de fogo caindo, com
 * rastro e brilho, a sombra que cresce no chão antes da batida, o clarão e as
 * faíscas da batida e a marca de queimado que some devagar. O movimento é o
 * de `regras/chuvaDeFogo.ts` (a mesma pedra no mestre e no jogador); aqui só se
 * desenha, num `ParticleContainer` com um atlas pintado uma vez por código.
 *
 * - Estilo Meio-Termo: laranja queimado e brasa, sem neon; a marca é carvão.
 * - `drawAmbiente.ts` cria, põe a camada dele e chama: `definir` na entrada,
 *   `quadro` antes de cada desenho, `passo` no relógio e `setAbrigo`.
 * - Sem pedra para mostrar, a camada fica invisível e o quadro não conta nada.
 */

/** OS NÚMEROS DO DESENHO (casas = o lado da casa do mapa). */
export const DESENHO_DA_CHUVA_DE_FOGO = {
  /** Volta 2 (conselho): a pedra lia como um ponto de 2 a 3 px no chão claro. Pedra, brilho e rastro cresceram. */
  pedraEmCasas: 0.48,
  brilhoEmCasas: 1.5,
  /** O miolo quente do brilho, em fração do brilho. */
  nucleoNoBrilho: 0.5,
  rastroLarguraEmCasas: 0.42,
  /** O rastro cresce com a velocidade: do começo da queda até a batida. */
  rastroEmCasas: [1.3, 3.4],
  sombraEmCasas: [0.34, 0.7],
  /** Volta 3 (depois da aprovação): a marca chamava mais atenção que as fichas; ficou menor e mais fraca. */
  marcaEmCasas: 0.55,
  /** A marca chega em `marcaChegaS` e some devagar até o fim de `marcaS` (regra). */
  marcaChegaS: 0.15,
  /** A brasa da marca, em casas. */
  brasaEmCasas: 0.55,
  /** O clarão nasce em `claraoEmCasas` e abre `claraoAbreEmCasasPorS` por segundo. */
  claraoEmCasas: 0.8,
  claraoAbreEmCasasPorS: 4,
  /** A força de cada peça (alfa de 0 a 1, antes do aparecer e sumir da chuva). */
  alfas: { sombra: 0.4, rastro: 0.92, brilho: 0.55, nucleo: 0.8, marca: 0.4, brasa: 0.65, clarao: 0.8 },
  /** O giro da pedra durante a queda (voltas inteiras de 2π na queda toda). */
  giroNaQueda: 5,
  /** Os embaralhadores das faíscas (o mesmo desenho no mestre e no jogador): ângulo torto, folga do ângulo e da velocidade. */
  sementes: { angulo: 12.9898, mistura: 78.233, folgaDoAngulo: 0.5, velocidade: 0.37 },
  /** O clarão da batida, as faíscas (quantas, a que velocidade em casas/s, o tamanho) e a brasa da marca (s). */
  claraoS: 0.2,
  faiscas: 5,
  faiscaVelocidade: [1.4, 2.6],
  faiscaEmCasas: 0.11,
  brasaS: 1.1,
  /** Quanto leva para a chuva aparecer e sumir (constante de tempo, s; as mesmas do Ambiente). */
  aparecerS: 0.3,
  sumirS: 0.1,
  cores: {
    rastro: 0xe0843c,
    brilho: 0xc9602a,
    nucleo: 0xffc887,
    sombra: 0x24160e,
    clarao: 0xffb766,
    faisca: 0xffd59a,
    brasa: 0xc4501f,
  },
} as const

const VOLTA = Math.PI * 2

/** O lado de cada peça do atlas, em px. */
export const LADO = 64
const CELULAS = ['rastro', 'brilho', 'pedra', 'marca'] as const
export type Celula = (typeof CELULAS)[number]

/** Pinta as quatro peças numa tela só (o `ParticleContainer` pede uma fonte para todas). A erupção do vulcão usa as mesmas. */
export function pintarAtlas(): Record<Celula, Texture> {
  const tela = document.createElement('canvas')
  tela.width = LADO * CELULAS.length
  tela.height = LADO
  const g = tela.getContext('2d')
  if (g === null) return { rastro: Texture.WHITE, brilho: Texture.WHITE, pedra: Texture.WHITE, marca: Texture.WHITE }
  const meio = LADO / 2
  // O rastro: uma gota comprida, fina em cima e cheia embaixo (a cabeça fica embaixo, junto da pedra).
  const rastro = g.createLinearGradient(0, 0, 0, LADO)
  rastro.addColorStop(0, 'rgba(255,255,255,0)')
  rastro.addColorStop(0.55, 'rgba(255,255,255,0.35)')
  rastro.addColorStop(1, 'rgba(255,255,255,0.95)')
  g.fillStyle = rastro
  g.beginPath()
  g.moveTo(meio, 0)
  g.quadraticCurveTo(meio + 9, LADO * 0.7, meio + 7, LADO - 8)
  g.arc(meio, LADO - 8, 7, 0, Math.PI)
  g.quadraticCurveTo(meio - 9, LADO * 0.7, meio, 0)
  g.fill()
  // O brilho: um disco macio, branco (a cor vem do tom de cada partícula).
  const x1 = LADO
  const brilho = g.createRadialGradient(x1 + meio, meio, 0, x1 + meio, meio, meio)
  brilho.addColorStop(0, 'rgba(255,255,255,1)')
  brilho.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  brilho.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = brilho
  g.fillRect(x1, 0, LADO, LADO)
  // A pedra: miolo quente, borda de rocha escura, pintada na cor (sem tom).
  const x2 = LADO * 2
  const pedra = g.createRadialGradient(x2 + meio - 5, meio - 5, 2, x2 + meio, meio, meio - 4)
  pedra.addColorStop(0, '#fff0cc')
  pedra.addColorStop(0.3, '#f6a35a')
  pedra.addColorStop(0.68, '#b5481d')
  pedra.addColorStop(0.92, '#4b2113')
  pedra.addColorStop(1, 'rgba(60,26,14,0)')
  g.fillStyle = pedra
  g.beginPath()
  g.arc(x2 + meio, meio, meio - 4, 0, VOLTA)
  g.fill()
  // A marca de queimado (volta 2: lia como sujeira, perto da sombra dos bonecos): chão CHAMUSCADO. Miolo de fuligem,
  // um anel de chão queimado avermelhado, respingos finos em estrela e cinza clara na beira. O mesmo desenho sempre.
  const x3 = LADO * 3
  const cx = x3 + meio
  const marca = g.createRadialGradient(cx, meio, 0, cx, meio, meio)
  marca.addColorStop(0, 'rgba(20,13,9,0.9)')
  marca.addColorStop(0.3, 'rgba(38,22,13,0.78)')
  marca.addColorStop(0.55, 'rgba(104,46,20,0.5)')
  marca.addColorStop(0.8, 'rgba(120,70,40,0.16)')
  marca.addColorStop(1, 'rgba(120,70,40,0)')
  g.fillStyle = marca
  g.fillRect(x3, 0, LADO, LADO)
  g.strokeStyle = 'rgba(28,17,11,0.55)'
  g.lineCap = 'round'
  for (let i = 0; i < 11; i += 1) {
    const angulo = (i / 11) * VOLTA + (i % 3) * 0.21
    const de = meio * 0.22
    const ate = meio * (0.62 + ((i * 37) % 10) / 34)
    g.lineWidth = 1.2 + (i % 2)
    g.beginPath()
    g.moveTo(cx + Math.cos(angulo) * de, meio + Math.sin(angulo) * de)
    g.lineTo(cx + Math.cos(angulo) * ate, meio + Math.sin(angulo) * ate)
    g.stroke()
  }
  g.fillStyle = 'rgba(176,164,150,0.45)'
  for (let i = 0; i < 9; i += 1) {
    const angulo = (i / 9) * VOLTA + 0.35
    const raio = meio * (0.66 + ((i * 53) % 10) / 45)
    g.beginPath()
    g.arc(cx + Math.cos(angulo) * raio, meio + Math.sin(angulo) * raio, 1 + (i % 2), 0, VOLTA)
    g.fill()
  }
  const fonte = new CanvasSource({ resource: tela, scaleMode: 'linear', addressMode: 'clamp-to-edge' })
  const pedaco = (i: number): Texture => new Texture({ source: fonte, frame: new Rectangle(i * LADO, 0, LADO, LADO) })
  return { rastro: pedaco(0), brilho: pedaco(1), pedra: pedaco(2), marca: pedaco(3) }
}

export interface ChuvaDeFogoNaTela {
  /** As partículas, cortadas no retângulo do mapa (fora dele é o preto: nada de fogo ali). */
  readonly camada: Container
  /** A entrada desta cena (`null` = desligada: as pedras somem de leve). */
  definir: (entrada: EntradaDaChuvaDeFogo | null) => void
  setAbrigo: (abrigo: AbrigoDoAmbiente) => void
  /** O aparecer e o sumir; devolve se ainda está mudando. */
  passo: (dt: number) => boolean
  /** Há algo a mostrar (ligada ou ainda sumindo)? */
  visivel: () => boolean
  /** Antes de cada desenho: as pedras do instante `t` (s) na vista. */
  quadro: (t: number, vista: VistaDaChuva) => void
  /** Quantas partículas o último quadro desenhou (a medida do Ambiente). */
  contagem: () => number
  destruir: () => void
}

function aproximar(atual: number, alvo: number, dt: number): number {
  if (Math.abs(atual - alvo) < 1e-3) return alvo
  const tau = alvo > atual ? DESENHO_DA_CHUVA_DE_FOGO.aparecerS : DESENHO_DA_CHUVA_DE_FOGO.sumirS
  return alvo + (atual - alvo) * Math.exp(-dt / tau)
}

export function criarChuvaDeFogo(): ChuvaDeFogoNaTela {
  const particulas = new ParticleContainer({ dynamicProperties: { position: true, rotation: true, vertex: true, uvs: true, color: true } })
  // Volta 3: a pedra que nasce perto da borda caía sobre o preto de fora do mapa. O corte é o retângulo do mapa.
  const corte = new Graphics()
  const camada = new Container({ label: 'chuvaDeFogo', eventMode: 'none', visible: false })
  camada.addChild(particulas, corte)
  camada.mask = corte
  let largura = 0
  let altura = 0
  let atlas: Record<Celula, Texture> | null = null
  let entrada: EntradaDaChuvaDeFogo | null = null
  /** A última entrada ligada: a chuva que some continua caindo enquanto apaga. */
  let ultima: EntradaDaChuvaDeFogo | null = null
  let presenca = 0
  let abrigada: (p: RegionPoint) => boolean = () => false
  const pedras: PedraDeFogo[] = []
  const reserva: Particle[] = []
  let usadas = 0
  let desenhadas = 0

  function particula(celula: Celula, x: number, y: number, escala: number, cor: number, alfa: number, giro = 0, escalaY = escala, ancoraY = 0.5): void {
    if (atlas === null) return
    const textura = atlas[celula]
    let p = reserva[usadas]
    if (p === undefined) {
      p = new Particle({ texture: textura, anchorX: 0.5, anchorY: 0.5 })
      reserva.push(p)
    }
    usadas += 1
    p.texture = textura
    p.x = x
    p.y = y
    p.scaleX = escala
    p.scaleY = escalaY
    p.anchorY = ancoraY
    p.rotation = giro
    p.tint = cor
    p.alpha = Math.max(0, Math.min(1, alfa))
  }

  function caindo(pedra: PedraDeFogo, casa: number, forca: number): void {
    const d = DESENHO_DA_CHUVA_DE_FOGO
    const { cores } = d
    const p = pedra.progresso
    const escala = casa / LADO
    const sombra = d.sombraEmCasas[0] + (d.sombraEmCasas[1] - d.sombraEmCasas[0]) * p
    particula('brilho', pedra.alvoX, pedra.alvoY, sombra * escala * pedra.tamanho, cores.sombra, d.alfas.sombra * p * forca)
    const giro = Math.atan2(pedra.dirY, pedra.dirX) - Math.PI / 2
    const comprimento = d.rastroEmCasas[0] + (d.rastroEmCasas[1] - d.rastroEmCasas[0]) * p
    particula('rastro', pedra.x, pedra.y, d.rastroLarguraEmCasas * escala * pedra.tamanho, cores.rastro, d.alfas.rastro * forca, giro, comprimento * escala, 0.88)
    particula('brilho', pedra.x, pedra.y, d.brilhoEmCasas * escala * pedra.tamanho, cores.brilho, d.alfas.brilho * forca)
    particula('brilho', pedra.x, pedra.y, d.brilhoEmCasas * d.nucleoNoBrilho * escala * pedra.tamanho, cores.nucleo, d.alfas.nucleo * forca)
    particula('pedra', pedra.x, pedra.y, d.pedraEmCasas * escala * pedra.tamanho, 0xffffff, forca, (pedra.semente + p * d.giroNaQueda) * VOLTA)
  }

  function noChao(pedra: PedraDeFogo, casa: number, forca: number): void {
    const d = DESENHO_DA_CHUVA_DE_FOGO
    const { cores } = d
    const s = pedra.desdeABatida
    const escala = casa / LADO
    const marcaS = AJUSTE_DA_CHUVA_DE_FOGO.marcaS
    // A marca chega rápido e some devagar, sem degrau no fim.
    const chega = d.marcaChegaS
    const some = Math.min(1, Math.max(0, (s - chega) / (marcaS - chega)))
    const marca = s < chega ? s / chega : 1 - some * some * (3 - 2 * some)
    particula('marca', pedra.alvoX, pedra.alvoY, d.marcaEmCasas * escala * pedra.tamanho, 0xffffff, d.alfas.marca * marca * forca, pedra.semente * VOLTA)
    if (s < d.brasaS) particula('brilho', pedra.alvoX, pedra.alvoY, d.brasaEmCasas * escala * pedra.tamanho, cores.brasa, d.alfas.brasa * (1 - s / d.brasaS) * forca)
    if (s < d.claraoS) particula('brilho', pedra.alvoX, pedra.alvoY, (d.claraoEmCasas + s * d.claraoAbreEmCasasPorS) * escala * pedra.tamanho, cores.clarao, d.alfas.clarao * (1 - s / d.claraoS) * forca)
    const faiscaS = AJUSTE_DA_CHUVA_DE_FOGO.faiscaS
    if (s >= faiscaS) return
    const vida = 1 - s / faiscaS
    for (let j = 0; j < d.faiscas; j += 1) {
      const { sementes } = d
      const angulo = (pedra.semente + j / d.faiscas) * VOLTA + Math.sin(j * sementes.angulo + pedra.semente * sementes.mistura) * sementes.folgaDoAngulo
      const velocidade = d.faiscaVelocidade[0] + (d.faiscaVelocidade[1] - d.faiscaVelocidade[0]) * ((j * sementes.velocidade + pedra.semente) % 1)
      // Freia até parar no fim da vida: anda v·s·(1 - s/2T).
      const longe = velocidade * casa * s * (1 - s / (2 * faiscaS))
      particula('brilho', pedra.alvoX + Math.cos(angulo) * longe, pedra.alvoY + Math.sin(angulo) * longe, d.faiscaEmCasas * escala * (0.6 + vida * 0.6), cores.faisca, vida * forca)
    }
  }

  return {
    camada,
    definir(nova) {
      entrada = nova !== null && nova.intensidade > 0 && nova.grid > 0 ? nova : null
      if (entrada !== null) {
        ultima = entrada
        camada.visible = true
        if (entrada.largura !== largura || entrada.altura !== altura) {
          largura = entrada.largura
          altura = entrada.altura
          particulas.boundsArea = new Rectangle(0, 0, largura, altura)
          corte.clear().rect(0, 0, largura, altura).fill(0xffffff)
        }
      }
    },
    setAbrigo(abrigo) {
      abrigada = criarTesteDoAbrigo(abrigo)
    },
    passo(dt) {
      const alvo = entrada === null ? 0 : 1
      presenca = aproximar(presenca, alvo, dt)
      if (presenca === 0 && alvo === 0) {
        camada.visible = false
        ultima = null
      }
      return presenca !== alvo
    },
    visivel: () => entrada !== null || presenca > 0,
    quadro(t, vista) {
      const e = entrada ?? ultima
      usadas = 0
      if (e !== null && camada.visible) {
        if (atlas === null) atlas = pintarAtlas()
        pedrasNoInstante(t, e, vista, abrigada, pedras)
        const forca = entrada === null ? presenca : Math.max(presenca, 0.001)
        // Primeiro tudo o que fica no chão (marcas e sombras), depois o que está no ar.
        for (const pedra of pedras) if (pedra.fase === 'chao') noChao(pedra, e.grid, forca)
        for (const pedra of pedras) if (pedra.fase === 'caindo') caindo(pedra, e.grid, forca)
      }
      const lista = particulas.particleChildren
      const mudou = lista.length !== usadas
      for (let i = 0; i < usadas; i += 1) lista[i] = reserva[i]
      lista.length = usadas
      desenhadas = usadas
      if (mudou) particulas.update()
    },
    contagem: () => desenhadas,
    destruir() {
      camada.destroy({ children: true })
      if (atlas !== null) {
        atlas.rastro.source.destroy()
        for (const textura of Object.values(atlas)) textura.destroy()
      }
      atlas = null
    },
  }
}

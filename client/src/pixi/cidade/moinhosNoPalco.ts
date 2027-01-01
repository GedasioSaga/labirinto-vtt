/**
 * AS PÁS DOS MOINHOS no palco (P46): a torre está no azulejo do telhado, e as pás giram por cima dela com a sombra embaixo. É uma
 * imagem só para todas, girada: cada moinho custa dois desenhos por quadro. Sem moinho à vista, com o vento em zero ou com o
 * movimento reduzido, não pede quadro nenhum.
 */
import { BufferImageSource, Container, Sprite, Texture } from 'pixi.js'
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import { caixasSeTocam, type Caixa } from '../../regras/cidade/contas'
import type { Cor } from '../../regras/cidade/estilo'
import { DEITADAS, MOINHO, QUEDA_DAS_PAS, giroPorSegundo, imagemDoRotor } from '../../texturas/cidade/branca/rotor'

export interface MoinhosParaDesenhar {
  /** De 0 (paradas) a 1. */
  readonly vento: number
  /** A cor do pano. */
  readonly tinta: Cor
  readonly lista: readonly MoinhoNoPalco[]
}

/** Em casas da grade da cidade. */
export interface MoinhoNoPalco {
  readonly x: number
  readonly y: number
  readonly tam: number
  /** Onde as pás começam, em radianos. */
  readonly giro: number
  /** Para que lado elas olham, em radianos; ausente = para baixo na tela. */
  readonly rumo?: number
}

const COR_DA_SOMBRA: Cor = [34, 48, 84]
const FORCA_DA_SOMBRA = 0.34
/** A sombra é macia: basta metade dos pixels. */
const PASSO_DA_SOMBRA = 2
/** Quem volta de outra aba não gira tudo o que perdeu, em segundos. */
const MAIOR_PASSO = 0.1

interface Pas {
  readonly moinho: MoinhoNoPalco
  readonly caixa: Caixa
  readonly nos: readonly Container[]
  readonly giram: readonly Sprite[]
  giro: number
}

export interface MoinhosNoPalco {
  readonly no: Container
  atualizar: (moinhos: MoinhosParaDesenhar | null) => void
  /** Pás sem torre embaixo pareceriam soltas no ar: só aparecem onde ela já está pintada. Devolve se alguma apareceu. */
  mostrar: (torrePintada: (x: number, y: number) => boolean) => boolean
  /** O pedaço à vista, em casas; `null` = nada. */
  ajustarAVista: (area: Caixa | null) => void
  destruir: () => void
}

/** A imagem em RGBA com a cor já vezes a opacidade, com os tamanhos menores prontos: de longe a treliça não cintila. */
function texturaDe(pixels: Uint8ClampedArray, lado: number, passo: number, corEm: (q: number) => Cor, forca: number): Texture {
  const novo = Math.floor(lado / passo)
  const dados = new Uint8Array(novo * novo * 4)
  for (let j = 0; j < novo; j += 1) {
    for (let i = 0; i < novo; i += 1) {
      const [q, d] = [(j * passo * lado + i * passo) * 4, (j * novo + i) * 4]
      const alfa = (pixels[q + 3] / 255) * forca
      if (alfa === 0) continue
      const cor = corEm(q)
      for (let k = 0; k < 3; k += 1) dados[d + k] = cor[k] * alfa
      dados[d + 3] = alfa * 255
    }
  }
  return new Texture({ source: new BufferImageSource({ resource: dados, width: novo, height: novo, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear', autoGenerateMipmaps: true }) })
}

export function criarMoinhosNoPalco({ aoGirar, semMovimento }: { readonly aoGirar: () => void; readonly semMovimento: () => boolean }): MoinhosNoPalco {
  const no = new Container({ label: 'moinhosDaCidade' })
  no.eventMode = 'none'
  no.interactiveChildren = false
  let texturas: readonly Texture[] = []
  let tintaDasTexturas = ''
  let pas: Pas[] = []
  let vento = 0
  let area: Caixa | null = null
  let quadro: number | null = null
  let antes: number | null = null

  function vestir(tinta: Cor): void {
    if (tintaDasTexturas === tinta.join()) return
    for (const t of texturas) t.destroy(true)
    const { lado, pixels } = imagemDoRotor(tinta)
    texturas = [texturaDe(pixels, lado, PASSO_DA_SOMBRA, () => COR_DA_SOMBRA, FORCA_DA_SOMBRA), texturaDe(pixels, lado, 1, (q) => [pixels[q], pixels[q + 1], pixels[q + 2]], 1)]
    tintaDasTexturas = tinta.join()
  }

  function tirar(p: Pas): void {
    for (const filho of p.nos) filho.destroy({ children: true })
  }

  /** A sombra e as pás: o giro é da imagem, e o achatado, de quem a segura. */
  function montar(moinho: MoinhoNoPalco, giro: number): Pas {
    const { x, y, tam, rumo = 0 } = moinho
    const [raio, cai] = [MOINHO.pas * tam, QUEDA_DAS_PAS * tam]
    const [aoLado, meio] = [x - Math.sin(rumo) * MOINHO.frente * tam, y + Math.cos(rumo) * MOINHO.frente * tam]
    const giram: Sprite[] = []
    const nos = texturas.map((textura, i) => {
      const s = new Sprite(textura)
      s.anchor.set(0.5)
      s.scale.set((raio * 2) / textura.width)
      s.rotation = giro
      giram.push(s)
      const segura = new Container({ children: [s] })
      const queda = i === 0 ? cai : 0
      segura.position.set(aoLado + DIRECAO_DA_SOMBRA.x * queda, meio + DIRECAO_DA_SOMBRA.y * queda)
      segura.scale.y = DEITADAS
      segura.rotation = rumo
      segura.visible = false
      return segura
    })
    const folga = raio + cai
    return { moinho, caixa: [aoLado - folga, meio - folga, aoLado + folga, meio + folga], nos, giram, giro }
  }

  const aVista = (p: Pas): boolean => area !== null && p.nos[0].visible && caixasSeTocam(p.caixa, area)

  function girar(agora: number): void {
    quadro = null
    const passo = antes === null ? 0 : Math.min(MAIOR_PASSO, Math.max(0, (agora - antes) / 1000))
    antes = agora
    if (vento === 0 || semMovimento() || !pas.some(aVista)) {
      antes = null
      return
    }
    for (const p of pas) {
      p.giro = (p.giro + giroPorSegundo(vento, p.moinho.x, p.moinho.y) * passo) % (Math.PI * 2)
      for (const s of p.giram) s.rotation = p.giro
    }
    aoGirar()
    quadro = requestAnimationFrame(girar)
  }

  function acordar(): void {
    if (quadro === null && vento > 0 && pas.some(aVista)) quadro = requestAnimationFrame(girar)
  }

  return {
    no,
    atualizar(moinhos) {
      vento = moinhos?.vento ?? 0
      const lista = moinhos?.lista ?? []
      if (moinhos === null || lista.length === 0) {
        for (const p of pas) tirar(p)
        pas = []
        return
      }
      const outraTinta = tintaDasTexturas !== moinhos.tinta.join()
      const deAntes = pas
      // O que já estava de pé continua à mostra: mudar a cor ou o tamanho não pisca.
      const acesas = new Set(deAntes.filter((p) => p.nos[0].visible))
      // As pás soltam a textura velha antes de ela ser destruída.
      if (outraTinta) for (const p of deAntes) tirar(p)
      vestir(moinhos.tinta)
      pas = lista.map((m) => {
        const mesmo = deAntes.find(({ moinho: a }) => a.x === m.x && a.y === m.y)
        if (mesmo !== undefined && !outraTinta && mesmo.moinho.tam === m.tam && mesmo.moinho.rumo === m.rumo) return mesmo
        const nova = montar(m, mesmo?.giro ?? m.giro)
        if (mesmo !== undefined && acesas.has(mesmo)) for (const filho of nova.nos) filho.visible = true
        return nova
      })
      if (!outraTinta) for (const p of deAntes) if (!pas.includes(p)) tirar(p)
      // Todas as sombras por baixo de todas as pás.
      for (const camada of [0, 1]) for (const p of pas) no.addChild(p.nos[camada])
      acordar()
    },
    mostrar(torrePintada) {
      let algumaApareceu = false
      for (const p of pas) {
        if (p.nos[0].visible || !torrePintada(p.moinho.x, p.moinho.y)) continue
        for (const filho of p.nos) filho.visible = true
        algumaApareceu = true
      }
      acordar()
      return algumaApareceu
    },
    ajustarAVista(nova) {
      area = nova
      acordar()
    },
    destruir() {
      if (quadro !== null) cancelAnimationFrame(quadro)
      quadro = null
      pas = []
      if (!no.destroyed) no.destroy({ children: true })
      for (const t of texturas) t.destroy(true)
      texturas = []
      tintaDasTexturas = ''
    },
  }
}

/**
 * O DESENHO DOS VAGÕES (28/12/2026), o mesmo no editor e na tela da jogadora: um sprite por carro, girado, com a sombra caindo sempre
 * para o mesmo lado. O balanço, as rodas e a fumaça são contados pela distância andada; com movimento reduzido, nenhum dos três.
 * Quem chama diz onde cada carro está a cada quadro; aqui não há relógio.
 */
import { Container, Rectangle, Sprite, Texture } from 'pixi.js'
import { LINHA_DO_CARRO, MEDIDAS, PARTES_DO_CARRO } from '../../regras/ferrovia/composicao'
import type { PortasAbertas } from '../../regras/ferrovia/estacao'
import { ESCAPE_DO_DIESEL, MEIO_ENGATE, SOBRA_DA_SOMBRA, SOBRA_DO_LADO } from '../../texturas/meioTermo/trem'
import type { CargaDoMinerio, TipoDeVagao } from '../../types/mapa/trens'
import { abrirPinturasDoTrem } from './pinturasDoTrem'
import { criarPortasDoMetro, type PortasDoCarro } from './portasDoMetro'

export interface VagaoNoDesenho {
  chave: string
  tipo: TipoDeVagao
  cor?: string
  carga?: CargaDoMinerio
  /** O meio do carro e as medidas dele, em px do mapa. */
  x: number
  y: number
  ang: number
  comprimento: number
  largura: number
  /** Da traseira (0) à frente (`PARTES_DO_CARRO`): só este pedaço aparece inteiro. */
  parte: readonly [number, number] | null
  /** O que está no túnel, na tela do mestre: aparece fraco. A jogadora não passa. */
  alfaDoTunel?: number
  /** O carro inteiro mais fraco: o trem na mão do mestre, onde ele não cabe. Ausente = 1. */
  alfa?: number
  /** Casas andadas desde que apareceu, e casas por segundo (com o sinal do lado para onde vai). */
  andou: number
  v: number
  /** De 0 a 100. */
  fumaca: number
  balanco: number
  /** As do metrô que estão abertas, ou abrindo. Ausente = nenhuma. */
  portas?: PortasAbertas
}

/** A sombra cai para baixo e para a direita, em casas. */
const SOMBRA = { x: 0.2, y: 0.3, alfa: 0.42 }
const FUMACA_POR_TREM = 40
/** O deslocamento do balanço, em casas: no zoom de sempre, um pixel. */
const BALANCO = 0.022
/** O eixo dá uma volta a cada tantas casas. */
const VOLTA_DA_RODA = 1.9
const VENTO = { x: -0.22, y: -0.42 }

interface NoDoVagao {
  no: Container
  sombra: Sprite
  corpo: Sprite
  /** A parte do túnel, só no mestre. */
  escuro: Sprite | null
  brilhos: Sprite[]
  /** Só depois da primeira vez que abriram. */
  portas: PortasDoCarro | null
  recorte: Texture | null
  de: string
  soltou: number
  /** Um número que não muda, para dois vagões não balançarem juntos. */
  fase: number
}

interface Tufo {
  s: Sprite
  dono: string
  vx: number
  vy: number
  idade: number
  vive: number
  de: number
  ate: number
  forca: number
}

export interface DesenhoDosVagoes {
  readonly carros: Container
  readonly fumacas: Container
  /** `dt` em segundos: só a fumaça envelhece por ele. */
  mostrar: (vagoes: readonly VagaoNoDesenho[], grid: number, dt: number, calmo: boolean) => void
  /** Ainda há fumaça no ar. */
  temFumaca: () => boolean
  /** Alguma porta ainda abre ou fecha. */
  portasMexendo: () => boolean
  quantos: () => number
  /** Todas as pinturas pedidas já estão prontas. */
  pronto: () => boolean
  destruir: () => void
}

export function criarDesenhoDosVagoes(aoPintar: () => void): DesenhoDosVagoes {
  const carros = new Container({ label: 'vagoes', eventMode: 'none', interactiveChildren: false })
  const fumacas = new Container({ label: 'fumaca', eventMode: 'none', interactiveChildren: false })
  const sombras = new Container({ label: 'sombras' })
  const corpos = new Container({ label: 'corpos' })
  carros.addChild(sombras, corpos)
  // Os vagões mudam a cada quadro, e o tufo de fumaça nasce e some: num grupo próprio, só eles se refazem, e não o mapa inteiro.
  carros.enableRenderGroup()
  fumacas.enableRenderGroup()
  const pinturas = abrirPinturasDoTrem(aoPintar)
  const nos = new Map<string, NoDoVagao>()
  const tufos: Tufo[] = []
  let sorte = 7

  // Barato e sempre igual: a fumaça não precisa de mais acaso que isto.
  const acaso = (): number => {
    sorte = (sorte * 16807) % 2147483647
    return sorte / 2147483647
  }

  function criar(chave: string): NoDoVagao {
    const no = new Container()
    const corpo = new Sprite(Texture.EMPTY)
    corpo.anchor.set(0.5)
    const sombra = new Sprite(Texture.EMPTY)
    sombra.anchor.set(0.5)
    no.addChild(corpo)
    sombras.addChild(sombra)
    corpos.addChild(no)
    const novo: NoDoVagao = { no, sombra, corpo, escuro: null, brilhos: [], portas: null, recorte: null, de: '', soltou: 0, fase: acaso() * 6.3 }
    nos.set(chave, novo)
    return novo
  }

  function soltar(chave: string, n: NoDoVagao): void {
    n.sombra.destroy()
    n.no.destroy({ children: true })
    n.recorte?.destroy(false)
    nos.delete(chave)
  }

  /** A textura do pedaço que aparece: a inteira, ou uma janela dela. A pintura é de todos e não sai com o recorte. */
  function vestir(n: NoDoVagao, v: VagaoNoDesenho, inteira: Texture): void {
    const { comprimento } = MEDIDAS[v.tipo]
    const parte = v.parte ?? [0, 0]
    const de = `${inteira.uid}|${parte[0]}|${parte[1]}`
    if (n.de === de) return
    n.de = de
    n.recorte?.destroy(false)
    n.recorte = null
    const tudo = parte[0] === 0 && parte[1] === PARTES_DO_CARRO
    n.corpo.visible = parte[1] > parte[0]
    if (tudo || !n.corpo.visible) {
      n.corpo.texture = inteira
      n.corpo.anchor.set(0.5)
      return
    }
    // A folha tem meio engate de sobra em cada ponta, que vai junto com a testa.
    const px = inteira.width / (comprimento + 2 * MEIO_ENGATE)
    const x0 = parte[0] === 0 ? 0 : (MEIO_ENGATE + (parte[0] / PARTES_DO_CARRO) * comprimento) * px
    const x1 = parte[1] === PARTES_DO_CARRO ? inteira.width : (MEIO_ENGATE + (parte[1] / PARTES_DO_CARRO) * comprimento) * px
    n.recorte = new Texture({ source: inteira.source, frame: new Rectangle(x0, 0, Math.max(1, x1 - x0), inteira.height) })
    n.corpo.texture = n.recorte
    n.corpo.anchor.set((inteira.width / 2 - x0) / (x1 - x0), 0.5)
  }

  function brilhar(n: NoDoVagao, v: VagaoNoDesenho, casa: number, calmo: boolean): void {
    if (n.brilhos.length === 0) {
      for (let i = 0; i < 4; i += 1) {
        const s = new Sprite(Texture.WHITE)
        s.anchor.set(0.5)
        s.tint = 0xe2d8c8
        s.alpha = 0.75
        n.no.addChild(s)
        n.brilhos.push(s)
      }
    }
    const { comprimento, largura } = MEDIDAS[v.tipo]
    const truque = comprimento / 2 - Math.max(0.9, comprimento * 0.14)
    // A ponta do eixo dá a volta: de cima, o reflexo vai e vem.
    const giro = calmo ? 0 : Math.sin((v.andou / VOLTA_DA_RODA) * Math.PI * 2 + n.fase) * 0.13
    n.brilhos.forEach((s, i) => {
      const [ponta, lado] = [i < 2 ? -1 : 1, i % 2 === 0 ? -1 : 1]
      const k = (((ponta * truque) / comprimento + 0.5) * PARTES_DO_CARRO)
      s.visible = v.parte !== null && k > v.parte[0] + 0.5 && k < v.parte[1] - 0.5
      s.position.set((ponta * truque + 0.62 * ponta + giro) * casa, lado * (largura / 2 + 0.07) * casa)
      s.width = 0.16 * casa
      s.height = 0.06 * casa
    })
  }

  function soltarFumaca(n: NoDoVagao, v: VagaoNoDesenho, casa: number, dt: number): void {
    const textura = pinturas.fumaca()
    const aqui = (ESCAPE_DO_DIESEL + 0.5) * PARTES_DO_CARRO
    if (textura === null || v.fumaca <= 0 || v.parte === null || aqui < v.parte[0] || aqui > v.parte[1]) return
    n.soltou += dt * (2.4 + Math.abs(v.v) * 1.7)
    if (n.soltou < 1) return
    n.soltou = Math.min(1, n.soltou - 1)
    if (tufos.filter((t) => t.dono === v.chave).length >= FUMACA_POR_TREM) return
    const s = new Sprite(textura)
    s.anchor.set(0.5)
    const longe = ESCAPE_DO_DIESEL * v.comprimento
    s.position.set(v.x + Math.cos(v.ang) * longe, v.y + Math.sin(v.ang) * longe)
    s.rotation = acaso() * 6.3
    fumacas.addChild(s)
    const [ang, empurra] = [acaso() * 6.3, v.v * 0.35]
    tufos.push({
      s,
      dono: v.chave,
      vx: (Math.cos(v.ang) * empurra + Math.cos(ang) * 0.25) * casa,
      vy: (Math.sin(v.ang) * empurra + Math.sin(ang) * 0.25) * casa,
      idade: 0,
      vive: 2.2 + acaso() * 1.1,
      de: 0.5 * casa,
      ate: (1.5 + acaso() * 0.8) * casa,
      forca: 0.3 + 0.7 * (v.fumaca / 100),
    })
  }

  function envelhecer(casa: number, dt: number, calmo: boolean): void {
    for (let i = tufos.length - 1; i >= 0; i -= 1) {
      const t = tufos[i]
      t.idade += dt
      if (t.idade >= t.vive || calmo) {
        t.s.destroy()
        tufos.splice(i, 1)
        continue
      }
      const freio = Math.exp(-dt * 1.4)
      t.vx *= freio
      t.vy *= freio
      t.s.position.set(t.s.x + (t.vx + VENTO.x * casa) * dt, t.s.y + (t.vy + VENTO.y * casa) * dt)
      const k = t.idade / t.vive
      const raio = t.de + (t.ate - t.de) * Math.sqrt(k)
      t.s.width = raio * 2
      t.s.height = raio * 2
      t.s.alpha = t.forca * (1 - k * k) * Math.min(1, k * 12) * 0.8
    }
  }

  return {
    carros,
    fumacas,
    mostrar(vagoes, grid, dt, calmo) {
      const vivos = new Set(vagoes.map((v) => v.chave))
      for (const [chave, n] of [...nos]) if (!vivos.has(chave)) soltar(chave, n)
      let casa = grid
      for (const v of vagoes) {
        const jaEstava = nos.has(v.chave)
        const n = nos.get(v.chave) ?? criar(v.chave)
        if (n.portas === null && v.portas !== undefined && v.portas !== 0) {
          // O carro que entra na vista já de portas abertas não as abre de novo.
          n.portas = criarPortasDoMetro(!jaEstava)
          n.no.addChild(n.portas.no)
        }
        const { comprimento, largura } = MEDIDAS[v.tipo]
        // A casa deste carro: a bitola escala o trem.
        casa = v.comprimento / comprimento
        const [corpo, sombra] = [pinturas.carro(v.tipo, v.cor, v.carga), pinturas.sombra(v.tipo)]
        n.no.visible = corpo !== null
        n.sombra.visible = sombra !== null && v.parte !== null
        if (corpo !== null) {
          vestir(n, v, corpo)
          n.corpo.scale.set(((comprimento + 2 * MEIO_ENGATE) * casa) / corpo.width, ((largura + 2 * SOBRA_DO_LADO) * casa) / corpo.height)
          // As rodas do metrô ficam debaixo do carro: do alto não se veem.
          if (LINHA_DO_CARRO[v.tipo] === 'carga') brilhar(n, v, casa, calmo)
          if (v.alfaDoTunel !== undefined && (v.parte === null || v.parte[1] - v.parte[0] < PARTES_DO_CARRO)) {
            if (n.escuro === null) {
              n.escuro = new Sprite(corpo)
              n.escuro.anchor.set(0.5)
              n.no.addChildAt(n.escuro, 0)
            }
            n.escuro.texture = corpo
            n.escuro.alpha = v.alfaDoTunel
            n.escuro.scale.copyFrom(n.corpo.scale)
            n.escuro.visible = true
          } else if (n.escuro !== null) n.escuro.visible = false
        }
        n.portas?.mostrar(v.portas ?? 0, casa, v.parte, dt, calmo)
        // Balança mais quanto mais corre, e para de balançar com ele.
        const quanto = calmo ? 0 : (v.balanco / 50) * BALANCO * casa * Math.min(1, Math.abs(v.v) / 2.5)
        const treme = quanto * (Math.sin(v.andou * 1.9 + n.fase) * 0.6 + Math.sin(v.andou * 3.1 + n.fase * 2) * 0.4)
        n.no.position.set(v.x - Math.sin(v.ang) * treme, v.y + Math.cos(v.ang) * treme)
        n.no.rotation = v.ang
        n.no.alpha = v.alfa ?? 1
        if (sombra !== null && v.parte !== null) {
          const [de, ate] = v.parte
          const meio = ((de + ate) / 2 / PARTES_DO_CARRO - 0.5) * v.comprimento
          n.sombra.texture = sombra
          n.sombra.position.set(v.x + Math.cos(v.ang) * meio + SOMBRA.x * casa, v.y + Math.sin(v.ang) * meio + SOMBRA.y * casa)
          n.sombra.rotation = v.ang
          n.sombra.alpha = SOMBRA.alfa * (v.alfa ?? 1)
          n.sombra.scale.set((((ate - de) / PARTES_DO_CARRO) * v.comprimento + 2 * SOBRA_DA_SOMBRA * casa) / sombra.width, (v.largura + 2 * SOBRA_DA_SOMBRA * casa) / sombra.height)
        }
        if (v.tipo === 'diesel' && !calmo) soltarFumaca(n, v, casa, dt)
      }
      envelhecer(casa, dt, calmo)
    },
    temFumaca: () => tufos.length > 0,
    portasMexendo: () => [...nos.values()].some((n) => n.portas?.mexendo() === true),
    quantos: () => nos.size,
    pronto: () => pinturas.pendentes() === 0,
    destruir() {
      for (const [chave, n] of [...nos]) soltar(chave, n)
      for (const t of tufos.splice(0)) if (!t.s.destroyed) t.s.destroy()
      pinturas.largar()
    },
  }
}

/**
 * A CAMADA DOS PINOS NOVOS, a mesma no editor e na jogadora: recebe uma VISTA pronta (`regras/pinos/vista.ts`) e não sabe quem é mestre. Mora
 * dentro do nó dos pinos de sempre, em coordenadas do mundo; o que é de tela (tamanho, nome, monte, leque) se desfaz da escala da câmera aqui.
 *
 * O PESO: cada cara é uma imagem guardada, no máximo `PINTURAS_POR_QUADRO` novas por quadro. O zoom só reescala; o monte só se refaz ao mudar de
 * degrau. O relógio só gira enquanto algo se mexe. Com menos movimento, nada cai, balança nem desliza.
 */
import { Container, Graphics, Sprite, Texture, type Ticker } from 'pixi.js'
import { FORMAS, fatorDoDesenho } from '../../regras/pinos/formas'
import { TETO_DO_LEQUE, degrauDoZoom, juntar, leque as pontosDoLeque, raioDoMonte, type MonteDePinos } from '../../regras/pinos/juntar'
import type { PinoPintado, VistaDosPinos } from '../../regras/pinos/vista'
import type { Point } from '../world'
import { bolinha, imagemDoPino, imagemPronta, nomeDoPino, numeroDoMonte, numeroDoPasso, quandoFotoChegar, selo, sombraDoPino, type Pintura } from './imagens'
import { LEQUE_MS, ONDA_MS, POEIRA_MS, VEZ_DA_BRISA_MS, poseDe, suave, type Gesto, type Pose } from './movimento'

export interface ContextoDaCamada {
  ticker: Pick<Ticker, 'add' | 'remove'>
  reducedMotion: () => boolean
  /** Pixels da tela por unidade do mundo, agora. */
  escala: () => number
  aoMudar?: (estado: { pinos: number; montes: number; leque: number; pintando: number }) => void
}
type TipoDeGesto = 'crava' | 'surge' | 'abana' | 'brisa'
export interface CamadaDePinos {
  no: Container
  /** `inteiro`: pinta tudo agora, sem esperar a vez (a imagem exportada). */
  mostrar: (vista: VistaDosPinos, casa: number, inteiro?: boolean) => void
  /** O pino debaixo do ponto do mundo, como está desenhado. Monte não é pino. */
  pinoEm: (ponto: Point) => string | null
  /**
   * O toque num monte ou com o leque aberto: abre, aproxima ou fecha. `true` = o toque parou aqui. `aproximar` leva a câmera ao monte que não
   * cabe num leque; `false` = já não dá para chegar mais perto, e ele abre assim mesmo.
   */
  tocar: (ponto: Point, aproximar: (centro: Point) => boolean) => boolean
  apontar: (ponto: Point | null) => void
  fecharLeque: () => boolean
  animar: (id: string, tipo: TipoDeGesto) => void
  onda: (ponto: Point, cor: string) => void
  /** O pino na ponta do mouse, antes de cravar. */
  porNaMao: (pino: PinoPintado | null, ponto: Point | null) => void
  /** Onde o cartão se prende: o meio da cabeça, no mundo, e o raio dela em pixels. */
  cabeca: (id: string) => (Point & { raio: number }) | null
}

const PINTURAS_POR_QUADRO = 4
/** O alvo do dedo, em pixels: nunca menor que isto. */
const AO_ALCANCE = 19
const RAIO_DO_MONTE_NA_TELA = 27
const FOCO_MS = 110
const VEU = 6000
/** O anel e o tracejado se redesenham a cada passo destes, e não a cada giro da roda. */
const PASSO_DO_TRACO = 25
const BEIRA_DE_QUEM_VIU = '#fff3d8'
const [PONTO_NOVO, BEIRA_DO_NOVO] = ['#ffd27a', '#5a3d1c']

interface NoDoPino {
  p: PinoPintado
  raiz: Container
  sombra: Sprite
  poeira: Graphics | null
  corpo: Container
  figura: Sprite
  traco: Graphics
  marcas: Container
  chaveDoTraco: string
  chaveDasMarcas: string
}
interface NoDoMonte {
  monte: MonteDePinos
  raiz: Container
  chave: string
}
interface Leque {
  ids: readonly string[]
  x: number
  y: number
  t0: number
  /** Onde a câmera estava: mexeu, fecha. */
  camera: string
  raiz: Container
  lugares: { id: string; sprite: Sprite; nome: Sprite | null; dx: number; dy: number }[]
}
interface Onda extends Point {
  cor: string
  t0: number
}

const texturas = new WeakMap<Pintura, Texture>()
function texturaDe(pintura: Pintura): Texture {
  const pronta = texturas.get(pintura)
  if (pronta !== undefined) return pronta
  const nova = Texture.from(pintura.tela, true)
  texturas.set(pintura, nova)
  return nova
}
/** Cola a pintura num sprite, com `e` pixels por unidade do desenho. */
function vestir(sprite: Sprite, pintura: Pintura, e: number, x = 0, y = 0): void {
  const textura = texturaDe(pintura)
  if (sprite.texture !== textura) sprite.texture = textura
  sprite.scale.set((pintura.w * e) / textura.width, (pintura.h * e) / textura.height)
  sprite.position.set(x + pintura.x * e, y + pintura.y * e)
}

export function criarCamadaDePinos(ctx: ContextoDaCamada): CamadaDePinos {
  const no = new Container()
  const fios = new Graphics()
  const [chao, emPe, abertos, nomes, passos] = [new Container(), new Container(), new Container(), new Container(), new Container()]
  const [ondasNoChao, mao] = [new Graphics(), new Container()]
  emPe.sortableChildren = true
  no.addChild(fios, chao, emPe, abertos, nomes, passos, ondasNoChao, mao)

  let vista: VistaDosPinos = { pinos: [], fios: [], semMontes: false }
  let porId = new Map<string, PinoPintado>()
  let casa = 50
  let s = ctx.escala()
  let degrau = 0
  let montes: MonteDePinos[] = []
  let onde = new Map<string, MonteDePinos>()
  const nos = new Map<string, NoDoPino>()
  const nosDosMontes = new Map<string, NoDoMonte>()
  const rotulos = new Map<string, Sprite>()
  const gestos = new Map<string, Gesto>()
  let ondas: Onda[] = []
  let leque: Leque | null = null
  let foco: { id: string | null; t0: number } = { id: null, t0: 0 }
  let naMao: { pino: PinoPintado; ponto: Point; sprite: Sprite; sombra: Graphics } | null = null
  let [orcamento, faltam] = [PINTURAS_POR_QUADRO, 0]
  let [noRelogio, destruido] = [false, false]
  let vez = 0

  const calmo = (): boolean => ctx.reducedMotion()
  const fator = (p: PinoPintado): number => fatorDoDesenho(s * casa, p.tamanho)
  const crescido = (id: string, agora: number): number => (foco.id !== id ? 0 : calmo() ? 1 : Math.min(1, (agora - foco.t0) / FOCO_MS))

  /** A imagem certa, ou a que segura o lugar enquanto a certa espera a vez. */
  function figuraDe(p: PinoPintado, e: number): Pintura | null {
    const pronta = imagemPronta(p, e, p.cinza)
    if (pronta?.certa === true) return pronta.pintura
    if (orcamento <= 0) {
      faltam += 1
      return pronta?.pintura ?? null
    }
    orcamento -= 1
    return imagemDoPino(p, e, p.cinza)
  }

  // ---------------------------------------------------------------- montes
  function reagrupar(deslizar: boolean): void {
    const antes = onde
    degrau = degrauDoZoom(s * casa)
    const soltos = new Set(vista.semMontes ? porId.keys() : vista.pinos.filter((p) => p.aberto).map((p) => p.id))
    montes = juntar(vista.pinos.map((p) => ({ id: p.id, x: p.x / casa, y: p.y / casa })), raioDoMonte(degrau, vista.pinos.length), soltos).map((m) => ({ ids: m.ids, x: m.x * casa, y: m.y * casa }))
    onde = new Map()
    const t0 = performance.now()
    for (const m of montes) {
      for (const id of m.ids) {
        onde.set(id, m)
        const de = antes.get(id)
        // Quem sai de um monte desliza do meio dele até o seu lugar: diz de onde veio.
        if (deslizar && !calmo() && m.ids.length === 1 && de !== undefined && de.ids.length > 1 && !gestos.has(id)) gestos.set(id, { tipo: 'desliza', t0, dx: de.x - m.x, dy: de.y - m.y })
      }
    }
    if (leque !== null && !montes.some((m) => m.ids.length > 1 && m.ids.includes(leque?.ids[0] ?? ''))) soltarLeque()
  }

  // ---------------------------------------------------------------- um pino
  function criarNo(p: PinoPintado): NoDoPino {
    const [raiz, corpo, marcas] = [new Container(), new Container(), new Container()]
    const [sombra, figura, traco] = [new Sprite(Texture.EMPTY), new Sprite(Texture.EMPTY), new Graphics()]
    corpo.addChild(figura)
    raiz.addChild(traco, sombra, corpo, marcas)
    return { p, raiz, sombra, poeira: null, corpo, figura, traco, marcas, chaveDoTraco: '', chaveDasMarcas: '' }
  }

  function pintarTraco(n: NoDoPino, e: number): void {
    const { p, traco } = n
    const passo = Math.round(e * PASSO_DO_TRACO) / PASSO_DO_TRACO
    const chave = p.aberto || p.tracejado ? `${p.aberto}|${p.tracejado}|${p.forma}|${passo}` : ''
    if (passo > 0) traco.scale.set(e / passo)
    if (chave === n.chaveDoTraco) return
    n.chaveDoTraco = chave
    traco.clear()
    const { emPe: emPeAgora, meio, raio } = FORMAS[p.forma]
    if (p.aberto) {
      const r = (emPeAgora ? 15 : raio + 9) * passo
      const ry = emPeAgora ? r * 0.52 : r
      traco.ellipse(0, 0, r, ry).stroke({ width: 5, color: 0x1e140c, alpha: 0.6 }).ellipse(0, 0, r, ry).stroke({ width: 2.4, color: 0xffd98f })
    }
    if (p.tracejado) {
      const r = (raio + 7) * passo
      const [cx, cy] = [meio[0] * passo, meio[1] * passo]
      const pedacos = Math.max(8, Math.round((r * 2 * Math.PI) / 9))
      const arcos = (): void => {
        for (let i = 0; i < pedacos; i += 1) {
          const [a, b] = [(i / pedacos) * 2 * Math.PI, ((i + 0.55) / pedacos) * 2 * Math.PI]
          traco.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r).arc(cx, cy, r, a, b)
        }
      }
      arcos()
      traco.stroke({ width: 3.4, color: 0x1c130e, alpha: 0.55 })
      arcos()
      traco.stroke({ width: 1.5, color: 0xfbe9c4 })
    }
  }

  /** Os selos de estado em cima à direita, quem já viu em bolinhas embaixo e o ponto de novo. */
  function pintarMarcas(n: NoDoPino, e: number): void {
    const { p, marcas } = n
    const chave = `${p.selos.map((x) => x.icone + x.fundo).join()}|${p.vistos.join()}|${p.novo}`
    if (chave !== n.chaveDasMarcas) {
      n.chaveDasMarcas = chave
      for (const velho of marcas.removeChildren()) velho.destroy()
      for (let i = p.selos.length + p.vistos.length + (p.novo ? 1 : 0); i > 0; i -= 1) marcas.addChild(new Sprite(Texture.EMPTY))
    }
    if (marcas.children.length === 0) return
    const { meio, raio } = FORMAS[p.forma]
    const lado = Math.max(13, Math.min(19, 25 * e))
    const [x0, y0] = [(meio[0] + raio * 0.78) * e, (meio[1] - raio * 0.92) * e]
    const r = Math.max(3.8, 5.4 * e)
    marcas.children.forEach((sprite, i) => {
      if (!(sprite instanceof Sprite)) return
      if (i < p.selos.length) {
        const { icone, fundo, tinta } = p.selos[i]
        vestir(sprite, selo(icone, fundo, tinta), lado / 24, x0 - lado / 2 + i * lado * 0.82, y0 - lado / 2)
      } else if (i < p.selos.length + p.vistos.length) {
        const j = i - p.selos.length
        vestir(sprite, bolinha(p.vistos[j], BEIRA_DE_QUEM_VIU), r / 5, meio[0] * e + (j - (p.vistos.length - 1) / 2) * r * 2.3, (meio[1] + raio + 3) * e)
      } else vestir(sprite, bolinha(PONTO_NOVO, BEIRA_DO_NOVO), 1, (meio[0] + raio * 0.8) * e, (meio[1] - raio * 0.85) * e)
    })
  }

  function pintarPoeira(n: NoDoPino, idade: number | undefined, e: number): void {
    if (idade === undefined || idade >= POEIRA_MS) {
      if (n.poeira !== null) n.poeira.destroy()
      n.poeira = null
      return
    }
    if (n.poeira === null) {
      n.poeira = new Graphics()
      n.raiz.addChildAt(n.poeira, 1)
    }
    const k = idade / POEIRA_MS
    n.poeira.clear()
    for (let i = 0; i < 6; i += 1) {
      const a = i * 1.05 + 0.4
      const d = (6 + 16 * suave(k)) * (0.8 + (i % 3) * 0.2)
      n.poeira.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.5, 3.4 * e + 1, 2.2 * e + 0.8)
    }
    n.poeira.fill({ color: 0xe8dcc2, alpha: 0.4 * (1 - k) })
  }

  function pintarNo(n: NoDoPino, agora: number): void {
    const { p } = n
    const gesto = gestos.get(p.id)
    const pose: Pose = (gesto === undefined ? null : poseDe(gesto, agora)) ?? {}
    const { emPe: emPeAgora } = FORMAS[p.forma]
    const e = fator(p) * (1 + 0.07 * crescido(p.id, agora))
    const cai = pose.cai ?? 0
    n.raiz.position.set(p.x + (pose.dx ?? 0), p.y + (pose.dy ?? 0))
    n.raiz.scale.set(1 / s)
    n.raiz.alpha = (pose.op ?? 1) * p.op
    const figura = figuraDe(p, e)
    n.figura.visible = figura !== null
    if (figura !== null) vestir(n.figura, figura, e)
    const sombra = p.sombra ? sombraDoPino(p.forma, e) : null
    n.sombra.visible = sombra !== null && figura !== null
    if (sombra !== null) {
      vestir(n.sombra, sombra, e, cai * 0.5, cai * 0.2)
      n.sombra.alpha = 1 - cai / 90
    }
    n.corpo.position.set(0, -cai)
    n.corpo.rotation = (((pose.giro ?? 0) * Math.PI) / 180) * (emPeAgora ? 1 : 0.5)
    const [incha, aperta] = [cai > 0 && !emPeAgora ? 1 + cai / 160 : 1, pose.aperta ?? 0]
    n.corpo.scale.set(incha * (1 + aperta), incha * (1 - aperta))
    pintarTraco(n, e)
    pintarMarcas(n, e)
    pintarPoeira(n, emPeAgora ? pose.poeira : undefined, e)
  }

  function acertarNos(agora: number): void {
    const vivos = new Set<string>()
    for (const { ids } of montes) {
      if (ids.length !== 1) continue
      const p = porId.get(ids[0])
      if (p === undefined) continue
      vivos.add(p.id)
      const n = nos.get(p.id) ?? criarNo(p)
      nos.set(p.id, n)
      n.p = p
      const lugar = p.aberto ? abertos : FORMAS[p.forma].emPe ? emPe : chao
      if (n.raiz.parent !== lugar) lugar.addChild(n.raiz)
      if (n.raiz.zIndex !== p.y) n.raiz.zIndex = p.y
      pintarNo(n, agora)
    }
    for (const [id, n] of nos) {
      if (vivos.has(id)) continue
      nos.delete(id)
      gestos.delete(id)
      n.raiz.destroy({ children: true })
    }
  }

  // ---------------------------------------------------------------- o monte
  function pintarMonte(m: MonteDePinos): void {
    const id = m.ids[0]
    const n = nosDosMontes.get(id) ?? { monte: m, raiz: new Container(), chave: '' }
    nosDosMontes.set(id, n)
    n.monte = m
    if (n.raiz.parent !== emPe) emPe.addChild(n.raiz)
    n.raiz.position.set(m.x, m.y)
    n.raiz.scale.set(1 / s)
    n.raiz.zIndex = m.y
    const deles = m.ids.flatMap((membro) => porId.get(membro) ?? [])
    const amostra = [...new Map(deles.map((p) => [`${p.forma}${p.cor}`, p])).values()].slice(0, 3)
    const e = fatorDoDesenho(s * casa) * 0.72
    const temNovo = deles.some((p) => p.novo)
    const aberto = leque !== null && leque.ids[0] === id
    const caras = amostra.map((p) => figuraDe(p, e))
    const chave = `${m.ids.length}|${aberto}|${temNovo}|${foco.id === id}|${e.toFixed(2)}|${amostra.map((p, i) => `${p.forma}${p.cor}${p.icone}${p.foto === null}${caras[i] === null}`).join()}`
    if (chave === n.chave) return
    n.chave = chave
    for (const velho of n.raiz.removeChildren()) velho.destroy({ children: true })
    const sombra = new Graphics().ellipse(4, 5, 25, 12).fill({ color: 0x211612, alpha: 0.34 })
    n.raiz.addChild(sombra)
    amostra.forEach((p, i) => {
      const cara = caras[i]
      if (cara === null) return
      const l = i - (amostra.length - 1) / 2
      const peca = new Container()
      const sprite = new Sprite(Texture.EMPTY)
      vestir(sprite, cara, e, 0, FORMAS[p.forma].emPe ? 0 : -24 * e)
      peca.addChild(sprite)
      peca.position.set(l * 11, 6 - Math.abs(l) * 2)
      peca.rotation = l * 0.24
      peca.alpha = aberto ? 0.4 : 1
      n.raiz.addChild(peca)
    })
    const numero = new Sprite(Texture.EMPTY)
    vestir(numero, numeroDoMonte(m.ids.length, foco.id === id), 1, 1, 9)
    n.raiz.addChild(numero)
    if (temNovo) {
      const ponto = new Sprite(Texture.EMPTY)
      vestir(ponto, bolinha(PONTO_NOVO, BEIRA_DO_NOVO), 1, 13, -2)
      n.raiz.addChild(ponto)
    }
  }
  function acertarMontes(): void {
    const vivos = new Set<string>()
    for (const m of montes) {
      if (m.ids.length < 2) continue
      vivos.add(m.ids[0])
      pintarMonte(m)
    }
    for (const [id, n] of nosDosMontes) {
      if (vivos.has(id)) continue
      nosDosMontes.delete(id)
      n.raiz.destroy({ children: true })
    }
  }

  // ---------------------------------------------------------------- os nomes
  /** Quem está aberto ou debaixo do mouse sempre mostra o nome; os outros só se couberem sem cobrir ninguém. */
  function acertarNomes(): void {
    const primeiro = (p: PinoPintado): number => (p.aberto || p.id === foco.id ? 0 : p.novo ? 1 : 2)
    const lista = montes.flatMap(({ ids }) => (ids.length === 1 ? (porId.get(ids[0]) ?? []) : [])).filter((p) => p.nome !== '').sort((a, b) => primeiro(a) - primeiro(b))
    const cheio: [number, number, number, number][] = []
    const vivos = new Set<string>()
    for (const p of lista) {
      const pintura = nomeDoPino(p.nome)
      const { emPe: emPeAgora, raio } = FORMAS[p.forma]
      const abaixo = emPeAgora ? 5 : (raio + 5) * fator(p)
      const [x, topo] = [p.x * s, p.y * s + abaixo]
      const caixa: [number, number, number, number] = [x - pintura.w / 2, topo, x + pintura.w / 2, topo + 17]
      if (primeiro(p) > 0 && cheio.some((o) => caixa[0] < o[2] && caixa[2] > o[0] && caixa[1] < o[3] && caixa[3] > o[1])) continue
      cheio.push(caixa)
      vivos.add(p.id)
      const sprite = rotulos.get(p.id) ?? nomes.addChild(new Sprite(Texture.EMPTY))
      rotulos.set(p.id, sprite)
      vestir(sprite, pintura, 1 / s, p.x, p.y + abaixo / s)
      sprite.alpha = p.op
    }
    for (const [id, sprite] of rotulos) {
      if (vivos.has(id)) continue
      rotulos.delete(id)
      sprite.destroy()
    }
  }

  // ---------------------------------------------------------------- os fios
  function acertarFios(): void {
    fios.clear()
    for (const velho of passos.removeChildren()) velho.destroy()
    for (const f of vista.fios) {
      const pontos = f.pontos.flatMap((id) => {
        const [p, m] = [porId.get(id), onde.get(id)]
        if (p === undefined || m === undefined) return []
        const { meio, emPe: emPeAgora } = FORMAS[p.forma]
        const k = fator(p)
        const noMonte = m.ids.length > 1
        const [dx, dy] = noMonte ? [0, -16] : [meio[0] * k, (meio[1] + (emPeAgora ? 18 : -14)) * k]
        return [{ x: (noMonte ? m.x : p.x) + dx / s, y: (noMonte ? m.y : p.y) + dy / s, passo: f.passos?.get(id) }]
      })
      for (let i = 1; i < pontos.length; i += 1) {
        const [a, b] = [pontos[i - 1], pontos[i]]
        const cede = Math.min(46 / s, Math.hypot(b.x - a.x, b.y - a.y) * 0.1)
        const risco = (dx: number, dy: number, color: number | string, alpha: number, largura: number): void => {
          fios.moveTo(a.x + dx / s, a.y + dy / s).quadraticCurveTo((a.x + b.x) / 2 + dx / s, (a.y + b.y) / 2 + cede + dy / s, b.x + dx / s, b.y + dy / s).stroke({ width: largura / s, color, alpha, cap: 'round' })
        }
        const alpha = b.passo !== undefined && !b.passo.feito ? 0.62 : 1
        risco(5, 9, 0x1c130e, 0.34, 3)
        risco(0, 0, 0x2a1a12, alpha, 3.6)
        risco(-0.4, -0.6, f.cor, alpha, 2)
      }
      for (const { x, y, passo } of pontos) {
        if (passo === undefined) continue
        const sprite = passos.addChild(new Sprite(Texture.EMPTY))
        vestir(sprite, numeroDoPasso(passo.n, passo.feito, f.cor), 1 / s, x - (21 * fatorDoDesenho(s * casa)) / 0.62 / s, y + 2 / s)
      }
    }
  }

  // ---------------------------------------------------------------- o leque
  const cameraDeAgora = (): string => {
    const { tx, ty, a } = no.worldTransform
    return `${Math.round(tx)}|${Math.round(ty)}|${a.toFixed(4)}`
  }
  function soltarLeque(): boolean {
    if (leque === null) return false
    leque.raiz.destroy({ children: true })
    leque = null
    return true
  }
  function abrirLeque(m: MonteDePinos): void {
    soltarLeque()
    const raiz = new Container()
    raiz.position.set(m.x, m.y)
    raiz.scale.set(1 / s)
    raiz.addChild(new Graphics().rect(-VEU, -VEU, VEU * 2, VEU * 2).fill({ color: 0x100b07, alpha: 0.4 }), new Graphics())
    const pontos = pontosDoLeque(m.ids.length)
    const lugares: Leque['lugares'] = m.ids.map((id, i) => ({ id, sprite: raiz.addChild(new Sprite(Texture.EMPTY)), nome: null, dx: pontos[i][0], dy: pontos[i][1] }))
    for (const l of lugares) {
      const texto = porId.get(l.id)?.nome ?? ''
      if (texto === '') continue
      l.nome = raiz.addChild(new Sprite(Texture.EMPTY))
    }
    leque = { ids: m.ids, x: m.x, y: m.y, t0: performance.now(), camera: cameraDeAgora(), raiz, lugares }
    no.addChild(raiz)
    foco = { id: null, t0: 0 }
  }
  function pintarLeque(agora: number): void {
    if (leque === null) return
    const abre = calmo() ? 1 : suave((agora - leque.t0) / LEQUE_MS)
    const [veu, linhas] = leque.raiz.children
    veu.alpha = abre
    if (linhas instanceof Graphics) {
      linhas.clear()
      for (const { dx, dy } of leque.lugares) linhas.moveTo(0, 0).lineTo(dx * abre, dy * abre)
      linhas.stroke({ width: 1.4, color: 0xffe0aa, alpha: 0.55 }).circle(0, 0, 5).fill({ color: 0xe0a44a })
    }
    for (const { id, sprite, nome, dx, dy } of leque.lugares) {
      const p = porId.get(id)
      if (p === undefined) continue
      const e = Math.max(0.5, fatorDoDesenho(s * casa) * 0.92) * (1 + 0.1 * crescido(id, agora))
      const { meio, raio } = FORMAS[p.forma]
      const figura = figuraDe(p, e)
      sprite.visible = figura !== null
      sprite.alpha = abre * p.op
      if (figura !== null) vestir(sprite, figura, e, dx * abre - meio[0] * e, dy * abre - meio[1] * e)
      if (nome === null) continue
      nome.visible = foco.id === id || leque.lugares.length < 5
      nome.alpha = abre
      vestir(nome, nomeDoPino(p.nome), 1, dx * abre, dy * abre - raio * e - 24)
    }
  }

  // ---------------------------------------------------------------- ondas e a mão
  function pintarOndas(agora: number): void {
    if (ondas.length === 0) return
    ondas = ondas.filter((o) => agora - o.t0 < ONDA_MS)
    ondasNoChao.clear()
    for (const o of ondas) {
      const u = (agora - o.t0) / ONDA_MS
      const r = (8 + 46 * suave(u)) / s
      ondasNoChao.ellipse(o.x, o.y, r, r * 0.62).stroke({ width: (3.4 * (1 - u) + 0.8) / s, color: o.cor, alpha: (1 - u) * 0.85 })
    }
  }
  function pintarMao(): void {
    if (naMao === null) return
    const e = fator(naMao.pino)
    const figura = figuraDe(naMao.pino, e)
    mao.position.set(naMao.ponto.x, naMao.ponto.y)
    mao.scale.set(1 / s)
    naMao.sprite.visible = figura !== null
    if (figura !== null) vestir(naMao.sprite, figura, e)
  }

  // ---------------------------------------------------------------- o quadro
  /** Refaz tudo no tamanho de agora. `lista` = os pinos mudaram, e os montes se refazem mesmo no mesmo degrau. */
  function ajustar(lista: boolean, inteiro = false): void {
    if (destruido) return
    s = ctx.escala()
    if (!(s > 0)) return
    const agora = performance.now()
    ;[orcamento, faltam] = [inteiro ? Number.POSITIVE_INFINITY : PINTURAS_POR_QUADRO, 0]
    if (lista || degrauDoZoom(s * casa) !== degrau) reagrupar(degrau !== 0)
    acertarNos(agora)
    acertarMontes()
    acertarNomes()
    acertarFios()
    pintarMao()
    if (leque !== null) leque.raiz.scale.set(1 / s)
    pintarLeque(agora)
    acertarRelogio()
  }

  function passo(): void {
    if (destruido) {
      ctx.ticker.remove(passo)
      return
    }
    const agora = performance.now()
    ;[orcamento, faltam] = [PINTURAS_POR_QUADRO, 0]
    for (const [id, gesto] of gestos) {
      if (poseDe(gesto, agora) === null) gestos.delete(id)
      const n = nos.get(id)
      if (n !== undefined) pintarNo(n, agora)
      else gestos.delete(id)
    }
    if (pintando > 0) for (const n of nos.values()) if (!gestos.has(n.p.id)) pintarNo(n, agora)
    if (pintando > 0) acertarMontes()
    if (foco.id !== null && !gestos.has(foco.id)) {
      const n = nos.get(foco.id)
      if (n !== undefined) pintarNo(n, agora)
    }
    pintarMao()
    pintarLeque(agora)
    pintarOndas(agora)
    acertarRelogio()
  }

  let pintando = 0
  let contado = ''
  function acertarRelogio(): void {
    pintando = faltam
    const agora = performance.now()
    const precisa = gestos.size > 0 || ondas.length > 0 || faltam > 0 || (leque !== null && agora - leque.t0 < LEQUE_MS + 40) || (foco.id !== null && agora - foco.t0 < FOCO_MS + 40)
    if (precisa !== noRelogio) {
      noRelogio = precisa
      if (precisa) ctx.ticker.add(passo)
      else ctx.ticker.remove(passo)
    }
    const estado = { pinos: vista.pinos.length, montes: nosDosMontes.size, leque: leque?.ids.length ?? 0, pintando }
    const chave = Object.values(estado).join()
    if (chave === contado) return
    contado = chave
    ctx.aoMudar?.(estado)
  }

  // A câmera: no mesmo quadro só a escala de cada peça; o resto (tamanho, montes, nomes) segue logo depois.
  no.onRender = () => {
    if (leque !== null && leque.camera !== cameraDeAgora()) {
      leque.camera = ''
      queueMicrotask(() => {
        if (leque?.camera === '' && soltarLeque()) ajustar(false)
      })
    }
    if (ctx.escala() === s) return
    s = ctx.escala()
    if (!(s > 0)) return
    for (const n of nos.values()) n.raiz.scale.set(1 / s)
    for (const n of nosDosMontes.values()) n.raiz.scale.set(1 / s)
    queueMicrotask(() => ajustar(false))
  }
  const pararDeOuvir = quandoFotoChegar(() => ajustar(false))
  const brisa = setInterval(() => {
    if (calmo() || document.hidden || gestos.size > 0 || leque !== null || naMao !== null) return
    const vivos = [...nos.values()].filter((n) => n.p.movimento)
    if (vivos.length === 0) return
    vez += 7
    gestos.set(vivos[vez % vivos.length].p.id, { tipo: 'brisa', t0: performance.now() })
    acertarRelogio()
  }, VEZ_DA_BRISA_MS)

  // A tela que fecha destrói os nós dela, e a camada vai junto. O relógio se solta no próximo tique: aqui ele já pode ter sido destruído.
  no.once('destroyed', () => {
    destruido = true
    clearInterval(brisa)
    pararDeOuvir()
  })

  // ---------------------------------------------------------------- o toque
  type Alvo = { tipo: 'pino'; id: string } | { tipo: 'monte'; monte: MonteDePinos }
  /** O que está debaixo do ponto. O que se vê por cima ganha: o aberto, depois quem está em pé, do mais baixo na tela para cima. */
  function acertar(ponto: Point): Alvo | null {
    if (leque !== null) {
      const [x, y] = [(ponto.x - leque.x) * s, (ponto.y - leque.y) * s]
      const achado = leque.lugares.find((l) => Math.hypot(l.dx - x, l.dy - y) <= 21)
      return achado === undefined ? null : { tipo: 'pino', id: achado.id }
    }
    const achados: { alvo: Alvo; peso: number }[] = []
    const por = (alvo: Alvo, peso: number): void => {
      achados.push({ alvo, peso })
    }
    for (const m of montes) {
      if (m.ids.length > 1) {
        if (Math.hypot((m.x - ponto.x) * s, (m.y - ponto.y) * s - 8) <= RAIO_DO_MONTE_NA_TELA) por({ tipo: 'monte', monte: m }, m.y)
        continue
      }
      const p = porId.get(m.ids[0])
      if (p === undefined) continue
      const { emPe: emPeAgora, meio, raio } = FORMAS[p.forma]
      const e = fator(p)
      const [x, y] = [(ponto.x - p.x) * s, (ponto.y - p.y) * s]
      const naCabeca = Math.hypot(x - meio[0] * e, y - meio[1] * e) <= Math.max(AO_ALCANCE, (raio + 3) * e)
      const naHaste = emPeAgora && Math.abs(x) < 8 && y < 6 && y > meio[1] * e
      if (naCabeca || naHaste) por({ tipo: 'pino', id: p.id }, p.aberto ? Number.POSITIVE_INFINITY : emPeAgora ? p.y : p.y - 1e9)
    }
    return achados.sort((a, b) => b.peso - a.peso)[0]?.alvo ?? null
  }
  function apontar(ponto: Point | null): void {
    const alvo = ponto === null ? null : acertar(ponto)
    const id = alvo === null ? null : alvo.tipo === 'pino' ? alvo.id : alvo.monte.ids[0]
    if (id === foco.id) return
    foco = { id, t0: performance.now() }
    ajustar(false)
  }

  return {
    no,
    mostrar(nova, tamanhoDaCasa, inteiro = false) {
      if (nova.pinos.length === 0 && vista.pinos.length === 0 && nova.fios.length === 0) return
      vista = nova
      casa = tamanhoDaCasa
      porId = new Map(nova.pinos.map((p) => [p.id, p]))
      // O pino escolhido no leque abre no lugar dele: o leque já fez o que tinha de fazer.
      if (leque?.ids.some((id) => porId.get(id)?.aberto === true) === true) soltarLeque()
      ajustar(true, inteiro)
    },
    pinoEm(ponto) {
      const alvo = acertar(ponto)
      return alvo?.tipo === 'pino' ? alvo.id : null
    },
    tocar(ponto, aproximar) {
      const alvo = acertar(ponto)
      if (alvo?.tipo === 'pino') return false
      if (alvo === null) {
        const tinha = soltarLeque()
        if (tinha) ajustar(false)
        return tinha
      }
      if (alvo.monte.ids.length > TETO_DO_LEQUE && aproximar(alvo.monte)) return true
      abrirLeque(alvo.monte)
      ajustar(false)
      return true
    },
    apontar,
    fecharLeque() {
      const tinha = soltarLeque()
      if (tinha) ajustar(false)
      return tinha
    },
    animar(id, tipo) {
      if (calmo() && tipo !== 'surge') return
      gestos.set(id, { tipo, t0: performance.now() })
      const n = nos.get(id)
      if (n !== undefined) pintarNo(n, performance.now())
      acertarRelogio()
    },
    onda(ponto, cor) {
      if (calmo() || destruido) return
      ondas.push({ x: ponto.x, y: ponto.y, cor, t0: performance.now() })
      acertarRelogio()
    },
    porNaMao(pino, ponto) {
      if (pino === null || ponto === null) {
        if (naMao === null) return
        naMao = null
        for (const velho of mao.removeChildren()) velho.destroy()
        acertarRelogio()
        return
      }
      if (naMao === null) {
        const sombra = new Graphics().ellipse(0, 0, 6, 3.4).fill({ color: 0x1c130e, alpha: 0.5 })
        const sprite = new Sprite(Texture.EMPTY)
        sprite.alpha = 0.94
        mao.addChild(sombra, sprite)
        naMao = { pino, ponto, sprite, sombra }
      } else naMao = { ...naMao, pino, ponto }
      orcamento = Math.max(orcamento, 1)
      pintarMao()
      acertarRelogio()
    },
    cabeca(id) {
      const p = porId.get(id)
      if (p === undefined) return null
      const { meio, raio } = FORMAS[p.forma]
      const e = fator(p)
      return { x: p.x + (meio[0] * e) / s, y: p.y + (meio[1] * e) / s, raio: raio * e }
    },
  }
}

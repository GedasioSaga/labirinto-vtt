import { criarMovel } from '../../../lib/doMobilia/catalogo'
import { ehParedeDeObjeto } from '../../../lib/obstaculosDeObjeto'
import { dentroDaSala, noPedaco, salaOnde, type SalaDaVida } from '../../../lib/vida/sala'
import type { Ponto, Sorte } from '../../../lib/vida/tipos'
import type { MapData, Prop, TipoMobilia } from '../../../types/map'
import type { EnfeitesPedidos, PapelNaFesta, RodaDaFesta } from '../../../types/mapa/festaNoMapa'
import { ehParedeDePecaDaCidade } from '../rua/pecasDaCidade'
import { type Caixa, caixaDoObjeto, caixasDoPiso, frenteDasPortas, ocupado, seTocam, vaoNaRua } from '../vaoLivre'
import { noMundo } from './noMundo'

/*
 * ONDE CADA ENFEITE DA FESTA FICA (30/12/2026). Nada cai em fileira: o palco e a roda ficam perto do meio do lugar, um de frente para o outro,
 * com o palco virado para um lado sorteado e um pouco torto; os varais vão de parede a parede em direções sorteadas e, onde não há parede dos
 * dois lados, abrem em leque a partir da roda. Nada fica em cima de parede, porta, objeto, ficha, água nem do que a cidade pinta no chão. O que
 * não cabe não é posto: quem conta ao mestre é o cartão. Pura: a sorte entra por parâmetro, e a mesma semente dá a mesma festa.
 */

export interface PecaDaFesta {
  readonly papel: PapelNaFesta
  readonly prop: Prop
}

/** O que falta pôr. */
export type EnfeitesQueFaltam = Omit<EnfeitesPedidos, 'musicos'>

const TIPO_DA_RODA: Readonly<Record<Exclude<RodaDaFesta, 'nada'>, TipoMobilia>> = { fogueira: 'fogueira', mastro: 'mastroDeFitas' }

/** Os pontos que se tentam, dos mais perto do meio para fora, e o sorteio que os embaralha um pouco, em casas. */
const LUGARES_TENTADOS = 700
const EMBARALHA_CASAS = 2
/** Livre em volta da roda, para se andar em volta dela; e dos lados, atrás e na frente do palco. Em casas. */
const LIVRE_NA_RODA_CASAS = 1.4
const LIVRE_NO_PALCO = { lados: 0.8, atras: 0.4, frente: 3 } as const
/** Do palco à roda, em casas, e a sorte por cima. */
const ATE_A_RODA_CASAS = 4
const ATE_A_RODA_SORTE_CASAS = 1
/** Quanto o palco fica torto, para cada lado, em graus. */
const PALCO_TORTO_GRAUS = 9
/** Os lugares diante do palco que já está posto, para a roda que entra depois. */
const LUGARES_DIANTE_DO_PALCO = 24
/** Os tambores no palco, em partes da largura e do fundo dele. */
const TAMBORES_NO_PALCO: Ponto = { x: 0.3, y: 0.14 }

/** O varal: de quantas a quantas casas, as retas que se sorteiam e a distância de um meio ao outro. */
const VARAL = { minimo: 3, maximo: 9, retas: 400, entreMeios: 3 } as const
/** O varal chega na parede quase de frente: mais deitado que isto (o cosseno), ele correria ao longo dela. */
const DE_FRENTE_PARA_A_PAREDE = 0.55
/** Em leque: a que distância do meio começa, o comprimento, e quantas direções se tentam. Em casas. */
const LEQUE = { comeca: 2.4, comprimento: 4, direcoes: 72, entreMeios: 1.6 } as const
/** O varal passa a isto do que está no chão, em casas. */
const FOLGA_DO_VARAL_CASAS = 0.3

const radianos = (graus: number): number => (graus * Math.PI) / 180

function meioDo({ rua, sala: { points } }: SalaDaVida): Ponto {
  if (rua !== undefined) return rua.meio
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)]
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

/** Os meios das casas do lugar, dos mais perto do meio dele para fora, um pouco embaralhados. */
function pontosDoLugar(sala: SalaDaVida, sorte: Sorte): Ponto[] {
  const [g, meio] = [sala.grid, meioDo(sala)]
  const pontos: Ponto[] = []
  const pintados = sala.rua?.pontos ?? sala.pedaco?.pontos
  if (pintados !== undefined) pontos.push(...pintados)
  else {
    const { points } = sala.sala
    const [x2, y2] = [Math.max(...points.map((p) => p.x)), Math.max(...points.map((p) => p.y))]
    for (let y = (Math.floor(Math.min(...points.map((p) => p.y)) / g) + 0.5) * g; y < y2; y += g) {
      for (let x = (Math.floor(Math.min(...points.map((p) => p.x)) / g) + 0.5) * g; x < x2; x += g) if (dentroDaSala(sala, { x, y })) pontos.push({ x, y })
    }
  }
  return pontos
    .map((p) => ({ p, longe: Math.hypot(p.x - meio.x, p.y - meio.y) + sorte() * EMBARALHA_CASAS * g }))
    .sort((a, b) => a.longe - b.longe)
    .map(({ p }) => p)
}

function embaralhar<T>(lista: readonly T[], sorte: Sorte): T[] {
  return lista.map((item) => ({ item, n: sorte() })).sort((a, b) => a.n - b.n).map(({ item }) => item)
}

/** A caixa reta em volta da peça girada, com a folga de cada lado dela. */
function caixaComFolga(centro: Ponto, giro: number, { width, height }: Prop, lados: number, atras: number, frente: number): Caixa {
  const cantos = [-1, 1].flatMap((x) => [-height / 2 - atras, height / 2 + frente].map((y) => noMundo(centro, giro, { x: x * (width / 2 + lados), y })))
  return { x1: Math.min(...cantos.map((p) => p.x)), y1: Math.min(...cantos.map((p) => p.y)), x2: Math.max(...cantos.map((p) => p.x)), y2: Math.max(...cantos.map((p) => p.y)) }
}

/** Um varal: o meio, a direção (radianos) e o comprimento (px). */
interface Traco {
  readonly meio: Ponto
  readonly angulo: number
  readonly comprimento: number
}

const pontas = ({ meio, angulo, comprimento }: Traco): readonly [Ponto, Ponto] => {
  const [dx, dy] = [(Math.cos(angulo) * comprimento) / 2, (Math.sin(angulo) * comprimento) / 2]
  return [{ x: meio.x - dx, y: meio.y - dy }, { x: meio.x + dx, y: meio.y + dy }]
}

const lado = (a: Ponto, b: Ponto, p: Ponto): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)

function seCruzam(um: Traco, outro: Traco): boolean {
  const [[a, b], [c, d]] = [pontas(um), pontas(outro)]
  return lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0
}

/** Quem põe os enfeites num lugar: sabe o que já ocupa o chão, e o que vai pondo passa a ocupar também. */
class Colocador {
  private readonly g: number
  private readonly piso: number
  private readonly tapado: (c: Caixa) => boolean
  private readonly portas: readonly Caixa[]
  private readonly doChao: readonly Caixa[]
  /** O palco é rente ao piso, e o chão não o conta. */
  private readonly daFesta: Caixa[] = []
  private readonly varais: Traco[] = []
  private readonly pontos: readonly Ponto[]
  readonly novas: PecaDaFesta[] = []

  constructor(private readonly map: MapData, private readonly sala: SalaDaVida, private readonly postas: readonly PecaDaFesta[], private readonly sorte: Sorte, private readonly novoId: () => string) {
    this.g = map.grid
    this.piso = sala.piso
    this.tapado = ocupado(map, sala)
    this.portas = frenteDasPortas(map, sala.piso)
    this.doChao = caixasDoPiso(map, sala.piso)
    this.pontos = pontosDoLugar(sala, sorte)
    for (const { papel, prop } of postas) {
      if (papel === 'bandeirinhas' || papel === 'lanternas') this.varais.push({ meio: prop, angulo: radianos(prop.rotation ?? 0), comprimento: prop.width })
      else this.daFesta.push(caixaDoObjeto(prop))
    }
  }

  private por(papel: PapelNaFesta, molde: Prop, centro: Ponto, giro: number, mais: Partial<Prop> = {}): Prop {
    const prop: Prop = { ...molde, ...mais, id: this.novoId(), x: centro.x, y: centro.y, ...(giro === 0 ? {} : { rotation: giro }), ...(this.piso === 0 ? {} : { piso: this.piso }) }
    this.novas.push({ papel, prop })
    return prop
  }

  private posta(papel: PapelNaFesta): Prop | null {
    return [...this.postas, ...this.novas].find((p) => p.papel === papel)?.prop ?? null
  }


  /** A caixa toda é chão livre deste lugar. */
  private livre(c: Caixa): boolean {
    const centro = { x: (c.x1 + c.x2) / 2, y: (c.y1 + c.y2) / 2 }
    return vaoNaRua(this.sala, c) && !this.daFesta.some((o) => seTocam(o, c)) && !this.tapado(c) && (this.sala.rua !== undefined || salaOnde(this.map, centro, this.piso) === this.sala.sala.id)
  }

  /** A peça fica no chão livre e fora da frente das portas. */
  private cabe(peca: Caixa, comFolga: Caixa): boolean {
    return this.livre(comFolga) && !this.portas.some((p) => seTocam(p, peca))
  }

  /** O palco e a roda que faltam: juntos, um de frente para o outro; se juntos não cabem, cada um onde couber. */
  palcoERoda(palco: boolean, roda: RodaDaFesta): void {
    const moldeDaRoda = roda === 'nada' ? null : criarMovel(TIPO_DA_RODA[roda], { x: 0, y: 0 }, this.g, '')
    const moldeDoPalco = palco ? criarMovel('palcoDeBardo', { x: 0, y: 0 }, this.g, '') : null
    const giros = (): number[] => embaralhar([0, 90, 180, 270], this.sorte).map((k) => (k + (this.sorte() * 2 - 1) * PALCO_TORTO_GRAUS + 360) % 360)
    const rodaEm = (c: Ponto): Caixa | null => {
      if (moldeDaRoda === null) return null
      const peca = caixaComFolga(c, 0, moldeDaRoda, 0, 0, 0)
      const folga = LIVRE_NA_RODA_CASAS * this.g
      return this.cabe(peca, caixaComFolga(c, 0, moldeDaRoda, folga, folga, folga)) ? peca : null
    }
    const palcoEm = (centro: Ponto, giro: number): Caixa | null => {
      if (moldeDoPalco === null) return null
      const { lados, atras, frente } = LIVRE_NO_PALCO
      const peca = caixaComFolga(centro, giro, moldeDoPalco, 0, 0, 0)
      return this.cabe(peca, caixaComFolga(centro, giro, moldeDoPalco, lados * this.g, atras * this.g, frente * this.g)) ? peca : null
    }
    const ateARoda = (fundo: number): number => fundo / 2 + (ATE_A_RODA_CASAS + this.sorte() * ATE_A_RODA_SORTE_CASAS) * this.g
    const porPalco = (centro: Ponto, giro: number, caixa: Caixa): void => {
      if (moldeDoPalco === null) return
      this.por('palco', moldeDoPalco, centro, giro)
      this.daFesta.push(caixa)
      const { width, height } = moldeDoPalco
      const tambores = criarMovel('tambores', { x: 0, y: 0 }, this.g, '')
      this.por('tambores', tambores, noMundo(centro, giro, { x: TAMBORES_NO_PALCO.x * width, y: TAMBORES_NO_PALCO.y * height }), giro, { emCima: true })
    }
    const porRoda = (c: Ponto, caixa: Caixa): void => {
      if (moldeDaRoda === null) return
      this.por('roda', moldeDaRoda, c, 0)
      this.daFesta.push(caixa)
    }
    /** O palco virado para `c`. */
    const palcoParaARoda = (c: Ponto): boolean =>
      moldeDoPalco !== null && giros().some((giro) => {
        const centro = noMundo(c, giro, { x: 0, y: -ateARoda(moldeDoPalco.height) })
        const caixa = palcoEm(centro, giro)
        if (caixa !== null) porPalco(centro, giro, caixa)
        return caixa !== null
      })
    const perto = this.pontos.slice(0, LUGARES_TENTADOS)
    const [rodaPosta, palcoPosto] = [this.posta('roda'), this.posta('palco')]
    if (moldeDoPalco !== null && moldeDaRoda !== null) {
      // A roda conta como posta enquanto o palco procura o lado dele.
      for (const c of perto) {
        const caixa = rodaEm(c)
        if (caixa === null || !palcoParaARoda(c)) continue
        porRoda(c, caixa)
        return
      }
    }
    if (moldeDoPalco !== null && !(rodaPosta !== null && palcoParaARoda(rodaPosta))) {
      perto.some((c) => giros().some((giro) => {
        const caixa = palcoEm(c, giro)
        if (caixa !== null) porPalco(c, giro, caixa)
        return caixa !== null
      }))
    }
    if (moldeDaRoda !== null) {
      const diante = palcoPosto === null ? [] : Array.from({ length: LUGARES_DIANTE_DO_PALCO }, () => noMundo(palcoPosto, palcoPosto.rotation ?? 0, { x: (this.sorte() - 0.5) * 2 * this.g, y: ateARoda(palcoPosto.height) }))
      for (const c of [...diante, ...perto]) {
        const caixa = rodaEm(c)
        if (caixa === null) continue
        porRoda(c, caixa)
        return
      }
    }
  }

  /** O ponto está em cima de alguma coisa do chão, com a folga do varal. */
  private emCimaDeAlgo({ x, y }: Ponto): boolean {
    const f = FOLGA_DO_VARAL_CASAS * this.g
    const tem = (c: Caixa): boolean => x > c.x1 - f && x < c.x2 + f && y > c.y1 - f && y < c.y2 + f
    return this.daFesta.some(tem) || this.doChao.some(tem)
  }

  /** O varal passa por cima só de chão livre deste lugar, longe dos outros, com os mastros fora da frente das portas. */
  private varalServe(t: Traco, entreMeios: number): boolean {
    if (this.varais.some((v) => Math.hypot(v.meio.x - t.meio.x, v.meio.y - t.meio.y) < entreMeios * this.g || seCruzam(v, t))) return false
    const [a, b] = pontas(t)
    if ([a, b].some((p) => this.portas.some((c) => p.x > c.x1 && p.x < c.x2 && p.y > c.y1 && p.y < c.y2))) return false
    const partes = Math.ceil((t.comprimento / this.g) * 2)
    // As pontas encostam na parede: quem diz se é chão são os pontos do meio.
    for (let k = 1; k < partes; k += 1) {
      const p = { x: a.x + ((b.x - a.x) * k) / partes, y: a.y + ((b.y - a.y) * k) / partes }
      if (!dentroDaSala(this.sala, p) || !noPedaco(this.sala, p) || this.emCimaDeAlgo(p)) return false
    }
    return true
  }

  /** A reta por `m` na direção `angulo`, de uma parede à outra; `null` = sem parede dos dois lados, ou longe demais. */
  private deParedeAParede(m: Ponto, angulo: number): Traco | null {
    const [ux, uy] = [Math.cos(angulo), Math.sin(angulo)]
    let [antes, depois] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]
    let [deitadoAntes, deitadoDepois] = [true, true]
    for (const w of this.sala.barreiras) {
      if (ehParedeDeObjeto(w.id) || ehParedeDePecaDaCidade(w.id)) continue
      const [wx, wy] = [w.x2 - w.x1, w.y2 - w.y1]
      const cruz = ux * wy - uy * wx
      const comprimento = Math.hypot(wx, wy)
      if (comprimento === 0 || Math.abs(cruz) < 1e-9) continue
      const naParede = ((w.x1 - m.x) * uy - (w.y1 - m.y) * ux) / cruz
      if (naParede < 0 || naParede > 1) continue
      const t = ((w.x1 - m.x) * wy - (w.y1 - m.y) * wx) / cruz
      const deitado = Math.abs(cruz) / comprimento < DE_FRENTE_PARA_A_PAREDE
      if (t > 0 && t < depois) [depois, deitadoDepois] = [t, deitado]
      if (t <= 0 && t > antes) [antes, deitadoAntes] = [t, deitado]
    }
    const casas = Math.floor(((depois - antes) / this.g) * 2) / 2
    if (deitadoAntes || deitadoDepois || !(casas >= VARAL.minimo && casas <= VARAL.maximo)) return null
    const noMeio = (antes + depois) / 2
    return { meio: { x: m.x + ux * noMeio, y: m.y + uy * noMeio }, angulo, comprimento: casas * this.g }
  }

  private acharVaral(): Traco | null {
    // Metade das retas nasce perto do meio do lugar, onde a festa está; o resto, em qualquer canto dele.
    const perto = this.pontos.slice(0, Math.max(1, Math.ceil(this.pontos.length / 3)))
    for (let k = 0; k < VARAL.retas; k += 1) {
      const daqui = k % 2 === 0 ? perto : this.pontos
      const m = daqui[Math.floor(this.sorte() * daqui.length)]
      const traco = m === undefined ? null : this.deParedeAParede(m, this.sorte() * Math.PI)
      if (traco !== null && this.varalServe(traco, VARAL.entreMeios)) return traco
    }
    const centro = this.posta('roda') ?? this.posta('palco') ?? meioDo(this.sala)
    const comprimento = LEQUE.comprimento * this.g
    for (let k = 0; k < LEQUE.direcoes; k += 1) {
      const [angulo, longe] = [this.sorte() * Math.PI * 2, LEQUE.comeca * this.g + comprimento / 2]
      const traco = { meio: { x: centro.x + Math.cos(angulo) * longe, y: centro.y + Math.sin(angulo) * longe }, angulo, comprimento }
      if (this.varalServe(traco, LEQUE.entreMeios)) return traco
    }
    return null
  }

  /** Os varais que faltam, um de cada tipo por vez, até acabarem ou não caberem mais. */
  porVarais(bandeirinhas: number, lanternas: number): void {
    const faltam = { bandeirinhas, lanternas }
    for (let vez = 0; faltam.bandeirinhas + faltam.lanternas > 0; vez += 1) {
      const papel = (vez % 2 === 0 && faltam.lanternas > 0) || faltam.bandeirinhas === 0 ? 'lanternas' : 'bandeirinhas'
      const traco = this.acharVaral()
      if (traco === null) return
      faltam[papel] -= 1
      this.varais.push(traco)
      const molde = criarMovel(papel === 'lanternas' ? 'varalDeLanternas' : 'varalDeBandeirinhas', { x: 0, y: 0 }, this.g, '')
      // Está no alto: ninguém esbarra nele.
      this.por(papel, molde, traco.meio, Math.round((traco.angulo * 1800) / Math.PI) / 10, { width: traco.comprimento, barraPassagem: false })
    }
  }
}

/** As peças novas que `faltam` neste lugar, em volta das `postas` pela festa; o que não coube não está na lista. */
export function pecasNovas(map: MapData, sala: SalaDaVida, faltam: EnfeitesQueFaltam, postas: readonly PecaDaFesta[], sorte: Sorte, novoId: () => string): readonly PecaDaFesta[] {
  if (!faltam.palco && faltam.roda === 'nada' && faltam.bandeirinhas + faltam.lanternas === 0) return []
  const quem = new Colocador(map, sala, postas, sorte, novoId)
  quem.palcoERoda(faltam.palco, faltam.roda)
  quem.porVarais(faltam.bandeirinhas, faltam.lanternas)
  return quem.novas
}

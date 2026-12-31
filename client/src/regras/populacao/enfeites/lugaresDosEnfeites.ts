import { criarMovel } from '../../../lib/doMobilia/catalogo'
import { ehParedeDeObjeto, PREFIXO_DO_ID } from '../../../lib/obstaculosDeObjeto'
import { dentroDaSala, noPedaco, salaOnde, type SalaDaVida } from '../../../lib/vida/sala'
import type { Ponto, Sorte } from '../../../lib/vida/tipos'
import type { MapData, Prop, TipoMobilia } from '../../../types/map'
import type { EnfeitesPedidos, LugarDaPeca, PapelNaFesta, RodaDaFesta } from '../../../types/mapa/festaNoMapa'
import type { Caixa as CaixaNaGrade } from '../../cidade/contas'
import { caixaDaPeca, quemFicaNaPraca, seTiraDaPraca, seTocam as seTocamNaGrade } from '../../cidade/pecasDaPraca'
import { ehParedeDePecaDaCidade } from '../rua/pecasDaCidade'
import { type Caixa, caixaDoObjeto, caixasDoPiso, frenteDasPortas, ocupado, seTocam, vaoNaRua } from '../vaoLivre'
import { caixaComFolga, caixaDaRoda, caixaDoPalco } from './chaoLimpo'
import { noMundo } from './noMundo'
import { comAsPecasDaPraca, pecasDasPracas } from './pracaDaFesta'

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
/** Na praça em que é preciso abrir lugar: todos os pontos dela, e o palco também na diagonal. */
const LUGARES_NA_PRACA = 2_500
const GIROS = [0, 90, 180, 270]
const GIROS_NA_PRACA = [0, 45, 90, 135, 180, 225, 270, 315]
/** Do palco à roda, em casas, e a sorte por cima. */
const ATE_A_RODA_CASAS = 4
const ATE_A_RODA_SORTE_CASAS = 1
/** Quantas voltas o palco dá em torno da roda que já está posta, à procura de um lado em que caiba. */
const VOLTAS_NA_RODA = 6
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
/** Quanto pesa, na escolha do lugar, cada varal já posto por cima do palco ou da roda: só se não houver outro lugar. */
const PESO_DO_VARAL = 20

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

/** Um varal: o meio, a direção (radianos) e o comprimento (px). */
interface Traco {
  readonly meio: Ponto
  readonly angulo: number
  readonly comprimento: number
}

const tracoDoVaral = ({ x, y, giro, largura }: Pick<LugarDaPeca, 'x' | 'y' | 'giro' | 'largura'>): Traco => ({ meio: { x, y }, angulo: radianos(giro), comprimento: largura })

const pontas = ({ meio, angulo, comprimento }: Traco): readonly [Ponto, Ponto] => {
  const [dx, dy] = [(Math.cos(angulo) * comprimento) / 2, (Math.sin(angulo) * comprimento) / 2]
  return [{ x: meio.x - dx, y: meio.y - dy }, { x: meio.x + dx, y: meio.y + dy }]
}

const lado = (a: Ponto, b: Ponto, p: Ponto): number => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)

function seCruzam(um: Traco, outro: Traco): boolean {
  const [[a, b], [c, d]] = [pontas(um), pontas(outro)]
  return lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0
}

/** Um lugar em que o palco e a roda cabem; `null` = a peça que não se pediu ou que não coube junto. */
interface Postura {
  readonly palco: { readonly centro: Ponto; readonly giro: number; readonly peca: Caixa; readonly comFolga: Caixa } | null
  readonly roda: { readonly centro: Ponto; readonly peca: Caixa; readonly comFolga: Caixa } | null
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

  constructor(private readonly map: MapData, private readonly sala: SalaDaVida, private readonly postas: readonly PecaDaFesta[], private readonly sorte: Sorte, private readonly novoId: () => string, private readonly custo: ((c: Caixa) => number) | null = null) {
    this.g = map.grid
    this.piso = sala.piso
    // O que a festa já pôs conta por `daFesta` e `varais`, como quando ela nasce: a caixa reta de um varal torto taparia meia praça.
    const dela = postas.map((p) => p.prop.id)
    const semEla = dela.length === 0 ? map : { ...map, props: map.props.filter((p) => !dela.includes(p.id)) }
    const semAsVoltas = dela.length === 0 ? sala : { ...sala, barreiras: sala.barreiras.filter((w) => !dela.some((id) => w.id.startsWith(`${PREFIXO_DO_ID}${id}:`))) }
    this.tapado = ocupado(semEla, semAsVoltas)
    this.portas = frenteDasPortas(map, sala.piso)
    this.doChao = caixasDoPiso(semEla, sala.piso)
    this.pontos = pontosDoLugar(sala, sorte)
    for (const { papel, prop } of postas) {
      if (papel === 'bandeirinhas' || papel === 'lanternas') this.varais.push(tracoDoVaral({ x: prop.x, y: prop.y, giro: prop.rotation ?? 0, largura: prop.width }))
      else this.daFesta.push(caixaDoObjeto(prop))
    }
  }

  private por(papel: PapelNaFesta, molde: Prop, centro: Ponto, giro: number, mais: Partial<Prop> = {}): Prop {
    const prop: Prop = { ...molde, ...mais, id: this.novoId(), x: centro.x, y: centro.y, ...(giro === 0 ? {} : { rotation: giro }), ...(this.piso === 0 ? {} : { piso: this.piso }) }
    this.novas.push({ papel, prop })
    return prop
  }

  private porPalco(molde: Prop, centro: Ponto, giro: number, peca: Caixa): void {
    this.por('palco', molde, centro, giro)
    this.daFesta.push(peca)
    const tambores = criarMovel('tambores', { x: 0, y: 0 }, this.g, '')
    this.por('tambores', tambores, noMundo(centro, giro, { x: TAMBORES_NO_PALCO.x * molde.width, y: TAMBORES_NO_PALCO.y * molde.height }), giro, { emCima: true })
  }

  private porRoda(molde: Prop, centro: Ponto, peca: Caixa): void {
    this.por('roda', molde, centro, 0)
    this.daFesta.push(peca)
  }

  private porVaral(papel: 'bandeirinhas' | 'lanternas', traco: Traco): void {
    this.varais.push(traco)
    const molde = criarMovel(papel === 'lanternas' ? 'varalDeLanternas' : 'varalDeBandeirinhas', { x: 0, y: 0 }, this.g, '')
    // Está no alto: ninguém esbarra nele.
    this.por(papel, molde, traco.meio, Math.round((traco.angulo * 1800) / Math.PI) / 10, { width: traco.comprimento, barraPassagem: false })
  }

  private posta(papel: PapelNaFesta): Prop | null {
    return [...this.postas, ...this.novas].find((p) => p.papel === papel)?.prop ?? null
  }

  /** A caixa toda é chão livre deste lugar. `deFrente` = o palco e a roda à distância certa um do outro: ali a folga de um chega na do outro. */
  private livre(c: Caixa, deFrente: boolean): boolean {
    const centro = { x: (c.x1 + c.x2) / 2, y: (c.y1 + c.y2) / 2 }
    return vaoNaRua(this.sala, c) && (deFrente || !this.daFesta.some((o) => seTocam(o, c))) && !this.tapado(c) && (this.sala.rua !== undefined || salaOnde(this.map, centro, this.piso) === this.sala.sala.id)
  }

  /** O varal de meia em meia casa, sem as pontas, que encostam na parede ou na peça ao lado. */
  private meiosDoVaral(t: Traco): Ponto[] {
    const [a, b] = pontas(t)
    const partes = Math.ceil((t.comprimento / this.g) * 2)
    return Array.from({ length: Math.max(0, partes - 1) }, (_, i) => ({ x: a.x + ((b.x - a.x) * (i + 1)) / partes, y: a.y + ((b.y - a.y) * (i + 1)) / partes }))
  }

  /** O ponto está em cima desta caixa, com a folga do varal. */
  private emCima({ x, y }: Ponto, c: Caixa): boolean {
    const f = FOLGA_DO_VARAL_CASAS * this.g
    return x > c.x1 - f && x < c.x2 + f && y > c.y1 - f && y < c.y2 + f
  }

  /** Quantos varais já postos passam por cima desta peça: a mesma conta de quando o varal é que procura lugar. */
  private varaisEmCima(peca: Caixa): number {
    return this.varais.filter((v) => this.meiosDoVaral(v).some((p) => this.emCima(p, peca))).length
  }

  /** A peça fica no chão livre, fora da frente das portas e, enquanto houver outro lugar, fora de baixo dos varais. */
  private cabe(peca: Caixa, comFolga: Caixa, deFrente: boolean): boolean {
    return this.livre(comFolga, deFrente) && !this.portas.some((p) => seTocam(p, peca)) && (this.custo !== null || this.varaisEmCima(peca) === 0)
  }

  /** O que as chaves do cartão tiraram e agora falta volta para onde estava, se nada tomou o lugar. */
  devolver(faltam: EnfeitesQueFaltam, estavam: readonly LugarDaPeca[]): void {
    const onde = (papel: PapelNaFesta): LugarDaPeca | undefined => estavam.find((l) => l.papel === papel)
    const [palco, roda] = [faltam.palco ? onde('palco') : undefined, onde('roda')]
    if (palco !== undefined) {
      const molde = criarMovel('palcoDeBardo', { x: 0, y: 0 }, this.g, '')
      const peca = caixaComFolga(palco, palco.giro, molde, 0, 0, 0)
      if (this.cabe(peca, peca, false)) this.porPalco(molde, { x: palco.x, y: palco.y }, palco.giro, peca)
    }
    if (roda !== undefined && faltam.roda !== 'nada') {
      const molde = criarMovel(TIPO_DA_RODA[faltam.roda], { x: 0, y: 0 }, this.g, '')
      const peca = caixaComFolga(roda, 0, molde, 0, 0, 0)
      if (this.cabe(peca, peca, false)) this.porRoda(molde, { x: roda.x, y: roda.y }, peca)
    }
    for (const papel of ['bandeirinhas', 'lanternas'] as const) { // as const: os dois papéis de varal
      let quantos = faltam[papel]
      for (const lugar of estavam) {
        if (quantos === 0) break
        if (lugar.papel !== papel || !this.varalVolta(tracoDoVaral(lugar))) continue
        this.porVaral(papel, tracoDoVaral(lugar))
        quantos -= 1
      }
    }
  }

  /**
   * O palco e a roda que faltam: juntos, um de frente para o outro; se juntos não cabem, cada um onde couber. Com `custo`, o lugar é o que
   * tira menos da praça, e não o primeiro em que cabem.
   */
  palcoERoda(palco: boolean, roda: RodaDaFesta): void {
    const moldeDaRoda = roda === 'nada' ? null : criarMovel(TIPO_DA_RODA[roda], { x: 0, y: 0 }, this.g, '')
    const moldeDoPalco = palco ? criarMovel('palcoDeBardo', { x: 0, y: 0 }, this.g, '') : null
    const giros = (): number[] => embaralhar(this.custo === null ? GIROS : GIROS_NA_PRACA, this.sorte).map((k) => (k + (this.sorte() * 2 - 1) * PALCO_TORTO_GRAUS + 360) % 360)
    const rodaEm = (centro: Ponto, deFrente = false): Postura['roda'] => {
      if (moldeDaRoda === null) return null
      const [peca, comFolga] = [caixaComFolga(centro, 0, moldeDaRoda, 0, 0, 0), caixaDaRoda(centro, moldeDaRoda, this.g)]
      return this.cabe(peca, comFolga, deFrente) ? { centro, peca, comFolga } : null
    }
    const palcoEm = (centro: Ponto, giro: number, deFrente = false): Postura['palco'] => {
      if (moldeDoPalco === null) return null
      const [peca, comFolga] = [caixaComFolga(centro, giro, moldeDoPalco, 0, 0, 0), caixaDoPalco(centro, giro, moldeDoPalco, this.g)]
      return this.cabe(peca, comFolga, deFrente) ? { centro, giro, peca, comFolga } : null
    }
    const ateARoda = (fundo: number): number => fundo / 2 + (ATE_A_RODA_CASAS + this.sorte() * ATE_A_RODA_SORTE_CASAS) * this.g
    /** O palco virado para `c`. */
    const palcoParaARoda = function* (c: Ponto): Generator<Postura['palco']> {
      if (moldeDoPalco === null) return
      for (const giro of giros()) {
        const lugar = palcoEm(noMundo(c, giro, { x: 0, y: -ateARoda(moldeDoPalco.height) }), giro, true)
        if (lugar !== null) yield lugar
      }
    }
    const perto = this.pontos.slice(0, this.custo === null ? LUGARES_TENTADOS : LUGARES_NA_PRACA)
    const [rodaPosta, palcoPosto] = [this.posta('roda'), this.posta('palco')]
    const juntos = function* (): Generator<Postura> {
      for (const c of perto) {
        const daRoda = rodaEm(c)
        // A roda conta como posta enquanto o palco procura o lado dele.
        if (daRoda !== null) for (const doPalco of palcoParaARoda(c)) yield { palco: doPalco, roda: daRoda }
      }
    }
    const soOPalco = function* (): Generator<Postura> {
      if (rodaPosta !== null) for (let volta = 0; volta < VOLTAS_NA_RODA; volta += 1) for (const doPalco of palcoParaARoda(rodaPosta)) yield { palco: doPalco, roda: null }
      for (const c of perto) for (const giro of giros()) yield { palco: palcoEm(c, giro), roda: null }
    }
    const soARoda = (diante: readonly Ponto[]): Generator<Postura> => (function* () {
      for (const c of diante) yield { palco: null, roda: rodaEm(c, true) }
      for (const c of perto) yield { palco: null, roda: rodaEm(c) }
    })()
    const por = (postura: Postura | null): boolean => {
      if (postura === null) return false
      const { palco: doPalco, roda: daRoda } = postura
      if (doPalco !== null && moldeDoPalco !== null) this.porPalco(moldeDoPalco, doPalco.centro, doPalco.giro, doPalco.peca)
      if (daRoda !== null && moldeDaRoda !== null) this.porRoda(moldeDaRoda, daRoda.centro, daRoda.peca)
      return true
    }
    if (moldeDoPalco !== null && moldeDaRoda !== null && por(this.melhor(juntos()))) return
    if (moldeDoPalco !== null) por(this.melhor(soOPalco()))
    if (moldeDaRoda !== null) {
      const diante = palcoPosto === null ? [] : Array.from({ length: LUGARES_DIANTE_DO_PALCO }, () => noMundo(palcoPosto, palcoPosto.rotation ?? 0, { x: (this.sorte() - 0.5) * 2 * this.g, y: ateARoda(palcoPosto.height) }))
      por(this.melhor(soARoda(diante)))
    }
  }

  /** O primeiro lugar que serve ou, com `custo`, o que custa menos; de graça, não há por que procurar mais. */
  private melhor(lugares: Iterable<Postura>): Postura | null {
    let [achado, menor]: [Postura | null, number] = [null, Number.POSITIVE_INFINITY]
    const daPraca = this.custo
    const custoDe = (peca: Postura['palco'] | Postura['roda']): number => (peca === null || daPraca === null ? 0 : daPraca(peca.comFolga) + this.varaisEmCima(peca.peca) * PESO_DO_VARAL)
    for (const lugar of lugares) {
      if (lugar.palco === null && lugar.roda === null) continue
      if (daPraca === null) return lugar
      const custo = custoDe(lugar.palco) + custoDe(lugar.roda)
      if (custo >= menor) continue
      ;[achado, menor] = [lugar, custo]
      if (custo === 0) break
    }
    return achado
  }

  private emCimaDeAlgo(p: Ponto): boolean {
    return [this.daFesta, this.doChao].some((caixas) => caixas.some((c) => this.emCima(p, c)))
  }

  /** Um varal destes está perto demais, ou atravessado neste. */
  private atrapalha(varais: readonly Traco[], t: Traco, entreMeios: number): boolean {
    return varais.some((v) => Math.hypot(v.meio.x - t.meio.x, v.meio.y - t.meio.y) < entreMeios * this.g || seCruzam(v, t))
  }

  /** O varal que já esteve ali: só outra peça da festa o impede. O que a cidade voltou a pintar no chão fica embaixo dele. */
  private varalVolta(t: Traco): boolean {
    return !this.atrapalha(this.varais, t, LEQUE.entreMeios) && !this.meiosDoVaral(t).some((p) => this.daFesta.some((c) => this.emCima(p, c)))
  }

  /** O varal passa por cima só de chão livre deste lugar, longe dos outros, com os mastros fora da frente das portas. */
  private varalServe(t: Traco, entreMeios: number): boolean {
    if (this.atrapalha(this.varais, t, entreMeios)) return false
    const [a, b] = pontas(t)
    if ([a, b].some((p) => this.portas.some((c) => p.x > c.x1 && p.x < c.x2 && p.y > c.y1 && p.y < c.y2))) return false
    return this.meiosDoVaral(t).every((p) => dentroDaSala(this.sala, p) && noPedaco(this.sala, p) && !this.emCimaDeAlgo(p))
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

  /** `guardados` = os lugares de varais desligados agora: o novo só os toma se não couber em outro. */
  private acharVaral(guardados: readonly Traco[]): Traco | null {
    // Metade das retas nasce perto do meio do lugar, onde a festa está; o resto, em qualquer canto dele.
    const perto = this.pontos.slice(0, Math.max(1, Math.ceil(this.pontos.length / 3)))
    for (let k = 0; k < VARAL.retas; k += 1) {
      const daqui = k % 2 === 0 ? perto : this.pontos
      const m = daqui[Math.floor(this.sorte() * daqui.length)]
      const traco = m === undefined ? null : this.deParedeAParede(m, this.sorte() * Math.PI)
      if (traco !== null && !this.atrapalha(guardados, traco, VARAL.entreMeios) && this.varalServe(traco, VARAL.entreMeios)) return traco
    }
    const centro = this.posta('roda') ?? this.posta('palco') ?? meioDo(this.sala)
    const comprimento = LEQUE.comprimento * this.g
    for (let k = 0; k < LEQUE.direcoes; k += 1) {
      const [angulo, longe] = [this.sorte() * Math.PI * 2, LEQUE.comeca * this.g + comprimento / 2]
      const traco = { meio: { x: centro.x + Math.cos(angulo) * longe, y: centro.y + Math.sin(angulo) * longe }, angulo, comprimento }
      if (!this.atrapalha(guardados, traco, LEQUE.entreMeios) && this.varalServe(traco, LEQUE.entreMeios)) return traco
    }
    return guardados.length === 0 ? null : this.acharVaral([])
  }

  /** Os varais que faltam, um de cada tipo por vez, até acabarem ou não caberem mais. */
  porVarais({ bandeirinhas, lanternas }: Pick<EnfeitesQueFaltam, 'bandeirinhas' | 'lanternas'>, guardados: readonly Traco[]): void {
    const faltam = { bandeirinhas, lanternas }
    for (let vez = 0; faltam.bandeirinhas + faltam.lanternas > 0; vez += 1) {
      const papel = (vez % 2 === 0 && faltam.lanternas > 0) || faltam.bandeirinhas === 0 ? 'lanternas' : 'bandeirinhas'
      const traco = this.acharVaral(guardados)
      if (traco === null) return
      faltam[papel] -= 1
      this.porVaral(papel, traco)
    }
  }
}

/** O que cada peça da praça pesa na escolha do lugar: a festa prefere tirar três canteiros a tirar o chafariz. */
const PESO_DA_PECA: Readonly<Record<string, number>> = { chafariz: 8, estatua: 5, poco: 5, barraca0: 3, barraca1: 3, carroca: 2 }

const quantasGrandes = (novas: readonly PecaDaFesta[]): number => novas.filter((p) => p.papel === 'palco' || p.papel === 'roda').length

/** `limpa` = a festa pode tirar o que a cidade pinta na praça; `estavam` = de onde as chaves do cartão tiraram peças. */
interface ComoProcurar {
  readonly limpa?: boolean
  readonly estavam?: readonly LugarDaPeca[]
}

interface Achadas {
  /** O mapa com a praça já aberta onde o palco e a roda ficaram (sem `limpa`, o mesmo mapa). */
  readonly map: MapData
  readonly novas: readonly PecaDaFesta[]
}

/**
 * As peças novas que `faltam` neste lugar, em volta das `postas` pela festa; o que não coube não está na lista. A que uma chave do cartão tinha
 * tirado volta para onde estava. Sem vão para o palco ou a roda, eles procuram outra vez no lugar inteiro; com `limpa`, onde se tira menos da
 * praça da cidade. Quem tira é `comAPracaDaFesta`, depois.
 */
export function pecasNovas(map: MapData, sala: SalaDaVida, faltam: EnfeitesQueFaltam, postas: readonly PecaDaFesta[], sorte: Sorte, novoId: () => string, { limpa = false, estavam = [] }: ComoProcurar = {}): readonly PecaDaFesta[] {
  if (!faltam.palco && faltam.roda === 'nada' && faltam.bandeirinhas + faltam.lanternas === 0) return []
  if (estavam.length === 0) return procurar(map, sala, faltam, postas, sorte, novoId, limpa, [])
  const { map: aberto, sala: semVoltas } = comAPracaAberta(map, sala, limpa)
  const deVolta = new Colocador(aberto, semVoltas, postas, sorte, novoId)
  deVolta.devolver(faltam, estavam)
  const voltaram = deVolta.novas
  const quantas = (papel: PapelNaFesta): number => voltaram.filter((p) => p.papel === papel).length
  const ainda: EnfeitesQueFaltam = { palco: faltam.palco && quantas('palco') === 0, roda: quantas('roda') === 0 ? faltam.roda : 'nada', bandeirinhas: faltam.bandeirinhas - quantas('bandeirinhas'), lanternas: faltam.lanternas - quantas('lanternas') }
  const guardados = estavam.filter((l) => (l.papel === 'bandeirinhas' || l.papel === 'lanternas') && !voltaram.some(({ prop }) => prop.x === l.x && prop.y === l.y)).map(tracoDoVaral)
  return [...voltaram, ...procurar(limpa ? abertaPara(map, [...postas, ...voltaram]) : map, sala, ainda, [...postas, ...voltaram], sorte, novoId, limpa, guardados)]
}

function procurar(map: MapData, sala: SalaDaVida, faltam: EnfeitesQueFaltam, postas: readonly PecaDaFesta[], sorte: Sorte, novoId: () => string, limpa: boolean, guardados: readonly Traco[]): readonly PecaDaFesta[] {
  const quem = new Colocador(map, sala, postas, sorte, novoId)
  quem.palcoERoda(faltam.palco, faltam.roda)
  const grandes = (faltam.palco ? 1 : 0) + (faltam.roda === 'nada' ? 0 : 1)
  const naPraca = quantasGrandes(quem.novas) < grandes ? procurandoMais(map, sala, faltam, postas, sorte, novoId, limpa) : null
  if (naPraca !== null && quantasGrandes(naPraca.novas) > quantasGrandes(quem.novas)) {
    const varais = new Colocador(naPraca.map, sala, [...postas, ...naPraca.novas], sorte, novoId)
    varais.porVarais(faltam, guardados)
    return [...naPraca.novas, ...varais.novas]
  }
  quem.porVarais(faltam, guardados)
  return quem.novas
}

/** O lugar sem nada do que a festa pode tirar. As paredes de mentira em volta das peças saem com elas: as que não são da praça seguem no chão ocupado do mapa. */
function comAPracaAberta(map: MapData, sala: SalaDaVida, limpa: boolean): { readonly map: MapData; readonly sala: SalaDaVida } {
  return limpa ? { map: comAsPecasDaPraca(map, (p) => !seTiraDaPraca(p)), sala: { ...sala, barreiras: sala.barreiras.filter((w) => !ehParedeDePecaDaCidade(w.id)) } } : { map, sala }
}

const naGradeDaCidade = ({ cidade, grid }: MapData) => ({ x1, y1, x2, y2 }: Caixa): CaixaNaGrade => {
  const grade = cidade?.grade ?? grid
  return [x1 / grade, y1 / grade, x2 / grade, y2 / grade]
}

/** O mapa com a praça aberta só onde estão estas peças da festa. */
function abertaPara(map: MapData, pecas: readonly PecaDaFesta[]): MapData {
  const folgas = pecas.flatMap(({ papel, prop }) => (papel === 'palco' ? [caixaDoPalco(prop, prop.rotation ?? 0, prop, map.grid)] : papel === 'roda' ? [caixaDaRoda(prop, prop, map.grid)] : [])).map(naGradeDaCidade(map))
  return comAsPecasDaPraca(map, quemFicaNaPraca(folgas))
}

/** O palco e a roda procurando no lugar inteiro. */
function procurandoMais(map: MapData, sala: SalaDaVida, faltam: EnfeitesQueFaltam, postas: readonly PecaDaFesta[], sorte: Sorte, novoId: () => string, limpa: boolean): Achadas {
  const naGrade = naGradeDaCidade(map)
  const pecas = limpa ? pecasDasPracas(map).filter(seTiraDaPraca).map((p) => ({ caixa: caixaDaPeca(p), peso: PESO_DA_PECA[p.peca] ?? 1 })) : []
  const custo = (c: Caixa): number => {
    const aqui = naGrade(c)
    return pecas.reduce((soma, { caixa, peso }) => (seTocamNaGrade(caixa, aqui) ? soma + peso : soma), 0)
  }
  const aberta = comAPracaAberta(map, sala, limpa)
  const quem = new Colocador(aberta.map, aberta.sala, postas, sorte, novoId, custo)
  quem.palcoERoda(faltam.palco, faltam.roda)
  return { map: limpa ? abertaPara(map, [...postas, ...quem.novas]) : map, novas: quem.novas }
}

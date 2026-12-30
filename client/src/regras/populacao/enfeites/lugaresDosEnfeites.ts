import { criarMovel } from '../../../lib/doMobilia/catalogo'
import { ehParedeDeObjeto } from '../../../lib/obstaculosDeObjeto'
import { dentroDaSala, noPedaco, salaOnde, type SalaDaVida } from '../../../lib/vida/sala'
import type { Ponto, Sorte } from '../../../lib/vida/tipos'
import type { MapData, Prop, TipoMobilia } from '../../../types/map'
import type { EnfeitesPedidos, PapelNaFesta, RodaDaFesta } from '../../../types/mapa/festaNoMapa'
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

  /**
   * O palco e a roda que faltam: juntos, um de frente para o outro; se juntos não cabem, cada um onde couber. Com `custo`, o lugar é o que
   * tira menos da praça, e não o primeiro em que cabem.
   */
  palcoERoda(palco: boolean, roda: RodaDaFesta): void {
    const moldeDaRoda = roda === 'nada' ? null : criarMovel(TIPO_DA_RODA[roda], { x: 0, y: 0 }, this.g, '')
    const moldeDoPalco = palco ? criarMovel('palcoDeBardo', { x: 0, y: 0 }, this.g, '') : null
    const giros = (): number[] => embaralhar(this.custo === null ? GIROS : GIROS_NA_PRACA, this.sorte).map((k) => (k + (this.sorte() * 2 - 1) * PALCO_TORTO_GRAUS + 360) % 360)
    const rodaEm = (centro: Ponto): Postura['roda'] => {
      if (moldeDaRoda === null) return null
      const [peca, comFolga] = [caixaComFolga(centro, 0, moldeDaRoda, 0, 0, 0), caixaDaRoda(centro, moldeDaRoda, this.g)]
      return this.cabe(peca, comFolga) ? { centro, peca, comFolga } : null
    }
    const palcoEm = (centro: Ponto, giro: number): Postura['palco'] => {
      if (moldeDoPalco === null) return null
      const [peca, comFolga] = [caixaComFolga(centro, giro, moldeDoPalco, 0, 0, 0), caixaDoPalco(centro, giro, moldeDoPalco, this.g)]
      return this.cabe(peca, comFolga) ? { centro, giro, peca, comFolga } : null
    }
    const ateARoda = (fundo: number): number => fundo / 2 + (ATE_A_RODA_CASAS + this.sorte() * ATE_A_RODA_SORTE_CASAS) * this.g
    /** O palco virado para `c`. */
    const palcoParaARoda = function* (c: Ponto): Generator<Postura['palco']> {
      if (moldeDoPalco === null) return
      for (const giro of giros()) {
        const lugar = palcoEm(noMundo(c, giro, { x: 0, y: -ateARoda(moldeDoPalco.height) }), giro)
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
      if (rodaPosta !== null) for (const doPalco of palcoParaARoda(rodaPosta)) yield { palco: doPalco, roda: null }
      for (const c of perto) for (const giro of giros()) yield { palco: palcoEm(c, giro), roda: null }
    }
    const soARoda = (diante: readonly Ponto[]): Generator<Postura> => (function* () {
      for (const c of [...diante, ...perto]) yield { palco: null, roda: rodaEm(c) }
    })()
    const por = (postura: Postura | null): boolean => {
      if (postura === null) return false
      const { palco: doPalco, roda: daRoda } = postura
      if (doPalco !== null && moldeDoPalco !== null) {
        this.por('palco', moldeDoPalco, doPalco.centro, doPalco.giro)
        this.daFesta.push(doPalco.peca)
        const { width, height } = moldeDoPalco
        const tambores = criarMovel('tambores', { x: 0, y: 0 }, this.g, '')
        this.por('tambores', tambores, noMundo(doPalco.centro, doPalco.giro, { x: TAMBORES_NO_PALCO.x * width, y: TAMBORES_NO_PALCO.y * height }), doPalco.giro, { emCima: true })
      }
      if (daRoda !== null && moldeDaRoda !== null) {
        this.por('roda', moldeDaRoda, daRoda.centro, 0)
        this.daFesta.push(daRoda.peca)
      }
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
    for (const lugar of lugares) {
      if (lugar.palco === null && lugar.roda === null) continue
      if (this.custo === null) return lugar
      const custo = (lugar.palco === null ? 0 : this.custo(lugar.palco.comFolga)) + (lugar.roda === null ? 0 : this.custo(lugar.roda.comFolga))
      if (custo >= menor) continue
      ;[achado, menor] = [lugar, custo]
      if (custo === 0) break
    }
    return achado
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

/** O que cada peça da praça pesa na escolha do lugar: a festa prefere tirar três canteiros a tirar o chafariz. */
const PESO_DA_PECA: Readonly<Record<string, number>> = { chafariz: 8, estatua: 5, poco: 5, barraca0: 3, barraca1: 3, carroca: 2 }

const quantasGrandes = (novas: readonly PecaDaFesta[]): number => novas.filter((p) => p.papel === 'palco' || p.papel === 'roda').length

/**
 * As peças novas que `faltam` neste lugar, em volta das `postas` pela festa; o que não coube não está na lista. Sem vão para o palco ou a roda,
 * eles procuram outra vez no lugar inteiro; com `limpa`, onde se tira menos da praça da cidade. Quem tira é `comAPracaDaFesta`, depois.
 */
export function pecasNovas(map: MapData, sala: SalaDaVida, faltam: EnfeitesQueFaltam, postas: readonly PecaDaFesta[], sorte: Sorte, novoId: () => string, limpa = false): readonly PecaDaFesta[] {
  if (!faltam.palco && faltam.roda === 'nada' && faltam.bandeirinhas + faltam.lanternas === 0) return []
  const quem = new Colocador(map, sala, postas, sorte, novoId)
  quem.palcoERoda(faltam.palco, faltam.roda)
  const grandes = (faltam.palco ? 1 : 0) + (faltam.roda === 'nada' ? 0 : 1)
  const naPraca = quantasGrandes(quem.novas) < grandes ? procurandoMais(map, sala, faltam, postas, sorte, novoId, limpa) : null
  if (naPraca !== null && quantasGrandes(naPraca.novas) > quantasGrandes(quem.novas)) {
    const varais = new Colocador(naPraca.map, sala, [...postas, ...naPraca.novas], sorte, novoId)
    varais.porVarais(faltam.bandeirinhas, faltam.lanternas)
    return [...naPraca.novas, ...varais.novas]
  }
  quem.porVarais(faltam.bandeirinhas, faltam.lanternas)
  return quem.novas
}

/** O palco e a roda procurando no lugar inteiro, e o mapa com a praça já aberta onde eles ficaram (sem `limpa`, o mesmo mapa). */
function procurandoMais(map: MapData, sala: SalaDaVida, faltam: EnfeitesQueFaltam, postas: readonly PecaDaFesta[], sorte: Sorte, novoId: () => string, limpa: boolean): { readonly map: MapData; readonly novas: readonly PecaDaFesta[] } {
  const grade = map.cidade?.grade ?? map.grid
  const naGrade = ({ x1, y1, x2, y2 }: Caixa): CaixaNaGrade => [x1 / grade, y1 / grade, x2 / grade, y2 / grade]
  const pecas = limpa ? pecasDasPracas(map).filter(seTiraDaPraca).map((p) => ({ caixa: caixaDaPeca(p), peso: PESO_DA_PECA[p.peca] ?? 1 })) : []
  const custo = (c: Caixa): number => {
    const aqui = naGrade(c)
    return pecas.reduce((soma, { caixa, peso }) => (seTocamNaGrade(caixa, aqui) ? soma + peso : soma), 0)
  }
  // As paredes de mentira em volta das peças saem com elas: as que não são da praça seguem no chão ocupado do mapa.
  const semVoltas = limpa ? { ...sala, barreiras: sala.barreiras.filter((w) => !ehParedeDePecaDaCidade(w.id)) } : sala
  const quem = new Colocador(limpa ? comAsPecasDaPraca(map, (p) => !seTiraDaPraca(p)) : map, semVoltas, postas, sorte, novoId, custo)
  quem.palcoERoda(faltam.palco, faltam.roda)
  const folgas = quem.novas.flatMap(({ papel, prop }) => (papel === 'palco' ? [caixaDoPalco(prop, prop.rotation ?? 0, prop, map.grid)] : papel === 'roda' ? [caixaDaRoda(prop, prop, map.grid)] : [])).map(naGrade)
  return { map: limpa ? comAsPecasDaPraca(map, quemFicaNaPraca(folgas)) : map, novas: quem.novas }
}

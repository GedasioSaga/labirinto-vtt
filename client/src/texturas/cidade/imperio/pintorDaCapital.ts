/**
 * O PINTOR DA CAPITAL (P57): os pisos, os corpos dos monumentos, as torres e as casas de portão e o passeio da avenida, no azulejo do pintor
 * da cidade. Cada corpo é pintado ponto a ponto, do mais baixo ao mais alto; a folha de altura diz onde a sombra de um cai em cima do outro.
 */
import { DIRECAO_DA_SOMBRA } from '../../../lib/sombra'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, suave, type Caixa, type Ponto } from '../../../regras/cidade/contas'
import type { Cor as CorDaTinta } from '../../../regras/cidade/estilo'
import { doNumeros } from '../../../regras/cidade/imperio/corpos'
import { TINTAS_DO_IMPERIO, type NomeDaTinta, type TintasDoEstilo } from '../../../regras/cidade/imperio/estilos'
import { desbotada } from '../../../regras/cidade/imperio/obras'
import type { PisoNoQuintal } from '../../../regras/cidade/imperio/pecasEmBytes'
import type { Cor, CorpoDoMonumento, TopoDoCorpo } from '../../../regras/cidade/imperio/tiposDasObras'
import { TOPOS_NO_CHAO, ficaNoChao } from '../../../regras/cidade/imperio/vistoDeCima'
import { ruido } from '../../../regras/cidade/mar/curvas'
import { PORTAO, TORRE } from '../../../regras/cidade/modelos'
import type { PecaDoMuro } from '../../../types/mapa/cidade'
import type { ImperioVisto } from '../../../types/mapa/imperio'
import type { Azulejo, CenaDoPintor } from '../pintor'
import { PISOS, type PisoPronto } from './pisos'
import { bordaDoRetangulo, luzDe } from './telhadosDaCapital'
import { envelhecer, riscos, type Folha, type Lugar } from './tintasDoPonto'
import { TOPOS, type CorpoPronto } from './topos'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** Cada altura de parede joga tanto de sombra no chão, em casas, com o sol do meio-dia. */
const SOMBRA_POR_ALTURA = 0.32
const FORCA = 0.44
/** Quantas casas a borda da sombra leva para escurecer. */
const MACIA = 0.4
const LARGURA_NOBRE = 10
/** A parede do canal: quanto ela entra na terra e até onde a sombra dela cai na água. */
const LARGURA_DA_PEDRA = 1.05
const ATE_A_SOMBRA = 1.6
/** Portão mais largo que isto é monumental: ganha casa e torres grandes. */
const VAO_MONUMENTAL = 8
/** Abaixo desta riqueza a pedra mancha e cria musgo. */
const COMECA_A_MANCHAR = 0.62
/** O gradil das torres comuns vira telhado acima deste raio, em casas. */
const TORRE_COM_TELHADO = 1.7

interface CorpoNoPalco extends CorpoPronto {
  readonly topo: TopoDoCorpo
  readonly z0: number
  readonly z1: number
  readonly sombra?: number
  readonly ordem: number
  readonly eu: number
  readonly ev: number
  readonly corpo: Caixa
  readonly caixa: Caixa
}
interface PisoNoPalco extends PisoPronto {
  readonly n: number
  readonly corpo: Caixa
}
/** Um trecho da parede de pedra do canal, com a água do lado `mar`. */
interface TrechoDoCanal {
  readonly a: Ponto
  readonly b: Ponto
  readonly mar: number
}
interface TrechoDaAvenida {
  readonly a: Ponto
  readonly b: Ponto
}

/** O que o pintor da cidade empresta. As tintas somam no azulejo que ele está pintando. */
export interface FerramentasDaCapital {
  readonly lado: number
  readonly sombra: Float32Array
  readonly cadaPixel: (T: Azulejo, caixa: Caixa, f: (q: number, x: number, y: number) => void) => void
  readonly por: (q: number, r: number, g: number, b: number, f: number) => void
  readonly escurecer: (q: number, f: number) => void
}

export interface PintorDaCapital {
  readonly trocar: (cena: CenaDoPintor, pisos: readonly PisoNoQuintal[]) => void
  /** Devolve `true`: já havia rua no azulejo quando ele é chamado. */
  readonly pintarAvenidas: (T: Azulejo) => true
  readonly pintarBeiraDoCanal: (T: Azulejo) => void
  readonly pintarPisos: (T: Azulejo) => void
  /** `doChao`: a arena, a pista e a escadaria, que vão por baixo de quem anda; senão, o resto. */
  readonly temAqui: (T: Azulejo, doChao: boolean) => boolean
  readonly somarSombras: (T: Azulejo, doChao: boolean) => void
  readonly pintarCorpos: (T: Azulejo, doChao: boolean) => void
}

type Forma = Pick<CorpoPronto, 'f' | 'a' | 'b' | 'co' | 'si' | 'x' | 'y'> & { readonly sobe?: number }

function bordaDe(c: Forma, u: number, v: number): number {
  if (c.f === 1) return (1 - Math.hypot(u / c.a, v / c.b)) * Math.min(c.a, c.b)
  if (c.f === 2) return c.a - Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.7071)
  if (c.f === 3) return u < c.b - c.a ? c.b - Math.hypot(u - (c.b - c.a), v) : Math.min(c.b - Math.abs(v), c.a - u)
  return bordaDoRetangulo(c.a, c.b, c.sobe ?? 0, u, v)
}

function noLugar(c: { readonly x: number; readonly y: number; readonly giro: number; readonly w: number; readonly d: number }) {
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  const [a, b] = [c.w / 2, c.d / 2]
  const [mx, my] = [Math.abs(co) * a + Math.abs(si) * b + 0.7, Math.abs(si) * a + Math.abs(co) * b + 0.7]
  const corpo: Caixa = [c.x - mx, c.y - my, c.x + mx, c.y + my]
  return { co, si, a, b, corpo }
}

const SEM_COR: Cor = [128, 128, 128]

function pisoPronto(p: PisoNoQuintal, n: number): PisoNoPalco {
  const { tom = SEM_COR } = p
  return {
    f: p.f, x: p.x, y: p.y, piso: p.piso, lados: p.lados, camada: p.camada, n, trama: p.trama ?? [0, 0], bolhas: p.bolhas ?? [], tom,
    detalhe: p.detalhe ?? tom, verde: p.verde ?? tom, chao: p.chao ?? tom, flor: p.flor ?? tom, flor2: p.flor2 ?? tom, agua: p.agua ?? tom, pedra: p.pedra ?? tom, areia: p.areia ?? tom, ...noLugar(p),
  }
}

function corpoPronto(c: CorpoDoMonumento, porAltura: number): CorpoNoPalco {
  const lugar = noLugar(c)
  const { co, si, corpo } = lugar
  const l = (c.sombra ?? c.z1) * porAltura
  return {
    ...lugar, f: c.f, x: c.x, y: c.y, w: c.w, d: c.d, topo: c.topo, z0: c.z0, z1: c.z1, tom: c.tom, cumeeira: c.cumeeira ?? c.tom, detalhe: c.detalhe ?? c.tom, areia: c.areia ?? c.tom, telhado: c.telhado ?? c.tom,
    aguas: c.aguas ?? 4, cai: c.cai ?? 0, gomos: c.gomos ?? 12, muro: c.muro ?? 0.42, sobe: c.sobe ?? 0, ameias: c.ameias, coberta: c.coberta,
    ...(c.anel === undefined ? {} : { anel: c.anel }), ...(c.listra === undefined ? {} : { listra: c.listra }), ...(c.sombra === undefined ? {} : { sombra: c.sombra }),
    ...luzDe(co, si), eu: SX * co + SY * si, ev: SY * co - SX * si, ordem: TOPOS_NO_CHAO.has(c.topo) ? 0.5 : c.z1,
    caixa: [corpo[0], corpo[1], corpo[2] + SX * l + 0.3, corpo[3] + SY * l + 0.3],
  }
}

export function criarPintorDaCapital({ lado: S, sombra, cadaPixel, por, escurecer }: FerramentasDaCapital): PintorDaCapital {
  const altura = new Float32Array(S * S)
  const jaTem = new Float32Array(S * S)
  const ateOCanal = new Float32Array(S * S)
  const P: Folha = new Float32Array(5)
  const l: Lugar = { u: 0, v: 0, borda: 0, x: 0, y: 0, passo: 1 }
  let doAlto = new Blocos<CorpoNoPalco>(16)
  let deBaixo = new Blocos<CorpoNoPalco>(16)
  let pisos = new Blocos<PisoNoPalco>(16)
  let avenidas = new Blocos<TrechoDaAvenida>(24)
  let canal = new Blocos<TrechoDoCanal>(16)
  let cais: Cor = SEM_COR
  let porAltura = SOMBRA_POR_ALTURA
  let idade = 0

  function trocar(cena: CenaDoPintor, daqui: readonly PisoNoQuintal[]): void {
    doAlto = new Blocos(16)
    deBaixo = new Blocos(16)
    pisos = new Blocos(16)
    avenidas = new Blocos(24)
    canal = new Blocos(16)
    const { imperio, estica = 1 } = cena
    porAltura = SOMBRA_POR_ALTURA * estica
    idade = imperio === undefined ? 0 : entre((COMECA_A_MANCHAR - imperio.riqueza) / COMECA_A_MANCHAR, 0, 1)
    daqui.forEach((p, n) => {
      const pronto = pisoPronto(p, n)
      pisos.por(pronto.corpo, pronto)
    })
    const guardar = (c: CorpoDoMonumento, base: CorpoDoMonumento): void => {
      const pronto = corpoPronto(c, porAltura)
      const andar = ficaNoChao(base.topo, c.topo) ? deBaixo : doAlto
      andar.por(pronto.caixa, pronto)
    }
    for (const pilha of cena.pilhas ?? []) {
      const corpos = pilha.map(doNumeros)
      for (const c of corpos) guardar(c, corpos[0])
    }
    if (imperio !== undefined) for (const c of corposDosMuros(cena.muro ?? [], imperio)) guardar(c, c)
    // A margem de cais existe também na cidade murada (os formatos): sem capital, a parede leva a pedra clara de fábrica.
    cais = imperio === undefined ? TINTAS_DO_IMPERIO.classico.cais : desbotada(TINTAS_DO_IMPERIO[imperio.estilo].cais, imperio.riqueza)
    for (const { tipo, linha, mar = 1 } of cena.obras ?? []) {
      if (tipo !== 'canal') continue
      for (let i = 1; i < linha.length; i += 1) canal.por(caixaDosPontos([linha[i - 1], linha[i]], ATE_A_SOMBRA + 0.2), { a: linha[i - 1], b: linha[i], mar })
    }
    if (imperio === undefined) return
    for (const r of cena.ruas) {
      if (r.largura < LARGURA_NOBRE || r.pintada !== 'lajotas') continue
      for (let i = 1; i < r.linha.length; i += 1) avenidas.por(caixaDosPontos([r.linha[i - 1], r.linha[i]], 3), { a: r.linha[i - 1], b: r.linha[i] })
    }
  }

  const misturar = (q: number, cobre: number): void => { por(q, P[0], P[1], P[2], cobre * P[3]) }
  /** Põe em `l` onde o ponto fica dentro da peça e devolve quanto ela cobre ali. */
  function entrar(c: Forma, x: number, y: number): number {
    const [dx, dy] = [x - c.x, y - c.y]
    l.u = dx * c.co + dy * c.si
    l.v = dy * c.co - dx * c.si
    l.borda = bordaDe(c, l.u, l.v)
    l.x = x
    l.y = y
    return entre(l.borda / l.passo + 0.5, 0, 1)
  }

  function pintarPisos(T: Azulejo): void {
    l.passo = T.passo
    // O que foi posto por último fica por cima: o canteiro no gramado, o gramado na laje.
    for (const c of [...pisos.perto(T.caixa)].sort((a, b) => a.camada - b.camada || a.n - b.n)) {
      const pinta = PISOS[c.piso]
      cadaPixel(T, c.corpo, (q, x, y) => {
        const cobre = entrar(c, x, y)
        if (cobre <= 0) return
        P[3] = 1
        pinta(P, c, l)
        envelhecer(P, x, y, idade, true)
        misturar(q, cobre)
      })
    }
  }

  /** A parede de pedra na beira da água, com a sombra dela dentro do canal. Vale o trecho mais perto de cada ponto: a quina não emenda duas vezes. */
  function pintarBeiraDoCanal(T: Azulejo): void {
    const daqui = canal.perto(T.caixa)
    if (daqui.length === 0) return
    ateOCanal.fill(Infinity)
    for (const { a, b, mar } of daqui) {
      const [vx, vy] = [b[0] - a[0], b[1] - a[1]]
      const c2 = vx * vx + vy * vy || 1
      cadaPixel(T, caixaDosPontos([a, b], ATE_A_SOMBRA + 0.2), (q, x, y) => {
        const t = entre(((x - a[0]) * vx + (y - a[1]) * vy) / c2, 0, 1)
        const d = comprimento(x - a[0] - vx * t, y - a[1] - vy * t)
        if (d >= Math.abs(ateOCanal[q])) return
        ateOCanal[q] = d * (((x - a[0]) * vy - (y - a[1]) * vx) * mar >= 0 ? 1 : -1)
      })
    }
    const [fora, dentro] = [-LARGURA_DA_PEDRA - T.passo * 0.3, 0.3 + T.passo * 0.3]
    cadaPixel(T, T.caixa, (q, x, y) => {
      const d = ateOCanal[q]
      if (d < fora || d > ATE_A_SOMBRA) return
      if (d > dentro) {
        escurecer(q, 0.3 * (1 - suave(dentro, ATE_A_SOMBRA, d)))
        return
      }
      const luz = (1.12 - 0.3 * suave(-0.2, 0.3, d) + ruido(x * 3, y * 3) * 0.08) * (1 - 0.14 * (1 - suave(0, 0.12, Math.abs(d + 0.55))))
      por(q, cais[0] * luz, cais[1] * luz, cais[2] * luz, entre((d - fora) / T.passo, 0, 1))
    })
  }

  /** O passeio de pedra clara no meio da avenida, com a guia dos dois lados. */
  function pintarAvenidas(T: Azulejo): true {
    for (const { a, b } of avenidas.perto(T.caixa)) {
      const comp = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      const [ux, uy] = [(b[0] - a[0]) / comp, (b[1] - a[1]) / comp]
      cadaPixel(T, caixaDosPontos([a, b], 2.4), (q, x, y) => {
        const [ao, at] = [(x - a[0]) * ux + (y - a[1]) * uy, Math.abs((y - a[1]) * ux - (x - a[0]) * uy)]
        if (ao < 0 || ao > comp || at > 2.3) return
        const guia = suave(1.75 - T.passo * 0.5, 1.75 + T.passo * 0.5, at)
        const laje = Math.max(riscos(ao, 1.8, 0.06, T.passo), riscos(at, 1.75, 0.05, T.passo))
        const luz = (1 + ruido(x * 0.7, y * 0.7) * 0.07 + ruido(x * 3, y * 3) * 0.04) * (1 - 0.12 * laje) * (1 - 0.14 * guia)
        for (let k = 0; k < 3; k += 1) P[k] = cais[k] * luz
        P[3] = 0.72
        envelhecer(P, x, y, idade, true)
        misturar(q, entre((2.1 - at) / T.passo + 0.5, 0, 1))
      })
    }
    return true
  }

  // -------------------------------------------------------------- a sombra

  /** Quanto do ponto a parede de `c` tapa do sol, visto da altura `h`: anda do ponto para o sol e vê se bate no corpo. */
  function tapado(c: CorpoNoPalco, x: number, y: number, h: number): number {
    const [t0, t1] = c.sombra === undefined ? [Math.max(0, c.z0 - h) * porAltura, (c.z1 - h) * porAltura] : [0, (c.sombra - h) * porAltura]
    if (t1 <= t0) return 0
    const [dx, dy] = [x - c.x, y - c.y]
    const [u, v] = [dx * c.co + dy * c.si, dy * c.co - dx * c.si]
    if (c.f === 1 || c.f === 2) return naRoda(u, v, c.a, c.b, c.eu, c.ev, t0, t1)
    if (c.f === 3) return Math.max(naCaixa(u, v, c.b - c.a, c.a, c.b, c.eu, c.ev, t0, t1), naRoda(u - (c.b - c.a), v, c.b, c.b, c.eu, c.ev, t0, t1))
    return naCaixa(u, v, -c.a, c.a, c.b, c.eu, c.ev, t0, t1)
  }

  const chaoDe = (doChao: boolean): Blocos<CorpoNoPalco> => (doChao ? deBaixo : doAlto)
  const temAqui = (T: Azulejo, doChao: boolean): boolean => chaoDe(doChao).perto(T.caixa).length > 0

  /** A sombra dos corpos no chão, somada à das casas e dos muros: onde duas caem juntas vale a mais forte. */
  function somarSombras(T: Azulejo, doChao: boolean): void {
    for (const c of chaoDe(doChao).perto(T.caixa)) {
      if (c.z1 < 0.4) continue
      cadaPixel(T, c.caixa, (q, x, y) => {
        const f = tapado(c, x, y, 0) * FORCA
        if (f > sombra[q]) sombra[q] = f
      })
    }
  }

  // -------------------------------------------------------------- os corpos

  function pintarCorpos(T: Azulejo, doChao: boolean): void {
    const lista = [...chaoDe(doChao).perto(T.caixa)].sort((a, b) => a.ordem - b.ordem || a.y - b.y || a.x - b.x)
    if (lista.length === 0) return
    altura.fill(0)
    jaTem.fill(0)
    l.passo = T.passo
    for (const c of lista) {
      // O que é menor que um pixel some antes de virar poeira.
      if (Math.max(c.w, c.d) < T.passo * 1.3) continue
      if (c.z1 > 1.5) sombrearOsDeBaixo(T, c)
      const pinta = TOPOS[c.topo]
      cadaPixel(T, c.corpo, (q, x, y) => {
        const cobre = entrar(c, x, y)
        if (cobre <= 0) return
        l.borda = Math.max(0, l.borda)
        P[4] = 1
        pinta(P, c, l)
        if (c.topo !== 'bandeira') envelhecer(P, x, y, idade, false)
        misturar(q, cobre)
        if (cobre * P[3] > 0.5) {
          altura[q] = Math.max(0.1, c.z1 * P[4])
          jaTem[q] = 0
        }
      })
    }
  }

  function sombrearOsDeBaixo(T: Azulejo, c: CorpoNoPalco): void {
    cadaPixel(T, c.caixa, (q, x, y) => {
      const h = altura[q]
      if (h === 0 || h > c.z1 - 0.3) return
      const f = tapado(c, x, y, h) * FORCA
      if (f <= jaTem[q]) return
      escurecer(q, (f - jaTem[q]) / (1 - jaTem[q]))
      jaTem[q] = f
    })
  }

  return { trocar, pintarAvenidas, pintarBeiraDoCanal, pintarPisos, temAqui, somarSombras, pintarCorpos }
}

function naCaixa(u: number, v: number, u0: number, u1: number, b: number, eu: number, ev: number, t0: number, t1: number): number {
  const naReta = (de: number, ate: number, p: number, e: number, min: number, max: number): readonly [number, number] => {
    if (Math.abs(e) < 1e-6) return p < min || p > max ? [1, 0] : [de, ate]
    const [k0, k1] = [(p - max) / e, (p - min) / e]
    return [Math.max(de, Math.min(k0, k1)), Math.min(ate, Math.max(k0, k1))]
  }
  const [de, ate] = naReta(t0, t1, u, eu, u0, u1)
  const [d2, a2] = naReta(de, ate, v, ev, -b, b)
  return entre((a2 - d2) / MACIA, 0, 1)
}
function naRoda(u: number, v: number, a: number, b: number, eu: number, ev: number, t0: number, t1: number): number {
  const [pu, pv, du, dv] = [u / a, v / b, eu / a, ev / b]
  const t = entre((pu * du + pv * dv) / (du * du + dv * dv), t0, t1)
  return entre(((1 - Math.hypot(pu - du * t, pv - dv * t)) * Math.min(a, b)) / (MACIA * 0.7), 0, 1)
}

/** A pedra da muralha, na cor do estilo e da riqueza. */
export function corDoMuro({ estilo, riqueza }: ImperioVisto): CorDaTinta {
  const [r, g, b] = desbotada(TINTAS_DO_IMPERIO[estilo].muro, riqueza)
  return [r, g, b]
}

/** As torres e as casas de portão, no jeito de cada estilo. Saem do muro que está na cena: a jogadora só tem o que viu. */
function corposDosMuros(muro: readonly PecaDoMuro[], { estilo, riqueza }: ImperioVisto): CorpoDoMonumento[] {
  const cores: TintasDoEstilo = TINTAS_DO_IMPERIO[estilo]
  const tintas = (nome: NomeDaTinta): Cor => desbotada(cores[nome], riqueza)
  const cumeeira = tintas('cumeeira')
  const trechos = muro.flatMap(([tipo, x, y, giro, comp, largura]) => (tipo === TORRE || tipo === PORTAO ? [] : [{ a: [x - (Math.cos(giro) * comp) / 2, y - (Math.sin(giro) * comp) / 2], b: [x + (Math.cos(giro) * comp) / 2, y + (Math.sin(giro) * comp) / 2], giro, largura }]))
  const grandes = muro.filter(([tipo, , , , vao]) => tipo === PORTAO && vao > VAO_MONUMENTAL)
  // Cada torre olha para o trecho mais perto, seja de que muro for: no que a jogadora conhece elas vêm soltas.
  const noTrecho = (x: number, y: number, padrao: number): { readonly giro: number; readonly largura: number } => {
    let melhor = { giro: 0, largura: padrao, d: Infinity }
    for (const { a, b, giro, largura } of trechos) {
      if (Math.abs(a[0] - x) > 12 || Math.abs(a[1] - y) > 12) continue
      const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
      if (d < melhor.d - 0.05) melhor = { giro, largura, d }
    }
    return melhor
  }
  const corpos: CorpoDoMonumento[] = []
  for (const [tipo, x, y, , diametro] of muro) {
    if (tipo !== TORRE) continue
    const doPortao = grandes.some(([, px, py, , vao]) => comprimento(px - x, py - y) < vao / 2 + 2)
    const { giro, largura } = noTrecho(x, y, diametro * 0.7)
    const lado = doPortao ? largura + 3.6 : diametro
    const z = doPortao ? 9 : 6.6
    const base = { f: 0, x, y, giro, z0: 0 }
    if (estilo === 'deserto') {
      corpos.push({ ...base, f: 1, w: lado + 0.4, d: lado + 0.4, z1: z, topo: 'terraco', tom: tintas('muro'), cumeeira, ameias: true, muro: 0.5 })
      if (doPortao) corpos.push({ ...base, f: 1, w: lado * 0.62, d: lado * 0.62, z1: z + 2.4, topo: 'cupula', tom: tintas('detalhe'), gomos: 10, cumeeira: tintas('coluna'), anel: tintas('coluna') })
      continue
    }
    corpos.push({ ...base, w: lado, d: lado, z1: z, topo: 'plano', tom: tintas('muro'), ameias: true })
    if (estilo === 'oriental') {
      corpos.push({ ...base, w: lado + 0.9, d: lado + 0.9, z1: z + 1.6, topo: 'curva', tom: tintas('telhado'), cumeeira, aguas: 4, sobe: 0.4 })
      corpos.push({ ...base, w: lado * 0.68, d: lado * 0.68, z1: z + 3, topo: 'curva', tom: tintas('telhado'), cumeeira, aguas: 4, sobe: 0.3 })
    } else if (doPortao || diametro / 2 > TORRE_COM_TELHADO) corpos.push({ ...base, w: lado * 0.74, d: lado * 0.74, z1: z + 1.4, topo: 'telha', tom: tintas('telhado'), cumeeira, aguas: 4 })
  }
  for (const [, x, y, giro, vao, largura] of grandes) {
    const [w, d] = [vao + 1.6, largura + 3]
    const base = { f: 0, x, y, giro }
    corpos.push({ ...base, z0: 5, w, d, z1: 8, topo: 'plano', tom: tintas('muro'), ameias: true })
    if (estilo === 'classico') corpos.push({ ...base, z0: 8, w: w * 0.8, d: d * 0.6, z1: 10, topo: 'telha', tom: tintas('nobre'), cumeeira, aguas: 2 })
    else if (estilo === 'oriental') {
      corpos.push({ ...base, z0: 8, w: w + 1.6, d: d + 1.4, z1: 10.6, topo: 'curva', tom: tintas('telhado'), cumeeira, aguas: 4, sobe: 0.6 })
      corpos.push({ ...base, z0: 8, w: w * 0.8, d: d * 0.66, z1: 13, topo: 'curva', tom: tintas('telhado'), cumeeira, aguas: 4, sobe: 0.5 })
    } else {
      corpos.push({ ...base, z0: 8, w: w * 0.86, d: d * 0.8, z1: 10, topo: 'terraco', tom: tintas('parede'), cumeeira, muro: 0.45 })
      corpos.push({ ...base, z0: 8, f: 1, w: d * 0.72, d: d * 0.72, z1: 13, topo: 'cupula', tom: tintas('ouro'), gomos: 14, cumeeira: tintas('coluna'), anel: tintas('coluna') })
    }
  }
  return corpos
}

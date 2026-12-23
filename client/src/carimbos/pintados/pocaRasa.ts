/**
 * POÇA RASA (22/12/2026): a película de água que ficou no piso depois da chuva, do balde ou do vazamento, vista de cima.
 * As irmãs: a redonda com dois respingos, a comprida de corredor, a de encostar na parede e a de esgoto.
 *
 * Como lê a 25% de zoom: uma nuvem mais ESCURA que o piso, azul no miolo, com um risco branco fino do lado da luz.
 *
 * Por que é assim: piso molhado ESCURECE, em qualquer chão. A limpa é o piso escurecido na poça inteira, que na beira ainda
 * tem a cor dele e no miolo puxa para o azul da água do programa; o céu é uma mancha só, fraca e sem beira, do lado de lá da
 * luz; e o brilho é um risco só. É rasa: a junta da laje, a tábua e a grama continuam por baixo. Tentado e largado: película
 * clara com o céu em manchas de beira firme (mais clara que o chão, era pedra cinza na terra, vidro na grama e fumaça no
 * corredor escuro); azul por igual até a beira (gel, ou pano) e nenhum azul (mancha de molhado); a fundura medida lóbulo a
 * lóbulo (gomos); fio escuro por igual com um fio claro logo dentro dele e sombra em volta (gelatina); ilhas de piso seco no
 * meio (olho de caveira); lóbulos iguais em roda (flor); a comprida de largura igual (lagarta); ponta fina encostando na
 * parede (caco de vidro); e, no esgoto, céu forte (camuflagem) e nata em veios (folha).
 */
import { limitar01, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { caixaDe, emGrade, folha, graoEm, juntos, noGiro, paraFora, salto, vai, type Campo, type Disco, type Redondo } from './_chaoSujo'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { AGUA, PX } from './_ondas'
import { cobrir, firme, porBolhas, type Bolha } from './_superficieDaAgua'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Um desenho, em casas e antes do giro. */
interface Desenho {
  readonly lobulos: readonly Disco[]
  /** O quanto a beira vem em dentes miúdos, de 0 a 1. */
  readonly dentes: number
  /** Os pingos soltos em volta. */
  readonly respingos?: readonly Disco[]
}

interface Tinta {
  readonly pelicula: Rgb
  readonly beira: Rgb
  readonly ceu: Rgb
  readonly molhado: Rgb
  /** O escuro para onde o motor levanta o pixel quase preto. Sem ele, o marrom da nogueira, que na água limpa lia como ferrugem. */
  readonly fundo?: Rgb
  /** O quanto a película cobre o piso, e o quanto o céu cobre a película. */
  readonly cobre: number
  readonly espelha: number
  /** O quanto o piso molhado escurece: debaixo da água e em volta dela. */
  readonly molha: readonly [embaixo: number, emVolta: number]
  /** O fio da beira: a força em toda a volta e o que ele ganha do lado de lá da luz. */
  readonly fio: readonly [sempre: number, longeDaLuz: number]
  /** O que se pinta da beira para dentro, e os brilhos por cima: a limpa e a de esgoto não se pintam igual. */
  readonly miolo: (g: Geometria, tinta: Tinta, semente: number) => Camada
  readonly brilhos: (g: Geometria, dentes: number) => readonly Brilho[]
}

const LIMPA: Tinta = { pelicula: rgb('#19528a'), beira: rgb('#17394d'), ceu: rgb('#bcd9e6'), molhado: rgb('#0a203a'), fundo: rgb('#1c4460'), cobre: 0.42, espelha: 0.09, molha: [0.3, 0.14], fio: [0.18, 0.08], miolo: aguaLimpa, brilhos: umBrilho }
const SUJA: Tinta = { pelicula: rgb('#6a7448'), beira: rgb('#3f4729'), ceu: rgb('#939a68'), molhado: rgb('#2f3125'), cobre: 0.55, espelha: 0.2, molha: [0.13, 0.15], fio: [0.3, 0.32], miolo: aguaDeEsgoto, brilhos: doisBrilhos }

/** Os lóbulos a até estes px um do outro se puxam. */
const LIGA = 6
/** O molhado em volta: a largura maior, em px. */
const MOLHADO = 8
const RUMO_DA_LUZ = Math.atan2(LUZ_Y, LUZ_X)

interface Geometria {
  readonly corpo: Forma
  /** Os lóbulos do desenho, já no giro. */
  readonly lobulos: readonly Redondo[]
  /** A quantos px da parede o ponto está, para dentro da poça. Sem parede, infinito. */
  readonly daParede: Campo
  /** O raio que a peça inteira pode ocupar, em px. */
  readonly limite: number
  readonly onde: number
}

/** Pinta o ponto que está `t` px para dentro da beira; `dentro` é o quanto a poça cobre o pixel. */
type Camada = (x: number, y: number, t: number, dentro: number, s: Float32Array) => void

/** A distância até a poça: os lóbulos se puxam, a beira ondula e, em alguns, vem em dentes miúdos. */
function medir(c: ContextoDoCarimbo, { lobulos, dentes }: Desenho, limite: number, onde: number, parede?: number): Geometria {
  const corpos = noGiro(parede === undefined ? lobulos : [...lobulos, ...rodape(parede)], c.giro, PX)
  const campo = juntos(corpos, LIGA)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const corpo = emGrade(caixaDe(corpos, MOLHADO + 2), 1, (x, y) => {
    const ondula = 1.3 * vai(x, y, 14, onde + 3) + 0.8 * vai(x, y, 6, onde + 5)
    const miudos = dentes * (2.1 * Math.abs(vai(x, y, 5.2, onde + 7)) + 0.9 * vai(x, y, 2.6, onde + 9))
    return campo(x, y) + ondula + miudos
  })
  // A parede fica no alto quando não há giro.
  const daParede = parede === undefined ? (): number => Infinity : (x: number, y: number): number => parede * PX + y * co - x * si
  return { corpo, lobulos: corpos, daParede, limite, onde }
}

/** O pé da poça que encosta: garante que a água chega na parede de ponta a ponta. */
function rodape(parede: number): Disco[] {
  return Array.from({ length: 7 }, (_, i): Disco => [(i - 3) * 0.2, 0.06 - parede, 0.17])
}

// ---------- o brilho ----------

/** Um risco claro na curva de um lóbulo, do lado da luz. Medidas em px. */
interface Brilho {
  readonly lobulo: Redondo
  /** Para que lado do lóbulo ele fica, em radianos. */
  readonly rumo: number
  /** A que fundura da beira ele fica. */
  readonly fundo: number
  /** Meio comprimento e meia grossura. */
  readonly longo: number
  readonly meia: number
  readonly forca: number
  /** A força do pingo que segue o risco. */
  readonly pingo: number
}

/** O quanto o brilho da limpa pode sair do rumo da luz atrás de beira livre, e os pontos do arco em que ela é provada (radianos). */
const DESVIOS = [0, -0.35, 0.35, -0.7, 0.7, -1.05, 1.05] as const
const PROVAS = [-0.6, -0.3, 0, 0.3, 0.6] as const
/** Quantos px de raio valem cada ponto de beira livre e cada radiano fora do rumo da luz, na escolha do lugar dele. */
const VALE_A_BEIRA = 6
const CUSTA_O_DESVIO = 22

/** O brilho da limpa: um só em cada corpo d'água, fino e comprido, na beira livre mais larga e mais de frente para a luz. */
function umBrilho(g: Geometria, dentes: number): Brilho[] {
  return corposDeAgua(g.lobulos).flatMap((corpo) => {
    const lugares = corpo.flatMap((lobulo) =>
      DESVIOS.map((desvio) => {
        const rumo = RUMO_DA_LUZ + desvio
        const livre = beiraLivre(g, lobulo, rumo)
        return { lobulo, rumo, livre, vale: livre * VALE_A_BEIRA + lobulo.raio - CUSTA_O_DESVIO * Math.abs(desvio) }
      }),
    )
    // Só onde há beira: no meio da água, ou atravessado na parede, o risco leria como fio solto.
    const naBeira = lugares.filter(({ livre }) => livre >= PROVAS.length / 2)
    if (naBeira.length === 0) return []
    const { lobulo, rumo } = naBeira.reduce((a, b) => (b.vale > a.vale ? b : a))
    return [{ lobulo, rumo, fundo: 3.9 + 2.4 * dentes, longo: Math.min(17, lobulo.raio * 0.85), meia: 0.95, forca: 0.88, pingo: 0 }]
  })
}

/** Em quantos pontos do arco virado para `rumo` o lóbulo é mesmo a beira da poça, e não a parede nem o meio da água. */
function beiraLivre({ corpo, daParede }: Geometria, l: Redondo, rumo: number): number {
  return PROVAS.filter((p) => {
    const x = l.x + Math.cos(rumo + p) * l.raio
    const y = l.y + Math.sin(rumo + p) * l.raio
    return Math.abs(corpo.d(x, y)) < 3.6 && daParede(x, y) > 5
  }).length
}

/** Os lóbulos que se tocam são um corpo d'água só. */
function corposDeAgua(lobulos: readonly Redondo[]): Redondo[][] {
  return lobulos.reduce<Redondo[][]>((corpos, l) => {
    const toca = (corpo: readonly Redondo[]): boolean => corpo.some((m) => Math.hypot(l.x - m.x, l.y - m.y) < l.raio + m.raio)
    return [...corpos.filter((corpo) => !toca(corpo)), [l, ...corpos.filter(toca).flat()]]
  }, [])
}

/** Os da de esgoto, no lóbulo mais do lado da luz: um risco curto com o pingo que o segue e outro, mais fraco, longe dele. */
function doisBrilhos({ lobulos, corpo }: Geometria, dentes: number): Brilho[] {
  const daLuz = lobulos
    .map((l) => ({ l, x: l.x + LUZ_X * l.raio, y: l.y + LUZ_Y * l.raio }))
    .filter(({ x, y }) => Math.abs(corpo.d(x, y)) < 3.2)
    .sort((a, b) => b.x * LUZ_X + b.y * LUZ_Y - a.x * LUZ_X - a.y * LUZ_Y)
    .map(({ l }) => l)
  const [primeiro] = daLuz
  if (!primeiro) return []
  const outro = daLuz.find((l) => Math.hypot(l.x - primeiro.x, l.y - primeiro.y) > primeiro.raio + 9)
  const risco = (lobulo: Redondo, encurta: number, forca: number, pingo: number): Brilho => ({ lobulo, rumo: RUMO_DA_LUZ + 0.1, fundo: 4.4 + 2.4 * dentes, longo: Math.min(10, lobulo.raio * 0.5) * encurta, meia: 1.05, forca, pingo })
  return [risco(primeiro, 1, 0.86, 0.6), ...(outro ? [risco(outro, 0.6, 0.6, 0)] : [])]
}

/** O quanto os brilhos cobrem o ponto. */
function brilhoEm(brilhos: readonly Brilho[], x: number, y: number, escala: number): number {
  let maior = 0
  for (const { lobulo: l, rumo, fundo, longo, meia, forca, pingo } of brilhos) {
    let a = Math.atan2(y - l.y, x - l.x) - rumo
    a -= Math.round(a / VOLTA) * VOLTA
    const t = l.raio - Math.hypot(x - l.x, y - l.y) - fundo
    const andado = a * l.raio
    const u = andado / longo
    if (Math.abs(u) < 1) maior = Math.max(maior, forca * firme(Math.abs(t) - meia * (1 - u * u) ** 0.7 * (1 - 0.35 * u), escala))
    if (pingo > 0) maior = Math.max(maior, pingo * firme(Math.hypot(andado - longo - 3.4, t) - 0.8, escala))
  }
  return maior
}

// ---------- a água ----------

/** O azul da limpa enche até esta fundura, em px, e na beira sobra só esta parte dele. */
const CHEIA = 19
const NA_BEIRA = 0.05
/** A fundura é medida estes px mais para lá da luz: o azul encosta na beira iluminada e rala na outra. */
const RALA_PARA_LA = 4
/** Na conta da fundura os lóbulos se puxam mais que na beira: com o vinco entre dois, cada um virava um gomo. */
const LIGA_NO_FUNDO = 26

/**
 * A limpa: o piso escurece na poça INTEIRA, com ou sem céu em cima, e na beira é ele que aparece, na cor do próprio chão. O
 * azul mora no miolo: por igual até a beira, a poça lia como gel ou como pano.
 */
function aguaLimpa(g: Geometria, tinta: Tinta): Camada {
  const semVinco = emGrade(g.corpo.b, 2, juntos(g.lobulos, LIGA_NO_FUNDO))
  const ceu = ceuEspelhado(g)
  return (x, y, t, dentro, s) => {
    const fundura = -semVinco.d(x - LUZ_X * RALA_PARA_LA, y - LUZ_Y * RALA_PARA_LA)
    cobrir(s, tinta.molhado, dentro * tinta.molha[0])
    cobrir(s, tinta.pelicula, dentro * tinta.cobre * (NA_BEIRA + (1 - NA_BEIRA) * passoSuave(0, CHEIA, fundura)))
    cobrir(s, tinta.ceu, dentro * tinta.espelha * passoSuave(1, 9, t) * ceu(x, y))
  }
}

/** O céu espelhado: o quanto a mancha sai do meio do lóbulo maior, para lá da luz, e até onde ela vai, em raios dele. */
const CEU_PARA_LA = 0.65
const ALCANCE_DO_CEU = 1.6

/** O céu na limpa, de 0 a 1: uma mancha só, larga e sem beira. No meio da poça, ela arredondava a água como almofada. */
function ceuEspelhado({ lobulos, onde }: Geometria): Campo {
  const maior = lobulos.reduce((a, b) => (b.raio > a.raio ? b : a))
  const cx = maior.x - LUZ_X * maior.raio * CEU_PARA_LA
  const cy = maior.y - LUZ_Y * maior.raio * CEU_PARA_LA
  const alcance = maior.raio * ALCANCE_DO_CEU
  return (x, y) => {
    const q = (((x - cx) ** 2 + (y - cy) ** 2) / alcance ** 2) * (1 + 0.3 * vai(x, y, 24, onde + 33))
    return q >= 1 ? 0 : (1 - q) ** 2
  }
}

/** As manchas de céu do esgoto: o tamanho, em px, e o quanto elas deitam, atravessadas no rumo da luz. */
const MANCHA_NO_ESGOTO = 21
const DEITA_NO_ESGOTO = 1.4

/** A de esgoto: película grossa, céu em manchas que tapam o molhado, o lodo no fundo e a nata que encosta na beira. */
function aguaDeEsgoto({ onde }: Geometria, tinta: Tinta, semente: number): Camada {
  return (x, y, t, dentro, s) => {
    const ao = (x * LUZ_Y - y * LUZ_X) / DEITA_NO_ESGOTO
    const pela = x * LUZ_X + y * LUZ_Y
    const nuvem = vai(ao, pela, MANCHA_NO_ESGOTO, onde + 31) * 0.8 + vai(ao, pela, MANCHA_NO_ESGOTO * 0.3, onde + 33) * 0.2
    const claro = 0.55 * passoSuave(-0.03, 0.05, nuvem) + 0.45 * passoSuave(0.29, 0.38, nuvem)
    cobrir(s, tinta.molhado, dentro * tinta.molha[0] * (1 - claro))
    cobrir(s, tinta.pelicula, dentro * tinta.cobre * (0.72 + 0.32 * passoSuave(0, 8, t)))
    cobrir(s, tinta.ceu, dentro * tinta.espelha * passoSuave(1.5, 6, t) * claro)
    cobrir(s, tinta.beira, 0.2 * passoSuave(0, 0.7, vai(x, y, 13, onde + 65)) * passoSuave(2, 8, t))
    // A nata: grãos claros que se juntam num trecho da beira e somem no resto.
    const junta = passoSuave(0.05, 0.6, vai(x, y, 26, onde + 61)) * passoSuave(8, 1, t)
    if (junta <= 0 || t < 0.4) return
    cobrir(s, NATA, 0.16 * junta)
    cobrir(s, NATA, 0.42 * Math.max(graoEm(x, y, 2.4, 640 + semente, 0.6 * junta), graoEm(x + 7, y, 4.2, 645 + semente, 0.5 * junta)))
  }
}

function texturaDaPoca(g: Geometria, tinta: Tinta, dentes: number, semente: number): Textura {
  const { corpo, onde } = g
  const miolo = tinta.miolo(g, tinta, semente)
  const brilhos = tinta.brilhos(g, dentes)
  return (_u, _v, x, y, _p, s, escala) => {
    s[5] = 0
    const naParede = g.daParede(x, y)
    const cabe = firme(-naParede, escala)
    if (cabe <= 0) return
    const d = corpo.d(x, y)
    const dentro = firme(d, escala) * cabe
    // O piso molhado: mancha de beira própria, larga de um lado e sumida do outro.
    if (dentro < 1) {
      const largo = Math.min(MOLHADO * limitar01(0.35 + 0.8 * vai(x, y, 19, onde + 41) + 0.2 * vai(x, y, 5, onde + 43)), g.limite - Math.hypot(x, y))
      cobrir(s, tinta.molhado, tinta.molha[1] * passoSuave(0.8, -0.8, d - largo) * (1 - dentro) * cabe)
    }
    if (dentro <= 0) return
    const t = -d
    miolo(x, y, t, dentro, s)
    cobrir(s, tinta.beira, dentro * 0.26 * passoSuave(4.5, 0, naParede))
    // O fio da beira falha aqui e ali, e pesa mais do lado de lá da luz.
    if (t < 3) {
      const [fx, fy] = paraFora(corpo, x, y)
      const longeDaLuz = 0.5 - 0.5 * (fx * LUZ_X + fy * LUZ_Y)
      cobrir(s, tinta.beira, dentro * (tinta.fio[0] + tinta.fio[1] * longeDaLuz) * passoSuave(-0.55, 0.15, vai(x, y, 10, onde + 51)) * firme(t - 0.95 - 0.45 * longeDaLuz, escala))
    }
    cobrir(s, AGUA.crista, dentro * brilhoEm(brilhos, x, y, escala))
  }
}

/** O pingo que caiu fora: a mesma água, sem céu, com a beira do lado de lá da luz e um ponto de brilho. */
function porRespingos(c: ContextoDoCarimbo, cena: Cena, respingos: readonly Disco[], tinta: Tinta, onde: number): void {
  if (respingos.length === 0) return
  const pingos = noGiro(respingos, c.giro, PX)
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    s[5] = 0
    for (const r of pingos) {
      const dx = x - r.x
      const dy = y - r.y
      const longe = Math.hypot(dx, dy)
      const d = longe - r.raio * (1 + 0.16 * vai(x, y, 5, onde + 11))
      if (d > 2.5) continue
      const dentro = firme(d, escala)
      cobrir(s, tinta.molhado, 0.14 * passoSuave(1.6, 0.4, d) * (1 - dentro))
      cobrir(s, tinta.molhado, dentro * tinta.molha[0])
      cobrir(s, tinta.pelicula, dentro * tinta.cobre * 0.5)
      const olhaALuz = longe < 1e-3 ? 0 : (dx * LUZ_X + dy * LUZ_Y) / longe
      cobrir(s, tinta.beira, dentro * (0.26 - 0.2 * olhaALuz) * firme(-d - 0.85, escala))
      if (r.raio > 3.4) cobrir(s, AGUA.crista, 0.5 * firme(Math.hypot(dx - LUZ_X * r.raio * 0.42, dy - LUZ_Y * r.raio * 0.42) - 0.7, escala))
    }
  }
  cena.partes.push(c.peca(folha(caixaDe(pingos, 4)), { classe: 'liso', rgb: tinta.pelicula }, { bisel: 0, contorno: 0, semente: 30, textura }))
}

interface Extra {
  readonly parede?: number
  readonly espuma?: boolean
}

function poca(id: string, nome: string, casas: number, salgar: number, tinta: Tinta, desenhos: readonly Desenho[], { parede, espuma = false }: Extra = {}): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = tinta.fundo
    const desenho = desenhos[c.semente % desenhos.length]
    const g = medir(c, desenho, (casas * PX) / 2, salto(c.semente, salgar), parede)
    cena.partes.push(c.peca(folha(g.corpo.b), { classe: 'liso', rgb: tinta.pelicula }, { bisel: 0, contorno: 0, semente: 1, textura: texturaDaPoca(g, tinta, desenho.dentes, c.semente) }))
    porRespingos(c, cena, desenho.respingos ?? [], tinta, g.onde)
    if (espuma) porEspuma(c, cena, g.corpo, desenho.lobulos)
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- o que boia no esgoto ----------

const NATA: Rgb = rgb('#a2a67c')

/** Um cacho só de bolhinhas, com as miúdas para um lado da maior, e umas duas perdidas. */
function porEspuma(c: ContextoDoCarimbo, cena: Cena, corpo: Forma, lobulos: readonly Disco[]): void {
  const sorte = sorteioDaPeca(c.semente, 9480)
  const daPoca = noGiro(lobulos, c.giro, PX)
  const bolhas: Bolha[] = []
  const por = (x: number, y: number, raio: number): void => {
    if (corpo.d(x, y) > -raio - 2.5 || bolhas.some((b) => Math.hypot(b.x - x, b.y - y) < (b.raio + raio) * 0.92)) return
    bolhas.push({ x, y, raio, oval: 0, vira: 0, feitio: 'gota', desvia: 0 })
  }
  const lugar = (k: number): [number, number] => {
    const l = daPoca[Math.floor(sorte(k, 1) * daPoca.length)]
    const rumo = sorte(k, 2) * VOLTA
    return [l.x + Math.cos(rumo) * l.raio * 0.5, l.y + Math.sin(rumo) * l.raio * 0.5]
  }
  const [x0, y0] = lugar(0)
  por(x0, y0, 2.6 + 1.6 * sorte(0, 3))
  const lado = sorte(0, 4) * VOLTA
  for (let i = 1; i < 6; i += 1) {
    const a = lado + (sorte(i, 4) - 0.5) * 2.2
    const longe = 4.2 + 1.7 * i * (0.7 + 0.6 * sorte(i, 5))
    por(x0 + Math.cos(a) * longe, y0 + Math.sin(a) * longe, 2.4 - 0.25 * i)
  }
  for (let k = 1; k < 3; k += 1) por(...lugar(k), 1.3 + 0.6 * sorte(k, 7))
  if (bolhas.length > 0) porBolhas(c, cena, bolhas, 40)
}

// ---------- os desenhos ----------

const NUVENS: readonly Desenho[] = [
  { dentes: 0, lobulos: [[0, 0, 0.42], [-0.6, 0.06, 0.3], [-0.32, -0.28, 0.28], [0.12, -0.36, 0.26], [0.5, -0.18, 0.32], [0.74, 0.14, 0.22], [0.34, 0.3, 0.3], [-0.22, 0.32, 0.26]] },
  { dentes: 0, lobulos: [[-0.38, -0.02, 0.44], [-0.66, 0.24, 0.24], [-0.5, -0.34, 0.24], [0.08, -0.18, 0.32], [0.14, 0.26, 0.3], [0.5, 0.06, 0.3], [0.74, 0.22, 0.24]], respingos: [[0.66, -0.36, 0.06]] },
  { dentes: 1, lobulos: [[-0.42, 0, 0.44], [0.1, 0.06, 0.5], [0.54, -0.06, 0.36], [-0.1, -0.28, 0.3]] },
  { dentes: 0.1, lobulos: [[0.04, 0.06, 0.44], [-0.4, -0.14, 0.38], [-0.06, -0.42, 0.22], [0.36, -0.3, 0.3], [0.66, -0.06, 0.24], [0.4, 0.34, 0.32], [-0.2, 0.4, 0.2], [-0.62, 0.16, 0.2]] },
  { dentes: 0, lobulos: [[-0.46, 0.1, 0.4], [-0.68, -0.18, 0.22], [-0.14, -0.18, 0.3], [0.34, -0.08, 0.42], [0.68, -0.24, 0.2], [0.64, 0.2, 0.26], [0.08, 0.24, 0.24]] },
  { dentes: 0.15, lobulos: [[-0.1, -0.06, 0.44], [0.36, 0.12, 0.36], [-0.44, 0.22, 0.3], [0.02, 0.36, 0.24], [-0.42, -0.3, 0.2], [0.3, -0.34, 0.22]], respingos: [[0.84, -0.26, 0.075], [0.74, -0.44, 0.04]] },
  { dentes: 0, lobulos: [[-0.68, 0.24, 0.26], [-0.36, 0.08, 0.34], [0.04, 0.12, 0.34], [0.3, -0.16, 0.36], [0.7, -0.26, 0.26], [-0.06, -0.26, 0.2], [0.62, 0.08, 0.2]] },
  { dentes: 0.85, lobulos: [[0, 0.04, 0.46], [-0.52, -0.1, 0.34], [0.5, 0.16, 0.32], [0.36, -0.26, 0.24], [-0.34, 0.3, 0.24]] },
]

const REDONDAS: readonly Desenho[] = [
  { dentes: 0, lobulos: [[-0.1, 0.02, 0.36], [0.02, -0.08, 0.3]], respingos: [[0.4, 0.3, 0.085], [0.42, -0.24, 0.045]] },
  { dentes: 0.2, lobulos: [[0.1, 0.06, 0.34], [-0.02, 0.1, 0.3]], respingos: [[-0.42, -0.2, 0.08], [-0.2, -0.46, 0.05]] },
  { dentes: 0, lobulos: [[0, 0.11, 0.33], [0.1, 0.04, 0.3], [-0.14, 0.02, 0.26]], respingos: [[-0.3, -0.42, 0.075], [0.3, -0.44, 0.05]] },
  { dentes: 0.7, lobulos: [[-0.02, -0.1, 0.36]], respingos: [[0.2, 0.46, 0.08], [-0.34, 0.4, 0.05]] },
  { dentes: 0, lobulos: [[0.1, -0.08, 0.34], [-0.04, 0.02, 0.29]], respingos: [[-0.4, 0.34, 0.08], [0.24, 0.5, 0.045]] },
  { dentes: 0.1, lobulos: [[-0.12, -0.02, 0.32], [-0.06, 0.12, 0.29]], respingos: [[0.44, 0.02, 0.09], [0.36, 0.42, 0.045]] },
  { dentes: 0, lobulos: [[0.04, 0.1, 0.34], [0.14, 0, 0.27]], respingos: [[-0.42, -0.24, 0.07], [0.04, -0.5, 0.05]] },
  { dentes: 0.6, lobulos: [[0.1, 0, 0.36]], respingos: [[-0.42, 0.18, 0.08], [-0.36, -0.36, 0.05]] },
]

/** Compridas de corredor: água que correu, larga num ponto e estreita no outro. */
const COMPRIDAS: readonly Desenho[] = [
  { dentes: 0, lobulos: [[-1.02, 0.02, 0.44], [-0.66, 0.2, 0.3], [-0.7, -0.22, 0.28], [-0.24, 0.06, 0.3], [0.1, -0.04, 0.2], [0.44, 0.04, 0.3], [0.66, -0.12, 0.22], [0.96, 0, 0.16], [1.16, 0.06, 0.2]], respingos: [[1.44, -0.04, 0.05], [0.3, -0.36, 0.045]] },
  { dentes: 0.1, lobulos: [[-1.24, 0.08, 0.16], [-0.94, 0.04, 0.24], [-0.52, 0, 0.36], [-0.12, -0.1, 0.42], [0.22, 0.12, 0.4], [0.6, 0.1, 0.3], [0.92, 0.02, 0.19], [1.2, -0.02, 0.24]] },
  { dentes: 0.9, lobulos: [[-1.14, -0.12, 0.28], [-0.76, -0.04, 0.42], [-0.34, 0.12, 0.38], [0.06, 0.08, 0.24], [0.38, -0.12, 0.3], [0.76, -0.04, 0.42], [1.14, 0.12, 0.28]], respingos: [[0.02, -0.3, 0.06]] },
  { dentes: 0, lobulos: [[-1.14, 0.04, 0.3], [-0.9, -0.08, 0.26], [-0.06, 0.06, 0.4], [0.28, -0.08, 0.32], [0.06, -0.2, 0.26], [1.02, 0, 0.28], [1.2, 0.1, 0.2]], respingos: [[-0.55, 0.18, 0.05], [0.67, 0.2, 0.055], [-0.5, -0.16, 0.035]] },
  { dentes: 0, lobulos: [[-1.24, 0.1, 0.2], [-0.96, 0.02, 0.32], [-0.6, -0.1, 0.38], [-0.42, 0.18, 0.28], [-0.02, -0.02, 0.3], [0.34, 0.12, 0.26], [0.66, 0.06, 0.3], [1, -0.1, 0.36], [1.24, 0.02, 0.24]], respingos: [[0.3, -0.3, 0.055]] },
  { dentes: 0.15, lobulos: [[-1.24, 0, 0.2], [-0.94, -0.04, 0.28], [-0.6, 0.04, 0.32], [-0.24, 0, 0.26], [0.12, 0.06, 0.36], [0.32, 0.36, 0.22], [0.5, -0.06, 0.34], [0.9, -0.02, 0.24], [1.22, -0.1, 0.22]] },
  { dentes: 0.8, lobulos: [[-1.2, 0.06, 0.24], [-0.86, -0.04, 0.34], [-0.42, -0.1, 0.3], [-0.06, 0.06, 0.38], [0.36, 0.08, 0.46], [0.78, -0.08, 0.36], [1.16, 0.06, 0.28]], respingos: [[-0.5, 0.36, 0.055]] },
  { dentes: 0, lobulos: [[-1.04, -0.06, 0.38], [-0.7, 0.12, 0.34], [-0.36, -0.06, 0.3], [0, 0.04, 0.23], [0.34, 0.12, 0.32], [0.74, -0.04, 0.38], [0.6, 0.3, 0.2], [1.14, -0.14, 0.26]], respingos: [[0.02, -0.34, 0.06], [-0.1, 0.4, 0.04]] },
]

/** A que distância do meio do carimbo fica a parede, em casas: no alto, quando não há giro. */
export const PAREDE_DA_POCA_EM_CASAS = 0.5
/** As de encostar: cheias de ponta a ponta, e a beira chega de frente na parede. */
const ENCOSTADAS: readonly Desenho[] = [
  { dentes: 0, lobulos: [[-0.62, -0.24, 0.32], [-0.26, 0, 0.36], [0.16, -0.12, 0.42], [0.58, -0.22, 0.34], [0.34, 0.2, 0.22]] },
  { dentes: 0.1, lobulos: [[-0.6, -0.14, 0.34], [-0.2, -0.22, 0.4], [0.24, -0.06, 0.4], [0.62, -0.2, 0.32], [0.42, 0.22, 0.2]] },
  { dentes: 0.9, lobulos: [[-0.5, -0.2, 0.42], [0.04, -0.12, 0.5], [0.54, -0.22, 0.38]] },
  { dentes: 0, lobulos: [[-0.56, -0.08, 0.36], [-0.26, 0.12, 0.3], [0.06, -0.22, 0.42], [0.54, -0.26, 0.36]], respingos: [[0.38, 0.32, 0.06]] },
  { dentes: 0.1, lobulos: [[-0.64, -0.3, 0.3], [-0.3, -0.16, 0.36], [0.1, -0.04, 0.42], [0.5, -0.02, 0.36], [0.66, -0.3, 0.28]] },
  { dentes: 0, lobulos: [[-0.5, -0.16, 0.4], [-0.06, -0.04, 0.42], [0.36, -0.2, 0.4], [0.66, -0.3, 0.28], [-0.36, 0.22, 0.22]] },
  { dentes: 0.8, lobulos: [[-0.4, -0.16, 0.46], [0.18, -0.2, 0.48], [0.58, -0.24, 0.34]] },
  { dentes: 0, lobulos: [[-0.62, -0.2, 0.32], [-0.3, 0.02, 0.34], [0.04, -0.24, 0.4], [0.42, -0.08, 0.4], [0.66, -0.32, 0.26], [0.16, 0.26, 0.18]] },
]

/** A de esgoto usa as nuvens do lado avesso. */
const AVESSAS: readonly Desenho[] = NUVENS.map(({ lobulos, dentes }) => ({ dentes, lobulos: lobulos.map(([x, y, raio]): Disco => [-x, y, raio]) }))

export const carimbo = poca('poca-rasa', 'Poça rasa', 2.2, 11, LIMPA, NUVENS)
export const redonda = poca('poca-rasa-redonda', 'Poça rasa redonda', 1.3, 12, LIMPA, REDONDAS)
export const comprida = poca('poca-rasa-comprida', 'Poça rasa comprida', 3.1, 13, LIMPA, COMPRIDAS)
export const encostada = poca('poca-rasa-encostada', 'Poça rasa de encostar', 2.2, 14, LIMPA, ENCOSTADAS, { parede: PAREDE_DA_POCA_EM_CASAS })
export const suja = poca('poca-rasa-suja', 'Poça rasa de esgoto', 2.2, 15, SUJA, AVESSAS, { espuma: true })

export const paleta: readonly Rgb[] = [LIMPA, SUJA].flatMap((t) => [t.pelicula, t.beira, t.ceu, t.molhado]).concat([AGUA.crista, NATA])

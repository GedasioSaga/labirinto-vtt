/**
 * ANDAIME DE MADEIRA (22/12/2026, item 16 do goal, família "Madeira de obra"): a passarela alta da obra, do cais e da mina,
 * vista de cima. Tábuas velhas atravessadas, um nada tortas, com a fresta preta em cunha entre elas e uma lasca clara aqui e
 * ali; de cada lado, um corrimão de ripa em cima de um taco quadrado a cada casa, amarrado com corda em X. Debaixo de cada
 * taco sobra para fora a cabeça da travessa que segura tudo.
 *
 * A 25% de zoom sobram a escada parda das tábuas entre dois fios claros, com um nó a cada casa, e a sombra solta, longe da
 * peça: é ela que diz que o piso está no ar. O cais de tábuas tortas é rente à água e sem corrimão; a ponte larga tem viga
 * grossa no lugar da ripa.
 *
 * Corre no lado maior da pegada. Esticado, ganha tábuas e tacos, nunca tábua esticada; os tacos ficam a meia casa das
 * pontas, para dois andaimes emendados manterem o passo. Material: `madeira`. Lê `c.giro` (a luz) e `c.variante` (o jeito
 * que sai do id: dois lances seguidos não repetem as tábuas). As outras versões estão em `versoes/andaimeDeMadeiraVersoes.ts`.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import { caixa, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type Projecao } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { liso } from './apoioDosLivrosEPapeis'
import { doJeito } from './apoioDoCais'
import { CORTE, ESCURO_DA_PONTE, madeirasDaPonte, ponteDaPegada, porPrancha, vezes, type MadeirasDaPonte, type Ponta, type Ponte } from './apoioDasPontes'
import { comTeto, porAmarraEmX, porLasca, porTaco, SOMBRA_POR_PX, sombraNoPiso } from './apoioDaMadeiraDeObra'

// ---------- as medidas (px do protótipo, na largura de fábrica) ----------

/** A altura do piso, em casas: é dela que sai a sombra do programa. */
export const ALTURA_DO_ANDAIME = 1.2
/**
 * A altura que a sombra pintada mostra, em casas: a do piso e a do corrimão. Com a de verdade, a sombra ficava colada na
 * beira e o andaime lia como tapete de tábua; assim ela anda dois terços de casa, e a da ripa cai solta da do piso.
 */
const PISO_NO_AR = 2
const RIPA_ACIMA = 0.95

/** A meia largura de fábrica (1,4 casa). Na pegada mais estreita tudo encolhe junto, até a metade. */
export const MEIA_DE_FABRICA = 39.2
/** Da beira da pegada para dentro: a cabeça da travessa, a ponta das tábuas e o meio do corrimão. */
const ATE_A_CABECA = 0.7
const ATE_A_TABUA = 4.6
const ATE_O_CORRIMAO = 10.6
const MEIO_TACO = 7.3
const MEIA_RIPA = 2.9
const MEIA_TRAVESSA = 4.7
/** A largura das tábuas, quanto elas saem do esquadro (rad) e a fresta mais fina. */
const TABUA: Ponto = [9.5, 16.5]
const TORTA = 0.032
const FRESTA = 1.1

/** O preto das frestas: pardo, para não virar risco de tinta. */
const FRESTA_PRETA = liso([0x33, 0x29, 0x22])

export interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly P: Ponte
  readonly mad: MadeirasDaPonte
  readonly sem: number
}

export function abrirObra(c: ContextoDoMovel, cena: Cena, sem: number): Obra {
  cena.corDoPiso = ESCURO_DA_PONTE
  return { c, cena, P: ponteDaPegada(c, cena), mad: madeirasDaPonte(c.m.madeira), sem: doJeito(c, sem) }
}

/** O quanto um trecho encolheu, e onde caem a ponta das tábuas e o meio do corrimão dele, a partir do eixo. */
export interface Medidas {
  readonly k: number
  readonly tabua: number
  readonly corrimao: number
}

export function medidasDo(P: Pick<Ponte, 'meia'>): Medidas {
  const k = Math.max(0.5, Math.min(1, P.meia / MEIA_DE_FABRICA))
  return { k, tabua: P.meia - ATE_A_TABUA * k, corrimao: P.meia - ATE_O_CORRIMAO * k }
}

// ---------- o tabuado ----------

/** Uma tábua da fileira: o meio, quanto ela sai do esquadro, o meio comprimento e a meia largura. */
export interface Tabua {
  readonly i: number
  readonly a: number
  readonly b: number
  readonly torta: number
  readonly meio: number
  readonly meia: number
}

/** Px livres na ponta de uma fileira: a que acaba dentro da peça e a que chega na beira da pegada. */
const FOLGA = 0.7
const NA_BEIRA = 0.5

/**
 * Reparte o trecho em tábuas. A fresta do meio é o que falta para as duas pontas tortas não se encostarem; `folgas` = os px
 * livres antes da primeira e depois da última.
 */
function fileiraDeTabuas(a0: number, a1: number, tabua: number, sem: number, folgas: Ponto = [FOLGA, FOLGA]): Tabua[] {
  const n = Math.max(1, Math.round((a1 - a0) / ((TABUA[0] + TABUA[1]) / 2 + 2)))
  const larguras = Array.from({ length: n }, (_, i) => TABUA[0] + (TABUA[1] - TABUA[0]) * hash(i, sem, 5501))
  // A primeira e a última quase no esquadro: tortas, a quina delas passava da pegada e a emenda abria em cunha.
  const tortas = Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 1 : -1) * TORTA * (i === 0 || i === n - 1 ? 0.25 : 1) * (hash(i, sem, 5502) * 1.35 - 0.35))
  const frestas = tortas.slice(1).map((t, i) => FRESTA + Math.abs(t - tortas[i]) * tabua * 0.94)
  const soma = (v: readonly number[]): number => v.reduce((s, x) => s + x, 0)
  const cabe = (a1 - a0 - soma(frestas) - folgas[0] - folgas[1]) / soma(larguras)
  let de = a0 + folgas[0]
  return larguras.map((l, i): Tabua => {
    const larga = l * cabe
    const a = de + larga / 2
    de += larga + (frestas[i] ?? 0)
    return { i, a, b: (hash(i, sem, 5503) - 0.5) * 3, torta: tortas[i], meio: tabua - 3.4 * hash(i, sem, 5504) ** 1.4, meia: larga / 2 }
  })
}

/** O canal mais claro da cor de uma tábua e da de uma ripa, antes da luz. */
export const TETO_DA_TABUA = 170
const TETO_DA_RIPA = 184

/** A cor de uma tábua: quase todas velhas, e uma mais gasta, uma clara de sol ou um remendo mais novo espalhados. */
export function corDaTabua(mad: MadeirasDaPonte, i: number, sem: number): Rgb {
  const q = (i * 0.618 + hash(5, sem, 5511) + hash(i, sem, 5512) * 0.12) % 1
  const daVez = (): Rgb => {
    if (q < 0.2) return misturar(mad.velha, mad.gasta, 0.62)
    if (q < 0.28) return misturar(mad.velha, mad.nova, 0.42)
    if (q < 0.52) return vezes(mad.velha, 1.12)
    return q < 0.74 ? misturar(mad.velha, mad.gasta, 0.28) : mad.velha
  }
  return comTeto(vezes(daVez(), 0.96 + 0.1 * hash(i, sem, 5513)), TETO_DA_TABUA)
}

const pontaSorteada = (i: number, sem: number): Ponta => (hash(i, sem, 5514) < 0.5 ? 'serrada' : hash(i, sem, 5515) < 0.16 ? 'lascada' : 'gasta')

/** A trilha que os pés alisaram no meio e o sujo que junta no pé do corrimão. */
const luzDoPiso = (corrimao: number) => (a: number, b: number): number => {
  const longe = Math.abs(b) / corrimao
  return 0.085 * Math.max(0, 1 - longe * 1.5) - 0.15 * Math.max(0, Math.min(1, (longe - 0.62) / 0.38)) + 0.13 * ruido(a * 0.021, b * 0.03 + 7)
}

export interface MudancaDaTabua {
  readonly pontas?: readonly [Ponta, Ponta]
  readonly cor?: Rgb
  readonly projeta?: Projecao
}

/** Onde passam os pregos, do eixo ao corrimão: em cima das longarinas escondidas. */
export const LONGARINA = 0.6

/** Prega uma tábua da fileira no piso. */
function pregarTabua(o: Obra, P: Ponte, t: Tabua, muda: MudancaDaTabua = {}): Forma {
  const { corrimao } = medidasDo(P)
  const pregos = [-1, 1].flatMap((lado): Ponto[] => {
    const u = lado * corrimao * LONGARINA - t.b
    return Math.abs(u) > t.meio - 5 ? [] : [[u + (hash(t.i, o.sem, 5521) - 0.5) * 2.4, (hash(t.i, o.sem + lado, 5522) - 0.5) * t.meia]]
  })
  return porPrancha(P, {
    ...t,
    ang: QUARTO + t.torta,
    cor: muda.cor ?? corDaTabua(o.mad, t.i, o.sem),
    sem: o.sem + 20 + t.i * 7,
    pontas: muda.pontas ?? [pontaSorteada(t.i * 2, o.sem), pontaSorteada(t.i * 2 + 1, o.sem)],
    pregos,
    corte: 0.8,
    roida: 0.75,
    noLugar: luzDoPiso(corrimao),
    projeta: muda.projeta,
  })
}

/** O trecho acaba aqui, na beira da pegada? Ali outro andaime pode continuar. */
const naBeira = (P: Pick<Ponte, 'ida'>, a: number): boolean => Math.abs(a) > P.ida - 0.1

/**
 * O preto debaixo das tábuas de `a0` a `a1`: recuado onde o piso acaba dentro da peça, para não sobrar moldura, e até a
 * beira onde outro andaime emenda. Sem ele, dois lances seguidos tinham um risco de grama entre as tábuas.
 */
function porFundo(P: Ponte, a0: number, a1: number): void {
  const { tabua, k } = medidasDo(P)
  const recuo = (a: number): number => (naBeira(P, a) ? 0.4 : 2)
  P.por(caixa(a0 + recuo(a0), -tabua + 6 * k, a1 - recuo(a1), tabua - 6 * k), FRESTA_PRETA, { bisel: 0, contorno: 0, suave: 0.8 })
}

/** A travessa que segura o piso debaixo de um par de tacos: só a cabeça dela aparece, dos dois lados. */
export function porTravessa(o: Obra, P: Ponte, a: number, sem: number, ate = 1, pontas: readonly [Ponta, Ponta] = ['serrada', 'serrada']): void {
  const { k } = medidasDo(P)
  const beira = P.meia - ATE_A_CABECA * k
  const fim = beira * ate
  porPrancha(P, {
    a,
    b: (fim - beira) / 2,
    ang: QUARTO + (hash(sem, 2, 5531) - 0.5) * 0.02,
    meio: (beira + fim) / 2,
    meia: MEIA_TRAVESSA * k,
    cor: vezes(o.mad.gasta, 1.04),
    sem: o.sem + sem,
    pontas,
    bisel: 1.5,
    roida: 0.8,
  })
}

/** As lascas claras do piso: uma a cada casa e meia, na beira de uma tábua. */
function porLascasDoPiso(o: Obra, P: Ponte, tabuas: readonly Tabua[]): void {
  const quantas = Math.max(1, Math.round((tabuas.length * 13) / 84))
  for (let j = 0; j < quantas; j += 1) {
    const t = tabuas[Math.floor(((j + 0.25 + 0.5 * hash(j, o.sem, 5541)) * tabuas.length) / quantas)]
    if (t === undefined) continue
    const lado = hash(j, o.sem, 5542) < 0.5 ? -1 : 1
    const ao = (hash(j, o.sem, 5543) - 0.5) * t.meio * 1.1
    const rumo = QUARTO + t.torta
    const [a, b] = [t.a + Math.cos(rumo) * ao + lado * (t.meia - 1.7), t.b + Math.sin(rumo) * ao]
    porLasca(P, a, b, rumo + (hash(j, o.sem, 5544) - 0.5) * 0.12, 9 + 8 * hash(j, o.sem, 5545), 2.6, o.sem + 60 + j)
  }
}

/** O piso inteiro de um trecho: o preto, as tábuas e as lascas. */
export function porTabuado(o: Obra, P: Ponte, a0: number, a1: number): Tabua[] {
  const { tabua } = medidasDo(P)
  porFundo(P, a0, a1)
  const tabuas = fileiraDeTabuas(a0, a1, tabua, o.sem + Math.round(a0), [naBeira(P, a0) ? NA_BEIRA : FOLGA, naBeira(P, a1) ? NA_BEIRA : FOLGA])
  for (const t of tabuas) pregarTabua(o, P, t)
  porLascasDoPiso(o, P, tabuas)
  return tabuas
}

// ---------- o corrimão ----------

/** Reparte de `de` a `ate` um taco a cada casa, contando os das duas pontas. */
export function repartidos(de: number, ate: number): number[] {
  const n = Math.max(1, Math.round((ate - de) / 56))
  return Array.from({ length: n + 1 }, (_, i) => de + ((ate - de) * i) / n)
}

/** Os tacos de um lance reto: um no meio de cada casa, para o lance seguinte continuar o passo. */
export function tacosDoLance(P: Pick<Ponte, 'ida'>): number[] {
  const n = Math.max(1, Math.round((P.ida * 2) / 56))
  return Array.from({ length: n }, (_, i) => -P.ida + ((i + 0.5) * P.ida * 2) / n)
}

export interface Corrimao {
  /** De onde a onde vai a ripa, e a que distância do eixo. */
  readonly de: number
  readonly ate: number
  readonly b: number
  readonly tacos: readonly number[]
  readonly sem: number
  readonly pontas?: readonly [Ponta, Ponta]
  /** Tacos que outra ripa já pôs (a quina): aqui só ganham a amarra. */
  readonly semTaco?: readonly number[]
}

/** Px da beira da pegada à ponta da ripa: dois andaimes seguidos têm o corrimão quase encostado. */
export const FIM_DA_RIPA = 0.6

const novos = (q: Corrimao): readonly number[] => q.tacos.filter((a) => q.semTaco?.includes(a) !== true)

/** A sombra no chão, lá embaixo, de uma coisa no nível do piso; `parte` = a que altura dele ela está (0 = o chão). */
export function sombraLaEmbaixo(o: Obra, P: Ponte, forma: Forma, parte = 1): void {
  P.sombra({ forma, z: PISO_NO_AR * o.c.g * parte, solta: true, suave: 1.2 + 2 * parte, forca: 0.3 })
}

/** A sombra no chão do piso de `a0` a `a1`. */
export function sombraDoPiso(o: Obra, P: Ponte, a0: number, a1: number): void {
  const { tabua } = medidasDo(P)
  sombraLaEmbaixo(o, P, caixa(a0 + 0.5, -tabua + 1.5, a1 - 0.5, tabua - 1.5))
}

const RIPA_NO_AR = { solta: true, suave: 2, forca: 0.25 } as const

/** A sombra no chão do corrimão: o fio da ripa, com os tacos ligando ele ao piso. */
function sombraDoCorrimao(o: Obra, P: Ponte, q: Corrimao): void {
  const { k } = medidasDo(P)
  const alto = (parte: number): number => (PISO_NO_AR + RIPA_ACIMA * parte) * o.c.g
  P.sombra({ forma: caixa(q.de, q.b - MEIA_RIPA * k, q.ate, q.b + MEIA_RIPA * k), z: alto(1), ...RIPA_NO_AR })
  for (const a of novos(q)) for (const parte of [0.3, 0.62, 0.9]) P.sombra({ forma: caixa(a - 4.4 * k, q.b - 4.4 * k, a + 4.4 * k, q.b + 4.4 * k), z: alto(parte), ...RIPA_NO_AR })
}

/** A cor da ripa: mais nova e mais clara que o piso. É por ela que se vê onde o andaime acaba. */
export const corDaRipa = (mad: MadeirasDaPonte): Rgb => comTeto(misturar(vezes(misturar(mad.velha, mad.nova, 0.5), 1.07), CORTE, 0.15), TETO_DA_RIPA)

/** As pontas de corda que sobram do nó, coladas na ripa: para a frente e para trás. */
const SOBRAS: readonly (readonly Ponto[])[] = [[[2, 2], [7, 5], [12.5, 4.4], [16, 6.4]], [[-2, 2.4], [-6.4, 5.6], [-11, 5.2], [-13.6, 7]]]

/** O corrimão de um lado: a sombra dele no piso, os tacos, a ripa em um ou dois pedaços e a amarra em cada taco. */
export function porCorrimao(o: Obra, P: Ponte, q: Corrimao): void {
  const { k } = medidasDo(P)
  const alto = RIPA_ACIMA * o.c.g
  const sem = o.sem + q.sem
  sombraDoCorrimao(o, P, q)
  for (const a of novos(q)) sombraNoPiso(P, a, q.b, 4.2 * k, alto, 0.3)
  novos(q).forEach((a, i) => {
    porTaco(P, { a, b: q.b, meio: MEIO_TACO * k, ang: (hash(i, sem, 5551) - 0.5) * 0.2, cor: vezes(o.mad.gasta, 0.94 + 0.12 * hash(i, sem, 5552)), sem: sem + i })
  })
  // A ripa comprida é feita de duas, emendadas debaixo de uma amarra.
  const [ca, la] = q.pontas ?? ['serrada', 'serrada']
  const emenda = q.tacos.length < 3 ? undefined : q.tacos[1 + Math.floor(hash(1, sem, 5553) * (q.tacos.length - 2))]
  const pedacos: readonly (readonly [number, number, number, readonly [Ponta, Ponta]])[] =
    emenda === undefined ? [[q.de, q.ate, 0, [ca, la]]] : [[q.de, emenda + 6.5 * k, 0.7 * k, [ca, 'serrada']], [emenda - 6.5 * k, q.ate, -0.7 * k, ['serrada', la]]]
  pedacos.forEach(([de, ate, fora, pontas], i) => {
    porPrancha(P, {
      a: (de + ate) / 2,
      b: q.b + fora,
      ang: ((hash(i, sem, 5554) - 0.5) * 1.6) / Math.max(40, ate - de),
      meio: (ate - de) / 2,
      meia: MEIA_RIPA * k,
      cor: vezes(corDaRipa(o.mad), 0.97 + 0.08 * hash(i, sem, 5555)),
      sem: sem + 11 + i,
      pontas,
      corte: 0.72,
      bisel: 1.3,
      roida: 0.7,
      veio: 0.8,
      projeta: { dist: SOMBRA_POR_PX * alto, forca: 0.32, suave: 1.6 },
    })
  })
  q.tacos.forEach((a, i) => {
    // Perto do fim da ripa a ponta vira para o outro lado, para não sair da pegada; na ripa curta demais, não há ponta.
    const [cabeNaFrente, cabeAtras] = [a + 17 * k < q.ate, a - 14.6 * k > q.de]
    const paraTras = cabeAtras && (!cabeNaFrente || hash(i, sem, 5557) < 0.5)
    const sobra = (cabeNaFrente || cabeAtras) && hash(i, sem, 5556) < 0.42 ? SOBRAS[paraTras ? 1 : 0].map(([x, y]): Ponto => [x * k, y * k]) : undefined
    porAmarraEmX(P, { a, b: q.b, ma: 4.2 * k, mb: 4.6 * k, r: 1.02 * k, sem: sem + 30 + i * 11, sobra })
  })
}

export const montarAndaimeDeMadeira: MontarMovel = (c, cena) => {
  const o = abrirObra(c, cena, 71)
  const { P } = o
  const { corrimao } = medidasDo(P)
  const tacos = tacosDoLance(P)
  sombraDoPiso(o, P, -P.ida, P.ida)
  tacos.forEach((a, i) => porTravessa(o, P, a, 300 + i))
  porTabuado(o, P, -P.ida, P.ida)
  for (const lado of [-1, 1] as const) porCorrimao(o, P, { de: -P.ida + FIM_DA_RIPA, ate: P.ida - FIM_DA_RIPA, b: lado * corrimao, tacos, sem: 400 + lado * 50 })
}

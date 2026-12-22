/**
 * OSSOS AVULSOS (22/12/2026, item 16): o osso deitado no chão, visto de cima. É a trilha de aviso da masmorra: um a cada 1 a
 * 5 casas, cada vez mais juntos perto da toca; o trio e o punhado fecham a trilha, os cruzados marcam a porta e o meio
 * enterrado fica no canto. O montinho fechado já existe (`ossos-espalhados`).
 *
 * A 25% de zoom sobra um risco claro com as duas pontas mais grossas, de 8 a 10 px: por isso os nós têm quase o dobro da
 * haste. O osso claro não some no piso de pedra clara porque a volta dele desce até o pardo e a sombra curta é pintada.
 *
 * Cada osso é um osso de verdade (fêmur, canela, braço, antebraço, o fino da perna), e é isso que separa os oito desenhos;
 * oito "ossos de cachorro" iguais, só girados, liam como estampa. No punhado, um comprido e os miúdos em volta dele, cada um
 * com um vão: cinco do mesmo tamanho a distâncias iguais liam como confete.
 *
 * Rente (`altura: 0`), com a sombra pintada: a do programa anda pelo tamanho do carimbo e fazia o osso fino boiar.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipseGirada, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type OpcoesDaPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { girar, GRAU } from './_entulho'
import { VOLTA } from './_folha'
import { costela, luzDaInclinacao, OCO, OSSO, ossoComprido, PISO_DO_OSSO, porVolume, type Costela, type OssoNaCena, type Ponta, type Pouso, type Risco } from './_ossoDoRastro'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Quantos desenhos cada carimbo tem. */
const DESENHOS = 8

// ---------- os ossos ----------

/** Uma bola que cobre um pedaço do osso: onde (de 0 a 1 ao longo dele e, de través, em meias larguras) e o raio (px). */
type Bola = readonly [ao: number, de: number, raio: number]

/** Um osso sem lugar: como ele se põe na cena e as bolas que o cobrem, para um não encostar no outro. */
interface Feitio {
  readonly bolas: readonly Bola[]
  /** Tem o sulco que corre por dentro da costela. */
  readonly sulco?: true
  readonly por: (em: Pouso) => OssoNaCena
}

const nos = (no: number): Ponta => ({ feitio: 'nos', no })
const bola = (no: number): Ponta => ({ feitio: 'bola', no })
const prato = (no: number): Ponta => ({ feitio: 'prato', no })
const cabo = (no: number): Ponta => ({ feitio: 'cabo', no })
const gancho = (no: number): Ponta => ({ feitio: 'gancho', no })
const partida: Ponta = { feitio: 'partida', no: 1 }
const virada = (p: Ponta): Ponta => ({ ...p, virada: true })

/** Os nós de uma ponta são dois, lado a lado; o gancho, o cabo e a ponta quebrada cabem numa bola só. */
function bolasDaPonta({ feitio, no }: Ponta, haste: number, ao: 0 | 1): readonly Bola[] {
  if (feitio === 'partida') return [[ao, 0, 1.7 * haste]]
  if (feitio === 'cabo' || feitio === 'gancho') return [[ao, 0, 1.2 * no * haste]]
  return [[ao, -0.85 * no, 1.05 * no * haste], [ao, 0.85 * no, 1.05 * no * haste]]
}

function comprido(comprimento: number, haste: number, curva: number, comeco: Ponta, fim: Ponta): Feitio {
  const o = { comprimento, haste, curva, comeco, fim }
  const daHaste = [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86].map((ao): Bola => [ao, 0, 1.5 * haste])
  return { bolas: [...bolasDaPonta(comeco, haste, 0), ...daHaste, ...bolasDaPonta(fim, haste, 1)], por: (em) => ossoComprido(o, em) }
}

function arco(raio: number, abre: number, fecha: number, meia: number, quebrada?: true): Feitio {
  const o: Costela = { raio, abre, fecha, meia, partida: quebrada }
  const daFita = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 1].map((ao): Bola => [ao, 0, 1.3 * meia])
  return { bolas: daFita, sulco: true, por: (em) => costela(o, em) }
}

const osso = {
  femur: comprido(34, 2.3, 0.03, bola(1.62), nos(1.72)),
  femurCurvo: comprido(33, 2.2, -0.06, virada(bola(1.7)), virada(nos(1.75))),
  canela: comprido(32, 2.1, -0.02, prato(1.95), nos(1.36)),
  canelaPartida: comprido(27, 2.2, -0.04, prato(1.9), virada(partida)),
  bracoPartido: comprido(27, 2.3, 0.03, bola(1.7), partida),
  antebraco: comprido(31, 1.75, 0.07, gancho(2.05), cabo(1.5)),
  fino: comprido(33, 1.7, 0.05, cabo(1.8), virada(nos(1.5))),
  curto: comprido(25, 2.6, 0, nos(1.52), virada(nos(1.44))),
}

// ---------- um osso no arranjo ----------

/** O meio do osso (px), o rumo (graus), a sujeira e a altura em que ele faz sombra (px). */
interface Posto {
  readonly feitio: Feitio
  readonly em: Ponto
  readonly rumo: number
  readonly espelhado?: boolean
  readonly sujo?: number
  /** Racha ao longo da haste: de onde até onde (frações) e a que altura (meias hastes). */
  readonly racha?: readonly [number, number, number]
  readonly alto?: number
  readonly opcoes?: OpcoesDaPeca
}

/** Os degraus da racha ao comprido: a fração do caminho e o desvio, em meias hastes. */
const DEGRAUS_DA_RACHA = [[0, 0.1], [0.34, -0.12], [0.6, 0.14], [1, -0.06]] as const
const MEIA_RACHA = 0.34
const FUNDO_DA_RACHA = 0.36
/** O sulco da costela: por onde passa (frações do comprimento), a que altura (meias larguras), a meia largura e o fundo. */
const CAMINHO_DO_SULCO = [0.2, 0.35, 0.5, 0.65, 0.8]
const LADO_DO_SULCO = -0.34
const MEIO_SULCO = 0.42
const FUNDO_DO_SULCO = 0.15
/** A altura em que o osso rente faz sombra (px) e a terra que pegou nele, quando o arranjo não diz. */
const ALTO = 3.2
const SUJO = 0.35

function pousado(c: ContextoDoCarimbo, p: Posto): OssoNaCena {
  const [x, y] = girar(c.giro, p.em[0], p.em[1])
  return p.feitio.por({ x, y, rumo: c.giro + p.rumo * GRAU, espelhado: p.espelhado })
}

function porOsso(c: ContextoDoCarimbo, cena: Cena, p: Posto, i: number): void {
  const o = pousado(c, p)
  const riscos: Risco[] = []
  if (p.racha !== undefined) {
    const [de, ate, v] = p.racha
    riscos.push({ pontos: DEGRAUS_DA_RACHA.map(([t, desvio]) => o.ponto(de + (ate - de) * t, v + desvio)), meia: MEIA_RACHA, fundo: FUNDO_DA_RACHA })
  }
  if (p.feitio.sulco) riscos.push({ pontos: CAMINHO_DO_SULCO.map((t) => o.ponto(t, LADO_DO_SULCO)), meia: MEIO_SULCO, fundo: FUNDO_DO_SULCO })
  porVolume(c, cena, o, OSSO, p.alto ?? ALTO, { sujo: p.sujo ?? SUJO, riscos }, { semente: 1 + i * 5, ...p.opcoes })
  for (const tutano of o.tutanos) cena.partes.push(c.peca(tutano, { classe: 'liso', rgb: OCO }, { bisel: 0, contorno: 0, suave: 0.35, semente: 2 + i * 5 }))
}

/** Um carimbo de ossos: `arranjo` diz os do desenho `i` (de 0 a 7). */
function deOssos(id: string, nome: string, casas: number, arranjo: (i: number) => readonly Posto[]): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = PISO_DO_OSSO
    arranjo(c.semente % DESENHOS).forEach((p, i) => porOsso(c, cena, p, i))
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- os que se espalham ----------

const TENTATIVAS = 320
/** O menor vão entre dois ossos (px) e quanto a mais o sorteio pede; o a mais encolhe a cada tentativa: o último sempre acha um canto. */
const VAO = 1.4
const VAO_A_MAIS = 2.2
/** Quanto um lugar achado mais tarde (com vão menor) tem de ser melhor para valer a troca (px por tentativa). */
const ENCOLHE = 0.01

/** Deita os ossos um a um: o primeiro no meio, os outros em volta, cada um a uma distância dele e sem encostar em nenhum. */
function espalhar(feitios: readonly Feitio[], semente: number, limite: number): Posto[] {
  const deitados: { readonly posto: Posto; readonly bolas: readonly Bola[] }[] = []
  feitios.forEach((f, i) => {
    const s = (k: number): number => hash(i, k, semente)
    const alvo = i === 0 ? limite * 0.16 : limite * (0.4 + 0.34 * s(5))
    const rumoDele = s(8) * 360
    const espelhado = s(9) < 0.5
    const solto = f.por({ x: 0, y: 0, rumo: 0, espelhado })
    const bolas = f.bolas.map(([ao, de, r]): Bola => [...solto.ponto(ao, de), r])
    let melhor: (typeof deitados)[number] | undefined
    let menor = Infinity
    for (let t = 0; t < TENTATIVAS; t += 1) {
      const n = t + i * TENTATIVAS
      const vao = VAO + VAO_A_MAIS * s(6) * (1 - t / TENTATIVAS)
      const rumo = rumoDele + (hash(n, 1, semente) - 0.5) * 110
      const quina = hash(n, 2, semente) * VOLTA
      const dist = hash(n, 3, semente) * limite * 0.85
      const em: Ponto = [Math.cos(quina) * dist, Math.sin(quina) * dist]
      const nota = Math.abs(dist - alvo)
      if (nota >= menor - ENCOLHE * t) continue
      const noChao = bolas.map(([bx, by, r]): Bola => {
        const [x, y] = girar(rumo * GRAU, bx, by)
        return [x + em[0], y + em[1], r]
      })
      if (noChao.some(([x, y, r]) => Math.hypot(x, y) + r > limite)) continue
      if (deitados.some((d) => d.bolas.some(([ax, ay, ar]) => noChao.some(([x, y, r]) => Math.hypot(ax - x, ay - y) < ar + r + vao)))) continue
      menor = nota
      melhor = { posto: { feitio: f, em, rumo, espelhado, sujo: 0.15 + 0.5 * s(7), alto: 2.3 }, bolas: noChao }
    }
    if (melhor !== undefined) deitados.push(melhor)
  })
  return deitados.map((d) => d.posto)
}

const miudo = {
  comprido: comprido(25, 1.55, 0.04, nos(1.75), nos(1.55)),
  bola: comprido(23, 1.65, -0.05, bola(1.65), nos(1.6)),
  canela: comprido(24, 1.5, 0.02, prato(1.95), cabo(1.45)),
  partido: comprido(16, 1.6, 0.03, bola(1.6), partida),
  curto: comprido(14, 1.6, 0.02, nos(1.5), cabo(1.35)),
  dedo: comprido(9, 1.5, 0, prato(1.35), cabo(1.15)),
  lasca: comprido(9, 1.25, 0.04, partida, virada(partida)),
  costela: arco(9.5, 2, 0.1, 1.5),
}

/** Onde os ossos podem cair, a partir do meio do carimbo (px). */
const LIMITE = 22

const TRIO: readonly (readonly Feitio[])[] = [
  [miudo.comprido, miudo.partido, miudo.dedo],
  [miudo.bola, miudo.costela, miudo.curto],
  [miudo.canela, miudo.curto, miudo.lasca],
  [miudo.comprido, miudo.bola, miudo.lasca],
  [miudo.bola, miudo.dedo, miudo.partido],
  [miudo.canela, miudo.costela, miudo.dedo],
  [miudo.comprido, miudo.curto, miudo.partido],
  [miudo.bola, miudo.canela, miudo.dedo],
]

const PUNHADO: readonly (readonly Feitio[])[] = [
  [miudo.comprido, miudo.partido, miudo.curto, miudo.dedo, miudo.lasca],
  [miudo.bola, miudo.costela, miudo.curto, miudo.dedo, miudo.lasca],
  [miudo.canela, miudo.curto, miudo.partido, miudo.dedo, miudo.dedo],
  [miudo.comprido, miudo.costela, miudo.dedo, miudo.lasca, miudo.dedo],
  [miudo.bola, miudo.partido, miudo.curto, miudo.lasca, miudo.dedo],
  [miudo.canela, miudo.costela, miudo.curto, miudo.dedo, miudo.lasca],
  [miudo.comprido, miudo.curto, miudo.partido, miudo.lasca, miudo.dedo],
  [miudo.bola, miudo.partido, miudo.costela, miudo.dedo, miudo.dedo],
]

// ---------- os arranjos ----------

/** O osso de cima cai no de baixo: a sombra dele entre os dois. */
const POR_CIMA = { alto: 6, opcoes: { projeta: { dist: 2.2, forca: 0.36, suave: 1 } } } as const
const RUMO = -28
const NO_MEIO: Ponto = [0, 0]

const UM: readonly (readonly Posto[])[] = [
  [{ feitio: osso.femur, em: NO_MEIO, rumo: RUMO }],
  [{ feitio: osso.canela, em: NO_MEIO, rumo: RUMO, racha: [0.3, 0.8, -0.2] }],
  [{ feitio: osso.bracoPartido, em: NO_MEIO, rumo: RUMO, sujo: 0.5 }],
  [{ feitio: osso.antebraco, em: NO_MEIO, rumo: RUMO }],
  [{ feitio: osso.femurCurvo, em: NO_MEIO, rumo: RUMO, sujo: 0.6 }],
  [{ feitio: osso.curto, em: NO_MEIO, rumo: RUMO, racha: [0.05, 0.55, 0.25] }],
  [{ feitio: osso.canelaPartida, em: NO_MEIO, rumo: RUMO }],
  [{ feitio: osso.fino, em: NO_MEIO, rumo: RUMO, sujo: 0.2 }],
]

const EM_X: readonly (readonly Posto[])[] = [
  [{ feitio: osso.canela, em: [0.5, 1], rumo: 38, sujo: 0.5 }, { feitio: osso.femur, em: [-0.5, -0.5], rumo: -40, ...POR_CIMA }],
  [{ feitio: osso.femurCurvo, em: [2, 0], rumo: 62 }, { feitio: osso.canela, em: [0, 1], rumo: -22, ...POR_CIMA }],
  [{ feitio: osso.femur, em: NO_MEIO, rumo: 20 }, { feitio: osso.antebraco, em: [-1, 0], rumo: 116, ...POR_CIMA }],
  [{ feitio: osso.bracoPartido, em: [1, -1], rumo: 48, sujo: 0.6 }, { feitio: osso.femur, em: NO_MEIO, rumo: -48, ...POR_CIMA }],
  [{ feitio: osso.fino, em: [0, 1], rumo: -52 }, { feitio: osso.femurCurvo, em: NO_MEIO, rumo: 30, ...POR_CIMA }],
  [{ feitio: osso.canela, em: [-2, 0], rumo: 80, sujo: 0.2 }, { feitio: osso.canelaPartida, em: [1, 0], rumo: 5, ...POR_CIMA }],
  [{ feitio: osso.curto, em: NO_MEIO, rumo: 44, sujo: 0.5 }, { feitio: osso.canela, em: NO_MEIO, rumo: -44, ...POR_CIMA }],
  [{ feitio: osso.femur, em: [0, 2], rumo: -14, sujo: 0.5 }, { feitio: osso.fino, em: NO_MEIO, rumo: 58, ...POR_CIMA }],
]

const CURVA: readonly (readonly Posto[])[] = [
  [{ feitio: arco(14.5, 2.4, 0.1, 2.5), em: NO_MEIO, rumo: -60 }],
  [{ feitio: arco(13.5, 2.7, 0.14, 2.3), em: NO_MEIO, rumo: -60, espelhado: true, sujo: 0.5 }],
  [{ feitio: arco(16, 1.7, 0.08, 2.6, true), em: NO_MEIO, rumo: -60 }],
  [{ feitio: arco(12.5, 3, 0.16, 2.3), em: NO_MEIO, rumo: -60, sujo: 0.2 }],
  [{ feitio: arco(17, 1.9, 0.06, 2.7), em: NO_MEIO, rumo: -60, espelhado: true }],
  [{ feitio: arco(14, 2.2, 0.18, 2.4, true), em: NO_MEIO, rumo: -60, espelhado: true, sujo: 0.6 }],
  [{ feitio: arco(15, 2.1, 0.12, 2.6), em: NO_MEIO, rumo: -60, sujo: 0.5 }],
  [{ feitio: arco(13, 2.9, 0.1, 2.2), em: NO_MEIO, rumo: -60, espelhado: true, sujo: 0.3 }],
]

// ---------- a terra que cobre ----------

const TERRA: readonly [Rgb, Rgb, Rgb] = [rgb('#7b654b'), rgb('#957c5b'), rgb('#ad9671')]

/** A terra revirada: o meio (px), o rumo do osso, os raios ao longo e de través dele e a altura (px). */
interface Monte {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly ao: number
  readonly de: number
  readonly alto: number
}

/** Quanto do calombo do osso ainda aparece na terra que passa por cima dele. */
const DOBRA = 0.5
/** Em quantos px de altura a terra some no chão: rente e de beira larga; com beira dura ela lia como um bolo posto no chão. */
const BEIRA = 4.2
/** Os torrões: quantos, o menor raio e quanto o maior passa dele (px). */
const TORROES = 11
const TORRAO_MENOR = 0.5
const TORRAO_A_MAIS = 1.1

/**
 * A terra tem altura, como o osso: onde a dela passa da dele, ela cobre; onde não passa, o osso sai para fora. Uma camada por
 * baixo do osso, que recebe a sombra dele, e outra só onde ela o cobre.
 */
function porEnterrado(c: ContextoDoCarimbo, cena: Cena, p: Posto, m: Monte, semente: number): void {
  const co = Math.cos(m.rumo)
  const si = Math.sin(m.rumo)
  const o = pousado(c, p)
  const monte = (x: number, y: number): number => {
    const u = ((x - m.x) * co + (y - m.y) * si) / m.ao
    const v = ((y - m.y) * co - (x - m.x) * si) / m.de
    return m.alto * (1 - u * u - v * v) + ruido(x * 0.13 + semente, y * 0.13 - semente) * 6 + ruido(x * 0.34 - semente, y * 0.34 + semente) * 2
  }
  const torrada = (x: number, y: number): number => ruido(x * 0.3 + semente, y * 0.3 - semente) * 2.2 + ruido(x * 0.75 - semente, y * 0.75 + semente) * 0.9
  const textura = (porCima: boolean): Textura => (_u, _v, x, y, _p, s) => {
    const doOsso = o.z(x, y)
    const altura = (px: number, py: number): number => torrada(px, py) + (porCima ? DOBRA * Math.max(0, o.z(px, py)) : 0)
    const a = altura(x, y)
    const grao = ruido(x * 1.1 + semente, y * 1.1)
    const daTerra = monte(x, y)
    const cobre = limitar01((daTerra - Math.max(0, doOsso)) / 0.8 + 0.4)
    const luz = luzDaInclinacao((altura(x + 0.4, y) - a) / 0.4, (altura(x, y + 0.4) - a) / 0.4)
    // Onde a terra encosta no osso ela escurece: é o que separa os dois.
    const t = limitar01(0.56 + luz * 0.8 + grao * 0.26 - (porCima ? 0.35 * (1 - cobre) : 0))
    const cor = t < 0.5 ? misturar(TERRA[0], TERRA[1], t * 2) : misturar(TERRA[1], TERRA[2], t * 2 - 1)
    for (let i = 0; i < 3; i += 1) s[i] = cor[i]
    s[5] = porCima ? cobre * limitar01(doOsso / 0.5 + 1) : limitar01((daTerra + grao * 3) / BEIRA)
  }
  const forma = elipseGirada(m.x, m.y, m.ao * 1.5, m.de * 1.4, m.rumo)
  const camada = (porCima: boolean): void => {
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: TERRA[1] }, { bisel: 0, contorno: 0, textura: textura(porCima), semente }))
  }
  camada(false)
  porOsso(c, cena, { ...p, alto: 2, opcoes: { projeta: { dist: 1.7, forca: 0.32, suave: 0.9 } } }, 0)
  camada(true)
  for (let i = 0; i < TORROES; i += 1) {
    const a = hash(i, 1, semente) * VOLTA
    const d = 0.3 + 0.95 * hash(i, 2, semente)
    const r = TORRAO_MENOR + TORRAO_A_MAIS * hash(i, 3, semente) ** 2
    const [u, v] = [Math.cos(a) * m.ao * d, Math.sin(a) * m.de * d]
    const torrao = elipseGirada(m.x + u * co - v * si, m.y + u * si + v * co, r * (1.1 + 0.4 * hash(i, 4, semente)), r, a)
    cena.partes.push(c.peca(torrao, { classe: 'liso', rgb: TERRA[1] }, { bisel: r * 0.45, contorno: 0.06, projeta: { dist: 0.6, forca: 0.22, suave: 0.4 }, semente: semente + i }))
    cena.sombras.push(contato(torrao, 0.16))
  }
}

/**
 * O osso e onde a terra o cobre (a fração do comprimento, os raios ao longo e de través dele e a altura do monte, em px). A
 * terra passa atravessada e as duas pontas aparecem: com o monte redondo tapando uma ponta, o conjunto lia como martelo.
 */
const ENTERRADOS: readonly { readonly posto: Posto; readonly em: number; readonly ao: number; readonly de: number; readonly alto: number }[] = [
  { posto: { feitio: osso.femur, em: [0, 0], rumo: -20, sujo: 0.8 }, em: 0.32, ao: 8, de: 16, alto: 5 },
  { posto: { feitio: osso.canela, em: [0, 0], rumo: 24, sujo: 0.7 }, em: 0.68, ao: 7.5, de: 16.5, alto: 4.8 },
  { posto: { feitio: osso.femurCurvo, em: [0, 0], rumo: -8, sujo: 0.8 }, em: 0.48, ao: 8.5, de: 14.5, alto: 4.6 },
  { posto: { feitio: osso.bracoPartido, em: [2, 0], rumo: 12, sujo: 0.9 }, em: 0.12, ao: 9, de: 16, alto: 5.2 },
  { posto: { feitio: arco(14.5, 2.4, 0.1, 2.5), em: [0, -2], rumo: 70, sujo: 0.8 }, em: 0.7, ao: 7.5, de: 14, alto: 4.2 },
  { posto: { feitio: osso.curto, em: [1, 0], rumo: -34, sujo: 0.7 }, em: 0.26, ao: 7, de: 15.5, alto: 5 },
  { posto: { feitio: osso.antebraco, em: [0, 0], rumo: 16, sujo: 0.8 }, em: 0.62, ao: 8, de: 14, alto: 4.4 },
  { posto: { feitio: osso.femurCurvo, em: [0, 0], rumo: 34, sujo: 0.9 }, em: 0.72, ao: 8.5, de: 15, alto: 5 },
]

function montarEnterrado(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO_DO_OSSO
  const e = ENTERRADOS[c.semente % DESENHOS]
  const [x, y] = pousado(c, e.posto).ponto(e.em, 0)
  porEnterrado(c, cena, e.posto, { x, y, rumo: c.giro + e.posto.rumo * GRAU, ao: e.ao, de: e.de, alto: e.alto }, 40 + c.semente * 13)
}

export const carimbo = deOssos('osso-avulso', 'Osso solto', 0.65, (i) => UM[i])
export const emX = deOssos('osso-avulso-em-x', 'Dois ossos cruzados', 0.7, (i) => EM_X[i])
export const trio = deOssos('osso-avulso-trio', 'Três ossos soltos', 0.8, (i) => espalhar(TRIO[i], 31 + i * 17, LIMITE))
export const punhado = deOssos('osso-avulso-punhado', 'Punhado de ossos', 0.8, (i) => espalhar(PUNHADO[i], 57 + i * 23, LIMITE))
export const curva = deOssos('osso-avulso-costela', 'Costela solta', 0.65, (i) => CURVA[i])
export const enterrado = carimboPintado({ id: 'osso-avulso-enterrado', nome: 'Osso meio enterrado', casas: 0.9, altura: 0, sombra: 'nenhuma', montar: montarEnterrado })

export const paleta: readonly Rgb[] = [...OSSO.tons, OSSO.mancha, OCO, ...TERRA]

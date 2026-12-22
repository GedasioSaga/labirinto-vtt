/**
 * PONTE DE PEDRA LARGA (22/12/2026, item 16 do goal, família "Pontes de pedra e de tábua"): a ponte da estrada, por onde
 * passa carroça, vista de cima. O piso é o da rua, de lajota torta; de cada lado corre uma mureta baixa de blocos grossos,
 * de canto comido e beira clara; a cada duas casas um contraforte quadrado sai para a água, um degrau abaixo; e nas pontas
 * o piso acaba pedra por pedra, com um bloco da mureta avançando no caminho.
 *
 * A 25% de zoom sobram as duas linhas claras das muretas, com os dentes dos contrafortes para fora, e o miolo mais escuro
 * entre elas: é o que a separa de um trecho de rua e da ponte sobre pilares (`ponteSobrePilares.ts`), toda reta e lisa.
 *
 * O piso, cada mureta e cada andar de contraforte são um MOSAICO (`apoioDasPontes.ts`): uma peça só, com a pedra medida
 * uma vez. Com uma peça por pedra a ponte passava do tempo de assar.
 *
 * A ponte corre no lado maior da pegada. Esticada, ganha pedra e contraforte, nunca pedra esticada; a mureta tem sempre
 * 0,4 casa. Material: `pedra` (granito, arenito, ardósia). Lê `c.giro` (a luz) e `c.variante` (o jeito que sai do id: duas
 * pontes emendadas não repetem as pedras). As outras versões estão em `versoes/ponteDePedraLargaVersoes.ts`.
 */
import { hash, misturar, passoSuave, type Rgb } from '../../ruido'
import { caixa, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { liso, tingir, type Risco } from './apoioDosLivrosEPapeis'
import { doJeito, porNeve } from './apoioDoCais'
import { tonsDaRuina } from './apoioDaRuinaDePedra'
import { ESCURO_DO_FRIO } from './caixoteNevado'
import type { TonsDaPedra } from './pedraPartida'
import { aparado, blocoEm, cordaoDeNeve, faixa, meioDaPedra, mosaico, partirAoMeio, pintarPedras, ponteDaPegada, repartir, vezes, type Calcamento, type OpcoesDoMosaico, type Pedra, type Ponte } from './apoioDasPontes'

/** O que muda de uma versão para a outra. Sem nada: o piso de lajota torta, a ponte inteira. */
export interface DesenhoDaPonteDePedra {
  readonly piso?: 'lajota' | 'pedrinha'
  readonly pilaretes?: boolean
  readonly quebrada?: boolean
  readonly neve?: boolean
}

// ---------- as medidas (px do protótipo, na largura de fábrica) ----------

/** A meia largura de fábrica (3 casas): mais estreita, a mureta e o contraforte encolhem junto, para sobrar caminho. */
const MEIA_DE_FABRICA = 84
const MURETA = 22.4
/** Quanto o contraforte sai da mureta, e quanto o degrau de baixo dele sai a mais. */
const SAIDA = 12.5
const DEGRAU = 5
/** De quanto em quanto tem contraforte (2 casas) e a meia largura dele. */
const VAO_DOS_CONTRAFORTES = 112
const MEIO_CONTRAFORTE = 15.5
/** Quanto o contraforte entra por baixo do piso da ponte quebrada: ele aparece no rombo. Na inteira, só até a mureta. */
const RAIZ = 40
/** A altura do piso e a da mureta até a água, em casas. */
const ALTURA_DO_PISO = 0.42
const ALTURA_DA_MURETA = 0.6
/** Nas pontas a ponte encosta na margem: a sombra dela some este tanto antes (px). */
const ENCOSTA = 13

/** A neve fina que ficou em cima das lajotas e, meio suja, nas juntas. */
const NEVE_FINA: Rgb = [0xdd, 0xe4, 0xea]
/** O escuro em que a pedra na sombra é levantada. */
const ESCURO_DA_PEDRA: Rgb = [0x45, 0x43, 0x40]

interface Medidas {
  readonly k: number
  readonly ida: number
  /** A beira de fora e a de dentro da mureta, a partir do eixo. */
  readonly fora: number
  readonly dentro: number
  readonly contrafortes: readonly number[]
}

function medir(P: Ponte): Medidas {
  const k = Math.min(1, P.meia / MEIA_DE_FABRICA)
  const fora = P.meia - SAIDA * k
  const n = Math.max(1, Math.round((P.ida * 2) / VAO_DOS_CONTRAFORTES))
  return { k, ida: P.ida, fora, dentro: fora - MURETA * k, contrafortes: Array.from({ length: n }, (_, i) => -P.ida + ((i + 0.5) * P.ida * 2) / n) }
}

/** A caixa entre dois pontos do comprido e duas distâncias do eixo, de um lado da ponte. */
const doLado = (lado: -1 | 1, a0: number, a1: number, b0: number, b1: number, raio = 2): Forma => caixa(a0, Math.min(lado * b0, lado * b1), a1, Math.max(lado * b0, lado * b1), raio)

// ---------- o rombo (a versão quebrada) ----------

/** O rombo do lado de baixo: onde fica o meio dele (fração da meia ida), a meia boca e quanto ele come do piso (px). */
const ROMBO = { onde: 0.2, meia: 64, fundo: 46 } as const

interface Rombo {
  readonly meio: number
  readonly boca: number
  /** Até onde o piso chega, de través, em cada ponto do comprido; fora da boca, sem limite. */
  ate(a: number): number
}

function abrirRombo(m: Medidas, sem: number): Rombo {
  const meio = m.ida * ROMBO.onde
  const boca = Math.min(ROMBO.meia, m.ida * 0.42)
  return {
    meio,
    boca,
    ate(a) {
      const t = Math.abs(a - meio) / boca
      return t >= 1 ? Infinity : m.dentro + 5 - ROMBO.fundo * m.k * (1 - t ** 2.6) + 9 * ruido(a * 0.07 + sem, 4.4)
    },
  }
}

// ---------- o piso ----------

const areaDaPedra = (p: readonly Ponto[]): number => Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) / 2

/** A pedra da ponta acaba onde quer: cada uma com o recuo e o viés dela. */
function naPonta(p: readonly Ponto[], ida: number, sem: number, recuo: number): Ponto[] {
  let saida = [...p]
  for (const lado of [-1, 1]) {
    if (Math.max(...p.map((q) => q[0] * lado)) < ida - 2) continue
    const vies = (hash(1, sem, 5201) - 0.5) * 0.22
    const [nx, ny] = [lado * Math.cos(vies), Math.sin(vies)]
    const [, meio] = meioDaPedra(p)
    saida = aparado(aparado(saida, nx, ny, nx * lado * (ida - 1 - recuo * hash(2, sem, 5201)) + ny * meio), lado, 0, ida - 3.4)
  }
  return saida
}

/** A malha de partida da lajota e da pedrinha (px por pedra), e a pedra menor que isto (px²) que some da ponta. */
const LAJOTA: Ponto = [36, 30]
const PEDRINHA: Ponto = [11.6, 10.6]
const CACO = { lajota: 150, pedrinha: 34 } as const
/** Daqui para cima (px²) a lajota se parte em duas; daqui para baixo, nunca. */
const LAJOTA_GRANDE = 1020
const LAJOTA_PEQUENA = 560

function pedrasDoPiso(m: Medidas, piso: 'lajota' | 'pedrinha', sem: number, rombo: Rombo | null): Pedra[] {
  const lajota = piso === 'lajota'
  const debaixo = m.dentro + 5
  const inteiras = repartir([-m.ida, -debaixo, m.ida, debaixo], lajota ? LAJOTA : PEDRINHA, lajota ? 0.8 : 0.62, sem)
  const partidas = lajota ? inteiras.flatMap((p, i) => (areaDaPedra(p) > LAJOTA_GRANDE || (areaDaPedra(p) > LAJOTA_PEQUENA && hash(i, sem, 5202) < 0.42) ? partirAoMeio(p, sem + i * 3) : [p])) : inteiras
  return partidas.flatMap((p, i): Pedra[] => {
    const pontos = naPonta(p, m.ida, sem + i, lajota ? 11 : 9)
    if (pontos.length < 3 || areaDaPedra(pontos) < CACO[piso]) return []
    const [a, b] = meioDaPedra(pontos)
    if (rombo !== null && b > rombo.ate(a)) return []
    // Quase todas perto do meio, uma ou outra clara ou escura: no sorteio reto o piso virava confete.
    const sorte = hash(i, sem, 5203) * 2 - 1
    return [{ pontos, canto: lajota ? 2.4 : 3, tom: sorte * Math.abs(sorte) * (lajota ? 0.42 : 0.4), quente: (hash(i, sem, 5204) - 0.45) * 0.09 }]
  })
}

/** De quanto em quanto a ponta do piso é medida, de través (px), e quanto o leito para antes dela. */
const FIADA = 2
const LEITO_ANTES = 3

/** Onde o piso acaba numa das pontas, em cada ponto de través (px do meio da ponte, menos um nada): até ali vai o leito. */
function fimDoPiso(pedras: readonly Pedra[], m: Medidas, lado: -1 | 1): (b: number) => number {
  const n = Math.ceil((m.dentro * 2 + 12) / FIADA)
  const b0 = -m.dentro - 6
  const acaba = new Float32Array(n + 1).fill(m.ida - 24)
  for (const { pontos } of pedras) {
    if (Math.max(...pontos.map((p) => p[0] * lado)) < m.ida - 30) continue
    pontos.forEach(([ax, ay], i) => {
      const [bx, by] = pontos[(i + 1) % pontos.length]
      const [de, ate] = [Math.max(0, Math.ceil((Math.min(ay, by) - b0) / FIADA)), Math.min(n, Math.floor((Math.max(ay, by) - b0) / FIADA))]
      for (let j = de; j <= ate; j += 1) acaba[j] = Math.max(acaba[j], lado * (ax + ((bx - ax) * (b0 + j * FIADA - ay)) / (by - ay || 1)))
    })
  }
  return (b) => {
    const j = Math.max(1, Math.min(n - 1, Math.round((b - b0) / FIADA)))
    return Math.min(acaba[j - 1], acaba[j], acaba[j + 1]) - LEITO_ANTES
  }
}

/** O leito onde as pedras assentam: sem ele a água aparecia no encontro de três juntas. Para antes da ponta do piso e do rombo. */
function leitoDoPiso(pedras: readonly Pedra[], m: Medidas, rombo: Rombo | null): Forma {
  const beira = m.dentro + 4
  const f = faixa(-m.ida, m.ida, () => -beira, (a) => (rombo === null ? beira : Math.min(beira, rombo.ate(a) - 18 * m.k)), 4)
  const [antes, depois] = [fimDoPiso(pedras, m, -1), fimDoPiso(pedras, m, 1)]
  return { b: f.b, d: (a, b) => Math.max(f.d(a, b), a < 0 ? -a - antes(b) : a - depois(b)) }
}

/** O tom do piso por lugar: claro no meio, onde se passa, e escuro no pé da mureta. */
function tomDoPiso(m: Medidas, rombo: Rombo | null): (a: number, b: number) => number {
  return (a, b) => {
    const longe = b < 0 ? -b : b
    const gasto = 0.17 * (1 - (longe / m.dentro) ** 2)
    const daMureta = m.dentro - longe
    if (daMureta > 11 || (b > 0 && rombo !== null && rombo.ate(a) !== Infinity)) return gasto
    const perto = 1 - daMureta / 11
    return gasto - 0.55 * perto * perto - (daMureta < 2.6 ? 0.9 : 0)
  }
}

// ---------- a mureta ----------

/** Os blocos vão de um a outro destes comprimentos (px). */
const BLOCO: Ponto = [17, 44]

/** A fiada de um lado: blocos de comprimentos sorteados, com a junta enviesada e as duas beiras desencontradas. */
function blocosDaMureta(m: Medidas, lado: -1 | 1, sem: number, rombo: Rombo | null): Pedra[] {
  const fim = m.ida - 2
  const cortes = [-fim]
  while (cortes[cortes.length - 1] < fim) {
    const i = cortes.length
    const falta = fim - cortes[i - 1]
    const l = (BLOCO[0] + (BLOCO[1] - BLOCO[0]) * hash(i, sem, 5211)) * Math.max(0.7, m.k)
    cortes.push(falta < l + BLOCO[0] ? fim : cortes[i - 1] + l)
  }
  const vies = cortes.map((_, i) => (i === 0 || i === cortes.length - 1 ? 0 : (hash(i, sem, 5212) - 0.5) * 6))
  const noRombo = (a: number): boolean => lado === 1 && rombo !== null && rombo.ate(a) !== Infinity
  const caiu = (i: number): boolean => noRombo(cortes[i]) || noRombo(cortes[i + 1]) || noRombo((cortes[i] + cortes[i + 1]) / 2)
  return cortes.slice(1).flatMap((ate, i): Pedra[] => {
    if (caiu(i)) return []
    const de = cortes[i]
    const naBeira = i === 0 || i === cortes.length - 2
    // Um ou outro bloco da ponta avança no caminho; os que ficaram na beira do rombo pendem para ele.
    const avanca = naBeira && hash(i, sem, 5213) < 0.62 ? 3 + 4 * hash(i, sem, 5214) : 0
    const pende = !naBeira && caiu(i + 1) ? 3.4 : !naBeira && caiu(i - 1) ? -3.4 : 0
    const torto = (k: number): number => (hash(i * 4 + k, sem, 5215) - 0.5) * 2.6
    const [d, f] = [m.dentro - avanca, m.fora - avanca * 0.5]
    return [{
      pontos: [[de - vies[i], lado * (d + torto(0) - pende)], [ate - vies[i + 1], lado * (d + torto(1) + pende)], [ate + vies[i + 1], lado * (f + torto(2) + pende)], [de + vies[i], lado * (f + torto(3) - pende)]],
      canto: 2.6 + 1.6 * hash(i, sem, 5216),
      tom: (hash(i, sem, 5217) - 0.5) * 0.5,
      quente: (hash(i, sem, 5218) - 0.45) * 0.09,
    }]
  })
}

/** De onde até onde vai cada trecho seguido de blocos. */
function trechosDaFiada(blocos: readonly Pedra[]): Ponto[] {
  const saida: [number, number][] = []
  for (const { pontos } of blocos) {
    const [de, ate] = [Math.min(...pontos.map((p) => p[0])), Math.max(...pontos.map((p) => p[0]))]
    const ultimo = saida[saida.length - 1]
    if (ultimo !== undefined && de - ultimo[1] < 7) ultimo[1] = ate
    else saida.push([de, ate])
  }
  return saida
}

// ---------- o que vai na cena ----------

interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly P: Ponte
  readonly m: Medidas
  readonly tons: TonsDaPedra
  readonly junta: Rgb
  readonly comNeve: boolean
}

/** Põe um mosaico na cena com o calçamento dele. `sombra`: quanto ele passa do que está embaixo (px). */
function porPedras(o: Obra, pedras: readonly Pedra[], grade: Omit<OpcoesDoMosaico, 'sem'>, q: Omit<Calcamento, 'tons' | 'junta'> & { readonly junta?: Rgb }, sombra?: number): Forma {
  const desenho = mosaico(pedras, o.P.luz, { ...grade, sem: q.sem })
  o.P.por(desenho.forma, liso(o.tons[1]), { bisel: 0, contorno: 0, projeta: sombra === undefined ? undefined : { dist: sombra, forca: 0.42, suave: 1.5 } }, pintarPedras(desenho, { junta: o.junta, ...q, musgo: o.comNeve ? 0 : q.musgo, tons: o.tons }))
  return desenho.forma
}

/** A neve fina: cobre mais perto das muretas (`dentro`) e some na trilha do meio. */
function neveFina(dentro: number, sem: number): Risco {
  return (a, b, s) => {
    const perto = (b < 0 ? -b : b) / dentro
    const pega = ruido(a * 0.06 + sem, b * 0.08) + 0.5 * ruido(a * 0.2, b * 0.22 + sem) + 0.75 * perto * perto * perto - 0.42
    tingir(s, NEVE_FINA, 0.8 * passoSuave(0, 0.24, pega))
  }
}

/** Os contrafortes: o corpo em três blocos, um atrás do outro, e o degrau que sai por baixo dele. */
function porContrafortes(o: Obra, raiz: number, sem: number): void {
  const { m, P, c } = o
  const [d, f, meio] = [m.dentro - raiz * m.k, P.meia - 1.2, MEIO_CONTRAFORTE * m.k]
  const fim = f - DEGRAU * m.k
  const riscos = o.comNeve ? [neveFina(P.meia * 1.25, sem)] : undefined
  m.contrafortes.forEach((a, i) => {
    for (const lado of [-1, 1] as const) {
      const n = i * 8 + (lado + 1) * 2
      const degrau: Pedra = { pontos: blocoEm(a, (lado * (d + f)) / 2, meio + 4.6 * m.k, (f - d) / 2, 0, sem + n, 0.8), canto: 3, tom: (hash(n, sem, 5221) - 0.5) * 0.3 }
      const corpo = (raiz > 0 ? ([[0, 0.3], [0.3, 0.63], [0.63, 1]] as const) : ([[0, 1]] as const)).map(([de, ate], j): Pedra => {
        const [b0, b1] = [d + (fim - d) * de, d + (fim - d) * ate]
        return { pontos: blocoEm(a, (lado * (b0 + b1)) / 2, meio, (b1 - b0) / 2, 0, sem + n + 40 + j, 1.1), canto: 2.8, tom: (hash(n + j, sem, 5222) - 0.5) * 0.5, quente: (hash(n + j, sem, 5223) - 0.4) * 0.08 }
      })
      // Um mosaico por contraforte: com os seis num só, a caixa dele era a ponte inteira e a conta corria nela toda.
      porPedras(o, [degrau], { meiaJunta: 0.3, passo: 1.2 }, { tom: -0.62, chanfro: 2.4, relevo: 0.8, musgo: 0.7, riscos, sem: sem + n })
      porPedras(o, corpo, { meiaJunta: 0.7, passo: 1.2 }, { tom: -0.16, chanfro: 2.6, relevo: 0.9, musgo: 0.3, riscos, sem: sem + n + 1 }, 2.6)
      const pe = doLado(lado, a - meio - 4 * m.k, a + meio + 4 * m.k, d, f)
      P.sombra(contato(pe))
      P.sombra({ forma: pe, z: c.g * 0.24, solta: true, forca: 0.34 })
      if (!o.comNeve) continue
      const s = sem + n + 60
      const cheio = 0.7 + 0.3 * hash(n, sem, 5224)
      porNeve(c, o.cena, P.virada(cordaoDeNeve(a - meio * cheio, a + meio * (1.55 - cheio), () => lado * (m.fora + 5.6 * m.k), 5.4 * m.k, s)), s, 1.8)
    }
  })
}

/** Os pilaretes em cima da mureta, um em cada contraforte: a base quadrada e a tampa em quatro águas. */
function porPilaretes(o: Obra, sem: number): void {
  const { m } = o
  for (const lado of [-1, 1] as const) {
    const b = (lado * (m.dentro + m.fora)) / 2
    const feitos = (meio: number, k: number, canto: number): Pedra[] => m.contrafortes.map((a, i) => ({ pontos: blocoEm(a, b, meio * m.k, meio * m.k, (hash(i, sem + lado, 5231) - 0.5) * 0.07, sem + i + k, 0.6), canto, tom: (hash(i, sem + lado, 5232) - 0.5) * 0.24 }))
    porPedras(o, feitos(16, 0, 2), { meiaJunta: 0 }, { tom: 0.1, chanfro: 2, relevo: 0.8, sem: sem + lado }, 8.5)
    porPedras(o, feitos(12.8, 20, 1), { meiaJunta: 0, fundura: 13 }, { tom: 0.62, chanfro: 9.4 * m.k, relevo: 0.8, sem: sem + lado + 7 }, 1.6)
  }
}

/** Um bloco da mureta solto, com a sombra dele: no piso, ou caído lá embaixo (`caido`: a sombra vai para o chão). */
function porBlocoSolto(o: Obra, a: number, b: number, meioA: number, meioB: number, ang: number, sem: number, caido: boolean): void {
  const pedra: Pedra = { pontos: blocoEm(a, b, meioA, meioB, ang, sem, 1.6), canto: 3.4, tom: (hash(1, sem, 5240) - 0.5) * 0.3 }
  const forma = porPedras(o, [pedra], { meiaJunta: 0 }, { tom: caido ? 0.06 : 0.34, chanfro: 3.6, relevo: 1, musgo: caido ? 0.3 : 0, sem }, 3.4)
  if (!caido) return
  o.P.sombra(contato(forma))
  o.P.sombra({ forma, z: o.c.g * 0.16 })
}

/** O miolo de entulho que aparece em toda a beira do rombo, um degrau abaixo do piso. */
function porMioloDoRombo(o: Obra, { meio, boca }: Rombo, doPiso: readonly Pedra[], sem: number): void {
  const { m } = o
  const ali = doPiso.filter(({ pontos }) => Math.abs(meioDaPedra(pontos)[0] - meio) < boca + 40).map(({ pontos }) => poligono(pontos))
  const miolo = repartir([meio - boca - 12, m.dentro - (ROMBO.fundo + 14) * m.k, meio + boca + 12, m.dentro + 9], [10.5, 9.2], 0.9, sem).flatMap((pontos, i): Pedra[] => {
    const [a, b] = meioDaPedra(pontos)
    const daBeira = Math.min(...ali.map((f) => f.d(a, b)))
    if (areaDaPedra(pontos) < 20 || daBeira < -4 || daBeira > 9 + 11 * ruido(a * 0.09 + sem, b * 0.09)) return []
    return [{ pontos, canto: 2.6, tom: (hash(i, sem, 5242) - 0.5) * 0.8, quente: 0.02 + 0.06 * hash(i, sem, 5243) }]
  })
  porPedras(o, miolo, { meiaJunta: 0.8, engorda: 2.6 }, { tom: -0.5, chanfro: 2, relevo: 0.8, musgo: 0.35, sem }, 5)
}

/** Um bloco solto: onde está (px do meio do rombo e da beira da mureta), os meios lados e o rumo. */
type Solto = readonly [number, number, number, number, number]
/** Os que caíram no pé do rombo e os que ficaram no piso, na beira dele. */
const CAIDOS: readonly Solto[] = [[13, 15, 13, 9.5, 0.45], [42, 3, 11, 9, -0.6], [36, 25, 9.5, 8, 0.2], [-54, 20, 8, 7, 0.9]]
const NO_PISO: readonly Solto[] = [[-27, -61, 13, 9.5, 0.5], [37, -53, 10.5, 9, -0.35]]

function porSoltos(o: Obra, { meio }: Rombo, quais: readonly Solto[], caido: boolean, sem: number): void {
  quais.forEach(([a, b, la, lb, ang], i) => porBlocoSolto(o, meio + a * o.m.k, o.m.dentro + b * o.m.k, la * o.m.k, lb * o.m.k, ang, sem + i, caido))
}

// ---------- a neve ----------

/** A neve encostada no pé da mureta, dos dois lados do piso, mais funda do lado de onde veio o vento: no meio, a trilha pisada. */
function porNeveNoPiso(o: Obra, sem: number): void {
  const { c, cena, P, m } = o
  for (const lado of [-1, 1] as const) {
    const s = sem + 3 + lado
    const cheia = (lado * P.luz[1] > 0 ? 25 : 19) * m.k
    // Em dois montes que se encontram fora do meio: num só, a beira corria reta de ponta a ponta.
    const encontro = m.ida * (0.5 * hash(0, s, 5253) - 0.25)
    for (const [i, [de, ate]] of [[-m.ida + 5, encontro + 26], [encontro - 22, m.ida - 6]].entries()) porNeve(c, cena, P.virada(cordaoDeNeve(de, ate, () => lado * (m.dentro + 2), cheia, s + i * 5)), s + i, 2.2)
  }
}

/** A neve em cima da mureta, em trechos: entre um e outro, o vento descobriu os blocos. */
function porNeveNaMureta(o: Obra, sem: number): void {
  const { c, cena, P, m } = o
  const paraALuz = P.luz[1] < 0 ? -1 : 1
  for (const lado of [-1, 1] as const) {
    const eixo = (lado * (m.dentro + m.fora)) / 2 + paraALuz * 1.8
    let de = -m.ida + 3 + 10 * hash(0, sem + lado, 5251)
    for (let i = 1; de < m.ida - 20; i += 1) {
      const ate = Math.min(m.ida - 3, de + (30 + 88 * hash(i, sem + lado, 5251)) * Math.max(0.6, m.k))
      const s = sem + i * 7 + lado
      porNeve(c, cena, P.virada(cordaoDeNeve(de, ate, () => eixo, (MURETA * m.k) / 2 - 0.4, s)), s, 2.8)
      de = ate + 7 + 17 * hash(i, sem + lado, 5252)
    }
  }
}

// ---------- a ponte ----------

export function ponteDePedra(c: ContextoDoMovel, cena: Cena, q: DesenhoDaPonteDePedra = {}): void {
  const comNeve = q.neve === true
  cena.corDoPiso = comNeve ? ESCURO_DO_FRIO : ESCURO_DA_PEDRA
  const P = ponteDaPegada(c, cena)
  const m = medir(P)
  const tons = tonsDaRuina(c.m.pedra)
  const sem = doJeito(c, 11)
  const o: Obra = { c, cena, P, m, tons, junta: vezes(tons[0], 0.68), comNeve }
  const rombo = q.quebrada === true ? abrirRombo(m, sem) : null
  const lajota = q.piso !== 'pedrinha'
  const doPiso = pedrasDoPiso(m, q.piso ?? 'lajota', sem, rombo)

  // Na pedrinha há junta em todo lugar: com a da lajota o piso inteiro escurecia.
  const junta = comNeve ? misturar(o.junta, NEVE_FINA, 0.42) : lajota ? o.junta : misturar(o.junta, tons[0], 0.5)
  porContrafortes(o, rombo === null ? 0 : RAIZ, sem + 100)
  P.por(leitoDoPiso(doPiso, m, rombo), liso(junta), { bisel: 0, contorno: 0 })
  if (rombo !== null) {
    porSoltos(o, rombo, CAIDOS, true, sem + 301)
    porMioloDoRombo(o, rombo, doPiso, sem + 310)
  }
  const piso = porPedras(o, doPiso, { meiaJunta: lajota ? 0.95 : 0.5, passo: lajota ? 1.25 : 1.15, torto: lajota ? 2 : 1.2, engorda: 1.6, macio: lajota ? 0.8 : 3 }, {
    tom: lajota ? -0.14 : 0.06,
    chanfro: lajota ? 1.5 : 2.6,
    relevo: lajota ? 0.5 : 0.8,
    quina: lajota ? 0 : 4.4,
    musgo: 0.42,
    junta,
    noLugar: tomDoPiso(m, rombo),
    riscos: comNeve ? [neveFina(m.dentro, sem + 5)] : undefined,
    sem,
  })
  if (comNeve) porNeveNoPiso(o, sem + 400)

  for (const lado of [-1, 1] as const) {
    const blocos = blocosDaMureta(m, lado, sem + 200 + lado * 17, rombo)
    const claroPorFora = m.fora - 6.4 * m.k
    const trechos = trechosDaFiada(blocos)
    for (const [de, ate] of trechos) P.por(doLado(lado, de + 3, ate - 3, m.dentro + 3, m.fora - 3), liso(o.junta), { bisel: 0, contorno: 0 })
    porPedras(o, blocos, { meiaJunta: 0.75, passo: 1.2, torto: 2, macio: 1.6 }, { tom: 0.34, chanfro: 3.6 * m.k, relevo: 0.95, quina: 1.3, musgo: 0.2, noLugar: (_a, b) => (b * lado > claroPorFora ? 0.36 : 0), sem: sem + 220 + lado }, 6.4)
    // Com o rombo a sombra vai por trecho: onde a mureta caiu não há quem a faça.
    if (rombo === null) continue
    for (const [de, ate] of trechos) P.sombra({ forma: doLado(lado, Math.max(de, -m.ida + ENCOSTA), Math.min(ate, m.ida - ENCOSTA), m.dentro, m.fora), z: c.g * ALTURA_DA_MURETA, solta: true, forca: 0.36 })
  }
  if (rombo === null) {
    P.sombra({ forma: caixa(-m.ida + ENCOSTA, -m.fora, m.ida - ENCOSTA, m.fora, 4), z: c.g * ALTURA_DA_MURETA, solta: true, forca: 0.36 })
    // O contato segue a ponta torta do piso: com uma caixa inteira, sobrava um retângulo escuro nos recortes.
    P.sombra(contato(piso))
    for (const lado of [-1, 1] as const) P.sombra(contato(doLado(lado, -m.ida + 3, m.ida - 3, m.dentro, m.fora)))
  } else {
    P.sombra({ forma: piso, z: c.g * ALTURA_DO_PISO, solta: true, forca: 0.36 })
    porSoltos(o, rombo, NO_PISO, false, sem + 320)
  }
  if (q.pilaretes === true) porPilaretes(o, sem + 500)
  if (comNeve) porNeveNaMureta(o, sem + 430)
}

export const montarPonteDePedraLarga: MontarMovel = (c, cena) => ponteDePedra(c, cena)

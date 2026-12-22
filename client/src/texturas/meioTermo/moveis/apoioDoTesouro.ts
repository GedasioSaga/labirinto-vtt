/**
 * APOIO DO TESOURO (22/12/2026, item 16, família Tesouro): o que o baú tombado, a gema e o estojo dividem: a moeda chata, o
 * monte feito delas, a altura do que se amontoa em volta da caixa, o teto do claro nos metais e o POUSO, que põe a coisa
 * montada em pé no chão do jeito que ela caiu.
 *
 * A moeda é a das moedas soltas, que o dono aprovou: disco CHATO, de um tom só, com o aro aceso do lado da luz e apagado do
 * outro. Ela não divide o código com o carimbo porque o móvel gira em quartos de volta e a luz tem de ser desfeita aqui.
 *
 * O monte não ganha volume com uma sombra por cima: cada moeda sai mais clara ou mais parda conforme a encosta em que está.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../ruido'
import { elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import type { ContextoDoMovel } from './contexto'
import { espalhar } from './tesouroDeOuro'
import { liso, luzNaCoisa } from './apoioDosLivrosEPapeis'
import type { Bloco, Ponto3 } from './apoioDosMoveisGastos'

const VOLTA = Math.PI * 2

// ---------- as cores ----------

/** Do escuro ao brilho. */
type Tons = readonly [Rgb, Rgb, Rgb, Rgb, Rgb]

const OURO_CHATO: Tons = [rgb('#77592f'), rgb('#a5813c'), rgb('#d0aa54'), rgb('#e4c677'), rgb('#f0e0b4')]
const PRATA_CHATA: Tons = [rgb('#5f625f'), rgb('#868a87'), rgb('#b0b3af'), rgb('#cfd2cd'), rgb('#e9ebe6')]
/** O escuro em que o motor levanta o pixel escuro demais: o do ouro na sombra. */
export const PISO_DO_TESOURO: Rgb = [0x5c, 0x47, 0x2e]
/** O ouro que se vê entre uma moeda e outra, no fundo do monte. */
const MASSA: MaterialDaPeca = liso([0x86, 0x69, 0x3b])

/** O canal mais forte que uma ferragem pode ter: daqui, a quina mais clara chega ao fim da régua sem estourar. */
const METAL_MAIS_CLARO = 172
/** O pálido do metal polido: a luz o clareia para cá. Só multiplicada, a cor do latão virava amarelo de placa. */
const POLIDO: Rgb = [0xec, 0xe2, 0xc8]

/** A ferragem miúda (cinta, cantoneira, tampa): a cor do metal escolhido, sem o brilho pronto do motor, que em peça de dois px estourava. */
export function ferragem(m: MaterialDaPeca): MaterialDaPeca {
  const forte = Math.max(...m.rgb)
  const cor = forte <= METAL_MAIS_CLARO ? m.rgb : misturar([0, 0, 0], m.rgb, METAL_MAIS_CLARO / forte)
  return liso(misturar(cor, misturar([0, 0, 0], POLIDO, Math.min(forte, METAL_MAIS_CLARO) / 255), 0.09))
}

/** O claro de um metal: um terço da cor dele, o resto do pálido. */
export function claroDoMetal(m: MaterialDaPeca): Rgb {
  const forte = Math.max(...m.rgb)
  return misturar(misturar([0, 0, 0], m.rgb, 218 / forte), POLIDO, 0.62)
}

/** O que o motor soma à cor por ponto de luz, e o canal a que a textura pode chegar: a quina ainda soma a luz dela. */
const SOMADA = 22
const CANAL_DA_TEXTURA = 208

/** Segura a luz da textura para o claro não virar branco estourado. */
export function conter(s: Float32Array, canal = CANAL_DA_TEXTURA): void {
  const forte = Math.max(s[0], s[1], s[2])
  const teto = (canal - forte) / (forte + SOMADA)
  if (s[3] > teto) s[3] = teto
}

/** A cor da escada em `t`, de 0 (o escuro) a 1 (o brilho). */
function daEscada(tons: Tons, t: number): Rgb {
  const k = limitar01(t) * 4
  const i = Math.min(3, Math.floor(k))
  return misturar(tons[i], tons[i + 1], k - i)
}

/** Para onde fica a luz, no desenho, em comprimento 1: a dela não gira com a peça. */
function rumoDaLuzEm(giro: number): Ponto {
  const [x, y] = luzNaCoisa(giro, 0)
  const l = Math.hypot(x, y) || 1
  return [x / l, y / l]
}

// ---------- a moeda ----------

export interface MoedaChata {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly tons: Tons
  /** Mais gasta ou mais no escuro (menos), mais nova ou na encosta da luz (mais): soma na escada. */
  readonly gasta: number
  /** 1 = deitada; menos = encostada de lado, a elipse que se vê de cima. */
  readonly achatada: number
  readonly giro: number
}

/** Da beira para dentro, em raios: o aro alto, o sulco por dentro dele e o cunho no meio. */
const ARO = 0.8
const SULCO = 0.7
const MEIO_SULCO = 0.12
const CUNHO = 0.36
/** A faixa de brilho do metal: a que distância do meio, para o lado da luz, a meia largura e o quanto clareia. */
const FAIXA = 0.3
const MEIA_FAIXA = 0.55
const LUZ_DA_FAIXA = 0.17
/** A sombra de uma moeda na de baixo. */
const NA_DE_BAIXO = { dist: 1.1, forca: 0.55, suave: 0.35 } as const
/** A moeda encostada de lado mostra a espessura: quantos px. */
const ESPESSURA = 0.55

function caraDaMoeda(m: MoedaChata, [lx, ly]: Ponto): Textura {
  const [co, si] = [Math.cos(m.giro), Math.sin(m.giro)]
  // São centenas de moedas, ponto a ponto: a escada vai aberta numa fila só, sem criar lista nenhuma lá dentro.
  const tons = Float32Array.from(m.tons.flat())
  return (_u, _v, x, y, _p, s) => {
    const dx = (x - m.x) / m.r
    const dy = (y - m.y) / m.r
    const [ao, fora] = [dx * co + dy * si, (dy * co - dx * si) / m.achatada]
    const rho = Math.sqrt(ao * ao + fora * fora)
    const paraALuz = dx * lx + dy * ly
    const noAro = limitar01((rho - ARO) / 0.08 + 0.5)
    const noSulco = Math.max(0, 1 - Math.abs(rho - SULCO) / MEIO_SULCO)
    const perto = limitar01(1 - Math.abs(paraALuz - FAIXA) / MEIA_FAIXA)
    const faixa = LUZ_DA_FAIXA * perto * perto * (3 - 2 * perto)
    let t = 0.47 + m.gasta + faixa
    // O aro acende do lado da luz e apaga do outro; o sulco por dentro dele faz o contrário.
    t += noAro * (0.08 - faixa + 0.56 * paraALuz)
    t -= noSulco * (0.15 + 0.17 * paraALuz)
    if (rho < CUNHO) t += 0.55 * paraALuz * (1 - rho / CUNHO)
    const k = limitar01(t) * 4
    const i = k >= 4 ? 3 : Math.floor(k)
    for (let j = 0; j < 3; j += 1) s[j] = tons[i * 3 + j] + (tons[i * 3 + 3 + j] - tons[i * 3 + j]) * (k - i)
  }
}

/** Põe a moeda na cena. `noChao` = ela encosta no piso, e não noutra moeda: aí a sombra é dela. */
export function porMoedaChata(c: ContextoDoMovel, cena: Cena, m: MoedaChata, semente: number, noChao = true): void {
  const luz = rumoDaLuzEm(c.giro)
  const forma = elipseGirada(m.x, m.y, m.r, m.r * m.achatada, m.giro)
  const deLado = m.achatada < 0.9
  if (noChao) cena.sombras.push(contato(forma, 0.24), { forma, z: deLado ? 3 : 1.5, suave: 0.6, forca: 0.3 })
  if (deLado) {
    // A mesma elipse, escura, um nada para o lado contrário ao da luz.
    const e = -Math.sin(m.giro) * luz[0] + Math.cos(m.giro) * luz[1] < 0 ? ESPESSURA : -ESPESSURA
    cena.partes.push(c.peca(elipseGirada(m.x - Math.sin(m.giro) * e, m.y + Math.cos(m.giro) * e, m.r, m.r * m.achatada, m.giro), liso(daEscada(m.tons, 0.25 + m.gasta)), { bisel: 0, contorno: 0.2, projeta: NA_DE_BAIXO, semente }))
  }
  cena.partes.push(c.peca(forma, liso(m.tons[2]), { bisel: 0, contorno: 0.24, projeta: deLado ? undefined : NA_DE_BAIXO, textura: caraDaMoeda(m, luz), semente: semente + 1 }))
}

/** O raio das moedas (px): as das moedas soltas, que se juntam a estas no chão. */
const RAIO_MENOR = 2.55
const RAIO_MAIOR = 3.1
/** Quantas são de prata e quantas ficaram encostadas de lado (frações). */
const DE_PRATA = 0.08
const DE_LADO = 0.09

/** Uma moeda sorteada no lugar: quase todas de ouro e deitadas. `gasta` é o tom do lugar dela. */
export function sortearMoeda(x: number, y: number, numero: number, semente: number, gasta = 0): MoedaChata {
  const s = (k: number): number => hash(numero, k, semente)
  return {
    x,
    y,
    r: RAIO_MENOR + (RAIO_MAIOR - RAIO_MENOR) * s(6),
    tons: s(1) < DE_PRATA ? PRATA_CHATA : OURO_CHATO,
    gasta: gasta + (s(2) - 0.55) * 0.2,
    achatada: s(3) < DE_LADO ? 0.36 + 0.2 * s(4) : 1,
    giro: s(5) * VOLTA,
  }
}

// ---------- o monte ----------

export interface MonteDeMoedas {
  /** Até onde a massa de ouro vai. */
  readonly beira: Forma
  /** A altura do monte no ponto, de 0 (a beira) a 1 (o alto): dela sai o tom de cada moeda e a ordem em que caem. */
  readonly alto: (x: number, y: number) => number
  /** De quantos em quantos px cai uma moeda. */
  readonly passo: number
  readonly semente: number
  /** Soma no tom de todas: o monte dentro de uma caixa fica na sombra dela. */
  readonly tom?: number
  /** Até onde escorrem as soltas em volta (px); 0 = a beira é parede ou tábua. */
  readonly escorre?: number
  /** Onde uma moeda pode cair; ausente = em todo lugar. */
  readonly cabe?: (x: number, y: number) => boolean
  /** O monte está em cima de outra coisa, e não no chão: sem sombra própria. */
  readonly semSombra?: true
}

/** Quanto a encosta muda o tom da moeda, e quanto o alto é mais claro que a beira. */
const TOM_DA_ENCOSTA = 5.2
const TOM_DO_ALTO = 0.1
/** A distância (px) em que a encosta é medida. */
const PASSO_DA_ENCOSTA = 2.5
/** Quanto a massa por baixo das moedas começa para dentro da beira (px). */
const RECOLHIDA = 2.6
/** A altura (px) que a sombra do monte tem no chão. */
const ALTURA_DO_MONTE = 7

/** De quantos em quantos px a distância até a beira é contada: o relevo do monte é largo, e ponto a ponto ele custava o dobro do baú. */
const MALHA_DO_MONTE = 2

/** A distância até a beira, contada numa malha e lida no meio dela. */
function distanciaNaMalha(beira: Forma): (x: number, y: number) => number {
  const [x0, y0] = [beira.b[0] - MALHA_DO_MONTE * 2, beira.b[1] - MALHA_DO_MONTE * 2]
  const colunas = Math.ceil((beira.b[2] - x0) / MALHA_DO_MONTE) + 4
  const linhas = Math.ceil((beira.b[3] - y0) / MALHA_DO_MONTE) + 4
  const malha = Float32Array.from({ length: colunas * linhas }, (_, i) => beira.d(x0 + (i % colunas) * MALHA_DO_MONTE, y0 + Math.floor(i / colunas) * MALHA_DO_MONTE))
  return (x, y) => {
    const [u, v] = [(x - x0) / MALHA_DO_MONTE, (y - y0) / MALHA_DO_MONTE]
    const [i, j] = [Math.max(0, Math.min(colunas - 2, Math.floor(u))), Math.max(0, Math.min(linhas - 2, Math.floor(v)))]
    const [p, q] = [limitar01(u - i), limitar01(v - j)]
    const k = j * colunas + i
    return (malha[k] * (1 - p) + malha[k + 1] * p) * (1 - q) + (malha[k + colunas] * (1 - p) + malha[k + colunas + 1] * p) * q
  }
}

/** O alto da areia: nasce rente ao chão, sobe em `rampa` px e lá em cima é quase de nível. */
export function altoDaDuna(beira: Forma, rampa: number): (x: number, y: number) => number {
  const d = distanciaNaMalha(beira)
  return (x, y) => {
    const t = limitar01(-d(x, y) / rampa)
    return t * t * (3 - 2 * t)
  }
}

/** O alto de um monte solto: sobe da beira para o meio, em `rampa` px, e lá em cima é quase de nível. */
export function altoDaBeira(beira: Forma, rampa: number): (x: number, y: number) => number {
  const d = distanciaNaMalha(beira)
  return (x, y) => {
    const t = limitar01(-d(x, y) / rampa)
    return t * (2 - t)
  }
}

/** Um monte: a massa de ouro por baixo, as moedas da beira para o alto e, em volta, as que escorreram em grupinhos. */
export function porMonteDeMoedas(c: ContextoDoMovel, cena: Cena, m: MonteDeMoedas): void {
  const luz = rumoDaLuzEm(c.giro)
  const cabe = m.cabe ?? ((): boolean => true)
  const { alto, beira, passo, semente } = m
  if (m.semSombra !== true) cena.sombras.push(contato(beira), { forma: beira, z: ALTURA_DO_MONTE })
  const tomEm = (x: number, y: number): number => {
    const e = PASSO_DA_ENCOSTA
    const paraALuz = -((alto(x + e, y) - alto(x - e, y)) * luz[0] + (alto(x, y + e) - alto(x, y - e)) * luz[1]) / (2 * e)
    return (m.tom ?? 0) + Math.max(-0.17, Math.min(0.15, paraALuz * TOM_DA_ENCOSTA)) + TOM_DO_ALTO * (alto(x, y) - 0.5)
  }
  const escorre = m.escorre ?? 0
  if (escorre > 0) {
    const larga: Forma = { b: [beira.b[0] - escorre, beira.b[1] - escorre, beira.b[2] + escorre, beira.b[3] + escorre], d: (x, y) => beira.d(x, y) - escorre }
    espalhar(larga, passo * 1.02, passo * 0.5, semente + 40).forEach(([x, y], i) => {
      const longe = beira.d(x, y)
      // O ruído largo junta as soltas em grupinhos; espalhadas por igual elas liam como confete.
      const chance = 0.62 * (1 - longe / escorre) + 1.5 * ruido(x * 0.13 + semente, y * 0.13)
      if (longe > -1 && hash(i, 7, semente + 41) < chance && cabe(x, y)) porMoedaChata(c, cena, sortearMoeda(x, y, i, semente + 41, -0.02), semente + i * 2)
    })
  }
  // A massa fica recolhida: com a beira à vista em volta das moedas, o monte lia como cesto.
  const massa: Forma = { b: beira.b, d: (x, y) => beira.d(x, y) + RECOLHIDA }
  cena.partes.push(
    c.peca(massa, MASSA, {
      bisel: 0,
      contorno: 0,
      suave: 1,
      semente,
      textura: (_u, _v, x, y, _p, s) => {
        s[3] += ruido(x * 0.24 + semente, y * 0.24) * 0.3 + (tomEm(x, y) - (m.tom ?? 0)) * 0.7 + (m.tom ?? 0)
      },
    }),
  )
  const moedas = espalhar(beira, passo, passo * 0.42, semente).map(([x, y], i) => ({ x, y, i, h: alto(x, y) }))
  moedas.sort((a, b) => a.h - b.h)
  for (const { x, y, i } of moedas) {
    if (cabe(x, y) && beira.d(x, y) < -0.6) porMoedaChata(c, cena, sortearMoeda(x, y, i, semente, tomEm(x, y)), semente + 400 + i * 2, false)
  }
}

// ---------- o pouso ----------

/** Como a coisa montada em pé caiu: deitada para trás, rolada para o lado e virada no chão (rad), e onde (px). */
export interface Pouso {
  readonly tomba: number
  readonly rola: number
  readonly vira: number
  readonly x: number
  readonly y: number
  /** Quanto a origem dela fica acima do chão. */
  readonly z: number
}

/** Leva um rumo da coisa em pé ao rumo dela caída. */
function virado({ tomba, rola, vira }: Pouso): (p: Ponto3) => Ponto3 {
  const [ct, st, cr, sr, cv, sv] = [Math.cos(tomba), Math.sin(tomba), Math.cos(rola), Math.sin(rola), Math.cos(vira), Math.sin(vira)]
  return ([x, y, z]) => {
    const [y1, z1] = [y * ct - z * st, y * st + z * ct]
    const [x2, z2] = [x * cr + z1 * sr, z1 * cr - x * sr]
    return [x2 * cv - y1 * sv, x2 * sv + y1 * cv, z2]
  }
}

/** Leva um ponto da coisa em pé ao lugar dele depois da queda. */
export function noPouso(p: Pouso): (q: Ponto3) => Ponto3 {
  const gira = virado(p)
  return (q) => {
    const [x, y, z] = gira(q)
    return [x + p.x, y + p.y, z + p.z]
  }
}

/** Os blocos da coisa em pé, no lugar em que ela caiu. */
export function pousar(blocos: readonly Bloco[], p: Pouso): Bloco[] {
  const gira = virado(p)
  const leva = noPouso(p)
  return blocos.map((b): Bloco => ({ ...b, c: leva(b.c), u: gira(b.u), v: gira(b.v), w: gira(b.w) }))
}

/** O ponto do espaço na imagem, visto de cima por um olho a `olho` px do chão. */
export const naImagem = ([x, y, z]: Ponto3, olho: number): Ponto => [(x * olho) / (olho - z), (y * olho) / (olho - z)]

/** O tom que a luz dá a um plano de normal `n`: a face de costas para ela ainda mostra a madeira. */
function tomDaFace([nx, ny, nz]: Ponto3, luz: Ponto): number {
  const l = Math.hypot(nx, ny, nz) || 1
  return Math.min(1.12, Math.max(0.6, 1 + 0.9 * ((nx * luz[0] * 0.784 + ny * luz[1] * 0.784 + nz * 0.62) / l - 0.62)))
}

/** Uma chapa de contorno próprio no espaço (a testeira em arco da tampa). `fora` = para que lado ela olha. Diz se apareceu. */
export function porChapa(c: ContextoDoMovel, cena: Cena, pontos: readonly Ponto3[], fora: Ponto3, mat: MaterialDaPeca, olho: number, o: OpcoesDaPeca = {}): boolean {
  const [p] = pontos
  if (fora[0] * -p[0] + fora[1] * -p[1] + fora[2] * (olho - p[2]) <= 0.5) return false
  const [a, b] = [naImagem(p, olho), naImagem(pontos[pontos.length - 1], olho)]
  cena.partes.push(c.peca(poligono(pontos.map((q) => naImagem(q, olho))), mat, { tabua: 0, bisel: 0.6, contorno: 0.12, eixo: Math.atan2(b[1] - a[1], b[0] - a[0]), ...o, tom: (o.tom ?? 1) * tomDaFace(fora, rumoDaLuzEm(c.giro)) }))
  return true
}

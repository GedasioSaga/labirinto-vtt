/**
 * OSSADA GIGANTE (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; temas Deserto e
 * Inferno; objeto novo). O esqueleto de uma fera de quatro patas, enorme, morta há séculos e deitada de barriga: o
 * CRÂNIO comprido de focinho para o oeste, com as órbitas fundas, as narinas e os dois CHIFRES grossos enrolados,
 * e a QUEIXADA caída ao lado, com os dentes; a ESPINHA em curva leve do pescoço ao rabo, cada vértebra com o espinho
 * do dorso; as COSTELAS em arco dos dois lados, mais longas no meio do peito, umas partidas; a BACIA larga; as QUATRO
 * PATAS abertas para os lados (o osso de cima, o de baixo e os dedos de garra); o RABO afinando numa curva. A AREIA
 * que o vento juntou enterra as pontas de algumas costelas do sul e encosta na queixada. Fera inventada.
 *
 * De cima com volume: cada osso é redondo pelo chanfro, a luz de cima à esquerda, e a sombra no chão cai mais longe
 * onde o osso fica mais alto (o crânio, o arco das costelas junto da espinha). Na 3/4 (derivada) a ossada inteira
 * sobe a espessura de um osso grosso, como os Ossos de hoje: nenhuma peça vira coluna.
 *
 * Desenhada em 224 x 168 px (4 x 3 casas); esticada, escala pelo menor lado e fica no meio. Material: `ossos` (pedra:
 * osso de partida; obsidiana e granito dão a ossada de pedra do inferno). A areia e o escuro dos buracos são fixos.
 *
 * Duas versões a mais desde 30/12/2026 (o tema dos vulcões), com os mesmos ossos: a PETRIFICADA, em basalto rachado e com
 * cinza no lugar da areia; e a EM BRASA, que é ela com o fogo nas rachas e no fundo das órbitas.
 */
import { capsula, cadeia, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { misturar, passoSuave, type Rgb } from '../../ruido'
import { acesaEm, CINZA, JUNTA_FRIA, LAVA_CLARA, LAVA_VIVA, pintarFogo } from './vulcao/apoio'

/** A pegada do desenho (px do protótipo): 4 x 3 casas. */
const LARGURA_DO_DESENHO = 4 * G
const ALTURA_DO_DESENHO = 3 * G
/** Quanto a ossada inteira sobe na 3/4 (casas): a espessura de um osso grosso. O perfil do integrador usa esta. */
export const ALTURA_DA_OSSADA_GIGANTE_EM_CASAS = 0.06

// ---------- as medidas (px do desenho; meio em 0, 0; o focinho a oeste) ----------

/** O y da espinha em cada x: uma curva leve, para a fera não ficar reta como um peixe. */
function meioDaEspinha(x: number): number {
  return 4 * Math.sin((x + 40) * 0.03)
}

/** As vértebras do pescoço e do dorso (x). */
const VERTEBRAS: readonly number[] = [-56, -48.5, -41, -33, -25, -17, -9, -1, 7, 15, 23, 31]
/** As costelas: [x da raiz, alcance, partida ao norte (0/1), partida ao sul (0/1)]. Mais longas no meio do peito. */
const COSTELAS: readonly (readonly [number, number, number, number])[] = [
  [-32, 30, 0, 0],
  [-22, 38, 0, 0],
  [-12, 43, 1, 0],
  [-2, 46, 0, 0],
  [8, 45, 0, 1],
  [18, 40, 0, 0],
  [27, 32, 1, 0],
]
/** O x da bacia. */
const BACIA_X = 44
/** A altura (px) do arco da costela junto da espinha, para a sombra no chão. */
const ALTURA_DO_ARCO = 18

/** As patas: o ombro ou o quadril, o joelho, o pé e para onde abrem os dedos (radianos). */
const PATAS: readonly { readonly raiz: Ponto; readonly joelho: Ponto; readonly pe: Ponto; readonly dedos: number; readonly grossa: number }[] = [
  { raiz: [-36, -13], joelho: [-52, -44], pe: [-45, -67], dedos: -1.35, grossa: 3.4 },
  { raiz: [-36, 13], joelho: [-55, 42], pe: [-64, 64], dedos: 1.9, grossa: 3.4 },
  { raiz: [BACIA_X + 4, -15], joelho: [64, -42], pe: [57, -66], dedos: -1.45, grossa: 3.8 },
  { raiz: [BACIA_X + 4, 15], joelho: [68, 39], pe: [83, 58], dedos: 0.95, grossa: 3.8 },
]

// ---------- as cores fixas ----------

const AREIA: MaterialDaPeca = { classe: 'liso', rgb: [0xc8, 0xb0, 0x86] }
/** A cinza do vulcão, no lugar da areia; e o basalto em que o osso do mestre virou, com o quanto entra na cor dele. */
const BASALTO_DO_OSSO: Rgb = [0x5c, 0x54, 0x55]
const CINZA_NO_CHAO: MaterialDaPeca = { classe: 'liso', rgb: misturar(CINZA, BASALTO_DO_OSSO, 0.7) }
const QUANTO_DE_BASALTO = 0.8
/** O fundo das órbitas, das narinas e do tutano das pontas partidas. */
const FUNDO: MaterialDaPeca = { classe: 'liso', rgb: [0x4c, 0x40, 0x34] }

/** Sorteio fixo de 0 a 1 por índice: a mesma ossada em toda tela. */
function sorteio(i: number, semente: number): number {
  const s = Math.sin(i * 127.1 + semente * 311.7 + 74.7) * 43758.5453
  return s - Math.floor(s)
}

function escalar(f: Forma, k: number): Forma {
  return { b: [f.b[0] * k, f.b[1] * k, f.b[2] * k, f.b[3] * k], d: (x, y) => f.d(x / k, y / k) * k }
}

// ---------- as texturas ----------

/** O osso velho: o poro miúdo, as manchas do tempo e as rachinhas finas ao comprido. */
function texDoOsso(k: number): Textura {
  return (_u, _v, x, y, p, s) => {
    const xd = x / k
    const yd = y / k
    s[3] += ruido(xd * 1.4 + p.semente * 0.37, yd * 1.4) * 0.07 + ruido(xd * 0.12, yd * 0.12 + 3) * 0.09 + ruido(xd * 0.5 + 9, yd * 2.2) * 0.04
  }
}

/** O osso de pedra: as rachas do basalto, escuras ou (`quente`) com o fogo por dentro, em manchas para a ossada não arder por igual. */
function texDoOssoDePedra(k: number, quente: boolean): Textura {
  return (_u, _v, x, y, p, s) => {
    const xd = x / k
    const yd = y / k
    s[3] += ruido(xd * 0.9 + p.semente * 0.37, yd * 0.9) * 0.1 + ruido(xd * 0.16, yd * 0.16 + 3) * 0.13
    const racha = Math.abs(ruido(xd * 0.17 + 5, yd * 0.17 + 9) + 0.5 * ruido(xd * 0.44 + 2, yd * 0.44))
    const mancha = passoSuave(-0.35, 0.3, ruido(xd * 0.035 + 7, yd * 0.035 + 2))
    pintarFogo(s, 1 - racha / (quente ? 0.05 + 0.11 * mancha : 0.05), mancha, quente)
  }
}

/** O fundo da órbita em brasa: o laranja no meio e o escuro da beira. */
const texDaOrbitaAcesa: Textura = (_u, _v, _x, _y, _p, s) => {
  s[4] = 0.95
}

/** A areia: o grão e a ondinha do vento. */
function texDaAreia(k: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const xd = x / k
    const yd = y / k
    s[3] += ruido(xd * 0.9, yd * 0.9) * 0.06 + Math.sin(xd * 0.62 + ruido(xd * 0.07, yd * 0.07) * 5) * 0.022
  }
}

interface Desenho {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly k: number
  readonly osso: Textura
  /** O material dos ossos: o do mestre ou, nas de pedra, ele puxado para o basalto. */
  readonly material: MaterialDaPeca
  readonly jeito: JeitoDaOssada
  readonly acesa: boolean
}

export type JeitoDaOssada = 'naAreia' | 'petrificada' | 'emBrasa'

function por(d: Desenho, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca = {}): void {
  const projeta = o.projeta === undefined ? undefined : { ...o.projeta, dist: o.projeta.dist * d.k }
  d.cena.partes.push(d.c.peca(escalar(forma, d.k), mat, { ...o, bisel: (o.bisel ?? 0) * d.k, projeta }))
}

/** Um osso: a sombra no chão (a forma caída para baixo à direita, mais longe quanto mais alto) e a peça. */
function osso(d: Desenho, forma: Forma, altura: number, o: OpcoesDaPeca): void {
  const dx = SOMBRA_X * altura
  const dy = SOMBRA_Y * altura
  const caida: Forma = { b: [forma.b[0] + dx, forma.b[1] + dy, forma.b[2] + dx, forma.b[3] + dy], d: (x, y) => forma.d(x - dx, y - dy) }
  d.cena.sombras.push({ forma: escalar(caida, d.k), z: 0, suave: 1.8, forca: 0.26 })
  por(d, forma, d.material, { tabua: 0, contorno: 0.32, textura: d.osso, ...o })
}

/** Um osso que afina: os pontos do eixo e o raio de cada trecho (cápsulas emendadas numa forma só). */
function afinando(pontos: readonly Ponto[], raios: readonly number[]): Forma {
  let forma = capsula(pontos[0][0], pontos[0][1], pontos[1][0], pontos[1][1], raios[0])
  for (let i = 1; i < pontos.length - 1; i += 1) {
    forma = uniao(forma, capsula(pontos[i][0], pontos[i][1], pontos[i + 1][0], pontos[i + 1][1], raios[i]))
  }
  return forma
}

/** Um osso comprido com as duas cabeças redondas (o úmero, o fêmur, a canela). */
function ossoLongo(a: Ponto, b: Ponto, r: number): Forma {
  return uniao(capsula(a[0], a[1], b[0], b[1], r), uniao(elipse(a[0], a[1], r * 1.55, r * 1.45), elipse(b[0], b[1], r * 1.4, r * 1.35)))
}

// ---------- as partes ----------

/** A costela de um lado (`s` = -1 norte, 1 sul): da raiz na espinha, abre de lado e curva para trás. */
function costela(xRaiz: number, alcance: number, s: number, partida: boolean): { forma: Forma; ponta: Ponto } {
  const y0 = meioDaEspinha(xRaiz)
  const n = partida ? 3 : 5
  const pontos: Ponto[] = []
  const raios: number[] = []
  for (let i = 0; i <= n; i += 1) {
    const t = i / 5
    pontos.push([xRaiz + 2 + 15 * t * t, y0 + s * (5 + alcance * Math.sin(t * Math.PI * 0.5))])
    raios.push(3.1 - 1.5 * t)
  }
  return { forma: afinando(pontos, raios), ponta: pontos[pontos.length - 1] }
}

function costelas(d: Desenho): void {
  COSTELAS.forEach(([x, alcance, partidaNorte, partidaSul], i) => {
    for (const s of [-1, 1]) {
      const partida = (s < 0 ? partidaNorte : partidaSul) === 1
      const { forma, ponta } = costela(x, alcance, s, partida)
      const semente = 1500 + i * 2 + (s > 0 ? 1 : 0)
      osso(d, forma, ALTURA_DO_ARCO, { bisel: 2.4, tom: 0.97 + 0.06 * sorteio(semente, 3) - (s > 0 ? 0.04 : 0), semente, projeta: { dist: 2.2, forca: 0.3 } })
      if (partida) por(d, elipse(ponta[0], ponta[1], 1.4, 1.2), FUNDO, { tabua: 0, bisel: 0.6, contorno: 0, alfa: 0.6, semente: semente + 40 })
    }
  })
}

function espinha(d: Desenho): void {
  VERTEBRAS.forEach((x, i) => {
    const y = meioDaEspinha(x)
    const meia = i < 3 ? 4.2 : 4.8
    // A vértebra: o corpo redondo e as asinhas dos lados; por cima, o espinho do dorso, mais claro.
    const corpo = uniao(elipse(x, y, meia, meia * 1.2), capsula(x, y - meia * 1.85, x, y + meia * 1.85, 1.5))
    osso(d, corpo, 9, { bisel: 2, tom: 1.02, semente: 1540 + i, projeta: { dist: 1.4, forca: 0.3 } })
    por(d, capsula(x - 1.6, y, x + 1.4, y, 1.25), d.material, { tabua: 0, bisel: 0.9, contorno: 0.22, tom: 1.12, textura: d.osso, semente: 1560 + i })
  })
  // O rabo: as vértebras afinando, numa curva para o sudeste.
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8
    const x = BACIA_X + 15 + i * 5.6
    const y = meioDaEspinha(BACIA_X) + 30 * t * t
    const r = 3.9 - 2.4 * t
    osso(d, elipseGirada(x, y, r * 1.2, r, 0.6 * t), 4, { bisel: r * 0.6, tom: 0.98, semente: 1580 + i, projeta: { dist: 0.9, forca: 0.28 } })
  }
}

function bacia(d: Desenho): void {
  const y = meioDaEspinha(BACIA_X)
  // A pá da bacia: o osso do meio sobre a espinha e as duas asas largas abrindo para a frente.
  const pa = uniao(
    elipse(BACIA_X + 2, y, 8, 6),
    uniao(elipseGirada(BACIA_X - 2, y - 11, 11, 6.5, 0.65), elipseGirada(BACIA_X - 2, y + 11, 11, 6.5, -0.65)),
  )
  osso(d, pa, 11, { bisel: 3.4, tom: 1, semente: 1600, projeta: { dist: 1.6, forca: 0.3 } })
  d.cena.sombras.push(contato(escalar(pa, d.k), 0.22))
  // A cova da anca, de cada lado, onde a pata de trás encaixa.
  for (const s of [-1, 1]) por(d, elipse(BACIA_X + 4, y + s * 13, 2.2, 1.9), FUNDO, { tabua: 0, bisel: 0.9, contorno: 0, alfa: 0.45, semente: 1602 + (s > 0 ? 1 : 0) })
}

/** As quatro patas abertas: o osso de cima, o de baixo e os três dedos de garra. */
function patas(d: Desenho): void {
  PATAS.forEach(({ raiz, joelho, pe, dedos, grossa }, i) => {
    const semente = 1610 + i * 6
    osso(d, ossoLongo(raiz, joelho, grossa), 6, { bisel: grossa * 0.85, tom: 0.98, semente, projeta: { dist: 1.2, forca: 0.3 } })
    osso(d, ossoLongo(joelho, pe, grossa * 0.78), 4, { bisel: grossa * 0.7, tom: 0.96, semente: semente + 1, projeta: { dist: 1, forca: 0.28 } })
    for (let j = -1; j <= 1; j += 1) {
      const a = dedos + j * 0.42
      const fim: Ponto = [pe[0] + Math.cos(a) * 9.5, pe[1] + Math.sin(a) * 9.5]
      const dedo = afinando([pe, [pe[0] + Math.cos(a) * 5, pe[1] + Math.sin(a) * 5], fim], [1.6, 1.05])
      osso(d, dedo, 2, { bisel: 0.9, tom: 0.95, semente: semente + 2 + j, projeta: { dist: 0.6, forca: 0.26 } })
    }
  })
}

function cranio(d: Desenho): void {
  // A queixada caída ao sul do crânio, com a fileira de dentes do lado de dentro.
  osso(d, afinando([[-64, 14], [-78, 20], [-94, 25], [-104, 27]], [4.3, 3.5, 2.7]), 5, { bisel: 2.4, tom: 0.94, semente: 1620, projeta: { dist: 1, forca: 0.28 } })
  for (let i = 0; i < 7; i += 1) {
    const x = -100 + i * 4.5
    const y = 23.6 - i * 0.95
    por(d, poligono([[x - 1.3, y], [x + 1.3, y], [x, y - 3.3]]), d.material, { tabua: 0, bisel: 0.6, contorno: 0.28, tom: 1.12, textura: d.osso, semente: 1621 + i })
  }
  // Os chifres: saem de trás da cabeça, abrem para os lados e enrolam para a frente, curtos e grossos (como os do carneiro).
  for (const s of [-1, 1]) {
    const chifre = afinando(
      [
        [-63, s * 11],
        [-62, s * 22],
        [-67, s * 30.5],
        [-76, s * 33],
        [-83, s * 28.5],
      ],
      [5, 4.1, 3.1, 2],
    )
    osso(d, chifre, 14, { bisel: 2.6, tom: 0.9, semente: 1630 + (s > 0 ? 1 : 0), projeta: { dist: 2, forca: 0.32 } })
  }
  // A caixa do crânio e o focinho comprido: uma forma só, larga atrás e fina na frente.
  const cabeca = uniao(
    poligono([
      [-60, -14],
      [-73, -17],
      [-91, -10.5],
      [-107, -6.5],
      [-110, 0],
      [-107, 6.5],
      [-91, 10.5],
      [-73, 17],
      [-60, 14],
    ]),
    elipse(-64, 0, 9.5, 15),
  )
  osso(d, cabeca, 20, { bisel: 5, contorno: 0.34, tom: 1.04, semente: 1640, projeta: { dist: 2.4, forca: 0.34 } })
  d.cena.sombras.push(contato(escalar(cabeca, d.k), 0.26))
  // A crista do nariz, mais clara; as órbitas fundas, as narinas e a racha da testa.
  por(d, capsula(-103, 0, -71, 0, 2.5), d.material, { tabua: 0, bisel: 1.8, contorno: 0, tom: 1.12, alfa: 0.7, textura: d.osso, semente: 1641 })
  for (const s of [-1, 1]) {
    por(d, menos(elipseGirada(-78, s * 9.5, 5.4, 4, s * 0.35), elipse(-80, s * 7.2, 2.9, 1.9)), FUNDO, { tabua: 0, bisel: 1.6, contorno: 0.2, alfa: 0.88, semente: 1642 + (s > 0 ? 1 : 0) })
    if (d.acesa) {
      por(d, elipseGirada(-78.6, s * 9.8, 3.6, 2.5, s * 0.35), { classe: 'liso', rgb: LAVA_VIVA }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.9, suave: 0.8 * d.k, textura: texDaOrbitaAcesa, semente: 1650 + s })
      por(d, elipseGirada(-79, s * 10, 1.7, 1.1, s * 0.35), { classe: 'liso', rgb: LAVA_CLARA }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.95, suave: 0.5 * d.k, textura: texDaOrbitaAcesa, semente: 1653 + s })
    }
    por(d, elipseGirada(-103.5, s * 3.2, 2, 1.25, s * 0.3), FUNDO, { tabua: 0, bisel: 0.8, contorno: 0.1, alfa: 0.8, semente: 1644 + (s > 0 ? 1 : 0) })
  }
  por(d, cadeia([[-65, -8], [-61.5, -2.5], [-63.5, 3]], 0.5), FUNDO, { tabua: 0, bisel: 0.2, contorno: 0, alfa: 0.55, semente: 1646 })
}

/** A costela caída de lado ao norte e duas vértebras que rolaram. */
function soltos(d: Desenho): void {
  osso(d, afinando([[10, -68], [22, -72], [34, -70], [42, -64]], [2.5, 2, 1.5]), 3, { bisel: 1.8, tom: 0.95, semente: 1662, projeta: { dist: 0.8, forca: 0.28 } })
  const rolaram: readonly Ponto[] = [
    [-20, 66],
    [96, 22],
  ]
  rolaram.forEach(([x, y], i) => {
    osso(d, uniao(elipse(x, y, 4, 4.6), capsula(x - 7, y + 1.5, x + 7, y - 1.5, 1.4)), 3, { bisel: 1.8, tom: 0.97, semente: 1664 + i, projeta: { dist: 0.7, forca: 0.28 } })
  })
}

/** A areia do vento (nas de pedra, a cinza): os montes macios que enterram as pontas de costelas do sul e encostam na queixada. */
function areia(d: Desenho): void {
  const tex = texDaAreia(d.k)
  const sul = uniao(elipseGirada(-2, 51, 27, 9.5, -0.06), uniao(elipse(20, 46, 17, 8.5), elipse(-22, 56, 13, 7)))
  // Como o pó dos Ossos de hoje: chata, de beira macia e quase opaca, a ponta das costelas some debaixo dela.
  const macia: OpcoesDaPeca = { tabua: 0, bisel: 0, contorno: 0, tom: 1.02, alfa: 0.92, suave: 2.6 * d.k, textura: tex }
  const monte = d.jeito === 'naAreia' ? AREIA : CINZA_NO_CHAO
  por(d, sul, monte, { ...macia, semente: 1680 })
  por(d, elipseGirada(-82, 31, 15, 6, 0.22), monte, { ...macia, semente: 1681 })
}

/** O crânio de chifres, a espinha, as costelas, a bacia, as patas e o rabo, meio enterrados na areia ou na cinza. */
export function ossadaGiganteCom(jeito: JeitoDaOssada): MontarMovel {
  return (c, cena) => {
    const k = Math.min(c.w / LARGURA_DO_DESENHO, c.h / ALTURA_DO_DESENHO)
    const acesa = jeito === 'emBrasa' && acesaEm(c)
    const dePedra = jeito !== 'naAreia'
    const material: MaterialDaPeca = dePedra ? { classe: 'liso', rgb: misturar(c.m.ossos.rgb, BASALTO_DO_OSSO, QUANTO_DE_BASALTO) } : c.m.ossos
    if (dePedra) cena.corDoPiso = JUNTA_FRIA
    const d: Desenho = { c, cena, k, osso: dePedra ? texDoOssoDePedra(k, acesa) : texDoOsso(k), material, jeito, acesa }
    soltos(d)
    patas(d)
    costelas(d)
    espinha(d)
    bacia(d)
    areia(d)
    cranio(d)
  }
}

/** OSSADA GIGANTE: a da areia, a 1ª versão. */
export const montarOssadaGigante: MontarMovel = ossadaGiganteCom('naAreia')

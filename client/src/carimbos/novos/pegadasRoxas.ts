import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { sorteio } from './_beiraMole'

/**
 * Pegadas roxas: alguém pisou no composto e saiu andando. Quatro passos
 * alternados (o pé esquerdo e o direito) em linha, no rumo do giro, do composto
 * que secou no piso: roxo fosco (#4a2f5e), com a beira um pouco mais escura (o
 * líquido seca primeiro na borda) e uma crosta fina que pega a luz do lado de
 * cima. Vão se apagando (terceira crítica de 15/12): a primeira, atrás, tapa o
 * piso a 0,6 e cada uma das seguintes desce um degrau igual até 0,2 na última, a
 * da frente, que fica com a beira falhada (o pé já quase sem composto). O motor
 * não diz ao desenho em que ponto do arrasto ele cai, então no TRAÇO o apagado
 * recomeça a cada carimbo. Quatro, e não mais, para a pegada caber grande o
 * bastante para ler a 100%.
 *
 * Só o LUGAR de cada pé no chão é achatado (o chão visto um pouco de frente); o
 * pé em si sai igual em qualquer rumo, só girado. Achatado junto, ele virava uma
 * elipse comprida no rastro deitado e uma gota no rastro em pé.
 *
 * Desenho de sola: na semente ímpar, BOTA (sola de bico largo e cintura estreita
 * no arco, cravos curtos e interrompidos, e um salto cheio de ~70% da largura da
 * sola, a ~0,05 casa dela);
 * na semente par, PÉ DESCALÇO COM GARRA (sola comprida, quatro dedos colados à
 * frente dela, abertos em leque, e uma garra fina saindo da ponta de cada um).
 * Como o programa assa um desenho por giro, a semente par cai em 0, 90, 180 e
 * 270 graus, e a ímpar nas diagonais.
 *
 * Rente ao chão, sem sombra. No TRAÇO o giro segue o rumo do arrasto e o
 * seguinte começa um passo depois do último: a trilha anda para onde a mão foi.
 */

const ROXO_SECO: Rgb = [74, 47, 94]
/** A beira, onde o composto secou primeiro. */
const BORDA: Rgb = [50, 31, 66]
/** A crosta do lado da luz. */
const CROSTA: Rgb = [128, 101, 146]

/** O quanto cada pegada tapa o piso: 0,6 na primeira, atrás, e 0,2 na última, em degraus iguais. */
const FORCA = { primeira: 0.6, ultima: 0.2 } as const
/** A beira falhada da última: os trechos da beira que somem e as mordidas na silhueta (unidades da tela). */
const FALHA = { some: 0.45, mordidas: 5, raio: 0.011, sobra: 0.008 } as const
/** O chão visto de cima e um pouco de frente, como as outras manchas do mapa. */
const ACHATA = 0.62
/** O meio do rastro no quadro (o pé em pé, sem achatar, precisa de folga embaixo). */
const MEIO_Y = -0.22
const PASSOS = 4
/** De um passo ao outro, no rumo (unidades do chão), e o quanto cada pé sai para o seu lado. */
const PASSO = 0.37
const DE_LADO = 0.08
/** O pé foi desenhado em unidades de 1 bota = 0,175; aqui ele cresce para ler a 100% no tamanho que o mapa usa. */
const ESCALA = 1.75
/** O pé passa mais da frente (dedos e unhas) que de trás: o rastro recua um nada para caber igual dos dois lados. */
const RECUA = -0.03
/** O pé abre um nada para fora do caminho (radianos). */
const ABRE_O_PE = 0.12
/**
 * A crosta e a sombra dela, em unidades da tela, e a beira escura, só por fora da pegada: na bota e no pé (no pé,
 * mais fina, senão os dedos se emendam).
 */
const RELEVO = 0.01
const BEIRA = { bota: 0.006, pe: 0.004, releveDoPe: 0.005, unha: 0.0045 } as const
const PONTOS = 14
/** A sola da bota tem cintura: precisa de mais pontos que um oval. */
const PONTOS_DA_SOLA = 30

/**
 * A sola da bota, em unidades do pé (1 casa = 0,254): de onde a onde vai, e a meia largura em cada fração do
 * comprimento, de trás para a frente, do lado de fora e do de dentro. A frente é larga até o bico (a ponta ainda tem
 * ~90% da largura maior) e a cintura, no arco, fica com ~40% dela, comida mais do lado de dentro; o lado de fora corre
 * quase reto (a sola oval, larga no meio e fina nas duas pontas, lia como bola de rúgbi).
 */
const SOLA_DA_BOTA = {
  de: -0.028,
  ate: 0.1,
  fora: [[0, 0.026], [0.2, 0.026], [0.42, 0.031], [0.62, 0.036], [0.84, 0.0375], [1, 0.034]],
  dentro: [[0, 0.017], [0.2, 0.008], [0.42, 0.02], [0.62, 0.033], [0.84, 0.035], [1, 0.032]],
  /** As pontas cheias (superelipse): o bico é largo e rombudo, nada de gota. */
  quina: 3.6,
} as const
/**
 * O salto, à parte e cheio (sem risco no meio, que o fazia ler como cápsula vazada): o meio, o meio comprimento e a
 * meia largura, um bloco de cantos redondos com ~70% da largura maior da sola (0,051 de 0,0725), a ~0,05 casa dela
 * (a frente do salto em -0,043, o fim da sola em -0,028).
 */
const SALTO = { meio: -0.063, ra: 0.02, rt: 0.0254, quina: 4 } as const
/**
 * Os cravos: fileiras curtas e interrompidas na frente da sola (a fração do comprimento onde cada fileira cruza) e os
 * pedaços de cada fileira, em frações da meia largura dali (as listras inteiras liam como bola de rúgbi listrada). As
 * fileiras alternam três pedaços e dois, desencontrados.
 */
const CRAVOS_DA_SOLA = [0.38, 0.53, 0.68, 0.83] as const
const PEDACOS_DO_CRAVO: readonly (readonly (readonly [number, number])[])[] = [
  [[-0.78, -0.44], [-0.17, 0.17], [0.44, 0.78]],
  [[-0.62, -0.27], [0.27, 0.62]],
]

/** Os dedos do pé: de que lado a que lado nascem na frente da sola, o quanto abrem em leque (radianos), o tamanho. */
const DEDOS = { de: -0.017, ate: 0.024, leque: 0.34, comprido: 0.0165, largo: 0.0068, entra: 0.005 } as const

type P = readonly [number, number]

/** Um pé no chão: põe (ao, traves), em unidades do pé, na tela. */
type NoChao = (ao: number, traves: number) => P

interface Pegada {
  readonly naTela: NoChao
  /** O quanto ela tapa o piso: 0,6 na primeira, atrás, descendo em degraus iguais até 0,2. */
  readonly forca: number
  /** A da frente, a última que a pessoa deixou: a mais apagada, com a beira falhada. */
  readonly ultima: boolean
  /** -1 no pé esquerdo, 1 no direito (o lado de dentro é o do caminho). */
  readonly lado: number
  readonly semente: number
}

function oval(naTela: NoChao, meio: number, ra: number, rt: number, bico = 0, achata = 0): P[] {
  return Array.from({ length: PONTOS }, (_, k): P => {
    const a = (k / PONTOS) * Math.PI * 2
    // A frente mais cheia (o bico) e um lado mais reto (o arco do pé, do lado de dentro).
    const cheio = 1 + bico * Math.cos(a)
    const reto = Math.sin(a) < 0 ? 1 - achata : 1
    return naTela(meio + Math.cos(a) * ra, Math.sin(a) * rt * cheio * reto)
  })
}

function naLinha(perfil: readonly (readonly number[])[], s: number): number {
  for (let k = 1; k < perfil.length; k += 1) {
    const [s1, w1] = perfil[k]
    if (s <= s1) {
      const [s0, w0] = perfil[k - 1]
      return w0 + ((w1 - w0) * (s - s0)) / (s1 - s0)
    }
  }
  return perfil[perfil.length - 1][1]
}

/** A meia largura da sola da bota numa fração do comprimento, do lado de fora (traves > 0) ou do de dentro. */
function larguraDaSola(s: number, fora: boolean): number {
  return naLinha(fora ? SOLA_DA_BOTA.fora : SOLA_DA_BOTA.dentro, Math.min(1, Math.max(0, s)))
}

/** A BOTA: a sola (bico largo, cintura fina) e o salto cheio de cantos redondos, separados pelo vão do enfranque. */
function partesDaBota(p: Pegada): { readonly corpo: P[][]; readonly cravos: [P, P][] } {
  const { de, ate } = SOLA_DA_BOTA
  const meio = (de + ate) / 2
  const ra = (ate - de) / 2
  // O oval com os cantos cheios (superelipse): o salto é um bloco, e a sola tem as pontas rombudas.
  const cheio = (t: number, quina: number): number => Math.sign(t) * Math.abs(t) ** (2 / quina)
  const sola = Array.from({ length: PONTOS_DA_SOLA }, (_, k): P => {
    const a = (k / PONTOS_DA_SOLA) * Math.PI * 2
    const ao = meio + cheio(Math.cos(a), SOLA_DA_BOTA.quina) * ra
    return p.naTela(ao, cheio(Math.sin(a), SOLA_DA_BOTA.quina) * larguraDaSola((ao - de) / (ate - de), Math.sin(a) > 0))
  })
  const salto = Array.from({ length: PONTOS + 2 }, (_, k): P => {
    const a = (k / (PONTOS + 2)) * Math.PI * 2
    return p.naTela(SALTO.meio + cheio(Math.cos(a), SALTO.quina) * SALTO.ra, cheio(Math.sin(a), SALTO.quina) * SALTO.rt)
  })
  const s = p.semente
  // Os cravos: em cada fileira da frente da sola, dois ou três pedaços curtos, um pouco tortos, sem chegar à beira.
  // O salto fica cheio.
  const cravos: [P, P][] = CRAVOS_DA_SOLA.flatMap((onde, k) => {
    const ao = de + (ate - de) * onde
    const torto = (sorteio(s, 40 + k) - 0.5) * 0.008
    return PEDACOS_DO_CRAVO[k % 2].map(([a, b]): [P, P] => {
      // A fração vira altura: o lado de fora (positivo) e o de dentro (negativo) têm larguras diferentes.
      const largura = (f: number): number => f * larguraDaSola(onde, f > 0)
      return [p.naTela(ao - torto * a, largura(a)), p.naTela(ao - torto * b, largura(b))]
    })
  })
  return { corpo: [sola, salto], cravos }
}

/** A sola do pé descalço: o calcanhar e a planta numa peça só, mais estreita no arco, do lado de dentro. */
const SOLA_DO_PE = { meio: -0.02, ra: 0.064, rt: 0.03, bico: 0.2, achata: 0.32 } as const

/** Até onde a sola do pé vai à frente, na altura `traves` (o oval de `SOLA_DO_PE`, achado por varredura). */
function frenteDaSola(traves: number): number {
  const { meio, ra, rt, bico, achata } = SOLA_DO_PE
  let frente: number = meio
  for (let k = 0; k <= 48; k += 1) {
    const a = (k / 48) * Math.PI * Math.sign(traves || 1)
    const y = Math.sin(a) * rt * (1 + bico * Math.cos(a)) * (Math.sin(a) < 0 ? 1 - achata : 1)
    if (Math.abs(y) >= Math.abs(traves)) frente = Math.max(frente, meio + Math.cos(a) * ra)
  }
  return frente
}

/**
 * O PÉ DESCALÇO: a sola comprida e quatro dedos ovais colados à frente dela, abertos em leque (o de dentro vira para
 * dentro, o de fora para fora), e uma garra fina saindo da ponta de cada dedo (segunda crítica de 15/12: soltos a
 * 0,1 casa da sola, os dedos liam como bolinhas em volta de um feijão).
 */
function partesDoPe(p: Pegada): { readonly corpo: P[][]; readonly unhas: P[][] } {
  const { meio, ra, rt, bico, achata } = SOLA_DO_PE
  const corpo: P[][] = [oval(p.naTela, meio, ra, rt, bico, achata)]
  const unhas: P[][] = []
  for (let k = 0; k < 4; k += 1) {
    const traves = DEDOS.de + ((DEDOS.ate - DEDOS.de) * k) / 3
    // Nasce um nada para dentro da sola, para emendar nela sem vão.
    const baseAo = frenteDaSola(traves) - DEDOS.entra
    const vira = (k - 1.5) * DEDOS.leque + (sorteio(p.semente, 50 + k) - 0.5) * 0.08
    const [dx, dy] = [Math.cos(vira), Math.sin(vira)]
    const comprido = DEDOS.comprido - k * 0.0008
    const largo = DEDOS.largo - k * 0.0003
    const [cx, cy] = [baseAo + dx * comprido, traves + dy * comprido]
    corpo.push(Array.from({ length: 12 }, (_, n): P => {
      const a = (n / 12) * Math.PI * 2
      const [ao, de] = [Math.cos(a) * comprido, Math.sin(a) * largo]
      return p.naTela(cx + ao * dx - de * dy, cy + ao * dy + de * dx)
    }))
    // A garra sai da ponta do dedo e se curva um nada para fora.
    const ponta = 0.02 + sorteio(p.semente, 60 + k) * 0.008
    const [px, py] = [cx + dx * comprido * 0.85, cy + dy * comprido * 0.85]
    const curva = (k - 1.5) * 0.004
    unhas.push([p.naTela(px, py), p.naTela(px + dx * ponta * 0.55 - dy * curva * 0.3, py + dy * ponta * 0.55 + dx * curva * 0.3), p.naTela(px + dx * ponta - dy * curva, py + dy * ponta + dx * curva)])
  }
  return { corpo, unhas }
}

function caminho(g: CanvasRenderingContext2D, partes: readonly (readonly P[])[], dx = 0, dy = 0): void {
  g.beginPath()
  for (const pontos of partes) {
    pontos.forEach(([x, y], i) => (i === 0 ? g.moveTo(x + dx, y + dy) : g.lineTo(x + dx, y + dy)))
    g.closePath()
  }
}

function montarPegada(i: number, giro: number, semente: number): Pegada {
  const c = Math.cos(giro)
  const s = Math.sin(giro)
  // Ao longo do rumo, cada pé para o seu lado: o primeiro (o mais cheio) fica atrás.
  const t = RECUA + (i - (PASSOS - 1) / 2) * PASSO * (0.97 + 0.06 * sorteio(semente, i))
  const lado = i % 2 === 0 ? -1 : 1
  const fora = lado * DE_LADO * (0.82 + 0.36 * sorteio(semente, 10 + i))
  // O rumo na tela: o chão achatado deita as diagonais, e o pé e o lado de cada pé seguem o caminho que se vê (com o
  // lado achatado junto, nas diagonais o pé de um lado vinha para cima do outro e as pegadas se juntavam em pares).
  const naTelaRumo = Math.atan2(s * ACHATA, c)
  const [rc, rs] = [Math.cos(naTelaRumo), Math.sin(naTelaRumo)]
  const gx = t * c - fora * rs
  const gy = MEIO_Y + t * s * ACHATA + fora * rc
  const torce = naTelaRumo + lado * (ABRE_O_PE + 0.08 * (sorteio(semente, 20 + i) - 0.5))
  const tc = Math.cos(torce)
  const ts = Math.sin(torce)
  const naTela: NoChao = (ao, traves) => {
    const [u, v] = [ao * ESCALA, traves * lado * ESCALA]
    return [gx + u * tc - v * ts, gy + u * ts + v * tc]
  }
  // Da primeira (atrás) à última (na frente), o mesmo degrau de alfa entre uma e a seguinte.
  const forca = FORCA.primeira + ((FORCA.ultima - FORCA.primeira) * i) / (PASSOS - 1)
  return { naTela, forca, ultima: i === PASSOS - 1, lado, semente: semente * 17 + i }
}

/** Os trechos da beira que ficam na pegada de beira falhada: um lado sim, outro sorteado, nunca o contorno inteiro. */
function beiraFalhada(partes: readonly (readonly P[])[], s: number): P[][] {
  const trechos: P[][] = []
  partes.forEach((pontos, n) => {
    pontos.forEach((a, k) => {
      if (sorteio(s, 300 + n * 40 + k) < FALHA.some) return
      trechos.push([a, pontos[(k + 1) % pontos.length]])
    })
  })
  return trechos
}

/**
 * O composto seco: a beira escura (só por fora: o traço inteiro, e o miolo recortado dele, senão onde o dedo entra
 * na sola ficava um vinco), a crosta clara do lado da luz, a sombra dela e o miolo, tudo no alfa da pegada. Na última,
 * a beira sai em trechos soltos e a silhueta leva mordidas: o pé já quase sem composto não fecha o contorno.
 */
function pintarMancha(g: CanvasRenderingContext2D, partes: readonly (readonly P[])[], relevo: number, beira: number, p: Pegada): void {
  const { forca } = p
  g.strokeStyle = css(BORDA, 0.6 * forca)
  g.lineWidth = beira * 2
  g.lineJoin = 'round'
  g.lineCap = 'round'
  if (p.ultima) {
    g.beginPath()
    for (const [[x0, y0], [x1, y1]] of beiraFalhada(partes, p.semente)) {
      g.moveTo(x0, y0)
      g.lineTo(x1, y1)
    }
  } else caminho(g, partes)
  g.stroke()
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = css(ROXO_SECO, 1)
  caminho(g, partes)
  g.fill()
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = css(CROSTA, 0.5 * forca)
  caminho(g, partes, -relevo, -relevo)
  g.fill()
  g.fillStyle = css(BORDA, 0.5 * forca)
  caminho(g, partes, relevo * 0.6, relevo * 0.6)
  g.fill()
  g.fillStyle = css(ROXO_SECO, forca)
  caminho(g, partes)
  g.fill()
  if (p.ultima) morder(g, partes[0], p.semente)
}

/** As mordidas na beira da última pegada: pedaços que o pé seco não marcou, em pontos sorteados da silhueta. */
function morder(g: CanvasRenderingContext2D, contorno: readonly P[], s: number): void {
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = css(ROXO_SECO, 0.85)
  g.beginPath()
  for (let k = 0; k < FALHA.mordidas; k += 1) {
    const [x, y] = contorno[Math.floor(((k + sorteio(s, 360 + k) * 0.8) / FALHA.mordidas) * contorno.length) % contorno.length]
    const r = FALHA.raio + FALHA.sobra * sorteio(s, 370 + k)
    const giro = sorteio(s, 390 + k) * Math.PI
    // Cada mordida começa no próprio contorno: sem o moveTo, a elipse seguinte ligaria na anterior por uma reta.
    g.moveTo(x + r * Math.cos(giro), y + r * Math.sin(giro))
    g.ellipse(x, y, r, r * (0.6 + 0.4 * sorteio(s, 380 + k)), giro, 0, Math.PI * 2)
  }
  g.fill()
  g.globalCompositeOperation = 'source-over'
}

/** Os cravos da bota: riscos onde a sola não tem composto. */
function abrirCravos(g: CanvasRenderingContext2D, riscos: readonly (readonly P[])[]): void {
  g.globalCompositeOperation = 'destination-out'
  g.strokeStyle = css(ROXO_SECO, 0.8)
  g.lineWidth = 0.009
  g.lineCap = 'round'
  g.beginPath()
  for (const r of riscos) r.forEach(([x, y], k) => (k === 0 ? g.moveTo(x, y) : g.lineTo(x, y)))
  g.stroke()
  g.globalCompositeOperation = 'source-over'
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const bota = semente % 2 === 1
  for (let i = 0; i < PASSOS; i += 1) {
    const p = montarPegada(i, giro, semente)
    if (bota) {
      const { corpo, cravos } = partesDaBota(p)
      pintarMancha(g, corpo, RELEVO, BEIRA.bota, p)
      abrirCravos(g, cravos)
    } else {
      const { corpo, unhas } = partesDoPe(p)
      pintarMancha(g, corpo, BEIRA.releveDoPe, BEIRA.pe, p)
      // A garra risca o piso: um traço fino e firme, da cor da beira, que afina na ponta.
      g.strokeStyle = css(BORDA, Math.min(1, p.forca * 1.3))
      g.lineWidth = BEIRA.unha
      g.lineCap = 'round'
      g.beginPath()
      for (const u of unhas) u.forEach(([x, y], k) => (k === 0 ? g.moveTo(x, y) : g.lineTo(x, y)))
      g.stroke()
    }
  }
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'pegadas-roxas',
  nome: 'Pegadas roxas',
  tamanho: 14,
  sombra: 'nenhuma',
  desenhar,
  traco: { espaco: PASSOS * PASSO, rumo: true, achata: ACHATA },
}

export const paleta: readonly Rgb[] = [ROXO_SECO, BORDA, CROSTA]

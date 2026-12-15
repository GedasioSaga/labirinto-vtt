import { fbm, gradiente, hash, limitar01, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { criarMapa, lerMapa, noRisco, riscoDe, type Mapa, type Risco } from './tintaDeChapa'

/**
 * GRADE SOBRE O COMPOSTO: a passarela vazada da casa de bombas, posta sobre o tanque do líquido roxo. Módulos de
 * grelha pesada de 2 x 1 casas, cada um com a MOLDURA de chapa chata em volta; dentro, as BARRAS de 1/6 de casa de
 * largura, três por casa, e a VARETA que amarra as barras no meio do vão. A barra do meio do módulo cai na linha da
 * grade: a ficha pousa numa casa emoldurada de ferro. Os módulos vão aos pares, em tramos de 2 x 2 casas, deitados
 * num tramo e em pé em outro, sem xadrez certinho: assim nenhuma direção ganha e de longe a grelha não vira listra.
 *
 * Pelos vãos aparece o composto, lá embaixo e MAIS ESCURO que a grade, para a ficha do jogador não sumir em cima dele:
 * um roxo fechado com manchas largas de reflexo, que andam devagar, e a sombra da grade caída nele (para baixo à
 * direita, como toda sombra da casa). É a sombra deslocada que diz que o líquido está longe da sola.
 *
 * O ferro é pardo-arroxeado, pincelado ao comprido de cada barra, polido no topo onde mais se pisa, ruivo
 * de ferrugem em manchas e com a crosta roxa seca onde o composto respingou. Cada barra tem o seu tom. A história do
 * lugar: um módulo é mais novo, um levou uma pancada que entortou as barras, outro perdeu um pedaço de barra, e três
 * arranhões de arrasto cruzam a grade. Nada disso salta aos olhos de longe: o ladrilho repete a cada 8 casas, e uma
 * marca forte viraria carimbo pela sala inteira.
 *
 * O contraste entre a barra e o vão é contido de propósito: o portão da biblioteca (`embutidas.test.ts`, listra até
 * 0,0175 de luz de pixel a pixel) conta cada beira. O que separa a barra do líquido é mais a cor (pardo contra roxo)
 * do que a luz, e o chanfro escurece do lado da sombra em vez de acender do lado da luz.
 */

const CASAS = 8
const SEMENTE = 18450

/** Os tramos de 2 x 2 casas (4 x 4 no ladrilho): os dois módulos de cada um ficam deitados (true) ou em pé (false). */
const TRAMOS = 4
const DEITADO: readonly boolean[] = [
  true, false, true, false,
  false, true, true, false,
  true, false, false, true,
  false, true, false, true,
]

/** As medidas da grelha, em casas: barras por casa, as meias larguras, a moldura e o chanfro. */
const BARRAS_POR_CASA = 3
const MEIA_BARRA = 1 / 12
const MEIA_NERVURA = 0.092
const MEIA_VARETA = 0.024
const MOLDURA = 0.07
const CHANFRO = 0.024
/**
 * A fresta entre dois módulos: escura até `fio` e some no `fim` (casas, a partir da linha). O `fio` passa de 1/128 de
 * casa: no ladrilho medido na metade, o pixel de cada lado da emenda cai inteiro dentro dela, e a emenda não aparece.
 */
const FRESTA = { fio: 0.0098, fim: 0.016, escuro: 0.62 } as const
/** A borda macia do ferro, em casas. */
const MACIO = 0.004
/** De onde vem a luz no plano do chão (pesos do lado esquerdo e do lado de cima); o chanfro acende pouco e apaga mais. */
const LUZ_DA_ESQUERDA = 0.6
const LUZ_DE_CIMA = 0.8
const CHANFRO_ACESO = 0.11
const CHANFRO_APAGADO = 0.18

/** A sombra da grade no líquido: o quanto anda para baixo à direita, a borda mole e a força. */
const SOMBRA = { anda: 0.06, macia: 0.022, forca: 0.2 } as const
/** A sujeira que junta onde a barra encontra a moldura e a vareta, em casas, e o quanto escurece. */
const JUNTA = { ate: 0.05, forca: 0.07 } as const
/** O quanto a sujeira larga escurece o ferro longe dos caminhos de passagem. */
const SUJEIRA = 0.1
/** A carepa do ferro laminado: manchinhas escuras no topo das barras, que tiram a cara de plástico liso. */
const CAREPA = 0.07

/** O ferro: o pardo da grade, o do módulo novo, o topo polido, a ferrugem, a crosta roxa seca e a fresta. */
const FERRO: Rgb = rgb('#4e4845')
const FERRO_NOVO: Rgb = rgb('#4a474d')
const FERRO_POLIDO: Rgb = rgb('#605753')
const FERRUGEM: Rgb = rgb('#55362f')
const FERRUGEM_FUNDA: Rgb = rgb('#43292a')
const CROSTA: Rgb = rgb('#4f3d5c')
const FRESTA_COR: Rgb = rgb('#1c1519')
/** O composto: o fundo, o corpo e o reflexo mole. */
const COMPOSTO_FUNDO: Rgb = rgb('#34203f')
const COMPOSTO: Rgb = rgb('#3f2552')
const COMPOSTO_CLARO: Rgb = rgb('#5b3a72')

/** As peças que contam a história, pelo número do módulo (0 a 31). */
const MODULO_NOVO = 9
const AMASSADO = { modulo: 18, a: 1.3, c: 0.55, raio: 0.45, quanto: 0.07 } as const
const QUEBRA = { modulo: 29, barra: 4, de: 0.12, ate: 0.4 } as const
/** Os arranhões de arrasto, em casas do ladrilho (de onde, para onde, a meia largura). */
const ARRANHOES: readonly Risco[] = [
  riscoDe(0.7, 1.4, 5.6, 2.3, 0.012),
  riscoDe(3.1, 5.2, 7.4, 4.6, 0.01),
  riscoDe(1.2, 6.9, 4.3, 7.6, 0.009),
]

/** O tom de cada módulo e a sorte de cada peça dele, sorteados uma vez só (a conta roda em todo pixel). */
const MODULOS = TRAMOS * TRAMOS * 2
const PECAS_POR_MODULO = 32
const TOM_DO_MODULO = Float64Array.from({ length: MODULOS }, (_, m) => (hash(m, 99, SEMENTE) - 0.5) * 0.08)
const SORTE_DA_PECA = Float64Array.from({ length: MODULOS * PECAS_POR_MODULO }, (_, i) =>
  hash(Math.floor(i / PECAS_POR_MODULO), i % PECAS_POR_MODULO, SEMENTE),
)

function naVolta(t: number): number {
  return t - Math.floor(t)
}

/** O que a grelha tem num ponto: quanto entra no ferro (positivo dentro), a peça, o chanfro e a fresta. */
interface Amostra {
  /** Distância até a beira do ferro mais perto, em casas: positiva dentro dele, negativa no vão. */
  dentro: number
  /** Do lado da luz (positivo) ou de costas (negativo), já com o peso do lado; 0 longe da beira. */
  chanfro: number
  /** 0 barra, 1 nervura, 2 moldura, 3 vareta. */
  peca: number
  /** O número da peça no módulo (barra 0 a 6; 20 e 21 as molduras compridas, 22 a vareta). */
  qual: number
  modulo: number
  fresta: number
  /** O ponto no módulo: ao comprido (0 a 2) e atravessado (0 a 1). */
  a: number
  c: number
}

/** O chanfro de uma peça de meia largura `meia`, com o ponto a `t` do meio dela (no eixo em que a luz pesa `peso`). */
function chanfroDe(t: number, meia: number, peso: number): number {
  if (peso === 0) return 0
  return passoSuave(CHANFRO, 0, meia - Math.abs(t)) * (t < 0 ? peso : -peso)
}

/**
 * Lê a grelha no ponto (x, y), em casas do ladrilho (qualquer valor: dá a volta). Escreve em `s`. Sem `completo`, só
 * a distância ao ferro vale (é o que a sombra precisa): o chanfro e a fresta ficam em 0 e a conta sai mais barata.
 */
function amostrar(xDado: number, yDado: number, s: Amostra, completo = true): void {
  const x = naVolta(xDado / CASAS) * CASAS
  const y = naVolta(yDado / CASAS) * CASAS
  const tx = Math.min(TRAMOS - 1, Math.floor(x / 2))
  const ty = Math.min(TRAMOS - 1, Math.floor(y / 2))
  const deitado = DEITADO[ty * TRAMOS + tx]
  const lx = x - tx * 2
  const ly = y - ty * 2
  const m = deitado ? (ly < 1 ? 0 : 1) : lx < 1 ? 0 : 1
  let a = deitado ? lx : ly
  const c = deitado ? ly - m : lx - m
  const modulo = (ty * TRAMOS + tx) * 2 + m
  // O peso da luz em cada eixo do módulo: o comprido corre deitado (x) ou em pé (y).
  const pesoA = !completo ? 0 : deitado ? LUZ_DA_ESQUERDA : LUZ_DE_CIMA
  const pesoC = !completo ? 0 : deitado ? LUZ_DE_CIMA : LUZ_DA_ESQUERDA
  s.modulo = modulo
  s.c = c
  s.fresta = completo ? passoSuave(FRESTA.fim, FRESTA.fio, Math.min(a, 2 - a, c, 1 - c)) : 0

  if (modulo === AMASSADO.modulo) {
    // As barras amassadas: a pancada veio de lado e entortou todas para o mesmo lado, mais no meio dela.
    const da = a - AMASSADO.a
    const dc = c - AMASSADO.c
    const perto = limitar01(1 - (da * da + dc * dc) / (AMASSADO.raio * AMASSADO.raio))
    a += perto * perto * AMASSADO.quanto
  }
  s.a = a

  // Ao comprido: a barra mais perto (a moldura nas pontas, a nervura no meio, a barra no resto).
  const k = Math.round(a * BARRAS_POR_CASA)
  let dentroA: number
  let chanfroA: number
  let pecaA: number
  if (k <= 0) {
    dentroA = MOLDURA - a
    chanfroA = chanfroDe(a - MOLDURA / 2, MOLDURA / 2, pesoA)
    pecaA = 2
  } else if (k >= BARRAS_POR_CASA * 2) {
    dentroA = MOLDURA - (2 - a)
    chanfroA = chanfroDe(a - (2 - MOLDURA / 2), MOLDURA / 2, pesoA)
    pecaA = 2
  } else {
    const t = a - k / BARRAS_POR_CASA
    const meia = k === BARRAS_POR_CASA ? MEIA_NERVURA : MEIA_BARRA
    dentroA = meia - Math.abs(t)
    chanfroA = chanfroDe(t, meia, pesoA)
    pecaA = k === BARRAS_POR_CASA ? 1 : 0
    if (modulo === QUEBRA.modulo && k === QUEBRA.barra) {
      // O pedaço que caiu: a ponta que ficou é torta, não cortada a régua.
      const torta = (hash(Math.floor(a * 60), k, SEMENTE + 9) - 0.5) * 0.04
      if (c > QUEBRA.de + torta && c < QUEBRA.ate - torta) dentroA = -1
    }
  }

  // Atravessado: a moldura dos lados compridos e a vareta do meio.
  let dentroC: number
  let chanfroC: number
  let pecaC: number
  let qualC: number
  if (c < 0.25) {
    dentroC = MOLDURA - c
    chanfroC = chanfroDe(c - MOLDURA / 2, MOLDURA / 2, pesoC)
    pecaC = 2
    qualC = 20
  } else if (c > 0.75) {
    dentroC = MOLDURA - (1 - c)
    chanfroC = chanfroDe(c - (1 - MOLDURA / 2), MOLDURA / 2, pesoC)
    pecaC = 2
    qualC = 21
  } else {
    const t = c - 0.5
    dentroC = MEIA_VARETA - Math.abs(t)
    chanfroC = chanfroDe(t, MEIA_VARETA, pesoC)
    pecaC = 3
    qualC = 22
  }

  // O chanfro só existe na beira de fora do ferro: onde uma peça entra na outra, a beira some.
  s.chanfro = completo
    ? Math.max(-1, Math.min(1, chanfroA * (1 - passoSuave(0, CHANFRO, dentroC)) + chanfroC * (1 - passoSuave(0, CHANFRO, dentroA))))
    : 0
  s.dentro = Math.max(dentroA, dentroC)
  // Quem fica por cima no cruzamento: a moldura, depois a barra, por fim a vareta. A divisa entre as peças é reta, na
  // beira de uma delas, e não o X que a distância desenharia.
  const ficaA = pecaC === 2 ? dentroC <= 0 && dentroA >= dentroC : pecaA === 2 || dentroA > 0 || dentroA >= dentroC
  s.peca = ficaA ? pecaA : pecaC
  s.qual = ficaA ? k : qualC
}

interface Campos {
  readonly fundo: Mapa
  readonly reflexo: Mapa
  readonly ondas: Mapa
  readonly gasto: Mapa
  readonly ferrugem: Mapa
  readonly crosta: Mapa
  /** O fio da pincelada (lido esticado ao comprido de cada barra) e o grão miúdo do ferro. */
  readonly fios: Mapa
  readonly grao: Mapa
  readonly sujeira: Mapa
  readonly carepa: Mapa
}

let campos: Campos | null = null
/** Os campos do ladrilho, tabelados na primeira vez: o líquido, o desgaste, a ferrugem, a crosta e o pincel. */
function osCampos(): Campos {
  campos ??= {
    fundo: criarMapa(128, (u, v) => fbm(u, v, 3, 3, SEMENTE + 1)),
    // O reflexo: manchas largas, entortadas por outro campo para correrem moles e compridas, sem desenho repetido.
    reflexo: criarMapa(128, (u, v) => {
      const eu = fbm(u, v, 2, 2, SEMENTE + 3) * 0.16
      const ev = fbm(u, v, 2, 2, SEMENTE + 4) * 0.16
      return fbm(naVolta(u + eu), naVolta(v + ev), 2, 4, SEMENTE + 2, 0.55)
    }),
    ondas: criarMapa(128, (u, v) => fbm(u, v, 11, 2, SEMENTE + 5)),
    gasto: criarMapa(128, (u, v) => fbm(u, v, 3, 3, SEMENTE + 6)),
    ferrugem: criarMapa(128, (u, v) => fbm(u, v, 10, 3, SEMENTE + 7)),
    crosta: criarMapa(128, (u, v) => fbm(u, v, 8, 3, SEMENTE + 8)),
    fios: criarMapa(128, (u, v) => gradiente(u * 16, v * 16, 16, SEMENTE + 11)),
    grao: criarMapa(128, (u, v) => valor(u * 128, v * 128, 128, SEMENTE + 10)),
    sujeira: criarMapa(64, (u, v) => fbm(u, v, 5, 2, SEMENTE + 12)),
    carepa: criarMapa(128, (u, v) => fbm(u, v, 20, 2, SEMENTE + 13)),
  }
  return campos
}

const aqui: Amostra = { dentro: 0, chanfro: 0, peca: 0, qual: 0, modulo: 0, fresta: 0, a: 0, c: 0 }
const acima: Amostra = { dentro: 0, chanfro: 0, peca: 0, qual: 0, modulo: 0, fresta: 0, a: 0, c: 0 }

/**
 * A tinta do pixel em três números soltos: o ladrilho tem um milhão de pontos, e uma lista nova de cor a cada mistura
 * custava mais que o desenho inteiro.
 */
let tr = 0
let tg = 0
let tb = 0

function pintar(c: Rgb): void {
  tr = c[0]
  tg = c[1]
  tb = c[2]
}

function mesclar(c: Rgb, t: number): void {
  const k = limitar01(t)
  tr += (c[0] - tr) * k
  tg += (c[1] - tg) * k
  tb += (c[2] - tb) * k
}

/** Clareia (f > 0) ou escurece (f < 0) multiplicando, como o `luz` da biblioteca. */
function clarear(f: number): void {
  const k = 1 + f
  tr *= k
  tg *= k
  tb *= k
}

function canal(n: number): number {
  return Math.round(Math.min(255, Math.max(0, n)))
}

/** O ferro da grelha no ponto: o tom do módulo e da barra, a pincelada, a sujeira, o polido, a ferrugem e o chanfro. */
function pintarFerro(s: Amostra, x: number, y: number, uu: number, vv: number, f: Campos): void {
  const novo = s.modulo === MODULO_NOVO
  const velho = novo ? 0.3 : 1
  pintar(novo ? FERRO_NOVO : FERRO)
  // Cada barra foi pintada à parte: o tom dela e a pincelada que corre ao comprido dela.
  const sorte = SORTE_DA_PECA[s.modulo * PECAS_POR_MODULO + s.qual]
  const barra = s.peca === 0 || s.peca === 1
  const ao = barra ? s.c : s.a
  const atravessado = barra ? s.a : s.c
  const pincel = lerMapa(f.fios, ao * 0.09 + sorte, atravessado * 0.75 + sorte * 7)
  let k = TOM_DO_MODULO[s.modulo] + (sorte - 0.5) * 0.1 + pincel * 0.08
  // A sujeira larga escurece o ferro em manchas grandes, longe dos caminhos de passagem.
  const caminho = lerMapa(f.gasto, uu, vv)
  k -= passoSuave(-0.05, 0.5, lerMapa(f.sujeira, uu, vv) - caminho * 0.5) * SUJEIRA * velho
  // O topo polido pela sola, nos caminhos: mais no meio da barra, onde a sola bate; a beira não pega.
  const gasto = passoSuave(0.1, 0.7, caminho) * passoSuave(0, MEIA_BARRA * 0.9, s.dentro) * velho
  mesclar(FERRO_POLIDO, gasto * 0.55)
  // A sujeira junta um pouco onde a barra encontra a moldura e a vareta: ali a água para.
  const juntaDaBarra =
    s.peca === 0 ? passoSuave(JUNTA.ate, 0, Math.min(Math.abs(s.c - 0.5) - MEIA_VARETA, s.c - MOLDURA, 1 - MOLDURA - s.c)) : 0
  k -= juntaDaBarra * JUNTA.forca
  const molha = (s.peca === 2 ? 0.1 : 0) + juntaDaBarra * 0.08
  const ruivo = passoSuave(0.1, 0.6, lerMapa(f.ferrugem, uu, vv) + molha - gasto * 0.5) * velho
  if (ruivo > 0) {
    // A ferrugem é mais funda na beira de costas para a luz.
    const t = passoSuave(0.1, -0.3, s.chanfro + pincel * 0.3)
    const q = limitar01(ruivo * 0.72)
    tr += (FERRUGEM[0] + (FERRUGEM_FUNDA[0] - FERRUGEM[0]) * t - tr) * q
    tg += (FERRUGEM[1] + (FERRUGEM_FUNDA[1] - FERRUGEM[1]) * t - tg) * q
    tb += (FERRUGEM[2] + (FERRUGEM_FUNDA[2] - FERRUGEM[2]) * t - tb) * q
  }
  const crosta = passoSuave(0.45, 0.78, lerMapa(f.crosta, uu, vv)) * velho
  if (crosta > 0) mesclar(CROSTA, crosta * 0.5)
  // Os arranhões de arrasto: um fio claro no topo do ferro, que a beira não pega.
  let risco = 0
  for (const r of ARRANHOES) risco = Math.max(risco, noRisco(r, x, y))
  if (risco > 0) mesclar(FERRO_POLIDO, risco * 0.55 * passoSuave(0, CHANFRO, s.dentro))
  k += (lerMapa(f.grao, uu, vv) - 0.5) * 0.05 - passoSuave(0, 0.45, lerMapa(f.carepa, uu, vv)) * CAREPA
  clarear(k + (s.chanfro > 0 ? s.chanfro * CHANFRO_ACESO : s.chanfro * CHANFRO_APAGADO))
}

/** O composto lá embaixo: o fundo, as manchas do reflexo e as ondinhas, com a sombra da grade. */
function pintarComposto(uu: number, vv: number, f: Campos, sombra: number): void {
  const reflexo = lerMapa(f.reflexo, uu, vv) + lerMapa(f.ondas, uu, vv) * 0.12
  pintar(COMPOSTO)
  mesclar(COMPOSTO_FUNDO, passoSuave(0.1, -0.5, lerMapa(f.fundo, uu, vv)))
  mesclar(COMPOSTO_CLARO, passoSuave(-0.06, 0.48, reflexo) * 0.8)
  clarear(-sombra * SOMBRA.forca)
}

/** A cor da grade sobre o composto no ponto (u, v) do ladrilho. */
export function texturaGradeSobreComposto(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const x = uu * CASAS
  const y = vv * CASAS
  const f = osCampos()
  amostrar(x, y, aqui)
  const ferro = passoSuave(-MACIO, MACIO, aqui.dentro)
  if (ferro >= 1) pintarFerro(aqui, x, y, uu, vv, f)
  else {
    // A sombra é a própria grelha, andada para baixo à direita.
    amostrar(x - SOMBRA.anda, y - SOMBRA.anda, acima, false)
    pintarComposto(uu, vv, f, passoSuave(-SOMBRA.macia, SOMBRA.macia, acima.dentro))
    if (ferro > 0) {
      const r = tr
      const g = tg
      const b = tb
      pintarFerro(aqui, x, y, uu, vv, f)
      tr = r + (tr - r) * ferro
      tg = g + (tg - g) * ferro
      tb = b + (tb - b) * ferro
    }
  }
  mesclar(FRESTA_COR, aqui.fresta * FRESTA.escuro)
  return (canal(tr) << 16) | (canal(tg) << 8) | canal(tb)
}

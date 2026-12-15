import { empacotar, fbm, gradiente, hash, limitar01, luz, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { cerda, criarMapa, ladosDe, lerMapa, medirLados, noRisco, rebite, riscoDe, type Lado, type Mapa, type MarcaDoRebite, type MedidaDosLados, type Risco } from './tintaDeChapa'

/**
 * CHAPA DE FERRO REMENDADA: a muralha e o piso de uma fortaleza industrial velha. Ferro quase preto, puxado para o
 * roxo, em PLACAS DE TAMANHOS DIFERENTES (de 1 x 1 a 3 x 2 casas) encaixadas como dava, umas por cima das outras, e
 * TRÊS REMENDOS aparafusados por cima das juntas, com um degrau de sombra de um décimo de casa.
 *
 * O que a faz pesar é a pintura: cada placa foi pincelada num rumo, com a tinta clara e seca esfregada por cima, a
 * sombra fria de um lado e a quente do outro. A emenda é fina, escura, com um fio claro ao lado na placa que olha a
 * luz; três delas largam a grade e descem em DIAGONAL. A FERRUGEM nasce só na junta e no rebite, em nódoa de beira
 * torta, e escorre um pouco para baixo. Os rebites (de 6 a 10 por placa) são baixos e da cor da chapa: de longe somem.
 *
 * Diferente do Chão de metal (aço cinza, uma placa igual por casa): aqui nenhuma placa repete a vizinha. As juntas
 * caem na grade ou na meia casa; nenhuma corre reta por mais de quatro casas e meia, e nunca se cruzam quatro quinas.
 */

const CASAS = 8
const MEIAS = CASAS * 2
const SEMENTE = 14210

/**
 * O quebra-cabeça do ladrilho: canto de cima à esquerda, largura e altura de cada placa, em casas. Dá a volta nos dois
 * lados, então a emenda do ladrilho cai no meio de várias placas.
 */
const PLACAS: readonly (readonly [number, number, number, number])[] = [
  [3, 0, 1.5, 1.5], [4.5, 0.5, 2, 1], [6.5, 0.5, 1, 2], [0.5, 1, 2.5, 1], [7.5, 1, 1, 1.5], [3, 1.5, 2.5, 1.5],
  [5.5, 1.5, 1, 1], [0.5, 2, 1.5, 3], [2, 2, 1, 1], [5.5, 2.5, 3, 1], [2, 3, 1.5, 2], [3.5, 3, 2, 2.5],
  [5.5, 3.5, 1.5, 2], [7, 3.5, 1.5, 1.5], [1, 5, 2.5, 2], [7, 5, 2, 1.5], [3.5, 5.5, 1, 1.5], [4.5, 5.5, 2.5, 1],
  [4.5, 6.5, 3, 2], [7.5, 6.5, 1.5, 2.5], [1, 7, 2, 2], [3, 7, 1.5, 1],
]

/** Uma emenda em diagonal: a placa `de` perde o canto (x, y), num triângulo de lado `lado`, para a placa `para`. */
interface Corte {
  readonly de: number
  readonly para: number
  readonly x: number
  readonly y: number
  /** Do canto para dentro da placa que perde: para onde o triângulo se abre. */
  readonly sx: 1 | -1
  readonly sy: 1 | -1
  readonly lado: number
}
const CORTES: readonly Corte[] = [
  { de: 11, para: 16, x: 3.5, y: 5.5, sx: 1, sy: -1, lado: 0.85 },
  { de: 18, para: 17, x: 4.5, y: 6.5, sx: 1, sy: 1, lado: 0.7 },
  { de: 7, para: 8, x: 2, y: 2, sx: -1, sy: 1, lado: 0.75 },
]

/** Os tons das placas: o ferro arroxeado no meio, um mais vinho, um mais frio, um quase preto e um gasto. */
const TONS: readonly Rgb[] = [rgb('#352d33'), rgb('#392e33'), rgb('#31292e'), rgb('#3c3035'), rgb('#36333c'), rgb('#3f353d'), rgb('#2f282d')]
/** Para onde a mancha larga puxa a placa: o azul-ardósia da sombra fria e o vinho pardo da quente. */
const FRIA: Rgb = rgb('#45434f')
const QUENTE: Rgb = rgb('#3a262a')
/** A tinta clara esfregada com o pincel seco. */
const RASPADA: Rgb = rgb('#675c66')
/** A ferrugem: a nódoa e o miolo dela, e a junta entre as placas. */
const FERRUGEM: Rgb = rgb('#47292c')
const FERRUGEM_VIVA: Rgb = rgb('#5c3735')
const ESCORRIDA: Rgb = rgb('#3a2125')
const JUNTA: Rgb = rgb('#171215')
const REMENDO: readonly Rgb[] = [rgb('#4a4048'), rgb('#453d46'), rgb('#4d4046')]

/** A linha da junta treme um pouco, como riscada à mão: o quanto, em casas, e quantas vezes por ladrilho. */
const TREMOR = { quanto: 0.02, vezes: 26 } as const
/** A fresta, em casas a partir da junta: no `fio` a cor dela, no `fim` a placa. */
const FRESTA = { fio: 0.003, fim: 0.016, forca: 0.9 } as const
/** A placa de cima sombreia a de baixo: até onde, em casas, e o quanto. */
const DEGRAU = { ate: 0.12, escuro: 0.4 } as const
/** A beira que pega a luz e a que fica de costas: até onde o fio vai e a força dele. */
const BEIRA = { clara: 0.034, forcaClara: 0.62, escura: 0.07, forcaEscura: 0.24 } as const
/** A sujeira que junta perto da junta. */
const ENCARDIDO = { ate: 0.3, forca: 0.12 } as const
/** Os rebites: o recuo da beira, o raio e a borda macia, em casas; a fração que caiu e deixou o furo. */
const REBITE = { recuo: 0.13, raio: 0.042, macio: 0.012, abaulado: 1 } as const
const FALTA = 0.07
/** Os arranhões: a fração das placas com um e o quanto a tinta some nele. */
const ARRANHAO = { placas: 0.55, largo: 0.013, claro: 0.42 } as const
/** O escorrido da junta de cima: quantos fios por casa, até onde desce (casas) e a força. */
const ESCORRIDO = { porCasa: 8, ate: 1.2, forca: 0.8 } as const

/** Um rebite da placa: onde fica (nas casas dela) e se mancha, se caiu ou se está são. */
interface Rebite {
  readonly x: number
  readonly y: number
  readonly caiu: boolean
  readonly mancha: number
}

interface Placa {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly tom: Rgb
  readonly lados: readonly Lado[]
  readonly rebites: readonly Rebite[]
  readonly riscos: readonly Risco[]
  /** Quem está por cima de quem: a mais alta sombreia a vizinha. */
  readonly altura: number
  /** O rumo da pincelada e o deslocamento da grade dela. */
  readonly cosseno: number
  readonly seno: number
  readonly sorte: number
  /** Quanto a tinta clara foi esfregada nesta placa (soma no limiar). */
  readonly gasta: number
}

function naVolta(t: number): number {
  return t - Math.floor(t)
}
/** A diferença pela volta mais curta do ladrilho, em casas. */
function curta(d: number): number {
  return d - Math.round(d / CASAS) * CASAS
}

/** O contorno da placa nas casas dela, no sentido do relógio, já sem o canto que perdeu ou com o que ganhou. */
function contorno(qual: number): readonly (readonly [number, number])[] {
  const [x, y, w, h] = PLACAS[qual]
  let pontos: (readonly [number, number])[] = [[0, 0], [w, 0], [w, h], [0, h]]
  for (const c of CORTES) {
    const cx = curta(c.x - x - w / 2) + w / 2
    const cy = curta(c.y - y - h / 2) + h / 2
    const naDeitada: readonly [number, number] = [cx + c.sx * c.lado, cy]
    const naEmPe: readonly [number, number] = [cx, cy + c.sy * c.lado]
    // Quem perde troca o canto pelas duas pontas da diagonal, na ordem do relógio.
    const sobeAntes = c.sx * c.sy > 0
    if (c.de === qual) pontos = pontos.flatMap((p) => (p[0] === cx && p[1] === cy ? (sobeAntes ? [naEmPe, naDeitada] : [naDeitada, naEmPe]) : [p]))
    // Quem ganha ganha um bico: o canto dela vira o canto, a ponta de lá e a ponta do lado que ela já tinha.
    if (c.para === qual) pontos = comBico(pontos, [cx, cy], naDeitada, naEmPe)
  }
  return pontos
}

/** Põe no lado da placa o bico que ela ganhou: o lado que contém o trecho do corte sai da reta até a ponta e volta. */
function comBico(pontos: readonly (readonly [number, number])[], canto: readonly [number, number], naDeitada: readonly [number, number], naEmPe: readonly [number, number]): (readonly [number, number])[] {
  const saida: (readonly [number, number])[] = []
  for (let k = 0; k < pontos.length; k += 1) {
    const [a, b] = [pontos[k], pontos[(k + 1) % pontos.length]]
    saida.push(a)
    const deitado = a[1] === b[1]
    const base = deitado ? naDeitada : naEmPe
    const ponta = deitado ? naEmPe : naDeitada
    const noLado = deitado ? canto[1] === a[1] && base[1] === a[1] : canto[0] === a[0] && base[0] === a[0]
    if (!noLado) continue
    const ao = (p: readonly [number, number]): number => (deitado ? (p[0] - a[0]) * Math.sign(b[0] - a[0]) : (p[1] - a[1]) * Math.sign(b[1] - a[1]))
    const total = ao(b)
    if (Math.min(ao(canto), ao(base)) < 0 || Math.max(ao(canto), ao(base)) > total) continue
    const ordem = ao(canto) < ao(base) ? [canto, ponta, base] : [base, ponta, canto]
    for (const p of ordem) if (ao(p) > 0 || p === ponta) saida.push(p)
  }
  return saida.filter((p, k) => {
    const q = saida[(k + 1) % saida.length]
    return p[0] !== q[0] || p[1] !== q[1]
  })
}

/** Quantos rebites leva cada lado, contando os cantos: de 6 (a placa de 1 x 1) a 10 (a de 3 x 2) no total. */
function rebitesDoLado(lado: number): number {
  return lado < 1.5 ? 2 : lado < 3 ? 3 : 4
}

function rebitesDaPlaca(qual: number, lados: readonly Lado[]): readonly Rebite[] {
  const [, , w, h] = PLACAS[qual]
  const [a, b] = [rebitesDoLado(w), rebitesDoLado(h)]
  // A placa pequena ganha um no meio dos lados deitados, para nunca ficar com menos de seis.
  const deitados = a === 2 && b === 2 ? 3 : a
  const onde: [number, number][] = []
  for (let i = 0; i < deitados; i += 1) for (const y of [REBITE.recuo, h - REBITE.recuo]) onde.push([REBITE.recuo + (i * (w - 2 * REBITE.recuo)) / (deitados - 1), y])
  for (let j = 1; j < b - 1; j += 1) for (const x of [REBITE.recuo, w - REBITE.recuo]) onde.push([x, REBITE.recuo + (j * (h - 2 * REBITE.recuo)) / (b - 1)])
  const medida: MedidaDosLados = { borda: 0, clara: 0, quantoClara: 0, escura: 0, quantoEscura: 0 }
  return onde.flatMap(([x, y], k) => {
    // Nenhum rebite cai exatamente na régua, e o do canto cortado sai.
    const px = x + (hash(qual, k * 2, SEMENTE + 11) - 0.5) * 0.035
    const py = y + (hash(qual, k * 2 + 1, SEMENTE + 11) - 0.5) * 0.035
    if (CORTES.some((c) => c.de === qual && noCorte(c, PLACAS[qual][0] + px, PLACAS[qual][1] + py))) return []
    medirLados(lados, px, py, medida)
    if (medida.borda < REBITE.raio * 1.4) return []
    const sorte = hash(qual, k, SEMENTE + 6)
    return [{ x: px, y: py, caiu: sorte < FALTA, mancha: passoSuave(0.6, 1, sorte) }]
  })
}

/** Um ou dois arranhões compridos por placa riscada, tortos um para o outro. */
function riscosDaPlaca(qual: number): readonly Risco[] {
  const [, , w, h] = PLACAS[qual]
  const sorte = (k: number): number => hash(qual, k, SEMENTE + 12)
  if (sorte(0) > ARRANHAO.placas) return []
  const quantos = sorte(1) > 0.6 ? 2 : 1
  return Array.from({ length: quantos }, (_, k) => {
    const x = w * (0.2 + 0.5 * sorte(2 + k * 4))
    const y = h * (0.25 + 0.5 * sorte(3 + k * 4))
    const comprido = 0.35 + 0.55 * sorte(4 + k * 4)
    const desce = (sorte(5 + k * 4) - 0.6) * 1.3
    return riscoDe(x, y, Math.min(w - 0.12, x + comprido), Math.min(h - 0.12, Math.max(0.12, y + comprido * desce)), ARRANHAO.largo)
  })
}

function rumo(sorteio: number): readonly [number, number] {
  // O pincel corre quase deitado ou quase em pé, nunca igual: o rumo sai de um vetor, sem seno.
  const deitado = sorteio < 0.45
  const torto = (naVolta(sorteio * 7.3) - 0.5) * 0.8
  const [x, y] = deitado ? [1, torto] : [torto, 1]
  const n = Math.sqrt(x * x + y * y)
  return [x / n, y / n]
}

/** O dono de cada meia casa do ladrilho, e o corte (mais um) que passa nela, se passa. */
const DONO = new Uint8Array(MEIAS * MEIAS)
const CORTE_NA_CASA = new Uint8Array(MEIAS * MEIAS)
PLACAS.forEach(([x, y, w, h], k) => {
  for (let j = 0; j < h * 2; j += 1) for (let i = 0; i < w * 2; i += 1) DONO[((y * 2 + j) % MEIAS) * MEIAS + ((x * 2 + i) % MEIAS)] = k
})
CORTES.forEach((c, k) => {
  for (let j = 0; j < 2; j += 1) for (let i = 0; i < 2; i += 1) {
    const x = Math.floor((c.x + c.sx * (0.25 + i * 0.5)) * 2) & (MEIAS - 1)
    const y = Math.floor((c.y + c.sy * (0.25 + j * 0.5)) * 2) & (MEIAS - 1)
    CORTE_NA_CASA[y * MEIAS + x] = k + 1
  }
})

/** O ponto cai no triângulo do corte? */
function noCorte(c: Corte, x: number, y: number): boolean {
  const tx = curta(x - c.x) * c.sx
  const ty = curta(y - c.y) * c.sy
  return tx >= 0 && ty >= 0 && tx + ty < c.lado
}

function donoDoPonto(x: number, y: number): number {
  const casa = (Math.floor(y * 2) & (MEIAS - 1)) * MEIAS + (Math.floor(x * 2) & (MEIAS - 1))
  const corte = CORTE_NA_CASA[casa]
  if (corte > 0 && noCorte(CORTES[corte - 1], x, y)) return CORTES[corte - 1].para
  return DONO[casa]
}

const DAS_PLACAS: readonly Placa[] = PLACAS.map(([x, y, w, h], k) => {
  const [cosseno, seno] = rumo(hash(k, 3, SEMENTE))
  const lados = ladosDe(contorno(k))
  return {
    x, y, w, h, lados, cosseno, seno,
    tom: TONS[Math.floor(hash(k, 1, SEMENTE) * TONS.length)],
    rebites: rebitesDaPlaca(k, lados),
    riscos: riscosDaPlaca(k),
    altura: Math.floor(hash(k, 2, SEMENTE) * 4),
    sorte: hash(k, 4, SEMENTE),
    gasta: (hash(k, 5, SEMENTE) - 0.5) * 0.36,
  }
})

/** Um remendo: centro, o giro (cosseno e seno) e o contorno em casas, a partir do centro. */
interface Remendo {
  readonly x: number
  readonly y: number
  readonly cosseno: number
  readonly seno: number
  /** Até onde o contorno chega do centro: fora disso nem se mede. */
  readonly alcance: number
  readonly lados: readonly Lado[]
  readonly parafusos: readonly (readonly [number, number])[]
}
function remendo(x: number, y: number, seno: number, pontos: readonly (readonly [number, number])[], parafusos: readonly (readonly [number, number])[]): Remendo {
  return { x, y, seno, cosseno: Math.sqrt(1 - seno * seno), alcance: Math.max(...pontos.map(([a, b]) => Math.sqrt(a * a + b * b))), lados: ladosDe(pontos), parafusos }
}
const REMENDOS: readonly Remendo[] = [
  remendo(7.12, 3.42, 0.052, [[-0.5, -0.56], [0.88, -0.54], [0.86, 0.2], [0.5, 0.57], [-0.86, 0.55], [-0.87, -0.2]], [[-0.46, -0.42], [0.2, -0.42], [0.73, -0.4], [0.72, 0.12], [0.42, 0.42], [-0.2, 0.43], [-0.72, 0.42], [-0.73, -0.16]]),
  remendo(4.62, 7.62, -0.035, [[-0.5, -0.74], [0.26, -0.75], [0.51, -0.48], [0.5, 0.73], [-0.48, 0.75]], [[-0.37, -0.61], [0.2, -0.61], [0.37, -0.4], [0.37, 0.1], [0.37, 0.6], [-0.36, 0.61], [-0.37, 0]]),
  remendo(1.72, 0.94, -0.07, [[-0.8, -0.45], [0.52, -0.44], [0.8, -0.16], [0.81, 0.44], [-0.79, 0.43]], [[-0.67, -0.31], [-0.05, -0.31], [0.46, -0.3], [0.68, 0.0], [0.67, 0.31], [0, 0.3], [-0.66, 0.3]]),
]
/** O degrau do remendo: quanto a sombra dele anda para baixo à direita, em casas, a beira macia dela e o escuro. */
const SOMBRA_DO_REMENDO = { x: 0.06, y: 0.085, macia: 0.05, escuro: 0.55, contato: 0.035 } as const
const PARAFUSO = 0.054

let campos: { readonly mancha: Mapa; readonly umidade: Mapa; readonly nodoa: Mapa; readonly tremorX: Mapa; readonly tremorY: Mapa } | null = null
/** Os campos largos do ladrilho, tabelados na primeira vez: a mancha da tinta, a umidade, a nódoa e o tremor da junta. */
function osCampos(): NonNullable<typeof campos> {
  campos ??= {
    mancha: criarMapa(64, (u, v) => fbm(u, v, 7, 2, SEMENTE + 20)),
    umidade: criarMapa(64, (u, v) => fbm(u, v, 6, 2, SEMENTE + 21)),
    nodoa: criarMapa(256, (u, v) => fbm(u, v, 30, 2, SEMENTE + 3)),
    tremorX: criarMapa(128, (u, v) => gradiente(u * TREMOR.vezes, v * TREMOR.vezes, TREMOR.vezes, SEMENTE + 1) * TREMOR.quanto),
    tremorY: criarMapa(128, (u, v) => gradiente(u * TREMOR.vezes, v * TREMOR.vezes, TREMOR.vezes, SEMENTE + 2) * TREMOR.quanto),
  }
  return campos
}

const marca: MarcaDoRebite = { cabeca: 0, luz: 0 }
const m: MedidaDosLados = { borda: 0, clara: 0, quantoClara: 0, escura: 0, quantoEscura: 0 }

/** A cor da chapa remendada no ponto (u, v) do ladrilho. */
export function texturaChapaEnferrujada(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const { mancha, umidade, nodoa, tremorX, tremorY } = osCampos()
  const x = uu * CASAS + lerMapa(tremorX, uu, vv)
  const y = vv * CASAS + lerMapa(tremorY, uu, vv)
  const larga = lerMapa(mancha, uu, vv)
  const umida = lerMapa(umidade, uu, vv)
  const torta = lerMapa(nodoa, uu, vv)

  // Um dos três remendos, se o ponto cai nele ou na sombra dele.
  let sombra = 0
  for (let k = 0; k < REMENDOS.length; k += 1) {
    const r = REMENDOS[k]
    const dx = curta(x - r.x)
    const dy = curta(y - r.y)
    if (Math.abs(dx) > r.alcance + 0.14 || Math.abs(dy) > r.alcance + 0.14) continue
    const px = dx * r.cosseno + dy * r.seno
    const py = dy * r.cosseno - dx * r.seno
    medirLados(r.lados, px, py, m)
    if (dentroDe(r.lados, px, py)) return empacotar(corDoRemendo(k, r, px, py, larga, umida, torta))
    // Fora dele: o contato escurece em toda a volta, e a sombra é o próprio remendo andado para baixo à direita.
    const contato = 0.5 * passoSuave(SOMBRA_DO_REMENDO.contato, 0, m.borda)
    const ax = px - SOMBRA_DO_REMENDO.x
    const ay = py - SOMBRA_DO_REMENDO.y
    medirLados(r.lados, ax, ay, m)
    const fora = dentroDe(r.lados, ax, ay) ? -m.borda : m.borda
    sombra = Math.max(sombra, contato, passoSuave(SOMBRA_DO_REMENDO.macia, -SOMBRA_DO_REMENDO.macia, fora))
  }
  let k = -sombra * SOMBRA_DO_REMENDO.escuro

  const dono = donoDoPonto(x, y)
  const p = DAS_PLACAS[dono]
  const lx = curta(x - p.x - p.w / 2) + p.w / 2
  const ly = curta(y - p.y - p.h / 2) + p.h / 2
  medirLados(p.lados, lx, ly, m)
  const { borda, clara, quantoClara, escura, quantoEscura } = m

  // A tinta: a mancha larga, o claro de cima à esquerda e a pincelada, com o seco esfregado por cima.
  k += larga * 0.2 + (0.5 - (0.6 * ly) / p.h - (0.4 * lx) / p.w) * 0.15
  let c = larga > 0 ? misturar(p.tom, FRIA, passoSuave(0, 0.5, larga) * 0.65) : misturar(p.tom, QUENTE, passoSuave(0, -0.45, larga) * 0.6)
  const grossa = cerda(lx, ly, p.cosseno, p.seno, 1.1, 4.2, p.sorte, SEMENTE + 4)
  const fina = cerda(lx, ly, p.cosseno, p.seno, 3.6, 13, p.sorte, SEMENTE + 5)
  k += grossa * 0.17 + fina * 0.08 + torta * 0.06
  const seca = passoSuave(0.16, 0.85, grossa * 0.55 + fina * 0.6 + torta * 0.45 + larga * 0.6 + p.gasta + 0.12)
  if (seca > 0) c = misturar(c, RASPADA, seca * 0.38)

  for (let i = 0; i < p.riscos.length; i += 1) {
    const risco = noRisco(p.riscos[i], lx, ly)
    if (risco > 0) c = misturar(c, RASPADA, risco * ARRANHAO.claro)
  }

  // A placa mais alta do lado da luz joga o degrau de sombra nesta; a sujeira junta na beira.
  if (clara < DEGRAU.ate) {
    const passo = clara + 0.03
    const vizinha = quantoClara > 0.7 ? donoDoPonto(x, y - passo) : quantoClara > 0.5 && quantoClara < 0.65 ? donoDoPonto(x - passo, y) : donoDoPonto(x - passo * 0.7, y - passo * 0.7)
    if (DAS_PLACAS[vizinha].altura > p.altura) k -= passoSuave(DEGRAU.ate, 0.01, clara) * DEGRAU.escuro
    else c = misturar(c, RASPADA, passoSuave(BEIRA.clara, BEIRA.clara * 0.45, clara) * quantoClara * limitar01(0.75 + torta * 1.1) * BEIRA.forcaClara)
  }
  if (borda < ENCARDIDO.ate) k -= passoSuave(ENCARDIDO.ate, 0, borda) * ENCARDIDO.forca
  if (escura < BEIRA.escura) k -= passoSuave(BEIRA.escura, 0, escura) * quantoEscura * BEIRA.forcaEscura

  c = comFerrugem(c, borda, ly, lx, p.sorte, umida, torta)

  // Os rebites moram perto da beira: no miolo da placa nem se procura.
  if (borda < REBITE.recuo + REBITE.raio * 4) {
    for (let i = 0; i < p.rebites.length; i += 1) {
      const r = p.rebites[i]
      const dx = lx - r.x
      const dy = ly - r.y
      const longe2 = dx * dx + dy * dy
      if (longe2 > REBITE.raio * REBITE.raio * 16) continue
      const longe = Math.sqrt(longe2)
      if (r.mancha > 0) c = misturar(c, FERRUGEM, passoSuave(REBITE.raio * 4, REBITE.raio * 0.8, longe + torta * 0.05 - Math.max(0, dy) * 0.3) * r.mancha * 0.55)
      if (r.caiu) c = misturar(c, JUNTA, passoSuave(REBITE.raio * 0.95, REBITE.raio * 0.55, longe) * 0.8)
      else {
        rebite(dx, dy, REBITE.raio, REBITE.macio, REBITE.abaulado, marca)
        k += marca.luz * 0.55 + marca.cabeca * 0.04
      }
      break
    }
  }

  c = luz(c, k)
  if (borda < FRESTA.fim) c = misturar(c, JUNTA, passoSuave(FRESTA.fim, FRESTA.fio, borda) * FRESTA.forca)
  return empacotar(c)
}

/** O ponto está dentro do polígono convexo? (do lado de dentro de todos os lados) */
function dentroDe(lados: readonly Lado[], px: number, py: number): boolean {
  for (let k = 0; k < lados.length; k += 1) {
    const l = lados[k]
    if ((py - l.y) * l.dx - (px - l.x) * l.dy < 0) return false
  }
  return true
}

/** A ferrugem da junta: a nódoa de beira torta nos trechos úmidos e o que escorre dela para baixo. */
function comFerrugem(c: Rgb, borda: number, descida: number, lx: number, sorte: number, umida: number, torta: number): Rgb {
  const pega = passoSuave(-0.08, 0.42, umida)
  if (pega <= 0) return c
  const alcance = 0.09 + 0.3 * pega
  const quanto = passoSuave(0.1, 0.9, 1 - borda / alcance + torta * 1.1) * pega * 0.75
  let saida = quanto > 0 ? misturar(c, misturar(FERRUGEM, FERRUGEM_VIVA, passoSuave(0.1, 0.5, torta)), quanto) : c
  if (descida > 0 && descida < ESCORRIDO.ate) {
    // O escorrido: fios de largura e comprimento sorteados ao longo da junta de cima, mais escuros que a nódoa.
    const fio = gradiente(lx * ESCORRIDO.porCasa + sorte * 97, sorte * 53 + descida * 0.25, 64, SEMENTE + 7)
    const comprimento = 0.15 + Math.max(0, fio) * 2.2
    const escorre = passoSuave(0.08, 0.34, fio) * passoSuave(comprimento, comprimento * 0.2, descida) * pega
    if (escorre > 0) saida = misturar(saida, ESCORRIDA, escorre * ESCORRIDO.forca)
  }
  return saida
}

/** O remendo: chapa mais nova e um pouco mais clara, aparafusada por cima, com a grossura à mostra nas beiras. `m` já traz os lados. */
function corDoRemendo(qual: number, r: Remendo, px: number, py: number, larga: number, umida: number, torta: number): Rgb {
  const { borda, clara, quantoClara, escura, quantoEscura } = m
  const grossa = cerda(px, py, 0.8, 0.6, 1.1, 4.2, 0.11 + qual * 0.31, SEMENTE + 4)
  const fina = cerda(px, py, r.seno * 3, r.cosseno, 3.4, 13, 0.37 + qual * 0.21, SEMENTE + 5)
  let c = larga > 0 ? misturar(REMENDO[qual], FRIA, larga * 0.8) : misturar(REMENDO[qual], QUENTE, -larga * 0.8)
  let k = grossa * 0.16 + fina * 0.08 + torta * 0.06 - py * 0.12 - px * 0.05
  c = misturar(c, RASPADA, passoSuave(0.2, 0.85, fina * 0.6 + grossa * 0.5 + torta * 0.45 - py * 0.3 + 0.15) * 0.42)
  // A beira da luz acende; a de costas mostra a grossura escura.
  c = misturar(c, RASPADA, passoSuave(0.042, 0.018, clara) * quantoClara * limitar01(0.85 + torta) * 0.85)
  k -= passoSuave(0.06, 0.028, escura) * quantoEscura * 0.42
  const pega = passoSuave(-0.2, 0.4, umida)
  c = misturar(c, FERRUGEM, passoSuave(0.15, 0.95, 1 - borda / 0.2 + torta * 1.1) * pega * 0.7)
  for (let i = 0; i < r.parafusos.length; i += 1) {
    const dx = px - r.parafusos[i][0]
    const dy = py - r.parafusos[i][1]
    const longe2 = dx * dx + dy * dy
    if (longe2 > 0.04) continue
    rebite(dx, dy, PARAFUSO, REBITE.macio, 1.1, marca)
    k += marca.luz * 0.65 + marca.cabeca * 0.05
    if (hash(qual, i, SEMENTE + 10) > 0.55) c = misturar(c, FERRUGEM, passoSuave(0.17, 0.06, Math.sqrt(longe2) + torta * 0.06 - Math.max(0, dy) * 0.3) * 0.5)
    break
  }
  return misturar(luz(c, k), JUNTA, passoSuave(0.012, 0.002, borda) * 0.8)
}

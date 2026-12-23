/**
 * O TRAÇO DO FIO (22/12/2026, item 16): como se risca a peça fina e comprida que vira linha, o cordão de hera. No passo fixo
 * do `criarTraco` o módulo segue o rumo do trecho que já passou: na curva ele atrasava e abria vão, e na quina cada ponta
 * passava do canto para um lado. Aqui cada módulo é uma CORDA do caminho: as duas pontas do fio caem em cima do risco da mão.
 *
 * - RETA: um módulo a cada `espaco`. CURVA: mais perto um do outro, até `fio.naCurva`, conforme o rumo vira.
 * - QUINA: o fio para nela dos dois lados, e um tufo (`fio.quina`) cobre as duas pontas. O mesmo onde o risco se fecha.
 * - DESENHO: sai do id do objeto (`desenhoDoId`), então o traço sorteia o id até cair no desenho que quer, e nenhum módulo
 *   repete os dois de antes. Metade deles vai de trás para a frente, o que dobra os desenhos sem pintar nada a mais.
 *
 * A linha inteira é refeita a cada passo da mão, porque a conta é barata e a quina só se conhece depois de passar por ela.
 * O que já passou fica parado (o mesmo objeto, a mesma referência): só anda o módulo da ponta, preso à mão.
 */
import type { Carimbo, RegionPoint } from '../types/map'
import { carimboDeCima } from '../regras/carimbosDeCima'
import { desenhoDoId, ESPACO_DO_TRACO_MAX, ESPACO_DO_TRACO_MIN, limitar, normalizarGiro, novoIdDeCarimbo, type FioDoTraco, type OpcoesDoTraco, type Spray } from './carimbos'

// As medidas do caminho, em frações do tamanho do módulo.
/** O caminho guarda um ponto só depois de a mão andar isto: o tremido não vira risco. */
const PASSO_DO_CAMINHO = 0.04
/** O braço, antes e depois, em que se mede se ali há uma quina. */
const BRACO_DA_QUINA = 0.35
/** O trecho entre duas quinas menor que isto não leva módulo: os tufos se encostam. */
const TRECHO_CURTO = 0.45
/** O módulo da ponta só nasce com esta distância do anterior. */
const NASCE_A = 0.1
/** O fim a menos disto do começo fecha a volta, num risco de pelo menos `VOLTA_MINIMA`. */
const FECHA_A = 0.3
const VOLTA_MINIMA = 2.5

/** O rumo que vira ao menos isto (graus) num braço de cada lado é quina; menos que isto, curva. */
const QUINA = 50
/** Até esta virada (graus) de um módulo ao seguinte a emenda não aparece; além dela, os módulos se aproximam. */
const VIRADA_NA_RETA = 14
/** O módulo espremido entre quinas encolhe até aqui, para as pontas não passarem delas. */
const ENCOLHE_ATE = 0.75
/** Sorteios do id até ele cair no desenho da vez. */
const TENTATIVAS_DO_ID = 40

interface Caminho {
  readonly pontos: RegionPoint[]
  /** Quanto a mão tinha andado em cada ponto. */
  readonly arcos: number[]
}

interface ModuloDoFio {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly escala: number
}

function noCaminho({ pontos, arcos }: Caminho, s: number): RegionPoint {
  let b = arcos.length - 1
  if (s <= 0) return pontos[0]
  if (s >= arcos[b]) return pontos[b]
  let a = 0
  while (b - a > 1) {
    const meio = (a + b) >> 1
    if (arcos[meio] <= s) a = meio
    else b = meio
  }
  const t = (s - arcos[a]) / (arcos[b] - arcos[a])
  return { x: pontos[a].x + (pontos[b].x - pontos[a].x) * t, y: pontos[a].y + (pontos[b].y - pontos[a].y) * t }
}

/** O rumo da corda entre dois lugares do caminho, em graus. */
function rumoDaCorda(c: Caminho, de: number, ate: number): number {
  const a = noCaminho(c, de)
  const b = noCaminho(c, ate)
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}

const virada = (a: number, b: number): number => Math.abs(((((b - a) % 360) + 540) % 360) - 180)

/** Onde o risco faz quina: a virada maior de cada canto, com um braço de folga até a seguinte. */
function quinasDoCaminho(c: Caminho, tamanho: number): number[] {
  const braco = BRACO_DA_QUINA * tamanho
  const total = c.arcos[c.arcos.length - 1]
  const achadas = c.arcos
    .filter((s) => s >= braco && s <= total - braco)
    .map((s) => ({ s, vira: virada(rumoDaCorda(c, s - braco, s), rumoDaCorda(c, s, s + braco)) }))
    .filter(({ vira }) => vira >= QUINA)
    .sort((a, b) => b.vira - a.vira)
  const quinas: number[] = []
  for (const { s } of achadas) if (quinas.every((q) => Math.abs(q - s) > braco)) quinas.push(s)
  return quinas.sort((a, b) => a - b)
}

/** O meio de cada módulo entre `de` e `ate` do caminho, do começo ao fim, com uma ponta em cada extremo. */
function meiosDoTrecho(c: Caminho, de: number, ate: number, meia: number, passo: number, naCurva: number, nasceA: number): number[] {
  const fim = ate - meia
  const rumoEm = (s: number) => rumoDaCorda(c, s - meia, s + meia)
  const meios = [de + meia]
  for (;;) {
    const s = meios[meios.length - 1]
    const vira = virada(rumoEm(s), rumoEm(Math.min(s + passo, fim)))
    const proximo = s + (vira <= VIRADA_NA_RETA ? passo : Math.max(naCurva, (passo * VIRADA_NA_RETA) / vira))
    if (proximo >= fim) break
    meios.push(proximo)
  }
  if (fim - meios[meios.length - 1] > nasceA) meios.push(fim)
  return meios
}

/** A linha inteira: os módulos na ordem do risco e os tufos das quinas. */
function linhaDoFio(c: Caminho, tamanho: number, passo: number, naCurva: number, fio: FioDoTraco): { modulos: ModuloDoFio[]; tufos: RegionPoint[] } {
  const total = c.arcos[c.arcos.length - 1]
  const meia = fio.meia * tamanho
  const quinas = quinasDoCaminho(c, tamanho)
  const cortes = [0, ...quinas, total]
  const modulos: ModuloDoFio[] = []
  for (let i = 1; i < cortes.length; i += 1) {
    const [de, ate] = [cortes[i - 1], cortes[i]]
    const trecho = ate - de
    if (trecho <= 2 * meia) {
      if (quinas.length > 0 && trecho < TRECHO_CURTO * tamanho) continue
      const [a, b] = [noCaminho(c, de), noCaminho(c, ate)]
      const escala = quinas.length > 0 ? Math.max(ENCOLHE_ATE, trecho / (2 * meia)) : 1
      modulos.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, rumo: rumoDaCorda(c, de, ate), escala })
      continue
    }
    for (const s of meiosDoTrecho(c, de, ate, meia, passo, naCurva, NASCE_A * tamanho)) {
      const [a, b] = [noCaminho(c, s - meia), noCaminho(c, s + meia)]
      modulos.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, rumo: rumoDaCorda(c, s - meia, s + meia), escala: 1 })
    }
  }
  const tufos = quinas.map((s) => noCaminho(c, s))
  const [a, b] = [noCaminho(c, 0), noCaminho(c, total)]
  if (total > VOLTA_MINIMA * tamanho && Math.hypot(b.x - a.x, b.y - a.y) < FECHA_A * tamanho) tufos.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  return { modulos, tufos }
}

/** O que cada objeto da linha guarda do começo ao fim do gesto, para não trocar de desenho com a mão andando. */
interface NaLinha {
  readonly id: string
  /** Somado ao rumo, em graus. */
  readonly vira: number
}

export function criarTracoDoFio(opcoes: OpcoesDoTraco, fio: FioDoTraco): Spray {
  const sorteio = opcoes.sorteio ?? Math.random
  const novoId = opcoes.novoId ?? novoIdDeCarimbo
  const vagas = opcoes.vagas ?? Infinity
  const { tipo, tamanho, jeito } = opcoes
  const espaco = limitar(opcoes.espaco, ESPACO_DO_TRACO_MIN, ESPACO_DO_TRACO_MAX)
  const passo = Math.max(1, espaco * tamanho)
  // O "Espaço" do painel vale também na curva, na mesma proporção.
  const naCurva = Math.min(passo, Math.max(1, (passo * fio.naCurva) / jeito.espaco))
  /** O tufo tem a medida dele, na mesma escala do módulo. */
  const doTufo = tamanho * ((carimboDeCima(fio.quina)?.casas ?? 1) / (carimboDeCima(tipo)?.casas ?? 1))

  const caminho: Caminho = { pontos: [], arcos: [] }
  const osModulos: NaLinha[] = []
  const osTufos: NaLinha[] = []
  let soltos: readonly Carimbo[] = []

  const decimo = (v: number) => Math.round(v * 10) / 10

  /** O módulo seguinte: um desenho que nenhum dos dois de antes tem. */
  function nascerModulo(): NaLinha {
    const deAntes = osModulos.slice(-Math.min(2, fio.desenhos - 1)).map(({ id }) => desenhoDoId(id, fio.desenhos))
    const livres = Array.from({ length: fio.desenhos }, (_, d) => d).filter((d) => !deAntes.includes(d))
    const daVez = livres[Math.floor(sorteio() * livres.length)]
    let id = novoId()
    for (let i = 0; i < TENTATIVAS_DO_ID && desenhoDoId(id, fio.desenhos) !== daVez; i += 1) id = novoId()
    return { id, vira: sorteio() < 0.5 ? 0 : 180 }
  }

  function refazer(): readonly Carimbo[] {
    const { modulos, tufos } = linhaDoFio(caminho, tamanho, passo, naCurva, fio)
    while (osModulos.length < modulos.length) osModulos.push(nascerModulo())
    while (osTufos.length < tufos.length) osTufos.push({ id: novoId(), vira: Math.floor(sorteio() * 8) * 45 })
    const antes = new Map(soltos.map((c) => [c.id, c]))
    const novos: Carimbo[] = [
      ...modulos.map((m, i) => ({ id: osModulos[i].id, tipo, x: decimo(m.x), y: decimo(m.y), tamanho: decimo(tamanho * m.escala), giro: normalizarGiro(m.rumo + osModulos[i].vira) })),
      ...tufos.map((p, i) => ({ id: osTufos[i].id, tipo: fio.quina, x: decimo(p.x), y: decimo(p.y), tamanho: decimo(doTufo), giro: osTufos[i].vira })),
    ].slice(0, vagas)
    const mudaram: Carimbo[] = []
    const mesmos = soltos.length
    soltos = novos.map((c) => {
      const a = antes.get(c.id)
      if (a !== undefined && a.x === c.x && a.y === c.y && a.giro === c.giro && a.tamanho === c.tamanho) return a
      mudaram.push(c)
      return c
    })
    return mudaram.length > 0 || mesmos === soltos.length ? mudaram : soltos
  }

  function andar(ponto: RegionPoint): readonly Carimbo[] {
    const ultimo = caminho.pontos[caminho.pontos.length - 1]
    caminho.arcos.push(caminho.arcos[caminho.arcos.length - 1] + Math.hypot(ponto.x - ultimo.x, ponto.y - ultimo.y))
    caminho.pontos.push(ponto)
    return refazer()
  }

  const longe = (ponto: RegionPoint): number => {
    const ultimo = caminho.pontos[caminho.pontos.length - 1]
    return Math.hypot(ponto.x - ultimo.x, ponto.y - ultimo.y)
  }

  return {
    // O clique sozinho: um módulo deitado, com o meio no ponto.
    comecar: (ponto) => {
      if (vagas <= 0) return null
      caminho.pontos.push(ponto)
      caminho.arcos.push(0)
      osModulos.push(nascerModulo())
      const primeiro: Carimbo = { id: osModulos[0].id, tipo, x: decimo(ponto.x), y: decimo(ponto.y), tamanho: decimo(tamanho), giro: osModulos[0].vira }
      soltos = [primeiro]
      return primeiro
    },
    passar: (ponto) => (caminho.pontos.length === 0 || longe(ponto) < PASSO_DO_CAMINHO * tamanho ? [] : [...andar(ponto)]),
    soltos: () => soltos,
    espalhou: () => caminho.pontos.length > 1,
    terminar: (ponto) => {
      // Até onde a mão soltou; o clique (a mão nem saiu dele) fica como está.
      if (ponto !== null && caminho.pontos.length > 1 && longe(ponto) > 0) andar(ponto)
    },
  }
}

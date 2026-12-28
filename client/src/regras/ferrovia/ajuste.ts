/**
 * MEXER NA LINHA SEM FAZER BICO (28/12/2026): puxar uma bolinha leva um bom pedaço da linha junto, e "Abrir as curvas" abre só a curva
 * que cabe. O trilho não dobra como o contorno da Água: o trem pede raio (`raio.ts`), e é ele que diz até onde o puxão alcança. Pura.
 */
import { arrastarBolinha, bolinhasDaForma, tirarBolinha } from '../../lib/agua/bolinhas'
import type { RegionPoint } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import { curvasFechadas, ehVolta, linhaDoTrilho, lugarNaLinha, sDaPos, type FormaDoTrilho } from './linha'
import { comPontosPorCasa, curvaEntre, PASSO_DOS_PONTOS } from './tracado'
import { remapearTrechos } from './trechos'

/** Vizinhos mais longe que isto (casas) são cliques do ponto a ponto: ali a curva é a do clique, e só ele se mexe. */
const VAO_DA_MAO = 1.75
/** Bolinhas mais perto que isto não deixam espaço para a curva entre elas: em casas, ou em bitolas. */
const ENTRE_BOLINHAS = 1.5
const ENTRE_BOLINHAS_PELA_BITOLA = 3
/** O puxão alcança `K * raiz(raio * tamanho do puxão)` casas de cada lado. Com menos, a curva passa do raio; com mais, a linha toda anda. */
const ALCANCE_DO_PUXAO = 2.6
const ALCANCE_MINIMO = 3

/** Os pontos que ganham bolinha. À mão, só os que deixam espaço para a curva entre eles; ponto a ponto, todos. */
export function bolinhasDoTrilho(trilho: Pick<Trilho, 'pontos' | 'anel' | 'bitola'>, grid: number): number[] {
  const { pontos, bitola } = trilho
  const linha = linhaDoTrilho(trilho, grid)
  const aMao = linha.total <= VAO_DA_MAO * grid * linha.fim
  const daForma = bolinhasDaForma(pontos, linha.fechada, grid, !aMao)
  if (!aMao) return daForma
  // A volta pequena ainda precisa de três para se mexer nela.
  const longe = Math.min(Math.max(ENTRE_BOLINHAS, ENTRE_BOLINHAS_PELA_BITOLA * bitola) * grid, linha.fechada ? linha.total / 4 : Infinity)
  const ficam: number[] = []
  for (const i of daForma) {
    const daqui = sDaPos(linha, i)
    const ultima = ficam[ficam.length - 1]
    if (ultima !== undefined && !linha.fechada && i === pontos.length - 1) {
      if (ficam.length > 1 && daqui - sDaPos(linha, ultima) < longe) ficam.pop()
      ficam.push(i)
      continue
    }
    if (ultima !== undefined && daqui - sDaPos(linha, ultima) < longe) continue
    if (linha.fechada && ultima !== undefined && linha.total - daqui < longe) continue
    ficam.push(i)
  }
  return ficam
}

/** A distância de cada ponto ao ponto `i` andando pela lista, e o lado: antes dele é negativa. Na volta, pelo caminho mais curto. */
function distanciasAte(pontos: readonly RegionPoint[], i: number, fechada: boolean): { daqui: number[]; antes: number; depois: number } {
  const andado = [0]
  for (let k = 1; k < pontos.length; k += 1) andado.push(andado[k - 1] + Math.hypot(pontos[k].x - pontos[k - 1].x, pontos[k].y - pontos[k - 1].y))
  const [a, z] = [pontos[0], pontos[pontos.length - 1]]
  const cru = andado.map((s) => s - andado[i])
  if (!fechada) return { daqui: cru, antes: andado[i], depois: andado[andado.length - 1] - andado[i] }
  const total = andado[andado.length - 1] + Math.hypot(a.x - z.x, a.y - z.y)
  return { daqui: cru.map((d) => (d > total / 2 ? d - total : d < -total / 2 ? d + total : d)), antes: total / 2, depois: total / 2 }
}

/** Quanto do puxão chega aqui: `u` de 0 (a bolinha) a 1 (o fim do alcance). Sai e chega sem quina. */
const pesoDoPuxao = (u: number): number => (u >= 1 ? 0 : u < 0.5 ? 1 - 2 * u * u : 2 * (1 - u) ** 2)

/**
 * A bolinha `k` (posição em `marcadas`) levada até `alvo`, sempre a partir da forma do começo do arrasto. No traço da mão a linha vem
 * junto num arco do `raio` que o trem pede, até a ponta dela, que não sai do lugar; no ponto a ponto, só o clique se mexe.
 */
export function puxarLinha(pontos: readonly RegionPoint[], marcadas: readonly number[], k: number, alvo: RegionPoint, fechada: boolean, raio: number, grid: number): RegionPoint[] {
  const n = pontos.length
  const i = marcadas[k]
  const vizinhos = [i - 1, i + 1].flatMap((j) => (fechada ? [pontos[(j + n) % n]] : j >= 0 && j < n ? [pontos[j]] : []))
  if (vizinhos.some((v) => Math.hypot(v.x - pontos[i].x, v.y - pontos[i].y) > VAO_DA_MAO * grid)) return arrastarBolinha(pontos, marcadas, k, alvo, fechada)
  const [dx, dy] = [alvo.x - pontos[i].x, alvo.y - pontos[i].y]
  const alcance = Math.max(ALCANCE_MINIMO, ALCANCE_DO_PUXAO * Math.sqrt((raio * Math.hypot(dx, dy)) / grid)) * grid
  const { daqui, antes, depois } = distanciasAte(pontos, i, fechada)
  return pontos.map((p, j) => {
    if (j === i) return { x: alvo.x, y: alvo.y }
    const lado = Math.min(alcance, daqui[j] < 0 ? antes : depois)
    const peso = lado > 0 ? pesoDoPuxao(Math.abs(daqui[j]) / lado) : 0
    return peso === 0 ? p : { x: emDecimos(p.x + dx * peso), y: emDecimos(p.y + dy * peso) }
  })
}

const emDecimos = (v: number): number => Math.round(v * 10) / 10

/**
 * A linha sem a bolinha `k`; `null` = ficaria com menos de `minimo` pontos. No traço da mão saem também os pontos entre ela e as vizinhas:
 * o vão de várias casas ao lado de pontos a cada uma fazia um bico, então o pedaço nasce de novo, com um ponto por casa, e sai e chega no
 * rumo que a linha já tem nas duas. No ponto a ponto só o clique sai, como na água.
 */
export function semBolinha(forma: FormaDoTrilho, marcadas: readonly number[], k: number, minimo: number, grid: number): { pontos: RegionPoint[]; marcadas: number[] } | null {
  const { pontos } = forma
  const linha = linhaDoTrilho(forma, grid)
  const { fechada, total } = linha
  const sem = tirarBolinha(pontos, marcadas, k, fechada, minimo)
  const m = marcadas.length
  // A ponta da linha aberta só a encurta até a vizinha.
  if (sem === null || (!fechada && (k === 0 || k === m - 1)) || pontos.length - sem.pontos.length === 1) return sem
  const [sA, sB] = [marcadas[(k - 1 + m) % m], marcadas[(k + 1) % m]].map((i) => sDaPos(linha, i))
  const [a, b] = [lugarNaLinha(linha, sA), lugarNaLinha(linha, sB)]
  const distancia = Math.hypot(b.x - a.x, b.y - a.y)
  const novos = curvaEntre(a, b, distancia, Math.max(1, Math.round(distancia / (PASSO_DOS_PONTOS * grid))))
    .slice(1, -1)
    .map((p) => ({ x: emDecimos(p.x), y: emDecimos(p.y) }))
  // Na volta, o pedaço que passa pelo começo da lista a deixa começar onde começava: é dali que a ponte e o túnel são medidos.
  const antesDoComeco = fechada && sB <= sA ? Math.round((novos.length * (total - sA)) / (total - sA + sB)) : novos.length
  const depoisDe = sem.marcadas[(k - 1 + m - 1) % (m - 1)] + 1
  const comeco = novos.slice(antesDoComeco)
  return {
    pontos: [...comeco, ...sem.pontos.slice(0, depoisDe), ...novos.slice(0, antesDoComeco), ...sem.pontos.slice(depoisDe)],
    marcadas: sem.marcadas.map((i) => comeco.length + (i < depoisDe ? i : i + antesDoComeco)),
  }
}

/** Na curva aberta na conta, décimos de px já mudariam o raio. */
const emCentesimos = (p: RegionPoint): RegionPoint => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 })

const VOLTAS_DE_ABRIR = 120
/** Abre um pouco além do raio, para o arredondamento não acender o vermelho de novo. */
const FOLGA_DO_RAIO = 1.02
/** A média de cada volta: quantos pontos de cada lado, e o peso deles. */
const VIZINHOS_DA_MEDIA = 3
const PESOS_DA_MEDIA = Array.from({ length: VIZINHOS_DA_MEDIA + 1 }, (_, k) => Math.exp(-(k * k) / (2 * 1.2 * 1.2)))
/** Até quantas casas fora da curva a linha ainda cede, cada vez menos. */
const CEDE_ATE = 5
/** Mais que isto a linha deixaria de ser a que o mestre desenhou: um ponto que anda meio raio, ou o pedaço mexido que perde um quarto. */
const ANDA_ATE = 0.5
const ENCOLHE_ATE = 0.75
const MEXEU = 0.25
/** Curva por curva, quanto de linha de cada lado entra na conta, em raios. */
const FATIA_DA_CURVA = 1.2

const formaDe = (pontos: readonly RegionPoint[], fechada: boolean): FormaDoTrilho => (fechada ? { pontos: [...pontos], anel: true } : { pontos: [...pontos] })

/** A linha com todas as curvas no raio, com as pontas no lugar. `null` = não dá sem desmanchar o desenho. */
function relaxar(comeco: readonly RegionPoint[], fechada: boolean, raio: number, grid: number): RegionPoint[] | null {
  const n = comeco.length
  if (n < 3) return null
  let pontos = [...comeco]
  const andou = (i: number): number => Math.hypot(pontos[i].x - comeco[i].x, pontos[i].y - comeco[i].y) / grid
  const pega = (i: number): RegionPoint => {
    if (fechada) return pontos[((i % n) + n) % n]
    if (i >= 0 && i < n) return pontos[i]
    // Fora da linha aberta ela continua espelhada na ponta: a média não a puxa para dentro.
    const ponta = i < 0 ? pontos[0] : pontos[n - 1]
    const espelho = pontos[Math.min(n - 1, Math.max(0, i < 0 ? -i : 2 * (n - 1) - i))]
    return { x: 2 * ponta.x - espelho.x, y: 2 * ponta.y - espelho.y }
  }
  for (let volta = 0; volta < VOLTAS_DE_ABRIR; volta += 1) {
    const linha = linhaDoTrilho(formaDe(pontos, fechada), grid)
    const curvas = curvasFechadas(linha, raio * FOLGA_DO_RAIO, grid)
    if (curvas.length === 0) {
      let [antes, agora] = [0, 0]
      for (let i = fechada ? 0 : 1; i < n; i += 1) {
        const j = (i - 1 + n) % n
        if (Math.max(andou(i), andou(j)) <= MEXEU) continue
        antes += Math.hypot(comeco[i].x - comeco[j].x, comeco[i].y - comeco[j].y)
        agora += Math.hypot(pontos[i].x - pontos[j].x, pontos[i].y - pontos[j].y)
      }
      return agora < ENCOLHE_ATE * antes ? null : pontos
    }
    const peso = (i: number): number => {
      if (!fechada && (i === 0 || i === n - 1)) return 0
      const s = sDaPos(linha, i)
      const longe = Math.min(
        ...curvas.map(({ de, ate }) => {
          if (s >= de && s <= ate) return 0
          return fechada ? Math.min((de - s + linha.total) % linha.total, (s - ate + linha.total) % linha.total) : Math.max(de - s, s - ate)
        }),
      )
      const d = longe / (CEDE_ATE * grid)
      return d >= 1 ? 0 : 1 - d * d * (3 - 2 * d)
    }
    pontos = pontos.map((p, i) => {
      const forca = peso(i)
      if (forca === 0) return p
      let [x, y, soma] = [0, 0, 0]
      for (let k = -VIZINHOS_DA_MEDIA; k <= VIZINHOS_DA_MEDIA; k += 1) {
        const vizinho = pega(i + k)
        const w = PESOS_DA_MEDIA[Math.abs(k)]
        x += vizinho.x * w
        y += vizinho.y * w
        soma += w
      }
      return { x: p.x + (x / soma - p.x) * forca, y: p.y + (y / soma - p.y) * forca }
    })
    for (let i = 0; i < n; i += 1) if (andou(i) > ANDA_ATE * raio) return null
  }
  return null
}

/** Uma curva só, com a linha em volta dela e sem entrar na curva vizinha. `null` = não coube, ou não melhorou a linha inteira. */
function abrirUma(pontos: readonly RegionPoint[], fechada: boolean, qual: number, raio: number, grid: number): RegionPoint[] | null {
  const n = pontos.length
  const linha = linhaDoTrilho(formaDe(pontos, fechada), grid)
  const curvas = curvasFechadas(linha, raio, grid)
  if (qual >= curvas.length) return null
  const { de, ate } = curvas[qual]
  const largura = FATIA_DA_CURVA * raio * grid
  const folgaDe = (s: number, ateA: number): number => (fechada ? (((s - ateA) % linha.total) + linha.total) % linha.total : s >= ateA ? s - ateA : Infinity)
  const outras = curvas.filter((_, i) => i !== qual)
  const [antes, depois] = [Math.min(largura, ...outras.map((o) => folgaDe(de, o.ate))), Math.min(largura, ...outras.map((o) => folgaDe(o.de, ate)))]
  const [a, b] = [de - antes, ate + depois]
  // A fatia que daria a volta toda é a volta: ela já foi tentada inteira.
  if (fechada && b - a >= linha.total) return null
  const dentro = pontos.flatMap((_, i) => {
    const s = sDaPos(linha, i)
    const la = fechada && s < a ? s + linha.total : fechada && s > b ? s - linha.total : s
    return la >= a && la <= b ? [{ i, la }] : []
  })
  const indices = dentro.sort((x, y) => x.la - y.la).map(({ i }) => i)
  const fatia = relaxar(indices.map((i) => pontos[i]), false, raio, grid)
  if (fatia === null) return null
  const nova = [...pontos]
  indices.forEach((i, j) => (nova[i] = fatia[j]))
  // A emenda da fatia não pode trocar uma curva por um bico.
  const menor = (lista: readonly { raio: number }[]): number => Math.min(Infinity, ...lista.map((c) => c.raio))
  const agora = curvasFechadas(linhaDoTrilho(formaDe(nova, fechada), grid), raio, grid)
  return agora.length < curvas.length && menor(agora) >= menor(curvas) ? nova : null
}

export interface CurvasAbertas {
  /** O mesmo objeto quando nada abriu. */
  readonly trilho: Trilho
  /** As curvas que continuam fechadas: abrir mais uma vez não muda nada. */
  readonly naoCabem: number
}

/** "Abrir as curvas", de uma vez: a linha toda no `raio` (casas) ou, se alguma curva não cabe no espaço dela, só as outras. */
export function comCurvasAbertas(trilho: Trilho, raio: number, grid: number): CurvasAbertas {
  const fechada = ehVolta(trilho)
  if (curvasFechadas(linhaDoTrilho(trilho, grid), raio, grid).length === 0) return { trilho, naoCabem: 0 }
  const { pontos } = trilho
  const espalhada = pontos.some((p, i) => {
    const antes = i > 0 ? pontos[i - 1] : fechada ? pontos[pontos.length - 1] : p
    return Math.hypot(p.x - antes.x, p.y - antes.y) > VAO_DA_MAO * grid
  })
  const comeco = espalhada ? remapearTrechos(trilho, comPontosPorCasa(trilho, grid), grid) : trilho
  const pronta = (lista: readonly RegionPoint[], naoCabem: number): CurvasAbertas => {
    const ultimo = lista.length - 1
    // Todos os pontos nascem de novo: com os velhos no meio, a tela guardaria as bolinhas deles e o resto da linha ficaria sem.
    return { trilho: { ...comeco, pontos: lista.map((p, i) => (!fechada && (i === 0 || i === ultimo) ? { ...p } : emCentesimos(p))) }, naoCabem }
  }
  const tudo = relaxar(comeco.pontos, fechada, raio, grid)
  if (tudo !== null) return pronta(tudo, 0)
  let atual: readonly RegionPoint[] = comeco.pontos
  for (;;) {
    const deAntes = atual
    const quantas = curvasFechadas(linhaDoTrilho(formaDe(atual, fechada), grid), raio, grid).length
    let presas = 0
    // Cada aceite tira uma curva da conta: a que abriu dá o número dela à seguinte. A vizinha aberta dá espaço, então as presas tentam de novo.
    for (let i = 0; i < quantas; i += 1) {
      const nova = abrirUma(atual, fechada, presas, raio, grid)
      if (nova === null) presas += 1
      else atual = nova
    }
    if (atual === deAntes) return atual === comeco.pontos ? { trilho, naoCabem: quantas } : pronta(atual, quantas)
  }
}

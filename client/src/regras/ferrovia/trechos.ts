/**
 * OS TRECHOS DA LINHA (28/12/2026): ponte, túnel, chão e o corte de um pedaço. Todos são medidos pela lista de pontos (índice e
 * fração), então mexer num ponto leva a ponte junto, e a linha continua uma só para o trem. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { JeitoDoTrecho, TrechoDoTrilho, Trilho } from '../../types/mapa/ferrovia'
import { linhaDoTrilho, lugarNaLinha, posDoS, sDaPos, type LinhaDoTrilho } from './linha'
import { PASSO_DOS_PONTOS } from './tracado'

/** Sobra de linha, de ponte ou de túnel menor que isto (casas) some no corte. */
const SOBRA_MINIMA = 1
/** Trecho menor que isto (em índice) não se vê. */
const TRECHO_MINIMO = 0.05
/** Pontos mais longe que isto (casas) mudariam a curva no corte: a linha ganha um ponto por casa antes. */
const VAO_QUE_O_CORTE_AGUENTA = 1.75

type Faixa = readonly [number, number]

/** O pedaço de `a` a `b` em faixas dentro da linha: na volta fechada, o que passa do começo vira duas. */
export function faixasDaLinha(a: number, b: number, fim: number, fechada: boolean): Faixa[] {
  const [de, ate] = a <= b ? [a, b] : [b, a]
  if (!fechada) return de >= fim || ate <= 0 ? [] : [[Math.max(0, de), Math.min(fim, ate)]]
  if (ate - de >= fim) return [[0, fim]]
  const comeco = ((de % fim) + fim) % fim
  const termina = comeco + (ate - de)
  return termina <= fim ? [[comeco, termina]] : [[comeco, fim], [0, termina - fim]]
}

/** Em ordem, sem migalha, com os vizinhos do mesmo jeito juntos. `undefined` = a linha toda no chão. */
function arrumados(trechos: readonly TrechoDoTrilho[]): TrechoDoTrilho[] | undefined {
  const saida: TrechoDoTrilho[] = []
  for (const t of [...trechos].sort((a, b) => a.de - b.de)) {
    if (t.ate - t.de < TRECHO_MINIMO) continue
    const antes = saida[saida.length - 1]
    if (antes !== undefined && antes.jeito === t.jeito && t.de - antes.ate < TRECHO_MINIMO) antes.ate = Math.max(antes.ate, t.ate)
    else saida.push({ ...t })
  }
  return saida.length === 0 ? undefined : saida
}

/** A mesma linha com outros trechos; sem nenhum, o campo sai. */
export function comTrechos(trilho: Trilho, trechos: readonly TrechoDoTrilho[]): Trilho {
  const { trechos: _antes, ...resto } = trilho
  const novos = arrumados(trechos)
  return novos === undefined ? resto : { ...resto, trechos: novos }
}

/**
 * O pedaço de `de` a `ate` (`pos`) vira ponte ou túnel, ou volta ao chão (`null`). O que passa do fim de uma volta segue pelo começo.
 * Do trecho cortado, a sobra de menos de uma casa some: era só a cabeceira de pedra, sem ponte nenhuma entre elas.
 */
export function marcarTrecho(trilho: Trilho, de: number, ate: number, jeito: JeitoDoTrecho | null, grid: number): Trilho {
  const linha = linhaDoTrilho(trilho, grid)
  const { fim, fechada } = linha
  const faixas = faixasDaLinha(de, ate, fim, fechada)
  const inteiros = new Set(trilho.trechos)
  const ficam = faixas.reduce<TrechoDoTrilho[]>(
    (trechos, [a, b]) =>
      trechos.flatMap((t) => (b <= a || t.ate <= a || t.de >= b ? [t] : [...(t.de < a ? [{ ...t, ate: a }] : []), ...(t.ate > b ? [{ ...t, de: b }] : [])])),
    [...(trilho.trechos ?? [])],
  )
  const tamanho = (t: TrechoDoTrilho): number => sDaPos(linha, t.ate) - sDaPos(linha, t.de)
  /** O resto do mesmo trecho do outro lado do começo de uma volta fechada, em px. */
  const doOutroLado = (t: TrechoDoTrilho): number =>
    ficam.reduce((soma, o) => {
      const encosta = (o.ate >= fim && t.de <= 0) || (o.de <= 0 && t.ate >= fim)
      return fechada && o !== t && o.jeito === t.jeito && encosta ? soma + tamanho(o) : soma
    }, 0)
  const semSobras = ficam.filter((t) => inteiros.has(t) || t.jeito === jeito || tamanho(t) + doOutroLado(t) >= SOBRA_MINIMA * grid)
  return comTrechos(trilho, jeito === null ? semSobras : [...semSobras, ...faixas.map(([a, b]) => ({ jeito, de: a, ate: b }))])
}

/** O jeito da linha num lugar da lista de pontos; `null` = no chão. */
export function jeitoNaPos(trechos: readonly TrechoDoTrilho[] | undefined, pos: number): JeitoDoTrecho | null {
  return trechos?.find((t) => pos >= t.de && pos <= t.ate)?.jeito ?? null
}

/** Um pedaço da linha como outra linha, aberta, com a mesma curva e os mesmos trechos. */
function pedaco(trilho: Trilho, linha: LinhaDoTrilho, de: number, ate: number, grid: number): Trilho {
  const { anel: _volta, ...resto } = trilho
  const [sDe, sAte] = [sDaPos(linha, Math.min(de, linha.fim)), sDaPos(linha, Math.min(ate, linha.fim))]
  // Na volta aberta o pedaço passa do fim para o começo: `ate` vem maior que o fim.
  const passa = ate > linha.fim ? sDaPos(linha, ate - linha.fim) : 0
  const tamanho = sAte - sDe + passa
  const noS = (s: number): RegionPoint => {
    const { x, y } = lugarNaLinha(linha, sDe + s)
    return { x, y }
  }
  const n = trilho.pontos.length
  const deDentro: RegionPoint[] = []
  for (let i = Math.floor(de) + 1; i < ate; i += 1) if (i - de > 0.25 && ate - i > 0.25) deDentro.push(trilho.pontos[i % n])
  const contorno = [noS(0), ...deDentro, passa > 0 || !linha.fechada || ate < linha.fim ? noS(tamanho) : noS(tamanho - 1e-6)]
  const longe = contorno.some((p, i) => i > 0 && Math.hypot(p.x - contorno[i - 1].x, p.y - contorno[i - 1].y) > VAO_QUE_O_CORTE_AGUENTA * grid)
  const vaos = Math.max(1, Math.round(tamanho / (PASSO_DOS_PONTOS * grid)))
  const pontos = longe ? Array.from({ length: vaos + 1 }, (_, k) => noS((tamanho * k) / vaos)) : contorno
  const nova: Trilho = { ...resto, pontos }
  const linhaNova = linhaDoTrilho(nova, grid)
  const trechos = (trilho.trechos ?? []).flatMap((t) =>
    [0, linha.fechada ? linha.total : null].flatMap((volta) => {
      if (volta === null) return []
      const a = Math.max(0, sDaPos(linha, t.de) + volta - sDe)
      const b = Math.min(tamanho, sDaPos(linha, t.ate) + volta - sDe)
      return b <= a ? [] : [{ jeito: t.jeito, de: posDoS(linhaNova, a), ate: posDoS(linhaNova, b) }]
    }),
  )
  return comTrechos(nova, trechos)
}

/**
 * Tira o pedaço de `de` a `ate` (`pos`). Da linha aberta sobram zero, uma ou duas, na ordem do sentido de ida; a volta fechada abre e
 * continua uma. A primeira que sobra guarda o `id`; a segunda usa `idNovo`. Sobra de menos de uma casa some.
 */
export function cortarTrecho(trilho: Trilho, de: number, ate: number, grid: number, idNovo: () => string): Trilho[] {
  const linha = linhaDoTrilho(trilho, grid)
  const [a, b] = de <= ate ? [de, ate] : [ate, de]
  const cabe = (t: Trilho): boolean => linhaDoTrilho(t, grid).total >= SOBRA_MINIMA * grid
  if (linha.fechada) {
    if (b - a >= linha.fim) return []
    const comeco = ((b % linha.fim) + linha.fim) % linha.fim
    return [pedaco(trilho, linha, comeco, comeco + linha.fim - (b - a), grid)].filter(cabe)
  }
  const [x, y] = [Math.max(0, a), Math.min(linha.fim, b)]
  if (y <= 0 || x >= linha.fim) return [trilho]
  const sobras = [x > 0 ? pedaco(trilho, linha, 0, x, grid) : null, y < linha.fim ? pedaco(trilho, linha, y, linha.fim, grid) : null]
  return sobras.flatMap((t) => (t !== null && cabe(t) ? [t] : [])).map((t, i) => (i === 0 ? t : { ...t, id: idNovo() }))
}

/** Só o pedaço de `de` a `ate`, com os trechos dele. */
export function soOPedaco(trilho: Trilho, de: number, ate: number, grid: number): Trilho {
  return pedaco(trilho, linhaDoTrilho(trilho, grid), de, ate, grid)
}

/**
 * Os trechos na lista nova de pontos. Os pontos que ficaram são reconhecidos pelo próprio objeto; no que mudou, a mesma quantidade de
 * pontos é o mesmo ponto no lugar novo, e outra quantidade vai pela distância andada.
 */
export function remapearTrechos(antes: Trilho, depois: RegionPoint[], grid: number): Trilho {
  const nova: Trilho = { ...antes, pontos: depois }
  if (antes.trechos === undefined) return nova
  const velhos = antes.pontos
  if (velhos.length === depois.length) return nova
  const menor = Math.min(velhos.length, depois.length)
  let iguais = 0
  while (iguais < menor && velhos[iguais] === depois[iguais]) iguais += 1
  let doFim = 0
  while (doFim < menor - iguais && velhos[velhos.length - 1 - doFim] === depois[depois.length - 1 - doFim]) doFim += 1
  const [de, para] = [linhaDoTrilho(antes, grid), linhaDoTrilho(nova, grid)]
  const ateAqui = Math.max(0, iguais - 1)
  const [daquiAntes, daquiDepois] = [Math.min(de.fim, velhos.length - doFim), Math.min(para.fim, depois.length - doFim)]
  const [s0, s1] = [sDaPos(de, ateAqui), sDaPos(de, daquiAntes)]
  const [z0, z1] = [sDaPos(para, ateAqui), sDaPos(para, daquiDepois)]
  const novoIndice = new Map(depois.map((p, i) => [p, i]))
  const levar = (pos: number): number => {
    if (pos <= ateAqui) return pos
    if (pos >= daquiAntes) return Math.min(para.fim, pos - daquiAntes + daquiDepois)
    const i = Math.floor(pos)
    const [a, b] = [novoIndice.get(velhos[i]), novoIndice.get(velhos[i + 1])]
    if (a !== undefined && b === a + 1) return a + pos - i
    const t = s1 > s0 ? (sDaPos(de, pos) - s0) / (s1 - s0) : 0
    return posDoS(para, z0 + (z1 - z0) * t)
  }
  return comTrechos(nova, antes.trechos.map((t) => ({ ...t, de: levar(t.de), ate: levar(t.ate) })))
}

/**
 * A MURALHA POR PARTES (P32): torre na quina e a cada trecho longo, portão onde a rua passa, e o muro em pedaços curtos. As
 * partes saem da linha do mestre e das ruas de agora: a rua puxada depois ganha portão sozinha. Veio do protótipo aprovado
 * (`docs/design/cidades/fonte/muralha.js`), com os mesmos números. Medida em casas da grade da cidade. Pura.
 */
import type { MuralhaDoMapa, PecaDoMuro } from '../../types/mapa/cidade'
import { ehDaPraca } from './becos'
import { caixaDosPontos, caixasSeTocam, comprimento, cruzamentoDosTrechos, curto, distanciaAoTrecho, entre, medirLinha, mistura, type Ponto } from './contas'
import { PORTAO, TORRE, TRECHO } from './modelos'
import { linhaDaMuralha, type RuaDaCena } from './terreno'

export type MedidasDaMuralha = Pick<MuralhaDoMapa, 'largura' | 'cadaTorre' | 'quina'>
export const MURALHA_PADRAO: Readonly<MedidasDaMuralha> = { largura: 2, cadaTorre: 20, quina: 25 }
/** Os limites do cartão e da leitura do arquivo. */
export const LIMITES_DA_MURALHA: Readonly<Record<keyof MedidasDaMuralha, readonly [minimo: number, maximo: number]>> = { largura: [1.5, 4], cadaTorre: [10, 60], quina: [10, 80] }

/** O traço de uma muralha, já com as medidas: é dele que saem as partes. */
export type TracoDaMuralha = Pick<MuralhaDoMapa, 'p' | 'fechada'> & MedidasDaMuralha

/** As duas torres que apertam o portão. */
const RAIO_DO_TORREAO = 1.5
const MENOR_TORRE = 1.8
/** Do vão do portão até onde outra torre já não cabe. */
const PERTO_DO_PORTAO = RAIO_DO_TORREAO * 2.6
/** A torre da reta encosta na quina leve a menos que isto. */
const ENCOSTA_NA_QUINA = 3
/** Lado de um pedaço de muro: é o que a jogadora descobre de cada vez. */
const PEDACO = 4
const MENOR_PEDACO = 0.05

/** Dois centésimos empatados não dependem do erro da conta: sem isto, mexer num canto movia a torre do outro lado em 0,01. */
const firme = (v: number): number => curto(v - 1e-6)

/** Onde uma passagem fica na linha: `s` até o meio dela, e a abertura. É o que basta para refazer o muro sem saber das ruas. */
export interface VaoDaMuralha {
  readonly s: number
  readonly vao: number
}

export interface PartesDaMuralha {
  readonly torres: readonly { readonly x: number; readonly y: number; readonly raio: number }[]
  /** O vão de cada portão, com as duas pontas dele. */
  readonly vaos: readonly (VaoDaMuralha & { readonly pontas: readonly [Ponto, Ponto] })[]
  readonly panos: readonly (readonly [Ponto, Ponto])[]
}

/** Onde as ruas cruzam o muro. O beco acaba na pedra, e a volta da praça não sai da cidade. */
function cruzamentos(linha: readonly Ponto[], ate: readonly number[], ruas: readonly RuaDaCena[], distancia: (a: number, b: number) => number): VaoDaMuralha[] {
  const vaos: { s: number; vao: number }[] = []
  const inteira = caixaDosPontos(linha)
  for (const rua of ruas) {
    if (rua.beco || ehDaPraca(rua) || !caixasSeTocam(inteira, caixaDosPontos(rua.linha, 0.01))) continue
    for (let i = 1; i < linha.length; i += 1) {
      const [a, b] = [linha[i - 1], linha[i]]
      const caixa = caixaDosPontos([a, b])
      for (let k = 1; k < rua.linha.length; k += 1) {
        const [c, d] = [rua.linha[k - 1], rua.linha[k]]
        if (!caixasSeTocam(caixa, caixaDosPontos([c, d], 0.01))) continue
        const onde = cruzamentoDosTrechos(a, b, c, d)
        if (onde === null) continue
        const seno = Math.abs((b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])) / ((ate[i] - ate[i - 1]) * comprimento(d[0] - c[0], d[1] - c[1]))
        const s = ate[i - 1] + comprimento(onde[0] - a[0], onde[1] - a[1])
        const vao = (rua.largura + 1) / Math.max(0.55, seno)
        const junto = vaos.find((p) => distancia(p.s, s) < (p.vao + vao) / 2 + 1)
        // Dois cruzamentos colados (a rua que passa bem na quina, duas ruas juntas) viram um portão só, mais largo.
        if (junto === undefined) vaos.push({ s, vao })
        else junto.vao = Math.max(junto.vao, 2 * distancia(junto.s, s) + vao)
      }
    }
  }
  return vaos
}

/** As quinas que ganham torre e as leves, pela distância no muro. A ponta da muralha aberta é sempre forte. */
function quinas({ p, fechada, quina }: TracoDaMuralha, ate: readonly number[]): { readonly fortes: number[]; readonly leves: number[] } {
  const fortes: number[] = []
  const leves: number[] = []
  const n = p.length
  for (let i = 0; i < n; i += 1) {
    const [a, b, c] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n]]
    const virada = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))
    const graus = ((virada > Math.PI ? Math.PI * 2 - virada : virada) * 180) / Math.PI
    const naPonta = !fechada && (i === 0 || i === n - 1)
    ;(naPonta || graus > quina ? fortes : leves).push(ate[i])
  }
  return { fortes, leves }
}

/** Passagem menor que isto, em casas, não é portão. */
const MENOR_VAO = 0.5

export function partesDaMuralha(m: TracoDaMuralha, ruas: readonly RuaDaCena[]): PartesDaMuralha {
  return partesComOsVaos(m, ({ linha, ate, L, distancia }) => cruzamentos(linha, ate, ruas, distancia).map(({ s, vao }) => ({ s, vao: Math.min(vao, L / 2) })))
}

interface LinhaMedida {
  readonly linha: readonly Ponto[]
  readonly ate: readonly number[]
  readonly L: number
  readonly distancia: (a: number, b: number) => number
}

function partesComOsVaos(m: TracoDaMuralha, acharVaos: (medida: LinhaMedida) => readonly VaoDaMuralha[]): PartesDaMuralha {
  const linha = linhaDaMuralha(m)
  const medida = medirLinha(linha)
  const L = medida.total
  const ate = [0]
  for (let i = 1; i < linha.length; i += 1) ate.push(ate[i - 1] + comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]))
  const distancia = (a: number, b: number): number => (m.fechada ? Math.min(Math.abs(a - b), L - Math.abs(a - b)) : Math.abs(a - b))
  const em = (s: number): Ponto => {
    const [x, y] = medida.em(m.fechada ? ((s % L) + L) % L : entre(s, 0, L))
    return [firme(x), firme(y)]
  }

  // De ponta a ponta do vão, e não na direção do lado: o portão em cima de uma quina leve não deixa fresta.
  const portoes = acharVaos({ linha, ate, L, distancia })
    .map(({ s, vao }) => ({ s, vao, pontas: [em(s - vao / 2), em(s + vao / 2)] as const })) // as const: o par como tupla
    .filter(({ pontas: [a, b] }) => comprimento(b[0] - a[0], b[1] - a[1]) > MENOR_VAO)
  const torres: { readonly x: number; readonly y: number; readonly raio: number }[] = []
  const noPortao = (s: number, folga: number): boolean => portoes.some((p) => distancia(p.s, s) <= p.vao / 2 + folga)
  const porTorre = (s: number, raio: number): void => {
    const [x, y] = em(s)
    torres.push({ x, y, raio })
  }
  for (const p of portoes) for (const lado of [-1, 1]) porTorre(p.s + lado * (p.vao / 2 + RAIO_DO_TORREAO * 0.8), RAIO_DO_TORREAO)

  // Entre duas quinas fortes, torres a cada tantas casas, encostadas nas quinas leves.
  const { fortes, leves } = quinas(m, ate)
  const raio = curto(Math.max(MENOR_TORRE, m.largura / 2 + 1))
  for (const s of fortes) if (!noPortao(s, PERTO_DO_PORTAO)) porTorre(s, raio)
  if (fortes.length === 0 && !noPortao(0, 4)) porTorre(0, raio)
  const cortes = fortes.length === 0 ? [[0, L]] : fortes.flatMap((s, i) => (i + 1 < fortes.length ? [[s, fortes[i + 1]]] : m.fechada ? [[s, fortes[0] + L]] : []))
  for (const [s0, s1] of cortes) {
    const quantas = Math.ceil((s1 - s0) / m.cadaTorre - 0.01)
    for (let k = 1; k < quantas; k += 1) {
      const s = s0 + ((s1 - s0) * k) / quantas
      const onde = leves.find((v) => Math.min(Math.abs(v - s), Math.abs(v + L - s)) < ENCOSTA_NA_QUINA) ?? s
      if (!noPortao(onde, PERTO_DO_PORTAO)) porTorre(onde, raio)
    }
  }
  return { torres, vaos: portoes, panos: panosDaMuralha(linha, ate, portoes, L, m.fechada) }
}

/** O muro sem os vãos dos portões, um pedaço por lado. */
function panosDaMuralha(linha: readonly Ponto[], ate: readonly number[], portoes: readonly VaoDaMuralha[], L: number, fechada: boolean): [Ponto, Ponto][] {
  const vaos = portoes.flatMap(({ s, vao }) => {
    const [a, b] = [s - vao / 2, s + vao / 2]
    return fechada ? [[a, b], [a + L, b + L], [a - L, b - L]] : [[a, b]]
  })
  return linha.slice(1).flatMap((fim, i) => {
    const inicio = linha[i]
    const comp = ate[i + 1] - ate[i]
    let livres = [[ate[i], ate[i + 1]]]
    for (const [a, b] of vaos) livres = livres.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([u, v]) => v - u > MENOR_PEDACO))
    const em = (s: number): Ponto => [mistura(inicio[0], fim[0], (s - ate[i]) / comp), mistura(inicio[1], fim[1], (s - ate[i]) / comp)]
    return livres.map(([p, q]): [Ponto, Ponto] => [em(p), em(q)])
  })
}

/** O giro em meia volta: a peça não conta para que lado o mestre riscou. */
const giroDoTrecho = ([ax, ay]: Ponto, [bx, by]: Ponto): number => {
  const giro = Math.atan2(by - ay, bx - ax)
  const meia = giro > Math.PI / 2 ? giro - Math.PI : giro <= -Math.PI / 2 ? giro + Math.PI : giro
  return Math.round(meia * 1e4) / 1e4
}

/** `queda` = quanto o chão cai à esquerda de quem anda de `a` para `b`, na tela; negativa, à direita. O giro em meia volta pode virar o lado. */
function pecaReta(tipo: number, a: Ponto, b: Ponto, largura: number, queda = 0): PecaDoMuro {
  const giro = giroDoTrecho(a, b)
  const reta: PecaDoMuro = [tipo, firme((a[0] + b[0]) / 2), firme((a[1] + b[1]) / 2), giro, firme(comprimento(b[0] - a[0], b[1] - a[1])), largura]
  const virou = Math.cos(giro) * (b[0] - a[0]) + Math.sin(giro) * (b[1] - a[1]) < 0
  return queda === 0 ? reta : [reta[0], reta[1], reta[2], reta[3], reta[4], reta[5], curto(virou ? -queda : queda)]
}

/** A queda de cada peça do muro que segura um degrau, para `pecasDaMuralha`; 0 = o mesmo chão dos dois lados. A cidade fica do lado de dentro da volta. */
export function quedaDaMuralha({ p, fechada, degrau = 0 }: Pick<MuralhaDoMapa, 'p' | 'fechada' | 'degrau'>): number {
  if (degrau === 0) return 0
  const dobroDaArea = p.reduce((soma, [x, y], i) => soma + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)
  return fechada && dobroDaArea < 0 ? degrau : -degrau
}

/** O muro em peças curtas, partido também no meio das torres; depois as torres e os portões. */
export function pecasDaMuralha({ torres, vaos, panos }: PartesDaMuralha, largura: number, queda = 0): PecaDoMuro[] {
  const trechos = panos.flatMap(([a, b]) => {
    const comp = comprimento(b[0] - a[0], b[1] - a[1])
    const nasTorres = torres.filter((t) => distanciaAoTrecho(t.x, t.y, a[0], a[1], b[0], b[1]) < 0.1).map((t) => comprimento(t.x - a[0], t.y - a[1]) / comp).filter((t) => t * comp > 0.5 && (1 - t) * comp > 0.5)
    const cortes = [0, ...nasTorres.sort((p, q) => p - q), 1]
    return cortes.slice(1).flatMap((t1, i) => {
      const t0 = cortes[i]
      const n = Math.max(1, Math.round(((t1 - t0) * comp) / PEDACO))
      const em = (k: number): Ponto => {
        const t = mistura(t0, t1, k / n)
        return [mistura(a[0], b[0], t), mistura(a[1], b[1], t)]
      }
      return Array.from({ length: n }, (_, k) => pecaReta(TRECHO, em(k), em(k + 1), largura, queda))
    })
  })
  return [
    ...trechos,
    ...torres.map((t): PecaDoMuro => [TORRE, t.x, t.y, 0, curto(t.raio * 2), curto(t.raio * 2)]),
    ...vaos.map(({ pontas: [a, b] }) => pecaReta(PORTAO, a, b, largura, queda)),
  ]
}

/**
 * As peças dela como se estes portões não existissem. É a conta do gesto, de novo: só alisar a passagem deixaria no muro os
 * tamanhos de pedaço que ela cria em volta, e por eles se acharia o portão que o mestre esconde.
 */
export function pecasSemOsPortoes(m: MuralhaDoMapa, sairam: ReadonlySet<string>): readonly PecaDoMuro[] {
  const ficam = m.portoes.flatMap(([id, , , s, vao]) => (sairam.has(id) ? [] : [{ s, vao }]))
  return mesmasPecas(m.pecas, pecasDaMuralha(partesComOsVaos(m, () => ficam), m.largura, quedaDaMuralha(m)))
}

const mesmaPeca = (a: PecaDoMuro, b: PecaDoMuro): boolean => a.length === b.length && a.every((v, i) => v === b[i])

/** A peça igual continua a MESMA tupla, e a lista igual a mesma lista: o desenho e as paredes só refazem o que é outro. */
export function mesmasPecas(antes: readonly PecaDoMuro[], agora: readonly PecaDoMuro[]): readonly PecaDoMuro[] {
  if (antes.length === 0) return agora
  const chave = ([tipo, x, y]: PecaDoMuro): string => `${tipo}|${x}|${y}`
  const velhas = new Map(antes.map((p) => [chave(p), p]))
  const novas = agora.map((p) => {
    const velha = velhas.get(chave(p))
    return velha !== undefined && mesmaPeca(velha, p) ? velha : p
  })
  return novas.length === antes.length && novas.every((p, i) => p === antes[i]) ? antes : novas
}

/** As muralhas do gesto com o que não mudou no MESMO objeto; tudo igual: a própria lista de antes. */
export function mesmasMuralhas(antes: readonly MuralhaDoMapa[], agora: readonly MuralhaDoMapa[]): readonly MuralhaDoMapa[] {
  const velhas = new Map(antes.map((m) => [m.id, m]))
  const novas = agora.map((m) => {
    const velha = velhas.get(m.id)
    if (velha === undefined || velha === m) return m
    const pecas = mesmasPecas(velha.pecas, m.pecas)
    const igual = pecas === velha.pecas && JSON.stringify([velha.p, velha.fechada, velha.largura, velha.cadaTorre, velha.quina, velha.portoes]) === JSON.stringify([m.p, m.fechada, m.largura, m.cadaTorre, m.quina, m.portoes])
    return igual ? velha : { ...m, pecas }
  })
  return novas.length === antes.length && novas.every((m, i) => m === antes[i]) ? antes : novas
}

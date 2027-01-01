/**
 * A MURALHA POR PARTES (P32): torre na quina e a cada trecho longo, portão onde a rua passa, e o muro em pedaços curtos. As
 * partes saem da linha do mestre e das ruas de agora: a rua puxada depois ganha portão sozinha. Veio do protótipo aprovado
 * (`docs/design/cidades/fonte/muralha.js`), com os mesmos números. Medida em casas da grade da cidade. Pura.
 */
import type { LugarNoMuro, MuralhaDoMapa, PecaDoMuro } from '../../types/mapa/cidade'
import { ehDaPraca } from './becos'
import { caixaDosPontos, caixasSeTocam, comprimento, cruzamentoDosTrechos, curto, distanciaAoTrecho, entre, medirLinha, mistura, type Ponto } from './contas'
import { PORTAO, TORRE, TRECHO } from './modelos'
import { linhaDaMuralha, type RuaDaCena } from './terreno'

export type MedidasDaMuralha = Pick<MuralhaDoMapa, 'largura' | 'cadaTorre' | 'quina'>
export const MURALHA_PADRAO: Readonly<MedidasDaMuralha> = { largura: 2, cadaTorre: 20, quina: 25 }
/** Os limites do cartão e da leitura do arquivo. */
export const LIMITES_DA_MURALHA: Readonly<Record<keyof MedidasDaMuralha, readonly [minimo: number, maximo: number]>> = { largura: [1.2, 6], cadaTorre: [8, 60], quina: [10, 80] }

/** O traço de uma muralha, já com as medidas e com o que o mestre pôs e tirou à mão: é dele que saem as partes. */
export type TracoDaMuralha = Pick<MuralhaDoMapa, 'p' | 'fechada' | 'tiradas' | 'postas' | 'portoesPostos' | 'naAgua'> & MedidasDaMuralha

/** As duas torres que apertam o portão. */
export const RAIO_DO_TORREAO = 1.5
const MENOR_TORRE = 1.8
/** Do vão do portão até onde outra torre já não cabe. */
const PERTO_DO_PORTAO = RAIO_DO_TORREAO * 2.6
/** A torre da reta encosta na quina leve a menos que isto. */
const ENCOSTA_NA_QUINA = 3
/** O portão que o mestre põe onde rua nenhuma passa: uma carroça entra. */
export const VAO_DO_PORTAO_POSTO = 4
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

/** `s` = onde ela fica, em casas andadas na linha. `de`: a conta a pôs, o mestre a pôs, ou ela aperta um portão. */
export interface TorreDaMuralha {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly s: number
  readonly de: 'conta' | 'mao' | 'portao'
}

export interface PartesDaMuralha {
  readonly torres: readonly TorreDaMuralha[]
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
  return partesComOsVaos(m, ({ linha, ate, L, distancia }) => {
    const vaos = cruzamentos(linha, ate, ruas, distancia).map(({ s, vao }) => ({ s, vao: Math.min(vao, L / 2) }))
    const posto = Math.min(VAO_DO_PORTAO_POSTO, L / 2)
    for (const lugar of m.portoesPostos ?? []) {
      const s = andadoNoMuro(ate, lugar)
      // A rua que passou a cruzar ali já abriu o portão dela.
      if (!vaos.some((v) => distancia(v.s, s) < (v.vao + posto) / 2 + 1)) vaos.push({ s, vao: posto })
    }
    return vaos
  })
}

/** As torres desta muralha como ela está no mapa, sem precisar das ruas. */
export const torresDaMuralha = (m: MuralhaDoMapa): readonly TorreDaMuralha[] => partesComOsVaos(m, () => m.portoes.map(([, , , s, vao]) => ({ s, vao }))).torres

/** Quanto se anda na linha até este lugar. O lado que não existe mais vale o último. */
export function andadoNoMuro(ate: readonly number[], [lado, parte]: LugarNoMuro): number {
  const k = Math.min(lado, ate.length - 2)
  return ate[k] + (ate[k + 1] - ate[k]) * parte
}
/** O comprimento andado até cada quina da linha. */
export function andadoAteCadaQuina(linha: readonly Ponto[]): readonly number[] {
  const ate = [0]
  for (let i = 1; i < linha.length; i += 1) ate.push(ate[i - 1] + comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]))
  return ate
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
  const ate = andadoAteCadaQuina(linha)
  const distancia = (a: number, b: number): number => (m.fechada ? Math.min(Math.abs(a - b), L - Math.abs(a - b)) : Math.abs(a - b))
  const em = (s: number): Ponto => {
    const [x, y] = medida.em(m.fechada ? ((s % L) + L) % L : entre(s, 0, L))
    return [firme(x), firme(y)]
  }

  // Onde o muro para na água não há pedra, torre nem portão.
  const molhados = m.naAgua ?? []
  const naAgua = (s: number): boolean => molhados.some(([de, fim]) => s > de + NA_BEIRA_DA_AGUA && s < fim - NA_BEIRA_DA_AGUA)

  // De ponta a ponta do vão, e não na direção do lado: o portão em cima de uma quina leve não deixa fresta.
  const portoes = acharVaos({ linha, ate, L, distancia })
    .filter(({ s }) => !naAgua(s))
    .map(({ s, vao }) => ({ s, vao, pontas: [em(s - vao / 2), em(s + vao / 2)] as const })) // as const: o par como tupla
    .filter(({ pontas: [a, b] }) => comprimento(b[0] - a[0], b[1] - a[1]) > MENOR_VAO)
  const torres: TorreDaMuralha[] = []
  const noPortao = (s: number, folga: number): boolean => portoes.some((p) => distancia(p.s, s) <= p.vao / 2 + folga)
  const porTorre = (s: number, raio: number, de: TorreDaMuralha['de'] = 'conta'): void => {
    if (naAgua(m.fechada ? ((s % L) + L) % L : s)) return
    const [x, y] = em(s)
    torres.push({ x, y, raio, s, de })
  }
  for (const p of portoes) for (const lado of [-1, 1]) porTorre(p.s + lado * (p.vao / 2 + RAIO_DO_TORREAO * 0.8), RAIO_DO_TORREAO, 'portao')

  // Entre duas quinas fortes, torres a cada tantas casas, encostadas nas quinas leves.
  const { fortes: dasQuinas, leves } = quinas(m, ate)
  const raio = curto(Math.max(MENOR_TORRE, m.largura / 2 + 1))
  // O muro que para na água acaba numa torre, com o pé na margem: no meio do rio estreito as duas se encostavam e fechavam a passagem.
  const pontas = molhados.flatMap(([de, fim]) => [de - raio * NA_MARGEM, fim + raio * NA_MARGEM]).filter((s) => s > NA_BEIRA_DA_AGUA && s < L - NA_BEIRA_DA_AGUA)
  const fortes = pontas.length === 0 ? dasQuinas : [...dasQuinas, ...pontas].sort((a, b) => a - b)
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
  const passagens = [...portoes, ...molhados.map(([de, fim]) => ({ s: (de + fim) / 2, vao: fim - de }))]
  return { torres: comAsTorresDaMao(torres, m, ate, { distancia, noPortao, naAgua, em, raio }), vaos: portoes, panos: panosDaMuralha(linha, ate, passagens, L, m.fechada) }
}
/** Da beira da água até onde o muro ainda é muro. */
const NA_BEIRA_DA_AGUA = 0.05
/** Quanto do raio a torre da beira recua para a margem. */
const NA_MARGEM = 0.7

interface ContaDasTorres {
  readonly distancia: (a: number, b: number) => number
  readonly noPortao: (s: number, folga: number) => boolean
  readonly naAgua: (s: number) => boolean
  readonly em: (s: number) => Ponto
  readonly raio: number
}
/** A torre da passagem só sai com a marca em cima dela: a marca de uma vizinha não a leva. Em casas. */
const EM_CIMA_DELA = 1
/** Sem as que o mestre tirou e com as que ele pôs. A marca tira a torre da conta mais perto dela: mudar a distância entre as torres não traz a tirada de volta. */
function comAsTorresDaMao(torres: readonly TorreDaMuralha[], { tiradas = [], postas = [], cadaTorre }: TracoDaMuralha, ate: readonly number[], { distancia, noPortao, naAgua, em, raio }: ContaDasTorres): readonly TorreDaMuralha[] {
  if (tiradas.length + postas.length === 0) return torres
  const sairam = new Set<TorreDaMuralha>()
  for (const lugar of tiradas) {
    const s = andadoNoMuro(ate, lugar)
    const dela = torres.filter((t) => !sairam.has(t) && distancia(t.s, s) <= (t.de === 'conta' ? cadaTorre / 2 + 1 : EM_CIMA_DELA)).sort((a, b) => distancia(a.s, s) - distancia(b.s, s))[0]
    if (dela !== undefined) sairam.add(dela)
  }
  const ficam = torres.filter((t) => !sairam.has(t))
  for (const lugar of postas) {
    const s = andadoNoMuro(ate, lugar)
    if (naAgua(s) || noPortao(s, RAIO_DO_TORREAO) || ficam.some((t) => distancia(t.s, s) < raio)) continue
    const [x, y] = em(s)
    ficam.push({ x, y, raio, s, de: 'mao' })
  }
  return ficam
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

const deQueEFeita = (m: MuralhaDoMapa): string => JSON.stringify([m.p, m.fechada, m.largura, m.cadaTorre, m.quina, m.portoes, m.tiradas, m.postas, m.portoesPostos, m.naAgua])

/** As muralhas do gesto com o que não mudou no MESMO objeto; tudo igual: a própria lista de antes. */
export function mesmasMuralhas(antes: readonly MuralhaDoMapa[], agora: readonly MuralhaDoMapa[]): readonly MuralhaDoMapa[] {
  const velhas = new Map(antes.map((m) => [m.id, m]))
  const novas = agora.map((m) => {
    const velha = velhas.get(m.id)
    if (velha === undefined || velha === m) return m
    const pecas = mesmasPecas(velha.pecas, m.pecas)
    const igual = pecas === velha.pecas && deQueEFeita(velha) === deQueEFeita(m)
    return igual ? velha : { ...m, pecas }
  })
  return novas.length === antes.length && novas.every((m, i) => m === antes[i]) ? antes : novas
}

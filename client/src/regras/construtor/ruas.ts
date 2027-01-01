/** OS GESTOS DA RUA: puxar, curvar, dividir, juntar e apagar um trecho. Quem chama é a tela; o bairro que a rua atravessa se acerta em `bairro.ts`. */
import { comprimento, medirLinha, pontoMaisPerto, enxugar, type Ponto } from '../cidade/contas'
import { tipoDeRua } from './catalogo'
import type { Cidade } from './cidade'
import { fazer, naoDa } from './fazer'
import { pontoCurto, pontosCurtos } from './indice'
import { caixasDaLinha, caixasDaMudanca, linhaDaRua } from './lugares'
import { Recusa } from './mesa'
import { LADOS, type ChaoDaRua, type Faixa, type FaixasDaRua, type Feito, type Lado, type Rua, type TravessiaPedida } from './tipos'
import { zonaPara, type JeitoDaZona } from './zonas'

/** Até onde, dos lados da rua, uma mudança dela mexe em casa. */
export const EM_VOLTA_DA_RUA = 20
/** Quanto a ponta de uma rua anda sozinha para encostar noutra. */
const GRUDA = 2.4
/** O traço à mão guarda só os pontos que fazem a curva: alça demais atrapalha quem vai puxar depois. */
const TOLERANCIA_DA_RUA = 0.9
/** Rua menor que isto não é rua. */
const MENOR_RUA = 3
/** A menor linha de uma grade. */
const MENOR_LINHA = 6
/** Duas pontas mais longe que isto não se juntam. */
const PONTAS_LONGE = 12
/** O corte tão perto da ponta não corta nada, em parte do comprimento. */
const NA_PONTA = 0.02

export interface JeitoDaRua {
  /** Um id de `RUAS`. Ausente = de pedra. */
  readonly tipo?: string
  readonly largura?: number
  readonly chao?: ChaoDaRua
  readonly reta?: boolean
  readonly travessia?: TravessiaPedida
  /** As casas que nascem na beira dela. Ausente = nenhuma. */
  readonly nascem?: JeitoDaZona
  /** De que lados nascem. Ausente = dos dois. */
  readonly lados?: readonly Lado[]
  /** É traço à mão: tira os pontos que não fazem curva. */
  readonly mao?: boolean
}

/** A rua que ele mexe deixa de ser do bairro que a abriu: refazer o bairro não a leva mais. */
export const DELE: Pick<Rua, 'da'> = { da: 0 }

/** A ponta que chegou perto de outra rua encosta nela. */
function grudar(c: Cidade, [x, y]: Ponto, menos = 0): Ponto | null {
  let melhor: { readonly d: number; readonly p: Ponto } | null = null
  for (const s of c.ruas.perto([x - 6, y - 6, x + 6, y + 6])) {
    if (s.id === menos) continue
    // A ponta da rua vale mais que o meio dela: duas pontas juntas são uma rua só que continua.
    const linha = linhaDaRua(c.exige('ruas', s.id))
    const ponta = [linha[0], linha[linha.length - 1]].find((p) => comprimento(p[0] - x, p[1] - y) < GRUDA)
    const meio = pontoMaisPerto([s.a, s.b], x, y)
    const perto: { readonly d: number; readonly p: Ponto } = ponta === undefined ? { d: meio.d, p: [meio.x, meio.y] } : { d: 0, p: ponta }
    if (perto.d <= GRUDA + s.r && (melhor === null || perto.d < melhor.d)) melhor = perto
  }
  return melhor === null ? null : melhor.p
}

export function porRua(c: Cidade, traco: readonly Ponto[], jeito: JeitoDaRua): Feito<number> {
  const pontos = jeito.mao === true ? enxugar(traco, TOLERANCIA_DA_RUA) : traco
  return fazer(c, 'Puxar a rua', pontos[pontos.length - 1], () => criarRua(c, pontos, jeito).id)
}

const mesmoPonto = (a: Ponto, b: Ponto): boolean => a[0] === b[0] && a[1] === b[1]

function criarRua(c: Cidade, pontos: readonly Ponto[], jeito: JeitoDaRua): Rua {
  const { largura: L, altura: A } = c.mesa
  const noMapa = pontos.map(([x, y]): Ponto => [Math.max(1, Math.min(L - 1, x)), Math.max(1, Math.min(A - 1, y))])
  const fim = noMapa.length - 1
  if (!(noMapa.length > 3 && mesmoPonto(noMapa[0], noMapa[fim]))) for (const k of [0, fim]) noMapa[k] = grudar(c, noMapa[k]) ?? noMapa[k]
  const p = pontosCurtos(noMapa).filter((v, i, t) => i === 0 || comprimento(v[0] - t[i - 1][0], v[1] - t[i - 1][1]) > 0.4)
  if (p.length < 2 || medirLinha(p).total < MENOR_RUA) throw new Recusa('A rua ficou curta demais. Arraste um pouco mais longe.')
  const tipo = tipoDeRua(jeito.tipo)
  const zona = jeito.nascem === undefined ? null : zonaPara(c, jeito.nascem, p[0])
  const beira = (lado: Lado): readonly Faixa[] => (zona !== null && (jeito.lados ?? LADOS).includes(lado) ? [[0, 1, zona.id, 0]] : [])
  const rua = c.mesa.poe('ruas', {
    id: 0, p, tipo: tipo.id, largura: jeito.largura ?? tipo.largura, chao: jeito.chao ?? tipo.chao, reta: jeito.reta === true, travessia: jeito.travessia ?? 'auto',
    faixas: { e: beira('e'), d: beira('d') },
  })
  c.acomodar(caixasDaLinha(linhaDaRua(rua), rua.largura / 2 + 3))
  return rua
}

/** Várias ruas num gesto só: a grade. */
export function porRuas(c: Cidade, linhas: readonly (readonly Ponto[])[], jeito: JeitoDaRua, nome = 'Fazer a grade'): Feito<number[]> {
  if (linhas.length === 0) return naoDa('A grade ficou pequena demais. Arraste mais longe.')
  const [m] = linhas
  return fazer(c, nome, m[Math.floor(m.length / 2)], () => {
    let { nascem } = jeito
    return linhas.map((p) => {
      const rua = criarRua(c, p, { ...jeito, nascem })
      // As ruas da mesma grade são o mesmo bairro.
      if (nascem !== undefined && rua.faixas.e.length > 0) nascem = { ...nascem, zona: rua.faixas.e[0][2] }
      return rua.id
    })
  })
}

/** As linhas de uma grade dentro do retângulo `a`-`b`, com quarteirões deste tamanho. */
export function linhasDaGrade([ax, ay]: Ponto, [bx, by]: Ponto, [qx, qy]: Ponto): Ponto[][] {
  const [x0, x1, y0, y1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)]
  const [nx, ny] = [Math.max(1, Math.round((x1 - x0) / qx)), Math.max(1, Math.round((y1 - y0) / qy))]
  const linhas: Ponto[][] = []
  for (let i = 0; i <= nx; i += 1) linhas.push([[x0 + ((x1 - x0) * i) / nx, y0], [x0 + ((x1 - x0) * i) / nx, y1]])
  for (let j = 0; j <= ny; j += 1) linhas.push([[x0, y0 + ((y1 - y0) * j) / ny], [x1, y0 + ((y1 - y0) * j) / ny]])
  return linhas.filter(([a, b]) => comprimento(b[0] - a[0], b[1] - a[1]) > MENOR_LINHA)
}
export function anelDaRua([x, y]: Ponto, r: number): Ponto[] {
  const n = Math.max(6, Math.min(16, Math.round(r / 3)))
  const p = Array.from({ length: n }, (_, k) => pontoCurto([x + Math.cos((k / n) * Math.PI * 2) * r, y + Math.sin((k / n) * Math.PI * 2) * r]))
  return [...p, p[0]]
}

export function trocarARua(c: Cidade, rua: Rua, partes: Partial<Rua>): Rua {
  const nova = c.mesa.troca('ruas', rua.id, partes)
  const folga = Math.max(rua.largura, nova.largura) / 2 + EM_VOLTA_DA_RUA
  c.acomodar(rua.p === nova.p ? caixasDaLinha(linhaDaRua(nova), folga) : caixasDaMudanca(linhaDaRua(rua), linhaDaRua(nova), folga))
  return nova
}

/** Largura, chão, reta ou curva, ponte. */
export const mudarRua = (c: Cidade, id: number, partes: Partial<Rua>, nome = 'Mudar a rua'): Feito<number> => fazer(c, nome, null, () => trocarARua(c, c.exige('ruas', id), { ...partes, ...DELE }).id)

/** O que tem nome no mapa. Só o mestre escreve, e vazio = nada aparece. */
export type ComNome = 'ruas' | 'zonas' | 'casas' | 'areas' | 'aguas' | 'obras' | 'muros'
export const darNome = (c: Cidade, tabela: ComNome, id: number, nome: string): Feito<number> => fazer(c, 'Dar nome', null, () => c.mesa.troca(tabela, id, { nome }).id)
/** O que pode ter o nome na tela da jogadora. */
export type QueElaConhece = 'ruas' | 'zonas' | 'areas' | 'aguas' | 'obras' | 'muros'
export const darAConhecer = (c: Cidade, tabela: QueElaConhece, id: number, conhecida: boolean): Feito<number> =>
  fazer(c, conhecida ? 'Mostrar o nome à jogadora' : 'Esconder o nome da jogadora', null, () => c.mesa.troca(tabela, id, { conhecida }).id)

export function moverPontoDaRua(c: Cidade, id: number, k: number, lugar: Ponto): Feito<number> {
  return fazer(c, 'Puxar a rua', lugar, () => {
    const rua = c.exige('ruas', id)
    const fim = rua.p.length - 1
    const anel = mesmoPonto(rua.p[0], rua.p[fim])
    const alvo = pontoCurto((!anel && (k === 0 || k === fim) ? grudar(c, lugar, id) : null) ?? lugar)
    const p = rua.p.map((v, i) => (i === k || (anel && k % fim === 0 && i % fim === 0) ? alvo : v))
    if (medirLinha(p).total < MENOR_RUA) throw new Recusa('A rua ficou curta demais.')
    return trocarARua(c, rua, { p, ...DELE }).id
  })
}

/** O ponto novo, entre o de número `k - 1` e o `k`, fica onde a mão soltou: a rua passa por ali, e as casas da beira acompanham. */
export function porPontoNaRua(c: Cidade, id: number, k: number, lugar: Ponto): Feito<number> {
  return fazer(c, 'Pôr um ponto na rua', lugar, () => {
    const rua = c.exige('ruas', id)
    return trocarARua(c, rua, { p: [...rua.p.slice(0, k), pontoCurto(lugar), ...rua.p.slice(k)], ...DELE }).id
  })
}
export function tirarPontoDaRua(c: Cidade, id: number, k: number): Feito<number> {
  return fazer(c, 'Tirar um ponto da rua', null, () => {
    const rua = c.exige('ruas', id)
    if (rua.p.length < 3) throw new Recusa('Uma rua precisa de dois pontos. Para tirar tudo, apague a rua.')
    return trocarARua(c, rua, { p: rua.p.filter((_, i) => i !== k), ...DELE }).id
  })
}

/** Entre que pontos do mestre cai este lugar da linha, e em que fração do comprimento. */
function cortarOsPontos(rua: Rua, x: number, y: number): { readonly k: number; readonly p: Ponto; readonly t: number } {
  const linha = linhaDaRua(rua)
  const medida = medirLinha(linha)
  const em = (px: number, py: number): number => {
    let [melhor, ate, onde] = [Infinity, 0, 0]
    for (let i = 1; i < linha.length; i += 1) {
      const l = comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
      const q = pontoMaisPerto([linha[i - 1], linha[i]], px, py)
      if (q.d < melhor) [melhor, onde] = [q.d, ate + comprimento(q.x - linha[i - 1][0], q.y - linha[i - 1][1])]
      ate += l
    }
    return onde
  }
  const s = em(x, y)
  const p = pontoCurto(medida.em(s))
  let k = 1
  while (k < rua.p.length - 1 && em(...rua.p[k]) < s) k += 1
  return { k, p, t: s / medida.total }
}

const doPedaco = (faixas: readonly Faixa[], t0: number, t1: number): Faixa[] =>
  faixas.filter((f) => f[1] > t0 + 1e-6 && f[0] < t1 - 1e-6).map((f): Faixa => [Math.max(0, (f[0] - t0) / (t1 - t0)), Math.min(1, (f[1] - t0) / (t1 - t0)), f[2], f[3]])

/** Corta a rua num ponto. Devolve as duas metades; a segunda é nula quando o corte cai na ponta. */
export function partir(c: Cidade, rua: Rua, [x, y]: Ponto): readonly [Rua, Rua | null] {
  const { k, p, t } = cortarOsPontos(rua, x, y)
  if (t < NA_PONTA || t > 1 - NA_PONTA) return [rua, null]
  const metade = (t0: number, t1: number): FaixasDaRua => ({ e: doPedaco(rua.faixas.e, t0, t1), d: doPedaco(rua.faixas.d, t0, t1) })
  const segunda = c.mesa.poe('ruas', { ...rua, id: 0, p: [p, ...rua.p.slice(k)], faixas: metade(t, 1) })
  const primeira = c.mesa.troca('ruas', rua.id, { p: [...rua.p.slice(0, k), p], faixas: metade(0, t) })
  for (const id of [...(c.casasDaRua.get(rua.id) ?? [])]) {
    const casa = c.exige('casas', id)
    c.mesa.troca('casas', id, casa.t <= t ? { rua: primeira.id, t: casa.t / t } : { rua: segunda.id, t: (casa.t - t) / (1 - t) })
  }
  return [primeira, segunda]
}

const emVoltaDela = (rua: Rua): ReturnType<typeof caixasDaLinha> => caixasDaLinha(linhaDaRua(rua), EM_VOLTA_DA_RUA)

export function dividirRua(c: Cidade, id: number, lugar: Ponto): Feito<readonly [number, number]> {
  return fazer(c, 'Dividir a rua', null, () => {
    const [a, b] = partir(c, c.exige('ruas', id), lugar)
    if (b === null) throw new Recusa('Clique mais para o meio da rua para dividir.')
    for (const r of [a, b]) c.mesa.troca('ruas', r.id, DELE)
    c.acomodar([...emVoltaDela(a), ...emVoltaDela(b)])
    return [a.id, b.id]
  })
}

/** A mesma rua andada ao contrário: os lados trocam. */
function virada(r: Rua): Rua {
  const aoContrario = (fs: readonly Faixa[]): Faixa[] => fs.map(([t0, t1, z, v]): Faixa => [1 - t1, 1 - t0, z, v]).reverse()
  return { ...r, p: [...r.p].reverse(), faixas: { e: aoContrario(r.faixas.d), d: aoContrario(r.faixas.e) } }
}

/** Junta duas ruas pelas pontas mais próximas. A primeira dá a largura e o chão. */
export function juntarRuas(c: Cidade, idA: number, idB: number): Feito<number> {
  return fazer(c, 'Juntar as ruas', null, () => {
    const [a, b] = [c.exige('ruas', idA), c.exige('ruas', idB)]
    const [comecoA, fimA, comecoB, fimB] = [a.p[0], a.p[a.p.length - 1], b.p[0], b.p[b.p.length - 1]]
    const ponta = (u: Ponto, v: Ponto, viraA: boolean, viraB: boolean): { readonly longe: number; readonly viraA: boolean; readonly viraB: boolean } => ({ longe: comprimento(u[0] - v[0], u[1] - v[1]), viraA, viraB })
    const [{ longe, viraA, viraB }] = [ponta(fimA, comecoB, false, false), ponta(fimA, fimB, false, true), ponta(comecoA, comecoB, true, false), ponta(comecoA, fimB, true, true)].sort((u, v) => u.longe - v.longe)
    if (longe > PONTAS_LONGE) throw new Recusa('As pontas destas ruas estão longe uma da outra. Puxe uma até a outra antes de juntar.')
    const [A, B] = [viraA ? virada(a) : a, viraB ? virada(b) : b]
    const [la, lb] = [medirLinha(linhaDaRua(A)).total, medirLinha(linhaDaRua(B)).total + longe]
    const corte = la / (la + lb)
    const emendada = (lado: Lado): Faixa[] => [
      ...A.faixas[lado].map(([t0, t1, z, v]): Faixa => [t0 * corte, t1 * corte, z, v]),
      ...B.faixas[lado].map(([t0, t1, z, v]): Faixa => [corte + t0 * (1 - corte), corte + t1 * (1 - corte), z, v]),
    ]
    const casas = [...(c.casasDaRua.get(idA) ?? []), ...(c.casasDaRua.get(idB) ?? [])]
    c.mesa.tira('ruas', idB)
    const nova = c.mesa.troca('ruas', idA, { p: [...A.p, ...B.p.slice(longe < 0.5 ? 1 : 0)], faixas: { e: emendada('e'), d: emendada('d') }, ...DELE })
    for (const id of casas) {
      const { x, y } = c.exige('casas', id)
      c.mesa.troca('casas', id, c.enderecoNaRua(idA, x, y))
    }
    c.acomodar([...emVoltaDela(a), ...emVoltaDela(b), ...emVoltaDela(nova)])
    return idA
  })
}

export const apagarRua = (c: Cidade, id: number): Feito<void> => fazer(c, 'Apagar a rua', null, () => tirarRua(c, c.exige('ruas', id)))
export function tirarRua(c: Cidade, rua: Rua): void {
  c.mesa.tira('ruas', rua.id)
  c.acomodar(caixasDaLinha(linhaDaRua(rua), rua.largura / 2 + EM_VOLTA_DA_RUA))
}

/** Apaga só o trecho entre dois pontos da mesma rua. */
export function apagarTrecho(c: Cidade, id: number, a: Ponto, b: Ponto): Feito<void> {
  return fazer(c, 'Apagar um trecho da rua', null, () => {
    const rua = c.exige('ruas', id)
    const [ta, tb] = [cortarOsPontos(rua, ...a).t, cortarOsPontos(rua, ...b).t]
    if (Math.abs(ta - tb) < 0.01) throw new Recusa('Os dois cliques caíram no mesmo lugar. Clique de novo mais longe, na mesma rua.')
    const [de, ate] = ta < tb ? [a, b] : [b, a]
    const [antes, resto] = Math.min(ta, tb) < NA_PONTA ? [null, rua] : partir(c, rua, de)
    const [meio] = resto === null ? [antes ?? rua] : Math.max(ta, tb) > 1 - NA_PONTA ? [resto] : partir(c, resto, ate)
    tirarRua(c, c.exige('ruas', meio.id))
  })
}

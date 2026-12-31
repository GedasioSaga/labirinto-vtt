/** OS MUROS DA BASE: o fino, que barra e deixa ver por cima, e a muralha com andar, com torres, portão e canhões lá em cima. Puro. */
import type { Ponto } from '../cidade/contas'
import { apontarPara, andando, deFrentePara, girado, longe, type Obra } from './obra'

/** A reta entra isto na torre redonda, a contar do meio dela. */
const ENTRA_NA_TORRE = 2.3
/** Acima disto a reta é partida: uma peça só, esticada demais, vira uma imagem enorme. */
const RETA_MAIS_LONGA = 13
const LARGURA_DO_PORTAO = 10
/** O portão que abre fica na face de fora, a isto do eixo da muralha. */
const FOLHA_DO_PORTAO = 1.9
const VAO_DO_MURO_FINO = 4

const grausDe = (a: Ponto, b: Ponto): number => girado((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI)
const noMeio = (a: Ponto, b: Ponto, t = 0.5): Ponto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
/** `d` casas para fora da aresta que vai de `a` a `b`. */
export const paraFora = (p: Ponto, a: Ponto, b: Ponto, d: number): Ponto => {
  const l = longe(a, b) || 1
  return [p[0] + ((b[1] - a[1]) / l) * d, p[1] - ((b[0] - a[0]) / l) * d]
}

export interface Portao {
  /** O meio do vão. */
  readonly em: Ponto
  readonly fora: Ponto
  readonly dentro: Ponto
}

/** Um trecho de muralha entre dois pontos, partido em peças do mesmo tamanho. */
export function trechoDeMuralha(o: Obra, a: Ponto, b: Ponto, versao?: string): void {
  const comprido = longe(a, b)
  if (comprido < 0.8) return
  const pecas = Math.ceil(comprido / RETA_MAIS_LONGA)
  o.vezes(pecas, (i) => o.peca('muralhaReta', noMeio(a, b, (i + 0.5) / pecas), { giro: grausDe(a, b), lados: [comprido / pecas + 0.02, 5], ...(versao === undefined ? {} : { versao }) }))
}

/** O pórtico com o nome da base, atravessado no caminho do portão. Só um por base. */
export function porticoComNome(o: Obra, { em, fora }: Portao, longeDoMuro: number): void {
  const aqui = andando(em, fora, longeDoMuro)
  o.peca('porticoDeEntrada', aqui, { giro: deFrentePara(aqui, andando(em, fora, longeDoMuro + 5)), versao: 'comPlaca', placa: true })
}

export interface PedidoDoAnel {
  /** Os lados com portão: o 0 é o do sul. */
  readonly portoes: readonly number[]
  /** Uma escada a cada tantas torres. */
  readonly escadaCada: number
  /** Os lados que ficam sem muralha. */
  readonly semMuralha?: readonly number[]
}

export interface Anel {
  readonly contorno: readonly Ponto[]
  readonly portoes: readonly Portao[]
  readonly lados: readonly number[]
}

/** A muralha em volta: uma torre redonda em cada canto, com a escada para dentro, e as retas entre elas. */
export function anelDeMuralha(o: Obra, contorno: readonly Ponto[], { portoes, escadaCada, semMuralha = [] }: PedidoDoAnel): Anel {
  const n = contorno.length
  const miolo: Ponto = [contorno.reduce((s, p) => s + p[0], 0) / n, contorno.reduce((s, p) => s + p[1], 0) / n]
  const feitos: Portao[] = []
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % n]
    if (semMuralha.includes(i)) return
    const [de, ate] = [andando(a, b, ENTRA_NA_TORRE), andando(b, a, ENTRA_NA_TORRE)]
    if (!portoes.includes(i)) return trechoDeMuralha(o, de, ate)
    const em = noMeio(a, b)
    o.peca('muralhaPortao', em, { giro: grausDe(a, b) })
    trechoDeMuralha(o, de, andando(em, a, LARGURA_DO_PORTAO / 2 - 0.02))
    trechoDeMuralha(o, andando(em, b, LARGURA_DO_PORTAO / 2 - 0.02), ate)
    // A frente do portão (o sul da peça) olha para fora.
    const folha = paraFora(em, a, b, FOLHA_DO_PORTAO)
    o.peca('portaoDaBase', folha, { giro: deFrentePara(folha, paraFora(em, a, b, 9)), versao: 'aberto' })
    const [fora, dentro] = [paraFora(em, a, b, 6), paraFora(em, a, b, -6)]
    o.caminho(1.6, null, [fora, dentro])
    feitos.push({ em, fora, dentro })
  })
  // As torres por cima das pontas das retas. A escada só na que ainda tem a muralha dos dois lados, e sempre na primeira.
  contorno.forEach((em, i) => {
    if (semMuralha.includes(i) && semMuralha.includes((i + n - 1) % n)) return
    const temEscada = i % escadaCada === 0
    const giro = deFrentePara(em, miolo)
    o.peca('muralhaTorre', em, { giro, versao: temEscada ? 'comEscada' : 'semEscada' })
    if (!temEscada) return
    const pe = andando(em, miolo, 4.6)
    o.caminho(1.1, null, [andando(em, miolo, 3.6), andando(em, miolo, 7.4)])
    o.visita(pe)
    o.visita(em)
  })
  return { contorno, portoes: feitos, lados: contorno.map((_, i) => i).filter((i) => !semMuralha.includes(i)) }
}

/** O muro fino: paredes de sempre, com torreões em parte dos cantos e o portão que abre no vão do lado 0. */
export function muroFino(o: Obra, contorno: readonly Ponto[], { nus = 1, semMuro = [] }: { readonly nus?: number; readonly semMuro?: readonly number[] } = {}): Anel {
  const n = contorno.length
  const portoes: Portao[] = []
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % n]
    if (semMuro.includes(i)) return
    if (i !== 0) return o.muro(a, b)
    const em = noMeio(a, b)
    o.muro(a, andando(em, a, VAO_DO_MURO_FINO / 2))
    o.muro(andando(em, b, VAO_DO_MURO_FINO / 2), b)
    o.peca('portaoDaBase', em, { giro: deFrentePara(em, paraFora(em, a, b, 9)), versao: 'aberto' })
    const [fora, dentro] = [paraFora(em, a, b, 4), paraFora(em, a, b, -4)]
    o.caminho(1.5, null, [fora, dentro])
    portoes.push({ em, fora, dentro })
  })
  // Cantos nus, para não ficar um torreão igual em cada um: sorteados, nunca os dois do portão.
  const semTorreao = new Set<number>()
  while (semTorreao.size < Math.min(nus, n - 3)) semTorreao.add(2 + Math.floor(o.sorte() * (n - 2)))
  contorno.forEach((em, i) => {
    if (semTorreao.has(i) || (semMuro.includes(i) && semMuro.includes((i + n - 1) % n))) return
    o.peca('torreaoComFaixa', em, { giro: girado(o.torto(0, 14)), versao: i < 2 ? 'comTelhado' : o.escolhe(['comAmeias', 'comAmeias', 'comTelhado', 'gasto']) })
  })
  return { contorno, portoes, lados: contorno.map((_, i) => i).filter((i) => !semMuro.includes(i)) }
}

/** Quantos canhões cabem num lado, e onde: longe das torres, do portão e uns dos outros. */
const ENTRE_CANHOES = 4.2
const LONGE_DA_TORRE = 5
const LONGE_DO_PORTAO = 6.4

/**
 * Os canhões em cima da muralha, espalhados pelos lados: primeiro os que olham para o mar aberto, um por lado a cada volta. O cano passa por cima do
 * parapeito. Devolve os que não couberam.
 */
export function canhoesNaMuralha(o: Obra, { contorno, portoes, lados }: Anel, quantos: number): number {
  const n = contorno.length
  const vagas = lados.map((i) => {
    const [a, b] = [contorno[i], contorno[(i + 1) % n]]
    const comprido = longe(a, b)
    const cabem = Math.max(0, Math.floor((comprido - LONGE_DA_TORRE * 2) / ENTRE_CANHOES) + 1)
    const livre = comprido - LONGE_DA_TORRE * 2
    const pontos = livre < 0 ? [] : Array.from({ length: cabem }, (_, k) => noMeio(a, b, (LONGE_DA_TORRE + (cabem === 1 ? livre / 2 : (livre * k) / (cabem - 1))) / comprido))
    return { a, b, pontos: pontos.filter((p) => portoes.every((v) => longe(v.em, p) > LONGE_DO_PORTAO)) }
  })
  let faltam = quantos
  // Em cada volta, um por lado: o do meio primeiro, e depois os que vão se abrindo para as pontas.
  for (const v of vagas) v.pontos.sort((p, q) => longe(p, noMeio(v.a, v.b)) - longe(q, noMeio(v.a, v.b)))
  for (let volta = 0; faltam > 0 && vagas.some((v) => v.pontos.length > volta); volta += 1) {
    for (const { a, b, pontos } of vagas) {
      const p = pontos[volta]
      if (p === undefined || faltam === 0) continue
      const em = paraFora(p, a, b, 0.75)
      o.peca('canhaoDeMuralha', em, { giro: apontarPara(em, paraFora(em, a, b, 9)), canhao: true, versao: 'pronto' })
      faltam -= 1
    }
  }
  return faltam
}

/** Um canhão giratório no alto das torres, virado para fora. Devolve os que não couberam. */
export function canhoesNasTorres(o: Obra, anel: Anel, quantos: number, tipo: 'canhaoGiratorioDuplo' | 'canhaoDeMuralha' = 'canhaoGiratorioDuplo'): number {
  const { contorno } = anel
  const n = contorno.length
  const miolo: Ponto = [contorno.reduce((s, p) => s + p[0], 0) / n, contorno.reduce((s, p) => s + p[1], 0) / n]
  const torres = contorno.filter((_, i) => anel.lados.includes(i) || anel.lados.includes((i + n - 1) % n))
  // Da mais longe do portão para a mais perto: quem vem do mar encontra o primeiro.
  const portao = anel.portoes[0]?.em ?? miolo
  const ordem = [...torres].sort((p, q) => longe(q, portao) - longe(p, portao)).slice(0, quantos)
  for (const t of ordem) {
    const em = andando(t, miolo, -0.9)
    o.peca(tipo, em, { giro: apontarPara(miolo, t), canhao: true, versao: 'pronto', lados: tipo === 'canhaoGiratorioDuplo' ? [3.6, 1.8] : [3, 1.5] })
  }
  return quantos - ordem.length
}

/** Uma torre sozinha, com escada: o alto do posto pequeno. */
export function torreSolta(o: Obra, em: Ponto, viradaPara: Ponto): void {
  o.peca('muralhaTorre', em, { giro: deFrentePara(em, viradaPara), versao: 'comEscada' })
  o.caminho(1.1, null, [andando(em, viradaPara, 3.6), andando(em, viradaPara, 5.6)])
  o.visita(andando(em, viradaPara, 4.6))
  o.visita(em)
}

/** A bateria do chão: o arco de lajes com o trilho e o canhão no meio, virados para `alvo`. `null` = não coube. */
export function bateria(o: Obra, em: Ponto, alvo: Ponto, quem: 'canhaoGiratorioDuplo' | 'casamata' | 'canhaoLongo' | 'morteiroDeCerco', ate = 4, serve: (p: Ponto) => boolean = () => true): boolean {
  if (quem === 'casamata') {
    const onde = o.perto('casamata', em, { giro: apontarPara(em, alvo), versao: o.escolhe(['deConcreto', 'gramada']), folga: 0.8, canhao: true }, ate, serve)
    return onde !== null
  }
  // O arco olha para o norte da peça; a frente dele é o contrário do sul.
  const onde = o.perto('bateriaEmArco', em, { giro: girado(deFrentePara(em, alvo) + 180), versao: o.escolhe(['comTrilho', 'comLajes']), folga: 0.8 }, ate, serve)
  if (onde === null) return false
  const rumo = apontarPara(onde, alvo)
  const no = andando(onde, alvo, -0.3)
  o.peca(quem, no, { giro: quem === 'morteiroDeCerco' ? girado(rumo) : rumo, canhao: true, ...(quem === 'canhaoGiratorioDuplo' ? { versao: 'pronto' } : quem === 'canhaoLongo' ? { lados: [5.5, 0.9] } : {}) })
  return true
}

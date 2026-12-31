/**
 * AS SEIS CAVERNAS PRONTAS: a receita de cada uma, com os gestos do mestre e um sorteio que sai da semente. Com as escolhas de fábrica, a
 * mesma semente cava o mesmo que o protótipo aprovado. Medidas em quadrados, a partir do canto da pronta. Pura.
 */
import type { AparenciaDaCaverna, RochaDaCaverna, TipoDaPronta, TipoDeLigacao } from '../../../types/mapa/caverna'
import { comprimento, entre, mistura, type Ponto } from '../../cidade/contas'
import { ALTO, CHAO, FUNDO_DA_CAVERNA, MAIS_ALTO, ehChaoDePe } from '../malha'
import { curva } from '../ruido'
import { andares, darAcesso } from './acesso'
import { mobiliar, trilhos, type PedidoDeMovel } from './mobiliar'
import { abismo as porAbismo, abrirPracas, codigoEm, dentroDaObra, ligacao, molhar, nivel, PRACA, quantos, salao, tunel, type Obra } from './obra'

export interface SalaoDaPronta {
  readonly x: number
  readonly y: number
  readonly r: number
  achata: number
  giro: number
}

/** Quantos lugares se sorteia por salão, e entre quantos que servem se escolhe. */
const [TENTATIVAS, CANDIDATOS] = [160, 9]
const MARGEM = 9
const VOLTA = Math.PI * 2

/** As medidas dos salões crescem menos que a caverna: a pequena tem menos salões, e não salões de boneca. */
const medida = ({ k }: Obra): number => Math.sqrt(k)
const margem = (obra: Obra): number => MARGEM * medida(obra)
const SALOES = [0.6, 1, 1.45] as const // as const: um fator por escolha
const quantosSaloes = (obra: Obra, n: number): number => Math.max(3, Math.round(n * obra.k * SALOES[obra.escolhas.saloes]))

/** Lugares para os salões: dos que servem fica o mais longe dos outros, e a caverna ocupa o espaço inteiro. */
function lugares(obra: Obra, n: number, [rMin, rMax]: Ponto, folga: number, ocupados: readonly Pick<SalaoDaPronta, 'x' | 'y' | 'r'>[] = []): SalaoDaPronta[] {
  const { dado, w, h } = obra
  const m = medida(obra)
  const beira = margem(obra)
  const quer = quantosSaloes(obra, n)
  const salas: SalaoDaPronta[] = []
  for (let aperta = 1; salas.length < quer && aperta > 0.55; ) {
    const outras = [...ocupados, ...salas]
    let melhor: { readonly vao: number; readonly sala: SalaoDaPronta } | null = null
    let servem = 0
    for (let tenta = 0; tenta < TENTATIVAS && servem < CANDIDATOS; tenta += 1) {
      const r = dado(rMin * m, rMax * m) * aperta
      const achata = dado(0.72, 1)
      const sala = { x: dado(beira + r, w - beira - r), y: dado(beira + r * achata, h - beira - r * achata), r, achata, giro: dado(-0.5, 0.5) }
      const vao = Math.min(w, ...outras.map((s) => comprimento(s.x - sala.x, s.y - sala.y) - s.r - r))
      if (vao <= folga * m * aperta) continue
      servem += 1
      if (melhor === null || vao > melhor.vao) melhor = { vao, sala }
    }
    if (melhor !== null) salas.push(melhor.sala)
    // Não coube mais nenhum: os próximos são menores e mais juntos, ou a conta já basta.
    else aperta = salas.length > 5 ? 0 : aperta - 0.2
  }
  return salas
}

/** O contorno de um salão: uma volta de 13 pontos com bojo e reentrância. */
function contornoDe({ dado }: Obra, { x, y, r, achata, giro }: SalaoDaPronta, irregular = 0.3): Ponto[] {
  return Array.from({ length: 13 }, (_, k): Ponto => {
    const a = (k / 13) * VOLTA
    const d = r * (1 - irregular / 2 + dado(0, irregular))
    const [u, v] = [Math.cos(a) * d, Math.sin(a) * d * achata]
    return [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
  })
}

interface Caminho {
  readonly a: SalaoDaPronta
  readonly b: SalaoDaPronta
}

/** Quem liga com quem: a árvore mais curta e mais `extras` atalhos, para a caverna ter volta. */
function caminhos(salas: readonly SalaoDaPronta[], extras: number): Caminho[] {
  const d = ({ a, b }: Caminho): number => comprimento(a.x - b.x, a.y - b.y) - a.r - b.r
  const dentro = [salas[0]]
  const fora = salas.slice(1)
  const arestas: Caminho[] = []
  while (fora.length > 0) {
    let melhor: Caminho = { a: dentro[0], b: fora[0] }
    for (const a of dentro) for (const b of fora) if (d({ a, b }) < d(melhor)) melhor = { a, b }
    arestas.push(melhor)
    dentro.push(melhor.b)
    fora.splice(fora.indexOf(melhor.b), 1)
  }
  const outras: Caminho[] = []
  for (let i = 0; i < salas.length; i += 1) for (let j = i + 1; j < salas.length; j += 1) if (!arestas.some((e) => (e.a === salas[i] && e.b === salas[j]) || (e.b === salas[i] && e.a === salas[j]))) outras.push({ a: salas[i], b: salas[j] })
  return [...arestas, ...outras.sort((a, b) => d(a) - d(b)).slice(0, extras)]
}

/** O caminho torto de um salão a outro. */
function torto(obra: Obra, a: Pick<SalaoDaPronta, 'x' | 'y'>, b: Pick<SalaoDaPronta, 'x' | 'y'>, quanto: number): Ponto[] {
  const d = comprimento(b.x - a.x, b.y - a.y)
  const [nx, ny] = [-(b.y - a.y) / d, (b.x - a.x) / d]
  const n = Math.max(2, Math.round(d / 11))
  return [[a.x, a.y], ...Array.from({ length: n - 1 }, (_, k): Ponto => {
    const t = (k + 1) / n
    const s = obra.dado(-1, 1) * quanto
    return dentroDaObra(obra, [mistura(a.x, b.x, t) + nx * s, mistura(a.y, b.y, t) + ny * s], margem(obra) - 3)
  }), [b.x, b.y]]
}

/** Um andar mais alto ou mais baixo encostado na beira do salão, num pedaço da volta. */
function patamar(obra: Obra, sala: SalaoDaPronta | undefined, alvo: number, largura: number, comeco = obra.dado(0, 6.28), quanto = obra.dado(1.2, 2)): void {
  if (sala === undefined || obra.escolhas.niveis === 0) return
  const pontos = Array.from({ length: 6 }, (_, k): Ponto => {
    const a = comeco + (k / 5) * quanto
    return [sala.x + Math.cos(a) * sala.r * 0.8, sala.y + Math.sin(a) * sala.r * sala.achata * 0.8]
  })
  nivel(obra, pontos, largura * medida(obra), alvo)
}

/** Com "Mais níveis", os salões que a receita deixou planos ganham um andar também. */
function maisNiveis(obra: Obra, salas: readonly SalaoDaPronta[]): void {
  if (obra.escolhas.niveis !== 2) return
  for (const [i, s] of salas.entries()) patamar(obra, s, [ALTO, FUNDO_DA_CAVERNA, MAIS_ALTO][i % 3], 6)
}

/** Ilhas de laje no meio do salão, com tábuas tortas de uma a outra. A subida até elas sai depois, em `darAcesso`. */
function ilhas(obra: Obra, { x, y, r, achata }: SalaoDaPronta): void {
  const { dado, escolhas } = obra
  if (escolhas.niveis === 0) return
  const giro = dado(0, 6.28)
  const quantas = r > 12 ? 5 : 4
  const feitas = Array.from({ length: quantas + 1 }, (_, k) => {
    const a = giro + (k / quantas) * 6.28 + dado(-0.18, 0.18)
    const longe = k < quantas ? r * dado(0.54, 0.64) : 0
    return { x: x + Math.cos(a) * longe, y: y + Math.sin(a) * longe * achata, lado: r * dado(0.32, 0.44) }
  })
  for (const c of feitas) nivel(obra, [[c.x, c.y], [c.x + dado(-1.2, 1.2), c.y + dado(-1.2, 1.2)]], c.lado, ALTO)
  if (escolhas.pontes === 0) return
  const meio = feitas[quantas]
  for (let k = 0; k < quantas; k += 1) {
    // Um par de vizinhas sim, outro não; e duas delas também se ligam à do meio.
    const pares = [...(k !== quantas - 1 ? [[feitas[k], feitas[k + 1 === quantas ? 0 : k + 1]]] : []), ...(k % 3 === 0 ? [[feitas[k], meio]] : [])]
    for (const [a, b] of pares) {
      const d = comprimento(b.x - a.x, b.y - a.y)
      const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d]
      for (const entra of [0.42, 0.3, 0.2]) if (ligacao(obra, 'tabua', [a.x + ux * a.lado * entra, a.y + uy * a.lado * entra], [b.x - ux * b.lado * entra, b.y - uy * b.lado * entra])) break
    }
  }
}

/** Com "Mais pontes", até seis travessias a mais, onde houver mesmo um vão. */
function maisPontes(obra: Obra): void {
  if (obra.escolhas.pontes !== 2) return
  const { dado, w, h } = obra
  for (let tenta = 0, feitas = 0; tenta < 140 && feitas < 6; tenta += 1) {
    const [x, y, a, d] = [dado(6, w - 6), dado(6, h - 6), dado(0, VOLTA), dado(4, 14)]
    if (codigoEm(obra, x, y) === codigoEm(obra, x + Math.cos(a) * d * 0.5, y + Math.sin(a) * d * 0.5)) continue
    if (ligacao(obra, tenta % 3 === 0 ? 'corda' : 'madeira', [x, y], [x + Math.cos(a) * d, y + Math.sin(a) * d])) feitas += 1
  }
}

/** Com "Mais água", uma poça em cada três salões, longe do que a receita já molhou. A de lava não cerca quem chega pelo pino: ninguém a atravessa. */
function maisAgua(obra: Obra, salas: readonly SalaoDaPronta[], liquido: 'agua' | 'lava'): void {
  if (obra.escolhas.agua !== 2) return
  const cerca = (s: SalaoDaPronta): boolean => liquido === 'lava' && obra.chegadas.some(([x, y]) => comprimento(x - s.x, y - s.y) < s.r + PRACA / 2)
  for (const s of salas.filter((s, i) => i % 3 === 2 && !cerca(s))) molhar(obra, [[s.x - s.r * 0.2, s.y], [s.x + s.r * 0.2, s.y + 1]], s.r * 0.7, liquido)
}

/** Com "Mais abismo", a receita que não tem fenda ganha uma. */
function maisAbismo(obra: Obra, s: SalaoDaPronta | undefined): void {
  if (obra.escolhas.abismo === 2 && s !== undefined) porAbismo(obra, [[s.x - s.r * 0.4, s.y], [s.x + s.r * 0.4, s.y + 1]], s.r * 0.6, false)
}
const larguraDoAbismo = (obra: Obra): number => (obra.escolhas.abismo === 2 ? 1.35 : 1)

const escolher = <T>(dado: Obra['dado'], lista: readonly T[]): T => lista[Math.floor(dado() * lista.length)]
const vezes = <T>(n: number, f: () => T): T[] => Array.from({ length: n }, f)
const pintar = (obra: Obra, cara: Partial<AparenciaDaCaverna>): void => { obra.aparencia = { ...obra.aparencia, ...cara } }
const cavarSaloes = (obra: Obra, salas: readonly SalaoDaPronta[], irregular: number, colunas: 'nenhuma' | 'poucas' | 'muitas'): void => { for (const s of salas) salao(obra, contornoDe(obra, s, irregular), colunas) }

/** O fim de toda receita: caminho para tudo, as pontes a mais e os móveis de cada salão. */
function acabar(obra: Obra, salas: readonly SalaoDaPronta[], doSalao: (s: SalaoDaPronta, i: number) => readonly PedidoDeMovel[], antes?: () => void, liquido: 'agua' | 'lava' = 'agua'): void {
  maisNiveis(obra, salas.slice(1))
  maisAgua(obra, salas, liquido)
  abrirPracas(obra)
  darAcesso(obra)
  maisPontes(obra)
  antes?.()
  const m = andares(obra)
  for (const [i, s] of salas.entries()) mobiliar(obra, m, s, doSalao(s, i))
  const { teias, ossadas } = obra.escolhas
  const [comTeia, comOssada] = [quantos(Math.ceil(salas.length / 2), teias), quantos(1, ossadas, 3)]
  for (let i = 0; i < comTeia; i += 1) mobiliar(obra, m, salas[i % salas.length], [{ peca: 'teiaDeAranha', perto: [0.5, 1.4], folga: 1 }])
  for (let i = 0; i < comOssada; i += 1) mobiliar(obra, m, salas[(i * 2) % salas.length], [{ peca: 'ossadaGigante', perto: [1.8, 9], folga: 3, medida: { vezes: 0.8, giro: Math.round(obra.dado(0, 360)) } }])
}

// -------------------------------------------------------------- as seis

/** Galerias retas com escora e trilho, câmaras de lavra e um bolsão de ouro aceso por lampião. */
function mina(obra: Obra): void {
  const { dado, w, h } = obra
  const m = medida(obra)
  pintar(obra, { rocha: dado() < 0.7 ? 'parda' : 'cinza', enrugada: 0.6, pedras: 0.6, plantas: 0.2, umidade: 0.15 })
  const salas = lugares(obra, 8, [9, 14], 6)
  cavarSaloes(obra, salas, 0.35, 'poucas')
  const galerias: (readonly [Ponto, Ponto])[] = []
  for (const { a, b } of caminhos(salas, 2)) {
    const canto: Ponto = dado() < 0.5 ? [b.x, a.y] : [a.x, b.y]
    const [comeco, fim]: [Ponto, Ponto] = [[a.x, a.y], [b.x, b.y]]
    for (const [p, q] of [[comeco, canto], [canto, fim]]) {
      if (comprimento(q[0] - p[0], q[1] - p[1]) < 3) continue
      tunel(obra, [p, q], 3.4)
      galerias.push([p, q])
    }
  }
  // O bolsão: um beco no fim de uma galeria curta, saindo do primeiro salão.
  const casa = salas[0]
  const longe = casa.r + 9 * m
  const beira = margem(obra) + 5
  const rumo = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * 0.785 + dado(0, 0.6)).find((a) => {
    const [x, y] = [casa.x + Math.cos(a) * longe, casa.y + Math.sin(a) * longe]
    return x > beira && y > beira && x < w - beira && y < h - beira && salas.every((s) => s === casa || comprimento(s.x - x, s.y - y) > s.r + 6)
  }) ?? 0
  const bolsao: SalaoDaPronta = { x: entre(casa.x + Math.cos(rumo) * longe, beira, w - beira), y: entre(casa.y + Math.sin(rumo) * longe, beira, h - beira), r: 4.6, achata: 0.85, giro: 0 }
  salao(obra, contornoDe(obra, bolsao, 0.3), 'nenhuma')
  tunel(obra, [[casa.x, casa.y], [bolsao.x, bolsao.y]], 1.8)
  patamar(obra, salas[1], ALTO, 7)
  patamar(obra, salas[2], FUNDO_DA_CAVERNA, 8)
  patamar(obra, salas[3], ALTO, 8)
  patamar(obra, salas[4], MAIS_ALTO, 6)
  maisAbismo(obra, salas.at(-1))
  acabar(obra, salas, () => [
    { luz: 'tocha' }, { luz: 'tocha', folga: 9 }, { peca: 'pilhaDeMinerio', perto: [1.4, 4], medida: { vezes: escolher(dado, [1.2, 1.6]) } }, { peca: 'pilhaDeMinerio', perto: [1.4, 5], folga: 2.4 },
    ...vezes(3, (): PedidoDeMovel => ({ peca: escolher(dado, ['barril', 'caixa', 'barril']), folga: 1.1 })),
  ], () => {
    trilhos(obra, galerias, salas)
    mobiliar(obra, andares(obra), bolsao, [{ peca: 'monteDeOuro', perto: [1.2, 4] }, { peca: 'monteDeOuro', perto: [0.8, 3], medida: { vezes: 0.6 } }, { peca: 'monteDeOuro', perto: [0.8, 3], medida: { vezes: 0.6 } }, { luz: 'lampiao' }])
  })
}

/** Por onde vai o rio que sai de `poca` até a borda da caverna, na direção de `fim`. */
function leitoDoRio({ dado, w, h, k }: Obra, poca: Ponto, fim: Ponto): readonly Ponto[] {
  const linha = curva([poca, ...[0.24, 0.42, 0.62, 0.9].map((t): Ponto => [mistura(poca[0], fim[0], t) + dado(-5, 5) * k, mistura(poca[1], fim[1], t) + dado(-5, 5) * k])], 1)
  return linha.filter(([x, y]) => x > 1 && y > 1 && x < w - 1 && y < h - 1)
}
/** O rio cava o próprio leito. */
function rioAteABorda(obra: Obra, dentro: readonly Ponto[], liquido: 'agua' | 'lava', secos?: readonly Ponto[]): void {
  if (obra.escolhas.agua === 0 || dentro.length < 3) return
  // O rio ocupa o túnel inteiro: beirada estreita demais para pisar viraria rocha no fim.
  tunel(obra, dentro, 3.6)
  molhar(obra, dentro, LARGURA_DO_RIO, liquido, 'rio', secos)
}

const LARGURA_DO_RIO = 4.6

/** Um lago grande no meio, o rio que entra e sai dele, e a luz que cai de um rombo no teto. */
function lago(obra: Obra): void {
  const { dado, k, escolhas } = obra
  pintar(obra, { rocha: dado() < 0.65 ? 'cinza' : 'parda', enrugada: 0.7, pedras: 0.55, plantas: 0.85, umidade: 0.7 })
  const grande: SalaoDaPronta = { x: dado(66, 94) * k, y: dado(50, 70) * k, r: dado(24, 29) * k, achata: 0.78, giro: dado(-0.3, 0.3) }
  const salas = [grande, ...lugares(obra, 7, [8, 13], 4, [{ ...grande, r: grande.r * 0.92 }])]
  for (const s of salas) salao(obra, contornoDe(obra, s, 0.34), s === grande ? 'poucas' : 'muitas')
  for (const { a, b } of caminhos(salas, 2)) tunel(obra, torto(obra, a, b, 5), dado(2.4, 4))
  patamar(obra, grande, ALTO, 9, dado(0, 6.28), 1.7)
  patamar(obra, salas[1], ALTO, 7)
  patamar(obra, salas[2], FUNDO_DA_CAVERNA, 8)
  patamar(obra, salas[3], MAIS_ALTO, 6)
  const poca: Ponto = [grande.x + dado(-4, 4) * k, grande.y + dado(-3, 3) * k]
  if (escolhas.agua > 0) molhar(obra, [[poca[0] - grande.r * 0.34, poca[1]], [poca[0], poca[1] + dado(-3, 3) * k], [poca[0] + grande.r * 0.34, poca[1] + dado(-3, 3) * k]], grande.r * 0.74, 'agua')
  // O rio cava o próprio leito até a borda.
  const a = dado(0, 6.28)
  for (const volta of [0, Math.PI + dado(-0.6, 0.6)]) rioAteABorda(obra, leitoDoRio(obra, poca, [grande.x + Math.cos(a + volta) * 120 * k, grande.y + Math.sin(a + volta) * 120 * k]), 'agua')
  maisAbismo(obra, salas[4] ?? salas.at(-1))
  acabar(obra, salas, (s) => (s === grande
    ? [{ luz: 'facho', perto: [3, 9], tamanho: 1.4 }, { luz: 'facho', perto: [2, 9], folga: 9 }, { luz: 'tocha' }, { luz: 'cristal', folga: 6 }, { luz: 'cristal', folga: 6 }]
    : [{ luz: dado() < 0.5 ? 'tocha' : 'cristal' }, { luz: 'cristal', folga: 7 }, { luz: 'cogumelo', folga: 5, perto: [0.6, 2] }]))
}

/** Uma fenda atravessa a caverna em patamares; línguas de chão e pontes passam por cima. */
function abismo(obra: Obra): void {
  const { dado, k, escolhas } = obra
  const comLava = dado() < 0.4
  const rocha: RochaDaCaverna = comLava ? 'vulcanica' : escolher(dado, ['cinza', 'parda', 'arenito'])
  pintar(obra, { rocha, enrugada: 0.75, pedras: 0.6, plantas: comLava ? 0.15 : 0.5, umidade: comLava ? 0.05 : 0.3 })
  const grande: SalaoDaPronta = { x: dado(72, 88) * k, y: dado(54, 66) * k, r: dado(31, 36) * k, achata: 0.76, giro: dado(-0.25, 0.25) }
  const sul = dado() < 0.5 ? 1 : -1
  const a = dado(-0.25, 0.25)
  const fenda = curva([-1.25, -0.8, -0.4, 0, 0.4, 0.8, 1.25].map((t): Ponto => [grande.x + Math.cos(a) * t * grande.r, grande.y + Math.sin(a) * t * grande.r + (Math.abs(t) > 1 ? 0 : dado(-7, 7) * k)]), 1.2)
  const meio = (t: number): Ponto => fenda[Math.round(entre(t, 0, 1) * (fenda.length - 1))]
  salao(obra, contornoDe(obra, grande, 0.26), 'poucas')
  // Três círculos cobrem o salão deitado melhor que um: sobra lugar em cima e embaixo dele.
  const ocupado = [-0.32, 0, 0.32].map((t) => ({ x: grande.x + Math.cos(grande.giro) * t * grande.r, y: grande.y + Math.sin(grande.giro) * t * grande.r, r: grande.r * 0.76 }))
  const cantos = lugares(obra, 6, [7.5, 11], 4, ocupado)
  const salas = [grande, ...cantos]
  cavarSaloes(obra, cantos, 0.34, 'poucas')
  for (const { a: p, b: q } of caminhos(salas, 1)) {
    // Do salão pequeno até a beira do grande: o túnel não atravessa a fenda.
    const d = comprimento(q.x - p.x, q.y - p.y)
    const corta = (s: SalaoDaPronta, o: SalaoDaPronta): Pick<SalaoDaPronta, 'x' | 'y'> => (s === grande ? { x: mistura(s.x, o.x, (grande.r * 0.62) / d), y: mistura(s.y, o.y, (grande.r * 0.62) / d) } : s)
    tunel(obra, torto(obra, corta(p, q), corta(q, p), 4), dado(2.5, 4))
  }
  // Primeiro o terraço fundo, de um lado só; depois o buraco no meio dele.
  const trecho = (de: number, ate: number): Ponto[] => fenda.slice(Math.floor(de * fenda.length), Math.ceil(ate * fenda.length))
  const largo = dado(13, 17) * k * larguraDoAbismo(obra)
  if (escolhas.niveis > 0) nivel(obra, trecho(0.28, 0.72).map(([x, y]): Ponto => [x, y + sul * 6 * k]), largo + 5 * k, FUNDO_DA_CAVERNA)
  if (escolhas.abismo > 0) porAbismo(obra, trecho(0.04, 0.96), largo, true)
  // Antes das pontes, que já contam com este chão.
  abrirPracas(obra)
  for (const t of [dado(0.3, 0.42), dado(0.6, 0.74)]) {
    const [x, y] = meio(t)
    nivel(obra, [[x, y - sul * (largo / 2 + 2.5)], [x + dado(-2, 2), y - sul * dado(0.5, 2)]], dado(2.6, 3.8), CHAO)
  }
  if (comLava && escolhas.agua > 0) molhar(obra, trecho(0.05, 0.95), largo + 3, 'lava')
  patamar(obra, grande, ALTO, 9, sul > 0 ? -2.4 : 0.9, 1.3)
  patamar(obra, cantos[0], ALTO, 7)
  patamar(obra, cantos[1], MAIS_ALTO, 6)
  travessias(obra, meio, largo)
  acabar(obra, salas, (s) => (s === grande
    ? [...vezes(5, (): PedidoDeMovel => ({ luz: 'tocha', perto: [0.7, 9], folga: 13 * medida(obra) })), { luz: 'facho', perto: [3, 9] }, { peca: 'barril' }, { peca: 'caixa' }]
    : [{ luz: 'tocha' }, { luz: dado() < 0.5 ? 'cristal' : 'lampiao', folga: 7 }, { peca: escolher(dado, ['barril', 'caixa', 'pilhaDeMinerio']) }]))
}

/** As pontes por cima da fenda, cada uma do jeito que couber. */
function travessias(obra: Obra, meio: (t: number) => Ponto, largo: number): void {
  const { dado, escolhas } = obra
  const onde = [dado(0.16, 0.26), dado(0.46, 0.56), dado(0.78, 0.86)]
  if (escolhas.pontes === 0 || escolhas.abismo === 0) return
  for (const [i, t] of onde.entries()) {
    const [[x, y], [u, v], [w, z]] = [meio(t), meio(t - 0.04), meio(t + 0.04)]
    const d = comprimento(w - u, z - v) || 1
    const [nx, ny] = [-(z - v) / d, (w - u) / d]
    const tipos: readonly TipoDeLigacao[] = i === 1 ? ['pedra', 'madeira'] : ['madeira', 'pedra']
    const ponta = (s: number, f: number): Ponto => [x + nx * s * (largo / 2 + f), y + ny * s * (largo / 2 + f)]
    const tentar = (): boolean => tipos.some((que) => [2.5, 4, 6, 8].some((f) => ligacao(obra, que, ponta(1, f), ponta(-1, f), i === 1 ? 2.4 : 1.6)))
    if (tentar()) continue
    // A faixa de chão entre a fenda e o andar de cima às vezes é estreita demais para a ponte chegar, ou tem uma coluna: ali se abre lugar.
    for (const s of [1, -1]) {
      const f = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4].find((longe) => ehChaoDePe(codigoEm(obra, ...ponta(s, longe))))
      if (f !== undefined) nivel(obra, [ponta(s, Math.min(f + 0.5, CHEGADA / 2)), ponta(s, f + 3)], CHEGADA, codigoEm(obra, ...ponta(s, f)), true)
    }
    tentar()
  }
}
/** A largura do chão que a ponte pede para chegar, em quadrados. */
const CHEGADA = 3.6

/** Câmaras redondas em alturas diferentes, ligadas por túneis tortos e baixos. */
function toca(obra: Obra): void {
  const { dado, escolhas } = obra
  const rocha: RochaDaCaverna = escolher(dado, ['parda', 'arenito', 'parda', 'cinza'])
  pintar(obra, { rocha, enrugada: 0.45, pedras: 0.45, plantas: 0.55, umidade: 0.35 })
  const salas = lugares(obra, 11, [6.5, 13], 5)
  const porTamanho = salas.slice().sort((a, b) => b.r - a.r)
  for (const s of salas) {
    s.achata = Math.max(0.86, s.achata)
    salao(obra, contornoDe(obra, s, 0.18), s.r > 9 && s !== porTamanho[0] ? 'poucas' : 'nenhuma')
  }
  for (const { a, b } of caminhos(salas, 3)) tunel(obra, torto(obra, a, b, 7), dado(1.7, 2.6))
  // A maior vira ilhas; duas câmaras inteiras ficam em outra altura, e uma ganha um poço de água.
  const inteira = (s: SalaoDaPronta | undefined, alvo: number): void => {
    if (s !== undefined && escolhas.niveis > 0) nivel(obra, [[s.x - s.r * 0.3, s.y], [s.x + s.r * 0.3, s.y]], s.r * 1.15, alvo)
  }
  inteira(porTamanho[1], ALTO)
  inteira(porTamanho[2], FUNDO_DA_CAVERNA)
  inteira(porTamanho[4], ALTO)
  ilhas(obra, porTamanho[0])
  const comPoco = porTamanho[3]
  if (comPoco !== undefined && escolhas.agua > 0) molhar(obra, [[comPoco.x - 1.5, comPoco.y + 1], [comPoco.x + 2, comPoco.y]], comPoco.r * 0.6, 'agua')
  maisAbismo(obra, porTamanho.at(-1))
  acabar(obra, salas, () => [{ luz: dado() < 0.7 ? 'tocha' : 'lampiao' }, ...(dado() < 0.5 ? [{ peca: escolher(dado, ['barril', 'caixa', 'monteDeOuro'] as const), medida: { vezes: 0.8 } }] : [])]) // as const: são tipos do catálogo
}

/** Salões compridos ao longo do veio, com o cristal aceso nas paredes e uma fenda pequena. */
function cristal(obra: Obra): void {
  const { dado, escolhas } = obra
  pintar(obra, { rocha: 'cristal', enrugada: 0.7, pedras: 0.5, plantas: 0.7, umidade: 0.45 })
  const salas = lugares(obra, 8, [11, 17], 5)
  const veio = dado(-0.7, 0.7)
  for (const s of salas) {
    const dasIlhas = s === salas[1]
    s.achata = dasIlhas ? 0.9 : Math.min(0.66, s.achata)
    s.giro = veio + dado(-0.25, 0.25)
    salao(obra, contornoDe(obra, s, dasIlhas ? 0.16 : 0.36), dasIlhas ? 'nenhuma' : 'poucas')
  }
  for (const { a, b } of caminhos(salas, 2)) tunel(obra, torto(obra, a, b, 5), dado(2.4, 3.8))
  patamar(obra, salas[0], ALTO, 8)
  ilhas(obra, salas[1])
  patamar(obra, salas[2], ALTO, 8)
  patamar(obra, salas[2], MAIS_ALTO, 4.5)
  const [comFenda, comPoco] = [salas[3], salas[4]]
  if (comFenda !== undefined && escolhas.abismo > 0) porAbismo(obra, [[comFenda.x - comFenda.r * 0.3, comFenda.y], [comFenda.x + comFenda.r * 0.3, comFenda.y + 1]], comFenda.r * 0.42 * larguraDoAbismo(obra), false)
  if (comPoco !== undefined && escolhas.agua > 0) molhar(obra, [[comPoco.x - 3, comPoco.y], [comPoco.x + 3, comPoco.y + 1]], comPoco.r * 0.5, 'agua')
  acabar(obra, salas, () => [
    { luz: 'cristal', tamanho: 1.4 }, { luz: 'cristal', folga: 6 }, { luz: 'cristal', folga: 7 }, { luz: 'cristal', perto: [1.2, 3.5], folga: 4, tamanho: 2 }, { luz: 'cogumelo', perto: [0.6, 2], folga: 4 },
    ...(dado() < 0.5 ? [{ luz: 'tocha' as const, folga: 8 }] : []), // as const: é um dos tipos de luz
  ])
}

/** O chão entre a lava e o degrau da vala, em quadrados: cabe quem desce até ela. */
const BEIRA_DA_VALA = 2.5
/** A linha reta entre dois pontos, a cada quadrado. */
function aosPassos([ax, ay]: Ponto, [bx, by]: Ponto): readonly Ponto[] {
  const n = Math.max(1, Math.ceil(comprimento(bx - ax, by - ay)))
  return Array.from({ length: n + 1 }, (_, i): Ponto => [mistura(ax, bx, i / n), mistura(ay, by, i / n)])
}

/**
 * Uma forja dentro do vulcão: o salão grande com a lava numa vala do lado de cima e a praça de trabalho do lado de baixo, com a forja no meio;
 * o templo, numa sala mais alta, com o altar entre duas estátuas; e as salas de guardar minério em volta.
 */
function forja(obra: Obra): void {
  const { dado, k, escolhas } = obra
  const m = medida(obra)
  pintar(obra, { rocha: 'vulcanica', enrugada: 0.8, pedras: 0.5, plantas: 0, umidade: 0 })
  const grande: SalaoDaPronta = { x: dado(72, 88) * k, y: dado(56, 66) * k, r: dado(27, 31) * k, achata: 0.78, giro: dado(-0.12, 0.12) }
  const outras = lugares(obra, 7, [8, 12], 4, [{ ...grande, r: grande.r * 0.95 }])
  const salas = [grande, ...outras]
  cavarSaloes(obra, [grande], 0.24, 'poucas')
  cavarSaloes(obra, outras, 0.34, 'poucas')
  const noGrande = (u: number, v: number): Ponto => [grande.x + u * grande.r, grande.y + v * grande.r * grande.achata]
  // A vala da lava, mais funda que o chão, deitada no lado de cima do salão; e o rio que sai dela até a borda.
  const vala = curva([noGrande(-0.56, -0.3 + dado(-0.06, 0.06)), noGrande(-0.2, -0.44), noGrande(0.18, -0.36 + dado(-0.06, 0.06)), noGrande(0.56, -0.42)], 1)
  const largura = grande.r * 0.36
  const rumo = -Math.PI / 2 + dado(-0.7, 0.7)
  const rio = leitoDoRio(obra, vala[Math.floor(vala.length / 2)], [grande.x + Math.cos(rumo) * 120 * k, grande.y + Math.sin(rumo) * 120 * k])
  // A lava ninguém atravessa: o pino que cairia nela ganha uma língua de pedra até a metade de baixo do salão.
  const encosta = ([x, y]: Ponto, linha: readonly Ponto[], larga: number): boolean => linha.some(([u, v]) => comprimento(u - x, v - y) < (larga + PRACA) / 2 + 1)
  const naLava = (p: Ponto): boolean => encosta(p, vala, largura) || encosta(p, rio, LARGURA_DO_RIO)
  const linguas = escolhas.agua > 0 ? obra.chegadas.filter(naLava).map((p) => aosPassos(p, noGrande(0, 0.4))) : []
  if (escolhas.niveis > 0) nivel(obra, vala, largura + BEIRA_DA_VALA * 2, FUNDO_DA_CAVERNA)
  if (escolhas.agua > 0) molhar(obra, vala, largura, 'lava', 'lago', linguas.flat())
  rioAteABorda(obra, rio, 'lava', linguas.flat())
  for (const lingua of linguas) nivel(obra, lingua, PRACA, CHAO, true)
  for (const { a, b } of caminhos(salas, 2)) {
    // Do salão pequeno até a metade de baixo do grande: o túnel não atravessa a vala.
    const porta = (s: SalaoDaPronta): Pick<SalaoDaPronta, 'x' | 'y'> => (s === grande ? { x: grande.x, y: grande.y + grande.r * grande.achata * 0.4 } : s)
    tunel(obra, torto(obra, porta(a), porta(b), 4), dado(2.6, 4))
  }
  // O templo é a sala mais longe da forja: o chão inteiro dela fica em cima.
  const longe = (s: SalaoDaPronta): number => comprimento(s.x - grande.x, s.y - grande.y)
  const templo = outras.reduce((a, b) => (longe(b) > longe(a) ? b : a))
  if (escolhas.niveis > 0) nivel(obra, [[templo.x - templo.r * 0.3, templo.y], [templo.x + templo.r * 0.3, templo.y]], templo.r * 1.15, ALTO)
  patamar(obra, outras.find((s) => s !== templo), ALTO, 6)
  maisAbismo(obra, outras.filter((s) => s !== templo).at(-1))
  const [px, py] = noGrande(0, 0.36)
  const praca: SalaoDaPronta = { x: px, y: py, r: 1.5 * m, achata: 0.7, giro: 0 }
  acabar(obra, salas, (s) => {
    if (s === grande) return [
      ...vezes(3, (): PedidoDeMovel => ({ luz: 'tocha', perto: [0.7, 9], folga: 12 * m })),
      { peca: 'pocaDeLava', perto: [2, 9], folga: 4, medida: { vezes: 1.2, versao: 'crosta' } }, { peca: 'colunaDeBasalto', perto: [1.6, 4], folga: 4, medida: { versao: 'comBrasa' } },
    ]
    if (s === templo) return [{ luz: 'tocha' }, { luz: 'tocha', folga: 6 }]
    return [
      { luz: dado() < 0.6 ? 'tocha' : 'lampiao' }, { peca: 'pilhaDeMinerio', perto: [1.4, 4], medida: { vezes: 1.3 } }, { peca: escolher(dado, ['barril', 'caixa']) },
      { peca: escolher(dado, ['colunaDeBasalto', 'pedraEmCorda', 'geiserDeVapor', 'bombaVulcanica']), perto: [1.6, 6], folga: 3 },
    ]
  }, () => {
    const chao = andares(obra)
    // A praça primeiro, para ninguém tomar o lugar da forja: ela no meio, as bigornas em volta e o canal de escorrer o metal.
    const emVolta: SalaoDaPronta = { ...praca, r: 5 * m }
    mobiliar(obra, chao, praca, [{ peca: 'forjaDeLava', perto: [1.6, 9], folga: 0, medida: { vezes: 1.3 } }])
    mobiliar(obra, chao, emVolta, [
      { peca: 'canalDeLava', perto: [1.6, 9], folga: 3.2, medida: { versao: 'comComporta' } }, { peca: 'bigorna', perto: [1, 9], folga: 2.4, medida: { vezes: 1.2 } },
      { peca: 'bigorna', perto: [1, 9], folga: 2.4, medida: { vezes: 1.2 } }, { peca: 'pilhaDeMinerio', perto: [1.2, 9], folga: 2.6 }, { peca: 'barril', perto: [1, 9], folga: 1.8 },
    ])
    const noTemplo = (dx: number, r: number): SalaoDaPronta => ({ ...templo, x: templo.x + dx, r })
    mobiliar(obra, chao, noTemplo(0, 0.8), [{ peca: 'altarDeLava', perto: [1.6, 9], folga: 0, medida: { vezes: 1.3 } }])
    for (const lado of [-1, 1]) mobiliar(obra, chao, noTemplo(lado * 3.2, 0.6), [{ peca: 'estatuaDePedraNegra', perto: [1, 9], folga: 1.8, medida: { versao: lado < 0 ? 'guardiao' : 'olhosAcesos' } }])
  }, 'lava')
}

export const RECEITAS: Readonly<Record<TipoDaPronta, (obra: Obra) => void>> = { mina, lago, abismo, toca, cristal, forja }
/** O número de cada receita no sorteio: a mesma semente dá outra caverna em cada botão. */
export const NUMERO_DA_RECEITA: Readonly<Record<TipoDaPronta, number>> = { mina: 0, lago: 1, abismo: 2, toca: 3, cristal: 4, forja: 5 }

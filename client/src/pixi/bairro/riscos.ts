/** OS RISCOS DA CIDADE por cima do mapa do mestre: o que está escolhido, o que o mouse toca e o traço que ele está puxando. */
import type { Graphics } from 'pixi.js'
import { larguraDoRio } from '../../lib/agua/dados'
import { curvaGuardada } from '../../lib/agua/forma'
import { computeDashSegments } from '../../lib/dashPattern'
import { casaPeloNumero } from '../../regras/cidade/abertas'
import { comprimento, enxugar, mistura, type Ponto } from '../../regras/cidade/contas'
import { linhaPuxada } from '../../regras/cidade/gestosDaMuralha'
import { casasNoCaminho, type TracoDaRua } from '../../regras/cidade/gestosDaRua'
import { cantosDoMonumento } from '../../regras/cidade/imperio/obstaculos'
import { ilhaDaTela } from '../../regras/cidade/mar/ilhas/noMapa'
import { linhaPorTipo } from '../../regras/cidade/mar/linhaPorTipo'
import { MARCAS, cantosDaCasa, indiceDasCasas } from '../../regras/cidade/modelos'
import { moinhoPeloNumero, RAIO_DA_VARANDA, type Moinho } from '../../regras/cidade/moinho'
import { partesDaMuralha, type MedidasDaMuralha, type TracoDaMuralha } from '../../regras/cidade/muralha'
import { contornoDaPeca, pecaEscolhida } from '../../regras/cidade/pecasDaPraca'
import { pecaDaRua, ruaDaCidade, ruaDoMestre, ruasDaTela } from '../../regras/cidade/ruas'
import { FOLGA_DO_MURO, linhaDaMuralha } from '../../regras/cidade/terreno'
import type { AguaNova, EscolhidoNaCidade, RuaNova } from '../../stores/ferramentaDoBairro'
import type { MapData, RegionPoint } from '../../types/map'
import type { TipoDaObra } from '../../types/mapa/cidadeDoMar'
import { tintaDoCaminho } from '../terrenoDoChao'
import { gradeDaCidade } from './noPonto'

export const LATAO = 0xf3ba66
export const BRASA = 0xf0897f
const CLARO = 0xfffaee
const TINTA = 0x0c0a08
/** A casa que o traço vai tirar, desbotada. */
const DESBOTADO = { color: 0xece4ce, alpha: 0.62 } as const
const TINTA_DE_OUTRO_CHAO = 0xa39d92
const PEDRA = 0xb9b3a6
/** Traço e vão do contorno do bairro, em px da tela. */
const TRACEJADO = { traco: 9, vao: 7 }

export interface Pena {
  readonly g: Graphics
  /** Um px da tela, em px do mundo. */
  readonly z: number
}

const naTela = (pontos: readonly Ponto[], grade: number): RegionPoint[] => pontos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

function porALinha(g: Graphics, pontos: readonly RegionPoint[], fechada: boolean): void {
  g.poly(pontos.map((p) => ({ x: p.x, y: p.y })), fechada)
}

/** Risco claro com beira escura: aparece em cima de telha, grama e pedra. */
function riscar({ g, z }: Pena, pontos: readonly RegionPoint[], { fechada, cor, grossura = 2, alpha = 1, tracejado = false }: { readonly fechada: boolean; readonly cor: number; readonly grossura?: number; readonly alpha?: number; readonly tracejado?: boolean }): void {
  if (pontos.length < 2) return
  const por = (): void => {
    if (!tracejado) {
      porALinha(g, pontos, fechada)
      return
    }
    const volta = fechada ? [...pontos, pontos[0]] : [...pontos]
    for (const { from, to } of computeDashSegments(volta, { length: TRACEJADO.traco * z, period: (TRACEJADO.traco + TRACEJADO.vao) * z })) g.moveTo(from.x, from.y).lineTo(to.x, to.y)
  }
  por()
  g.stroke({ width: (grossura + 2) * z, color: TINTA, alpha: 0.65, join: 'round', cap: 'round' })
  por()
  g.stroke({ width: grossura * z, color: cor, alpha, join: 'round', cap: 'round' })
}

/** A linha deslocada para o lado: a beira de uma rua. */
function paralela(linha: readonly Ponto[], d: number): Ponto[] {
  return linha.map(([x, y], i) => {
    const a = linha[Math.max(0, i - 1)]
    const b = linha[Math.min(linha.length - 1, i + 1)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    return [x - ((b[1] - a[1]) / l) * d, y + ((b[0] - a[0]) / l) * d]
  })
}

/** A beira do muro, com a quina inteira: ele é feito de retas, e a da rua, que é curva, encolheria nos cantos. */
function beiraDoMuro({ p, fechada }: Pick<TracoDaMuralha, 'p' | 'fechada'>, d: number): Ponto[] {
  const n = p.length
  const normal = (a: Ponto, b: Ponto): Ponto => {
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
  }
  return p.map((v, i): Ponto => {
    const antes = i > 0 || fechada ? normal(p[(i + n - 1) % n], v) : normal(v, p[1])
    const depois = i < n - 1 || fechada ? normal(v, p[(i + 1) % n]) : antes
    const k = d / Math.max(0.5, 1 + antes[0] * depois[0] + antes[1] * depois[1])
    return [v[0] + (antes[0] + depois[0]) * k, v[1] + (antes[1] + depois[1]) * k]
  })
}

const LADOS_DA_RODA = 40
/** A varanda do moinho, de onde o clique o pega. */
export const contornoDoMoinho = ({ x, y, tam }: Moinho): readonly Ponto[] =>
  Array.from({ length: LADOS_DA_RODA }, (_, k): Ponto => [x + Math.cos((k * Math.PI * 2) / LADOS_DA_RODA) * RAIO_DA_VARANDA * tam, y + Math.sin((k * Math.PI * 2) / LADOS_DA_RODA) * RAIO_DA_VARANDA * tam])

function contornar(pena: Pena, map: MapData, coisa: EscolhidoNaCidade, cor: number, grossura: number, alpha: number): void {
  const grade = gradeDaCidade(map)
  if (coisa.tipo === 'ilha') {
    const ilha = ilhaDaTela(map, [coisa.x, coisa.y])
    if (ilha !== null) riscar(pena, naTela(ilha.terra.p, grade), { fechada: true, cor, grossura, alpha })
  } else if (coisa.tipo === 'casa') {
    const casa = casaPeloNumero(map, coisa.n)
    if (casa !== undefined) riscar(pena, naTela(cantosDaCasa(casa, 0.12), grade), { fechada: true, cor, grossura, alpha })
  } else if (coisa.tipo === 'moinho') {
    const moinho = moinhoPeloNumero(map.cidade, coisa.id)
    if (moinho !== null) riscar(pena, naTela(contornoDoMoinho(moinho), grade), { fechada: true, cor, grossura, alpha })
  } else if (coisa.tipo === 'peca') {
    const peca = pecaEscolhida(map, coisa.bairro, coisa.qual)
    if (peca !== null) riscar(pena, naTela(contornoDaPeca(peca.pintada), grade), { fechada: true, cor, grossura, alpha })
  } else if (coisa.tipo === 'rua') {
    const rua = ruaDaCidade(map, coisa.id)
    if (rua !== undefined) for (const lado of [1, -1]) riscar(pena, naTela(paralela(rua.linha, (lado * rua.largura) / 2), grade), { fechada: false, cor, grossura, alpha })
  } else if (coisa.tipo === 'muralha') {
    const muralha = map.cidade?.muralhas?.find((m) => m.id === coisa.id)
    if (muralha !== undefined) for (const lado of [1, -1]) riscar(pena, naTela(beiraDoMuro(muralha, (lado * muralha.largura) / 2), grade), { fechada: muralha.fechada, cor, grossura, alpha })
  } else if (coisa.tipo === 'agua') {
    const agua = map.aguas?.find((a) => a.id === coisa.id)
    if (agua !== undefined) {
      const xy = curvaGuardada(agua, map.grid)
      const linha = Array.from({ length: xy.length / 2 }, (_, i): Ponto => [xy[i * 2] / grade, xy[i * 2 + 1] / grade])
      if (agua.tipo === 'rio') for (const lado of [1, -1]) riscar(pena, naTela(paralela(linha, (lado * larguraDoRio(agua) * map.grid) / grade / 2), grade), { fechada: false, cor, grossura, alpha })
      else riscar(pena, naTela(linha, grade), { fechada: true, cor, grossura, alpha })
    }
  } else if (coisa.tipo === 'monumento') {
    const monumento = map.cidade?.monumentos?.find((m) => m.id === coisa.id)
    if (monumento !== undefined) riscar(pena, naTela(cantosDoMonumento(monumento), grade), { fechada: true, cor, grossura, alpha })
  } else {
    const bairro = map.cidade?.bairros.find((b) => b.id === coisa.id)
    if (bairro !== undefined) riscar(pena, naTela(bairro.contorno, grade), { fechada: true, cor, grossura, alpha, tracejado: true })
  }
}

const soDeBarco = (tipo: TipoDaObra | null): boolean => tipo === 'balsa' || tipo === 'barco'

/** Por onde a balsa e o barco passam. Só o mestre vê, com a ferramenta na mão: para a mesa, ali é mar. */
export function riscarAsBalsas(pena: Pena, map: MapData): void {
  const grade = gradeDaCidade(map)
  for (const { id, obra } of map.floor) {
    if (obra === undefined || !obra.trechos.some(([tipo]) => soDeBarco(tipo))) continue
    const linha = naTela(ruaDaCidade(map, id)?.linha ?? [], grade)
    if (linha.length < 2) continue
    for (const { tipo, pontos } of linhaPorTipo(linha, obra.trechos, (a, b, t) => ({ x: mistura(a.x, b.x, t), y: mistura(a.y, b.y, t) }))) {
      if (soDeBarco(tipo)) riscar(pena, pontos, { fechada: false, cor: CLARO, grossura: 1.5, alpha: 0.9, tracejado: true })
    }
  }
}

export const riscarEscolhido = (pena: Pena, map: MapData, coisa: EscolhidoNaCidade): void => contornar(pena, map, coisa, LATAO, 2, 1)

/** O que o clique pegaria agora. Um bairro inteiro não acende: ele cobre a tela. */
export function riscarSobOMouse(pena: Pena, map: MapData, coisa: EscolhidoNaCidade, apagando: boolean): void {
  if (coisa.tipo !== 'bairro') contornar(pena, map, coisa, apagando ? BRASA : CLARO, 1.5, apagando ? 1 : 0.85)
}

/** Cobre as casas que um Caminho ou uma Rua com este traço tiraria do lugar: é o que o mestre perde se soltar agora. */
export function desbotarNoCaminho(g: Graphics, map: MapData, traco: TracoDaRua): void {
  const { cidade } = map
  if (cidade === undefined || cidade.casas.length === 0 || traco.linha.length < 2) return
  const indice = indiceDasCasas(cidade.casas)
  const saem = casasNoCaminho((caixa) => indice.perto(caixa).map(({ casa }) => casa), traco).filter((c) => c[MARCAS] === 0)
  for (const casa of saem) {
    porALinha(g, naTela(cantosDaCasa(casa), cidade.grade), true)
    g.fill(DESBOTADO)
  }
}

export interface TracoNaTela {
  readonly tipo: 'bairro' | 'rua' | 'muralha' | 'cais' | 'agua'
  readonly pontos: readonly RegionPoint[]
  /** Feito num arrasto só; senão, quina por quina. */
  readonly livre: boolean
  /** O próximo clique fecha o contorno no começo. */
  readonly fecha: boolean
}

/** O que o traço da mão vai criar, com as escolhas do cartão. */
export interface OQueVaiNascer {
  readonly rua: RuaNova
  readonly muralha: MedidasDaMuralha
  readonly agua: AguaNova
}

/** O muro como vai ficar, com as torres e os vãos da mesma conta do gesto, e as casas no caminho dele. */
export function riscarAMuralha({ g, z }: Pena, map: MapData, muralha: TracoDaMuralha): void {
  const grade = gradeDaCidade(map)
  desbotarNoCaminho(g, map, { linha: linhaDaMuralha(muralha), largura: muralha.largura, folga: FOLGA_DO_MURO })
  const { panos, torres, vaos } = partesDaMuralha(muralha, ruasDaTela(map).map(({ rua }) => rua))
  const camadas = [{ mais: 3 * z, cor: { color: TINTA, alpha: 0.5 } }, { mais: 0, cor: { color: PEDRA } }]
  for (const { mais, cor } of camadas) {
    for (const pano of panos) porALinha(g, naTela(pano, grade), false)
    g.stroke({ width: muralha.largura * grade + mais, ...cor, cap: 'butt' })
    for (const { x, y, raio } of torres) g.circle(x * grade, y * grade, raio * grade + mais / 2)
    g.fill(cor)
  }
  // No vão do portão, só a pedra da passagem: a rua continua à vista.
  for (const { pontas } of vaos) porALinha(g, naTela(pontas, grade), false)
  g.stroke({ width: muralha.largura * grade, color: PEDRA, alpha: 0.55 })
}

/** Os pontos que a mão puxa na muralha escolhida; o que está na mão cresce. */
export function riscarQuinas({ g, z }: Pena, p: readonly Ponto[], grade: number, naMao?: number): void {
  for (const [i, { x, y }] of naTela(p, grade).entries()) {
    g.circle(x, y, (i === naMao ? 7 : 5) * z)
    g.fill({ color: LATAO })
    g.stroke({ width: 1.5 * z, color: TINTA, alpha: 0.8 })
  }
}

/** A ilha na mão do mestre, ou o monumento da capital: a margem onde ela vai ficar e as ligações se esticando. Onde não cabe, tudo fica vermelho. */
export function riscarAIlhaPuxada(pena: Pena, grade: number, { margem, ligacoes, cabe }: { readonly margem: readonly Ponto[]; readonly ligacoes: readonly (readonly [Ponto, Ponto])[]; readonly cabe: boolean }): void {
  const cor = cabe ? LATAO : BRASA
  const { g } = pena
  porALinha(g, naTela(margem, grade), true)
  g.fill({ color: cor, alpha: 0.18 })
  riscar(pena, naTela(margem, grade), { fechada: true, cor })
  for (const ligacao of ligacoes) riscar(pena, naTela(ligacao, grade), { fechada: false, cor, tracejado: true })
}

/** A peça da praça na mão, onde ela vai cair. */
export const riscarAPeca = (pena: Pena, grade: number, contorno: readonly Ponto[]): void => riscar(pena, naTela(contorno, grade), { fechada: true, cor: LATAO, grossura: 2.5 })

/** A alça redonda no meio da ilha ou do monumento, com as quatro pontas de quem anda para todo lado. */
export function riscarAlcaDaIlha({ g, z }: Pena, { x, y }: RegionPoint, cor: number): void {
  g.circle(x, y, 13 * z)
  g.fill({ color: cor })
  g.stroke({ width: 1.5 * z, color: TINTA, alpha: 0.8 })
  g.moveTo(x - 7 * z, y).lineTo(x + 7 * z, y).moveTo(x, y - 7 * z).lineTo(x, y + 7 * z)
  for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.moveTo(x + (u * 4 + v * 3) * z, y + (v * 4 + u * 3) * z).lineTo(x + u * 7 * z, y + v * 7 * z).lineTo(x + (u * 4 - v * 3) * z, y + (v * 4 - u * 3) * z)
  g.stroke({ width: 1.6 * z, color: TINTA, cap: 'round', join: 'round' })
}

const [COR_DO_MAR, COR_DA_TERRA] = [0x2f7f96, 0x7f9a55]

/** O mar ou a terra que o pincel já pintou. */
function riscarOPincel({ g }: Pena, pontos: readonly RegionPoint[], { faz, tamanho }: AguaNova, grade: number): void {
  const cor = faz === 'agua' ? COR_DO_MAR : COR_DA_TERRA
  if (pontos.length === 1) {
    g.circle(pontos[0].x, pontos[0].y, (tamanho * grade) / 2)
    g.fill({ color: cor, alpha: 0.55 })
    return
  }
  porALinha(g, pontos, false)
  g.stroke({ width: tamanho * grade, color: cor, alpha: 0.55, join: 'round', cap: 'round' })
}

/** Em volta do ponteiro: o tamanho do pincel ou o chão que o farol abre. */
export function riscarARoda({ g, z }: Pena, { x, y }: RegionPoint, raio: number): void {
  g.circle(x, y, raio)
  g.stroke({ width: 3.5 * z, color: TINTA, alpha: 0.6 })
  g.circle(x, y, raio)
  g.stroke({ width: 1.5 * z, color: CLARO, alpha: 0.95 })
}

export function riscarTraco(pena: Pena, map: MapData, { tipo, pontos, livre, fecha }: TracoNaTela, { rua, muralha: medidas, agua }: OQueVaiNascer): void {
  const { g, z } = pena
  if (tipo === 'agua' && agua.jeito === 'pincel') {
    riscarOPincel(pena, pontos, agua, gradeDaCidade(map))
    return
  }
  if (tipo === 'bairro' || tipo === 'agua') {
    if (pontos.length > 2) {
      porALinha(g, pontos, true)
      g.fill(tipo === 'bairro' ? { color: LATAO, alpha: 0.16 } : { color: agua.faz === 'agua' ? COR_DO_MAR : COR_DA_TERRA, alpha: 0.55 })
    }
    riscar(pena, pontos, { fechada: pontos.length > 2, cor: LATAO, tracejado: true })
  } else if (tipo === 'muralha') riscarAMuralhaPuxada(pena, map, pontos, medidas)
  else riscarARua(pena, map, pontos, rua)
  if (livre && tipo !== 'bairro' && tipo !== 'agua') return
  for (const [i, p] of (livre ? pontos.slice(0, 1) : pontos).entries()) {
    g.circle(p.x, p.y, (i === 0 && fecha ? 8 : 4) * z)
    g.fill({ color: LATAO })
    g.stroke({ width: 1.5 * z, color: TINTA, alpha: 0.8 })
  }
}

/** Curta demais para virar muro, ainda é só um risco. */
function riscarAMuralhaPuxada(pena: Pena, map: MapData, pontos: readonly RegionPoint[], medidas: MedidasDaMuralha): void {
  const grade = gradeDaCidade(map)
  const linha = linhaPuxada(pontos.map((p): Ponto => [p.x / grade, p.y / grade]))
  if (linha === null) riscar(pena, pontos, { fechada: false, cor: PEDRA })
  else riscarAMuralha(pena, map, { ...linha, ...medidas })
}

/** A rua como vai ficar, com a mesma curva do gesto, e as casas no caminho dela. */
function riscarARua({ g, z }: Pena, map: MapData, pontos: readonly RegionPoint[], { largura, chao }: RuaNova): void {
  const grade = gradeDaCidade(map)
  const enxuto = enxugar(pontos.map((p): Ponto => [p.x / grade, p.y / grade]), 0.6)
  const peca = enxuto.length < 2 ? null : pecaDaRua('previa', enxuto, largura, chao, grade)
  const rua = peca === null ? null : ruaDoMestre(peca, grade)
  if (rua === null) return
  desbotarNoCaminho(g, map, rua)
  const linha = naTela(rua.linha, grade)
  porALinha(g, linha, false)
  g.stroke({ width: largura * grade + 3 * z, color: TINTA, alpha: 0.5, join: 'round', cap: 'round' })
  porALinha(g, linha, false)
  g.stroke({ width: largura * grade, color: tintaDoCaminho(chao) ?? TINTA_DE_OUTRO_CHAO, join: 'round', cap: 'round' })
}

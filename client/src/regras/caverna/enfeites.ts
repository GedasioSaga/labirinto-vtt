/**
 * AS PLANTAS, OS COGUMELOS E AS PEDRAS DO CHÃO DA CAVERNA: a régua de cada um e o que a mão tirou ou pôs. A marca é do lugar, e não da
 * planta: outro sorteio, outra rocha ou outra régua mudam o que nasce, e o que se tirou continua tirado. Pura.
 */
import type { AparenciaDaCaverna, EnfeiteDaCaverna, EnfeitesDaCaverna, TipoDeEnfeite, UmaTirada } from '../../types/mapa/caverna'
import { caixaDosPontos, dentroDoContorno, distanciaAoTrecho, sorte, type Ponto } from '../cidade/contas'
import { pincelar } from './gestos'
import { CELULAS, LADO_DO_BLOCO, celulaEm, comAJanela, janelaEmVolta, lerBlocos, malhaDaJanela, type MedidaDaMalha } from './malha'
import { alargar } from './ruido'

/** Os que têm régua e botão no painel. */
export const TIPOS_DE_ENFEITE: readonly TipoDeEnfeite[] = ['plantas', 'cogumelos', 'pedras', 'estalagmites']
const TIRADAS: readonly UmaTirada[] = ['umaPlanta', 'umaPedra', 'umaDoMonte', 'umaDaMao']
/** Todas as listas de marcas: o arquivo, o recorte da jogadora e o azulejo sujo leem por aqui. */
export const ENFEITES: readonly EnfeiteDaCaverna[] = [...TIPOS_DE_ENFEITE, ...TIRADAS]
const ehTipo = (que: EnfeiteDaCaverna): que is TipoDeEnfeite => TIPOS_DE_ENFEITE.some((t) => t === que)

/** Ali vale a régua. */
export const DO_SORTEIO = 0
export const TIRADO = 1
export const POUCOS = 2
export const MUITOS = 3
/** A maior marca de cada lista: nas tiradas de uma em uma, os três bits juntos. */
export const marcaMaxDe = (que: EnfeiteDaCaverna): number => (ehTipo(que) ? MUITOS : 7)

/** Quanto há de cada um, de 0 a 1. Sem régua própria, os cogumelos e as pontas de pedra seguem a das plantas. */
export const quantoHa = ({ plantas, pedras, cogumelos = plantas, estalagmites = plantas }: AparenciaDaCaverna): Readonly<Record<TipoDeEnfeite, number>> => ({ plantas, cogumelos, pedras, estalagmites })

/** Com o pincel até esta largura, cada clique põe um. Mais largo, "poucos" salteia. */
const PINCEL_DE_UM_SO = 1.5
const QUANTOS_SALTEADOS = 0.4
const SORTEIO_DO_SALTO = 83

/** "Poucos" pula este quadrado? */
const salteia = (marca: number, i: number, j: number): boolean => marca === POUCOS && sorte(SORTEIO_DO_SALTO, i, j, 1) > QUANTOS_SALTEADOS

/** Os quadrados inteiros de meio dentro da área. Menor que um quadrado, vale o do primeiro canto. */
function quadradosDaArea({ L, A }: MedidaDaMalha, contorno: readonly Ponto[], marca: number): Set<number> {
  const [colunas, linhas] = [Math.ceil(L / CELULAS), Math.ceil(A / CELULAS)]
  const quadrados = new Set<number>()
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  for (let j = Math.max(0, Math.floor(y0)); j <= Math.min(linhas - 1, y1); j += 1) {
    for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(colunas - 1, x1); i += 1) if (dentroDoContorno(contorno, i + 0.5, j + 0.5) && !salteia(marca, i, j)) quadrados.add(j * colunas + i)
  }
  return quadrados
}

/** Os quadrados inteiros em que o traço põe: o da mão e os de meio coberto pelo pincel. */
function quadradosDoTraco({ L, A }: MedidaDaMalha, linha: readonly Ponto[], largura: number, marca: number): Set<number> {
  const colunas = Math.ceil(L / CELULAS)
  const linhas = Math.ceil(A / CELULAS)
  const quadrados = new Set<number>()
  const alcance = Math.max(0.5, largura / 2 - 0.25)
  const doPonto = ([x, y]: Ponto): void => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    if (i >= 0 && j >= 0 && i < colunas && j < linhas) quadrados.add(j * colunas + i)
  }
  doPonto(linha[0])
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    const [x0, y0, x1, y1] = alargar(caixaDosPontos([a, b]), alcance)
    for (let j = Math.max(0, Math.floor(y0)); j <= Math.min(linhas - 1, y1); j += 1) {
      for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(colunas - 1, x1); i += 1) {
        if (distanciaAoTrecho(i + 0.5, j + 0.5, a[0], a[1], b[0], b[1]) >= alcance) continue
        if (largura > PINCEL_DE_UM_SO && salteia(marca, i, j)) continue
        quadrados.add(j * colunas + i)
      }
    }
  }
  return quadrados
}

/**
 * As marcas com o que o traço deixou nestes tipos. Tirar e devolver à régua vão por célula, na beira exata do pincel; pôr vai por quadrado
 * inteiro, para um clique dar uma peça. `fechado`: os pontos são o contorno de uma área. Nada mudou: o mesmo objeto; tudo de volta à régua:
 * `undefined`.
 */
export function pintarEnfeites(antes: EnfeitesDaCaverna | undefined, medida: MedidaDaMalha, pontos: readonly Ponto[], largura: number, pedidos: readonly EnfeiteDaCaverna[], marca: number, fechado = false): EnfeitesDaCaverna | undefined {
  const tipos = pedidos.filter(ehTipo)
  if (pontos.length === 0 || tipos.length === 0) return antes
  const linha = pontos.length > 1 ? pontos : [pontos[0], pontos[0]]
  const [x0, y0, x1, y1] = alargar(caixaDosPontos(linha), largura / 2 + 1)
  const janela = janelaEmVolta([Math.floor(x0 * CELULAS), Math.floor(y0 * CELULAS), Math.min(medida.L - 1, Math.floor(x1 * CELULAS)), Math.min(medida.A - 1, Math.floor(y1 * CELULAS))])
  if (janela === null) return antes
  const [di, dj] = [janela.coluna * LADO_DO_BLOCO, janela.linha * LADO_DO_BLOCO]
  const tocadas = new Map<EnfeiteDaCaverna, number[]>(tipos.map((que) => [que, []]))
  const por = (que: EnfeiteDaCaverna, i: number, j: number): void => {
    if (i < medida.L && j < medida.A) tocadas.get(que)?.push((j - dj) * janela.L + i - di)
  }
  if (marca >= POUCOS) {
    const colunas = Math.ceil(medida.L / CELULAS)
    for (const s of fechado ? quadradosDaArea(medida, linha, marca) : quadradosDoTraco(medida, linha, largura, marca)) {
      const [i, j] = [(s % colunas) * CELULAS, Math.floor(s / colunas) * CELULAS]
      // Com mais de um tipo marcado, cada quadrado fica com um deles: sai uma mistura, e não uma pilha.
      const que = tipos[Math.floor(sorte(SORTEIO_DO_SALTO, i, j, 2) * tipos.length)]
      for (let v = 0; v < CELULAS; v += 1) for (let u = 0; u < CELULAS; u += 1) por(que, i + u, j + v)
    }
  } else pincelar({ ...medida, irregular: 0 }, linha, largura, (q) => tipos.forEach((que) => por(que, q % medida.L, Math.floor(q / medida.L))), fechado)
  // Pôr e devolver à régua valem para o lugar inteiro: as que tinham saído dali de uma em uma voltam.
  if (marca !== TIRADO && antes !== undefined) {
    const daArea = [...tocadas.values()].flat()
    for (const uma of TIRADAS) if (antes[uma] !== undefined && (uma === 'umaDaMao' || tipos.some((t) => (t === 'pedras') === (uma !== 'umaPlanta')))) tocadas.set(uma, daArea)
  }
  let depois: EnfeitesDaCaverna = antes ?? {}
  for (const [que, celulas] of tocadas) {
    if (celulas.length === 0) continue
    const lista = depois[que] ?? []
    const malha = malhaDaJanela(lerBlocos(lista, DO_SORTEIO), janela)
    for (const q of celulas) malha[q] = ehTipo(que) ? marca : DO_SORTEIO
    const nova = comAJanela(lista, malha, janela, DO_SORTEIO)
    if (nova === lista) continue
    const { [que]: _antes, ...resto } = depois
    depois = nova.length === 0 ? resto : { ...resto, [que]: nova }
  }
  if (depois === antes) return antes
  return Object.keys(depois).length === 0 ? undefined : depois
}

/** A peça de um sorteio numa célula: a lista, o bit dela e a célula de meio quadrado. */
export interface UmaDaCaverna {
  readonly lista: UmaTirada
  readonly bit: number
  readonly i: number
  readonly j: number
}

/** As marcas com esta peça tirada: só o bit dela na célula. Já tirada: o mesmo objeto. */
export function tirarUma(antes: EnfeitesDaCaverna | undefined, { lista: que, bit, i, j }: UmaDaCaverna): EnfeitesDaCaverna | undefined {
  const lista = antes?.[que] ?? []
  const janela = janelaEmVolta([i, j, i, j])
  const tem = celulaEm(lerBlocos(lista, DO_SORTEIO), i, j)
  if (janela === null || (tem & bit) !== 0) return antes
  const malha = malhaDaJanela(lerBlocos(lista, DO_SORTEIO), janela)
  malha[(j - janela.linha * LADO_DO_BLOCO) * janela.L + i - janela.coluna * LADO_DO_BLOCO] = tem | bit
  return { ...antes, [que]: comAJanela(lista, malha, janela, DO_SORTEIO) }
}

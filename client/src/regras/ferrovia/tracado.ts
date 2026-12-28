/**
 * DO TRAÇO DA MÃO À LINHA (28/12/2026): a mão treme, o trem não. O traço vira uma curva longa (média pesada ao longo dele, com as
 * pontas no lugar) e fica com um ponto por casa. O ramal que nasce no meio de outra linha sai por cima dela e abre devagar. Pura.
 */
import type { RegionPoint } from '../../types/map'
import { linhaDoTrilho, lugarNaLinha, type FormaDoTrilho } from './linha'

/** O alcance da média, em casas, com a régua "Curva suave" no máximo. */
const ALCANCE_MAXIMO = 4
const PASSO_FINO = 0.25
/** Entre dois pontos guardados, em casas. */
export const PASSO_DOS_PONTOS = 1
/** Até onde o ramal usa para abrir, em casas, e a parte dele que isso pode tomar. */
const SAIDA_DO_RAMAL = 6
const PARTE_DO_RAMAL = 0.4
/** Mais atravessado que isto o ramal cruza a linha, e não sai dela. */
const ANGULO_DE_SAIDA = Math.PI / 3

/** Pontos a cada `passo` px ao longo da linha quebrada, com as duas pontas. */
export function reamostrar(pontos: readonly RegionPoint[], passo: number): RegionPoint[] {
  if (pontos.length < 2) return pontos.map((p) => ({ x: p.x, y: p.y }))
  const andado = [0]
  for (let i = 1; i < pontos.length; i += 1) andado.push(andado[i - 1] + Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].y - pontos[i - 1].y))
  const total = andado[andado.length - 1]
  const vaos = Math.max(1, Math.round(total / passo))
  const saida: RegionPoint[] = []
  let i = 0
  for (let k = 0; k <= vaos; k += 1) {
    const s = (total * k) / vaos
    while (i + 2 < andado.length && andado[i + 1] < s) i += 1
    const vao = andado[i + 1] - andado[i]
    const t = vao > 0 ? Math.min(1, (s - andado[i]) / vao) : 0
    saida.push({ x: pontos[i].x + (pontos[i + 1].x - pontos[i].x) * t, y: pontos[i].y + (pontos[i + 1].y - pontos[i].y) * t })
  }
  return saida
}

/** A média pesada pela distância. Fora da linha aberta o traço continua espelhado na ponta: assim ela não sai do lugar. */
function amaciar(pontos: readonly RegionPoint[], alcance: number, fechada: boolean): RegionPoint[] {
  const n = pontos.length
  const ate = Math.ceil(alcance * 3)
  if (ate < 1 || n < 3) return [...pontos]
  const pesos = Array.from({ length: ate + 1 }, (_, k) => Math.exp(-(k * k) / (2 * alcance * alcance)))
  const pega = (i: number): RegionPoint => {
    if (fechada) return pontos[((i % n) + n) % n]
    if (i >= 0 && i < n) return pontos[i]
    const ponta = i < 0 ? pontos[0] : pontos[n - 1]
    const espelho = pontos[Math.min(n - 1, Math.max(0, i < 0 ? -i : 2 * (n - 1) - i))]
    return { x: 2 * ponta.x - espelho.x, y: 2 * ponta.y - espelho.y }
  }
  return pontos.map((_, i) => {
    let x = 0
    let y = 0
    let soma = 0
    for (let k = -ate; k <= ate; k += 1) {
      const p = pega(i + k)
      const peso = pesos[Math.abs(k)]
      x += p.x * peso
      y += p.y * peso
      soma += peso
    }
    return { x: x / soma, y: y / soma }
  })
}

/** O traço da mão com a curva aberta. `forca` de 0 (como a mão fez) a 1. Na volta (`fechada`) o último ponto não repete o primeiro. */
export function suavizarTraco(bruto: readonly RegionPoint[], forca: number, grid: number, fechada = false): RegionPoint[] {
  if (bruto.length < 2) return bruto.map((p) => ({ x: p.x, y: p.y }))
  const volta = fechada ? [...bruto, bruto[0]] : bruto
  const fino = reamostrar(volta, PASSO_FINO * grid)
  const alcance = (Math.min(1, Math.max(0, forca)) * ALCANCE_MAXIMO) / PASSO_FINO
  const macio = fechada ? amaciar(fino.slice(0, -1), alcance, true) : amaciar(fino, alcance, false)
  const pontos = reamostrar(fechada ? [...macio, macio[0]] : macio, PASSO_DOS_PONTOS * grid)
  return fechada ? pontos.slice(0, -1) : pontos
}

/** A linha que já existe com um ponto por casa: a mesma curva, com pontos a distâncias iguais. */
export function comPontosPorCasa(forma: FormaDoTrilho, grid: number): RegionPoint[] {
  const linha = linhaDoTrilho(forma, grid)
  const vaos = Math.max(linha.fechada ? 3 : 1, Math.round(linha.total / (PASSO_DOS_PONTOS * grid)))
  return Array.from({ length: linha.fechada ? vaos : vaos + 1 }, (_, k) => {
    const { x, y } = lugarNaLinha(linha, k === vaos ? linha.total : (linha.total * k) / vaos)
    return { x, y }
  })
}

/** "Abrir as curvas": a mesma linha, amaciada mais uma vez. */
export function abrirCurvas(forma: FormaDoTrilho, forca: number, grid: number): RegionPoint[] {
  const linha = linhaDoTrilho(forma, grid)
  const fino = Array.from({ length: linha.s.length - (linha.fechada ? 1 : 0) }, (_, i) => ({ x: linha.xy[i * 2], y: linha.xy[i * 2 + 1] }))
  return suavizarTraco(fino, Math.max(0.25, forca), grid, linha.fechada)
}

/**
 * O começo do ramal, deitado na linha de onde ele sai: as primeiras casas viram uma curva que parte na direção dela (`angulo`, num
 * sentido ou no outro) e chega no traço da mão. Atravessado demais, o traço fica como está. Para o fim do traço, a lista ao contrário.
 */
export function sairPelaTangente(pontos: readonly RegionPoint[], angulo: number, grid: number): RegionPoint[] {
  if (pontos.length < 3) return [...pontos]
  const linha = linhaDoTrilho({ pontos: [...pontos] }, grid)
  const alcance = Math.min(SAIDA_DO_RAMAL * grid, linha.total * PARTE_DO_RAMAL)
  if (alcance < PASSO_DOS_PONTOS * grid) return [...pontos]
  const entrada = lugarNaLinha(linha, alcance)
  const [origem] = pontos
  const rumo = Math.atan2(entrada.y - origem.y, entrada.x - origem.x)
  const sentido = Math.cos(rumo - angulo) >= 0 ? 1 : -1
  const saida = { x: Math.cos(angulo) * sentido, y: Math.sin(angulo) * sentido }
  if (Math.acos(Math.min(1, Math.cos(rumo) * saida.x + Math.sin(rumo) * saida.y)) > ANGULO_DE_SAIDA) return [...pontos]
  const chegada = { x: Math.cos(entrada.ang), y: Math.sin(entrada.ang) }
  const vaos = Math.max(2, Math.round(alcance / (PASSO_DOS_PONTOS * grid)))
  const abre = Array.from({ length: vaos + 1 }, (_, k) => {
    const t = k / vaos
    const [h0, h1, h2, h3] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, 3 * t ** 2 - 2 * t ** 3, t ** 3 - t ** 2]
    return {
      x: h0 * origem.x + h1 * saida.x * alcance + h2 * entrada.x + h3 * chegada.x * alcance,
      y: h0 * origem.y + h1 * saida.y * alcance + h2 * entrada.y + h3 * chegada.y * alcance,
    }
  })
  const resto = pontos.filter((_, i) => {
    const amostra = linha.pos.indexOf(i)
    return amostra >= 0 && linha.s[amostra] > alcance + (PASSO_DOS_PONTOS * grid) / 2
  })
  return resto.length === 0 ? abre : [...abre, ...resto]
}

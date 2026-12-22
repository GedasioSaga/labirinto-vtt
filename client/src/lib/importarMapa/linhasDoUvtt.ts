/**
 * AS LINHAS DE UM MAPA PRONTO viram segmentos de parede (22/12/2026, item 27): enxutas (a pedra redonda chega com sessenta
 * tracinhos, e cada parede custa na visão), abertas no vão das portas e cortadas na beira do mapa. Tudo em casas. Pura.
 */
import type { PassagemUvtt, PontoEmCasas } from './lerUvtt'

export interface Segmento {
  readonly de: PontoEmCasas
  readonly ate: PontoEmCasas
}

/** Quanto o contorno pode sair do lugar ao perder pontos, em casas: menos de 2 px numa casa de 64. */
const FOLGA_DO_CONTORNO = 0.025
/** A parede passa por baixo da porta quando corre na mesma linha, com esta folga. */
const FOLGA_DO_VAO = 0.05

const distancia = (a: PontoEmCasas, b: PontoEmCasas): number => Math.hypot(b.x - a.x, b.y - a.y)
const noMeio = ({ de, ate }: Segmento, t: number): PontoEmCasas => ({ x: de.x + (ate.x - de.x) * t, y: de.y + (ate.y - de.y) * t })

function longeDaReta(p: PontoEmCasas, a: PontoEmCasas, b: PontoEmCasas): number {
  const comprimento = distancia(a, b)
  if (comprimento === 0) return distancia(p, a)
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / comprimento
}

/** Os índices que ficam entre `inicio` e `fim`: o ponto mais longe da reta fica enquanto passar da folga. */
function pontosQueFicam(linha: readonly PontoEmCasas[], inicio: number, fim: number, ficam: Set<number>): void {
  let maisLonge = -1
  let distanciaDele = FOLGA_DO_CONTORNO
  for (let i = inicio + 1; i < fim; i += 1) {
    const longe = longeDaReta(linha[i], linha[inicio], linha[fim])
    if (longe > distanciaDele) {
      maisLonge = i
      distanciaDele = longe
    }
  }
  if (maisLonge === -1) return
  ficam.add(maisLonge)
  pontosQueFicam(linha, inicio, maisLonge, ficam)
  pontosQueFicam(linha, maisLonge, fim, ficam)
}

const chaveDoPonto = (p: PontoEmCasas): string => `${p.x.toFixed(3)},${p.y.toFixed(3)}`

/** A linha com menos pontos. `presos`: onde outra parede encosta; sem eles, a emenda abriria uma fresta por onde a luz passa. */
function linhaEnxuta(linha: readonly PontoEmCasas[], presos: ReadonlySet<string>): PontoEmCasas[] {
  const ultimo = linha.length - 1
  // Contorno fechado começa e termina no mesmo ponto: o do meio segura a volta, senão ela sumiria numa reta de tamanho zero.
  const meio = distancia(linha[0], linha[ultimo]) < FOLGA_DO_CONTORNO ? [Math.floor(ultimo / 2)] : []
  const fixos = [0, ...meio, ultimo, ...linha.flatMap((p, i) => (presos.has(chaveDoPonto(p)) ? [i] : []))]
  const ordenados = [...new Set(fixos)].sort((a, b) => a - b)
  const ficam = new Set(ordenados)
  for (let i = 1; i < ordenados.length; i += 1) pontosQueFicam(linha, ordenados[i - 1], ordenados[i], ficam)
  return linha.filter((_, i) => ficam.has(i))
}

/** O segmento sem o pedaço que corre por baixo da passagem: senão a porta aberta continuaria barrando. */
function semOVao(segmento: Segmento, { de, ate }: PassagemUvtt): Segmento[] {
  const comprimento = distancia(segmento.de, segmento.ate)
  if (comprimento === 0) return []
  if (longeDaReta(de, segmento.de, segmento.ate) > FOLGA_DO_VAO || longeDaReta(ate, segmento.de, segmento.ate) > FOLGA_DO_VAO) return [segmento]
  const dx = (segmento.ate.x - segmento.de.x) / comprimento
  const dy = (segmento.ate.y - segmento.de.y) / comprimento
  const ondeCai = (p: PontoEmCasas): number => ((p.x - segmento.de.x) * dx + (p.y - segmento.de.y) * dy) / comprimento
  const [abre, fecha] = [ondeCai(de), ondeCai(ate)].sort((a, b) => a - b)
  if (fecha <= 0 || abre >= 1) return [segmento]
  return [
    ...(abre > 0 ? [{ de: segmento.de, ate: noMeio(segmento, abre) }] : []),
    ...(fecha < 1 ? [{ de: noMeio(segmento, fecha), ate: segmento.ate }] : []),
  ]
}

/** O pedaço do segmento que cai dentro do mapa; `null` = todo fora (a exportação de um recorte traz as paredes de fora). */
export function dentroDoMapa(segmento: Segmento, largura: number, altura: number): Segmento | null {
  let entra = 0
  let sai = 1
  const lados: readonly (readonly [number, number])[] = [
    [segmento.de.x - segmento.ate.x, segmento.de.x],
    [segmento.ate.x - segmento.de.x, largura - segmento.de.x],
    [segmento.de.y - segmento.ate.y, segmento.de.y],
    [segmento.ate.y - segmento.de.y, altura - segmento.de.y],
  ]
  for (const [passo, folga] of lados) {
    if (passo === 0) {
      if (folga < 0) return null
      continue
    }
    const t = folga / passo
    if (passo < 0) entra = Math.max(entra, t)
    else sai = Math.min(sai, t)
  }
  if (entra >= sai) return null
  return entra === 0 && sai === 1 ? segmento : { de: noMeio(segmento, entra), ate: noMeio(segmento, sai) }
}

/** Todas as linhas do arquivo como paredes retas, já abertas nas passagens e cortadas no tamanho do mapa. */
export function segmentosDasLinhas(
  linhas: readonly (readonly PontoEmCasas[])[],
  passagens: readonly PassagemUvtt[],
  largura: number,
  altura: number,
): Segmento[] {
  const pontas = [...linhas.flatMap((linha) => [linha[0], linha[linha.length - 1]]), ...passagens.flatMap((p) => [p.de, p.ate])]
  const presos = new Set(pontas.map(chaveDoPonto))
  return linhas.flatMap((linha) => {
    const enxuta = linhaEnxuta(linha, presos)
    return enxuta.slice(1).flatMap((ate, i) => {
      let pedacos: Segmento[] = [{ de: enxuta[i], ate }]
      for (const passagem of passagens) pedacos = pedacos.flatMap((pedaco) => semOVao(pedaco, passagem))
      return pedacos.flatMap((pedaco) => {
        const dentro = dentroDoMapa(pedaco, largura, altura)
        return dentro === null ? [] : [dentro]
      })
    })
  })
}

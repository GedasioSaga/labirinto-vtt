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
/** A linha comprida é enxugada em trechos: a serra com milhares de dentes não pode estourar a pilha nem prender a tela. */
const PONTOS_POR_TRECHO = 500
/**
 * Até onde, para cada lado da porta, a parede é dela: em casas, e em parte da largura da porta. Cabem aqui a porta desenhada um
 * pouco fora da linha, as duas faces da parede grossa e a curva da torre.
 */
const FUNDO_DO_VAO = { casas: 0.25, daLargura: 0.2 }
/** A parede que faz mais que este ângulo com a porta é outra, que só encosta na ponta. */
const MESMO_RUMO = Math.cos(Math.PI / 4)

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
  const fixos = [0, ...meio, ultimo, ...linha.flatMap((p, i) => (i % PONTOS_POR_TRECHO === 0 || presos.has(chaveDoPonto(p)) ? [i] : []))]
  const ordenados = [...new Set(fixos)].sort((a, b) => a - b)
  const ficam = new Set(ordenados)
  for (let i = 1; i < ordenados.length; i += 1) pontosQueFicam(linha, ordenados[i - 1], ordenados[i], ficam)
  return linha.filter((_, i) => ficam.has(i))
}

/** De que parte a que parte do caminho de `a` até `b` ele corre dentro da caixa; `null` = passa por fora. */
function trechoNaCaixa(a: PontoEmCasas, b: PontoEmCasas, menor: PontoEmCasas, maior: PontoEmCasas): readonly [entra: number, sai: number] | null {
  let entra = 0
  let sai = 1
  const lados: readonly (readonly [passo: number, folga: number])[] = [
    [a.x - b.x, a.x - menor.x],
    [b.x - a.x, maior.x - a.x],
    [a.y - b.y, a.y - menor.y],
    [b.y - a.y, maior.y - a.y],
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
  return entra >= sai ? null : [entra, sai]
}

/**
 * O segmento sem o pedaço que corre pela passagem: senão a porta aberta continuaria barrando. Onde a parede não passa bem na
 * linha da porta, o batente liga uma à outra: sem ele, a luz sairia pela fresta com a porta fechada.
 */
function semOVao(segmento: Segmento, { de, ate }: PassagemUvtt): Segmento[] {
  const [largura, comprimento] = [distancia(de, ate), distancia(segmento.de, segmento.ate)]
  const [ux, uy] = [(ate.x - de.x) / largura, (ate.y - de.y) / largura]
  /** Na medida da porta: `x` ao longo dela, `y` para o lado. */
  const naPorta = (p: PontoEmCasas): PontoEmCasas => ({ x: (p.x - de.x) * ux + (p.y - de.y) * uy, y: (p.y - de.y) * ux - (p.x - de.x) * uy })
  const [a, b] = [naPorta(segmento.de), naPorta(segmento.ate)]
  if (Math.abs(b.x - a.x) < comprimento * MESMO_RUMO) return [segmento]
  const fundo = Math.max(FUNDO_DO_VAO.casas, largura * FUNDO_DO_VAO.daLargura)
  const trecho = trechoNaCaixa(a, b, { x: 0, y: -fundo }, { x: largura, y: fundo })
  if (trecho === null) return [segmento]
  const [abre, fecha] = trecho.map((t) => ({ t, ponto: noMeio(segmento, t), y: Math.abs(a.y + (b.y - a.y) * t) }))
  // Saiu pela frente da porta, e não pela ponta dela: é uma parede que cruza ali, e não a da porta.
  if ((abre.t > 0 && abre.y >= fundo) || (fecha.t < 1 && fecha.y >= fundo)) return [segmento]
  const [pontaDeAbrir, pontaDeFechar] = b.x > a.x ? [de, ate] : [ate, de]
  return [
    ...(abre.t > 0 ? [{ de: segmento.de, ate: abre.ponto }, { de: abre.ponto, ate: pontaDeAbrir }] : []),
    ...(fecha.t < 1 ? [{ de: pontaDeFechar, ate: fecha.ponto }, { de: fecha.ponto, ate: segmento.ate }] : []),
  ]
}

/** O pedaço do segmento que cai dentro do mapa; `null` = todo fora (a exportação de um recorte traz as paredes de fora). */
export function dentroDoMapa(segmento: Segmento, largura: number, altura: number): Segmento | null {
  const trecho = trechoNaCaixa(segmento.de, segmento.ate, { x: 0, y: 0 }, { x: largura, y: altura })
  if (trecho === null) return null
  const [entra, sai] = trecho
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

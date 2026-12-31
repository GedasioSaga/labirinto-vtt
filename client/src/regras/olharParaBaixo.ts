/**
 * OLHAR PARA BAIXO, regra pura (ideia 5; protótipo `docs/design/imersao/vista/baixo.js`): a abertura no chão (sacada
 * ou buraco) mostra o andar de baixo, que é OUTRA cena, pequeno e azulado. A conta é a do protótipo: o andar de
 * baixo encolhe a `tamanho` em volta de um foco que segue o olho um pouco (o fundo anda quando ela anda), e o foco
 * nunca sai da caixa da abertura. A mesma conta faz a tela da jogadora e o contorno do mestre:
 * - `contornoVerdadeiro`: a área do andar de baixo que dá para ver de QUALQUER ponto permitido em "De onde a ficha
 *   vê" (a envoltória de todos os focos possíveis). Nada fora dela aparece na tela de ninguém.
 * - `areaVistaDeCima`: o que UM olho vê agora (sempre dentro do contorno).
 * - `quemApareceDeCima`: "Imagem parada" nunca mostra ninguém; "Ao vivo", só quem cai dentro da abertura.
 * - `salasAMostra`/`paredesAMostra`: a planta do andar de baixo que pode aparecer (o fio dela e a miniatura do mestre).
 * Ver de cima não conta como visitar: nada aqui toca a memória. Quem chama: `net/vistaDoPredioNoHost.ts` (o fio
 * dela) e `components/vista/ContornoDaAberturaNoMapa.tsx` (a miniatura no mapa do mestre).
 */
import type { AberturaParaBaixo, AlturaDoPiso, RegionPoint, Wall } from '../types/map'

/** O andar de baixo encolhido na abertura, por altura: mais alto, menor. */
export const TAMANHO_DE_BAIXO: Readonly<Record<AlturaDoPiso, number>> = { baixa: 0.75, media: 0.6, alta: 0.45 }
/** O quanto o foco segue o olho (0 = parado no centro, 1 = junto com o olho). */
export const SEGUE_O_OLHO = 0.5
/** "Só na beira": encostada na abertura, a até 1 casa da caixa dela. */
export const BEIRA_CASAS = 1

interface Caixa {
  x0: number
  y0: number
  x1: number
  y1: number
}

export function caixaDe(pontos: readonly RegionPoint[]): Caixa {
  const xs = pontos.map((p) => p.x)
  const ys = pontos.map((p) => p.y)
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** O foco de quem olha do ponto `olho`: o centro da abertura puxado um pouco para o olho, preso na caixa dela. */
export function focoDoOlho(abertura: Pick<AberturaParaBaixo, 'pontos' | 'altura'>, olho: RegionPoint): RegionPoint {
  const c = caixaDe(abertura.pontos)
  const cx = (c.x0 + c.x1) / 2
  const cy = (c.y0 + c.y1) / 2
  const k = SEGUE_O_OLHO * Math.min(1, TAMANHO_DE_BAIXO[abertura.altura] / TAMANHO_DE_BAIXO.media)
  return { x: limitar(cx + (olho.x - cx) * k, c.x0, c.x1), y: limitar(cy + (olho.y - cy) * k, c.y0, c.y1) }
}

/** O ponto da tela de cima (dentro da abertura) que mostra o ponto `l` do andar de baixo, com o foco `f`. Px de cima. */
export function deBaixoParaCima(l: RegionPoint, f: RegionPoint, abertura: Pick<AberturaParaBaixo, 'altura' | 'prumo'>): RegionPoint {
  const s = TAMANHO_DE_BAIXO[abertura.altura]
  const p = abertura.prumo ?? { x: 0, y: 0 }
  return { x: f.x + (l.x - p.x - f.x) * s, y: f.y + (l.y - p.y - f.y) * s }
}

/** O ponto do andar de baixo (px de lá) que aparece no ponto `x` da abertura, com o foco `f`. */
export function deCimaParaBaixo(x: RegionPoint, f: RegionPoint, abertura: Pick<AberturaParaBaixo, 'altura' | 'prumo'>): RegionPoint {
  const s = TAMANHO_DE_BAIXO[abertura.altura]
  const p = abertura.prumo ?? { x: 0, y: 0 }
  return { x: f.x + (x.x - f.x) / s + p.x, y: f.y + (x.y - f.y) / s + p.y }
}

/** O olho preso no que "De onde a ficha vê" permite: com "Só na beira", na caixa da abertura com a beira. */
export function olhoPermitido(abertura: AberturaParaBaixo, olho: RegionPoint, casa: number): RegionPoint {
  if (abertura.deOnde === 'qualquer') return olho
  const c = caixaDe(abertura.pontos)
  const folga = BEIRA_CASAS * casa
  return { x: limitar(olho.x, c.x0 - folga, c.x1 + folga), y: limitar(olho.y, c.y0 - folga, c.y1 + folga) }
}

/** A área do andar de baixo (px de lá) que UM olho vê agora pela abertura: a abertura levada para baixo. */
export function areaVistaDeCima(abertura: AberturaParaBaixo, olho: RegionPoint, casa: number): RegionPoint[] {
  const f = focoDoOlho(abertura, olhoPermitido(abertura, olho, casa))
  return abertura.pontos.map((x) => deCimaParaBaixo(x, f, abertura))
}

/** Os olhos mais longe que "De onde a ficha vê" permite: os cantos da caixa com a beira, ou longe de tudo. */
function olhosExtremos(abertura: AberturaParaBaixo, casa: number): RegionPoint[] {
  const c = caixaDe(abertura.pontos)
  const folga = abertura.deOnde === 'beira' ? BEIRA_CASAS * casa : 1e6
  return [
    { x: c.x0 - folga, y: c.y0 - folga },
    { x: c.x1 + folga, y: c.y0 - folga },
    { x: c.x1 + folga, y: c.y1 + folga },
    { x: c.x0 - folga, y: c.y1 + folga },
  ]
}

/** A envoltória convexa (Andrew), no sentido horário da tela. */
export function envoltoria(pontos: readonly RegionPoint[]): RegionPoint[] {
  const ps = [...pontos].sort((a, b) => a.x - b.x || a.y - b.y)
  if (ps.length < 3) return ps
  const cruz = (o: RegionPoint, a: RegionPoint, b: RegionPoint) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const meia = (lista: RegionPoint[]) => {
    const h: RegionPoint[] = []
    for (const p of lista) {
      while (h.length >= 2 && cruz(h[h.length - 2] ?? p, h[h.length - 1] ?? p, p) <= 0) h.pop()
      h.push(p)
    }
    h.pop()
    return h
  }
  return [...meia(ps), ...meia([...ps].reverse())]
}

/**
 * CONTORNO VERDADEIRO: a área do andar de baixo (px de lá) que dá para ver de qualquer ponto permitido. O foco anda
 * numa caixa (convexa) e a conta é linear no foco, então a envoltória dos vértices levados pelos focos dos cantos
 * cobre tudo o que qualquer olho vê.
 */
export function contornoVerdadeiro(abertura: AberturaParaBaixo, casa: number): RegionPoint[] {
  const focos = olhosExtremos(abertura, casa).map((o) => focoDoOlho(abertura, o))
  return envoltoria(focos.flatMap((f) => abertura.pontos.map((x) => deCimaParaBaixo(x, f, abertura))))
}

/** Uma sala do andar de baixo: o chão, e se ela fica fora da tela de quem olha de cima (secreta ou escondida). */
export interface SalaDeBaixo {
  readonly points: readonly RegionPoint[]
  readonly secret?: boolean
  readonly hidden?: boolean
}

/** A planta à mostra do andar de baixo: sala nem secreta nem escondida, com chão (3+ pontos). */
export function salasAMostra<S extends SalaDeBaixo>(salas: readonly S[]): S[] {
  return salas.filter((s) => s.secret !== true && s.hidden !== true && s.points.length >= 3)
}

/** As paredes à mostra do andar de baixo: todas, menos a porta secreta. */
export function paredesAMostra<W extends Pick<Wall, 'door'>>(paredes: readonly W[]): W[] {
  return paredes.filter((w) => w.door?.secret !== true)
}

/** A área com sinal (o sinal diz o sentido do polígono). */
function areaComSinal(ps: readonly RegionPoint[]): number {
  let soma = 0
  ps.forEach((p, i) => {
    const q = ps[(i + 1) % ps.length] ?? p
    soma += p.x * q.y - q.x * p.y
  })
  return soma / 2
}

/** O polígono `sujeito` cortado pela `janela` CONVEXA (Sutherland-Hodgman); o sentido da janela tanto faz. `folga`: quanto a mais, em px, para fora de cada lado dela. */
export function cortarPelaJanela(sujeito: readonly RegionPoint[], janela: readonly RegionPoint[], folga = 0): RegionPoint[] {
  const sinal = areaComSinal(janela) >= 0 ? 1 : -1
  let saida: RegionPoint[] = [...sujeito]
  janela.forEach((a, i) => {
    const b = janela[(i + 1) % janela.length] ?? a
    const aMais = folga * Math.hypot(b.x - a.x, b.y - a.y)
    const lado = (p: RegionPoint) => sinal * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) + aMais
    const corte = (p: RegionPoint, q: RegionPoint): RegionPoint => {
      const t = lado(p) / (lado(p) - lado(q))
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }
    }
    const entrada = saida
    saida = []
    entrada.forEach((p, j) => {
      const q = entrada[(j + 1) % entrada.length] ?? p
      if (lado(q) >= 0) {
        if (lado(p) < 0) saida.push(corte(p, q))
        saida.push(q)
      } else if (lado(p) >= 0) saida.push(corte(p, q))
    })
  })
  return saida
}

/** O trecho da parede que fica na `janela` CONVEXA; `null` = nenhum. A MESMA parede, quando ela está toda lá. */
export function trechoNaJanela<T extends { x1: number; y1: number; x2: number; y2: number }>(parede: T, janela: readonly RegionPoint[], folga = 0): T | null {
  const sinal = areaComSinal(janela) >= 0 ? 1 : -1
  let [de, ate] = [0, 1]
  janela.forEach((a, i) => {
    const b = janela[(i + 1) % janela.length] ?? a
    const lado = (x: number, y: number) => sinal * ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) + folga * Math.hypot(b.x - a.x, b.y - a.y)
    const [p, q] = [lado(parede.x1, parede.y1), lado(parede.x2, parede.y2)]
    if (p < 0 && q < 0) ate = -1
    else if (p < 0) de = Math.max(de, p / (p - q))
    else if (q < 0) ate = Math.min(ate, p / (p - q))
  })
  if (de > ate) return null
  if (de === 0 && ate === 1) return parede
  const em = (t: number) => ({ x: parede.x1 + (parede.x2 - parede.x1) * t, y: parede.y1 + (parede.y2 - parede.y1) * t })
  const [a, b] = [em(de), em(ate)]
  return { ...parede, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

/** A área como janela de corte: ela mesma, ou a caixa dela quando tem um canto para dentro. */
export function janelaConvexa(area: readonly RegionPoint[]): readonly RegionPoint[] {
  const viradas = area.map((b, i) => {
    const [a, c] = [area[(i + area.length - 1) % area.length] ?? b, area[(i + 1) % area.length] ?? b]
    return Math.sign((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x))
  })
  if (!viradas.includes(1) || !viradas.includes(-1)) return area
  const { x0, y0, x1, y1 } = caixaDe(area)
  return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
}

/**
 * A ÁREA QUE DÁ PARA VER, cortada pelas paredes (volta 3 do conselho, foto 7 do protótipo): o contorno verdadeiro
 * só sobre o chão das salas à mostra do andar de baixo, um pedaço por sala (sala secreta ou escondida nunca entra,
 * como no fio da jogadora). Andar sem sala à mostra (um mapa só de imagem): o contorno inteiro, que é por onde o fundo
 * dele aparece. Px do andar de baixo.
 */
export function areaQueDaParaVer(abertura: AberturaParaBaixo, casa: number, salas: readonly SalaDeBaixo[]): RegionPoint[][] {
  const contorno = contornoVerdadeiro(abertura, casa)
  const chao = salasAMostra(salas)
  if (chao.length === 0) return contorno.length >= 3 ? [contorno] : []
  return chao.map((s) => cortarPelaJanela(s.points, contorno)).filter((p) => p.length >= 3 && Math.abs(areaComSinal(p)) > 1e-6)
}

/** Ponto dentro do polígono (borda conta). */
export function dentroDoPoligono(p: RegionPoint, poligono: readonly RegionPoint[]): boolean {
  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i, i += 1) {
    const a = poligono[i]
    const b = poligono[j]
    if (a === undefined || b === undefined) continue
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/** Os pontos que dizem se a abertura está à vista: os vértices dela e o meio da caixa. */
export function amostrasDaAbertura(abertura: Pick<AberturaParaBaixo, 'pontos'>): RegionPoint[] {
  const c = caixaDe(abertura.pontos)
  return [...abertura.pontos, { x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2 }]
}

/**
 * Ela alcança a abertura? `enxerga` diz se um ponto está na visão dela. "Só na beira": uma ficha dela a até 1 casa
 * da caixa e algum ponto da abertura à vista; "De qualquer lugar": algum ponto da abertura à vista.
 */
export function alcancaAbertura(abertura: AberturaParaBaixo, olhos: readonly RegionPoint[], enxerga: (p: RegionPoint) => boolean, casa: number): RegionPoint | null {
  if (!amostrasDaAbertura(abertura).some(enxerga)) return null
  const c = caixaDe(abertura.pontos)
  if (abertura.deOnde === 'qualquer') return olhos[0] ?? null
  const folga = BEIRA_CASAS * casa
  return olhos.find((o) => o.x >= c.x0 - folga && o.x <= c.x1 + folga && o.y >= c.y0 - folga && o.y <= c.y1 + folga) ?? null
}

/** Quem lá embaixo aparece pela abertura: "Imagem parada" ou outro fundo, ninguém; "Ao vivo", só quem cai dentro. */
export function quemApareceDeCima<T extends RegionPoint>(abertura: AberturaParaBaixo, olho: RegionPoint, fichasDeBaixo: readonly T[], casa: number): T[] {
  if (abertura.fundo !== 'andar' || abertura.mostrar !== 'aoVivo') return []
  const area = areaVistaDeCima(abertura, olho, casa)
  return fichasDeBaixo.filter((f) => dentroDoPoligono(f, area))
}

/**
 * A FRESTA ENTRE DUAS PAREDES (27/12/2026): a sala desenhada à mão quase nunca fecha exata, e a ponta de uma parede para a
 * poucos px da outra. A ficha tem corpo: por um vão bem mais estreito que ela não se passa. Aqui mora o tamanho desse vão,
 * medido em casas (em px ele mudaria com o zoom de quem desenhou e com a casa do mapa), e a EMENDA, o trecho que o fecha.
 *
 * Quem usa: o passo solto (`lib/collision.ts`), o passo em blocos da batalha (`lib/batalha/blocos.ts`), a saída do cômodo
 * sem porta (`regras/movimento/saidaDoComodo.ts`), as ferramentas Parede e Sala livre (`lib/encostarParede.ts`) e o botão que
 * fecha as frestas de um mapa pronto (`lib/frestasDoMapa.ts`). O mesmo número em todos: o que não passa é o que o desenho fecha.
 * A luz e a visão não leem isto: elas param quando a parede cresce.
 */
import type { RegionPoint } from '../types/map'

/** Até este vão, em casas, duas paredes contam como emendadas. Meia casa para cima é passagem. */
export const FRESTA_FECHADA_CASAS = 1 / 3
/** O mesmo, quando uma delas é a beira de uma peça: só a sobra do desenho. Fechar mais prenderia a ficha entre móveis. */
const FRESTA_DE_PECA_CASAS = 1 / 64
/** O meio da emenda a até isto de uma abertura é a própria abertura: a porta estreita aberta continua passando. */
const BEIRA_DA_ABERTURA_CASAS = 1 / 32

/**
 * O começo do id das paredes que não são do mapa: objeto, carimbo, abismo, barranco, a rocha da caverna e a pedra do relevo. Lista
 * repetida aqui de propósito: os seis arquivos que as montam (`obstaculosDeObjeto`, `carimbosQueBarram`, `abismo` e `barranco`, em
 * `lib/`, `caverna/beira` e `relevo/beira`) chegam em `lib/collision.ts`, que importa daqui, e fechariam um ciclo.
 */
const PREFIXOS_DE_PECA: readonly string[] = ['objeto:', 'carimbo:', 'abismo:', 'barranco:', 'rocha:', 'relevo:']

/** O que a conta precisa da parede. `Wall` (types/map.ts) cabe aqui. Sem `id` = parede. */
export interface ParedeDaFresta {
  readonly id?: string
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** O trecho que fecha a fresta: da ponta de `dona` (1) ao ponto mais perto da outra parede (2). */
export interface Emenda<W extends ParedeDaFresta> {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  readonly dona: W
}

/** Até quantos px o vão conta como fechado. */
export interface FolgaDaFresta {
  /** Entre duas paredes do mapa. */
  readonly parede: number
  /** Quando uma delas é a beira de uma peça. */
  readonly peca: number
}

/** A folga da regra, para a casa de `casa` px. */
export function folgaDaFresta(casa: number): FolgaDaFresta {
  return { parede: casa * FRESTA_FECHADA_CASAS, peca: casa * FRESTA_DE_PECA_CASAS }
}

/** O ponto do trecho `a`-`b` mais perto de `p`. */
export function pontoMaisPertoNoTrecho(p: RegionPoint, a: RegionPoint, b: RegionPoint): RegionPoint {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const comprimento2 = dx * dx + dy * dy
  const t = comprimento2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / comprimento2))
  return { x: a.x + dx * t, y: a.y + dy * t }
}

/** A distância de `p` ao trecho `a`-`b`. */
export function distanciaDoTrecho(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const perto = pontoMaisPertoNoTrecho(p, a, b)
  return Math.hypot(p.x - perto.x, p.y - perto.y)
}

/** As duas pontas da parede. */
export function pontasDaParede(w: ParedeDaFresta): readonly [RegionPoint, RegionPoint] {
  return [
    { x: w.x1, y: w.y1 },
    { x: w.x2, y: w.y2 },
  ]
}

/** É a beira de um objeto, carimbo, abismo ou barranco que barra, e não uma parede do mapa? */
export function ehBeiraDePeca(w: Pick<ParedeDaFresta, 'id'>): boolean {
  const { id } = w
  return id !== undefined && PREFIXOS_DE_PECA.some((prefixo) => id.startsWith(prefixo))
}

/** Os dois trechos vão no mesmo rumo (menos de 45 graus)? A porta que só termina na fresta, de través, não é a passagem dela. */
function correJunto(a: ParedeDaFresta, b: ParedeDaFresta): boolean {
  const [ax, ay, bx, by] = [a.x2 - a.x1, a.y2 - a.y1, b.x2 - b.x1, b.y2 - b.y1]
  return Math.abs(ax * by - ay * bx) < Math.abs(ax * bx + ay * by)
}

/**
 * A emenda que fecha o vão entre a `ponta` de `dona` e a `outra` parede; `null` quando elas se tocam (não há vão), quando
 * o vão passa da folga ou quando ele é uma abertura (`aberturas`: a porta aberta e o trecho que deixa passar).
 */
export function emendaDaPonta<W extends ParedeDaFresta>(
  ponta: RegionPoint,
  dona: W,
  outra: ParedeDaFresta,
  casa: number,
  aberturas: readonly ParedeDaFresta[],
  folga: FolgaDaFresta = folgaDaFresta(casa),
): Emenda<W> | null {
  // A caixa da outra parede descarta quase todas sem raiz quadrada: a conta roda em cada passo de cada ficha.
  const longe =
    ponta.x < Math.min(outra.x1, outra.x2) - folga.parede ||
    ponta.x > Math.max(outra.x1, outra.x2) + folga.parede ||
    ponta.y < Math.min(outra.y1, outra.y2) - folga.parede ||
    ponta.y > Math.max(outra.y1, outra.y2) + folga.parede
  if (longe) return null
  const encontro = pontoMaisPertoNoTrecho(ponta, ...pontasDaParede(outra))
  const vao = Math.hypot(encontro.x - ponta.x, encontro.y - ponta.y)
  if (!(vao > 0) || vao > folga.parede) return null
  if (vao > folga.peca && (ehBeiraDePeca(dona) || ehBeiraDePeca(outra))) return null
  const meio = { x: (ponta.x + encontro.x) / 2, y: (ponta.y + encontro.y) / 2 }
  const emenda = { x1: ponta.x, y1: ponta.y, x2: encontro.x, y2: encontro.y, dona }
  const naAbertura = aberturas.some((w) => correJunto(emenda, w) && distanciaDoTrecho(meio, ...pontasDaParede(w)) <= casa * BEIRA_DA_ABERTURA_CASAS)
  return naAbertura ? null : emenda
}

/** Parede que passa por mais colunas que isto vai para a lista das compridas: coordenada absurda de mapa salvo não vira laço gigante. */
const COLUNAS_DE_UMA_PAREDE = 64

/** As paredes a até `alcance` px, por coluna de 1 casa, para cada ponto só olhar as vizinhas: o mapa grande tem milhares. */
export function criarVizinhas<W extends ParedeDaFresta>(paredes: readonly W[], casa: number, alcance: number): (x: number) => readonly W[] {
  const porColuna = new Map<number, W[]>()
  const compridas: W[] = []
  for (const w of paredes) {
    const de = Math.floor((Math.min(w.x1, w.x2) - alcance) / casa)
    const ate = Math.floor((Math.max(w.x1, w.x2) + alcance) / casa)
    if (!(ate - de < COLUNAS_DE_UMA_PAREDE)) {
      compridas.push(w)
      continue
    }
    for (let coluna = de; coluna <= ate; coluna += 1) {
      const lista = porColuna.get(coluna)
      if (lista === undefined) porColuna.set(coluna, [w])
      else lista.push(w)
    }
  }
  return (x) => {
    const daColuna = porColuna.get(Math.floor(x / casa))
    if (daColuna === undefined) return compridas
    return compridas.length === 0 ? daColuna : [...daColuna, ...compridas]
  }
}

/** Todas as emendas entre as paredes que `barram` o passo num piso. */
export function emendasDasParedes<W extends ParedeDaFresta>(barram: readonly W[], casa: number, aberturas: readonly ParedeDaFresta[]): Emenda<W>[] {
  if (!(casa > 0) || !Number.isFinite(casa)) return []
  const folga = folgaDaFresta(casa)
  const vizinhas = criarVizinhas(barram, casa, folga.parede)
  const emendas: Emenda<W>[] = []
  for (const dona of barram) {
    for (const ponta of pontasDaParede(dona)) {
      for (const outra of vizinhas(ponta.x)) {
        const emenda = outra === dona ? null : emendaDaPonta(ponta, dona, outra, casa, aberturas, folga)
        if (emenda !== null) emendas.push(emenda)
      }
    }
  }
  return emendas
}

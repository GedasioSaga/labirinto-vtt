import { chaoDaCaverna } from '../regras/caverna/chaoDaCaverna'
import type { FloorPiece, MapData, RegionPoint } from '../types/map'
import { formasDeChao, tintaDoChao } from './chaoPintado'
import { pieceBounds, pieceDistance, type Bounds } from './floorSdf'
import { porBloco } from './nevoa/caixas'
import { pointInPolygonInclusive } from './roomNesting'

/**
 * O CHÃO DE UM ANDAR, QUE É O TETO DO DE BAIXO. Saiu de `terrenoAlto.ts` em 31/12/2026: a chuva e o passo na neve só perguntam se há teto em cima
 * do ponto, e o passo roda também no servidor do site, onde o recorte da névoa não pode entrar. Pura.
 */

export function dentroDaCaixa(b: Bounds, p: RegionPoint): boolean {
  return p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY
}

function caixaDe(points: readonly RegionPoint[]): Bounds {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}

/** A peça conta como chão: não está escondida e "Conta como Chão" está ligado (`chaoQueLimita` exclui a mesma). */
function pecaContaComoChao(f: FloorPiece): boolean {
  return f.hidden !== true && f.soPintura !== true
}

export type ComChao = Pick<MapData, 'floor' | 'regions' | 'drawings' | 'cavernas' | 'cavernaVista' | 'caraDaCaverna'>

/**
 * O CHÃO de um piso, como pergunta: o ponto está sobre uma peça de Chão que
 * conta (a última peça que o contém soma) ou dentro de uma forma cheia que é
 * chão — Sala, região com fundo ou desenho cheio (`formasDeChao`,
 * `lib/chaoPintado.ts`) — ou na caverna dele, no chão e na pedra
 * (`chaoDaCaverna`). É o que cobre o piso de baixo para quem está em cima
 * e o que tapa o céu de quem está embaixo. Sem o desenho cheio, o andar de
 * cima feito a Pincel ou Balde era céu aberto (levantamento de 25/11/2026, Nº
 * 6). Piso sem nada disso: `null` (nada cobre). O recorte pergunta ponto a ponto:
 * só as peças do bloco dele são lidas (`porBloco`), na ordem do mapa.
 */
export function coberturaDoPiso(map: ComChao): ((p: RegionPoint) => boolean) | null {
  return cobreUmaOuOutra(chaoDaCaverna(map), chaoEmPecas(map))
}

function chaoEmPecas(map: ComChao): ((p: RegionPoint) => boolean) | null {
  const pecas = map.floor.filter(pecaContaComoChao).map((f) => ({ f, ...pieceBounds(f) }))
  const formas = formasDeChao(map.regions, map.drawings).map(({ pontos }) => ({ pontos, ...caixaDe(pontos) }))
  if (pecas.length === 0 && formas.length === 0) return null
  const [pecasPerto, formasPerto] = [porBloco(pecas), porBloco(formas)]
  return (p) => {
    // De trás para a frente: a última peça que contém o ponto decide, e as de antes nem são lidas.
    const perto = pecasPerto(p)
    for (let i = perto.length - 1; i >= 0; i -= 1) {
      const peca = perto[i]
      if (!dentroDaCaixa(peca, p) || pieceDistance(peca.f, p.x, p.y) > 0) continue
      if (peca.f.op === 'add') return true
      break
    }
    for (const forma of formasPerto(p)) if (dentroDaCaixa(forma, p) && pointInPolygonInclusive(p, forma.pontos)) return true
    return false
  }
}

/**
 * O CHÃO PINTADO de um piso, como pergunta: a regra de `lib/chaoPintado.ts`
 * (`tintaDoChao`: o último passo que cobre o ponto vale, a força não conta e
 * o traço por cima da tinta não fura o chão). Mapa feito só com paredes e Balde não tem peça de
 * Chão: é a textura que diz onde o piso tem chão. Piso sem textura: `null`.
 */
function chaoPintadoDoPiso(map: Pick<MapData, 'texturas' | 'regions' | 'drawings'>): ((p: RegionPoint) => boolean) | null {
  return tintaDoChao(map.texturas, map.regions, map.drawings)?.tem ?? null
}

/** Uma das duas perguntas diz que cobre; `null` quando nenhuma existe. */
export function cobreUmaOuOutra(
  a: ((p: RegionPoint) => boolean) | null,
  b: ((p: RegionPoint) => boolean) | null,
): ((p: RegionPoint) => boolean) | null {
  if (a === null) return b
  if (b === null) return a
  return (p) => a(p) || b(p)
}

/**
 * O TETO de quem está embaixo: o chão do piso de cima — peça de Chão, Sala,
 * região com fundo, desenho cheio (`coberturaDoPiso`) ou textura pintada
 * (`chaoPintadoDoPiso`). Sem a textura, quem estava no 1º andar de um
 * castelo pintado a Balde via as fichas do 2º andar através do teto e da
 * parede (bug de 25/11/2026). Pergunta só pelo ponto de cada olho: a regra
 * exata, sem meia casa. Também é o teto que tira a chuva de baixo
 * (`cobertasDoPisoDeCima`, `lib/abrigoDoAmbiente.ts`).
 */
export function tetoDoPiso(map: ComChao & Pick<MapData, 'texturas'>): ((p: RegionPoint) => boolean) | null {
  return cobreUmaOuOutra(coberturaDoPiso(map), chaoPintadoDoPiso(map))
}

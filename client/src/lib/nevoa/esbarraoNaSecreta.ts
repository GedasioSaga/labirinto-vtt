/**
 * ESBARRAR NA SALA SECRETA FECHADA (27/12/2026). A parede dela segura o passo, e a tela da jogadora não a mostra: a sala secreta
 * solta no meio do mapa some inteira (`paredesDaPortaSecreta.ts`). Quem para nela passa a ver aquele lado, liso e sem porta, como
 * em qualquer parede; antes disso nada muda na tela de ninguém. Quem chama: `net/sessao/movimentoNaSessao.ts`, que só pergunta
 * depois de refazer o passo sem as paredes da sala e ver que era uma delas que segurava.
 */
import type { RegionPoint, Wall } from '../../types/map'
import { moveCrossesWall } from '../collision'
import { distanceToWall } from '../doorReach'
import { dentroDaReta, type WallLine } from './paredesDaPortaSecreta'

/**
 * Das paredes em que ela esbarrou (`PlayerMemory.paredesReveladas`), as que ainda estão no lugar de então: a que o mestre arrastou
 * com a sala é, para ela, uma parede que nunca viu. Encurtada no mesmo lugar (a porta cortada nela) ainda conta. `undefined` = nenhuma.
 */
export function esbarradasNoLugar(walls: readonly Wall[], esbarradas: ReadonlyMap<string, WallLine> | undefined): ReadonlySet<string> | undefined {
  if (esbarradas === undefined || esbarradas.size === 0) return undefined
  const ficaram = walls.filter((w) => {
    const ondeEstava = esbarradas.get(w.id)
    return ondeEstava !== undefined && dentroDaReta(w, ondeEstava)
  })
  return ficaram.length === 0 ? undefined : new Set(ficaram.map((w) => w.id))
}

/** Quanto do trecho `de`-`ate` se anda até a parede: 0 = já nela, 1 = no fim. */
function ondeCruza(de: RegionPoint, ate: RegionPoint, w: Wall): number {
  const [dx, dy, ex, ey] = [ate.x - de.x, ate.y - de.y, w.x2 - w.x1, w.y2 - w.y1]
  const cruz = dx * ey - dy * ex
  return cruz === 0 ? 0 : ((w.x1 - de.x) * ey - (w.y1 - de.y) * ex) / cruz
}

/** A primeira das `paredes` que o `caminho` cruza. */
function primeiraNoCaminho(paredes: readonly Wall[], caminho: readonly RegionPoint[]): Wall | undefined {
  for (let i = 1; i < caminho.length; i += 1) {
    const [de, ate] = [caminho[i - 1], caminho[i]]
    const [primeira] = paredes.filter((w) => moveCrossesWall(de, ate, w)).sort((a, b) => ondeCruza(de, ate, a) - ondeCruza(de, ate, b))
    if (primeira !== undefined) return primeira
  }
  return undefined
}

/** A das `paredes` que chega mais perto do `caminho`, contando as pontas dos dois. */
function maisPertoDoCaminho(paredes: readonly Wall[], caminho: readonly RegionPoint[]): Wall | undefined {
  const distancia = (w: Wall): number => {
    const pontas = [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]
    const aosTrechos = caminho.slice(1).flatMap((ate, i) => pontas.map((p) => distanceToWall(p, { x1: caminho[i].x, y1: caminho[i].y, x2: ate.x, y2: ate.y })))
    return Math.min(...caminho.map((p) => distanceToWall(p, w)), ...aosTrechos)
  }
  return [...paredes].sort((a, b) => distancia(a) - distancia(b))[0]
}

/**
 * Das paredes `daSala` secreta fechada, a que segurou o passo no `caminho`: das que o seguram sozinhas
 * (`segura`), a primeira. O carro para com a frente nela, antes de o meio cruzar; e a quina em que duas se emendam segura sem que
 * nenhuma segure sozinha: aí vale a primeira que o caminho cruza e, na quina aberta, em que ele passa entre as duas, a mais perto
 * dele. `folga`: até onde, em px, a parede ainda alcança quem anda.
 */
export function aQueSegurou(daSala: readonly Wall[], caminho: readonly RegionPoint[], folga: number, segura: (w: Wall) => boolean): Wall | undefined {
  const [xs, ys] = [caminho.map((p) => p.x), caminho.map((p) => p.y)]
  const [minX, maxX, minY, maxY] = [Math.min(...xs) - folga, Math.max(...xs) + folga, Math.min(...ys) - folga, Math.max(...ys) + folga]
  const perto = daSala.filter((w) => Math.max(w.x1, w.x2) >= minX && Math.min(w.x1, w.x2) <= maxX && Math.max(w.y1, w.y2) >= minY && Math.min(w.y1, w.y2) <= maxY)
  const sozinhas = perto.filter(segura)
  return primeiraNoCaminho(sozinhas, caminho) ?? sozinhas[0] ?? primeiraNoCaminho(perto, caminho) ?? maisPertoDoCaminho(perto, caminho)
}

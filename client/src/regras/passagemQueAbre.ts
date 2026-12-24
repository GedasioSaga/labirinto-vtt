/**
 * A PASSAGEM SECRETA QUE UM MECANISMO ABRE DEIXA DE SER SEGREDO (24/12/2026).
 *
 * A alavanca, a lista "Ao acionar", "Muda o mundo", o puzzle e o minigame abrem uma porta. Se ela é secreta, só abrir
 * não bastava: a jogadora ao lado seguia vendo parede e lendo "Você não conhece o caminho", porque para ela porta
 * secreta é parede, aberta ou não. Quem abre por mecanismo passa por aqui, e a passagem é revelada como no botão
 * "Revelar passagem" (a porta e a sala oculta que ela liga). Fechar depois não devolve o segredo.
 *
 * Isto muda o mapa do mestre. Quem de fato fica sabendo é o recorte que decide: a jogadora longe só vê a passagem
 * quando chega (`lib/nevoa/passagemPorAchar.ts`).
 */
import { revealSecretPassage } from '../lib/fabricaDoMapa/portas'
import type { MapData } from '../types/map'

/** `depois` com toda porta secreta que passou de fechada a aberta revelada; nada disso = o MESMO `depois`. */
export function comPassagensReveladas(antes: MapData, depois: MapData): MapData {
  if (antes.walls === depois.walls) return depois
  const jaAbertas = new Set(antes.walls.filter((w) => w.door !== null && w.door.open).map((w) => w.id))
  return depois.walls
    .filter((w) => w.door !== null && w.door.secret === true && w.door.open && !w.door.locked && !jaAbertas.has(w.id))
    .reduce((mapa, w) => revealSecretPassage(mapa, w.id), depois)
}

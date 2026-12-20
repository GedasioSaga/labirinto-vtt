/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, efeito 7 (fatia c): VAPOR OU FUMAÇA NA SALA. Pôr ou tirar o perigo que tapa a vista
 * (`perigo`: vapor ou fumaça) da sala `alvo`, pela mesma regra do painel Perigo (`setRoomHazard`, `lib/hazards.ts`):
 * a sala entra na zona do mesmo perigo, se já houver uma. A ida guarda o perigo que a sala tinha ('' = nenhum), e a
 * volta o devolve. Tirar o vapor não tira o fogo nem a fumaça: só o perigo do efeito.
 */
import { hazardOfRoom, hazardsOf, isHazardKind, setRoomHazard } from '../../../lib/hazards'
import type { HazardKind, MapData } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

/** A sala existe como o painel a aceita (região de Sala com polígono). */
function salaExiste(mapa: MapData, salaId: string): boolean {
  return mapa.regions.some((r) => r.id === salaId && r.room !== undefined && r.points.length >= 3)
}

/**
 * O id da zona que nasce: tirado da sala e do perigo, sem sorteio (a regra é pura e o mestre e o teste veem o mesmo
 * mapa). Id já usado ganha um número.
 */
function idDaZona(mapa: MapData, salaId: string, perigo: HazardKind): () => string {
  return () => {
    const usados = new Set(hazardsOf(mapa).map((h) => h.id))
    const base = `automacao-${perigo}-${salaId}`
    let id = base
    for (let n = 2; usados.has(id); n += 1) id = `${base}-${n}`
    return id
  }
}

/** A sala com este perigo (`null` = sem nenhum). */
function comPerigo(mapa: MapData, salaId: string, perigo: HazardKind | null): MapData {
  return setRoomHazard(mapa, salaId, perigo, perigo === null ? () => '' : idDaZona(mapa, salaId, perigo))
}

export const efeitoDeVapor: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'perigo' || !salaExiste(mundo.mapa, efeito.alvo)) return null
    return hazardOfRoom(mundo.mapa, efeito.alvo)?.kind ?? ''
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'perigo') return mundo
    if (passo.sentido === 'volta') return comMapa(mundo, comPerigo(mundo.mapa, efeito.alvo, isHazardKind(passo.antes) ? passo.antes : null))
    if (efeito.valor === 'por') return comMapa(mundo, comPerigo(mundo.mapa, efeito.alvo, efeito.perigo))
    const agora = hazardOfRoom(mundo.mapa, efeito.alvo)
    return agora?.kind === efeito.perigo ? comMapa(mundo, comPerigo(mundo.mapa, efeito.alvo, null)) : mundo
  },
}

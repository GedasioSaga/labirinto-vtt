/**
 * OS EFEITOS DO PINO (31/12/2026), 15 a 21 e 23: mostrar, som, dar item, guardar, aparecer, batalha, avisar o mestre e levar. No molde do Avisar:
 * o efeito só deixa um evento no mundo, e quem o executa é a sessão (`net/sessao/pinosNaSessao.ts`). Nada volta: o que foi mostrado foi mostrado.
 */
import { nomeDoLugarEscondido } from '../lugarEscondido'
import { comEvento, comMapa, type MundoDaAutomacao } from '../mundo'
import { ehEfeitoDoPino } from '../doPino'
import type { AplicadorDeEfeitos } from '../aplicador'
import type { MapData } from '../../../types/map'

export const efeitoDoPino: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora: (efeito) => (ehEfeitoDoPino(efeito) ? '' : null),
  aplicar: ({ efeito, sentido }, mundo) => (sentido === 'volta' || !ehEfeitoDoPino(efeito) ? mundo : comEvento(mundo, { tipo: 'pino', efeito })),
}

const ESCONDIDO = 'escondido'
const REVELADO = 'revelado'

/** A sala secreta ou a zona oculta `id`, à vista ou não. Já estava assim: o mesmo mapa. */
function comLugar(map: MapData, id: string, revelado: boolean): MapData {
  if (map.regions.some((r) => r.id === id)) {
    return map.regions.some((r) => r.id === id && (r.secret === true) === revelado) ? { ...map, regions: map.regions.map((r) => (r.id === id ? { ...r, secret: !revelado } : r)) } : map
  }
  const zonas = map.concealZones ?? []
  return zonas.some((z) => z.id === id && z.revealed !== revelado) ? { ...map, concealZones: zonas.map((z) => (z.id === id ? { ...z, revealed: revelado } : z)) } : map
}

/** Efeito 22: REVELAR a área. Mexe no mapa, e por isso volta com o Desfazer. */
export const efeitoDeRevelar: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito, { mapa }) {
    if (efeito.tipo !== 'revelar' || nomeDoLugarEscondido(mapa, efeito.alvo) === null) return null
    const escondido = mapa.regions.some((r) => r.id === efeito.alvo && r.secret === true) || (mapa.concealZones ?? []).some((z) => z.id === efeito.alvo && !z.revealed)
    return escondido ? ESCONDIDO : REVELADO
  },
  aplicar(passo, mundo) {
    if (passo.efeito.tipo !== 'revelar') return mundo
    return comMapa(mundo, comLugar(mundo.mapa, passo.efeito.alvo, passo.sentido === 'ida' || passo.antes === REVELADO))
  },
}

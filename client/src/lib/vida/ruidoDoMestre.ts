import type { MapData, RegionPoint, Token } from '../../types/map'
import { type ModoDoBarulho, vidaDaCenaCompleta, VIDA_DA_CENA_PADRAO } from '../../types/mapa/vida'
import { custoAte, ondaDoBarulhoNaCena, type OndaNaCena } from '../../regras/vida/onda'
import { fichasNaCamadaDoJogador } from '../nevoa/escondidoDosJogadores'
import { pisoDe } from '../pisos'

/**
 * O RUÍDO DO MESTRE NUMA CENA COM VIDA (R3.3): o mesmo som para a jogadora e para os NPCs. Numa cena com vida (alguma
 * ficha com `vida`, gente de fundo ou a linha da Cena), quem ouve é decidido pela onda do barulho (`regras/vida/onda.ts`:
 * parede, porta, a sala secreta que segura), com o mesmo alcance, piso e custos que os NPCs usam. Cena sem vida segue o
 * ruído de antes (linha reta, `noiseCueForPlayer`). A jogadora continua recebendo só a direção.
 */

/** A cena tem vida: o ruído do mestre passa pela onda. */
export function cenaComVida(map: MapData): boolean {
  return map.vidaDaCena !== undefined || (map.gente?.length ?? 0) > 0 || map.tokens.some((t) => t.vida !== undefined)
}

export interface OpcoesDoRuido {
  /** O piso do barulho (o piso aberto no editor). Ausente: 0. */
  piso?: number
  /** O mestre clicou "Deixar ouvirem": a sala secreta não segura este barulho. */
  deixado?: boolean
}

/** A onda do ruído do mestre numa cena com vida, com os custos e a trava da sala secreta da Cena. */
export function ondaDoRuidoDoMestre(map: MapData, origem: RegionPoint, alcanceCasas: number, opcoes: OpcoesDoRuido = {}): OndaNaCena {
  const cena = vidaDaCenaCompleta(map.vidaDaCena)
  return ondaDoBarulhoNaCena({ map, origem, alcance: alcanceCasas, piso: opcoes.piso ?? 0, custos: cena.som, secretaSegura: cena.secretaSegura, deixado: opcoes.deixado === true })
}

/** As fichas de um jogador que podem ouvir (as mesmas que dão visão: dele, à mostra, camada visível) e ouviram a onda. */
export function fichasQueOuviram(map: MapData, donas: ReadonlySet<string>, naOnda: OndaNaCena, piso: number): Token[] {
  return fichasNaCamadaDoJogador(map).filter((t) => donas.has(t.id) && t.hidden !== true && pisoDe(t) === piso && custoAte(naOnda.onda, t, map.grid) < naOnda.onda.alcance)
}

/** A escolha "NPCs reagem nesta cena" (ficha Ruído da Mesa): o mesmo modo devolve o mesmo mapa (sem passo vazio no desfazer); o padrão sai do mapa. */
export function comRuidoDaCena(map: MapData, modo: ModoDoBarulho): MapData {
  if (vidaDaCenaCompleta(map.vidaDaCena).ruido === modo) return map
  const { ruido: _antigo, ...resto } = map.vidaDaCena ?? {}
  const vidaDaCena = modo === VIDA_DA_CENA_PADRAO.ruido ? resto : { ...resto, ruido: modo }
  if (Object.keys(vidaDaCena).length > 0) return { ...map, vidaDaCena }
  const { vidaDaCena: _vazia, ...semVida } = map
  return semVida
}

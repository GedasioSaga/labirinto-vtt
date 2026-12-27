import { casaDaFicha } from '../../regras/populacao/quemE'
import { type EventosNasCasas, quemVaiAFesta } from '../../regras/populacao/eventosNaCena'
import { linhaDoPeriodo, PERTO_DO_BICHO_CASAS } from '../../regras/vida/jeitos'
import type { MapData, Periodo, Token } from '../../types/map'
import type { DiaDaFicha, LinhaDoDia } from '../../types/mapa/diaDaFicha'
import { sementeDoTexto } from '../dados3d/acaso'

/*
 * OS EVENTOS DA CIDADE NAS FICHAS (Cidade viva, parte 2, B8): quem era morador ou gente de fundo e virou ficha (`Token.censo`) segue a
 * cidade: no toque de recolher vai para casa, e na festa vai à sala dela. É uma cópia do mapa só para o passo das fichas (`stores/vidaStore.ts`):
 * o dia que o mestre escreveu fica como está, e desligar o evento devolve a rotina. A patrulha e o NPC montado à mão não obedecem, nem quem
 * mora na zona Militar. Puro.
 */

/**
 * O que ela faz em casa nesta hora: de noite, a cama; senão passeia na casa. Sem Sala de casa, espera de pé onde dorme (ao lado da cama, ou no
 * ponto da rua de quem não tem cama); sem hora de dormir, a linha da Noite, nunca atrás do balcão. O lugar nunca sai de onde a ficha está agora:
 * a linha mudaria a cada passo dela, e ela largaria o destino a cada passo.
 */
function linhaDeCasa(map: MapData, token: Token, dia: DiaDaFicha, periodo: Periodo): LinhaDoDia | null {
  const dorme = [dia.noite, dia.dia, dia.tarde].find((l) => l.faz === 'dorme')
  if (periodo === 'noite' && dorme !== undefined) return dorme
  const sala = casaDaFicha(map, token)?.partes.flatMap((p) => (p.tipo === 'sala' ? [p.raiz.id] : []))[0]
  if (sala !== undefined) return { faz: 'passeia', onde: { t: 'sala', id: sala } }
  if (dorme !== undefined) return { faz: 'fica', onde: dorme.onde }
  const noite = linhaDoPeriodo(dia, 'noite')
  if (noite.faz !== 'atende') return noite
  // Atende também de noite e não tem cama: sai de trás do balcão e fica por perto dele.
  const { onde } = noite
  return onde.t === 'movel' || onde.t === 'ponto' ? { faz: 'passeia', onde: { t: 'perto', x: onde.x, y: onde.y, raio: PERTO_DO_BICHO_CASAS } } : null
}

/** A ficha com a linha desta hora trocada; as outras horas não importam ao passo de agora. */
function comALinha(token: Token, dia: DiaDaFicha, linha: LinhaDoDia): Token {
  const { sempreIgual: _sempre, ...resto } = dia
  return { ...token, vida: { ...token.vida, dia: { ...resto, dia: linha, tarde: linha, noite: linha } } }
}

const guardados = new WeakMap<MapData, { eventos: EventosNasCasas; periodo: Periodo; pronto: MapData }>()

/** O mapa que o passo das fichas lê com os eventos ligados. Nenhuma ficha muda: o MESMO mapa. */
export function comOsEventosNasFichas(map: MapData, eventos: EventosNasCasas | null, periodo: Periodo): MapData {
  if (eventos === null || (!eventos.todosEmCasa && eventos.festa === null)) return map
  const antes = guardados.get(map)
  if (antes !== undefined && antes.eventos === eventos && antes.periodo === periodo) return antes.pronto
  const { todosEmCasa, festa, militares } = eventos
  const obedecem = map.tokens.filter((t) => t.censo !== undefined && t.vida?.dia !== undefined && t.vida.jeito !== 'guarda' && !militares.includes(t.censo.zona))
  const livres = obedecem.filter((t) => todosEmCasa || (t.vida?.dia !== undefined && linhaDoPeriodo(t.vida.dia, periodo).faz !== 'atende'))
  const vao = festa === null ? new Set<string>() : quemVaiAFesta(livres.map((t) => t.id), festa.valor)
  const novas = new Map<string, Token>()
  for (const token of obedecem) {
    const dia = token.vida?.dia
    if (dia === undefined) continue
    const sala = festa !== null && vao.has(token.id) ? festa.salas[sementeDoTexto(token.id) % festa.salas.length] : undefined
    const linha: LinhaDoDia | null = sala !== undefined ? { faz: 'passeia', onde: { t: 'sala', id: sala } } : todosEmCasa ? linhaDeCasa(map, token, dia, periodo) : null
    if (linha !== null) novas.set(token.id, comALinha(token, dia, linha))
  }
  const pronto = novas.size === 0 ? map : { ...map, tokens: map.tokens.map((t) => novas.get(t.id) ?? t) }
  guardados.set(map, { eventos, periodo, pronto })
  return pronto
}

import { ficaNoMolde } from '../../../../lib/batalha/invocacao'
import { ABA_DAS_TECNICAS } from '../../../../lib/batalha/leituraDaFicha'
import type { Personagem } from '../../../../lib/personagem'
import { personagensAtivos, useAdventureStore } from '../../../../stores/adventureStore'
import { registrarBestiarioDoApp, type NpcDoMolde } from './bestiarioNoEditor'

/**
 * O BESTIÁRIO DO APP NO EDITOR (laboratório §3.1, "Molde"). SÓ O APP IMPORTA ESTE MÓDULO (a store da aventura lê o
 * disco pelo Tauri, e o site do Lobby não pode carregá-la). Importar já registra: os NPCs da aventura (nunca um
 * invocado temporário) entram no seletor do molde, cada um com as técnicas que o invocado pode levar.
 */

const ehInvocadoDaBatalha = (personagem: Personagem): boolean => personagem.combate?.invocadoPor !== undefined
const levaATecnica = ficaNoMolde(undefined)

let fonte: readonly Personagem[] | null = null
let lista: readonly NpcDoMolde[] = []

/** A lista refeita só quando os personagens mudam (o `useSyncExternalStore` compara pela referência). */
function npcsDaAventura(): readonly NpcDoMolde[] {
  const personagens = personagensAtivos(useAdventureStore.getState())
  if (personagens === fonte) return lista
  fonte = personagens
  lista = personagens
    .filter((personagem) => personagem.tipo === 'npc' && !ehInvocadoDaBatalha(personagem))
    .map((personagem) => ({
      id: personagem.id,
      nome: personagem.nome.trim() || 'NPC sem nome',
      tecnicas: (personagem.abas[ABA_DAS_TECNICAS] ?? []).filter(levaATecnica).map((cartao) => ({ id: cartao.id, nome: cartao.nome.trim() || 'Técnica sem nome' })),
    }))
  return lista
}

registrarBestiarioDoApp({ ler: npcsDaAventura, seguir: (aviso) => useAdventureStore.subscribe(() => aviso()) })

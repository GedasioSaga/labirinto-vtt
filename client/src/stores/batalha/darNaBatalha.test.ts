// @vitest-environment node
/**
 * TROCA COM NPC, N1 (docs/design/itens-rework/PLANO.md, "Troca com NPC e fim do Caderno (02/12)"): o "Dar a…"
 * do mestre de um jogador a um NPC "nunca dava certo" com a batalha ligada. A regra da E6b (decisão 9) recusava
 * QUALQUER ficha do outro lado assim que quem dá tinha carta numa luta, até o NPC que nem estava nela (sem
 * equipes, todo NPC é "do outro lado" de um jogador). Agora só recusa quem está NAQUELA batalha, do outro lado.
 */
import { describe, expect, it } from 'vitest'
import type { MesaDaBatalha } from '../../lib/batalha/mesa'
import { combatentesIniciais } from '../../lib/batalha/turnos'
import { personagemDoArquivo, type Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import type { Token } from '../../types/map'
import { criarBatalhaStore, type LojaDaBatalha } from '../batalhaFabrica'

const CENA = 'cena_do_porto'

function ficha(id: string, nome: string, tipo: 'jogador' | 'npc'): Personagem {
  const lida = personagemDoArquivo({ id, tipo, nome, recursos: { hp: 100 }, maximos: { hp: 100 } })
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

const LUFFY = ficha('pers_luffy', 'Luffy', 'jogador')
const HECTOR_2 = ficha('pers_hector_2', 'Hector 2', 'npc')
const HECTOR_3 = ficha('pers_hector_3', 'Hector 3', 'npc')

function mesaDe(personagens: readonly Personagem[]): MesaDaBatalha {
  return {
    personagens: () => personagens,
    sistema: () => SISTEMA_ONE_PIECE,
    equipes: () => [],
    ajustarPersonagem: () => true,
    trocarEquipe: () => false,
  }
}

/** A luta do porto: Luffy contra o Hector 2. O Hector 3 está no mapa, fora da luta. */
function lutaDoPorto(): LojaDaBatalha {
  const mesa = mesaDe([LUFFY, HECTOR_2, HECTOR_3])
  const tokens: Pick<Token, 'id' | 'characterId' | 'name' | 'hidden'>[] = [
    { id: 'tk_luffy', characterId: LUFFY.id, name: 'Luffy', hidden: false },
    { id: 'tk_hector_2', characterId: HECTOR_2.id, name: 'Hector 2', hidden: false },
  ]
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return loja
}

describe('Dar a… com a batalha ligada (N1)', () => {
  it('o NPC que não está na batalha recebe: fora dela, dar passa', () => {
    expect(lutaDoPorto().getState().motivoDoDarNaLuta(LUFFY.id, HECTOR_3.id)).toBeNull()
  })

  it('o NPC do outro lado NAQUELA batalha continua recusado', () => {
    expect(lutaDoPorto().getState().motivoDoDarNaLuta(LUFFY.id, HECTOR_2.id)).toBe('Na batalha, item só vai para aliado: Hector 2 está do outro lado')
  })
})

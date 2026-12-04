// @vitest-environment node
/**
 * L7h do laboratório (fila nº 14e (d), docs/design/laboratorio-de-mecanicas/PLANO.md §6, L7, "Ficou da L7g" (d)): o
 * arrasto do mestre no mapa da aventura em batalha DBT soma o caminho na batalha DBT (`somarCaminho`, com o mestre de
 * autor), como o passo do jogador. A ficha fora da luta não soma. O caminho da batalha de sempre segue na jornada
 * e2e/lab-l7f-arrasto-do-mestre.spec.ts.
 */
import { describe, expect, it } from 'vitest'
import type { MesaDaBatalha } from '../../lib/batalha/mesa'
import { fichaDBTVazia } from '../../lib/dbt/modelo'
import { SISTEMA_DRAGON_BALL } from '../../lib/dbt/sistemaDragonBall'
import { createEmptyMap } from '../../lib/mapFactory'
import { novoPersonagem, type Personagem } from '../../lib/personagem'
import type { MapData, Token } from '../../types/map'
import { criarBatalhaDBTStore } from '../batalhaDBTStore'
import { criarBatalhaStore } from '../batalhaFabrica'
import { andarDoMestreNaBatalha } from './arrastoDoMestre'

const CENA = 'cena-dbt'
const GRADE = 50

function personagemDBT(id: string, tipo: 'jogador' | 'npc', nome: string): Personagem {
  const novo = novoPersonagem(SISTEMA_DRAGON_BALL, tipo, nome)
  return { ...novo, id, dbt: novo.dbt ?? fichaDBTVazia() }
}

function mesaDeTeste(): MesaDaBatalha {
  const personagens = new Map([personagemDBT('goku', 'jogador', 'Goku'), personagemDBT('raditz', 'npc', 'Raditz')].map((personagem) => [personagem.id, personagem]))
  return {
    personagens: () => [...personagens.values()],
    sistema: () => SISTEMA_DRAGON_BALL,
    equipes: () => [],
    ajustarPersonagem: (personagemId, ajustar) => {
      const atual = personagens.get(personagemId)
      if (atual === undefined) return false
      personagens.set(personagemId, ajustar(atual))
      return true
    },
    trocarEquipe: () => false,
  }
}

/** O mapa com o Goku, o Raditz e uma ficha fora da luta, cada um na casa dada. */
function mapa(casas: Readonly<Record<string, { col: number; row: number }>>): MapData {
  const token = (id: string, col: number, row: number): Token => ({ id, characterId: null, name: id, x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2, size: 1, image: null, color: '#888' })
  return { ...createEmptyMap('mapa-dbt', 'DBT', 16, 10, GRADE), tokens: Object.entries(casas).map(([id, casa]) => token(id, casa.col, casa.row)) }
}

describe('L7h (d): o arrasto do mestre na batalha DBT', () => {
  it('a ficha da luta soma o caminho na DBT (a trilha e o "andou" do mestre); a ficha fora da luta não soma', () => {
    const mesa = mesaDeTeste()
    const dbt = criarBatalhaDBTStore(mesa, { rolar: () => 10, agora: () => 1000, posicoes: () => null })
    dbt.getState().ligar(CENA, {}, {
      entrantes: [
        { tokenId: 't-goku', personagemId: 'goku', nome: 'Goku', lado: 'pj', npc: false },
        { tokenId: 't-raditz', personagemId: 'raditz', nome: 'Raditz', lado: 'npc', npc: true },
      ],
    })
    expect(dbt.getState().comando(CENA, { tipo: 'mestre' }, { tipo: 'rolarIniciativa', digitados: { 't-goku': 19, 't-raditz': 2 } }).ok).toBe(true)
    expect(dbt.getState().comando(CENA, { tipo: 'mestre' }, { tipo: 'comecar' }).ok).toBe(true)
    // A batalha de sempre existe, desligada nesta cena (a mesma cena nunca está nas duas).
    const batalha = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const batalhas = { batalha: () => batalha.getState(), dbt: () => dbt.getState() }
    const antes = mapa({ 't-goku': { col: 2, row: 2 }, 't-raditz': { col: 8, row: 2 }, 't-fora': { col: 2, row: 6 } })
    const depois = mapa({ 't-goku': { col: 4, row: 2 }, 't-raditz': { col: 8, row: 2 }, 't-fora': { col: 5, row: 6 } })

    andarDoMestreNaBatalha(antes, depois, CENA, 't-goku', batalhas)
    andarDoMestreNaBatalha(antes, depois, CENA, 't-fora', batalhas)

    const cena = dbt.getState().cenas[CENA]
    expect([cena?.caminhos['t-goku'], cena?.trilhas['t-goku']?.length, cena?.caminhos['t-fora']]).toEqual([2, 3, undefined])
  })
})

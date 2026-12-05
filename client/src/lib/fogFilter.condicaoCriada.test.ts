/**
 * LC-2 (i) DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6 LC): a CONDIÇÃO CRIADA PELO MESTRE na ficha
 * que o jogador vê chega com o tipo e as regras (as peças, o prazo, as saídas), as mesmas da lista da batalha
 * (`condicaoParaOJogador`); a regra de antes sai já em peças. Ficam com o mestre o "Confira", a origem (de que jogador e
 * ficha veio) e a regra crua; e a ficha atrás da parede não leva a criada dela a lugar nenhum do pacote.
 */
import { describe, expect, it } from 'vitest'
import type { CondicaoPropria, MapData, Token, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

function ficha(id: string, x: number, condicoesProprias: CondicaoPropria[]): Token {
  return { id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null, condicoesProprias }
}

const PAREDE: Wall = { id: 'divisoria', x1: 500, y1: 0, x2: 500, y2: 1000, blocksLight: true, blocksMove: true, door: null }

const NEVOA: CondicaoPropria = {
  id: 'cond_nevoa',
  nome: 'Névoa',
  cor: '#9aa5b1',
  simbolo: 'olho',
  tipo: 'positiva',
  pecas: [{ tipo: 'bloqueio', itens: { naoAlvo: true } }],
  prazo: { modo: 'turnos', n: 2, deNovo: 'renova' },
  confira: 'anotação do mestre',
  origem: { jogador: 'Caio', personagemId: 'p_caio' },
}
/** A criada de antes do rework (só a regra e o número). */
const QUEIMADURA: CondicaoPropria = { id: 'cond_queimadura', nome: 'Queimadura', cor: '#ff6600', simbolo: 'chama', regra: 'vida', n: 5 }
const PACTO: CondicaoPropria = { id: 'cond_pacto', nome: 'Pacto Oculto', cor: '#552244', simbolo: 'xis', tipo: 'negativa', pecas: [{ tipo: 'bloqueio', itens: { naoTecnica: true } }] }

function recorte(): MapData {
  const mapa: MapData = { ...createEmptyMap('m', 'M', 1000, 1000, 40), walls: [PAREDE], tokens: [ficha('heroi', 200, [NEVOA, QUEIMADURA]), ficha('espiao', 800, [PACTO])] }
  return filterMapForPlayer(mapa, 'p1', { p1: ['heroi'] }, 700).map
}

describe('filterMapForPlayer — a condição criada pelo mestre', () => {
  it('na ficha à vista: o tipo e as regras passam (a de antes em peças); o Confira, a origem e a regra crua ficam; a da ficha atrás da parede não sai', () => {
    const mapa = recorte()
    const heroi = mapa.tokens.find((token) => token.id === 'heroi')
    expect(heroi?.condicoesProprias).toEqual([
      { id: 'cond_nevoa', nome: 'Névoa', cor: '#9aa5b1', simbolo: 'olho', tipo: 'positiva', pecas: NEVOA.pecas, prazo: NEVOA.prazo },
      { id: 'cond_queimadura', nome: 'Queimadura', cor: '#ff6600', simbolo: 'chama', pecas: [{ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 5, conta: 'fixo', recurso: 'vida', direto: true }] },
    ])
    const texto = JSON.stringify(mapa)
    for (const doMestre of ['anotação do mestre', 'p_caio', '"regra"', '"confira"', '"origem"', 'Pacto Oculto', 'cond_pacto']) expect(texto).not.toContain(doMestre)
  })
})

// @vitest-environment node
/**
 * B10g ("Ficou da B10f" (h) do plano do balanceador; laboratório L8g, fila 15e (c) e 20c (h)): o 1º alvo do ITEM que salta
 * pelos saltos. A L8f (d) fez o robô mandar os saltos no pedido `item`, mas a escolha do 1º alvo pelos saltos
 * (`alvoPelosSaltos` em robo.ts) nem rodava para quem só tem o item: `temSalto` olhava só as técnicas.
 *
 * No molde do (17) e do (22) de `roboDoMapa.test.ts` (arquivo próprio: o `roboDoMapa.test.ts` estava com o caso (24) da trilha
 * LAB sem commit; decisão do Claude, 04/12). Os ajudantes são os mesmos de lá.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { paraJson } from '../nuvem/json'
import type { Personagem } from '../personagem'
import type { CarriedItem } from '../../types/map'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, retomarLuta, type LutaEmAndamento, type PassoDaLuta } from './lutaAutomatica'
import type { EscolhaDaVaga, PosicoesDaLuta } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const COM_MAPA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: true }
const SEMENTE = 7
const PASSOS_MAX = 400

function lutador(nome: string, hp: number, agilidade = 20): Personagem {
  return ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
}

/** Os passos da 1ª vez de `tokenId` (do primeiro dele até o passar a vez, ou até outro token agir). */
function primeiraVez(luta: LutaEmAndamento, tokenId: string): PassoDaLuta[] {
  const daVez: PassoDaLuta[] = []
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
    const passo = luta.passo()
    if (passo === null) break
    const dele = (passo.tipo === 'agir' || passo.tipo === 'passarVez' || passo.tipo === 'andar') && passo.tokenId === tokenId
    if (dele) daVez.push(passo)
    else if (daVez.length > 0 && (passo.tipo === 'agir' || passo.tipo === 'andar' || passo.tipo === 'passarVez')) return daVez
    if (dele && passo.tipo === 'passarVez') return daVez
  }
  return daVez
}

describe('B10g ("Ficou da B10f" (h)): o 1º alvo do item que salta pelos saltos', () => {
  it('só com a Pedra Guiada, a Esperta joga o item no inimigo colado em outro (40 + 20 do salto), não no mais ferido sozinho (40)', () => {
    const base = lutador('Atiradora', 600)
    const ricochete = tecnica('Ricochete Guiado', base, (golpe) => {
      const dano = comDano(golpe, 40)
      return { ...golpe, custos: [], alvo: { ...golpe.alvo, alcance: 8 }, teste: { tipo: 'naoErra' }, ...(dano === undefined ? {} : { dano: { ...dano, segundoGolpe: { fracao: 0.5, perfurante: false, salta: { casas: 3, saltos: 1, escolhe: true } } } }) }
    })
    const pecas = paraJson(ricochete.mecanica)
    if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('o Ricochete Guiado não virou peças')
    const pedra: CarriedItem = { id: 'vaga_pedra_guiada', nome: 'Pedra Guiada', quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
    const isolado = lutador('Isolado', 900)
    const escolhas: EscolhaDaVaga[] = [
      { ficha: { ...base, mochila: [pedra] }, lado: 'a' },
      // O Isolado é o mais ferido (o alvo que o app sugere), sozinho; o Um e o Dois, colados, longe dele.
      { ficha: { ...isolado, recursos: { ...isolado.recursos, hp: 800 } }, lado: 'b' },
      { ficha: lutador('Um', 900), lado: 'b' },
      { ficha: lutador('Dois', 900), lado: 'b' },
    ]
    const gravada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA }).gravar()
    const posicoes: PosicoesDaLuta = { treino_tok_a1: { col: 2, row: 3 }, treino_tok_b1: { col: 2, row: 7 }, treino_tok_b2: { col: 9, row: 0 }, treino_tok_b3: { col: 10, row: 0 } }
    gravada.posicoes = posicoes
    const vez = primeiraVez(retomarLuta(gravada, SISTEMA_DO_LABORATORIO, COM_MAPA), 'treino_tok_a1')
    const pedido = vez.flatMap((passo) => (passo.tipo === 'agir' && passo.pedido.tipo === 'item' && passo.pedido.vagaId === pedra.id ? [passo.pedido] : []))[0]
    expect(['treino_tok_b2', 'treino_tok_b3']).toContain(pedido?.alvos[0]?.tokenId)
  })
})

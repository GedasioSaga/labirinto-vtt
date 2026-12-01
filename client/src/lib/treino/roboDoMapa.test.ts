// @vitest-environment node
/**
 * B7 DO BALANCEADOR COMPLETO (docs/design/balanceador-completo/PLANO.md §6, B7), a parte do motor: o mapa simples na luta
 * de teste (a opção `mapa`). Os testes do plano:
 *  (1) o espadachim a 9 casas anda e bate na mesma vez quando o limite da vez deixa (rank de Agilidade 8), e só anda
 *      quando não deixa (rank 1: uma casa);
 *  (2) a técnica de raio 1 em volta de quem usa, com 2 inimigos colados e 1 aliado longe: pega os 2 e poupa o aliado.
 * O (3), o tempo das 100 lutas 6×6 com o mapa, está em `cemLutas.desempenho.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, retomarLuta, type LutaEmAndamento, type PassoDaLuta } from './lutaAutomatica'
import type { EscolhaDaVaga } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const COM_MAPA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: true }
const SEMENTE = 7
/** Passos de sobra para a 1ª vez de alguém (uma rodada de 4 fichas fica bem abaixo disto). */
const PASSOS_MAX = 400

/** Atributos de 20 (a Agilidade pedida) e a vida pedida, sem Escudo e sem arma: o Atacar é o desarmado (alcance 1). */
function lutador(nome: string, hp: number, agilidade = 20): Personagem {
  return ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
}

function hpDe(luta: LutaEmAndamento, nome: string): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error(`sem a vida de ${nome}`)
  return vida.atual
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

describe('B7: o mapa simples na luta de teste', () => {
  it('(1) o espadachim a 9 casas anda e bate na mesma vez quando o limite deixa, e só anda quando não deixa', () => {
    const vez = (agilidade: number): PassoDaLuta[] => {
      const escolhas: EscolhaDaVaga[] = [{ ficha: lutador('Espadachim', 400, agilidade), lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA })
      const [espadachim, saco] = luta.mesa().tokens()
      // As casas iniciais da Arena: 9 casas entre os dois.
      expect(espadachim !== undefined && saco !== undefined ? Math.max(Math.abs(espadachim.col - saco.col), Math.abs(espadachim.row - saco.row)) : null).toBe(9)
      return primeiraVez(luta, 'treino_tok_a1')
    }
    // Agilidade 400 = rank 8: 8 casas na vez, o bastante para colar no Saco.
    const longe = vez(400)
    expect(longe[0]).toMatchObject({ tipo: 'andar', blocos: 8 })
    expect(longe.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar')).toBe(true)
    // Agilidade 20 = rank 1: uma casa só, e nenhum golpe sai de longe.
    const perto = vez(20)
    expect(perto[0]).toMatchObject({ tipo: 'andar', blocos: 1 })
    expect(perto.some((passo) => passo.tipo === 'agir' && passo.pedido.tipo === 'atacar')).toBe(false)
  })

  it('(2) o raio 1 em volta de quem usa pega os 2 inimigos colados e poupa o aliado longe', () => {
    const giradorBase = lutador('Girador', 600, 90)
    const giro = tecnica('Giro', giradorBase, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'todos', forma: { tipo: 'raio', casas: 1 } }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 40) }))
    const escolhas: EscolhaDaVaga[] = [
      { ficha: comAs(giradorBase, [giro]), lado: 'a' },
      { ficha: lutador('Aliado', 600), lado: 'a' },
      { ficha: lutador('Inimigo Um', 600), lado: 'b' },
      { ficha: lutador('Inimigo Dois', 600), lado: 'b' },
    ]
    const comecada = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe(escolhas), semente: SEMENTE, opcoes: COM_MAPA })
    // As fichas onde o caso pede (a luta gravada v2 leva as casas): os inimigos colados no Girador, o aliado no canto.
    const gravada = comecada.gravar()
    gravada.posicoes = { treino_tok_a1: { col: 5, row: 3 }, treino_tok_a2: { col: 0, row: 7 }, treino_tok_b1: { col: 6, row: 3 }, treino_tok_b2: { col: 6, row: 4 } }
    const luta = retomarLuta(JSON.parse(JSON.stringify(gravada)), SISTEMA_DO_LABORATORIO, COM_MAPA)
    const vez = primeiraVez(luta, 'treino_tok_a1')
    const golpe = vez.find((passo) => passo.tipo === 'agir')
    expect(golpe?.tipo === 'agir' ? golpe.pedido : null).toMatchObject({ tipo: 'habilidade', cartaoId: giro.id })
    const alvos = golpe?.tipo === 'agir' && golpe.pedido.tipo === 'habilidade' ? golpe.pedido.alvos.map((alvo) => alvo.tokenId).sort() : []
    expect(alvos).toEqual(['treino_tok_b1', 'treino_tok_b2'])
    for (let passos = 0; passos < PASSOS_MAX && (luta.cena().turnos.golpes ?? []).length > 0; passos++) luta.passo()
    expect([hpDe(luta, 'Inimigo Um') < 600, hpDe(luta, 'Inimigo Dois') < 600, hpDe(luta, 'Aliado')]).toEqual([true, true, 600])
  })
})

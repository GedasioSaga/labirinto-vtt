import { expect, it, vi } from 'vitest'
import type { EstadoPoquer } from '../../regras/cassino/poquer/estado'
import { poquer } from '../../regras/cassino/poquer/partida'
import { MesaDePoquer } from './MesaDePoquer'
import { montar } from './testeDaMesa'

const NOMES = ['Ana', 'Bia', 'Caio']
const tela = (e: EstadoPoquer, lugar: number): HTMLDivElement => montar(<MesaDePoquer visao={poquer.visaoDoLugar(e, lugar)} lances={[]} nomes={NOMES} lugar={lugar} onLance={vi.fn()} />)
const relato = (caixa: HTMLDivElement): string => caixa.querySelector('.un-relato')?.textContent ?? ''

/** Ninguém aposta, e na última rua as cartas são as que o caso pede: a Ana e a Bia empatam em dois pares, e o Caio mostra e perde. */
function empate(): EstadoPoquer {
  let e = poquer.comecar(3, 7)
  while (e.fase === 'apostando') {
    if (e.mesa.length === 5) {
      const maos = [['cA.1', 'pK.1'], ['oA.1', 'cK.1'], ['pQ.1', 'c7.1']]
      e = { ...e, quemApostou: 2, mesa: ['eK.1', 'p9.1', 'o9.1', 'e5.1', 'o2.1'], jogadores: e.jogadores.map((j, l) => ({ ...j, cartas: maos[l] })) }
    }
    const lance = poquer.lancesValidos(e, e.vezDe).find((l) => l.tipo === 'passar' || l.tipo === 'pagar')
    const resposta = lance === undefined ? undefined : poquer.jogar(e, e.vezDe, lance)
    if (resposta?.ok !== true) throw new Error('a mão não chegou ao fim')
    e = resposta.estado
  }
  return e
}

it('no empate acendem as cinco cartas de cada um que ganhou, e a de quem perdeu apaga; a tela diz "Seu tempo", e não "O tempo de Você"', () => {
  const caixa = tela(empate(), 0)
  const acesas = (onde: string): boolean[] => [...caixa.querySelectorAll(`${onde} .pq-carta`)].map((carta) => carta.classList.contains('pq-carta--vale'))
  expect({ eu: acesas('.pq-eu'), bia: acesas('.pq-lugar[aria-label^="Bia"]'), caio: acesas('.pq-lugar[aria-label^="Caio"]'), mesa: acesas('.pq-centro') }).toEqual({
    eu: [true, true],
    bia: [true, true],
    caio: [false, false],
    mesa: [true, true, true, false, false],
  })

  const antes = poquer.comecar(3, 7)
  const depois = poquer.relogio?.acabou(antes) ?? antes
  expect(relato(tela(depois, antes.vezDe))).toMatch(/^Seu tempo acabou\. /)
  expect(relato(tela(depois, (antes.vezDe + 1) % 3))).toMatch(new RegExp(`^O tempo de ${NOMES[antes.vezDe]} acabou\\. `))
})

it('o tempo que fecha a rodada aparece dos dois lados: com a rua nova na mesa e quando a mão acaba ali', () => {
  const estourar = (e: EstadoPoquer): EstadoPoquer => poquer.relogio?.acabou(e) ?? e
  const antes = poquer.comecar(2, 7)
  const quem = antes.vezDe
  const outro = 1 - quem
  const pagar = poquer.lancesValidos(antes, quem).find((l) => l.tipo === 'pagar')
  const pago = pagar === undefined ? undefined : poquer.jogar(antes, quem, pagar)
  if (pago?.ok !== true) throw new Error('quem fala primeiro não pagou')
  const rua = estourar(pago.estado)
  expect(rua.mesa).toHaveLength(3)
  expect(relato(tela(rua, outro))).toMatch(/^Seu tempo acabou\. Você passou\. Vieram /)
  expect(relato(tela(rua, quem))).toMatch(new RegExp(`^O tempo de ${NOMES[outro]} acabou\\. ${NOMES[outro]} passou\\. Vieram `))

  const fim = estourar(antes)
  expect(fim.fase).toBe('fimDaMao')
  expect(relato(tela(fim, quem))).toMatch(new RegExp(`^Seu tempo acabou\\. ${NOMES[outro]} ganhou `))
  expect(relato(tela(fim, outro))).toMatch(new RegExp(`^O tempo de ${NOMES[quem]} acabou\\. Você ganhou `))
})

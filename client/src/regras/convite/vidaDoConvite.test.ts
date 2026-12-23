import { describe, expect, it } from 'vitest'
import { depoisDoEvento, estaNaMesa, JOGOS_DE_CONVITE, respostaAoConvite, type EventoDoConvite, type VidaNoConvite } from './vidaDoConvite'

const { danca, alavanca, pesca, tiro } = JOGOS_DE_CONVITE
const EVENTOS: EventoDoConvite[] = ['chamar', 'aprontar', 'falhar', 'fechar', 'comecar', 'repetir', 'terminar', 'cair']
const linha = (vida: VidaNoConvite, jogo = danca) => EVENTOS.map((evento) => depoisDoEvento(jogo, vida, evento))

describe('a vida do convite', () => {
  it('cada evento leva a um lugar só, e o que não vale ali não muda nada', () => {
    //                                 chamar       aprontar  falhar       fechar     comecar    repetir      terminar    cair
    expect(linha('convidada')).toEqual([null, 'pronta', null, 'recusou', null, null, null, null])
    expect(linha('pronta')).toEqual([null, 'pronta', 'convidada', 'recusou', 'jogando', null, null, null])
    expect(linha('jogando')).toEqual([null, null, null, 'saiu', null, 'convidada', 'terminou', 'saiu'])
    for (const fora of ['terminou', 'recusou', 'saiu'] as const) {
      expect(linha(fora)).toEqual(['convidada', null, null, null, null, null, null, null])
      expect(estaNaMesa(fora)).toBe(false)
    }
  })

  it('o que muda de um jogo para outro é só o começo, a queda no meio e o Pronto perdido', () => {
    for (const semEspera of [pesca, tiro]) expect(depoisDoEvento(semEspera, 'convidada', 'aprontar')).toBe('jogando')
    expect([danca, pesca, tiro, alavanca].map((jogo) => depoisDoEvento(jogo, 'jogando', 'cair'))).toEqual(['saiu', 'saiu', 'convidada', null])
    const volta = { repetido: true, fechou: false, prontoPerdido: true }
    expect([danca, tiro].map((jogo) => respostaAoConvite(jogo, volta))).toEqual(['repetir o Pronto', 'mostrar'])
    expect(respostaAoConvite(danca, { ...volta, fechou: true })).toBe('dizer que fechou')
    // A chamada nova abre do zero, mesmo de uma tela que ela fechou.
    expect(respostaAoConvite(danca, { repetido: false, fechou: true, prontoPerdido: true })).toBe('mostrar')
  })
})

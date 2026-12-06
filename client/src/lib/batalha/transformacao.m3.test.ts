// @vitest-environment node
/**
 * Transformações, etapa M3 (docs/design/transformacoes/PLANO.md): o Escudo da forma pelo atributo (D3), a invocação presa à
 * forma (D4) e a forma que liga sozinha com a Passiva por baixo (D6). Os casos do robô moram em
 * lib/treino/roboDasTransformacoes.test.ts ((e) e (f)).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from './fichasDaFatiaB.testkit'
import { precisaDaVersao15 } from './mecanica/modelo'
import { lerPecas, pecasParaGuardar, PECA_DE_PARTIDA } from './mecanica/pecas'
import { escudoDaFormaAoLigar } from './transformacao'

const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 40, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

describe('M3, D3: o Escudo da forma pela Resistência da ficha', () => {
  it('a peça com escudoDe lê, regrava igual, pede a 15 e, ao ligar, o Escudo vale a Resistência (40)', () => {
    const crua = { ...PECA_DE_PARTIDA.transformacao, escudoDe: 'resistencia', acabaQuando: { escudoZerou: true } }
    const lidas = lerPecas([crua])
    if (!lidas.ok) throw new Error(lidas.motivo)
    const [peca] = lidas.pecas
    const dono = ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})
    const guardada = JSON.stringify(pecasParaGuardar(lidas.pecas))
    const outraVez = lerPecas(JSON.parse(guardada))
    if (!outraVez.ok) throw new Error(outraVez.motivo)
    expect([guardada.includes('"escudoDe":"resistencia"'), JSON.stringify(pecasParaGuardar(outraVez.pecas)) === guardada, precisaDaVersao15({ pecas: lidas.pecas }), peca?.tipo === 'transformacao' ? escudoDaFormaAoLigar(peca, dono) : null]).toEqual([true, true, true, 40])
  })

  it('o Escudo fixo e o escudoDe juntos a leitura recusa; a forma de antes (sem os dois) segue sem Escudo', () => {
    const juntos = lerPecas([{ ...PECA_DE_PARTIDA.transformacao, escudo: 10, escudoDe: 'resistencia' }])
    const dono = ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})
    expect([juntos.ok, escudoDaFormaAoLigar(PECA_DE_PARTIDA.transformacao, dono)]).toEqual([false, undefined])
  })
})

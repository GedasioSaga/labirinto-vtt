// @vitest-environment node
/**
 * A LEITURA DO DUELO NO SITE com a vista opcional (fatia M2): o duelo sem a
 * vista (o Worker de antes da M2) ou com a vista torta entra sem ela, e o
 * `duelo.lista` não é recusado inteiro (o frame torto fecharia a conexão da
 * campanha, que voltaria a receber a mesma lista sem fim).
 */
import { describe, expect, it, vi } from 'vitest'
import { criarDuelo, type MotorDoDuelo } from '../../lib/treino/duelo'
import { MARINHEIRO, SISTEMA_DO_TESTE, ze } from '../../lib/treino/fichasDeTreino.testkit'
import { criarSorteio } from '../../lib/treino/sorteio'
import { dueloParaOLado, type DueloDoLado } from '../../lib/treino/vistaDoDuelo'
import { lerFrameDoDuelo } from './fioDoDuelo'

/** O duelo do Lado A como o DO o monta (o fio recortado e a vista). */
function dueloDoLadoA(): DueloDoLado {
  const sorteio = criarSorteio(7)
  const motor: MotorDoDuelo = { sistema: SISTEMA_DO_TESTE, rolarD20: () => sorteio.d20() }
  const criado = criarDuelo({ id: 'duelo_leitura', a: { contaId: 'conta_a', nome: 'Ana', fichas: [{ ...ze(60), dono: 'conta_a' }] }, b: { contaId: 'conta_b', nome: 'Bia', fichas: [{ ...MARINHEIRO, dono: 'conta_b' }] } }, motor)
  if (!criado.ok) throw new Error(`duelo recusado: ${JSON.stringify(criado)}`)
  return dueloParaOLado(criado.duelo, 'a', SISTEMA_DO_TESTE)
}

/** Ida e volta pelo JSON, como o frame chega pela rede. */
function peloFio(valor: object): unknown {
  return JSON.parse(JSON.stringify(valor))
}

describe('leitura do duelo no site', () => {
  it('duelo sem vista ou com vista torta entra com a vista null, sem derrubar o duelo.lista nem o duelo.estado', () => {
    const doLado = dueloDoLadoA()
    const semVista = peloFio({ ...doLado, vista: undefined })
    const vistaTorta = peloFio({ ...doLado, vista: { rodada: 'um' } })
    const inteiro = peloFio(doLado)

    const lista = lerFrameDoDuelo({ t: 'duelo.lista', convites: [], duelos: [semVista, vistaTorta, inteiro] })
    if (lista?.t !== 'duelo.lista') throw new Error(`a lista foi recusada: ${JSON.stringify(lista)}`)
    expect(lista.duelos.map((duelo) => ({ id: duelo.id, seq: duelo.seq, comVista: duelo.vista !== null }))).toEqual([
      { id: doLado.id, seq: doLado.seq, comVista: false },
      { id: doLado.id, seq: doLado.seq, comVista: false },
      { id: doLado.id, seq: doLado.seq, comVista: true },
    ])
    // O fio recortado para o lado passa pelo leitor do site, e a vista inteira volta igual.
    expect(lista.duelos[2]?.vista).toEqual(doLado.vista)

    expect(lerFrameDoDuelo({ t: 'duelo.estado', duelo: semVista })).toMatchObject({ t: 'duelo.estado', duelo: { id: doLado.id, vista: null } })
  })

  it('0.6.39: a linha torta do registro sai sozinha, com aviso; o duelo e as outras linhas ficam', () => {
    const doLado = dueloDoLadoA()
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const linha = (id: string) => ({ id, rodada: 1, autor: 'Ana', texto: `golpe ${id}`, podeDesfazer: true })
    const tortas = [7, null, 'linha', { ...linha('texto'), texto: 3 }, { ...linha('rodada'), rodada: -1 }, { ...linha('autor'), autor: null }, { ...linha('id'), id: undefined }]
    const comRegistro = (registro: unknown) => lerFrameDoDuelo({ t: 'duelo.estado', duelo: peloFio({ ...doLado, registro }) })
    const lido = comRegistro([linha('l1'), ...tortas, linha('l2')])
    if (lido?.t !== 'duelo.estado') throw new Error('o duelo foi recusado inteiro')
    // O Desfazer do duelo é do servidor: a linha chega sempre sem ele.
    expect(lido.duelo.registro).toEqual([{ ...linha('l1'), podeDesfazer: false }, { ...linha('l2'), podeDesfazer: false }])
    expect(aviso).toHaveBeenCalledTimes(tortas.length)
    expect(JSON.stringify(aviso.mock.calls)).not.toContain('golpe')
    // Registro que nem lista é não tem o que aproveitar: segue fora do formato.
    expect(comRegistro('nada')).toBeNull()
    aviso.mockRestore()
  })
})

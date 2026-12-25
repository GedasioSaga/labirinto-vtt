// @vitest-environment node
/**
 * O CANHÃO NO BALANCEADOR (25/12/2026): com um canhão ligado na cena aberta, cada lado atira uma vez por rodada quando o tiro
 * tira mais que o golpe, e o tiro gasta a Simples. Sem canhão, ou com a opção desligada, a luta é a mesma de antes, letra por
 * letra. A luta pausada no meio da rodada não ganha um segundo tiro.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import type { CanhaoDoObjeto } from '../../types/mapa/objetos'
import type { Prop } from '../../types/map'
import { opcoesDoFio } from './atendimentoDoBalanceador'
import { canhoesDaCena } from './canhaoNaLuta'
import { LIA, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { comecarLuta, lutaContada, retomarLuta, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const peca = (canhao: CanhaoDoObjeto): Prop => ({ id: canhao.modelo, src: '', x: 0, y: 0, width: 100, height: 50, rotation: 0, linkedMapPath: null, canhao })
const pedido = (opcoes: OpcoesDoRobo): PedidoDeLuta => ({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: ze(60), lado: 'a' }, { ficha: LIA, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), semente: 7, opcoes })
/** Mais que o golpe do Zé (65), para ele preferir o tiro, e menos que a vida do Marinheiro, para a luta durar. */
const TIRO = 100

describe('o canhão no Comparar e balancear', () => {
  it('lê o canhão da cena aberta e o leva no pedido ao worker', () => {
    const map = { ...createEmptyMap('m', 'M', 10, 10, 50), props: [peca({ modelo: 'muralha', lado: 'grupo', quem: 'todos' }), peca({ modelo: 'orgao', lado: 'grupo', quem: 'todos', dano: 10 }), peca({ modelo: 'morteiro', lado: 'inimigo', quem: 'mestre', desligado: true })] }
    // O da muralha (160, um tiro) tira mais que o órgão de 10 por bala; o morteiro inimigo está desligado.
    expect(canhoesDaCena(map)).toEqual({ a: 160 })
    expect(opcoesDoFio({ canhoes: { a: 160, b: -3 } })).toEqual({ ...OPCOES_DO_BALANCEADOR, canhoes: { a: 160 } })
  })

  it('um tiro por rodada, gasta a Simples, conta na linha de quem atirou; sem canhão nada muda', () => {
    const semCanhao = lutaContada(pedido(OPCOES_DO_BALANCEADOR)).resumo
    expect(lutaContada(pedido({ ...OPCOES_DO_BALANCEADOR, canhao: false, canhoes: { a: TIRO, b: TIRO } })).resumo).toEqual(semCanhao)

    const com = { ...OPCOES_DO_BALANCEADOR, canhoes: { a: TIRO } }
    const luta = comecarLuta(pedido(com))
    const rodadas: number[] = []
    while (luta.fim() === null) {
      const { rodada } = luta.cena().turnos
      const passo = luta.passo()
      if (passo?.tipo !== 'canhao') continue
      rodadas.push(rodada)
      expect(luta.mesa().vagas().find((v) => v.tokenId === passo.tokenId)?.lado).toBe('a')
      const daVez = luta.cena().turnos.cartas.find((c) => c.tokenId === passo.tokenId)
      expect(luta.cena().turnos.gastos[daVez?.id ?? '']?.simples, 'gastou a Simples').toBe(1)
      // A luta pausada logo depois do tiro termina igual: a rodada do tiro vai na gravada.
      if (rodadas.length === 1) expect(retomarLuta(luta.gravar(), SISTEMA_DO_TESTE, com).terminar()).toEqual(comecarLuta(pedido(com)).terminar())
    }
    expect(rodadas.length).toBeGreaterThan(1)
    expect(new Set(rodadas).size, 'um canhão, um tiro por rodada').toBe(rodadas.length)

    const { contadores } = lutaContada(pedido(com))
    const doCanhao = contadores.reduce((soma, c) => soma + (c.danoPorUso?.canhao ?? 0), 0)
    expect(doCanhao).toBeGreaterThan(0)
  })
})

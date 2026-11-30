// @vitest-environment node
/**
 * L3 DO LABORATÓRIO (FORA, docs/design/laboratorio-de-mecanicas/PLANO.md §6): o robô do balanceador e o "Age fora da vez".
 * A Mira manda a Presa atacar (o comando, aqui de Ação Simples: na luta de teste ninguém dá a Bônus) e a Presa usa a ação
 * guardada só com o permitido (o Atacar), pela opção do contra-ataque (`coberturaDoRobo.ts`, `foraDaVez`).
 */
import { describe, expect, it } from 'vitest'
import { bastiao, comAs, mira, presa, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 3011
const PASSOS_MAX = 400

describe('L3 do laboratório: o robô e o "Age fora da vez"', () => {
  it('a Mira usa o comando na Presa e a Presa ataca fora da vez, só com o Atacar', () => {
    const semTecnicas = { ...mira.ficha, abas: {} }
    const comando = tecnica('Comando: Ataque!', semTecnicas, (buff) => ({ ...buff, acao: 'simples', custos: [], limite: { recarga: 2 }, efeitos: [{ tipo: 'foraDaVez', acao: 'atacar', deGraca: true, de: 'alvo' }] }), 'buff')
    const daMira = comAs(semTecnicas, [comando])
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: daMira, lado: 'a' }, { ficha: presa.ficha, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]), semente: SEMENTE, opcoes: OPCOES_DO_BALANCEADOR })
    const nomeDoToken = (tokenId: string): string => luta.cena().turnos.cartas.find((carta) => carta.tokenId === tokenId)?.nome ?? '?'
    let comandos = 0
    const foraDaVez: string[] = []
    for (let i = 0; i < PASSOS_MAX && luta.fim() === null; i += 1) {
      const passo = luta.passo()
      if (passo === null || passo.tipo !== 'agir') continue
      if (passo.pedido.tipo === 'habilidade' && passo.pedido.cartaoId === comando.id) comandos += 1
      if (passo.pedido.tipo !== 'concentrar' && passo.pedido.contraDe !== undefined) foraDaVez.push(`${nomeDoToken(passo.tokenId)}: ${passo.pedido.tipo}`)
    }
    expect(comandos).toBeGreaterThan(0)
    // O Bastião também pode contra-atacar (o 20 na reação, Q6): aqui só contam as ações da Presa.
    const daPresa = foraDaVez.filter((acao) => acao.startsWith('Presa:'))
    expect(daPresa.length).toBeGreaterThan(0)
    expect(new Set(daPresa)).toEqual(new Set(['Presa: atacar']))
  })
})

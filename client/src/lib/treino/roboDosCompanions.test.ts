// @vitest-environment node
/**
 * B8 do balanceador completo (docs/design/balanceador-completo/PLANO.md §6, "B8. Companions e invocação"; fila nº 16 do
 * laboratório): os companions da ficha na luta do balanceador (a opção `companions`, linha em `coberturaDoRobo.ts`).
 * O Rei Lázaro leva os 3 lobos dele: cada um vira vaga do Lado A antes da 1ª vez, bate, e o dano soma na linha do dono
 * ("Rei Lázaro (com companions)"). A invocação (o teste (2) do plano) veio na L2 (`roboDosInvocados.test.ts`); aqui o
 * (2) é a opção desligada: a luta fica a de antes. 3 testes.
 */
import { describe, expect, it } from 'vitest'
import type { Caracteristica, ModoDoCompanion } from '../caracteristicas/tipos'
import { bastiao, mira, presa, rosa, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { balancoDasLutas, lutasDoBalanco, SUFIXO_DOS_COMPANIONS } from './balanceador'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { lutaAutomatica, lutaContada } from './lutaAutomatica'
import { comOsCompanionsDasFichas, type LutadoresDoTreino } from './mesaEmMemoria'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas de 6 fichas com o mapa: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 180_000

/** Os 3 lobos do rei: a Presa do laboratório com outro id e outro nome (NPC, Mordida de 20). */
const LOBOS: readonly Personagem[] = ['Lobo Cinza', 'Lobo Branco', 'Lobo Negro'].map((nome, indice) => ({ ...presa.ficha, id: `lab_lobo_${indice + 1}`, nome }))
const NA_LUTA: ModoDoCompanion = 'luta'
const GUARDA_REAL: Caracteristica = { tipo: 'companion', id: 'lab_guarda_real', nome: 'Guarda Real', limite: 3, ligados: LOBOS.map((lobo) => ({ personagemId: lobo.id, modo: NA_LUTA })) }
const REI_LAZARO: Personagem = { ...mira.ficha, id: 'lab_rei_lazaro', nome: 'Rei Lázaro', caracteristicas: [GUARDA_REAL] }
const LIVRO: readonly Personagem[] = [REI_LAZARO, ...LOBOS, bastiao.ficha, rosa.ficha]

/** O rei sozinho no Lado A contra o Bastião e a Rosa, como a tela monta (`lutadoresDe`), com ou sem os companions. */
function lutadores(comCompanions: boolean): LutadoresDoTreino {
  const montados = lutadoresDe([
    { ficha: REI_LAZARO, lado: 'a' },
    { ficha: bastiao.ficha, lado: 'b' },
    { ficha: rosa.ficha, lado: 'b' },
  ])
  return comCompanions ? comOsCompanionsDasFichas(montados, LIVRO) : montados
}

describe('B8: os companions da ficha no balanceador', () => {
  it('(1) o Rei Lázaro com 3 companions: 3 vagas novas no Lado A, cada uma com dano acima de 0 em 20 lutas', () => {
    const danoPorVaga = new Map<string, number>()
    const ladoPorVaga = new Map<string, string>()
    for (let n = 0; n < LUTAS; n += 1) {
      const { contadores } = lutaContada({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadores(true), semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      for (const contador of contadores) {
        if (contador.companionDe !== 'a1') continue
        danoPorVaga.set(contador.vaga, (danoPorVaga.get(contador.vaga) ?? 0) + contador.danoCausado)
        ladoPorVaga.set(contador.vaga, contador.vaga.charAt(0))
      }
    }
    expect([...danoPorVaga.keys()].sort()).toEqual(['a1c1', 'a1c2', 'a1c3'])
    expect([...ladoPorVaga.values()]).toEqual(['a', 'a', 'a'])
    for (const [vaga, dano] of danoPorVaga) expect(dano, vaga).toBeGreaterThan(0)
  }, TEMPO_DAS_LUTAS_MS)

  it('(2) a opção desligada: nenhum companion entra e a luta é a mesma de antes da montagem com eles', () => {
    const desligada = { ...OPCOES_DO_BALANCEADOR, companions: false }
    const comEles = lutaContada({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadores(true), semente: SEMENTE, opcoes: desligada })
    expect(comEles.contadores.filter((contador) => contador.companionDe !== undefined)).toEqual([])
    const semEles = lutaAutomatica({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadores(false), semente: SEMENTE, opcoes: desligada })
    expect(comEles.resumo).toEqual(semEles)
  }, TEMPO_DAS_LUTAS_MS)

  it('(3) o dano do companion soma na linha do dono e o total do Lado A fecha', () => {
    const pedido = { sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadores(true), semente: SEMENTE, n: LUTAS / 2, opcoes: OPCOES_DO_BALANCEADOR }
    const lutas = lutasDoBalanco(pedido, { inicio: 0, fim: pedido.n })
    const balanco = balancoDasLutas(pedido, lutas)
    const doRei = balanco.vagas.find((vaga) => vaga.vaga === 'a1')
    expect(doRei?.nome).toBe(`Rei Lázaro${SUFIXO_DOS_COMPANIONS}`)
    expect(balanco.vagas.map((vaga) => vaga.vaga).sort()).toEqual(['a1', 'b1', 'b2'])
    const totalDoLadoA = lutas.flatMap((luta) => luta.contadores).filter((contador) => contador.vaga.startsWith('a')).reduce((soma, contador) => soma + contador.danoCausado, 0) / pedido.n
    const dosCompanions = lutas.flatMap((luta) => luta.contadores).filter((contador) => contador.companionDe === 'a1').reduce((soma, contador) => soma + contador.danoCausado, 0)
    expect(dosCompanions).toBeGreaterThan(0)
    expect(doRei?.danoCausado).toBeCloseTo(totalDoLadoA, 6)
  }, TEMPO_DAS_LUTAS_MS)
})

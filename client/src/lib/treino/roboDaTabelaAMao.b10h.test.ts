// @vitest-environment node
/**
 * B10h do balanceador (docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (g)): as respostas da tabela à mão fora
 * do golpe. A Bênção da Aira (Buff da tabela à mão, "Quantos turnos o aliado fica com a Bênção?" e "Qual físico?") ia sem
 * respostas no pedido de apoio do robô: o host punha a Bênção de uma Raposa sem turnos (até o mestre tirar) e sem os 20% do
 * Espírito no físico. Agora vai com as padrão (a 1ª de cada pergunta), como o golpe: 1 turno e o físico com o bônus. Nas
 * duas estratégias.
 */
import { describe, expect, it } from 'vitest'
import { aira, BENCAO } from '../batalha/fichasDaFatiaC.testkit'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS_MAX = 40

const golpeDe = (nome: string, dano: number) => (dono: Personagem): CartaoDaFicha => tecnica(nome, dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

function comTecnicas(base: Personagem, tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

/** A Aira só com a Bênção, o Kael (aliado) e o Boneco: a 1ª Bênção de uma Raposa posta, com os turnos e o bônus no físico. */
function bencaoSaiu(estrategia: EstrategiaDoRobo): [number | null, boolean] | null {
  const soABencao = { ...aira, abas: { ...aira.abas, habilidades: [BENCAO] } }
  const kael = comTecnicas(ficha('Kael', { forca: 1, agilidade: 1 }, { hp: 900, sp: 0, escudo: 0 }, {}), (dono) => [golpeDe('Soco', 5)(dono)])
  const boneco = comTecnicas(ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 5000, sp: 0, escudo: 0 }, {}), (dono) => [golpeDe('Cutucada', 1)(dono)])
  const luta = comecarLuta({
    sistema: SISTEMA_DO_TESTE,
    lutadores: lutadoresDe([{ ficha: soABencao, lado: 'a' }, { ficha: kael, lado: 'a' }, { ficha: boneco, lado: 'b' }]),
    semente: SEMENTE,
    opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia },
  })
  const bencao = () => (luta.cena().turnos.selos ?? []).find((selo) => selo.nome.includes('Raposa'))
  for (let passo = 0; passo < PASSOS_MAX && bencao() === undefined && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  const selo = bencao()
  return selo === undefined ? null : [selo.turnos, (selo.mods ?? []).length > 0]
}

describe('B10h (g): as respostas da tabela à mão fora do golpe', () => {
  it('a Bênção da Aira sai no apoio com as respostas padrão: 1 turno e o bônus no físico', () => {
    expect([bencaoSaiu('esperta'), bencaoSaiu('simples')]).toEqual([
      [1, true],
      [1, true],
    ])
  })
})

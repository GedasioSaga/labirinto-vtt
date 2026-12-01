import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { SISTEMA_DO_LABORATORIO } from '../../lib/laboratorio/personas.testkit'
import type { Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { rodarBalanco } from '../../lib/treino/balanceador'
import { lutadoresDe } from '../../lib/treino/fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from '../../lib/treino/opcoesDoRobo'
import { ResultadoDoBalanco } from './ResultadoDoBalanco'

/**
 * B7d (c) do balanceador completo (docs/design/balanceador-completo/PLANO.md, "Ficou da B7c"): com o mapa, a ficha sem
 * rank de Agilidade anda pelo teto do robô (`CASAS_SEM_LIMITE`), e o resultado diz quem. A jornada só de cliques não dá
 * hoje: só o One Piece embutido abre o "Comparar e balancear", e ele sempre tem a tabela da Agilidade (o sistema copiado
 * fica sem mundo do livro). Por isso o aviso é conferido aqui, com o balanço de verdade de um sistema sem a tabela.
 */

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

let root: Root | null = null
let host: HTMLDivElement | null = null

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
})

/** O sistema do laboratório com a Agilidade sem a tabela de rank: o rank dela fica `null`. */
const SEM_AGILIDADE: SistemaDeRpg = {
  ...SISTEMA_DO_LABORATORIO,
  atributos: SISTEMA_DO_LABORATORIO.atributos.map(({ rank, ...atributo }) => (atributo.id === 'agilidade' ? atributo : { ...atributo, rank })),
}

/** Atributos de 20, sem arma: o Atacar é o desarmado (alcance 1), então quem quer bater anda. */
function desarmado(nome: string): Personagem {
  return ficha(nome, { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 400, sp: 200, escudo: 0 }, {})
}

function textoDoResultado(sistema: SistemaDeRpg): string {
  const lutadores = lutadoresDe([{ ficha: desarmado('Andarilho'), lado: 'a' }, { ficha: desarmado('Saco'), lado: 'b' }])
  const balanco = rodarBalanco({ sistema, lutadores, semente: 7, n: 2, opcoes: { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: true } })
  const porId = new Map(lutadores.personagens.map((personagem) => [personagem.id, personagem]))
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  const props = { guardado: { valor: balanco, chave: 'b7d', ms: 0 }, velho: false, nLutas: 2, rodando: false, turnosDaMeta: null, vitoriaDaMeta: null, porId, sistema, podeAchar: false }
  act(() => root?.render(<ResultadoDoBalanco {...props} onTestar={() => {}} onAchar={() => {}} onOutraSemente={() => {}} />))
  return host.textContent ?? ''
}

describe('B7d (c): o aviso do "sem limite" no resultado do balanceador', () => {
  it('sem a tabela da Agilidade, o resultado diz quem andou pelo teto do robô; com ela, não diz nada', () => {
    const avisos = [textoDoResultado(SEM_AGILIDADE), textoDoResultado(SISTEMA_DO_LABORATORIO)].map((texto) => texto.includes('Andarilho, Saco não têm rank de Agilidade: no mapa, o robô andou até 6 casas por vez'))
    expect(avisos).toEqual([true, false])
  })
})

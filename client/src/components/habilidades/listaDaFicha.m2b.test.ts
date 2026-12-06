// @vitest-environment node
/**
 * Transformações, etapa M2b (docs/design/transformacoes/PLANO.md, pendência 6): a Parte nova que entra no grupo pelo Salvar
 * refaz sozinha o "Um destes" da técnica de cópia única que valia em todas as Partes de antes. Sem isso a caixa "As mesmas
 * técnicas valem em todos os níveis do grupo" aparecia desmarcada e o dono precisava lembrar de marcar de novo.
 */
import { describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../../lib/batalha/leituraDaFicha'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { formaMontada } from '../../lib/laboratorio/personas.testkit'
import { ABA_DAS_TRANSFORMACOES } from '../../lib/livros/catalogo'
import { novoCartao, type Personagem } from '../../lib/personagem'
import { comATecnicaNaForma, comATecnicaNoGrupo, referenciaDoCartao, valeNoGrupo } from '../batalha/editor/pecas/ligacoes'
import { comOCartaoGravado } from './listaDaFicha'

const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

describe('M2b: o Salvar refaz o "Um destes" da cópia única quando entra uma Parte nova no grupo', () => {
  it('a Parte 3 salva no grupo "Níveis" passa a valer no Sopro, que valia nas Partes 1 e 2', () => {
    const base = ficha('Kael', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {})
    const parte1 = formaMontada('Parte 1', base, { grupo: 'Níveis' })
    const parte2 = formaMontada('Parte 2', base, { grupo: 'Níveis' })
    const parte3SemGrupo = formaMontada('Parte 3', base, {})
    const [p1, p2] = [referenciaDoCartao(parte1), referenciaDoCartao(parte2)]
    const sopro = comATecnicaNoGrupo(comATecnicaNaForma({ ...novoCartao('Sopro'), id: 'sopro' }, p1, true), p1, [p1, p2], true)
    const antes: Personagem = { ...base, abas: { ...base.abas, [ABA_DAS_TRANSFORMACOES]: [parte1, parte2, parte3SemGrupo], [ABA_DAS_TECNICAS]: [sopro] } }
    const parte3 = { ...formaMontada('Parte 3', base, { grupo: 'Níveis' }), id: parte3SemGrupo.id }
    const depois = comOCartaoGravado(antes, { abaId: ABA_DAS_TRANSFORMACOES, paiId: null }, parte3)
    const soproDepois = (depois.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.id === 'sopro')
    const todas = [p1, p2, referenciaDoCartao(parte3)]
    expect([valeNoGrupo(sopro, [p1, p2]), soproDepois === undefined ? null : valeNoGrupo(soproDepois, todas)]).toEqual([true, true])
  })
})

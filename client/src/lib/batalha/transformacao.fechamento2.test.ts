// @vitest-environment node
/**
 * Transformações, rodada 2, Fechamento (docs/design/transformacoes/PLANO.md, pendência 29): o menu da forma apaga o Ativar com
 * o "Para ligar" que falta, como o host recusa. A Carregada (Concentração 2, gasta ao ligar) sem carga ficava com o Ativar aceso
 * no painel, e o clique caía no "Não ativou: sem conexão com o mestre". Sem o retrato do menu (o robô), o de antes.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from './fichasDaFatiaB.testkit'
import { formaMontada } from '../laboratorio/personas.testkit'
import { SISTEMA_DO_TESTE } from '../treino/fichasDeTreino.testkit'
import { formasNoMenu, nomeDaFormaLigada } from './transformacao'
import type { CartaoDaFicha } from '../personagem'

const ATRIBUTOS = { forca: 30, agilidade: 40, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }
const CONCENTRACAO_2 = { v: 1, usar: { todos: [{ id: 'rcarga', tipo: 'concentracao', n: 2, gasta: true }] } }

function kaelComACarregada() {
  const base = ficha('Kael', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {})
  const forma = { ...formaMontada('Modo Sábio', base, { dura: 4 }), requisitos: CONCENTRACAO_2 }
  return { ...base, abas: { ...base.abas, transformacoes: [forma] } }
}

describe('Fechamento da rodada 2 (pendência 29): o "Para ligar" no menu da forma', () => {
  it('sem carga apaga com a Concentração; com 2 cargas, não; sem o retrato do menu, como antes', () => {
    const kael = kaelComACarregada()
    const comCarga = (carga: number) => formasNoMenu(kael, SISTEMA_DO_TESTE, null, undefined, { quemUsa: { tokenId: 'tok_kael', nome: 'Kael', carga } })[0]?.motivoDaFicha ?? null
    const semRetrato = formasNoMenu(kael, SISTEMA_DO_TESTE, null)[0]?.motivoDaFicha ?? null
    expect([/concentra/i.test(comCarga(0) ?? ''), /concentra/i.test(comCarga(1) ?? ''), comCarga(2), semRetrato]).toEqual([true, true, null, null])
  })
})

describe('Fechamento da rodada 2 (pendência 24): a etiqueta da forma ligada fora da batalha na carta da ordem', () => {
  it('ligada pela ficha (fora de turnos.formas), a carta diz o nome; desligada ou oculta, nada', () => {
    const kael = kaelComACarregada()
    const forma = kael.abas.transformacoes[0]
    if (forma === undefined) throw new Error('sem a forma')
    const ligada = { ...kael, cartoesAtivos: [forma.id] }
    const escondida: CartaoDaFicha = { ...forma, oculta: true }
    const oculta = { ...ligada, abas: { ...ligada.abas, transformacoes: [escondida] } }
    expect([nomeDaFormaLigada(undefined, ligada), nomeDaFormaLigada(undefined, kael), nomeDaFormaLigada(undefined, oculta)]).toEqual(['Modo Sábio', null, null])
  })
})

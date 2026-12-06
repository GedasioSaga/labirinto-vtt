// @vitest-environment node
/**
 * Transformações, etapa M2 (docs/design/transformacoes/PLANO.md, D5): sem recurso para pagar a vez, a forma do grupo desce
 * para a Parte de baixo. Com `semRecurso: 'desceECobra'` ela desce até a Parte que dá para pagar e cobra o custo dela
 * (`parteQuePaga`); sem a opção, desce uma Parte sem cobrar, como antes.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import { parteQuePaga } from './custoPorTurno'
import { ficha } from './fichasDaFatiaB.testkit'
import { mecanicaDoModeloNovo } from './mecanica/modelos'
import { PECA_DE_PARTIDA, type PecaTransformacao } from './mecanica/pecas'

const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

/** Uma Parte do grupo Dragão, montada pelo Salvar do editor, com `sp` SP por vez (0 = não custa). */
function parte(nome: string, dono: Personagem, sp: number, partes: Partial<PecaTransformacao>): CartaoDaFicha {
  const base = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
  const peca: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 0, acoes: 0, mods: [], naoErra: false, fadiga: false, grupo: 'Dragão', ...partes }
  const custos = sp === 0 ? [] : [{ recurso: 'sp' as const, quanto: { fixo: sp }, quando: 'porTurno' as const }]
  const montado = cartaoComAMecanica(novoCartao(nome), { ...base, uso: 'manter', acao: 'livre', custos, limite: {}, pecas: [peca] }, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

/** O Kael na Parte 3 (0/10/20 SP por vez) com `sp` de SP. */
function naParte3(sp: number, partes: Partial<PecaTransformacao>): { kael: Personagem; partes: CartaoDaFicha[] } {
  const base = ficha('Kael', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {})
  const grupo = [parte('Parte 1', base, 0, partes), parte('Parte 2', base, 10, partes), parte('Parte 3', base, 20, partes)]
  const ligada = grupo[2]
  if (ligada === undefined) throw new Error('sem Parte 3')
  const kael: Personagem = { ...base, abas: { ...base.abas, transformacoes: grupo }, cartoesAtivos: [ligada.id], recursos: { ...base.recursos, sp } }
  return { kael, partes: grupo }
}

const resumo = (descida: ReturnType<typeof parteQuePaga>) => [descida?.parte?.nome ?? null, descida?.custo?.valor ?? null, descida?.personagem.cartoesAtivos.length ?? null]

describe('M2 (D5): sem recurso, a forma desce para a Parte que paga', () => {
  it('com "desce e cobra": 15 SP na Parte 3 -> Parte 2 cobra 10; 5 SP -> desce até a Parte 1 (custo 0)', () => {
    const com15 = naParte3(15, { semRecurso: 'desceECobra' })
    const com5 = naParte3(5, { semRecurso: 'desceECobra' })
    const [parte3] = [com15.partes[2], com5.partes[2]]
    if (parte3 === undefined) throw new Error('sem Parte 3')
    const desce15 = parteQuePaga(com15.kael, SISTEMA_DO_LABORATORIO, parte3)
    const desce5 = parteQuePaga(com5.kael, SISTEMA_DO_LABORATORIO, com5.partes[2] ?? parte3)
    expect([resumo(desce15), resumo(desce5), numeroDaFicha(desce15?.personagem.recursos ?? {}, 'sp')]).toEqual([
      ['Parte 2', 10, 1],
      ['Parte 1', null, 1],
      15,
    ])
  })

  it('sem a opção: desce UMA Parte e não cobra (o de antes)', () => {
    const { kael, partes } = naParte3(5, {})
    const parte3 = partes[2]
    if (parte3 === undefined) throw new Error('sem Parte 3')
    expect(resumo(parteQuePaga(kael, SISTEMA_DO_LABORATORIO, parte3))).toEqual(['Parte 2', null, 1])
  })
})

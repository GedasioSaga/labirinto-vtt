// @vitest-environment node
/**
 * B10 DO BALANCEADOR COMPLETO (docs/design/balanceador-completo/PLANO.md §6 B10; "Do laboratório (Q1)" e a sobra (1) da
 * B4): a tela "O que ficou de fora" lê também as tabelas das opções de uma peça (`TABELAS_DA_COBERTURA`), as da condição
 * criada que a técnica põe e a da mesa do teste, casadas em `coberturasDaTecnica`:
 *  (1) o dissipar puro (sem dano, só tira condições do inimigo) cai na linha `ladoDoEfeito.dissipaSemDano` (a Esperta o
 *      usa), não no "só tirar condições" de antes; a condição criada com a Nota diz o motivo da Nota; a luz da mesa aparece.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import { comAs, tecnica } from '../laboratorio/personas.testkit'
import { COBERTURA_DA_CONDICAO, COBERTURA_DA_MESA, COBERTURA_DOS_EFEITOS, type Cobertura } from './coberturaDoRobo'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { inventarioDaLuta } from './inventarioDaLuta'

function motivo(cobertura: Cobertura): string {
  if (cobertura.como !== 'pula') throw new Error('a linha não pula')
  return cobertura.motivo
}

describe('B10: as tabelas das opções, da condição criada e da mesa no "O que ficou de fora"', () => {
  it('(1) o dissipar puro não diz "só tirar condições"; a Nota da condição criada e a luz da mesa aparecem', () => {
    const dono = ficha('Exorcista', { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 600, sp: 200, escudo: 0 }, {})
    const dissipar = tecnica('Dissipar', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: undefined, efeitos: [{ tipo: 'tirarSelos', quais: 'positivos', lado: 'inimigos' }] }))
    // A cor e o símbolo de uma condição de fábrica (o editor recusa símbolo inventado).
    const enraizado = condicaoDaFabrica('enraizado')
    if (enraizado === null || enraizado === undefined) throw new Error('sem o Enraizado de fábrica')
    const lembrete: CondicaoNaHabilidade = { nome: 'Lembrado', cor: enraizado.cor, simbolo: enraizado.simbolo, tipo: 'negativa', pecas: [{ tipo: 'nota', texto: 'o mestre lembra' }], prazo: { modo: 'ateTirar', deNovo: 'renova' }, saidas: [] }
    const marcar = tecnica('Marcar Lembrete', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], efeitos: [{ tipo: 'selo', nome: 'Lembrado', duracao: 'ateTirar', propria: lembrete }] }))
    const lutadores = lutadoresDe([
      { ficha: comAs(dono, [dissipar, marcar]), lado: 'a' },
      { ficha: ficha('Alvo', { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 600, sp: 200, escudo: 0 }, {}), lado: 'b' },
    ])
    const motivos = inventarioDaLuta(lutadores, SISTEMA_DO_TESTE, true).aindaNao.map((linha) => linha.motivo)
    // O "só tirar condições" de antes da B10 (a linha `efeitos.tirarSelos` agora é da Esperta, que usa as duas).
    const deAntes = 'só tirar condições: o robô usa a técnica apenas quando ela também cura'
    expect([motivos.includes(deAntes), COBERTURA_DOS_EFEITOS.tirarSelos.como, motivos.includes(motivo(COBERTURA_DA_CONDICAO.nota)), motivos.includes(motivo(COBERTURA_DA_MESA.naLuz))]).toEqual([false, 'robo', true, true])
  })
})

import { describe, expect, it } from 'vitest'
import { guardarMecanica } from './modelos'
import { lerMecanica } from './modelo'

/**
 * L10d do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L10, "Ficou da L10c" (f1) e "Ficou da L10b"
 * (4)). (f1): a técnica com o crítico de peça DENTRO da condição que põe (o `ajuste` e a `propria`) grava a 13, a 1ª que
 * a 0.6.22 lê com o crítico; o app de antes dela a lê como "atualize o app", não com a condição torta. (4): a 13 saiu na
 * 0.6.22, que recusa as partes novas da Transformação e o bando do Reviver como "mecânica inválida"; elas gravam a 14.
 */

const MARCA_COM_CRITICO = { tipo: 'marca', mult: 1, quem: 'quemPos', sai: false, desvDesv: false, critaAte: 5, critico: 2 }

/** A técnica de antes, só com o selo que põe a condição (a variação ou a criada nela). */
function tecnicaComOSelo(selo: Record<string, unknown>): unknown {
  return {
    versao: 9,
    acao: 'simples',
    custos: [],
    limite: {},
    alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
    teste: { tipo: 'reacao' },
    efeitos: [{ tipo: 'selo', nome: 'Olho Aberto', duracao: 2, ...selo }],
    dano: { base: { fixo: 20 } },
  }
}

function versaoGravada(cru: unknown): unknown {
  const lida = lerMecanica(cru)
  if (lida.tipo !== 'pecas') throw new Error(`a técnica não foi lida: ${JSON.stringify(lida)}`)
  return guardarMecanica(lida.mecanica).versao
}

describe('versão da técnica (L10d)', () => {
  it('(f1) o crítico de peça na condição da técnica (a variação e a criada nela) grava a 13', () => {
    const naVariacao = tecnicaComOSelo({ ajuste: { rotulo: 'Olho da Garganta', pecas: [MARCA_COM_CRITICO] } })
    const naPropria = tecnicaComOSelo({ propria: { nome: 'Olho Aberto', cor: '#aa3355', simbolo: 'olho', tipo: 'negativa', pecas: [MARCA_COM_CRITICO], prazo: { modo: 'turnos', n: 2, deNovo: 'renova' }, saidas: [] } })
    const semCritico = tecnicaComOSelo({ ajuste: { rotulo: 'Olho da Garganta', pecas: [{ ...MARCA_COM_CRITICO, critaAte: undefined, critico: undefined }] } })
    expect([versaoGravada(naVariacao), versaoGravada(naPropria), versaoGravada(semCritico)]).toEqual([13, 13, 7])
  })

  it('(4) o "ao ligar" da Transformação grava a 14, e a 14 é lida', () => {
    const forma = {
      versao: 13,
      acao: 'simples',
      uso: 'manter',
      custos: [],
      limite: {},
      alvo: { quem: 'si', forma: { tipo: 'um' } },
      teste: { tipo: 'naoErra' },
      efeitos: [],
      pecas: [{ tipo: 'transformacao', aoLigar: { casas: 2, quem: 'inimigos', condicao: { nome: 'Amedrontado', turnos: 1 } } }],
    }
    const gravada = versaoGravada(forma)
    const relida = lerMecanica({ ...forma, versao: 14 })
    expect([gravada, relida.tipo]).toEqual([14, 'pecas'])
  })
})

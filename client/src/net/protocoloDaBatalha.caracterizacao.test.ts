import { describe, expect, it } from 'vitest'
import * as protocolo from './protocoloDaBatalha'

// Fase 3 (corte do arquivo gigante): prende o que o protocoloDaBatalha.ts
// exporta em runtime e o que os leitores devolvem para entrada torta, antes e
// depois de partir o arquivo em net/batalha/.

const TORTOS: unknown[] = [null, undefined, 0, 'x', [], {}, { type: 'batalha.passar' }, { type: 'batalha.agir', reqId: 'r' }]

describe('protocoloDaBatalha: caracterização', () => {
  it('exporta em runtime a mesma lista de nomes', () => {
    expect(Object.keys(protocolo).sort()).toMatchInlineSnapshot(`
      [
        "ALIADOS_MAX",
        "ID_DA_BATALHA_MAX",
        "JANELA_DOS_PEDIDOS_DE_BATALHA_MS",
        "MOTIVO_DA_RECUSA_MAX",
        "PEDIDOS_DE_BATALHA_POR_JANELA",
        "RODADA_MAX",
        "lerEstadoParaJogador",
        "lerPedidoDeAcao",
        "lerPedidoDeEvolucao",
        "lerPedidoDeInvocacao",
        "lerPedidoDePassiva",
        "lerPedidoDeReacao",
        "lerSeloPedido",
        "motivoNoFio",
        "parseBatalhaAgir",
        "parseBatalhaAjuda",
        "parseBatalhaAjustar",
        "parseBatalhaAliados",
        "parseBatalhaArmas",
        "parseBatalhaCompanions",
        "parseBatalhaContador",
        "parseBatalhaDano",
        "parseBatalhaDesfazer",
        "parseBatalhaEfeitos",
        "parseBatalhaEstado",
        "parseBatalhaEvoluir",
        "parseBatalhaInvocar",
        "parseBatalhaMarcar",
        "parseBatalhaMira",
        "parseBatalhaMiraNaMesa",
        "parseBatalhaPassar",
        "parseBatalhaPassiva",
        "parseBatalhaQueda",
        "parseBatalhaReagir",
        "parseBatalhaRecarregar",
        "parseBatalhaResultado",
        "parseBatalhaZerarCarga",
      ]
    `)
  })

  it('mantém os limites numéricos', () => {
    expect({
      ID_DA_BATALHA_MAX: protocolo.ID_DA_BATALHA_MAX,
      RODADA_MAX: protocolo.RODADA_MAX,
      PEDIDOS_DE_BATALHA_POR_JANELA: protocolo.PEDIDOS_DE_BATALHA_POR_JANELA,
      JANELA_DOS_PEDIDOS_DE_BATALHA_MS: protocolo.JANELA_DOS_PEDIDOS_DE_BATALHA_MS,
      ALIADOS_MAX: protocolo.ALIADOS_MAX,
      MOTIVO_DA_RECUSA_MAX: protocolo.MOTIVO_DA_RECUSA_MAX,
    }).toMatchInlineSnapshot(`
      {
        "ALIADOS_MAX": 64,
        "ID_DA_BATALHA_MAX": 80,
        "JANELA_DOS_PEDIDOS_DE_BATALHA_MS": 5000,
        "MOTIVO_DA_RECUSA_MAX": 240,
        "PEDIDOS_DE_BATALHA_POR_JANELA": 20,
        "RODADA_MAX": 100000,
      }
    `)
  })

  it('todo leitor recusa entrada torta', () => {
    const leitores = Object.entries(protocolo).filter(([nome, valor]) => typeof valor === 'function' && /^(parse|ler)/.test(nome))
    expect(leitores.length).toBe(30)
    for (const [nome, ler] of leitores) {
      for (const torto of TORTOS) expect([nome, (ler as (v: unknown) => unknown)(torto)]).toEqual([nome, null]) // as: só leitor de 1 argumento passa pelo filtro acima
    }
  })

  it('lê os pedidos e a resposta certos', () => {
    expect(protocolo.parseBatalhaPassar({ type: 'batalha.passar', reqId: 'r1', cartaId: 'c1', rodada: 3, extra: 1 })).toEqual({ type: 'batalha.passar', reqId: 'r1', cartaId: 'c1', rodada: 3 })
    expect(protocolo.parseBatalhaDesfazer({ type: 'batalha.desfazer', reqId: 'r2', linhaId: 'l1' })).toEqual({ type: 'batalha.desfazer', reqId: 'r2', linhaId: 'l1' })
    expect(protocolo.parseBatalhaResultado({ type: 'batalha.resultado', reqId: 'r3', ok: false, motivo: 'não' })).toEqual({ type: 'batalha.resultado', reqId: 'r3', ok: false, motivo: 'não' })
    expect(protocolo.parseBatalhaResultado({ type: 'batalha.resultado', reqId: 'r3', ok: true, motivo: 'x' })).toEqual({ type: 'batalha.resultado', reqId: 'r3', ok: true })
  })

  it('corta o motivo da recusa no teto', () => {
    expect(protocolo.motivoNoFio('a'.repeat(300)).length).toBe(protocolo.MOTIVO_DA_RECUSA_MAX)
    expect(protocolo.motivoNoFio('curto')).toBe('curto')
  })
})

import { describe, expect, it } from 'vitest'
import * as conexao from '../playerConnection'
import {
  contaLembrada,
  CONTA_STORAGE_KEY,
  esquecerContaLembrada,
  reconnectDelayMs,
  textoDaRecusaDaBatalha,
  textoDoEsbarrao,
  travelPhaseOfSceneChange,
  type StorageLike,
} from '../playerConnection'

/**
 * Caracterização da Fase 3 (partir o `playerConnection.ts`): prende o que o
 * arquivo exporta (os valores e os nomes das funções) e a saída das funções
 * puras, para que a mudança de casa dos pedaços não mude nada por fora.
 */

function guardaDeMentira(inicial: Record<string, string> = {}): StorageLike & { dados: Record<string, string> } {
  const dados = { ...inicial }
  return {
    dados,
    getItem: (chave) => (chave in dados ? dados[chave] : null),
    setItem: (chave, valor) => {
      dados[chave] = valor
    },
    removeItem: (chave) => {
      delete dados[chave]
    },
  }
}

describe('superfície do playerConnection', () => {
  it('as funções exportadas são as mesmas', () => {
    const funcoes = Object.entries(conexao)
      .filter(([, valor]) => typeof valor === 'function')
      .map(([nome]) => nome)
      .sort()
    expect(funcoes).toMatchInlineSnapshot(`
      [
        "chatOf",
        "contaLembrada",
        "createPlayerConnection",
        "esquecerContaLembrada",
        "hasChatMention",
        "hasUnreadNotes",
        "reconnectDelayMs",
        "textoDaRecusaDaBatalha",
        "textoDoEsbarrao",
        "travelPhaseOfSceneChange",
      ]
    `)
  })

  it('as constantes exportadas têm os mesmos valores', () => {
    const constantes = Object.fromEntries(
      Object.entries(conexao)
        .filter(([, valor]) => typeof valor !== 'function')
        .sort(([a], [b]) => a.localeCompare(b)),
    )
    expect(constantes).toMatchInlineSnapshot(`
      {
        "AJUSTE_INTERVALO_MS": 600,
        "AJUSTE_JUNTAR_MS": 400,
        "ARRIVAL_NOTICE_TTL_MS": 60000,
        "CALL_NOTICE_TTL_MS": 4000,
        "CAMINHOS_ZERADOS_TTL_MS": 3500,
        "COMPRA_NOTICE_TTL_MS": 4000,
        "CONTA_STORAGE_KEY": "labirinto.conta",
        "DOCUMENTO_RECUSA_AVISO_MS": 4000,
        "DOOR_NOTICE_TTL_MS": 2500,
        "DOOR_REQUEST_NOTICE_TTL_MS": 4000,
        "ENVIO_DE_PERSONAGEM_PRAZO_MS": 15000,
        "ESBARROU_TTL_MS": 8000,
        "ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS": 2500,
        "FREE_PASSAGE_BEAT_MS": 450,
        "GATHERED_NOTICE_TTL_MS": 60000,
        "HIDE_NOTICE_TTL_MS": 4000,
        "ITEM_NOTICE_TTL_MS": 4000,
        "LEVER_NOTICE_TTL_MS": 2500,
        "LIVRO_PRAZO_MS": 20000,
        "LOCK_ANSWER_TIMEOUT_MS": 5000,
        "MANUAL_RECONNECT_AFTER_MS": 30000,
        "MAP_SHARED_NOTICE_TTL_MS": 5000,
        "MARK_PLACE_TIMEOUT_MS": 5000,
        "MOVED_NOTICE_TTL_MS": 60000,
        "MOVE_NOTICE_TEXT": {
          "nearest_floor": "O chão sumiu debaixo da ficha: ela foi para o chão mais perto",
        },
        "MOVE_NOTICE_TTL_MS": 2500,
        "OBJETO_RECUSA_AVISO_MS": 4000,
        "PASSAGE_OPENED_NOTICE_TTL_MS": 12000,
        "PEDIDO_DE_BATALHA_PRAZO_MS": 8000,
        "PEEK_NOTICE_TTL_MS": 2500,
        "PEEK_WAIT_TIMEOUT_MS": 8000,
        "PING_ATRASADO_MS": 4000,
        "PING_INTERVAL_MS": 2000,
        "PUZZLE_RECUSA_AVISO_MS": 4000,
        "RECONNECT_ATTEMPT_TIMEOUT_MS": 8000,
        "RECONNECT_MAX_DELAY_MS": 30000,
        "RESUME_STORAGE_KEY": "labirinto.resume",
        "SECRET_CHECK_NOTICE_TTL_MS": 2500,
        "SEM_RESPOSTA_DA_MESA": "A mesa não respondeu. Tente de novo.",
        "SHARED_ROUTE_TTL_MS": 120000,
        "SILENCE_DEAD_AFTER_MS": 5000,
        "TABLE_SCREEN_NAME": "Tela da mesa",
        "TOKEN_ACTION_NOTICE_TTL_MS": 5000,
        "TRADE_CLOSED_TTL_MS": 5000,
        "TRAVEL_DENIED_WITH_REASON_TTL_MS": 8000,
        "TRAVEL_NOTICE_TTL_MS": 4000,
        "TRAVEL_PACE_MARGIN_MS": 250,
        "VEHICLE_NOTICE_TEXT": {
          "no_trem": "Você está no trem. Espere ele parar fora do túnel para sair.",
          "trem_andando": "Espere o trem parar",
          "trem_cheio": "Vagão cheio",
          "trem_longe": "Chegue mais perto do vagão",
          "trem_na_batalha": "Na batalha, suba e desça andando: conta no seu passo",
          "trem_no_tunel": "Espere o trem sair do túnel",
          "trem_portas": "A porta do metrô está fechada deste lado",
          "veiculo_cheio": "Veículo cheio",
          "veiculo_longe": "Chegue mais perto do veículo",
          "veiculo_no_ar": "Ele está no ar: espere baixar, ou pule",
          "veiculo_sem_saida": "Não dá para sair aqui agora: não há terra firme por perto",
          "voce_caiu": "Você caiu",
        },
        "WAIT_ENDED_NOTICE_TTL_MS": 60000,
        "WAKE_PROBE_MS": 800,
        "WALK_LEG_PAUSE_MS": 240,
      }
    `)
  })
})

describe('funções puras do playerConnection', () => {
  it('textoDoEsbarrao', () => {
    expect([textoDoEsbarrao(0, 3), textoDoEsbarrao(1, 3), textoDoEsbarrao(2, 5)]).toMatchInlineSnapshot(`
      [
        "Uma parede que você não via barrou o caminho. A ficha não saiu do lugar.",
        "Uma parede que você não via barrou o caminho. A ficha andou 1 bloco, não 3.",
        "Uma parede que você não via barrou o caminho. A ficha andou 2 blocos, não 5.",
      ]
    `)
  })

  it('textoDaRecusaDaBatalha', () => {
    expect([
      textoDaRecusaDaBatalha(undefined),
      textoDaRecusaDaBatalha('   '),
      textoDaRecusaDaBatalha('A vez já passou.'),
      textoDaRecusaDaBatalha('Ébrio!!'),
    ]).toMatchInlineSnapshot(`
      [
        "A mesa não aceitou o pedido.",
        "A mesa não aceitou o pedido.",
        "A mesa não aceitou: a vez já passou.",
        "A mesa não aceitou: ébrio.",
      ]
    `)
  })

  it('reconnectDelayMs dobra até o teto', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 50].map(reconnectDelayMs)).toMatchInlineSnapshot(`
      [
        1000,
        1000,
        2000,
        4000,
        8000,
        16000,
        30000,
        30000,
        30000,
      ]
    `)
  })

  it('travelPhaseOfSceneChange', () => {
    expect(['gather', 'master', 'veiculo', 'outro', undefined, 3].map(travelPhaseOfSceneChange)).toMatchInlineSnapshot(`
      [
        "gathered",
        "moved",
        "rode",
        "arrived",
        "arrived",
        "arrived",
      ]
    `)
  })

  it('conta lembrada: lê, recusa torto e esquece', () => {
    const boa = guardaDeMentira({ [CONTA_STORAGE_KEY]: JSON.stringify({ nome: '  Bia  ', token: 'a'.repeat(43) }) })
    const torta = guardaDeMentira({ [CONTA_STORAGE_KEY]: '{nao e json' })
    const semNome = guardaDeMentira({ [CONTA_STORAGE_KEY]: JSON.stringify({ nome: '   ', token: 'a'.repeat(43) }) })
    expect([contaLembrada(null), contaLembrada(boa), contaLembrada(torta), contaLembrada(semNome), contaLembrada(guardaDeMentira())]).toMatchInlineSnapshot(`
      [
        null,
        "Bia",
        null,
        null,
        null,
      ]
    `)
    esquecerContaLembrada(boa)
    expect(boa.dados).toEqual({})
  })
})

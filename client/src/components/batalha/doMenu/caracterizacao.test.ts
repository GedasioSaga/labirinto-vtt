// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `dadosDoMenu.ts` (Fase 3 do plano de arrumação). Prende, antes de mover código para
 * esta pasta, o que a fachada exporta em tempo de execução (nome, tipo e aridade de cada função e o valor de cada
 * constante) e o que as contas de texto puras devolvem, com e sem os campos opcionais. Mudou a lista = mudou um
 * export: o corte não pode mudar nada. As leituras mais largas (golpes, mira, área) já têm teste próprio ao lado.
 */
import { describe, expect, it } from 'vitest'
import * as M from '../dadosDoMenu'

function superficie(modulo: Record<string, unknown>): string[] {
  return Object.keys(modulo)
    .sort()
    .map((nome) => {
      const valor = modulo[nome]
      if (typeof valor === 'function') return `${nome}: function/${valor.length}`
      return `${nome}: ${typeof valor} ${JSON.stringify(valor)}`
    })
}

describe('a fachada dadosDoMenu', () => {
  it('exporta os mesmos nomes, com a mesma aridade e os mesmos valores', () => {
    expect(superficie(M)).toMatchInlineSnapshot(`
      [
        "CHAVE_DA_MAO_NUA: string "ataque"",
        "MOTIVO_SEM_PERSONAGEM: string "sem ficha ligada"",
        "RECUSA_SEM_MOTIVO: string "A regra recusou: confira a ação, o custo, a recarga e o alvo."",
        "TEXTO_DA_SAIDA: object {"critico":{"botao":"Receber o golpe","selo":"Falha crítica · ×1,5"},"cheio":{"botao":"Receber o golpe","selo":"Acertou"},"metade":{"botao":"Defender","selo":"Defendeu · metade"},"esquiva":{"botao":"Esquivar","selo":"Esquivou"},"contra":{"botao":"Contra-atacar","selo":"Contra-ataque!"},"naoReagiu":{"botao":"Não reagir","selo":"Não reagiu"},"passou":{"botao":"Passar","selo":"Passou"},"semReacao":{"botao":"Receber o golpe","selo":"Sem reação"}}",
        "alvoDaMira: function/1",
        "alvoDoSoSeNoRecorte: function/4",
        "alvoServeAoAbrir: function/2",
        "alvosDoRecorte: function/1",
        "alvosEmVoltaDoCentro: function/3",
        "alvosNaAreaDaMira: function/2",
        "alvosNaAreaPelaGrade: function/4",
        "alvosNaOrdemDaAjuda: function/1",
        "alvosNaOrdemDaMira: function/6",
        "anuncioDoEfeito: function/2",
        "areaComFrente: function/1",
        "armaPadraoNaBatalha: function/2",
        "armaPorId: function/2",
        "armasDaMochilaNoMenu: function/1",
        "armasNaBatalha: function/2",
        "caidoQueOReviverServe: function/2",
        "combateDoJogador: function/2",
        "contaDoGolpe: function/4",
        "contaDoTeste: function/1",
        "contraDoTeste: function/2",
        "curaNoAlvoDaMira: function/3",
        "danoForaDoLado: function/2",
        "danoNaTela: function/1",
        "direcaoDaAreaAoAbrir: function/2",
        "distanciaNaMira: function/1",
        "economiaEmTexto: function/1",
        "efeitoTocavel: function/1",
        "extrasNoAlvo: function/4",
        "feridosParaACura: function/2",
        "foraDoAlcanceNaMira: function/3",
        "formatarNumero: function/1",
        "golpeDeAjuda: function/1",
        "golpesDeAtaque: function/6",
        "golpesDeHabilidade: function/8",
        "golpesDeItem: function/7",
        "golpesDosItensDoJogador: function/2",
        "ladoDaCartaNaMira: function/3",
        "leituraDoCartao: function/4",
        "lerInteiro: function/2",
        "lerModificadorDaReacao: function/1",
        "lerPerfuracao: function/1",
        "marcadosAoAbrirAMira: function/2",
        "miraComGrade: function/1",
        "motivoDoAlvoNaTecnica: function/2",
        "movimentoReduzido: function/0",
        "palavraDoDano: function/1",
        "pipsDaVez: function/1",
        "posicoesDaTela: function/2",
        "quemRolaOTeste: function/2",
        "quemSaiDoAlcanceNaMira: function/3",
        "recargasNoMenu: function/3",
        "resistenciaNoAlvoDaMira: function/2",
        "saidasNaTela: function/2",
        "semFeridoDoLado: function/1",
        "soSeNoAlvoDaTela: function/3",
        "textoDaAcao: function/1",
        "textoDaCarga: function/1",
        "textoDoCusto: function/1",
        "textoDoPerfurante: function/1",
        "textoDoTempo: function/3",
        "textoDoTempoDaArma: function/3",
        "textoDoTeste: function/3",
        "vidaNaMira: function/2",
      ]
    `)
  })

  it('os textos puros dão o mesmo resultado', () => {
    expect([M.formatarNumero(1.5), M.formatarNumero(1234.567), M.textoDaAcao(null), M.textoDaAcao('bonus'), M.textoDaAcao('passiva')]).toEqual(['1,5', '1.234,57', 'Ação ?', 'Bônus', 'Passiva'])
    expect([M.textoDaCarga(0), M.textoDaCarga(2), M.lerPerfuracao(' 30 %'), M.lerPerfuracao('0'), M.lerPerfuracao('101'), M.lerPerfuracao('abc')]).toEqual([null, 'Carga 2 · próximo golpe ×2', 30, null, null, null])
    expect([M.textoDoPerfurante(100), M.textoDoPerfurante(30)]).toEqual(['direto no HP, sem gastar o Escudo', '30% direto no HP, o resto passa pelo Escudo'])
    expect([M.lerInteiro('12', 10), M.lerInteiro('', 10), M.lerInteiro('7', 10), M.lerModificadorDaReacao('+3'), M.lerModificadorDaReacao('')]).toMatchInlineSnapshot(`
      [
        10,
        null,
        7,
        3,
        0,
      ]
    `)
    expect([M.palavraDoDano('direto'), M.palavraDoDano('metade'), M.palavraDoDano('esquiva'), M.palavraDoDano('critico')]).toMatchInlineSnapshot(`
      [
        null,
        "DEFENDEU",
        "ESQUIVOU",
        "CRÍTICO",
      ]
    `)
  })

  it('a conta do golpe, com e sem os extras', () => {
    expect(M.contaDoGolpe(100, 0, false)).toEqual({ valor: 100, conta: '100' })
    expect(M.contaDoGolpe(205, 1, true)).toMatchInlineSnapshot(`
      {
        "conta": "205 × 1,5 concentração × 1,5 Surpresa = 461",
        "valor": 461,
      }
    `)
    expect(M.contaDoGolpe(100, 0, false, [{ nome: 'Peso', vezes: 1, soma: 20 }, { nome: 'Execução', vezes: 2 }])).toMatchInlineSnapshot(`
      {
        "conta": "(100 + 20 Peso) × 2 Execução = 240",
        "valor": 240,
      }
    `)
    expect(M.contaDoGolpe(100, 0, false, [])).toMatchInlineSnapshot(`
      {
        "conta": "100",
        "valor": 100,
      }
    `)
  })

  it('os textos do custo, do tempo e do dano', () => {
    expect([M.textoDoCusto({ tipo: 'nada' }), M.textoDoTempo({ tipo: 'livre' }, undefined, 'x'), M.textoDoTempo({ tipo: 'usos', vezes: 3 }, undefined, 'x'), M.textoDoTempoDaArma({ tipo: 'usos', vezes: 3 }, undefined, 'x')]).toMatchInlineSnapshot(`
      [
        null,
        null,
        "0/3 usos",
        "Restam 3 de 3",
      ]
    `)
    expect([M.danoNaTela({ tipo: 'semDano' }), M.danoNaTela({ tipo: 'naoEntende', texto: '  ' })]).toMatchInlineSnapshot(`
      [
        {
          "conta": "Sem dano",
          "semDano": true,
          "valor": null,
        },
        {
          "conta": "A ficha não diz: digite o dano",
          "semDano": false,
          "valor": null,
        },
      ]
    `)
    expect([M.danoForaDoLado({}, { lado: 'aliado' }), M.danoForaDoLado({ ladoDoDano: 'inimigos' }, { lado: 'aliado' }), M.danoForaDoLado({ ladoDoDano: 'inimigos' }, { lado: 'outro' })]).toMatchInlineSnapshot(`
      [
        null,
        "sem dano: só nos inimigos",
        null,
      ]
    `)
  })
})

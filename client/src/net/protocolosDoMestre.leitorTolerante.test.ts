/**
 * LEITOR TOLERANTE NOS PROTOCOLOS POR ASSUNTO (Fase 2 da arrumação, item 2): o que o mestre manda ao jogador (ou à janela
 * da Visão de jogador) pelos `protocoloDo*.ts`. Um campo opcional torto sai sozinho, com aviso (a rota e o nome do
 * campo, nunca o valor), e o resto da mensagem vale. Campo obrigatório torto ainda recusa aquela mensagem.
 *
 * Os testes de "hoje" (caracterização) gravam a mensagem válida: ela tem de continuar dando o mesmo.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { parseDocumentoHostMessage } from './protocoloDoDocumento'
import { parseFogoHostMessage } from './protocoloDoFogo'
import { parseJogoDeMesaHostMessage } from './protocoloDoJogoDeMesa'
import { parseObjetoHostMessage } from './protocoloDoObjeto'
import { lerVistaDoPuzzle } from './protocoloDoPuzzle'
import { parseTiroHostMessage } from './protocoloDoTiro'
import { lerMensagemDoHost } from './visaoDeTeste/protocoloDoCanal'
import { progressoInicial } from '../puzzles/motor'
import { puzzleDoModelo } from '../puzzles/padroes'
import { vistaDoPuzzle } from '../puzzles/recorte'

const CONVITE_DO_FOGO = { type: 'fogo.convite', sessao: 's', pinId: 'p', npc: 'Guarda', fala: 'Socorro', floresta: 'Mata', modo: 'solo', premio: { texto: '' }, consequencia: { texto: '' }, participantes: [{ playerId: 'ana', nome: 'Ana', ferramenta: 'bolha' }], sozinho: { permitida: 'escolha' } }
const DESFECHO_DO_FOGO = { type: 'fogo.desfecho', sessao: 's', modo: 'equipe', mesa: [{ playerId: 'ana', nome: 'Ana', ferramenta: 'bolha', pontos: 120, fogoCerto: 31_500, resultado: 'perdeu' }], seu: { passou: false, premio: { texto: 'Mapa' }, consequencia: { texto: 'A estrada fecha' } } }
const RECUSA_DO_DOCUMENTO = { type: 'documento.recusado', motivo: 'longe', noMapaId: 'doc-1', docId: 'doc-2' }
const DESFECHO_DO_OBJETO = { type: 'objeto.desfecho', sessao: 's1', propId: 'bau', desfecho: { armadilha: null, jumpscare: false, itens: [], moedas: 3, dano: 0, efeito: null, turnos: 0, documentos: ['Diário'] } }
const ESTADO_DO_TIRO = { type: 'tiro.estado', sessao: 's1', fase: 'aberta', participantes: [{ playerId: 'ana', nome: 'Ana', status: 'terminou', ultima: 'nenhuma' }] }
const ESTADO_DA_MESA = { type: 'jogoDeMesa.estado', partida: 'pt1', jogo: 'damas', versao: 3, lugar: 0, nomes: ['Bia', 'Mestre'], vez: 0, visao: { vez: 0 }, conectados: [true, false], lances: [{ caminho: ['c3', 'd4'] }], resultado: { vencedores: [1], empate: false, motivo: 'fim', pontos: [0, 12] } }
const PEDIDOS_DA_JANELA = { de: 'host', tipo: 'pedidos', sessao: 's1', geracao: 1, pedidos: [{ id: 'q1', texto: 'Abrir?', botoes: ['Sim', 'Não'], campo: { rotulo: 'Nome', maxLength: 20 }, responder: { rotulo: 'Resposta', maxLength: 30 } }] }

/** Uma vista de puzzle de verdade (a bancada da fonte), como o host a manda: passa pelo JSON. */
function vistaDaFonte(): Record<string, unknown> {
  const puzzle = puzzleDoModelo('fonte')
  return JSON.parse(JSON.stringify(vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: progressoInicial(puzzle), mochila: [] })))
}

const lerJanela = (valor: unknown) => lerMensagemDoHost(valor, 's1')

function semCampo(objeto: Record<string, unknown>, campo: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(objeto).filter(([chave]) => chave !== campo))
}

let aviso: MockInstance<typeof console.warn>
beforeEach(() => {
  aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => aviso.mockRestore())

describe('protocoloDo*: hoje (caracterização)', () => {
  it.each([
    ['fogo.convite', parseFogoHostMessage, CONVITE_DO_FOGO],
    ['fogo.desfecho', parseFogoHostMessage, DESFECHO_DO_FOGO],
    ['documento.recusado', parseDocumentoHostMessage, RECUSA_DO_DOCUMENTO],
    ['objeto.desfecho', parseObjetoHostMessage, DESFECHO_DO_OBJETO],
    ['tiro.estado', parseTiroHostMessage, ESTADO_DO_TIRO],
    ['jogoDeMesa.estado', parseJogoDeMesaHostMessage, ESTADO_DA_MESA],
    ['janela: pedidos', lerJanela, PEDIDOS_DA_JANELA],
    ['puzzle: vista', lerVistaDoPuzzle, vistaDaFonte()],
  ] as const)('%s: a mensagem válida chega igual, com os opcionais', (_rota, ler, mensagem) => {
    expect(ler(mensagem)).toEqual(mensagem)
    expect(aviso).not.toHaveBeenCalled()
  })
})

describe('protocoloDo*: opcional torto sai sozinho', () => {
  it('cada mensagem chega sem o campo torto, com aviso do nome (antes a mensagem inteira caía); obrigatório torto ainda recusa', () => {
    const vista = vistaDaFonte()
    const casos: [string, (valor: unknown) => unknown, unknown, unknown][] = [
      ['sozinho', parseFogoHostMessage, { ...CONVITE_DO_FOGO, sozinho: { permitida: 'nunca' } }, semCampo(CONVITE_DO_FOGO, 'sozinho')],
      ['premio', parseFogoHostMessage, { ...DESFECHO_DO_FOGO, seu: { ...DESFECHO_DO_FOGO.seu, premio: 'Mapa' } }, { ...DESFECHO_DO_FOGO, seu: semCampo(DESFECHO_DO_FOGO.seu, 'premio') }],
      ['docId', parseDocumentoHostMessage, { ...RECUSA_DO_DOCUMENTO, docId: 'doc com espaço' }, semCampo(RECUSA_DO_DOCUMENTO, 'docId')],
      ['documentos', parseObjetoHostMessage, { ...DESFECHO_DO_OBJETO, desfecho: { ...DESFECHO_DO_OBJETO.desfecho, documentos: 'Diário' } }, { ...DESFECHO_DO_OBJETO, desfecho: semCampo(DESFECHO_DO_OBJETO.desfecho, 'documentos') }],
      ['ultima', parseTiroHostMessage, { ...ESTADO_DO_TIRO, participantes: [{ ...ESTADO_DO_TIRO.participantes[0], ultima: 'platina' }] }, { ...ESTADO_DO_TIRO, participantes: [semCampo(ESTADO_DO_TIRO.participantes[0], 'ultima')] }],
      ['conectados', parseJogoDeMesaHostMessage, { ...ESTADO_DA_MESA, conectados: [true] }, semCampo(ESTADO_DA_MESA, 'conectados')],
      ['pontos', parseJogoDeMesaHostMessage, { ...ESTADO_DA_MESA, resultado: { ...ESTADO_DA_MESA.resultado, pontos: 'doze' } }, { ...ESTADO_DA_MESA, resultado: semCampo(ESTADO_DA_MESA.resultado, 'pontos') }],
      ['campo', lerJanela, { ...PEDIDOS_DA_JANELA, pedidos: [{ ...PEDIDOS_DA_JANELA.pedidos[0], campo: { rotulo: 'Nome' } }] }, { ...PEDIDOS_DA_JANELA, pedidos: [semCampo(PEDIDOS_DA_JANELA.pedidos[0], 'campo')] }],
      ['mistura', lerVistaDoPuzzle, { ...vista, mistura: 'torta' }, semCampo(vista, 'mistura')],
    ]
    const lidos = casos.map(([, ler, torta]) => ler(torta))
    expect(lidos).toEqual(casos.map(([, , , esperada]) => esperada))
    const avisos = aviso.mock.calls.map((chamada) => String(chamada[0]))
    expect(casos.map(([campo]) => campo).filter((campo) => !avisos.some((texto) => texto.includes(`"${campo}"`)))).toEqual([])
    expect(avisos.some((texto) => texto.includes('platina') || texto.includes('doze'))).toBe(false)

    expect([
      parseFogoHostMessage({ ...DESFECHO_DO_FOGO, modo: 'dupla' }),
      parseTiroHostMessage({ ...ESTADO_DO_TIRO, fase: 'fim' }),
      parseJogoDeMesaHostMessage({ ...ESTADO_DA_MESA, lugar: 2 }),
      lerVistaDoPuzzle({ ...vista, titulo: 7 }),
    ]).toEqual([null, null, null, null])
  })
})

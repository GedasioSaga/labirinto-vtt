import { describe, expect, it } from 'vitest'
import { parsePartesDoPersonagem } from '../../net/protocoloDoPersonagem'
import { aplicarPartesPelaBase, partesMudadas } from '../../net/edicaoDoPersonagem'
import { danoPorVezDoSelo } from '../batalha/condicoes'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { lerMecanicaParaOMotor } from '../batalha/mecanica/golpe'
import { selosDasPecas } from '../batalha/mecanica/leitura'
import { decidirProposta } from '../batalha/mecanica/proposta'
import { criarSelo } from '../batalha/selos'
import { SIMBOLO_ORDEM } from '../condicoesProprias'
import { aplicarOp } from '../nuvem/aplicar'
import { paraJson } from '../nuvem/json'
import { novoCartao, novoPersonagem, type CartaoDaFicha, type MecanicaGuardada, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { baseDaVariacao, cartaoNaFicha, condicoesDosJogadores, fichaComOCartao, montadaNaHabilidade, propostaComACondicao } from './dosJogadores'
import { PRAZO_PADRAO, type CondicaoNaHabilidade } from './modelo'
import { pedidoComACondicao } from './seloResultante'

/**
 * CONDIÇÕES PERSONALIZÁVEIS, E7 (docs/design/condicoes-personalizaveis/PLANO.md §4): os 2 testes da aba "Condições dos
 * jogadores". O pedido chega pelo caminho de verdade de cada lado (a LAN pelo fio do `personagem.editar` e o
 * `aplicarPartesPelaBase` do host; o site pela op `mecanicaProposta` do `aplicarOp`), a aba lê `condicoesDosJogadores`, e
 * Aprovar e Recusar são a regra única de `lib/batalha/mecanica/proposta.ts` (a mesma da janela da ficha). "Vale na
 * batalha" = o leitor do motor lê a técnica aprovada e o selo nasce pela função da store (`pedidoComACondicao`).
 */

const CARTAO = 'cart_punho'
const ALVO = 'token-alvo'
const QUEM_BATE = 'p-luffy'
/** A técnica comum, sem condição: o que vale antes do pedido. */
const TECNICA = { versao: 7, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, efeitos: [], dano: { base: { fixo: 20 } } }

/** A condição que o jogador criou na técnica: tira 7 de vida no começo da vez. */
const TOXINA: CondicaoNaHabilidade = {
  nome: 'Toxina do Bruno',
  cor: '#4caf50',
  simbolo: SIMBOLO_ORDEM[0],
  tipo: 'negativa',
  pecas: [{ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 7, conta: 'fixo', recurso: 'vida' }],
  prazo: PRAZO_PADRAO,
  saidas: [],
}

function comEfeitos(efeitos: readonly unknown[]): MecanicaGuardada {
  return { ...TECNICA, efeitos }
}

/** Luffy, de Bruno, com o Punho Tóxico que ainda não põe condição nenhuma. */
function luffy(): Personagem {
  const base = novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Luffy')
  const punho: CartaoDaFicha = { ...novoCartao('Punho Tóxico'), id: CARTAO, mecanica: TECNICA }
  return { ...base, id: 'pers_luffy', nomeDoJogador: 'Bruno', abas: { ...base.abas, [ABA_DAS_TECNICAS]: [punho] } }
}

function cartaoDe(personagem: Personagem): CartaoDaFicha {
  const cartao = cartaoNaFicha(personagem, CARTAO)
  if (cartao === null) throw new Error('o Punho Tóxico sumiu da ficha')
  return cartao
}

/** O que a técnica que VALE põe no alvo, na batalha: os selos do leitor do motor, nascidos pela função da store. */
function selosNaBatalha(personagem: Personagem) {
  const lida = lerMecanicaParaOMotor(cartaoDe(personagem).mecanica)
  if (lida.tipo !== 'pecas') throw new Error(`a técnica foi recusada: ${JSON.stringify(lida)}`)
  return selosDasPecas(lida.mecanica).noAlvo.map((pedido, i) => criarSelo(ALVO, pedidoComACondicao(pedido, [], QUEM_BATE), { id: `selo-${i}`, rodada: 1, tokenDaVez: null }))
}

function decidida(personagem: Personagem, aceitar: boolean): Personagem {
  return fichaComOCartao(personagem, CARTAO, (cartao) => decidirProposta(cartao, aceitar, SISTEMA_ONE_PIECE, 'tecnica').cartao)
}

describe('E7 (1): LAN, a condição criada pelo jogador chega como pedido pelo fio do personagem.editar', () => {
  it('a aba lista o pedido; Ajustar muda só a proposta; Aprovar faz valer na batalha; Recusar tira a proposta', () => {
    const base = luffy()
    const propoe = fichaComOCartao(base, CARTAO, (cartao) => ({ ...cartao, mecanicaProposta: comEfeitos([{ tipo: 'selo', nome: TOXINA.nome, duracao: 3, propria: TOXINA }]) }))
    // O caminho inteiro do Salvar do jogador: as partes, pelo fio (JSON e o parse do host), aplicadas na ficha de agora.
    const doFio = parsePartesDoPersonagem(JSON.parse(JSON.stringify(partesMudadas(base, propoe))))
    const comPedido = aplicarPartesPelaBase(base, base, doFio ?? {})

    const naAba = condicoesDosJogadores([comPedido])
    expect(naAba.aprovadas).toEqual([])
    expect(naAba.pedidos.map((pedido) => [pedido.estado, pedido.jogador, pedido.cartaoNome, pedido.personagemNome, pedido.condicao])).toEqual([['pedido', 'Bruno', 'Punho Tóxico', 'Luffy', { tipo: 'propria', propria: TOXINA }]])
    // Enquanto é pedido, a batalha segue com a técnica de antes.
    expect(selosNaBatalha(comPedido)).toEqual([])

    // Ajustar: o mestre baixa para 4. Muda só a condição dentro da proposta; a mecânica que vale fica.
    const [pedido] = naAba.pedidos
    if (pedido === undefined) throw new Error('sem pedido')
    const quatro: CondicaoNaHabilidade = { ...TOXINA, pecas: [{ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 4, conta: 'fixo', recurso: 'vida' }] }
    const ajustada = propostaComACondicao(cartaoDe(comPedido), pedido.efeito, { tipo: 'propria', propria: quatro, duracao: 3 }, [])
    if (ajustada.tipo !== 'ajustada') throw new Error(ajustada.motivo)
    expect(ajustada.cartao.mecanica).toBe(cartaoDe(comPedido).mecanica)
    const comAjuste = fichaComOCartao(comPedido, CARTAO, () => ajustada.cartao)
    expect(condicoesDosJogadores([comAjuste]).pedidos.map((cada) => cada.condicao)).toEqual([{ tipo: 'propria', propria: quatro }])

    // Aprovar: a proposta vira a mecânica, o pedido vira aprovada, e a batalha tira 4 no começo da vez.
    const aprovada = decidida(comAjuste, true)
    expect(cartaoDe(aprovada).mecanicaProposta).toBeUndefined()
    expect(condicoesDosJogadores([aprovada])).toMatchObject({ pedidos: [], aprovadas: [{ estado: 'aprovada', condicao: { tipo: 'propria', propria: quatro } }] })
    const [selo] = selosNaBatalha(aprovada)
    expect(selo?.nome).toBe(TOXINA.nome)
    expect(selo === undefined ? null : danoPorVezDoSelo(selo)).toBe(4)

    // Recusar (do pedido de antes do ajuste): a proposta sai, a técnica fica como estava, e a aba fica vazia.
    const recusada = decidida(comPedido, false)
    expect(cartaoDe(recusada)).toEqual(cartaoDe(base))
    expect(condicoesDosJogadores([recusada])).toEqual({ pedidos: [], aprovadas: [] })
  })
})

describe('E7 (2): site, a variação do jogador chega como pedido pela op mecanicaProposta', () => {
  it('a op lista o pedido "Envenenado (Punho Tóxico)"; Aprovar faz valer na batalha; a op sem valor (Recusar) tira', () => {
    const ficha = luffy()
    const caminho = ['abas', ABA_DAS_TECNICAS, CARTAO, 'mecanicaProposta']
    // A variação do Envenenado sem a saída pelo teste CD 12 (só nesta técnica).
    const proposta = comEfeitos([{ tipo: 'selo', nome: 'Envenenado', duracao: 3, ajuste: { rotulo: 'Punho Tóxico', saidas: [] } }])
    const chegou = aplicarOp(ficha, { fichaId: ficha.id, caminho, acao: 'definir', valor: paraJson(proposta) })
    if (!chegou.ok || chegou.doc === null) throw new Error(`a op foi recusada: ${JSON.stringify(chegou)}`)
    const comPedido = chegou.doc

    const { pedidos } = condicoesDosJogadores([comPedido])
    const [pedido] = pedidos
    if (pedido === undefined || pedido.condicao.tipo !== 'ajuste') throw new Error(`sem a variação: ${JSON.stringify(pedidos)}`)
    expect([pedido.jogador, pedido.cartaoNome, pedido.condicao.nomeDaBase, pedido.condicao.ajuste]).toEqual(['Bruno', 'Punho Tóxico', 'Envenenado', { rotulo: 'Punho Tóxico', saidas: [] }])
    // O cartão da aba: o nome da variação e a original sem a saída pelo teste.
    const original = baseDaVariacao(pedido.condicao.nomeDaBase, [])
    expect(original?.montada.saidas.length).toBeGreaterThan(0)
    expect(montadaNaHabilidade(pedido.condicao, original)).toMatchObject({ nome: 'Envenenado (Punho Tóxico)', saidas: [] })

    // Aprovar: a batalha põe a variação (pela base, para Contra e "Tira Envenenado"), tirando os 3 do Envenenado.
    const aprovada = decidida(comPedido, true)
    expect(condicoesDosJogadores([aprovada]).aprovadas).toHaveLength(1)
    const [selo] = selosNaBatalha(aprovada)
    expect(selo?.regras).toMatchObject({ base: 'Envenenado', variacao: 'Punho Tóxico' })
    expect(selo === undefined ? null : danoPorVezDoSelo(selo)).toBe(3)

    // Recusar pelo site: a op sem valor tira a proposta, e a aba fica vazia.
    const tirou = aplicarOp(comPedido, { fichaId: ficha.id, caminho, acao: 'definir' })
    if (!tirou.ok || tirou.doc === null) throw new Error(`a op foi recusada: ${JSON.stringify(tirou)}`)
    expect(cartaoDe(tirou.doc).mecanicaProposta).toBeUndefined()
    expect(condicoesDosJogadores([tirou.doc])).toEqual({ pedidos: [], aprovadas: [] })
  })
})

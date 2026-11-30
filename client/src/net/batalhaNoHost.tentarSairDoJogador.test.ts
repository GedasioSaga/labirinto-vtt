// @vitest-environment node
/**
 * Rework das condições, E9 (docs/design/condicoes-rework/PENDENCIAS.md, "Jogador"): o host com a store de verdade
 * (`criarBatalhaStore` sobre a mesa em memória do treino) e a jogadora pela rede, com o recorte passando pelo leitor
 * do fio (`parseBatalhaEstado`), como a página dela o recebe.
 *  (a) o "Tentar sair" do Silenciado dela chega na vez dela com o nome e a saída (paga 20 SP ou rola Espírito CD 13),
 *      e o pedido dela (`batalha.passiva`, o lembrete de sempre) faz o host tentar a mesma saída do mestre;
 *  (b) a pílula do selo na tela dela leva o tipo e as pilhas (Envenenado posto duas vezes: ×2, negativa).
 * Fichas inventadas; o d20 fixo.
 */
import { describe, expect, it } from 'vitest'
import { chaveDaSaida, ehLembreteDaSaida } from '../lib/batalha/condicoesNaVez'
import type { PonteDaBatalha, VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import type { EstadoParaJogador } from '../lib/batalha/vistaDoJogador'
import { numeroDaFicha, personagemDoArquivo, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { faixaDoJogador, textoLongoDoSelo } from '../components/batalha/dadosDaFaixa'
import { lembretesNaTela, type LembreteDaRegraNaTela } from '../components/batalha/PassivasDaBatalha'
import { criarBatalhaStore, type LojaDaBatalha } from '../stores/batalhaFabrica'
import { criarBatalhaNoHost, type ConexaoNaBatalha, type SaidaDaBatalha } from './batalhaNoHost'
import { parseBatalhaEstado, parseBatalhaPassiva, parseBatalhaResultado } from './protocoloDaBatalha'

const CENA = 'cena_tentar_sair'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

/** Age primeiro (Agilidade 60). */
const BRAGA = ficha({ id: 'pers_braga', tipo: 'jogador', nome: 'Braga', recursos: { hp: 300, sp: 60, escudo: 0 }, maximos: { hp: 300, sp: 60 }, atributos: { forca: 30, agilidade: 60 } })
/** A ficha da jogadora (Agilidade 40), com 60 SP. */
const HELENA = ficha({ id: 'pers_helena', tipo: 'jogador', nome: 'Helena', recursos: { hp: 300, sp: 60, escudo: 0 }, maximos: { hp: 300, sp: 60 }, atributos: { forca: 30, agilidade: 40, espirito: 30 } })

function ponteDa(loja: LojaDaBatalha): PonteDaBatalha {
  const s = () => loja.getState()
  return {
    cena: (sceneKey) => s().cenas[sceneKey] ?? null,
    passarVez: (sceneKey, autor, esperado) => s().passarVez(sceneKey, autor, esperado),
    desfazer: (sceneKey, linhaId, autor) => s().desfazer(sceneKey, linhaId, autor),
    registrarAjuste: () => {},
    agir: (sceneKey, autor, vez, pedido) => s().agir(sceneKey, autor, vez, pedido),
    motivoDoAgir: (sceneKey, autor, vez, pedido) => s().motivoDoAgir(sceneKey, autor, vez, pedido),
    reagir: (sceneKey, autor, pedido) => s().reagir(sceneKey, autor, pedido),
    darDano: (sceneKey, autor, tokenId, valor) => s().darDano(sceneKey, autor, tokenId, valor),
    escolherArmas: (sceneKey, autor, personagemId, armas) => s().escolherArmas(sceneKey, autor, personagemId, armas),
    zerarCarga: (sceneKey, autor, personagemId) => s().zerarCarga(sceneKey, autor, personagemId),
    passiva: (sceneKey, autor, pedido) => s().passiva(sceneKey, autor, pedido),
  }
}

function mesaDaJogadora() {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: BRAGA, lado: 'a' }, { ficha: HELENA, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  // A mesa em memória dá à cópia de cada ficha um id da vaga: o token acha-se pelo nome do personagem.
  const helena = (): Personagem => {
    const achada = mesa.personagens().find((personagem) => personagem.nome === 'Helena')
    if (achada === undefined) throw new Error('sem a Helena na mesa')
    return achada
  }
  const token = tokens.find((candidato) => candidato.characterId === helena().id)
  if (token === undefined) throw new Error('sem o token da Helena')
  const jogadora: ConexaoNaBatalha = {
    clientId: 'c-jogadora',
    playerId: 'jogadora_de_teste',
    nome: 'Jogadora',
    lugar: {
      sceneKey: CENA,
      meusTokens: new Set([token.id]),
      fichasNaTela: tokens.map((candidato) => ({ id: candidato.id, name: candidato.name })),
      meusPersonagens: new Set([helena().id]),
      personagemDaFicha: new Map([[token.id, helena().id]]),
    },
  }
  const host = criarBatalhaNoHost({ ponte: ponteDa(loja), agora: () => 1_000, paraOFio: (personagem) => personagem })
  // O que a página dela guarda: o `batalha.estado` depois do JSON e do leitor do fio.
  const recorte = (): EstadoParaJogador => {
    const saidas: SaidaDaBatalha[] = host.sync([jogadora], { sistema: mesa.sistema(), personagens: mesa.personagens(), equipes: [] })
    const msg = saidas.map((saida) => saida.msg).find((candidata) => candidata.type === 'batalha.estado')
    const lida = parseBatalhaEstado(JSON.parse(JSON.stringify(msg ?? null)))
    if (lida === null || lida.estado === null) throw new Error('o recorte não passou no leitor do fio')
    return lida.estado
  }
  const passarAVezDoMestre = (): void => {
    const turnos = loja.getState().cenas[CENA]?.turnos
    if (turnos === undefined || turnos.vez === null) throw new Error('sem vez')
    const vez: VezEsperada = { cartaId: turnos.vez, rodada: turnos.rodada }
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  const selosDela = () => (loja.getState().cenas[CENA]?.turnos.selos ?? []).filter((selo) => selo.tokenId === token.id)
  return { mesa, loja, host, jogadora, tokenDela: token.id, helena, recorte, passarAVezDoMestre, selosDela }
}

describe('E9: a jogadora tenta sair pela tela dela e vê o tipo e as pilhas', () => {
  it('o recorte leva o Tentar sair com a saída e a pílula com tipo e pilhas; o pedido dela paga 20 SP e o Silenciado sai', () => {
    const { loja, host, jogadora, tokenDela, helena, recorte, passarAVezDoMestre, selosDela, mesa } = mesaDaJogadora()
    // O mestre põe Silenciado e duas vezes Envenenado (a 2ª soma uma pilha); ainda é a vez do Braga.
    expect(loja.getState().porSelo(CENA, tokenDela, { nome: 'Silenciado', turnos: 2 })).toBe(true)
    expect(loja.getState().porSelo(CENA, tokenDela, { nome: 'Envenenado', turnos: 3 })).toBe(true)
    expect(loja.getState().porSelo(CENA, tokenDela, { nome: 'Envenenado', turnos: 3 })).toBe(true)
    const silenciado = selosDela().find((selo) => selo.nome === 'Silenciado')
    if (silenciado === undefined) throw new Error('sem o Silenciado')
    // Fora da vez dela, nada de Tentar sair.
    expect((recorte().meus?.[0]?.lembretes ?? []).some(ehLembreteDaSaida)).toBe(false)
    passarAVezDoMestre()

    // (a) Na vez dela: o lembrete do selo e a saída, a mesma que o host usa.
    const estado = recorte()
    const meu = estado.meus?.[0]
    const lembrete = (meu?.lembretes ?? []).find((candidato) => candidato.chave === chaveDaSaida(silenciado.id))
    if (meu === undefined || lembrete === undefined) throw new Error('o Tentar sair não chegou à jogadora')
    expect(meu.saidas).toEqual([{ seloId: silenciado.id, nome: 'Silenciado', saida: { tipo: 'pagar', como: 'ou', paga: 'sp', v: 20, atr: 'espirito', cd: 13 } }])
    // O que a tela dela monta (`BatalhaDoJogador`): o item diz qual selo e como sai.
    const item = lembretesNaTela(meu.lembretes, [], [], undefined, undefined, undefined, meu.saidas).find((candidato): candidato is LembreteDaRegraNaTela => 'regra' in candidato && candidato.regra === 'saida')
    expect(item?.saida?.nome).toBe('Silenciado')

    // (b) A pílula da tela dela: tipo e pilhas, pelo mesmo caminho da faixa.
    const selosNoFio = estado.cartas.find((carta) => carta.tokenId === tokenDela)?.selos ?? []
    expect(selosNoFio.find((selo) => selo.nome === 'Envenenado')).toMatchObject({ tipo: 'negativa', pilhas: 2 })
    expect(selosNoFio.find((selo) => selo.nome === 'Silenciado')).toMatchObject({ tipo: 'negativa' })
    const faixa = faixaDoJogador({ estado, fichas: mesa.tokens().map((candidato) => ({ id: candidato.id, name: candidato.name })), personagens: [helena()], sistema: SISTEMA_DO_TESTE })
    const pilula = faixa.cartas.find((carta) => carta.tokenId === tokenDela)?.selos?.find((selo) => selo.nome === 'Envenenado')
    if (pilula === undefined) throw new Error('sem a pílula do Envenenado na faixa dela')
    expect([pilula.tipo, pilula.texto.endsWith('×2')]).toEqual(['negativa', true])
    expect(textoLongoDoSelo(pilula)).toContain('Negativa · Envenenado (2 pilhas)')

    // (a) O clique dela: o pedido de lembrete de sempre, pelo leitor do fio, e o host tenta a saída (tem 60 SP: paga 20).
    const pedido = parseBatalhaPassiva({ type: 'batalha.passiva', reqId: 'r1', pedido: { tipo: 'lembrete', tokenId: lembrete.tokenId, cartaoId: lembrete.cartaoId, aplicar: true } })
    if (pedido === null) throw new Error('o pedido não passou no leitor do fio')
    expect(parseBatalhaResultado(host.passiva(jogadora, pedido).saidas[0]?.msg)).toMatchObject({ ok: true })
    expect(numeroDaFicha(helena().recursos, 'sp')).toBe(40)
    expect(selosDela().some((selo) => selo.nome === 'Silenciado')).toBe(false)
    const registro = loja.getState().cenas[CENA]?.registro ?? []
    expect(registro[registro.length - 1]?.texto).toContain('tenta sair de Silenciado: paga 20 SP; Silenciado saiu')
    // O lembrete foi respondido: some do recorte, e a saída junto.
    expect(recorte().meus?.[0]?.saidas).toBeUndefined()
  })

  // Bug da 0.6.20 (auditor do bloco 5, print AGR-01): o selo saiu na vez dela (aqui o mestre o tira; na Arena, o par
  // ligado soltou com dano) e o "Tentar sair" ficava na faixa, com o texto geral e o botão, até o fim da vez.
  it('o mestre tira o Silenciado na vez dela: o Tentar sair some do recorte dela e da faixa do mestre; o Desfazer o devolve', () => {
    const { loja, helena, recorte, passarAVezDoMestre, selosDela, tokenDela } = mesaDaJogadora()
    expect(loja.getState().porSelo(CENA, tokenDela, { nome: 'Silenciado', turnos: 2 })).toBe(true)
    passarAVezDoMestre()
    const silenciado = selosDela().find((selo) => selo.nome === 'Silenciado')
    if (silenciado === undefined) throw new Error('sem o Silenciado')
    expect((recorte().meus?.[0]?.lembretes ?? []).some(ehLembreteDaSaida)).toBe(true)

    expect(loja.getState().tirarSelo(CENA, silenciado.id)).toBe(true)
    const saidaNaFaixaDoMestre = (): boolean => {
      const turnos = loja.getState().cenas[CENA]?.turnos
      const itens = lembretesNaTela(turnos?.combate?.[helena().id]?.lembretes, [], [], undefined, undefined, turnos?.selos ?? [])
      return itens.some((item) => 'regra' in item && item.regra === 'saida')
    }
    expect([(recorte().meus?.[0]?.lembretes ?? []).some(ehLembreteDaSaida), saidaNaFaixaDoMestre()]).toEqual([false, false])

    const registro = loja.getState().cenas[CENA]?.registro ?? []
    const linha = registro[registro.length - 1]
    expect(linha?.texto).toContain('Mestre tirou')
    expect(loja.getState().desfazer(CENA, linha?.id ?? '', MESTRE)).toBe(true)
    const meu = recorte().meus?.[0]
    expect([(meu?.lembretes ?? []).some(ehLembreteDaSaida), meu?.saidas?.[0]?.nome, saidaNaFaixaDoMestre()]).toEqual([true, 'Silenciado', true])
  })
})

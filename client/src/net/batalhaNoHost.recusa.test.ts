// @vitest-environment node
/**
 * CONSERTO DAS FICHAS F1, fatia S1 (docs/planos/conserto-fichas-2026-11-08.md;
 * bugs 1 e 8 de docs/auditoria-fichas/00-bugs-do-sistema.md): o host com a
 * store de verdade (`criarBatalhaStore` sobre a mesa em memória do treino).
 * - bug 8: na vez da ficha emprestada (a tela dele mostra "sua vez"), o host
 *   aceita o Atacar;
 * - bug 1: a recusa leva o motivo ("A vez já passou", a regra da ficha dele).
 *   Unificação do combate (U2, 10/11/2026): na vez da ficha que ele opera (a
 *   emprestada, o NPC controlado) o motivo da regra sai também.
 */
import { describe, expect, it, vi } from 'vitest'
import { mapaDoAlcance } from '../lib/batalha/alcance/segmentos'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { lerInvocacao } from '../lib/batalha/invocacao'
import { ABA_DAS_TECNICAS } from '../lib/batalha/leituraDaFicha'
import type { PecaInvocacao } from '../lib/batalha/mecanica/pecas'
import { camposComTextoGerado } from '../lib/batalha/mecanica/textoGerado'
import { CACA, siegCom } from '../lib/batalha/fichasDaFatiaF.testkit'
import type { PonteDaBatalha, TelaDoPedido, VezEsperada } from '../lib/batalha/ponte'
import { cartaDaVez, combatentesIniciais } from '../lib/batalha/turnos'
import { comAs, saltoIlusorio, SISTEMA_DO_LABORATORIO, substituicao, tecnica, yumeEncantadora } from '../lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../lib/mapFactory'
import type { CartaoDaFicha, MecanicaGuardada } from '../lib/personagem'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { LIA, lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type LojaDaBatalha } from '../stores/batalhaFabrica'
import { useMapStore } from '../stores/mapStore'
import { mesaDaAventura } from '../stores/mesaDaAventura'
import type { MapData, Token, Wall } from '../types/map'
import { criarBatalhaNoHost, type ConexaoNaBatalha } from './batalhaNoHost'
import { parseBatalhaEstado, parseBatalhaResultado } from './protocoloDaBatalha'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readTextFile: vi.fn(async () => ''), writeTextFile: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false }))

const CENA = 'cena_da_batalha'

function ponteDa(loja: LojaDaBatalha): PonteDaBatalha {
  const s = () => loja.getState()
  return {
    cena: (sceneKey) => s().cenas[sceneKey] ?? null,
    passarVez: (sceneKey, autor, esperado) => s().passarVez(sceneKey, autor, esperado),
    desfazer: (sceneKey, linhaId, autor) => s().desfazer(sceneKey, linhaId, autor),
    registrarAjuste: () => {},
    agir: (sceneKey, autor, vez, pedido, tela) => s().agir(sceneKey, autor, vez, pedido, tela),
    motivoDoAgir: (sceneKey, autor, vez, pedido, tela, invocado) => s().motivoDoAgir(sceneKey, autor, vez, pedido, tela, invocado),
    reagir: (sceneKey, autor, pedido) => s().reagir(sceneKey, autor, pedido),
    darDano: (sceneKey, autor, tokenId, valor) => s().darDano(sceneKey, autor, tokenId, valor),
    escolherArmas: (sceneKey, autor, personagemId, armas) => s().escolherArmas(sceneKey, autor, personagemId, armas),
    zerarCarga: (sceneKey, autor, personagemId) => s().zerarCarga(sceneKey, autor, personagemId),
    evoluir: (sceneKey, autor, pedido) => s().evoluir(sceneKey, autor, pedido),
    motivoDoEvoluir: (sceneKey, autor, pedido) => s().motivoDoEvoluir(sceneKey, autor, pedido),
    agirComInvocado: (sceneKey, autor, vez, tokenId, pedido, tela) => s().agirComInvocado(sceneKey, vez, tokenId, pedido, autor, tela),
  }
}

/** O cartão da técnica que só tem a peça Invocação `peca`. */
function cartaoDaInvocacao(id: string, nome: string, peca: PecaInvocacao, sistema: SistemaDeRpg): CartaoDaFicha {
  const mecanica: MecanicaGuardada = { versao: 8, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, pecas: [peca] }
  return { id, nome, campos: camposComTextoGerado({}, mecanica, sistema, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

/**
 * Lia (Agilidade 70, joga primeiro), Zé (40) e Marinheiro (30). A Ana joga com
 * o Zé (a ficha DELA) e com a Lia EMPRESTADA: o token é dela, o personagem não.
 */
function mesaDaAna() {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: ze(60), lado: 'a' }, { ficha: LIA, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  // A mesa em memória dá à cópia de cada ficha um id da vaga: o token acha-se pelo nome do personagem.
  const tokenDe = (nome: string): { tokenId: string; personagemId: string } => {
    const personagem = mesa.personagens().find((candidato) => candidato.nome === nome)
    const token = tokens.find((candidato) => candidato.characterId === personagem?.id)
    if (personagem === undefined || token === undefined) throw new Error(`sem token de ${nome}`)
    return { tokenId: token.id, personagemId: personagem.id }
  }
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  const host = criarBatalhaNoHost({ ponte: ponteDa(loja), agora: () => 1_000, paraOFio: (personagem) => personagem })
  const ze_ = tokenDe('Zé')
  const doZe = ze_.tokenId
  const daLia = tokenDe('Lia').tokenId
  const doMarinheiro = tokenDe('Marinheiro').tokenId
  const ana: ConexaoNaBatalha = {
    clientId: 'c-ana',
    playerId: 'jogador_ana',
    nome: 'Ana',
    lugar: {
      sceneKey: CENA,
      meusTokens: new Set([doZe, daLia]),
      fichasNaTela: tokens.map((token) => ({ id: token.id, name: token.name })),
      meusPersonagens: new Set([ze_.personagemId]),
      personagemDaFicha: new Map([[doZe, ze_.personagemId]]),
    },
  }
  const vez = (): VezEsperada => {
    const { turnos } = loja.getState().cenas[CENA] ?? { turnos: null }
    if (turnos === null || turnos.vez === null) throw new Error('sem vez')
    return { cartaId: turnos.vez, rodada: turnos.rodada }
  }
  const tokenDaVez = () => {
    const turnos = loja.getState().cenas[CENA]?.turnos
    return turnos?.cartas.find((carta) => carta.id === turnos.vez)?.tokenId
  }
  return { mesa, loja, host, ana, vez, tokenDaVez, doZe, daLia, doMarinheiro }
}

const ataque = (tokenId: string): PedidoDeAcao => ({ tipo: 'atacar', armaId: null, alvos: [{ tokenId, dano: 10 }], surpresa: false, perfurante: false })

describe('bug 8: vez da ficha emprestada', () => {
  it('a vez é da Lia emprestada (a tela da Ana mostra "sua vez"): o host aceita o Atacar e o golpe espera a reação', () => {
    const { loja, host, ana, vez, tokenDaVez, daLia, doMarinheiro } = mesaDaAna()
    expect(tokenDaVez()).toBe(daLia)
    const resposta = host.agir(ana, { type: 'batalha.agir', reqId: 'r1', vez: vez(), pedido: ataque(doMarinheiro) })
    expect(resposta.saidas.map((saida) => saida.msg)).toEqual([{ type: 'batalha.resultado', reqId: 'r1', ok: true }])
    expect(loja.getState().cenas[CENA]?.turnos.golpes?.[0]?.atacanteTokenId).toBe(daLia)
  })

  it('F2b: na vez da Lia, a ficha dela vai primeiro na lista dos aliados (o menu inteiro na tela da Ana); na vez do Zé, sai', () => {
    const { mesa, host, ana, vez, tokenDaVez, daLia, doZe } = mesaDaAna()
    // A Lia fica fora da equipe da Ana: sem a vez dela, não seria aliada (a lista só a leva pela vez).
    const doZeNaFicha = [...ana.lugar?.meusPersonagens ?? []]
    const fichas = () => ({ sistema: mesa.sistema(), personagens: mesa.personagens(), equipes: [{ id: 'eq_ana', nome: 'Da Ana', cor: '#336699', membros: doZeNaFicha }] })
    const nomesDosAliados = (saidas: ReturnType<typeof host.sync>): string[] | null => {
      const msg = saidas.find((saida) => saida.msg.type === 'batalha.aliados')?.msg
      return msg?.type === 'batalha.aliados' ? msg.personagens.map((personagem) => personagem.nome) : null
    }
    expect(tokenDaVez()).toBe(daLia)
    expect(nomesDosAliados(host.sync([ana], fichas()))?.[0]).toBe('Lia')
    const daLiaAgora = vez()
    expect(host.passar(ana, { type: 'batalha.passar', reqId: 'p1', cartaId: daLiaAgora.cartaId, rodada: daLiaAgora.rodada }).mudou).toBe(true)
    expect(tokenDaVez()).toBe(doZe)
    expect(nomesDosAliados(host.sync([ana], fichas()))).not.toContain('Lia')
  })
})

describe('bug 1: a recusa diz por quê', () => {
  it('vez que já passou e regra da ficha dele viram motivo; na emprestada, na vez dela, a regra também sai com o motivo (U2); o reenvio repete a recusa', () => {
    const { host, ana, vez, tokenDaVez, doZe, doMarinheiro } = mesaDaAna()
    const daLia = vez()
    // Lia (emprestada) ataca; o segundo Atacar não tem Simples. Unificação do combate (U2, 10/11/2026): na vez da ficha
    // que ele opera (a emprestada, o NPC controlado) o motivo da regra sai como na ficha dele; antes saía a genérica.
    expect(host.agir(ana, { type: 'batalha.agir', reqId: 'r1', vez: daLia, pedido: ataque(doMarinheiro) }).saidas[0]?.msg).toMatchObject({ ok: true })
    const emprestada = parseBatalhaResultado(host.agir(ana, { type: 'batalha.agir', reqId: 'r2', vez: daLia, pedido: ataque(doMarinheiro) }).saidas[0]?.msg)
    expect([emprestada?.ok, typeof emprestada?.motivo, emprestada?.motivo === 'Essa ação não vale agora']).toEqual([false, 'string', false])
    expect(host.passar(ana, { type: 'batalha.passar', reqId: 'r3', cartaId: daLia.cartaId, rodada: daLia.rodada }).mudou).toBe(true)

    // O pedido com a vez velha (a da Lia) e o "Passar" repetido: "A vez já passou".
    expect(host.agir(ana, { type: 'batalha.agir', reqId: 'r4', vez: daLia, pedido: ataque(doMarinheiro) }).saidas[0]?.msg).toEqual({ type: 'batalha.resultado', reqId: 'r4', ok: false, motivo: 'A vez já passou' })
    expect(host.passar(ana, { type: 'batalha.passar', reqId: 'r5', cartaId: daLia.cartaId, rodada: daLia.rodada }).saidas[0]?.msg).toEqual({ type: 'batalha.resultado', reqId: 'r5', ok: false, motivo: 'A vez já passou' })

    // Zé (ficha DELA) ataca duas vezes: a segunda volta com o motivo da regra, o mesmo do menu dele.
    expect(tokenDaVez()).toBe(doZe)
    expect(host.agir(ana, { type: 'batalha.agir', reqId: 'r6', vez: vez(), pedido: ataque(doMarinheiro) }).saidas[0]?.msg).toMatchObject({ ok: true })
    const daRegra = host.agir(ana, { type: 'batalha.agir', reqId: 'r7', vez: vez(), pedido: ataque(doMarinheiro) }).saidas[0]?.msg
    const lida = parseBatalhaResultado(daRegra)
    expect(lida?.ok).toBe(false)
    expect(lida?.motivo).toEqual(expect.any(String))
    expect(lida?.motivo).not.toBe('Essa ação não vale agora')
    // O reenvio do mesmo reqId devolve a mesma recusa, sem agir de novo.
    expect(host.agir(ana, { type: 'batalha.agir', reqId: 'r7', vez: vez(), pedido: ataque(doMarinheiro) }).saidas[0]?.msg).toEqual(daRegra)
  })
})

describe('o golpe que leva quem usa, medido com a tela dela (28/12/2026)', () => {
  const GRADE = 50
  const ponto = (col: number, row: number) => ({ x: (col + 0.5) * GRADE, y: (row + 0.5) * GRADE })
  const [DELA, DO_ALIADO, ALVO] = [ponto(2, 2), ponto(5, 2), { col: 4, row: 2 }]
  const paredeEm = (col: number): Wall => ({ id: 'segredo-parede', x1: col * GRADE, y1: 0, x2: col * GRADE, y2: 10 * GRADE, blocksLight: true, blocksMove: true, door: null })
  const vulto = (p: { x: number; y: number }): Token => ({ id: 'segredo-npc', characterId: null, name: 'segredo-npc', ...p, size: 1, image: null })
  const passoPeloChao = (dono: Parameters<typeof saltoIlusorio>[0]): CartaoDaFicha =>
    tecnica('Passo', dono, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'quadrado', lado: 1, centro: 'ponto' }, alcance: 4 }, teste: { tipo: 'naoErra' }, dano: undefined, efeitos: [{ tipo: 'mover', quem: 'quemUsa', rumo: 'perto', casas: 4, ate: 'casa', pelo: 'chao' }] }))
  /** Não leva ninguém a lugar nenhum: só mede o alcance até o aliado. */
  const tiroNoAliado = (dono: Parameters<typeof saltoIlusorio>[0]): CartaoDaFicha =>
    tecnica('Tiro', dono, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' }, alcance: 4 }, teste: { tipo: 'naoErra' }, dano: undefined, efeitos: [] }))
  const GOLPES = { salto: saltoIlusorio, passo: passoPeloChao, troca: substituicao, tiro: tiroNoAliado }

  /** Quem usa o golpe: a Yume, ou a cópia que ela pôs no mapa e comanda (também a que está fora da tela dela). */
  type QuemUsa = 'a Yume' | 'o invocado' | 'o invocado fora da tela'

  /** `quem` usa `golpe` com `oculto` no mapa do mestre; `aVista`: a tela dela também o tem. O que ela recebe, onde `quem` fica e o que mudou na luta. */
  const usa = (golpe: keyof typeof GOLPES, oculto: Partial<Pick<MapData, 'walls' | 'tokens'>>, aVista = false, quem: QuemUsa = 'a Yume') => {
    const base = yumeEncantadora.ficha
    const carta = GOLPES[golpe](base)
    const espelho = cartaoDaInvocacao('tec_espelho', 'Espelho', { tipo: 'invocacao', nome: 'Reflexo', vida: 60, dano: 0, casas: 2, max: 1, concentracao: 0, ultra: false, carga: 3, comanda: 'dono', molde: { copia: true }, tecnicas: [carta.id] }, SISTEMA_DO_LABORATORIO)
    const emMemoria = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: comAs(base, [carta, espelho]), lado: 'a' }, { ficha: LIA, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), undefined, true)
    const { posicaoDoToken, deslocarToken, voltarEmpurrao, soNaTelaDela } = mesaDaAventura
    const loja = criarBatalhaStore({ ...emMemoria, posicaoDoToken, deslocarToken, voltarEmpurrao, soNaTelaDela, mapaDoAlcance: mesaDaAventura.mapaDoAlcance }, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = emMemoria.tokens()
    const [dela, doAliado] = [tokens.find((token) => token.name === base.nome), tokens.find((token) => token.name === 'Lia')]
    const yume = emMemoria.personagens().find((personagem) => personagem.id === dela?.characterId)
    if (dela === undefined || doAliado === undefined || yume === undefined) throw new Error('sem a Yume ou a Lia')
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, emMemoria.personagens(), emMemoria.sistema(), new Set(tokens.map(({ id }) => id))), regras: null, desempate: 'd20' })
    const cena = () => {
      const atual = loja.getState().cenas[CENA]
      if (atual === undefined) throw new Error('sem a cena')
      return atual
    }
    for (let passe = 0; passe < 3 && cartaDaVez(cena().turnos)?.tokenId !== dela.id; passe += 1) loja.getState().passarVez(CENA)
    /** Ela põe a cópia no mapa e passa a vez, que vai para a carta do bando dela. */
    const porOInvocado = (): string => {
      const opcao = lerInvocacao(espelho, { personagem: yume, sistema: SISTEMA_DO_LABORATORIO, carga: 0 })?.opcoes[0]
      if (opcao === undefined) throw new Error('a peça não leu')
      loja.getState().invocar(CENA, { tipo: 'mestre' }, { tipo: 'invocar', tokenId: dela.id, cartaoId: espelho.id, opcao: opcao.chave, custo: null, acao: 'simples' })
      const pendente = cena().turnos.invocacoes?.[0]
      const colocado = pendente === undefined ? null : loja.getState().colocarInvocado(CENA, pendente.id, { x: 25, y: 25 })
      if (colocado === null) throw new Error('a cópia não nasceu')
      loja.getState().passarVez(CENA)
      return colocado
    }
    const invocado = quem === 'a Yume' ? undefined : porOInvocado()
    const quemUsa = invocado ?? dela.id
    const lugares = new Map([[quemUsa, DELA], [doAliado.id, DO_ALIADO]])
    const semNada: MapData = { ...createEmptyMap(CENA, 'Luta', 12, 10, GRADE), tokens: emMemoria.tokens().map(({ id, characterId, name }) => ({ id, characterId, name, image: null, ...(lugares.get(id) ?? ponto(10, 8)), size: 1 })) }
    const doMestre: MapData = { ...semNada, walls: oculto.walls ?? [], tokens: [...(oculto.tokens ?? []), ...semNada.tokens] }
    useMapStore.setState({ map: doMestre })
    const doRecorte = aVista ? doMestre : semNada
    const naTela: MapData = quem === 'o invocado fora da tela' ? { ...doRecorte, tokens: doRecorte.tokens.filter(({ id }) => id !== quemUsa) } : doRecorte
    const idsNaTela = new Set(naTela.tokens.map(({ id }) => id))
    const tela: TelaDoPedido = { mapaDoAlcance: (tokenId) => (idsNaTela.has(tokenId) ? mapaDoAlcance(naTela, 0) : null), fichas: idsNaTela }
    const antes = cena()
    const { vez, rodada } = antes.turnos
    if (vez === null) throw new Error('sem vez')
    const host = criarBatalhaNoHost({ ponte: ponteDa(loja), agora: () => 1_000, paraOFio: (personagem) => personagem })
    const ana: ConexaoNaBatalha = {
      clientId: 'c-ana',
      playerId: 'jogador_ana',
      nome: 'Ana',
      lugar: { sceneKey: CENA, meusTokens: new Set([dela.id]), fichasNaTela: naTela.tokens.map(({ id, name }) => ({ id, name })), meusPersonagens: new Set([yume.id]), personagemDaFicha: new Map([[dela.id, yume.id]]), tela },
    }
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: carta.id, armaId: null, alvos: golpe === 'troca' || golpe === 'tiro' ? [{ tokenId: doAliado.id, dano: null }] : [], surpresa: false, perfurante: false, custo: null, acao: null, ...(golpe === 'troca' || golpe === 'tiro' ? {} : { ponto: ALVO }), ...(aVista && golpe !== 'tiro' ? { foraDoAlcance: true } : {}) }
    const { saidas } = host.agir(ana, { type: 'batalha.agir', reqId: 'r1', vez: { cartaId: vez, rodada }, pedido, ...(invocado === undefined ? {} : { invocado }) })
    const onde = useMapStore.getState().map.tokens.find(({ id }) => id === quemUsa)
    return { saidas, casa: onde === undefined ? null : Math.floor(onde.x / GRADE), nadaMudou: cena() === antes }
  }

  it('o que ela não vê e não a deixaria sair do lugar (nem o invocado que ela comanda) devolve o golpe inteiro, com uma frase só; à vista, o golpe sai e gasta, como sempre', () => {
    const debaixoDela = { tokens: [vulto(DELA)] }
    const noAlvo = { tokens: [vulto(ponto(ALVO.col, ALVO.row))] }
    const casos: [keyof typeof GOLPES, string, Parameters<typeof usa>[1]][] = [
      ['salto', 'parede', { walls: [paredeEm(3)] }],
      ['salto', 'ficha', noAlvo],
      ['passo', 'parede', { walls: [paredeEm(3)] }],
      ['passo', 'ficha', { tokens: [vulto(ponto(3, 2))] }],
      ['troca', 'parede', { walls: [paredeEm(3)] }],
      ['troca', 'ficha na casa dela', debaixoDela],
    ]
    for (const quem of ['a Yume', 'o invocado', 'o invocado fora da tela'] as const) {
      for (const [golpe, oque, oculto] of casos) {
        const caso = `${quem}: ${golpe}, ${oque}`
        const { saidas, casa, nadaMudou } = usa(golpe, oculto, false, quem)
        expect.soft(saidas.map(({ msg }) => msg), caso).toEqual([{ type: 'batalha.resultado', reqId: 'r1', ok: false, motivo: 'Não dá para chegar lá agora. Nada foi gasto.' }])
        expect.soft([casa, nadaMudou], `${caso}: nada gasto nem escrito`).toEqual([2, true])
        expect.soft(JSON.stringify(saidas), `${caso}: a isca`).not.toMatch(/segredo|parede/i)
        const visto = usa(golpe, oculto, true, quem)
        expect.soft([visto.saidas[0]?.msg, visto.casa, visto.nadaMudou], `${caso}: à vista`).toEqual([expect.objectContaining({ ok: true }), 2, false])
      }
    }
    // Livre: chega. Pelo chão, o que ela não vê mais adiante para a ficha antes, e o golpe vale.
    expect.soft([usa('salto', {}).casa, usa('passo', {}).casa, usa('troca', {}).casa], 'livre').toEqual([4, 4, 5])
    expect.soft(usa('salto', {}, false, 'o invocado').casa, 'livre, o invocado').toBe(4)
    const parteDoCaminho = usa('passo', { walls: [paredeEm(4)] })
    expect.soft([parteDoCaminho.saidas[0]?.msg, parteDoCaminho.casa], 'anda parte').toEqual([expect.objectContaining({ ok: true }), 3])
  })

  it('o alcance do invocado que ela comanda é o do mapa dela: a parede que ela não vê não recusa o golpe, e a que ela vê recusa', () => {
    const comParede = { walls: [paredeEm(4)] }
    for (const quem of ['a Yume', 'o invocado', 'o invocado fora da tela'] as const) {
      const { saidas, nadaMudou } = usa('tiro', comParede, false, quem)
      expect.soft([saidas.map(({ msg }) => msg), nadaMudou], quem).toEqual([[{ type: 'batalha.resultado', reqId: 'r1', ok: true }], false])
      expect.soft(JSON.stringify(saidas), `${quem}: a isca`).not.toMatch(/segredo|parede/i)
      const visto = usa('tiro', comParede, true, quem)
      expect.soft([visto.saidas[0]?.msg, visto.nadaMudou], `${quem}: à vista`).toEqual([expect.objectContaining({ ok: false }), true])
    }
  })
})

describe('F2 (revisão da fatia F): o Evoluir recusado diz por quê', () => {
  it('o Siegfried (jogador) sem a Melodia ligada no +20 pede o Evoluir da CAÇA: a recusa traz a regra', () => {
    const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: siegCom(), lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]))
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const sieg = mesa.personagens().find((candidato) => candidato.nome === 'Siegfried')
    const doSieg = tokens.find((token) => token.characterId === sieg?.id)?.id
    if (sieg === undefined || doSieg === undefined) throw new Error('sem o Siegfried')
    // A vez anda até a carta do Siegfried (o mestre passa a do Marinheiro, se vier antes).
    for (let i = 0; i < 3; i += 1) {
      const turnos = loja.getState().cenas[CENA]?.turnos
      const daVez = turnos?.cartas.find((carta) => carta.id === turnos.vez)
      if (turnos === undefined || daVez === undefined || daVez.tokenId === doSieg) break
      loja.getState().passarVez(CENA, { tipo: 'mestre' }, { cartaId: daVez.id, rodada: turnos.rodada })
    }
    const host = criarBatalhaNoHost({ ponte: ponteDa(loja), agora: () => 1_000, paraOFio: (personagem) => personagem })
    const bia: ConexaoNaBatalha = {
      clientId: 'c-bia',
      playerId: 'jogador_bia',
      nome: 'Bia',
      lugar: { sceneKey: CENA, meusTokens: new Set([doSieg]), fichasNaTela: tokens.map((token) => ({ id: token.id, name: token.name })), meusPersonagens: new Set([sieg.id]), personagemDaFicha: new Map([[doSieg, sieg.id]]) },
    }
    const resposta = host.evoluir(bia, { type: 'batalha.evoluir', reqId: 'e1', pedido: { tipo: 'evoluir', tokenId: doSieg, cartaoId: CACA.id, custo: 50 } })
    expect(resposta.saidas.map((saida) => saida.msg)).toEqual([{ type: 'batalha.resultado', reqId: 'e1', ok: false, motivo: 'Para evoluir, a Melodia tem de estar ligada na opção do +20 de dano' }])
  })
})

describe('L2 (G1): o jogador dono comanda o invocado da peça "o dono comanda" pela tela dele', () => {
  it('na vez do bando: outro jogador é recusado; o dono golpeia com o Lobo e passa a vez; o recorte e os aliados dele levam o comando', () => {
    const peca: PecaInvocacao = { tipo: 'invocacao', nome: 'Lobo', vida: 60, dano: 12, casas: 1, max: 1, concentracao: 0, ultra: false, carga: 3, comanda: 'dono' }
    const lobos = cartaoDaInvocacao('tec_lobos_do_ze', 'Lobos', peca, SISTEMA_DO_TESTE)
    const doZeComLobos = ze(60)
    const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: { ...doZeComLobos, abas: { ...doZeComLobos.abas, [ABA_DAS_TECNICAS]: [lobos] } }, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), undefined, true)
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const turnos = () => {
      const cena = loja.getState().cenas[CENA]
      if (cena === undefined) throw new Error('sem a cena')
      return cena.turnos
    }
    const zeNaMesa = mesa.personagens().find((personagem) => personagem.nome === 'Zé')
    const doZe = tokens.find((token) => token.characterId === zeNaMesa?.id)?.id
    const doMarinheiro = tokens.find((token) => token.name === 'Marinheiro')?.id
    if (zeNaMesa === undefined || doZe === undefined || doMarinheiro === undefined) throw new Error('sem o Zé ou o Marinheiro')
    for (let passe = 0; passe < 4 && cartaDaVez(turnos())?.tokenId !== doZe; passe += 1) loja.getState().passarVez(CENA)
    const opcao = lerInvocacao(lobos, { personagem: zeNaMesa, sistema: SISTEMA_DO_TESTE, carga: 0 })?.opcoes[0]
    if (opcao === undefined) throw new Error('a peça não leu')
    expect(loja.getState().invocar(CENA, { tipo: 'mestre' }, { tipo: 'invocar', tokenId: doZe, cartaoId: lobos.id, opcao: opcao.chave, custo: null, acao: 'simples' })).toBe(true)
    const pendente = turnos().invocacoes?.[0]
    if (pendente === undefined) throw new Error('sem a pendência')
    const doLobo = loja.getState().colocarInvocado(CENA, pendente.id, { x: 25, y: 25 })
    const lobo = (turnos().invocados ?? [])[0]
    const golpeDoLobo = mesa.personagens().find((personagem) => personagem.id === lobo?.personagemId)?.abas[ABA_DAS_TECNICAS]?.[0]
    if (doLobo === null || lobo === undefined || golpeDoLobo === undefined) throw new Error('o Lobo não nasceu')
    // A vez sai do Zé para a carta do bando dele (logo depois do dono).
    loja.getState().passarVez(CENA)
    const doBando = cartaDaVez(turnos())
    if (doBando === null || doBando.bando === undefined) throw new Error('a vez não é do bando')
    const vezDoBando: VezEsperada = { cartaId: doBando.id, rodada: turnos().rodada }
    const naTela = mesa.tokens().map((token) => ({ id: token.id, name: token.name }))
    const host = criarBatalhaNoHost({ ponte: ponteDa(loja), agora: () => 1_000, paraOFio: (personagem) => personagem })
    const ana: ConexaoNaBatalha = { clientId: 'c-ana', playerId: 'jogador_ana', nome: 'Ana', lugar: { sceneKey: CENA, meusTokens: new Set([doZe]), fichasNaTela: naTela, meusPersonagens: new Set([zeNaMesa.id]), personagemDaFicha: new Map([[doZe, zeNaMesa.id]]) } }
    const bia: ConexaoNaBatalha = { clientId: 'c-bia', playerId: 'jogador_bia', nome: 'Bia', lugar: { sceneKey: CENA, meusTokens: new Set(), fichasNaTela: naTela, meusPersonagens: new Set(), personagemDaFicha: new Map() } }
    const golpe: PedidoDeAcao = { tipo: 'habilidade', cartaoId: golpeDoLobo.id, armaId: null, alvos: [{ tokenId: doMarinheiro, dano: 12 }], surpresa: false, perfurante: false, custo: null, acao: null }

    // O recorte da Ana diz que ela comanda o bando (a economia do Lobo) e a ficha do Lobo vai com os aliados; a da Bia, não.
    const fichas = () => ({ sistema: mesa.sistema(), personagens: mesa.personagens(), equipes: undefined })
    const daAna = host.sync([ana], fichas())
    const estadoDaAna = daAna.find((saida) => saida.msg.type === 'batalha.estado')?.msg
    const comando = estadoDaAna?.type === 'batalha.estado' ? estadoDaAna.estado?.comando : undefined
    expect(comando).toMatchObject({ cartaId: doBando.id, membros: [{ tokenId: doLobo, personagemId: lobo.personagemId }] })
    const aliadosDaAna = daAna.find((saida) => saida.msg.type === 'batalha.aliados')?.msg
    expect(aliadosDaAna?.type === 'batalha.aliados' ? aliadosDaAna.personagens.map((personagem) => personagem.id) : []).toContain(lobo.personagemId)
    // O recorte passa pelo parser do jogador com o comando inteiro.
    expect(parseBatalhaEstado(JSON.parse(JSON.stringify(estadoDaAna)))?.estado?.comando).toEqual(comando)
    const estadoDaBia = host.sync([bia], fichas()).find((saida) => saida.msg.type === 'batalha.estado')?.msg
    expect(estadoDaBia?.type === 'batalha.estado' ? estadoDaBia.estado?.comando : 'sem estado').toBeUndefined()

    // A Bia não é dona do Zé: o golpe do Lobo e o Passar do bando dela são recusados.
    expect(parseBatalhaResultado(host.agir(bia, { type: 'batalha.agir', reqId: 'b1', vez: vezDoBando, pedido: golpe, invocado: doLobo }).saidas[0]?.msg)?.ok).toBe(false)
    expect(host.passar(bia, { type: 'batalha.passar', reqId: 'b2', cartaId: vezDoBando.cartaId, rodada: vezDoBando.rodada }).mudou).toBe(false)
    expect(turnos().golpes ?? []).toEqual([])
    // A Ana é: o Lobo golpeia o Marinheiro (o golpe espera a reação dele) e ela passa a vez do bando.
    expect(host.agir(ana, { type: 'batalha.agir', reqId: 'a1', vez: vezDoBando, pedido: golpe, invocado: doLobo }).saidas[0]?.msg).toMatchObject({ ok: true })
    expect(turnos().golpes?.[0]?.atacanteTokenId).toBe(doLobo)
    expect(host.passar(ana, { type: 'batalha.passar', reqId: 'a2', cartaId: vezDoBando.cartaId, rodada: vezDoBando.rodada }).mudou).toBe(true)
    expect(turnos().vez).not.toBe(vezDoBando.cartaId)
  })
})

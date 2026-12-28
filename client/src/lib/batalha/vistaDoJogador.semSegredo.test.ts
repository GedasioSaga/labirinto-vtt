// @vitest-environment node
/**
 * 0.6.39, A BATALHA NÃO ENTREGA SEGREDO (docs/planos/consertos-0.6.39/VAZAMENTOS.md, 1, 4 e 5): o recorte One Piece que
 * o jogador recebe não leva o nome de trabalho do NPC no registro, não diz quem o provocou se a tela dele não mostra, e
 * não desfaz o disfarce de um colega (retrato, forma, equipe). O registro do mestre fica como sempre.
 */
import { describe, expect, it } from 'vitest'
import type { AjudaPendente, InvocadoNaBatalha, PedidoDeAcao, SeloDaBatalha } from './combate'
import type { Equipe } from './equipes'
import { motivoDoAlvoProibido, motivoDoReviver } from './doGolpe/motivos'
import { registroParaJogador, type LinhaDoRegistro, type Reversao } from './registro'
import { combatentesIniciais, turnosVazios, type AutorDaAcao, type TurnosDaCena } from './turnos'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'
import { ALGUEM_FORA_DA_VISTA, trocaDeNomes } from './nomesParaOJogador'
import { traduzirCondicao } from '../condicoes/traducao'
import { bastiaoProvocador, PROVOCADO, rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import { novoCartao, personagemDoArquivo, type Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../treino/mesaEmMemoria'
import { recursoDeVida, recursoDoEscudo } from '../vidaDaFicha'
import { lerEstadoParaJogador } from '../../net/batalha/estadoDaBatalhaNoFio'
import { criarBatalhaStore } from '../../stores/batalhaFabrica'

const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const CENA = 'cena_do_segredo'
const DE_TRABALHO = 'Capataz traidor'

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

const soco = { id: 'tec_soco', nome: 'Soco', campos: { acao: 'Simples', custo: '-', tempo: '-', dano: '10' } }
const CAPATAZ = ficha({ id: 'pers_capataz', tipo: 'npc', nome: DE_TRABALHO, recursos: { hp: 300, sp: 50 }, maximos: { hp: 300, sp: 60 }, atributos: { forca: 60, agilidade: 70 }, abas: { habilidades: [soco] } })
const LIA = ficha({ id: 'pers_lia', tipo: 'jogador', nome: 'Lia', recursos: { hp: 300, sp: 50 }, maximos: { hp: 300, sp: 60 }, atributos: { forca: 20, agilidade: 20 } })

/** O capataz bate na Lia pela store do app; `nomeDoCapataz` = o nome que a tela da Lia tem para ele (ausente = fora da vista). */
function golpeDoCapataz(nomeDoCapataz: string) {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: CAPATAZ, lado: 'a' }, { ficha: LIA, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const turnos = loja.getState().cenas[CENA]?.turnos
  const capataz = turnos?.cartas.find((carta) => carta.nome === DE_TRABALHO)
  const lia = turnos?.cartas.find((carta) => carta.nome === 'Lia')
  if (turnos === undefined || turnos.vez === null || capataz === undefined || lia === undefined || lia.personagemId === null) throw new Error('a batalha não ligou com os dois')
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: 'tec_soco', armaId: null, alvos: [{ tokenId: lia.tokenId, dano: 10 }], surpresa: true, perfurante: false, custo: null, acao: null }
  expect(loja.getState().agir(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada }, pedido)).toBe(true)
  const cena = loja.getState().cenas[CENA]
  if (cena === undefined) throw new Error('sem cena')
  const ctx: ContextoDoJogador = {
    playerId: 'jog_lia',
    meusTokens: new Set([lia.tokenId]),
    tokensNoRecorte: new Map([[capataz.tokenId, nomeDoCapataz], [lia.tokenId, 'Lia']]),
    meusPersonagens: new Set([lia.personagemId]),
    aliados: new Set(),
    equipes: undefined,
    personagens: mesa.personagens(),
    sistema: mesa.sistema(),
  }
  return { cena, ctx }
}

describe('vazamento 1: o nome de trabalho no registro', () => {
  it('o golpe do NPC chega com o nome da tela do jogador; o registro do mestre segue com o de trabalho', () => {
    const { cena, ctx } = golpeDoCapataz('Capataz')
    const doMestre = cena.registro.find((linha) => linha.texto.includes('Soco'))
    expect(doMestre?.texto).toContain(DE_TRABALHO)
    const recorte = vistaParaJogador(cena, ctx)
    const doJogador = recorte.registro.find((linha) => linha.id === doMestre?.id)
    expect(doJogador?.texto).toBe(doMestre?.texto.replaceAll(DE_TRABALHO, 'Capataz'))
    expect(JSON.stringify(recorte)).not.toContain('traidor')
  })

  it('ficha sem nome na tela vira "Alguém"; nenhum nome escondido = o texto sai igual', () => {
    const semNome = golpeDoCapataz('')
    const linhas = vistaParaJogador(semNome.cena, semNome.ctx).registro
    expect(JSON.stringify(linhas)).not.toContain('Capataz')
    expect(linhas.some((linha) => linha.texto.startsWith('Alguém '))).toBe(true)
    const aberto = golpeDoCapataz(DE_TRABALHO)
    expect(vistaParaJogador(aberto.cena, aberto.ctx).registro.map((linha) => linha.texto)).toEqual(aberto.cena.registro.map((linha) => linha.texto))
  })

  it('a linha pronta que não diz de quem é (o aviso ao cair) não leva o nome de quem a tela dele não tem', () => {
    const { cena, ctx } = golpeDoCapataz('Capataz')
    const pronta: LinhaDoRegistro = { id: 'linha_pronta', seq: 99, quando: 0, rodada: 1, autor: MESTRE, tipo: 'acao', texto: `${DE_TRABALHO}: pode voltar uma vez`, envolve: { tokenIds: [], personagemIds: [] }, reversao: { tipo: 'composta', partes: [] } }
    const lia = [...ctx.tokensNoRecorte].filter(([, nome]) => nome === 'Lia')
    const recorte = vistaParaJogador({ ...cena, registro: [...cena.registro, pronta] }, { ...ctx, tokensNoRecorte: new Map(lia) })
    expect(recorte.registro.map((linha) => linha.texto)).toContain('Alguém fora da vista: pode voltar uma vez')
    expect(JSON.stringify(recorte)).not.toContain('traidor')
  })

  it('o pedido de ajuda a um NPC também: a frase, o nome e o motivo', () => {
    const { cena, ctx } = golpeDoCapataz('Capataz')
    const [capataz, lia] = ['Capataz', 'Lia'].map((nome) => [...ctx.tokensNoRecorte].find(([, naTela]) => naTela === nome)?.[0] ?? '')
    const ajuda: AjudaPendente = {
      id: 'ajuda_1', acao: { tipo: 'agir', vez: null, pedido: { tipo: 'habilidade', cartaoId: 'tec_soco', armaId: null, alvos: [], surpresa: false, perfurante: false, custo: null, acao: null } },
      deTokenId: lia, dePersonagemId: [...ctx.meusPersonagens][0] ?? '', paraTokenId: capataz, paraPersonagemId: null, requisitoId: 'req_1', frase: `Lia pede 30 SP a ${DE_TRABALHO}`, criadoEm: 0, venceEm: null,
      autor: MESTRE, vez: { cartaId: null, rodada: 1 }, nomeDe: 'Lia', nomePara: DE_TRABALHO, tecnica: 'Soco', estado: 'recusado', motivo: `${DE_TRABALHO} recusou`,
    }
    const recorte = vistaParaJogador({ ...cena, turnos: { ...cena.turnos, pedidosDeAjuda: [ajuda] } }, ctx)
    expect(recorte.meus?.[0]?.ajudas?.[0]).toMatchObject({ frase: 'Lia pede 30 SP a Capataz', nomePara: 'Capataz', motivo: 'Capataz recusou' })
  })

  it('a recusa do reviver que volta ao jogador não diz o nome de trabalho; a do mestre diz', () => {
    const { cena, ctx } = golpeDoCapataz('Capataz')
    const capataz = cena.turnos.cartas.find((carta) => carta.nome === DE_TRABALHO)
    const lia = cena.turnos.cartas.find((carta) => carta.nome === 'Lia')
    if (capataz === undefined || lia === undefined) throw new Error('sem as duas cartas')
    const motivoPara = (autor: AutorDaAcao) =>
      motivoDoReviver({ turnos: cena.turnos, carta: lia, personagem: LIA, sistema: ctx.sistema, regras: null, autor, personagens: ctx.personagens, personagemDoToken: (tokenId) => cena.turnos.cartas.find((carta) => carta.tokenId === tokenId)?.personagemId }, { nome: 'Reerguer', reviver: { porcento: 50 } }, [{ tokenId: capataz.tokenId, dano: null }])
    expect(motivoPara(MESTRE)).toContain(`${DE_TRABALHO} está de pé`)
    expect(motivoPara({ tipo: 'jogador', playerId: 'jog_lia', nome: 'Ana' })).toContain('O alvo está de pé')
  })
})

describe('a troca de nomes no texto pronto', () => {
  const naTela = new Map([['tok_a', 'Guarda'], ['tok_b', 'Homem de capuz'], ['tok_c', 'Lia']])
  const troca = trocaDeNomes([{ tokenId: 'tok_a', nome: 'Guarda' }, { tokenId: 'tok_b', nome: 'Guarda Real' }, { tokenId: 'tok_c', nome: 'Lia' }, { tokenId: 'tok_d', nome: 'Kuro (líder)' }, { tokenId: 'tok_e', nome: '50' }], naTela)

  it('troca o nome inteiro, sem mexer em nome parecido, palavra maior nem número', () => {
    expect(troca('Guarda Real acertou Guarda: 50 de dano (Guardanapo)', ['tok_a', 'tok_b'])).toBe('Homem de capuz acertou Guarda: 50 de dano (Guardanapo)')
    expect(troca('Lia mirou Kuro (líder)', ['tok_c'])).toBe(`Lia mirou ${ALGUEM_FORA_DA_VISTA}`)
  })

  it('o pedaço do nome no fim do texto cortado também sai', () => {
    expect(troca('Lia acertou Guarda, Guarda Re…', [])).toBe('Lia acertou Guarda,…')
    expect(troca('Lia acertou Guarda, Kuro (l…', [])).toBe('Lia acertou Guarda,…')
  })
})

// ---- 4 e 5: duas jogadoras (Rosa, de quem olha, e Yume) e o Bastião, NPC

const ROSA = 'p_rosa'
const YUME = 'p_yume'
const BASTIAO = 'p_bastiao'
const RETRATO_DA_YUME = `midia:${'a'.repeat(64)}.png`
const FORMA = { ...novoCartao('Yume Alada'), id: 'forma_yume' }
const personagens: Personagem[] = [
  { ...rosa.ficha, id: ROSA, tipo: 'jogador' },
  { ...yume.ficha, id: YUME, tipo: 'jogador', retrato: RETRATO_DA_YUME, cartoesAtivos: [FORMA.id], abas: { ...yume.ficha.abas, transformacoes: [FORMA] } },
  { ...bastiaoProvocador.ficha, id: BASTIAO, tipo: 'npc' },
]
const equipes: Equipe[] = [{ id: 'eq_a', nome: 'Bando do Chapéu', cor: '#3f7fbf', membros: [ROSA, YUME] }]
const cartas = [
  { id: 'carta_rosa', tokenId: 'tok_rosa', personagemId: ROSA, nome: 'Rosa' },
  { id: 'carta_yume', tokenId: 'tok_yume', personagemId: YUME, nome: 'Yume' },
  { id: 'carta_bastiao', tokenId: 'tok_bastiao', personagemId: BASTIAO, nome: 'Bastião' },
]

/** O selo que o Bastião pôs na Rosa, como o host o guarda. */
const provocada = traduzirCondicao({ id: 'cond_provocado', nome: PROVOCADO.nome, tipo: PROVOCADO.tipo, pecas: PROVOCADO.pecas, prazo: PROVOCADO.prazo, saidas: PROVOCADO.saidas }, { quemPos: { personagemId: BASTIAO } })
const SELO_DA_ROSA: SeloDaBatalha = { id: 'selo_provocado', tokenId: 'tok_rosa', nome: provocada.nome, turnos: 2, total: 2, ...(provocada.regras === undefined ? {} : { regras: provocada.regras }), ...(provocada.posPor === undefined ? {} : { posPor: provocada.posPor }) }

/** O recorte da Rosa, com os nomes que a tela dela mostra. */
function recorteDaRosa(nomes: Record<string, string>, registro: readonly LinhaDoRegistro[] = [], aMais: Partial<TurnosDaCena> = {}) {
  const turnos = { ...turnosVazios(), cartas, vez: 'carta_rosa', selos: [SELO_DA_ROSA], formas: { [YUME]: { cartaoId: FORMA.id, imagem: RETRATO_DA_YUME } }, ...aMais }
  return vistaParaJogador(
    { turnos, registro, regras: null },
    {
      playerId: 'jog_rosa',
      meusTokens: new Set(['tok_rosa']),
      tokensNoRecorte: new Map(Object.entries(nomes)),
      meusPersonagens: new Set([ROSA]),
      aliados: new Set([YUME]),
      equipes,
      personagens,
      sistema: SISTEMA_DO_LABORATORIO,
    },
  )
}

describe('vazamento 4: quem provocou', () => {
  const doProvocado = (nomes: Record<string, string>) => recorteDaRosa(nomes).cartas.find((carta) => carta.tokenId === 'tok_rosa')?.selos?.find((selo) => selo.nome === PROVOCADO.nome)

  it('sai com o nome da tela dela, e não com o da ficha de personagem', () => {
    expect(doProvocado({ tok_rosa: 'Rosa', tok_bastiao: 'Cavaleiro' })?.soMira).toEqual({ tokenId: 'tok_bastiao', nome: 'Cavaleiro' })
  })

  it('fora da vista, nem o nome nem o id da ficha saem', () => {
    const recorte = recorteDaRosa({ tok_rosa: 'Rosa' })
    expect(doProvocado({ tok_rosa: 'Rosa' })).toBeDefined()
    expect(JSON.stringify(recorte)).not.toContain('tok_bastiao')
    expect(JSON.stringify(recorte)).not.toContain('Bastião')
  })

  it('a recusa do golpe em outro alvo só diz o nome de quem provocou ao mestre', () => {
    const motivoPara = (autor: AutorDaAcao) =>
      motivoDoAlvoProibido(
        { turnos: { ...turnosVazios(), cartas, selos: [SELO_DA_ROSA] }, carta: cartas[0], personagem: personagens[0], sistema: SISTEMA_DO_LABORATORIO, regras: null, autor, personagens, personagemDoToken: (tokenId) => cartas.find((carta) => carta.tokenId === tokenId)?.personagemId },
        { alvos: [{ tokenId: 'tok_yume', dano: 10 }] },
        false,
      )
    expect(motivoPara(MESTRE)).toBe(`${PROVOCADO.nome}: só mira ${bastiaoProvocador.ficha.nome}`)
    expect(motivoPara({ tipo: 'jogador', playerId: 'jog_rosa', nome: 'Ana' })).toBe(`${PROVOCADO.nome}: só mira quem pôs`)
  })
})

describe('vazamento 5: o disfarce do colega', () => {
  const daYume = (nome: string) => {
    const recorte = recorteDaRosa({ tok_rosa: 'Rosa', tok_yume: nome })
    return { recorte, carta: recorte.cartas.find((carta) => carta.tokenId === 'tok_yume') }
  }

  it('com o rosto à vista, a carta leva a equipe, a forma e o retrato', () => {
    const { recorte, carta } = daYume('Yume')
    expect(carta).toMatchObject({ lado: 'aliado', personagemId: YUME, forma: FORMA.nome, equipe: { nome: 'Bando do Chapéu' } })
    expect(recorte.retratos).toEqual({ tok_yume: RETRATO_DA_YUME })
    expect(recorte.aparencias).toEqual({ tok_yume: RETRATO_DA_YUME })
  })

  it.each([['com outro nome', 'Mercador'], ['como vulto de perto', 'Vulto'], ['sem nome', '']])('%s, a carta não diz quem é', (_caso, nome) => {
    const { recorte, carta } = daYume(nome)
    expect(carta).toMatchObject({ nome, lado: 'outro' })
    expect(carta).not.toHaveProperty('equipe')
    expect(carta).not.toHaveProperty('forma')
    expect(recorte.retratos).toBeUndefined()
    expect(recorte.aparencias).toBeUndefined()
    expect(JSON.stringify(recorte)).not.toContain(YUME)
    // O número do lado NA LUTA também não: "outro", do lado da Rosa e sem a vida só acontecia com ficha de jogador.
    expect(carta).not.toHaveProperty('ladoNaLuta')
  })

  it('o bando do disfarçado também não diz de que lado luta', () => {
    const lobo: InvocadoNaBatalha = { tokenId: 'tok_lobo', personagemId: 'p_lobo', donoTokenId: 'tok_yume', donoPersonagemId: YUME, cartaoId: 'c', opcao: '', ultra: false, nome: 'Lobo', blocos: 4, dano: 10, pedidoId: 'p', linhaDoPedido: 'l', linhaId: 'l2' }
    const doBando = (nome: string) =>
      recorteDaRosa({ tok_rosa: 'Rosa', tok_yume: nome, tok_lobo: 'Lobo' }, [], { cartas: [...cartas, { id: 'bando_yume', tokenId: 'bando_yume', personagemId: null, bando: { donoTokenId: 'tok_yume' } }], invocados: [lobo] }).cartas.find((carta) => carta.bando !== undefined)
    expect(doBando('Yume')).toHaveProperty('ladoNaLuta')
    expect(doBando('Mercador')).toMatchObject({ nome: 'Bando de Mercador', lado: 'outro' })
    expect(doBando('Mercador')).not.toHaveProperty('ladoNaLuta')
  })

  it('a linha da ficha e o nome de quem joga também não contam de quem é o disfarce', () => {
    const linha = (id: string, tipo: LinhaDoRegistro['tipo'], texto: string, personagemIds: string[]): LinhaDoRegistro => ({ id, seq: 1, quando: 0, rodada: 1, autor: { tipo: 'jogador', playerId: 'jog_yume', nome: 'Bia' }, tipo, texto, envolve: { tokenIds: ['tok_yume'], personagemIds }, reversao: { tipo: 'composta', partes: [] } })
    const registro = [linha('linha_golpe', 'golpe', 'Yume usou Lâmina', []), linha('linha_ficha', 'ficha', 'Yume: HP 450 → 400', [YUME])]
    const textos = (nome: string) => recorteDaRosa({ tok_rosa: 'Rosa', tok_yume: nome }, registro).registro.map((saida) => `${saida.autor}: ${saida.texto}`)
    expect(textos('Yume')).toEqual(['Bia: Yume usou Lâmina', 'Bia: Yume: HP 450 → 400'])
    expect(textos('Mercador')).toEqual(['Jogador: Mercador usou Lâmina'])
  })
})

describe('o HP antes e depois na linha do registro (02/11/2026)', () => {
  const HP = recursoDeVida(SISTEMA_DO_LABORATORIO)?.id ?? ''
  const ESCUDO = recursoDoEscudo(SISTEMA_DO_LABORATORIO)?.id ?? ''
  const perdeu = (personagemId: string, chave: string, de: number, para: number): Reversao => ({ tipo: 'ficha', personagemId, partes: [{ parte: 'recurso', chave, de, para }] })

  it('a jogadora lê o dela e o da aliada à vista; o do NPC e o da disfarçada não saem nem no fio', () => {
    // Um golpe de verdade, pela store: a Lia lê o HP dela; o do Capataz não está em lugar nenhum.
    const { cena, ctx } = golpeDoCapataz('Capataz')
    const daLia = lerEstadoParaJogador(JSON.parse(JSON.stringify(vistaParaJogador(cena, ctx))))?.registro.find((linha) => linha.texto.includes('Soco'))
    expect(daLia?.vidas).toMatchObject([{ nome: 'Lia', rotulo: 'HP', de: 300 }])
    expect(daLia?.vidas?.[0]?.para).toBeLessThan(300)

    // A troca de golpes que mexe em todo mundo: a Rosa em dois pedaços e no Escudo, o Bastião (NPC) e a Yume (aliada).
    const troca: LinhaDoRegistro = {
      id: 'linha_troca', seq: 1, quando: 0, rodada: 1, autor: MESTRE, tipo: 'golpe', texto: 'Todos se acertaram', envolve: { tokenIds: ['tok_rosa', 'tok_yume', 'tok_bastiao'], personagemIds: [] },
      reversao: { tipo: 'composta', partes: [perdeu(ROSA, HP, 450, 320), perdeu(BASTIAO, HP, 7313, 7102), perdeu(ROSA, HP, 320, 190), perdeu(ROSA, ESCUDO, 40, 0), perdeu(YUME, HP, 611, 577)] },
    }
    const vista = (daYume: string) => recorteDaRosa({ tok_rosa: 'Rosa', tok_yume: daYume, tok_bastiao: 'Cavaleiro' }, [troca])
    const daRosa = [{ nome: 'Rosa', rotulo: 'HP', de: 450, para: 190 }, { nome: 'Rosa', rotulo: 'Escudo', de: 40, para: 0 }]
    expect(lerEstadoParaJogador(JSON.parse(JSON.stringify(vista('Yume'))))?.registro[0]?.vidas).toEqual([...daRosa, { nome: 'Yume', rotulo: 'HP', de: 611, para: 577 }])
    expect(JSON.stringify(vista('Yume').registro)).not.toMatch(/7313|7102/)
    expect(vista('Mercador').registro[0]?.vidas).toEqual(daRosa)
    expect(JSON.stringify(vista('Mercador').registro)).not.toMatch(/7313|7102|611|577/)
  })
})

describe('o recorte do site do Lobby não muda', () => {
  it('sem a troca de nomes no contexto, o texto da linha sai como foi escrito', () => {
    const { cena } = golpeDoCapataz('Capataz')
    const lobby = { playerId: '', minhaVez: false, tokensNoRecorte: new Set(cena.turnos.cartas.map((carta) => carta.tokenId)), personagensVisiveis: new Set(cena.turnos.cartas.flatMap((carta) => carta.personagemId ?? [])), npcs: new Set<string>() }
    expect(registroParaJogador(cena.registro, lobby).map((linha) => linha.texto)).toEqual(cena.registro.map((linha) => linha.texto))
  })
})

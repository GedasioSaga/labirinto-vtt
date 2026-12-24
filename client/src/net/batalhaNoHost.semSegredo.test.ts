// @vitest-environment node
/**
 * 0.6.39, O DISFARCE NO FIO (docs/planos/consertos-0.6.39/VAZAMENTOS.md, 5): a carta já não diz quem é o colega
 * disfarçado; aqui a prova é pela mensagem inteira que sai do host. Nada do que chega à Rosa pode trazer o nome, o id, o
 * retrato, a forma, a equipe ou quem joga com a Yume enquanto a tela dela a mostra com outro nome, como vulto ou sem nome.
 */
import { describe, expect, it } from 'vitest'
import type { EfeitoDaBatalha } from '../lib/batalha/combate'
import type { BatalhaEmTurnos, PonteDaBatalha } from '../lib/batalha/ponte'
import type { LinhaDoRegistro } from '../lib/batalha/registro'
import { turnosVazios } from '../lib/batalha/turnos'
import { bastiaoProvocador, rosa, SISTEMA_DO_LABORATORIO, yume } from '../lib/laboratorio/personas.testkit'
import { novoCartao, type Personagem } from '../lib/personagem'
import { criarBatalhaNoHost, type ConexaoNaBatalha } from './batalhaNoHost'

const CENA = 'cena_do_disfarce'
const ROSA = 'p_rosa'
const YUME = 'p_yume'
const LOBO = 'p_lobo'
const RETRATO_DA_YUME = `midia:${'a'.repeat(64)}.png`
const FORMA = { ...novoCartao('Asas Negras'), id: 'forma_yume' }
const EQUIPE = { id: 'eq_a', nome: 'Bando do Chapéu', cor: '#3f7fbf', membros: [ROSA, YUME] }

const personagens: Personagem[] = [
  { ...rosa.ficha, id: ROSA, nome: 'Rosa', tipo: 'jogador' },
  { ...yume.ficha, id: YUME, nome: 'Yume', tipo: 'jogador', retrato: RETRATO_DA_YUME, cartoesAtivos: [FORMA.id], abas: { ...yume.ficha.abas, transformacoes: [FORMA] } },
  { ...bastiaoProvocador.ficha, id: LOBO, nome: 'Lobo', tipo: 'npc' },
]
const mesa = { sistema: SISTEMA_DO_LABORATORIO, personagens, equipes: [EQUIPE] }

/** Uma linha do registro feita por quem joga com a Yume. */
const daBia = (seq: number, tipo: LinhaDoRegistro['tipo'], texto: string): LinhaDoRegistro => ({
  id: `linha_${seq}`, seq, quando: seq, rodada: 1, autor: { tipo: 'jogador', playerId: 'jog_bia', nome: 'Bia' }, tipo, texto,
  envolve: { tokenIds: ['tok_yume'], personagemIds: [] }, reversao: { tipo: 'composta', partes: [] },
})

const EM_BATALHA: BatalhaEmTurnos = {
  turnos: {
    ...turnosVazios(),
    cartas: [
      { id: 'carta_rosa', tokenId: 'tok_rosa', personagemId: ROSA, nome: 'Rosa' },
      { id: 'carta_yume', tokenId: 'tok_yume', personagemId: YUME, nome: 'Yume' },
      { id: 'carta_lobo', tokenId: 'tok_lobo', personagemId: LOBO, nome: 'Lobo' },
    ],
    vez: 'carta_yume',
    formas: { [YUME]: { cartaoId: FORMA.id, imagem: RETRATO_DA_YUME } },
    companions: [{ tokenId: 'tok_lobo', personagemId: LOBO, donoPersonagemId: YUME, donoTokenId: 'tok_yume', grupoId: 'grupo', modo: 'luta', criado: false }],
  },
  registro: [daBia(1, 'acao', 'Yume corre até a porta'), daBia(2, 'transformacao', 'Yume ativa Asas Negras (Ação Simples)')],
  regras: null,
}

/** Depois que a Rosa já está na luta: a forma liga (com os números da ficha), a forma desliga e a Yume golpeia. */
const EFEITOS: readonly EfeitoDaBatalha[] = [
  { seq: 1, tipo: 'transformacao', tokenId: 'tok_yume', forma: FORMA.nome, imagem: RETRATO_DA_YUME, numeros: [{ rotulo: 'FOR', de: 160, para: 220 }] },
  { seq: 2, tipo: 'forma', tokenId: 'tok_yume', forma: FORMA.nome, ligou: false },
  { seq: 3, tipo: 'golpe', golpeId: 'golpe_1', atacanteTokenId: 'tok_yume', nome: 'Soco', alvos: ['tok_rosa'], surpresa: false, overload: false },
]

const naTela = (nomes: Record<string, string>): ConexaoNaBatalha => ({
  clientId: 'c_ana',
  playerId: 'jog_ana',
  nome: 'Ana',
  lugar: {
    sceneKey: CENA,
    meusTokens: new Set(['tok_rosa']),
    fichasNaTela: Object.entries(nomes).map(([id, name]) => ({ id, name })),
    meusPersonagens: new Set([ROSA]),
    personagemDaFicha: new Map([['tok_rosa', ROSA]]),
  },
})

/** Os nomes do mapa do mestre, e as fichas em que ele pôs um "Nome para os jogadores" (a sala os preenche de verdade). */
const NOMES_NO_MAPA = new Map([['tok_rosa', 'Rosa'], ['tok_yume', 'Yume'], ['tok_lobo', 'Lobo']])

function host(cena: BatalhaEmTurnos = EM_BATALHA, comOutroNome: readonly string[] = []) {
  const estado = { cena }
  const nada = (): boolean => false
  const ponte: PonteDaBatalha = {
    cena: (sceneKey) => (sceneKey === CENA ? estado.cena : null),
    nomesNoMapa: () => NOMES_NO_MAPA,
    nomesDePerto: () => new Map([...NOMES_NO_MAPA, ...comOutroNome.map((tokenId) => [tokenId, 'Mercador'] as const)]),
    passarVez: nada, desfazer: nada, registrarAjuste: () => undefined, agir: nada, reagir: nada, darDano: nada, escolherArmas: nada, zerarCarga: nada,
  }
  return { estado, host: criarBatalhaNoHost({ ponte, agora: () => 1_000, paraOFio: (personagem) => personagem }) }
}

/** Tudo o que a tela da Ana recebe: a entrada na luta e os efeitos que vieram depois. */
function tudoParaAAna(nomeDaYume: string) {
  const { estado, host: batalha } = host(EM_BATALHA, nomeDaYume === 'Yume' ? [] : ['tok_yume'])
  const ana = naTela({ tok_rosa: 'Rosa', tok_yume: nomeDaYume, tok_lobo: 'Lobo' })
  const saidas = batalha.entrou(ana, mesa)
  estado.cena = { ...EM_BATALHA, efeitos: EFEITOS }
  return [...saidas, ...batalha.sync([ana], mesa)].map((saida) => saida.msg)
}

const tiposDosEfeitos = (msgs: ReturnType<typeof tudoParaAAna>) => msgs.flatMap((msg) => (msg.type === 'batalha.efeitos' ? msg.efeitos.map((efeito) => efeito.tipo) : []))

describe('batalhaNoHost: o colega disfarçado na mensagem inteira', () => {
  it('com o rosto à vista, a ficha, a forma e o companion chegam como sempre', () => {
    const msgs = tudoParaAAna('Yume')
    expect(msgs.flatMap((msg) => (msg.type === 'batalha.aliados' ? msg.personagens.map((personagem) => personagem.id) : []))).toEqual([YUME])
    expect(tiposDosEfeitos(msgs)).toEqual(['transformacao', 'forma', 'golpe'])
    expect(JSON.stringify(msgs)).toContain('"companionDe":"Yume"')
    expect(JSON.stringify(msgs)).toContain('Yume ativa Asas Negras')
  })

  it.each([['com outro nome', 'Mercador'], ['com outro nome e como vulto', 'Vulto'], ['sem nome', '']])('%s, nenhuma mensagem diz quem é', (_caso, nome) => {
    const msgs = tudoParaAAna(nome)
    const fio = JSON.stringify(msgs)
    for (const segredo of ['Yume', YUME, RETRATO_DA_YUME, FORMA.nome, 'Bia', '"para":220']) expect(fio).not.toContain(segredo)
    // A equipe só aparece na carta da própria Rosa, uma vez por recorte.
    expect(fio.split(EQUIPE.nome)).toHaveLength(msgs.filter((msg) => msg.type === 'batalha.estado').length + 1)
    // O golpe dela continua chegando: a tela mostra quem bateu, com o nome de lá.
    expect(tiposDosEfeitos(msgs)).toEqual(['golpe'])
    expect(fio).toContain('corre até a porta')
  })

  it('fora da vista e depois disfarçada: a lista de aliados não muda, e por isso não conta quem apareceu', () => {
    const { host: batalha } = host(EM_BATALHA, ['tok_yume'])
    const saidas = [...batalha.entrou(naTela({ tok_rosa: 'Rosa' }), mesa), ...batalha.sync([naTela({ tok_rosa: 'Rosa', tok_yume: 'Mercador' })], mesa)]
    expect(saidas.map((saida) => saida.msg.type)).toEqual(['batalha.estado', 'batalha.estado'])
  })
})

describe('o NPC emprestado que está sem nome (verbete oculto do Prelúdio)', () => {
  const NA_VEZ: BatalhaEmTurnos = { ...EM_BATALHA, registro: [], turnos: { ...EM_BATALHA.turnos, vez: 'carta_lobo', companions: [] } }
  /** A Ana controla o Lobo, e é a vez dele: a ficha vai inteira, para o menu. */
  const comOLobo = (nome: string): ConexaoNaBatalha => {
    const base = naTela({ tok_rosa: 'Rosa', tok_lobo: nome })
    return { ...base, lugar: base.lugar === null ? null : { ...base.lugar, meusTokens: new Set(['tok_rosa', 'tok_lobo']) } }
  }
  type Saidas = ReturnType<ReturnType<typeof host>['host']['entrou']>
  /** O nome do Lobo em cada lista de fichas que foi à Ana (a dela, da Rosa, vai junto). */
  const nomesDoLobo = (saidas: Saidas) => saidas.flatMap(({ msg }) => (msg.type === 'batalha.aliados' ? [msg.personagens.find((ficha) => ficha.id === LOBO)?.nome] : []))

  it('na vez dele a ficha chega para jogar, sem o nome; revelado, o nome vem; sem mudança, nada vai de novo', () => {
    const { host: batalha } = host(NA_VEZ)
    const antes = batalha.entrou(comOLobo(''), mesa)
    expect(nomesDoLobo(antes)).toEqual(['Personagem sem nome'])
    expect(JSON.stringify(antes)).not.toContain('Lobo')
    expect(nomesDoLobo(batalha.sync([comOLobo('')], mesa))).toEqual([])
    expect(nomesDoLobo(batalha.sync([comOLobo('Lobo')], mesa))).toEqual(['Lobo'])
  })
})

describe('K: o selo do companion diz o dono pelo nome da tela dele', () => {
  /** O companion do Lobo, um NPC que a tela da Ana chama de "Estranho". */
  const DO_LOBO: BatalhaEmTurnos = {
    ...EM_BATALHA,
    registro: [],
    turnos: {
      ...EM_BATALHA.turnos,
      cartas: [...EM_BATALHA.turnos.cartas, { id: 'carta_corvo', tokenId: 'tok_corvo', personagemId: 'p_corvo', nome: 'Corvo' }],
      companions: [{ tokenId: 'tok_corvo', personagemId: 'p_corvo', donoPersonagemId: LOBO, donoTokenId: 'tok_lobo', grupoId: 'grupo', modo: 'luta', criado: false }],
    },
  }
  const paraAAna = (nomes: Record<string, string>) => {
    const [saida] = host(DO_LOBO, ['tok_lobo', 'tok_yume']).host.entrou(naTela(nomes), mesa)
    if (saida?.msg.type !== 'batalha.estado') throw new Error('sem recorte')
    return { fio: JSON.stringify(saida.msg), corvo: saida.msg.estado?.cartas.find((carta) => carta.tokenId === 'tok_corvo') }
  }

  it('o NPC à vista, com o nome que o jogador lê', () => {
    const { fio, corvo } = paraAAna({ tok_rosa: 'Rosa', tok_lobo: 'Estranho', tok_corvo: 'Corvo' })
    expect(corvo?.companionDe).toBe('Estranho')
    expect(fio).not.toContain('Lobo')
  })

  it.each([['fora da vista', undefined], ['sem nome na tela', ''], ['em vulto', 'Vulto']])('o NPC %s: a carta sai sem o selo', (_caso, nome) => {
    const { fio, corvo } = paraAAna({ tok_rosa: 'Rosa', tok_corvo: 'Corvo', ...(nome === undefined ? {} : { tok_lobo: nome }) })
    expect(corvo).toMatchObject({ nome: 'Corvo' })
    expect(corvo).not.toHaveProperty('companionDe')
    expect(fio).not.toContain('Lobo')
  })
})

describe('G: o disfarçado que saiu da luta', () => {
  it('segue disfarçado no registro: nem quem joga com ela, nem a forma', () => {
    const [rosaNaLuta, yumeNaLuta, loboNaLuta] = EM_BATALHA.turnos.cartas
    if (rosaNaLuta === undefined || yumeNaLuta === undefined || loboNaLuta === undefined) throw new Error('sem cartas')
    const saiu: LinhaDoRegistro = { ...daBia(3, 'combatente', 'Yume saiu da luta'), autor: { tipo: 'mestre' }, reversao: { tipo: 'cartaRemovida', carta: yumeNaLuta, indice: 1 } }
    const semAYume: BatalhaEmTurnos = { ...EM_BATALHA, turnos: { ...EM_BATALHA.turnos, cartas: [rosaNaLuta, loboNaLuta], vez: 'carta_rosa' }, registro: [...EM_BATALHA.registro, saiu] }
    const saidas = host(semAYume, ['tok_yume']).host.entrou(naTela({ tok_rosa: 'Rosa', tok_yume: 'Mercador', tok_lobo: 'Lobo' }), mesa)
    const registro = saidas.flatMap(({ msg }) => (msg.type === 'batalha.estado' && msg.estado !== null ? msg.estado.registro : []))
    expect(registro.map((linha) => `${linha.autor}: ${linha.texto}`)).toEqual(['Jogador: Mercador corre até a porta', 'Mestre: Mercador saiu da luta'])
  })
})

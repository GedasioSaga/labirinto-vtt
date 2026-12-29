// @vitest-environment node
/**
 * O KIT MAGNÉTICO NA BATALHA (pedido de 28/11/2026: "faça teste de batalhas testando para ver tudo funciona
 * certinho, testando as condições 1 a 5"; docs/design/kit-magnetico/PLANO.md §7). O Vagn leva o kit inteiro como o
 * mestre o monta (`fichaComOKitMagnetico`: o "+ Acumulador" e o Salvar do editor, os mesmos cartões do "Começar de um
 * modelo"), o Goblin leva o Sabre e a Pistola Metálico, o Orc não leva metal. Tudo roda na store do app
 * (`criarBatalhaStore`) sobre a mesa em memória do treino, com um mapa de mentira: o lugar de cada ficha
 * (`posicaoDoToken`) e o deslocamento pelo caminho único (`caminhoDoDeslocamento`), com parede numa casa.
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../components/batalha/editor/gravarNoCartao'
import { CONDICOES_DO_KIT_MAGNETICO, fichaComOKitMagnetico, VALOR_DA_PROFICIENCIA, VALOR_DO_CAMPO, type IdDoCartaoDoKit, type KitNaFicha } from '../components/batalha/editor/kitMagnetico'
import { chaveDaPerguntaDaSubida, nivelDoAcumulador } from '../lib/batalha/acumuladorNaBatalha'
import { comoATelaDela } from '../lib/batalha/alcance/segmentos'
import type { Casa } from '../lib/batalha/area'
import type { EfeitoDaBatalha, PedidoDeAcao, PedidoDeReacao } from '../lib/batalha/combate'
import { caminhoDoDeslocamento, type PassoDoDeslocamento } from '../lib/batalha/deslocamento'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { acoesDaCarta, MOTIVO_SEM_METAL } from '../lib/batalha/golpe'
import { ABA_DAS_TECNICAS, PREFIXO_DA_ARMA_DA_MOCHILA } from '../lib/batalha/leituraDaFicha'
import { chaveDaPerguntaDaPeca } from '../lib/batalha/mecanica/leitura'
import { lerMecanica, type MecanicaV1 } from '../lib/batalha/mecanica/modelo'
import { mecanicaDoModelo } from '../lib/batalha/mecanica/modelos'
import type { MesaDaBatalha } from '../lib/batalha/mesa'
import type { VezEsperada } from '../lib/batalha/ponte'
import { previaDoMover } from '../lib/batalha/previaDoMover'
import { registroParaJogador } from '../lib/batalha/registro'
import { chaveDaResposta, VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../lib/batalha/requisitos/modelo'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CarriedItem, CondicaoPropria } from '../types/map'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_do_kit_magnetico'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
/** O jogador do Vagn: no golpe dele o host refaz a conta pelas peças (o número da tela não vale). */
const JOGADOR: AutorDaAcao = { tipo: 'jogador', playerId: 'jogador_1', nome: 'Jogador' }
const HP = 2000
const DANO_DO_SOCO = 20
const DANO_DO_GOLPE = 30
/** Todos com 10 em tudo: no teste contra a CD da fruta (10 + 1 + mod), o d20 10 do alvo falha por 1. */
const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }
const ATAQUE = { dano: DANO_DO_GOLPE, soma: '', acao: 'Ação Simples', alvos: 1 }
const SABRE: CarriedItem = { id: 'vaga_sabre', nome: 'Sabre de Ferro', tipo: 'corpo', equipado: true, regra: { ataque: ATAQUE, etiquetas: ['Metálico'] } }
const PISTOLA: CarriedItem = { id: 'vaga_pistola', nome: 'Pistola de Ferro', tipo: 'fogo', equipado: true, regra: { ataque: ATAQUE, etiquetas: ['Metálico'] } }
/** Lado da grade de mentira e a casa com parede. */
const LADO = 20
const GRADE = 50

/** Uma técnica de golpe pelo Salvar do editor (o modelo "golpe" com o dano fixo, a ação e o alvo pedidos). */
function tecnicaDoEditor(nome: string, dono: Personagem, mudar: (golpe: MecanicaV1) => MecanicaV1): CartaoDaFicha {
  const golpe = mecanicaDoModelo('golpe', SISTEMA_DO_TESTE)
  const montado = cartaoComAMecanica(novoCartao(nome), mudar(golpe), 'mestre', { personagem: dono, sistema: SISTEMA_DO_TESTE })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

const comAs = (personagem: Personagem, cartoes: readonly CartaoDaFicha[]): Personagem => ({ ...personagem, abas: { ...personagem.abas, [ABA_DAS_TECNICAS]: [...(personagem.abas[ABA_DAS_TECNICAS] ?? []), ...cartoes] } })

/** O Vagn com o kit e o Soco (Livre, corpo a corpo, sem custo): a régua das subidas da Carga. */
function vagnComOKit(cargaInicial?: number): { vagn: Personagem; kit: KitNaFicha; soco: CartaoDaFicha } {
  const base = ficha('Vagn', { ...ATRIBUTOS, agilidade: 40 }, { hp: HP, sp: 500, escudo: 0 }, {})
  const kit = fichaComOKitMagnetico(base, SISTEMA_DO_TESTE, cargaInicial === undefined ? {} : { cargaInicial })
  if (typeof kit === 'string') throw new Error(kit)
  const soco = tecnicaDoEditor('Soco', kit.personagem, (golpe) => ({ ...golpe, versao: 6, acao: 'livre', custos: [], alvo: { ...golpe.alvo, corpoACorpo: true }, dano: golpe.dano === undefined ? undefined : { ...golpe.dano, base: { formula: String(DANO_DO_SOCO) } } }))
  return { vagn: comAs(kit.personagem, [soco]), kit, soco }
}

function goblinArmado(): { goblin: Personagem; golpe: CartaoDaFicha } {
  const base: Personagem = { ...ficha('Goblin', { ...ATRIBUTOS, agilidade: 20 }, { hp: HP, sp: 200, escudo: 0 }, {}), mochila: [SABRE, PISTOLA] }
  const golpe = tecnicaDoEditor('Golpe', base, (modelo) => ({ ...modelo, custos: [], alvo: { ...modelo.alvo, alcance: 6 }, dano: modelo.dano === undefined ? undefined : { ...modelo.dano, base: { formula: String(DANO_DO_GOLPE) } } }))
  return { goblin: comAs(base, [golpe]), golpe }
}

const orc = (): Personagem => ficha('Orc', { ...ATRIBUTOS, agilidade: 15 }, { hp: HP, sp: 200, escudo: 0 }, {})

/** As condições do kit lidas como a pasta da aventura as lê (o leitor aceita cada uma sem "Confira"). */
const CRIADAS: readonly CondicaoPropria[] = CONDICOES_DO_KIT_MAGNETICO.map((condicao) => {
  const lida = lerCondicaoPropria(condicao)
  if (lida === null || lida.confira !== undefined) throw new Error(`a condição ${condicao.nome} não leu`)
  return lida
})

interface Batalha {
  loja: LojaDaBatalha
  /** Os d20 das próximas rolagens (vazio = 10). */
  fila: number[]
  token: (nome: string) => string
  casaDe: (nome: string) => Casa | undefined
  hpDe: (nome: string) => number
  spDe: (nome: string) => number
  /** L7d (n): `nome` anda na mesma linha até `para`, e o caminho soma na batalha. */
  andar: (nome: string, para: Casa) => void
}

/** A batalha no mapa de mentira: cada ficha na sua casa; `paredes` = casas onde não se entra; `segredo` = a parede é a de uma sala secreta fechada. */
function batalhaNoMapa(lutadores: readonly { ficha: Personagem; lado: 'a' | 'b' }[], casas: Record<string, Casa>, paredes: readonly Casa[] = [], metal: readonly Casa[] = [], segredo = false): Batalha {
  const base = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe(lutadores))
  const tokens = base.tokens()
  const nomePorToken = new Map(tokens.map((token) => [token.id, token.name]))
  const lugar = new Map(Object.entries(casas))
  const token = (nome: string): string => {
    const achado = tokens.find((candidato) => candidato.name === nome)
    if (achado === undefined) throw new Error(`sem o token de ${nome}`)
    return achado.id
  }
  const ponto = (casa: Casa) => ({ x: casa.col * GRADE, y: casa.row * GRADE })
  const mesa: MesaDaBatalha = {
    ...base,
    condicoesCriadas: () => CRIADAS,
    posicaoDoToken: (_cena, tokenId) => {
      const casa = lugar.get(nomePorToken.get(tokenId) ?? '')
      return casa === undefined ? null : { casa, direcao: null }
    },
    // O mapa inteiro do mestre: a parede escondida corta também a mira medida com ele.
    ...(segredo ? { mapaDoAlcance: () => ({ segmentos: paredes.map((parede) => ({ x1: parede.col * GRADE, y1: 0, x2: parede.col * GRADE, y2: LADO * GRADE })), colunas: LADO, linhas: LADO, grade: GRADE }) } : {}),
    // L7h: as casas dos objetos Metálicos do mapa (a grade de ferro), como a mesa da aventura as dá.
    ...(metal.length === 0 ? {} : { casasDeMetal: () => metal }),
    // O mesmo caminho da mesa da aventura: casa por casa, sem sair da grade, sem atravessar parede nem outra ficha.
    deslocarToken: (_cena, tokenId, pedido) => {
      const nome = nomePorToken.get(tokenId) ?? ''
      const daqui = lugar.get(nome)
      const referencia = typeof pedido.de === 'string' ? lugar.get(nomePorToken.get(pedido.de) ?? '') : pedido.de
      if (daqui === undefined || referencia === undefined) return null
      const passo = (_de: Casa, para: Casa): PassoDoDeslocamento => {
        if (para.col < 0 || para.row < 0 || para.col >= LADO || para.row >= LADO) return 'borda'
        if (paredes.some((parede) => parede.col === para.col && parede.row === para.row)) return 'parede'
        const ocupante = [...lugar.entries()].find(([outro, casa]) => outro !== nome && casa.col === para.col && casa.row === para.row)
        if (ocupante === undefined) return 'livre'
        const idDele = token(ocupante[0])
        return idDele === pedido.de ? 'colado' : { ficha: idDele }
      }
      const caminho = caminhoDoDeslocamento(referencia, daqui, pedido.casas, pedido.rumo, passo)
      const ate = caminho.casas.at(-1) ?? daqui
      lugar.set(nome, ate)
      return { de: ponto(daqui), para: ponto(ate), casas: caminho.casas.length, parou: caminho.parou, ...(segredo && caminho.parou === 'parede' ? { paredeEscondida: true } : {}) }
    },
  }
  const fila: number[] = []
  const loja = criarBatalhaStore(mesa, { rolarD20: () => fila.shift() ?? 10, outraBatalhaLigada: () => false })
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, base.personagens(), base.sistema(), new Set(tokens.map((um) => um.id))), regras: null, desempate: 'd20' })
  const hpDe = (nome: string): number => numeroDaFicha(base.personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, 'hp')
  // L7d (n): o passo pela mesma linha (como o host aceita o do jogador): a ficha muda de casa e o caminho soma, com a de saída.
  const andar = (nome: string, para: Casa): void => {
    const de = lugar.get(nome)
    if (de === undefined || de.row !== para.row) throw new Error(`${nome} anda só na mesma linha neste teste`)
    const passo = Math.sign(para.col - de.col)
    const casas = Array.from({ length: Math.abs(para.col - de.col) + 1 }, (_, indice) => ({ col: de.col + passo * indice, row: de.row }))
    lugar.set(nome, para)
    loja.getState().somarCaminho(CENA, token(nome), casas.length - 1, casas)
  }
  const spDe = (nome: string): number => numeroDaFicha(base.personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, 'sp')
  return { loja, fila, token, casaDe: (nome) => lugar.get(nome), hpDe, spDe, andar }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(b: Batalha, nome: string): VezEsperada {
  for (let i = 0; i < 8; i += 1) {
    const { turnos } = cena(b.loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(b.loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** Passa a vez de quem está nela até chegar a de `nome` na rodada seguinte. */
function proximaVezDe(b: Batalha, nome: string): VezEsperada {
  const agora = cena(b.loja).turnos.rodada
  const vez = naVezDe(b, nome)
  if (vez.rodada > agora) return vez
  expect(b.loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  return naVezDe(b, nome)
}

const cartaoDo = (kit: KitNaFicha, id: IdDoCartaoDoKit): CartaoDaFicha => {
  const cartao = kit.cartoes.get(id)
  if (cartao === undefined) throw new Error(`o kit não montou ${id}`)
  return cartao
}

function usar(b: Batalha, cartao: CartaoDaFicha, alvos: readonly string[], mais: Partial<Extract<PedidoDeAcao, { tipo: 'habilidade' }>> = {}): PedidoDeAcao {
  return { tipo: 'habilidade', cartaoId: cartao.id, armaId: null, alvos: alvos.map((nome) => ({ tokenId: b.token(nome), dano: 0 })), surpresa: false, perfurante: false, custo: null, acao: null, ...mais }
}

function golpeQueEspera(b: Batalha): string {
  const golpe = cena(b.loja).turnos.golpes?.[0]
  if (golpe === undefined) throw new Error('nenhum golpe esperando a reação')
  return golpe.id
}

/** Quem apanha não reage: o golpe resolve na hora. */
function naoReage(b: Batalha, nome: string): void {
  expect(b.loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpeQueEspera(b), tokenId: b.token(nome) })).toBe(true)
}

const nivelDaCarga = (b: Batalha, kit: KitNaFicha, nome: string): number => {
  const carta = cena(b.loja).turnos.cartas.find((candidata) => candidata.nome === nome)
  return nivelDoAcumulador(carta?.personagemId === null || carta === undefined ? undefined : cena(b.loja).turnos.combate?.[carta.personagemId], kit.carga.id ?? '')
}
const selosDe = (b: Batalha, nome: string): string[] => (cena(b.loja).turnos.selos ?? []).filter((selo) => selo.tokenId === b.token(nome)).map((selo) => selo.nome)
const registro = (b: Batalha): string => cena(b.loja).registro.map((linha) => linha.texto).join('\n')

/** O id do requisito A4 da Carga (a chave da pergunta "Quanto gastar?"). */
function idDoGastoDaCarga(cartao: CartaoDaFicha): string {
  const usarBloco = cartao.requisitos?.usar
  const todos: readonly unknown[] = typeof usarBloco === 'object' && usarBloco !== null && 'todos' in usarBloco && Array.isArray(usarBloco.todos) ? usarBloco.todos : []
  for (const peca of todos) if (typeof peca === 'object' && peca !== null && 'tipo' in peca && peca.tipo === 'contador' && 'id' in peca && typeof peca.id === 'string') return peca.id
  throw new Error(`${cartao.nome} não pede a Carga`)
}

describe('kit magnético: os cartões do editor', () => {
  it('todo cartão do kit sai do Salvar do editor lido como peças, com os requisitos da Carga ligados', () => {
    const { kit } = vagnComOKit()
    for (const [id, cartao] of kit.cartoes) expect([id, lerMecanica(cartao.mecanica).tipo]).toEqual([id, 'pecas'])
    expect(idDoGastoDaCarga(cartaoDo(kit, 'punhoDeMassa'))).not.toBe('')
    expect(idDoGastoDaCarga(cartaoDo(kit, 'campoDeArrasto'))).not.toBe('')
  })
})

describe('1. Carga Magnética: só no corpo a corpo, só em Metálico, 1 por rodada', () => {
  it('Soco no Orc e Estilhaço no Goblin não sobem; Soco no Goblin sobe 1, o segundo não; na rodada seguinte sobe de novo', () => {
    const { vagn, kit, soco } = vagnComOKit()
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 }, Orc: { col: 5, row: 6 } })
    const vez = naVezDe(b, 'Vagn')
    const socar = (alvo: string): void => {
      expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, soco, [alvo], { alvos: [{ tokenId: b.token(alvo), dano: DANO_DO_SOCO }] }))).toBe(true)
      naoReage(b, alvo)
    }
    socar('Orc')
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(0)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'estilhacoGuiado'), ['Goblin'], { alvos: [{ tokenId: b.token('Goblin'), dano: 30 }] }))).toBe(true)
    naoReage(b, 'Goblin')
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(0)
    socar('Goblin')
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(1)
    socar('Goblin')
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(1)
    expect(registro(b)).toContain('já subiu 1 nesta rodada')

    const depois = proximaVezDe(b, 'Vagn')
    expect(b.loja.getState().agir(CENA, MESTRE, depois, usar(b, soco, ['Goblin'], { alvos: [{ tokenId: b.token('Goblin'), dano: DANO_DO_SOCO }] }))).toBe(true)
    naoReage(b, 'Goblin')
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(2)
  })
})

describe('2. Punho de Massa pelo jogador (o host refaz a conta)', () => {
  it('com Carga 3 gasta as 2 escolhidas (+20), a Repulsão empurra 1 casa com o teste de Força falho, e o acerto corpo a corpo no Metálico devolve 1', () => {
    const { vagn, kit } = vagnComOKit(3)
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(3)
    const punho = cartaoDo(kit, 'punhoDeMassa')
    const respostas = { [chaveDaPerguntaDaPeca(0)]: 'Repulsão', [chaveDaResposta(idDoGastoDaCarga(punho))]: 2 }
    expect(b.loja.getState().agir(CENA, JOGADOR, vez, usar(b, punho, ['Goblin'], { respostas }))).toBe(true)
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(1)
    // O teste de Força do Mover: d20 5 + mod contra a CD da fruta (10 + 1 + mod): falha e anda.
    b.fila.push(5)
    naoReage(b, 'Goblin')
    // Força 10 + Espírito 10 = 20, mais os +20 das 2 Cargas gastas.
    expect(HP - b.hpDe('Goblin')).toBe(40)
    expect(b.casaDe('Goblin')).toEqual({ col: 7, row: 5 })
    expect(nivelDaCarga(b, kit, 'Vagn')).toBe(2)
  })
})

describe('3. Repulsão e Atração: empurra e puxa 2, colisão 10, vantagem no puxado', () => {
  it('a Repulsão recusa o Orc (nem Polarizado nem Metálico); o Goblin é empurrado contra a parede: anda 1 e toma 10', () => {
    const { vagn, kit } = vagnComOKit()
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 }, Orc: { col: 4, row: 5 } }, [{ col: 8, row: 5 }])
    const vez = naVezDe(b, 'Vagn')
    const repulsao = cartaoDo(kit, 'repulsaoViolenta')
    expect(b.loja.getState().motivoDoAgir(CENA, MESTRE, vez, usar(b, repulsao, ['Orc']))).not.toBeNull()
    b.fila.push(5)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, repulsao, ['Goblin']))).toBe(true)
    expect(b.casaDe('Goblin')).toEqual({ col: 7, row: 5 })
    expect(HP - b.hpDe('Goblin')).toBe(10)
    expect(registro(b)).toContain('bateu na parede: 10')
  })

  it('a parede da sala secreta segura o Goblin, e só o mestre lê "parede"; na tela da jogadora a prévia sempre diz que pode mudar', () => {
    const { vagn, kit } = vagnComOKit()
    const { goblin } = goblinArmado()
    const empurrar = (parede: Casa): { mestre: string; jogadora: string; casa: Casa | undefined; levou: number } => {
      const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 } }, [parede], [], true)
      const vez = naVezDe(b, 'Vagn')
      b.fila.push(5)
      expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'repulsaoViolenta'), ['Goblin']))).toBe(true)
      const fichas = [vagn, goblin].map(({ id }) => id)
      const jogadora = registroParaJogador(cena(b.loja).registro, { playerId: 'jogador_1', minhaVez: false, tokensNoRecorte: new Set([b.token('Vagn'), b.token('Goblin')]), personagensVisiveis: new Set(fichas), npcs: new Set() })
      return { mestre: registro(b), jogadora: jogadora.map((linha) => linha.texto).join('\n'), casa: b.casaDe('Goblin'), levou: HP - b.hpDe('Goblin') }
    }
    const [aUmaCasa, colada] = [empurrar({ col: 8, row: 5 }), empurrar({ col: 7, row: 5 })]
    expect([aUmaCasa.casa, aUmaCasa.levou, colada.casa, colada.levou]).toEqual([{ col: 7, row: 5 }, 10, { col: 6, row: 5 }, 10])
    expect(aUmaCasa.mestre).toContain('empurrado 1 casa (parede); bateu na parede: 10')
    expect(aUmaCasa.jogadora).toContain('empurrado 1 casa')
    expect(colada.jogadora).toContain('não saiu do lugar')
    for (const { jogadora } of [aUmaCasa, colada]) expect(jogadora).not.toMatch(/parede|não tinha|; *$|;;/)

    const mover = { quem: 'alvo', rumo: 'longe', casas: 2, colisao: 10 } as const
    const [quemUsa, alvo] = [{ tokenId: 'v', nome: 'Vagn', ficha: { col: 5, row: 5, tamanho: 1 } }, { tokenId: 'g', nome: 'Goblin', ficha: { col: 6, row: 5, tamanho: 1 } }]
    const inteiro = { segmentos: [], colunas: LADO, linhas: LADO, grade: GRADE }
    expect(previaDoMover(mover, quemUsa, alvo, inteiro, [quemUsa, alvo])).toBe('Goblin: empurrado 2 casas')
    expect(previaDoMover(mover, quemUsa, alvo, comoATelaDela(inteiro), [quemUsa, alvo])).toBe('Goblin: empurrado 2 casas (pode mudar)')
  })

  it('o empurrão que não anda diz a mesma frase contra a parede, a borda e outra ficha; o choque com a ficha que a jogadora não vê não entra na linha dela, também na comprida', () => {
    const { goblin } = goblinArmado()
    const empurrar = (casas: Record<string, Casa>, paredes: readonly Casa[] = [], nomeDaTecnica?: string) => {
      const { vagn, kit } = vagnComOKit()
      const repulsao = cartaoDo(kit, 'repulsaoViolenta')
      const doVagn = nomeDaTecnica === undefined ? vagn : { ...vagn, abas: { ...vagn.abas, [ABA_DAS_TECNICAS]: (vagn.abas[ABA_DAS_TECNICAS] ?? []).map((cartao) => (cartao.id === repulsao.id ? { ...cartao, nome: nomeDaTecnica } : cartao)) } }
      const b = batalhaNoMapa([{ ficha: doVagn, lado: 'a' }, { ficha: goblin, lado: 'b' }, ...(casas.Orc === undefined ? [] : [{ ficha: orc(), lado: 'b' as const }])], casas, paredes)
      const vez = naVezDe(b, 'Vagn')
      b.fila.push(5)
      expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, repulsao, ['Goblin']))).toBe(true)
      /** A linha do golpe para a jogadora que tem `naTela` na tela. */
      const jogadora = (naTela: readonly string[]): string =>
        registroParaJogador(cena(b.loja).registro, { playerId: 'jogador_1', minhaVez: false, tokensNoRecorte: new Set(naTela.map(b.token)), personagensVisiveis: new Set([vagn.id, goblin.id]), npcs: new Set() }).find((linha) => linha.texto.includes('Vagn usa'))?.texto ?? ''
      return { nome: repulsao.nome, mestre: cena(b.loja).registro.find((linha) => linha.texto.includes('Vagn usa'))?.texto ?? '', jogadora }
    }
    const vagnEGoblin = { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 } }
    const naBorda = { Vagn: { col: LADO - 2, row: 5 }, Goblin: { col: LADO - 1, row: 5 } }
    const parados = { parede: empurrar(vagnEGoblin, [{ col: 7, row: 5 }]), borda: empurrar(naBorda), ficha: empurrar({ ...vagnEGoblin, Orc: { col: 7, row: 5 } }) }
    for (const [onde, { mestre, jogadora }] of Object.entries(parados)) {
      for (const texto of [mestre, jogadora(['Vagn', 'Goblin'])]) {
        expect.soft(texto, onde).toContain('não saiu do lugar')
        expect.soft(texto, onde).not.toContain('não tinha')
      }
    }

    const choque = 'Goblin e Orc se chocam: 10 em cada'
    const comOOrc = { ...vagnEGoblin, Orc: { col: 8, row: 5 } }
    const curta = empurrar(comOOrc)
    expect(curta.mestre).toContain(`empurrado 1 casa; ${choque}`)
    expect(curta.jogadora(['Vagn', 'Goblin', 'Orc']), 'à vista').toBe(curta.mestre)
    const semOChoque = curta.mestre.replace(`; ${choque}`, '')
    expect(curta.jogadora(['Vagn', 'Goblin'])).toBe(semOChoque)
    const nomeComprido = curta.nome.padEnd(curta.nome.length + 195 - semOChoque.length, 'a')
    const comprida = empurrar(comOOrc, [], nomeComprido)
    expect(comprida.mestre.endsWith('…'), 'a do mestre passa do teto').toBe(true)
    expect(comprida.jogadora(['Vagn', 'Goblin'])).toBe(semOChoque.replace(curta.nome, nomeComprido))
  })

  it('o invocado que o choque derruba já saiu de toda tela: a linha diz isso à dona e a quem é do lado dela, e a mais ninguém', () => {
    const { vagn, kit } = vagnComOKit()
    const { goblin } = goblinArmado()
    const lobo = ficha('Lobo', { ...ATRIBUTOS, agilidade: 5 }, { hp: 10, sp: 0, escudo: 0 }, {})
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: lobo, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 }, Lobo: { col: 8, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    const antes = cena(b.loja)
    const [doLobo, doGoblin, doVagn] = ['Lobo', 'Goblin', 'Vagn'].map((nome) => antes.turnos.cartas.find((carta) => carta.tokenId === b.token(nome)))
    if (doLobo === undefined || doLobo.personagemId === null || doGoblin === undefined || doGoblin.personagemId === null || doVagn === undefined || doVagn.personagemId === null) throw new Error('sem a carta de alguém')
    const invocado = { tokenId: doLobo.tokenId, personagemId: doLobo.personagemId, donoTokenId: doGoblin.tokenId, donoPersonagemId: doGoblin.personagemId, cartaoId: 'lobos', opcao: 'lobos', ultra: false, nome: 'Lobo', blocos: 0, dano: 0, pedidoId: 'pedido', linhaDoPedido: 'linha', linhaId: 'linha' }
    b.loja.setState({ cenas: { [CENA]: { ...antes, turnos: { ...antes.turnos, cartas: antes.turnos.cartas.filter((carta) => carta !== doLobo), invocados: [invocado] } } } })
    b.fila.push(5)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'repulsaoViolenta'), ['Goblin']))).toBe(true)
    expect(cena(b.loja).turnos.invocados, 'o Lobo saiu na mesma ação').toEqual([])
    /** A linha para quem tem esta ficha (ou é aliada dela); o Lobo, que já saiu do mapa, não está na tela de ninguém. */
    const paraQuemTem = (personagemId: string): string =>
      registroParaJogador(cena(b.loja).registro, { playerId: 'jogador_1', minhaVez: false, tokensNoRecorte: new Set(['Vagn', 'Goblin'].map(b.token)), personagensVisiveis: new Set([personagemId]), npcs: new Set() }).map((linha) => linha.texto).join('\n')
    expect(paraQuemTem(doGoblin.personagemId), 'a dona').toMatch(/empurrado 1 casa; Goblin e Lobo se chocam: 10 em cada.* · Lobo saiu do mapa/)
    const deOutroLado = paraQuemTem(doVagn.personagemId)
    expect(deOutroLado).toContain('empurrado 1 casa')
    expect(deOutroLado).not.toMatch(/Lobo|saiu do mapa/)
  })

  it.each([['na mesa', false], ['fora dela na hora da resposta', true]])('o golpe de área que esperava o sim vale pela tela da jogadora (%s): a parede escondida não tira ninguém, a que ela vê tira', (_onde, saiu) => {
    const { vagn } = vagnComOKit()
    const { goblin } = goblinArmado()
    const explosao: CartaoDaFicha = {
      ...tecnicaDoEditor('Explosão', goblin, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'todos', forma: { tipo: 'raio', casas: 8 } }, dano: golpe.dano === undefined ? undefined : { ...golpe.dano, base: { formula: String(DANO_DO_GOLPE) } } })),
      requisitos: { v: 1, usar: { todos: [{ id: 'req_sim', tipo: 'mestreDecide' }] } },
    }
    const doGoblin = { ...goblin, abas: { ...goblin.abas, [ABA_DAS_TECNICAS]: [explosao] } }
    const [escondida, aVista] = [{ col: 6, row: 5 }, { col: 11, row: 5 }]
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: orc(), lado: 'a' }, { ficha: doGoblin, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 8, row: 5 }, Orc: { col: 13, row: 5 } }, [escondida, aVista], [], true)
    const parede = { x1: aVista.col * GRADE, y1: 0, x2: aVista.col * GRADE, y2: LADO * GRADE }
    let naMesa = true
    const tela = { mapaDoAlcance: () => (naMesa ? { segmentos: [parede], colunas: LADO, linhas: LADO, grade: GRADE } : null) }
    const vez = naVezDe(b, 'Goblin')
    const pedido = usar(b, explosao, ['Vagn', 'Orc'], { alvos: ['Vagn', 'Orc'].map((nome) => ({ tokenId: b.token(nome), dano: DANO_DO_GOLPE })), foraDoAlcance: true })
    expect(b.loja.getState().agir(CENA, JOGADOR, vez, pedido, tela)).toBe(true)
    expect(cena(b.loja).turnos.golpes ?? [], 'ainda espera o mestre').toEqual([])
    naMesa = !saiu
    const [espera] = cena(b.loja).turnos.pedidosDeAjuda ?? []
    if (espera === undefined) throw new Error('o pedido ao mestre deveria estar esperando')
    expect(b.loja.getState().ajuda(CENA, MESTRE, { tipo: 'responderAjuda', ajudaId: espera.id, aceita: true })).toBe(true)
    expect(cena(b.loja).turnos.golpes?.flatMap((golpe) => golpe.alvos.map((alvo) => alvo.tokenId))).toEqual([b.token('Vagn')])
  })

  it('com o Campo em 3 (o valor da ficha, sem mexer na técnica) a Atração pega a 3 casas; o Goblin bate no Orc (10 em cada); o Orc puxado fica colado e reage ao Soco com desvantagem', () => {
    const { vagn, kit, soco } = vagnComOKit()
    // O mestre muda o Campo para 3 no cartão Campo Magnético, pelo Salvar do editor: as técnicas não mudam.
    const campo = cartaoDo(kit, 'campoMagnetico')
    const lido = lerMecanica(campo.mecanica)
    if (lido.tipo !== 'pecas') throw new Error('o Campo Magnético não leu')
    const maior = cartaoComAMecanica(campo, { ...lido.mecanica, pecas: [{ tipo: 'valor', valores: [{ nome: VALOR_DO_CAMPO, n: 3 }, { nome: VALOR_DA_PROFICIENCIA, n: 1 }] }] }, 'mestre', { personagem: vagn, sistema: SISTEMA_DO_TESTE })
    if (maior === null) throw new Error('o editor recusou o Campo 3')
    const vagnCampo3: Personagem = { ...vagn, abas: { ...vagn.abas, [ABA_DAS_TECNICAS]: (vagn.abas[ABA_DAS_TECNICAS] ?? []).map((cartao) => (cartao.id === campo.id ? maior : cartao)) } }
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagnCampo3, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 5, row: 5 }, Orc: { col: 7, row: 5 }, Goblin: { col: 8, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    b.fila.push(5, 5)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'atracaoBrutal'), ['Orc', 'Goblin']))).toBe(true)
    expect(b.casaDe('Orc')).toEqual({ col: 6, row: 5 })
    expect(b.casaDe('Goblin')).toEqual({ col: 7, row: 5 })
    expect([HP - b.hpDe('Goblin'), HP - b.hpDe('Orc')]).toEqual([10, 10])

    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, soco, ['Orc'], { alvos: [{ tokenId: b.token('Orc'), dano: DANO_DO_SOCO }] }))).toBe(true)
    b.fila.push(15, 3)
    const rolar: PedidoDeReacao = { tipo: 'rolar', golpeId: golpeQueEspera(b), tokenId: b.token('Orc'), modificador: 0 }
    expect(b.loja.getState().reagir(CENA, MESTRE, rolar)).toBe(true)
    expect(cena(b.loja).turnos.golpes?.[0]?.alvos[0]?.rolagem?.d20).toBe(3)
  })

  it('na área, o mais perto anda antes no puxão, qualquer que seja a ordem dos alvos (PLANO.md E3): o Goblin de trás não bate no Orc que ainda ia andar', () => {
    const { vagn, kit } = vagnComOKit()
    const campo = cartaoDo(kit, 'campoMagnetico')
    const lido = lerMecanica(campo.mecanica)
    if (lido.tipo !== 'pecas') throw new Error('o Campo Magnético não leu')
    const maior = cartaoComAMecanica(campo, { ...lido.mecanica, pecas: [{ tipo: 'valor', valores: [{ nome: VALOR_DO_CAMPO, n: 3 }, { nome: VALOR_DA_PROFICIENCIA, n: 1 }] }] }, 'mestre', { personagem: vagn, sistema: SISTEMA_DO_TESTE })
    if (maior === null) throw new Error('o editor recusou o Campo 3')
    const vagnCampo3: Personagem = { ...vagn, abas: { ...vagn.abas, [ABA_DAS_TECNICAS]: (vagn.abas[ABA_DAS_TECNICAS] ?? []).map((cartao) => (cartao.id === campo.id ? maior : cartao)) } }
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagnCampo3, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 5, row: 5 }, Orc: { col: 7, row: 5 }, Goblin: { col: 8, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    b.fila.push(5, 5)
    // O de trás escolhido primeiro: sem a ordem, ele batia no Orc parado e ficava na casa 8.
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'atracaoBrutal'), ['Goblin', 'Orc']))).toBe(true)
    expect(b.casaDe('Orc')).toEqual({ col: 6, row: 5 })
    expect(b.casaDe('Goblin')).toEqual({ col: 7, row: 5 })
  })
})

describe('4. Âncora Magnética: com Carga 1 resiste com vantagem', () => {
  /** O Orc com o kit (e a Âncora) e a Carga de partida pedida; a Atração do Vagn o puxa de 2 casas. */
  function puxarOOrc(cargaDoOrc: number): Batalha {
    const { vagn, kit } = vagnComOKit()
    const doOrc = fichaComOKitMagnetico(orc(), SISTEMA_DO_TESTE, { cargaInicial: cargaDoOrc })
    if (typeof doOrc === 'string') throw new Error(doOrc)
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: doOrc.personagem, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Orc: { col: 7, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    expect(nivelDaCarga(b, doOrc, 'Orc')).toBe(cargaDoOrc)
    b.fila.push(5, 18)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'atracaoBrutal'), ['Orc']))).toBe(true)
    return b
  }

  it('Carga 1: rola 2 d20 e fica o 18, passa e não sai do lugar; Carga 0: fica o 5 e é puxado até colar', () => {
    expect(puxarOOrc(1).casaDe('Orc')).toEqual({ col: 7, row: 5 })
    expect(puxarOOrc(0).casaDe('Orc')).toEqual({ col: 6, row: 5 })
  })
})

describe('5. Campo de Arrasto: a zona por 2 rodadas', () => {
  it('o Goblin dentro falha e fica Arrastado: o Sabre ataca com desvantagem, anda a metade, a Pistola Metálico não fere o Vagn; a zona some na vez do Vagn da rodada 3', () => {
    const { vagn, kit } = vagnComOKit(1)
    const { goblin, golpe } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    b.fila.push(5)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'campoDeArrasto'), ['Goblin']))).toBe(true)
    expect(cena(b.loja).turnos.zonas).toHaveLength(1)
    expect(selosDe(b, 'Goblin')).toContain('Arrastado')
    expect(selosDe(b, 'Vagn')).toContain('Proteção Magnética')

    const vezDoGoblin = naVezDe(b, 'Goblin')
    const { turnos, regras } = cena(b.loja)
    const cartaDoGoblin = turnos.cartas.find((carta) => carta.nome === 'Goblin')
    if (cartaDoGoblin === undefined) throw new Error('sem a carta do Goblin')
    const blocos = (selos: typeof turnos.selos) => acoesDaCarta({ turnos: { ...turnos, selos }, carta: cartaDoGoblin, personagem: goblin, sistema: SISTEMA_DO_TESTE, regras }).blocos.limite
    const semNada = blocos([])
    if (semNada === null) throw new Error('o Goblin sem limite de blocos')
    expect(blocos(turnos.selos)).toBe(Math.floor(semNada / 2))

    // O Sabre de Ferro: o Vagn reage com vantagem (2 d20, fica o maior).
    const comArma = (vaga: CarriedItem): Partial<Extract<PedidoDeAcao, { tipo: 'habilidade' }>> => ({ armaId: `${PREFIXO_DA_ARMA_DA_MOCHILA}${vaga.id}`, alvos: [{ tokenId: b.token('Vagn'), dano: DANO_DO_GOLPE }] })
    expect(b.loja.getState().agir(CENA, MESTRE, vezDoGoblin, usar(b, golpe, ['Vagn'], comArma(SABRE)))).toBe(true)
    b.fila.push(3, 15)
    expect(b.loja.getState().reagir(CENA, MESTRE, { tipo: 'rolar', golpeId: golpeQueEspera(b), tokenId: b.token('Vagn'), modificador: 0 })).toBe(true)
    expect(cena(b.loja).turnos.golpes?.[0]?.alvos[0]?.rolagem?.d20).toBe(15)
    expect(b.loja.getState().reagir(CENA, MESTRE, { tipo: 'passar', golpeId: golpeQueEspera(b), tokenId: b.token('Vagn') })).toBe(true)
    const depoisDoSabre = b.hpDe('Vagn')

    // Rodada 2: a Pistola de Ferro (à distância, Metálico) fica suspensa na Proteção Magnética.
    const vezDoGoblin2 = proximaVezDe(b, 'Goblin')
    expect(cena(b.loja).turnos.zonas).toHaveLength(1)
    expect(b.loja.getState().agir(CENA, MESTRE, vezDoGoblin2, usar(b, golpe, ['Vagn'], comArma(PISTOLA)))).toBe(true)
    naoReage(b, 'Vagn')
    expect(b.hpDe('Vagn')).toBe(depoisDoSabre)

    proximaVezDe(b, 'Vagn')
    expect(cena(b.loja).turnos.zonas ?? []).toHaveLength(0)
    expect(selosDe(b, 'Vagn')).not.toContain('Proteção Magnética')
  })

  // L7d (n): o K conferido contra docs/design/kit-magnetico/PLANO.md §7, 5 ("quem entra testa"; "o Desfazer devolve tudo").
  it('L7d (n): o Desfazer do Campo devolve tudo (a zona, o Arrastado, a Proteção e o SP); o Orc que entra andando na zona testa Espírito e fica Arrastado', () => {
    const { vagn, kit } = vagnComOKit(1)
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 }, Orc: { col: 12, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    const spAntes = b.spDe('Vagn')
    b.fila.push(5)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'campoDeArrasto'), ['Goblin']))).toBe(true)
    const linha = cena(b.loja).registro.find((candidata) => candidata.texto.startsWith('Vagn usa Campo de Arrasto'))
    expect(linha === undefined ? false : b.loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect([cena(b.loja).turnos.zonas ?? [], selosDe(b, 'Goblin'), selosDe(b, 'Vagn')]).toEqual([[], [], []])
    expect(b.spDe('Vagn')).toBe(spAntes)

    b.fila.push(5)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'campoDeArrasto'), ['Goblin']))).toBe(true)
    expect(selosDe(b, 'Orc')).not.toContain('Arrastado')
    b.fila.push(5)
    b.andar('Orc', { col: 7, row: 5 })
    expect(selosDe(b, 'Orc')).toContain('Arrastado')
    expect(registro(b)).toMatch(/Orc.*Espírito/)
  })
})

describe('6. Passo de Tração (L7f): a casa escolhida pelo chão, com o "há metal ali?"', () => {
  it('recusa a casa do Orc (sem metal) sem cobrar; na casa colada no Goblin Metálico, anda 3 casas e paga 10 de SP', () => {
    const { vagn, kit } = vagnComOKit()
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 2, row: 5 }, Goblin: { col: 6, row: 5 }, Orc: { col: 2, row: 8 } })
    const vez = naVezDe(b, 'Vagn')
    const passo = cartaoDo(kit, 'passoDeTracao')
    const sp = b.spDe('Vagn')
    expect(b.loja.getState().motivoDoAgir(CENA, MESTRE, vez, usar(b, passo, [], { ponto: { col: 2, row: 8 } }))).toBe(MOTIVO_SEM_METAL)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, passo, [], { ponto: { col: 5, row: 5 } }))).toBe(true)
    expect([b.casaDe('Vagn'), sp - b.spDe('Vagn')]).toEqual([{ col: 5, row: 5 }, 10])
  })
  it('na casa do próprio Goblin, anda até colar nele (a ficha não atravessa a outra)', () => {
    const { vagn, kit } = vagnComOKit()
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }], { Vagn: { col: 2, row: 5 }, Goblin: { col: 5, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'passoDeTracao'), [], { ponto: { col: 5, row: 5 } }))).toBe(true)
    expect(b.casaDe('Vagn')).toEqual({ col: 4, row: 5 })
  })
  it('L7h: o objeto Metálico do mapa conta como metal: a casa colada na grade de ferro passa; longe dela, a recusa diz o objeto', () => {
    const { vagn, kit } = vagnComOKit()
    // Só o Orc (sem metal) na luta; a grade de ferro na casa (5, 7), duas abaixo do caminho do Vagn.
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 2, row: 5 }, Orc: { col: 12, row: 12 } }, [], [{ col: 5, row: 7 }])
    const vez = naVezDe(b, 'Vagn')
    const passo = cartaoDo(kit, 'passoDeTracao')
    expect(b.loja.getState().motivoDoAgir(CENA, MESTRE, vez, usar(b, passo, [], { ponto: { col: 4, row: 4 } }))).toBe(MOTIVO_SEM_METAL)
    expect(MOTIVO_SEM_METAL).toContain('ou um objeto Metálico')
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, passo, [], { ponto: { col: 4, row: 6 } }))).toBe(true)
    expect(b.casaDe('Vagn')).toEqual({ col: 4, row: 6 })
  })
})

/**
 * G1 e G2 (docs/design/kit-magnetico/PLANO.md §10): a Carga de uma ficha inventada que sobe ao acertar corpo a corpo em quem
 * é Metálico, ao apanhar de arma Metálica e ao apanhar de quem é Metálico na ficha, com o teto da rodada somando tudo.
 */
function cargaDoTeto(sobePorRodada?: number): { cartao: CartaoDaFicha; id: string } {
  const acumulador = {
    v: VERSAO_DO_ACUMULADOR,
    id: 'acu_carga_teto',
    nome: 'Carga Magnética',
    maximo: 3,
    sobe: [
      { quando: 'acerta', quanto: 1, se: { em: 'corpo', etiqueta: 'Metálico', etiquetaEm: 'alvo' } },
      { quando: 'apanha', quanto: 1, se: { em: 'todo', etiqueta: 'Metálico' } },
      { quando: 'apanha', quanto: 1, se: { em: 'todo', etiqueta: 'Metálico', etiquetaEm: 'quemUsa' } },
    ],
    desce: [{ quando: 'fimDaBatalha' }],
    ganho: { ganho: 'nada' },
    ...(sobePorRodada === undefined ? {} : { sobePorRodada }),
  } satisfies AcumuladorDaFicha
  return { cartao: { ...novoCartao('Carga Magnética'), acumulador: { ...acumulador } }, id: acumulador.id }
}

describe('G1: o teto da rodada soma todas as regras de subir', () => {
  it('acerto corpo a corpo no Metálico e dano da arma Metálica na mesma rodada sobem 1 com o teto 1; na rodada seguinte sobe de novo', () => {
    const base = ficha('Vagn', { ...ATRIBUTOS, agilidade: 40 }, { hp: HP, sp: 500, escudo: 0 }, {})
    const soco = tecnicaDoEditor('Soco', base, (golpe) => ({ ...golpe, versao: 6, acao: 'livre', custos: [], alvo: { ...golpe.alvo, corpoACorpo: true }, dano: golpe.dano === undefined ? undefined : { ...golpe.dano, base: { formula: String(DANO_DO_SOCO) } } }))
    const carga = cargaDoTeto(1)
    const { goblin, golpe } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: comAs(base, [soco, carga.cartao]), lado: 'a' }, { ficha: goblin, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 } })
    const nivel = (): number => {
      const carta = cena(b.loja).turnos.cartas.find((candidata) => candidata.nome === 'Vagn')
      return nivelDoAcumulador(carta === undefined || carta.personagemId === null ? undefined : cena(b.loja).turnos.combate?.[carta.personagemId], carga.id)
    }
    const socar = (vez: VezEsperada): void => {
      expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, soco, ['Goblin'], { alvos: [{ tokenId: b.token('Goblin'), dano: DANO_DO_SOCO }] }))).toBe(true)
      naoReage(b, 'Goblin')
    }
    socar(naVezDe(b, 'Vagn'))
    expect(nivel()).toBe(1)
    const vezDoGoblin = naVezDe(b, 'Goblin')
    expect(b.loja.getState().agir(CENA, MESTRE, vezDoGoblin, usar(b, golpe, ['Vagn'], { armaId: `${PREFIXO_DA_ARMA_DA_MOCHILA}${SABRE.id}`, alvos: [{ tokenId: b.token('Vagn'), dano: DANO_DO_GOLPE }] }))).toBe(true)
    naoReage(b, 'Vagn')
    expect([nivel(), registro(b).includes('já subiu 1 nesta rodada')]).toEqual([1, true])
    socar(proximaVezDe(b, 'Vagn'))
    expect(nivel()).toBe(2)
  })
})

describe('G2: a etiqueta na ficha de quem ataca sobe a Carga de quem apanha', () => {
  it('o Golem de armadura Metálica (na ficha, sem arma) soca o Vagn: Carga +1; o Orc sem etiqueta soca: nada', () => {
    const base = ficha('Vagn', { ...ATRIBUTOS, agilidade: 40 }, { hp: HP, sp: 500, escudo: 0 }, {})
    const carga = cargaDoTeto()
    const golemBase: Personagem = { ...ficha('Golem', { ...ATRIBUTOS, agilidade: 20 }, { hp: HP, sp: 200, escudo: 0 }, {}), etiquetas: ['Metálico'] }
    const socoDe = (dono: Personagem): CartaoDaFicha => tecnicaDoEditor('Soco', dono, (golpe) => ({ ...golpe, versao: 6, acao: 'livre', custos: [], alvo: { ...golpe.alvo, corpoACorpo: true }, dano: golpe.dano === undefined ? undefined : { ...golpe.dano, base: { formula: String(DANO_DO_SOCO) } } }))
    const socoDoGolem = socoDe(golemBase)
    const orcBase = orc()
    const socoDoOrc = socoDe(orcBase)
    const b = batalhaNoMapa(
      [
        { ficha: comAs(base, [carga.cartao]), lado: 'a' },
        { ficha: comAs(golemBase, [socoDoGolem]), lado: 'b' },
        { ficha: comAs(orcBase, [socoDoOrc]), lado: 'b' },
      ],
      { Vagn: { col: 5, row: 5 }, Golem: { col: 6, row: 5 }, Orc: { col: 4, row: 5 } },
    )
    const nivel = (): number => {
      const carta = cena(b.loja).turnos.cartas.find((candidata) => candidata.nome === 'Vagn')
      return nivelDoAcumulador(carta === undefined || carta.personagemId === null ? undefined : cena(b.loja).turnos.combate?.[carta.personagemId], carga.id)
    }
    expect(b.loja.getState().agir(CENA, MESTRE, naVezDe(b, 'Orc'), usar(b, socoDoOrc, ['Vagn'], { alvos: [{ tokenId: b.token('Vagn'), dano: DANO_DO_SOCO }] }))).toBe(true)
    naoReage(b, 'Vagn')
    expect(nivel()).toBe(0)
    expect(b.loja.getState().agir(CENA, MESTRE, naVezDe(b, 'Golem'), usar(b, socoDoGolem, ['Vagn'], { alvos: [{ tokenId: b.token('Vagn'), dano: DANO_DO_SOCO }] }))).toBe(true)
    naoReage(b, 'Vagn')
    expect(nivel()).toBe(1)
  })
})

describe('L4 (ACU): a pergunta na batalha do subir do acumulador', () => {
  it('acerta + Sim sobe; acerta + Não (ou sem resposta, o padrão Não) não sobe; erra + Sim não sobe', () => {
    const base = ficha('Vagn', { ...ATRIBUTOS, agilidade: 40 }, { hp: HP, sp: 500, escudo: 0 }, {})
    const soco = tecnicaDoEditor('Soco', base, (golpe) => ({ ...golpe, versao: 6, acao: 'livre', custos: [], alvo: { ...golpe.alvo, corpoACorpo: true }, dano: golpe.dano === undefined ? undefined : { ...golpe.dano, base: { formula: String(DANO_DO_SOCO) } } }))
    // O pedido do jogador do dono: só sobe quando ele acerta e responde Sim ("o personagem tinha algo magnético").
    const acumulador: AcumuladorDaFicha = {
      v: VERSAO_DO_ACUMULADOR,
      id: 'acu_carga',
      nome: 'Carga Magnética',
      maximo: 3,
      sobe: [{ quando: 'acerta', quanto: 1, pergunta: { texto: 'O alvo tem algo magnético?', padrao: false } }],
      desce: [{ quando: 'fimDaBatalha' }],
      ganho: { ganho: 'nada' },
    }
    const carga: CartaoDaFicha = { ...novoCartao('Carga Magnética'), acumulador: { ...acumulador } }
    const b = batalhaNoMapa([{ ficha: comAs(base, [soco, carga]), lado: 'a' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 5, row: 5 }, Orc: { col: 6, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    const chave = chaveDaPerguntaDaSubida(acumulador.id, 0)
    const nivel = (): number => {
      const carta = cena(b.loja).turnos.cartas.find((candidata) => candidata.nome === 'Vagn')
      return nivelDoAcumulador(carta === undefined || carta.personagemId === null ? undefined : cena(b.loja).turnos.combate?.[carta.personagemId], acumulador.id)
    }
    const socar = (resposta?: 'sim' | 'nao'): void => {
      const respostas = resposta === undefined ? {} : { respostas: { [chave]: resposta } }
      expect(b.loja.getState().agir(CENA, JOGADOR, vez, usar(b, soco, ['Orc'], { alvos: [{ tokenId: b.token('Orc'), dano: DANO_DO_SOCO }], ...respostas }))).toBe(true)
    }
    socar('nao')
    naoReage(b, 'Orc')
    expect(nivel()).toBe(0)
    socar()
    naoReage(b, 'Orc')
    expect(nivel()).toBe(0)
    socar('sim')
    naoReage(b, 'Orc')
    expect(nivel()).toBe(1)
    expect(registro(b)).toContain('«O alvo tem algo magnético?» Não')
    // Erra: o Orc rola a esquiva e passa (o golpe não tira vida); a resposta Sim não basta.
    const vidaAntes = b.hpDe('Orc')
    socar('sim')
    b.fila.push(20, 1)
    expect(b.loja.getState().reagir(CENA, MESTRE, { tipo: 'rolar', golpeId: golpeQueEspera(b), tokenId: b.token('Orc'), modificador: 0 })).toBe(true)
    expect(b.hpDe('Orc')).toBe(vidaAntes)
    expect(nivel()).toBe(1)
  })
})

/**
 * Dados 3D, E3 (docs/design/dados-3d/PLANO.md): os testes que eram só texto na linha do golpe saem também como efeito
 * 'teste' (a mesa 3D da tela), com o MESMO d20 do registro: a fila de dados fixos acaba vazia (nenhum d20 a mais).
 */
describe('Dados 3D, E3: zona, disputa, Mover e requisito viram efeito teste', () => {
  const nomeDo = (id: string): string => SISTEMA_DO_TESTE.atributos.find((atributo) => atributo.id === id)?.nome ?? id
  const ultimoSeq = (b: Batalha): number => Math.max(0, ...(cena(b.loja).efeitos ?? []).map((efeito) => efeito.seq))
  const loteDepois = (b: Batalha, seq: number): EfeitoDaBatalha[] => (cena(b.loja).efeitos ?? []).filter((efeito) => efeito.seq > seq)
  const tipos = (lote: readonly EfeitoDaBatalha[]): string[] => lote.map((efeito) => (efeito.tipo === 'teste' ? `teste:${efeito.origem}` : efeito.tipo))
  const testesDo = (lote: readonly EfeitoDaBatalha[], origem: string) => lote.flatMap((efeito) => (efeito.tipo === 'teste' && efeito.origem === origem ? [efeito.testes] : []))

  it('zona: o Campo de Arrasto nasce com o Goblin e o Orc dentro: UM efeito "zona" com os 2 testes de Espírito, depois do golpe', () => {
    const { vagn, kit } = vagnComOKit(1)
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }, { ficha: orc(), lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 }, Orc: { col: 4, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    const seq = ultimoSeq(b)
    b.fila.push(5, 5)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'campoDeArrasto'), ['Goblin']))).toBe(true)
    expect(b.fila).toEqual([])
    const lote = loteDepois(b, seq)
    expect(tipos(lote).filter((tipo) => tipo.startsWith('teste'))).toEqual(['teste:zona'])
    expect(tipos(lote).indexOf('teste:zona')).toBe(tipos(lote).indexOf('golpe') + 1)
    const [testes] = testesDo(lote, 'zona')
    expect(testes?.map((teste) => teste.tokenId).sort()).toEqual([b.token('Goblin'), b.token('Orc')].sort())
    expect(testes?.every((teste) => teste.lado === 'alvo' && teste.atributo === nomeDo('espirito') && teste.d20 === 5 && teste.contra.tipo === 'cd' && !teste.passou)).toBe(true)
  })

  it('disputa ao usar: a Atração no Orc com a Âncora (Carga 1) sai logo depois do golpe, com o 18 que ficou e o 5 da vantagem', () => {
    const { vagn, kit } = vagnComOKit()
    const doOrc = fichaComOKitMagnetico(orc(), SISTEMA_DO_TESTE, { cargaInicial: 1 })
    if (typeof doOrc === 'string') throw new Error(doOrc)
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: doOrc.personagem, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Orc: { col: 7, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    const seq = ultimoSeq(b)
    b.fila.push(5, 18)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'atracaoBrutal'), ['Orc']))).toBe(true)
    expect(b.fila).toEqual([])
    const lote = loteDepois(b, seq)
    expect(tipos(lote).indexOf('teste:disputa')).toBe(tipos(lote).indexOf('golpe') + 1)
    expect(testesDo(lote, 'disputa')).toEqual([[{ tokenId: b.token('Orc'), lado: 'alvo', atributo: nomeDo('forca'), d20: 18, outro: 5, modificador: expect.any(Number), total: expect.any(Number), contra: { tipo: 'cd', cd: expect.any(Number) }, passou: true }]])
  })

  it('disputa ao usar que o Orc resistiu: a tela não desenha "ESQUIVOU 0" sobre ele depois da caixa "Resistiu" (achado da C3)', () => {
    const { vagn, kit } = vagnComOKit()
    const doOrc = fichaComOKitMagnetico(orc(), SISTEMA_DO_TESTE, { cargaInicial: 1 })
    if (typeof doOrc === 'string') throw new Error(doOrc)
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: doOrc.personagem, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Orc: { col: 7, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    const seq = ultimoSeq(b)
    b.fila.push(5, 18)
    expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, cartaoDo(kit, 'atracaoBrutal'), ['Orc']))).toBe(true)
    expect(b.fila).toEqual([])
    const lote = loteDepois(b, seq)
    expect(testesDo(lote, 'disputa').flat().map((teste) => teste.passou)).toEqual([true])
    expect(lote.filter((efeito) => efeito.tipo === 'dano' && efeito.saida === 'esquiva')).toEqual([])
    // O motor e o registro não mudam: o alvo segue "não pegou: nada acontece".
    expect(registro(b)).toContain('não pegou: nada acontece')
  })

  it('Mover: o Punho de Massa (Repulsão) no Goblin que não reage: o teste de Força do Mover sai depois do dano, falhou', () => {
    const { vagn, kit } = vagnComOKit(3)
    const { goblin } = goblinArmado()
    const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: goblin, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 } })
    const vez = naVezDe(b, 'Vagn')
    const punho = cartaoDo(kit, 'punhoDeMassa')
    const respostas = { [chaveDaPerguntaDaPeca(0)]: 'Repulsão', [chaveDaResposta(idDoGastoDaCarga(punho))]: 2 }
    expect(b.loja.getState().agir(CENA, JOGADOR, vez, usar(b, punho, ['Goblin'], { respostas }))).toBe(true)
    const seq = ultimoSeq(b)
    b.fila.push(5)
    naoReage(b, 'Goblin')
    expect(b.fila).toEqual([])
    const lote = loteDepois(b, seq)
    expect(tipos(lote)).toEqual(['dano', 'teste:mover'])
    expect(testesDo(lote, 'mover')).toEqual([[expect.objectContaining({ tokenId: b.token('Goblin'), lado: 'alvo', atributo: nomeDo('forca'), d20: 5, contra: { tipo: 'cd', cd: expect.any(Number) }, passou: false })]])
  })

  it('requisito: o teste de Percepção CD 12 do Golpe sai ANTES do golpe quando passa, e sozinho (sem golpe) quando falha', () => {
    const comRequisito = (base: CartaoDaFicha): CartaoDaFicha => ({ ...base, requisitos: { v: 1, usar: { todos: [{ id: 'req_e3', tipo: 'teste', atributo: { id: 'percepcao', nome: nomeDo('percepcao') }, cd: 12, seFalhar: 'perdeAAcao' }] } } })
    for (const { d20, passou } of [{ d20: 20, passou: true }, { d20: 1, passou: false }]) {
      const { vagn } = vagnComOKit()
      const { goblin, golpe } = goblinArmado()
      const comTeste = comRequisito(golpe)
      const b = batalhaNoMapa([{ ficha: vagn, lado: 'a' }, { ficha: { ...goblin, abas: { ...goblin.abas, [ABA_DAS_TECNICAS]: [comTeste] } }, lado: 'b' }], { Vagn: { col: 5, row: 5 }, Goblin: { col: 6, row: 5 } })
      const vez = naVezDe(b, 'Goblin')
      const seq = ultimoSeq(b)
      b.fila.push(d20)
      expect(b.loja.getState().agir(CENA, MESTRE, vez, usar(b, comTeste, ['Vagn']))).toBe(true)
      expect(b.fila).toEqual([])
      const lote = loteDepois(b, seq)
      expect(passou ? tipos(lote).slice(0, 2) : tipos(lote)).toEqual(passou ? ['teste:requisito', 'golpe'] : ['teste:requisito'])
      expect(testesDo(lote, 'requisito')).toEqual([[expect.objectContaining({ tokenId: b.token('Goblin'), lado: 'quemUsa', atributo: nomeDo('percepcao'), d20, contra: { tipo: 'cd', cd: 12 }, passou })]])
    }
  })
})

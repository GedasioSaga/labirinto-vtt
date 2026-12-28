/**
 * B33 (28/12/2026): A MIRA CONTA O CORTE DO ALVO. Ela dizia o golpe cheio em quem tinha corte em % ou em número (a forma −20%,
 * o Vulnerável +25%, o "recebe +10"), e o golpe tirava outro tanto. No mestre, o número da linha é a vida que o golpe da store
 * tira, com a marca, a guarda e o dano dividido; na janela da batalha também. Na jogadora, só o que ela pode saber: o número
 * quando a condição está à vista; aviso sem número quando a regra é do outro lado; e nada sobre o que só a ficha do NPC conta.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { espelhoOP, aplicarPedidoOP } from '../../../batalhaJanela/espelhoOP'
import { MesaDaBatalha } from '../../../batalhaJanela/MesaDaBatalha'
import { lerPedido } from '../../../batalhaJanela/protocolo'
import type { PedidoDaMesa } from '../../../batalhaJanela/tipos'
import { ANULA_DE_PARTIDA, type RegraDoAnula } from '../../../lib/batalha/anulaODano'
import type { SeloDaBatalha, SeloDoGolpe } from '../../../lib/batalha/combate'
import { ficha } from '../../../lib/batalha/fichasDaFatiaB.testkit'
import { criarMarca } from '../../../lib/batalha/marca'
import type { MecanicaV1 } from '../../../lib/batalha/mecanica/modelo'
import { criarSelo } from '../../../lib/batalha/selos'
import { combatentesIniciais, turnosVazios, type AutorDaAcao } from '../../../lib/batalha/turnos'
import { vistaParaJogador } from '../../../lib/batalha/vistaDoJogador'
import type { PecaDaCondicao, PrazoDaCondicao } from '../../../lib/condicoes/modelo'
import { pedidoComACondicao } from '../../../lib/condicoes/seloResultante'
import { comAs, comDano, passivaComGatilho, tecnica } from '../../../lib/laboratorio/personas.testkit'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../../../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../../../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../../../lib/treino/mesaEmMemoria'
import { lerEstadoParaJogador } from '../../../net/protocoloDaBatalha'
import { cortesDosSelos, danoPelosCortes } from '../../../regras/batalha/cortesDoDano'
import { useMiraNoMapa } from '../../../stores/batalha/miraNoMapa'
import { criarBatalhaStore } from '../../../stores/batalhaFabrica'
import { useBatalhaStore } from '../../../stores/batalhaStore'
import type { CondicaoPropria } from '../../../types/map'
import { CENA_DO_MAPA, entradaDoMapaDoMestre } from '../contratoDoCombate.testkit'
import { alvosDoRecorte, golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from '../dadosDoMenu'
import { alvosDaOrdem } from '../mesaDoMestre'
import { MiraDoGolpe, pedidoDoGolpe } from '../MiraDoGolpe'

const CENA = 'cena_dos_cortes'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DANO = 40
const DIVIDIDO = 71
const HP = 800
const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

/** O golpe que se divide entre até três, com um multiplicador: a conta inteira se divide no fim, ou só a base, antes de tudo (`somaInteira`). */
function entreTres(golpe: MecanicaV1, daBase: boolean): MecanicaV1 {
  const dano = comDano(golpe, DIVIDIDO)
  if (dano === undefined) throw new Error('o modelo não tem dano')
  const forma = { tipo: 'varios' as const, max: 3, dividirDano: true as const, ...(daBase ? { somaInteira: true as const } : {}) } // as const: os literais do modelo
  return { ...golpe, custos: [], alvo: { ...golpe.alvo, forma }, dano: { ...dano, multiplicadores: { ...dano.multiplicadores, extra: [{ nome: 'Fúria', vezes: 1.5 }] } } }
}

const atacante = ((): Personagem => {
  const base: Personagem = { ...ficha('Ágata', { ...ATRIBUTOS, agilidade: 40 }, { hp: 500, sp: 50, escudo: 0 }, {}), id: 'p_agata' }
  return comAs(base, [
    tecnica('Pancada', base, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, DANO) })),
    tecnica('Rajada', base, (golpe) => entreTres(golpe, false)),
    tecnica('Chuva', base, (golpe) => entreTres(golpe, true)),
  ])
})()
const bento = (abas: Record<string, CartaoDaFicha[]> = {}, ativos: string[] = []): Personagem => ({ ...ficha('Bento', ATRIBUTOS, { hp: HP, sp: 50, escudo: 0 }, abas, ativos), id: 'p_bento', tipo: 'npc' })
const outro = (nome: string): Personagem => ({ ...bento(), nome, id: `p_${nome}` })

const FORMA: CartaoDaFicha = { ...novoCartao('Resiliente'), id: 'forma_resiliente', campos: { acao: 'Livre', danoRecebido: '-20%' } }
const passiva = (dono: Personagem, regra: Partial<RegraDoAnula>): CartaoDaFicha =>
  passivaComGatilho('Corpo de Fumaça', dono, { quando: 'aoSerAtingido', vezes: 'sempre', efeitos: [{ tipo: 'anula', ...ANULA_DE_PARTIDA, por: 'sempre', ...regra }] })

const criada = (nome: string, peca: PecaDaCondicao, pilhas: Pick<PrazoDaCondicao, 'deNovo' | 'pilhasMultiplicam'> = { deNovo: 'renova' }): CondicaoPropria => ({
  id: `cond_${nome}`, nome, cor: '#3355aa', simbolo: 'olho', tipo: 'negativa', pecas: [peca], prazo: { modo: 'turnos', n: 3, teto: 5, ...pilhas }, saidas: [],
})
const FERROADO = criada('Ferroado', { tipo: 'danoCura', recV: 10, emNumero: { recV: true } }, { deNovo: 'pilha', pilhasMultiplicam: ['danoCura'] })
const CANSADO = criada('Cansado', { tipo: 'danoCura', cauV: -20 })
/** Metade do dano vai para quem pôs, a até 3 casas. */
const GUARDADO = criada('Guardado', { tipo: 'danoCura', guarda: { porcento: 50, casas: 3 } })
const VISADO = criada('Visado', { tipo: 'marca', mult: 3, quem: 'todos', sai: true, desvDesv: false })
/** Só o golpe de quem a pôs aproveita. */
const JURADO = criada('Jurado', { tipo: 'marca', mult: 3, quem: 'quemPos', sai: true, desvDesv: false })
const CRIADAS = [FERROADO, CANSADO, GUARDADO, VISADO, JURADO]

let raiz: HTMLDivElement
let root: Root

function golpeMirado(nome: string): GolpeNaTela {
  const achado = golpesDeHabilidade(atacante, SISTEMA_DO_TESTE, undefined, null, null).find((golpe) => golpe.nome === nome)
  if (achado === undefined) throw new Error('o menu não trouxe a técnica')
  return achado
}

/** O que a linha do alvo diz com o golpe mirado nele (e em `comEle`, no golpe de vários). */
function linhaDoAlvo(alvos: readonly AlvoNaMira[], tokenId: string, chave: string, golpe = golpeMirado('Pancada'), comEle: readonly string[] = []): string {
  act(() => {
    root.render(<MiraDoGolpe key={chave} golpe={golpe} carga={0} alvos={[...alvos]} onLancar={() => true} onVoltar={() => undefined} />)
  })
  const caixaDe = (dele: string) => raiz.querySelector<HTMLInputElement>(`input[type="checkbox"][data-alvo="${dele}"]`)
  for (const { tokenId: dele } of alvos) {
    const caixa = caixaDe(dele)
    if (caixa !== null && caixa.checked !== (dele === tokenId || comEle.includes(dele))) act(() => caixa.click())
  }
  return caixaDe(tokenId)?.closest('.bt-alvo')?.querySelector('.bt-alvo__conta')?.textContent ?? ''
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useMiraNoMapa.setState({ local: null, remotas: [], foco: null, lado: null })
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
})

describe('B33: na tela do mestre', () => {
  /** `comEle` = quem mais luta do lado do alvo: o primeiro é quem pôs as condições nele, e o golpe de vários marca todos. */
  interface Caso { alvo?: Personagem; noAlvo?: SeloDoGolpe[]; emQuemBate?: SeloDoGolpe[]; comEle?: Personagem[]; golpe?: 'Rajada' | 'Chuva' }

  /** A linha da mira do mestre e a vida que o mesmo golpe tira pela store. */
  function miraEGolpe(nome: string, { alvo = bento(), noAlvo = [], emQuemBate = [], comEle = [], golpe: qual }: Caso): { linha: string; tirou: number } {
    const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: atacante, lado: 'a' }, ...[alvo, ...comEle].map((quem) => ({ ficha: quem, lado: 'b' as const }))])) // as const: o lado, não conversão
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 20, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const naCena = () => {
      const cena = loja.getState().cenas[CENA]
      if (cena === undefined) throw new Error('a batalha não ligou')
      return cena
    }
    const cartaDe = (quem: string) => {
      const carta = naCena().turnos.cartas.find((uma) => uma.nome === quem)
      if (carta === undefined) throw new Error(`sem a carta de ${quem}`)
      return carta
    }
    const [agata, alvoDele] = [cartaDe('Ágata'), cartaDe('Bento')]
    const quemPos = comEle[0] === undefined ? null : cartaDe(comEle[0].nome).personagemId
    const selosEm = (tokenId: string, pedidos: SeloDoGolpe[]): SeloDaBatalha[] =>
      pedidos.map((pedido, indice) => criarSelo(tokenId, pedidoComACondicao(pedido, CRIADAS, quemPos), { id: `selo_${tokenId}_${indice}`, rodada: 1, tokenDaVez: null }))
    const selos = [...selosEm(alvoDele.tokenId, noAlvo), ...selosEm(agata.tokenId, emQuemBate)]
    loja.setState(({ cenas }) => ({ cenas: { ...cenas, [CENA]: { ...naCena(), turnos: { ...naCena().turnos, selos } } } }))

    const { turnos } = naCena()
    const alvos = alvosDaOrdem({ cena: { turnos }, fichas: tokens, personagens: mesa.personagens(), equipes: undefined, sistema: SISTEMA_DO_TESTE, rotulos: new Map() }, turnos.cartas, agata)
    const golpe = golpeMirado(qual ?? 'Pancada')
    const marcados = [alvoDele, ...(qual === undefined ? [] : comEle.map((ele) => cartaDe(ele.nome)))].map((carta) => carta.tokenId)
    const linha = linhaDoAlvo(alvos, alvoDele.tokenId, nome, golpe, marcados)

    const hp = () => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === 'Bento')?.recursos ?? {}, 'hp')
    const antes = hp()
    if (turnos.vez === null) throw new Error('sem vez')
    expect(turnos.vez).toBe(agata.id)
    const pedido = pedidoDoGolpe(golpe, { alvos: marcados.map((tokenId) => ({ tokenId, dano: golpe.dano.valor })), surpresa: false, perfurante: false, perfuracao: null, custo: null, acao: null, selo: null })
    expect(loja.getState().agir(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada }, pedido)).toBe(true)
    const golpeId = naCena().turnos.golpes?.[0]?.id
    // Sem golpe à espera (ninguém pode reagir), ele já se resolveu.
    if (golpeId !== undefined) for (const tokenId of marcados) loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId, tokenId })
    return { linha, tirou: antes - hp() }
  }

  /** O que a janela da batalha diz de cada ficha na vez do NPC, com os três do outro lado marcados, e o que o Lançar dela tira de cada um. */
  async function naJanelaDaBatalha(): Promise<{ notas: Record<string, string | null>; tirou: number[] }> {
    const TRES = ['Bento', 'Caio', 'Duda']
    const jogador = (quem: Personagem): Personagem => ({ ...quem, tipo: 'jogador' })
    const base: Personagem = { ...ficha('Maré', { ...ATRIBUTOS, agilidade: 40 }, { hp: 500, sp: 50, escudo: 0 }, {}), id: 'p_mare', tipo: 'npc' }
    const luz = tecnica('Luz', base, (golpe) => {
      const { dano, ...resto } = entreTres(golpe, false)
      return { ...resto, alvo: { ...resto.alvo, quem: 'todos' }, ...(dano === undefined ? {} : { dano: { ...dano, lado: 'inimigos' } }) }
    })
    const mapa = entradaDoMapaDoMestre(
      {
        a: [{ ficha: jogador(bento({ transformacoes: [FORMA] }, [FORMA.id])), casa: { col: 5, row: 5 } }, { ficha: jogador(outro('Caio')), casa: { col: 6, row: 5 } }, { ficha: jogador(outro('Duda')), casa: { col: 4, row: 5 } }, { ficha: jogador(outro('Nina')), casa: { col: 12, row: 5 } }],
        b: [{ ficha: comAs(base, [luz]), casa: { col: 5, row: 6 } }, { ficha: outro('Elo'), casa: { col: 6, row: 6 } }],
      },
      { comAsCasas: true },
    )
    mapa.vezDe('Maré')
    // Quem guarda o Caio está a 6 casas dele, e a guarda vale até 3: ela não muda nada.
    const guarda = criarSelo(mapa.token('Caio'), pedidoComACondicao({ nome: 'Guardado', turnos: 3 }, CRIADAS, 'p_Nina'), { id: 'selo_da_guarda', rodada: 1, tokenDaVez: null })
    useBatalhaStore.setState(({ cenas }) => ({ cenas: { ...cenas, [CENA_DO_MAPA]: { ...cenas[CENA_DO_MAPA], turnos: { ...cenas[CENA_DO_MAPA].turnos, selos: [guarda] } } } }))

    const pedidos: PedidoDaMesa[] = []
    act(() => root.render(<MesaDaBatalha espelho={espelhoOP(CENA_DO_MAPA)} enviar={(pedido) => { pedidos.push(pedido); return Promise.resolve({ ok: true, motivo: null }) }} lugar="janela" />))
    const cartao = (nome: string) => [...raiz.querySelectorAll('.mb-op--alvo')].find((candidato) => candidato.querySelector('.mb-op__nome')?.textContent === nome)
    for (const nome of ['Nina', ...TRES]) {
      const caixa = cartao(nome)?.querySelector('input')
      if (caixa?.checked === (nome === 'Nina')) act(() => caixa.click())
    }
    const mostrarTodos = [...raiz.querySelectorAll('button')].find((botao) => botao.textContent?.startsWith('Mostrar todos'))
    act(() => mostrarTodos?.click())
    const notas = Object.fromEntries([...TRES, 'Elo'].map((nome) => [nome, cartao(nome)?.querySelector('.mb-op__nota')?.textContent ?? null]))

    await act(async () => [...raiz.querySelectorAll('button')].find((botao) => botao.textContent?.startsWith('Lançar'))?.click())
    const agir = lerPedido(pedidos.find((pedido) => pedido.acao === 'agir'))
    if (agir === null) throw new Error('o fio da Mesa recusou o golpe')
    const antes = TRES.map((nome) => mapa.recurso(nome, 'hp'))
    expect(aplicarPedidoOP(agir)).toEqual({ ok: true, motivo: null })
    mapa.ninguemReage()
    const tirou = TRES.map((nome, indice) => antes[indice] - mapa.recurso(nome, 'hp'))
    mapa.fechar()
    return { notas, tirou }
  }

  it('a linha diz a conta inteira, e o número dela é a vida que o golpe tira', async () => {
    const comForma = bento({ transformacoes: [FORMA] }, [FORMA.id])
    const semNada = bento()
    const comPassiva = (regra: Partial<RegraDoAnula>, forma: boolean) => bento({ habilidades: [passiva(semNada, regra)], ...(forma ? { transformacoes: [FORMA] } : {}) }, forma ? [FORMA.id] : [])
    const VULNERAVEL: SeloDoGolpe = { nome: 'Vulnerável', turnos: 2 }
    const doisCom = [outro('Caio'), outro('Duda')]
    const casos: Record<string, [Caso, string, number]> = {
      nada: [{}, 'chega 40', 40],
      forma: [{ alvo: comForma }, 'chega 40 − 20% Resiliente = 32', 32],
      vulneravel: [{ noAlvo: [VULNERAVEL] }, 'chega 40 + 25% Vulnerável = 50', 50],
      emNumero: [{ noAlvo: [{ nome: 'Ferroado', turnos: 3 }] }, 'chega 40 + 10 Ferroado = 50', 50],
      deQuemBate: [{ emQuemBate: [{ nome: 'Cansado', turnos: 3 }] }, 'chega 40 − 20% Cansado (de quem bate) = 32', 32],
      // A ordem do golpe: o que anula, as %, e só então os números.
      tudoJunto: [{ alvo: comPassiva({ corte: { menos: 10 } }, true), noAlvo: [{ nome: 'Ferroado', turnos: 3 }] }, 'chega 40 − 10 Corpo de Fumaça − 20% Resiliente + 10 Ferroado = 34', 34],
      anulaTudo: [{ alvo: comPassiva({}, false) }, 'Corpo de Fumaça: chega 0', 0],
      // "Só o nome" não tem regra nenhuma: o golpe ainda cobrava os 25% de fábrica.
      soONome: [{ noAlvo: [{ ...VULNERAVEL, semRegra: true }] }, 'chega 40', 40],
      // Antes dos cortes: a marca multiplica, e a guarda manda a parte dela para quem a pôs.
      marca: [{ noAlvo: [{ nome: 'Marcado', turnos: null }, VULNERAVEL] }, 'chega 40 × 2 Marcado + 25% Vulnerável = 100', 100],
      marcaDeOutro: [{ noAlvo: [{ nome: 'Jurado', turnos: 3 }], comEle: doisCom }, 'chega 40', 40],
      guarda: [{ alvo: comForma, noAlvo: [{ nome: 'Guardado', turnos: 3 }], comEle: doisCom }, 'chega 40 − 50% Guardado − 20% Resiliente = 16', 16],
      // O golpe dividido entre os três marcados: a conta inteira, ou só a base antes do multiplicador.
      divideTudo: [{ alvo: comForma, comEle: doisCom, golpe: 'Rajada' }, 'chega 71 × 1,5 Fúria ÷ 3 = 35 · 35 − 20% Resiliente = 28', 28],
      divideABase: [{ alvo: comForma, comEle: doisCom, golpe: 'Chuva' }, 'chega 71 ÷ 3 = 23 · 23 × 1,5 Fúria = 34 · 34 − 20% Resiliente = 27', 27],
    }
    const nomes = Object.keys(casos)
    expect(nomes.map((nome) => ({ nome, ...miraEGolpe(nome, casos[nome][0]) }))).toEqual(nomes.map((nome) => ({ nome, linha: casos[nome][1], tirou: casos[nome][2] })))
    // A passiva que depende do dado: ninguém sabe antes.
    expect(miraEGolpe('comTeste', { alvo: comPassiva({ teste: 'agilidade', cd: 12 }, false) }).linha).toBe('Corpo de Fumaça: pode mudar o dano')

    // A janela da batalha: a mesma conta nos três marcados, e o aliado de quem bate, que o golpe não fere.
    expect(await naJanelaDaBatalha()).toEqual({
      notas: { Bento: 'chega 71 × 1,5 Fúria ÷ 3 = 35 · 35 − 20% Resiliente = 28', Caio: 'chega 71 × 1,5 Fúria ÷ 3 = 35', Duda: 'chega 71 × 1,5 Fúria ÷ 3 = 35', Elo: 'sem dano: só nos inimigos' },
      tirou: [28, 35, 35],
    })
  })
})

describe('B33: na tela da jogadora', () => {
  const daBia: Personagem = { ...atacante, tipo: 'jogador' }

  function recorte(npc: Personagem, pedidos: readonly SeloDoGolpe[], quemPos: string | null, prontos: readonly SeloDaBatalha[] = []): { selos: SeloDaBatalha[]; fio: string } {
    const selos = [...pedidos.map((pedido, indice) => criarSelo('tok_bento', pedidoComACondicao(pedido, CRIADAS, quemPos), { id: `selo_${indice}`, rodada: 1, tokenDaVez: null })), ...prontos]
    const cartas = ['agata', 'bento'].map((quem) => ({ id: `carta_${quem}`, tokenId: `tok_${quem}`, personagemId: `p_${quem}` }))
    const vista = vistaParaJogador(
      { turnos: { ...turnosVazios(), cartas, vez: 'carta_agata', selos }, registro: [], regras: null },
      {
        playerId: 'jog_bia',
        meusTokens: new Set(['tok_agata']),
        tokensNoRecorte: new Map([['tok_agata', 'Ágata'], ['tok_bento', 'Bento']]),
        meusPersonagens: new Set(['p_agata']),
        aliados: new Set(),
        equipes: undefined,
        personagens: [daBia, npc],
        sistema: SISTEMA_DO_TESTE,
        condicoesCriadas: CRIADAS,
      },
    )
    return { selos, fio: JSON.stringify(vista) }
  }

  function linhaDela(fio: string): string {
    const lido = lerEstadoParaJogador(JSON.parse(fio))
    const quemAge = lido?.cartas.find((carta) => carta.tokenId === 'tok_agata') ?? null
    return linhaDoAlvo(alvosDoRecorte({ cartas: lido?.cartas ?? [], quemAge, personagens: [daBia], sistema: SISTEMA_DO_TESTE, nomeDe: () => '', imagemDe: () => null }), 'tok_bento', fio)
  }

  const npc = (mudar: Partial<Personagem> = {}): Personagem => ({ ...bento(), ...mudar })

  it('a condição à vista dá o número do golpe; a regra do outro lado não dá número nenhum, e a ficha do NPC não aparece', () => {
    // De fábrica e a criada do mestre (com as pilhas): ela lê as duas, e o número é o do motor.
    for (const [pedido, frase] of [[{ nome: 'Vulnerável', turnos: 2 }, 'chega 40 + 25% Vulnerável = 50'], [{ nome: 'Ferroado', turnos: 3, pilhas: 2 }, 'chega 40 + 20 Ferroado = 60']] satisfies [SeloDoGolpe, string][]) {
      const { selos, fio } = recorte(npc(), [pedido], 'p_bento')
      const { doAlvo, deQuemBate, acrescimos } = cortesDosSelos({ selos, alvoTokenId: 'tok_bento', atacanteTokenId: 'tok_agata', tipos: [] })
      expect(linhaDela(fio)).toBe(frase)
      expect(frase).toMatch(new RegExp(`= ${danoPelosCortes(DANO, { reducoes: [...doAlvo, ...deQuemBate], acrescimos })}$`))
      expect(fio).not.toContain('regraDaFicha')
    }

    // O número próprio da técnica do NPC: ela sabe que muda, nunca quanto, e o recorte é igual para duas regras.
    const daTecnica = [-20, 50].map((danoRecebido) => recorte(npc(), [{ nome: 'Vulnerável', turnos: 2, regra: { danoRecebido } }], 'p_bento').fio)
    expect(daTecnica[0]).toBe(daTecnica[1])
    expect(linhaDela(daTecnica[0])).toBe('Vulnerável: pode mudar o dano')
    // A mesma condição posta pela técnica dela: a ficha está na mão dela, e a conta aparece.
    expect(linhaDela(recorte(npc(), [{ nome: 'Vulnerável', turnos: 2, regra: { danoRecebido: -20 } }], 'p_agata').fio)).toBe('chega 40 − 20% Vulnerável = 32')

    // A marca de fábrica e a da condição do mestre, ela lê. A marca com a regra da técnica do NPC é igual para duas regras; a
    // que só vale para quem a pôs, e a guarda (ela não sabe onde está quem guarda), também não dão número.
    const comACondicao = (nome: string) => recorte(npc(), [{ nome, turnos: 3 }], 'p_bento').fio
    expect([comACondicao('Marcado'), comACondicao('Visado')].map(linhaDela)).toEqual(['chega 40 × 2 Marcado = 80', 'chega 40 × 3 Visado = 120'])
    const marcaDaTecnica = [3, 5].map((vezes) => recorte(npc(), [], null, [criarMarca(turnosVazios(), 'tok_bento', { selo: 'selo_marca', linha: 'linha_1' }, { id: 'cart_do_npc', nome: 'Desenho' }, { nome: 'Marcado', turnos: null, vezes, soDe: vezes === 3 ? null : 'p_bento', some: true })]).fio)
    expect(marcaDaTecnica[0]).toBe(marcaDaTecnica[1])
    expect([marcaDaTecnica[0], comACondicao('Jurado'), comACondicao('Guardado')].map(linhaDela)).toEqual(['Marcado: pode mudar o dano', 'Jurado: pode mudar o dano', 'Guardado: pode mudar o dano'])

    // A forma ligada que a carta mostra: a mesma frase, corte ela ou não.
    const comForma = (campos: Record<string, string>) => linhaDela(recorte(bento({ transformacoes: [{ ...FORMA, campos }] }, [FORMA.id]), [], null).fio)
    expect(comForma({ acao: 'Livre', danoRecebido: '-20%' })).toBe(comForma({ acao: 'Livre' }))

    // O que só a ficha do NPC conta (a Determinação com a vida baixa): o golpe cheio, sem aviso, e nada no recorte.
    const ferido = npc({ atributos: { ...bento().atributos, determinacao: 80 }, recursos: { ...bento().recursos, hp: 100 } })
    const escondido = recorte(ferido, [], null).fio
    expect(linhaDela(escondido)).toBe('chega 40')
    expect(escondido).not.toMatch(/Determina|regraDaFicha/)
  })
})

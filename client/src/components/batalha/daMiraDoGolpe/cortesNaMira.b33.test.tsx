/**
 * B33 (28/12/2026): A MIRA CONTA O CORTE DO ALVO. Ela dizia o golpe cheio em quem tinha corte em % ou em número (a forma −20%,
 * o Vulnerável +25%, o "recebe +10"), e o golpe tirava outro tanto. No mestre, o número da linha é a vida que o golpe da store
 * tira. Na jogadora, só o que ela pode saber: o número quando a condição está à vista; aviso sem número quando a regra é do
 * outro lado; e nada sobre o que só a ficha do NPC conta.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ANULA_DE_PARTIDA, type RegraDoAnula } from '../../../lib/batalha/anulaODano'
import type { SeloDaBatalha, SeloDoGolpe } from '../../../lib/batalha/combate'
import { ficha } from '../../../lib/batalha/fichasDaFatiaB.testkit'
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
import type { CondicaoPropria } from '../../../types/map'
import { alvosDoRecorte, golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from '../dadosDoMenu'
import { alvosDaOrdem } from '../mesaDoMestre'
import { MiraDoGolpe } from '../MiraDoGolpe'

const CENA = 'cena_dos_cortes'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const DANO = 40
const HP = 800
const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

const atacante = ((): Personagem => {
  const base: Personagem = { ...ficha('Ágata', { ...ATRIBUTOS, agilidade: 40 }, { hp: 500, sp: 50, escudo: 0 }, {}), id: 'p_agata' }
  return comAs(base, [tecnica('Pancada', base, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, DANO) }))])
})()
const bento = (abas: Record<string, CartaoDaFicha[]> = {}, ativos: string[] = []): Personagem => ({ ...ficha('Bento', ATRIBUTOS, { hp: HP, sp: 50, escudo: 0 }, abas, ativos), id: 'p_bento', tipo: 'npc' })

const FORMA: CartaoDaFicha = { ...novoCartao('Resiliente'), id: 'forma_resiliente', campos: { acao: 'Livre', danoRecebido: '-20%' } }
const passiva = (dono: Personagem, regra: Partial<RegraDoAnula>): CartaoDaFicha =>
  passivaComGatilho('Corpo de Fumaça', dono, { quando: 'aoSerAtingido', vezes: 'sempre', efeitos: [{ tipo: 'anula', ...ANULA_DE_PARTIDA, por: 'sempre', ...regra }] })

const criada = (nome: string, peca: PecaDaCondicao, pilhas: Pick<PrazoDaCondicao, 'deNovo' | 'pilhasMultiplicam'> = { deNovo: 'renova' }): CondicaoPropria => ({
  id: `cond_${nome}`, nome, cor: '#3355aa', simbolo: 'olho', tipo: 'negativa', pecas: [peca], prazo: { modo: 'turnos', n: 3, teto: 5, ...pilhas }, saidas: [],
})
const MARCADO = criada('Marcado', { tipo: 'danoCura', recV: 10, emNumero: { recV: true } }, { deNovo: 'pilha', pilhasMultiplicam: ['danoCura'] })
const CANSADO = criada('Cansado', { tipo: 'danoCura', cauV: -20 })

let raiz: HTMLDivElement
let root: Root

function golpeMirado(): GolpeNaTela {
  const achado = golpesDeHabilidade(atacante, SISTEMA_DO_TESTE, undefined, null, null).find((golpe) => golpe.nome === 'Pancada')
  if (achado === undefined) throw new Error('o menu não trouxe a técnica')
  return achado
}

/** O que a linha do alvo diz com o golpe mirado nele. */
function linhaDoAlvo(alvos: readonly AlvoNaMira[], tokenId: string, chave: string): string {
  act(() => {
    root.render(<MiraDoGolpe key={chave} golpe={golpeMirado()} carga={0} alvos={[...alvos]} onLancar={() => true} onVoltar={() => undefined} />)
  })
  const caixa = raiz.querySelector<HTMLInputElement>(`input[type="checkbox"][data-alvo="${tokenId}"]`)
  if (caixa?.checked === false) act(() => caixa.click())
  return caixa?.closest('.bt-alvo')?.querySelector('.bt-alvo__conta')?.textContent ?? ''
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
  interface Caso { alvo?: Personagem; noAlvo?: SeloDoGolpe[]; emQuemBate?: SeloDoGolpe[] }

  /** A linha da mira do mestre e a vida que o mesmo golpe tira pela store. */
  function miraEGolpe(nome: string, { alvo = bento(), noAlvo = [], emQuemBate = [] }: Caso): { linha: string; tirou: number } {
    const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: atacante, lado: 'a' }, { ficha: alvo, lado: 'b' }]))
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
    const selosEm = (tokenId: string, pedidos: SeloDoGolpe[]): SeloDaBatalha[] =>
      pedidos.map((pedido, indice) => criarSelo(tokenId, pedidoComACondicao(pedido, [MARCADO, CANSADO], null), { id: `selo_${tokenId}_${indice}`, rodada: 1, tokenDaVez: null }))
    const selos = [...selosEm(alvoDele.tokenId, noAlvo), ...selosEm(agata.tokenId, emQuemBate)]
    loja.setState(({ cenas }) => ({ cenas: { ...cenas, [CENA]: { ...naCena(), turnos: { ...naCena().turnos, selos } } } }))

    const { turnos } = naCena()
    const alvos = alvosDaOrdem({ cena: { turnos }, fichas: tokens, personagens: mesa.personagens(), equipes: undefined, sistema: SISTEMA_DO_TESTE, rotulos: new Map() }, turnos.cartas, agata)
    const linha = linhaDoAlvo(alvos, alvoDele.tokenId, nome)

    const hp = () => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === 'Bento')?.recursos ?? {}, 'hp')
    const antes = hp()
    if (turnos.vez === null) throw new Error('sem vez')
    expect(turnos.vez).toBe(agata.id)
    expect(loja.getState().agir(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada }, { tipo: 'atacar', armaId: null, alvos: [{ tokenId: alvoDele.tokenId, dano: DANO }], surpresa: false, perfurante: false })).toBe(true)
    const golpe = naCena().turnos.golpes?.[0]
    if (golpe !== undefined) loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId: alvoDele.tokenId })
    return { linha, tirou: antes - hp() }
  }

  it('a linha diz a conta inteira, e o número dela é a vida que o golpe tira', () => {
    const comForma = bento({ transformacoes: [FORMA] }, [FORMA.id])
    const semNada = bento()
    const comPassiva = (regra: Partial<RegraDoAnula>, forma: boolean) => bento({ habilidades: [passiva(semNada, regra)], ...(forma ? { transformacoes: [FORMA] } : {}) }, forma ? [FORMA.id] : [])
    const VULNERAVEL: SeloDoGolpe = { nome: 'Vulnerável', turnos: 2 }
    const casos: Record<string, [Caso, string, number]> = {
      nada: [{}, 'chega 40', 40],
      forma: [{ alvo: comForma }, 'chega 40 − 20% Resiliente = 32', 32],
      vulneravel: [{ noAlvo: [VULNERAVEL] }, 'chega 40 + 25% Vulnerável = 50', 50],
      emNumero: [{ noAlvo: [{ nome: 'Marcado', turnos: 3 }] }, 'chega 40 + 10 Marcado = 50', 50],
      deQuemBate: [{ emQuemBate: [{ nome: 'Cansado', turnos: 3 }] }, 'chega 40 − 20% Cansado (de quem bate) = 32', 32],
      // A ordem do golpe: o que anula, as %, e só então os números.
      tudoJunto: [{ alvo: comPassiva({ corte: { menos: 10 } }, true), noAlvo: [{ nome: 'Marcado', turnos: 3 }] }, 'chega 40 − 10 Corpo de Fumaça − 20% Resiliente + 10 Marcado = 34', 34],
      anulaTudo: [{ alvo: comPassiva({}, false) }, 'Corpo de Fumaça: chega 0', 0],
      // "Só o nome" não tem regra nenhuma: o golpe ainda cobrava os 25% de fábrica.
      soONome: [{ noAlvo: [{ ...VULNERAVEL, semRegra: true }] }, 'chega 40', 40],
    }
    const nomes = Object.keys(casos)
    expect(nomes.map((nome) => ({ nome, ...miraEGolpe(nome, casos[nome][0]) }))).toEqual(nomes.map((nome) => ({ nome, linha: casos[nome][1], tirou: casos[nome][2] })))
    // A passiva que depende do dado: ninguém sabe antes.
    expect(miraEGolpe('comTeste', { alvo: comPassiva({ teste: 'agilidade', cd: 12 }, false) }).linha).toBe('Corpo de Fumaça: pode mudar o dano')
  })
})

describe('B33: na tela da jogadora', () => {
  const daBia: Personagem = { ...atacante, tipo: 'jogador' }

  function recorte(npc: Personagem, pedidos: readonly SeloDoGolpe[], quemPos: string | null): { selos: SeloDaBatalha[]; fio: string } {
    const selos = pedidos.map((pedido, indice) => criarSelo('tok_bento', pedidoComACondicao(pedido, [MARCADO], quemPos), { id: `selo_${indice}`, rodada: 1, tokenDaVez: null }))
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
        condicoesCriadas: [MARCADO],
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
    for (const [pedido, frase] of [[{ nome: 'Vulnerável', turnos: 2 }, 'chega 40 + 25% Vulnerável = 50'], [{ nome: 'Marcado', turnos: 3, pilhas: 2 }, 'chega 40 + 20 Marcado = 60']] satisfies [SeloDoGolpe, string][]) {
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

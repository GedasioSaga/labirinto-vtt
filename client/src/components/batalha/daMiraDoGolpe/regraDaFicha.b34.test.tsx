/**
 * B34 (28/12/2026): a condição cuja regra mora DENTRO da técnica (criada nela, ajustada só nela, ou "só o nome"). A mira da
 * jogadora lia a de fábrica pelo nome: "Intangível: chega 0" com o "Soco de Haki", e o golpe tirava 40. Agora a mira diz o
 * número do motor quando ela pode ler a ficha que guarda a regra; quando não pode, não promete número nenhum, e o recorte
 * dela sai igual seja qual for a regra.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { anulacaoNoGolpe } from '../../../lib/batalha/anulacaoNoGolpe'
import type { ExcecaoDoAnula } from '../../../lib/batalha/anulaODano'
import type { SeloDaBatalha, SeloDoGolpe } from '../../../lib/batalha/combate'
import { criarSelo } from '../../../lib/batalha/selos'
import { turnosVazios } from '../../../lib/batalha/turnos'
import { vistaParaJogador } from '../../../lib/batalha/vistaDoJogador'
import type { PecaDaCondicao } from '../../../lib/condicoes/modelo'
import { pedidoComACondicao } from '../../../lib/condicoes/seloResultante'
import { ocultarCartao } from '../../../lib/habilidadeOculta'
import { brakka, comAs, comDano, rosa, SISTEMA_DO_LABORATORIO, tecnica } from '../../../lib/laboratorio/personas.testkit'
import type { Personagem } from '../../../lib/personagem'
import { lerEstadoParaJogador } from '../../../net/protocoloDaBatalha'
import { useMiraNoMapa } from '../../../stores/batalha/miraNoMapa'
import type { CondicaoPropria } from '../../../types/map'
import { alvosDoRecorte, golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from '../dadosDoMenu'
import { MiraDoGolpe } from '../MiraDoGolpe'

const DANO = 40
const COM_HAKI = 'Soco de Haki'
const SEM_HAKI = 'Golpe Certo'
const golpeDe40 = (nome: string) => tecnica(nome, rosa.ficha, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, DANO) }))
const fichaDaRosa = comAs({ ...rosa.ficha, id: 'p_rosa', tipo: 'jogador' }, [golpeDe40(COM_HAKI), golpeDe40(SEM_HAKI)])
const doBrakka = { ...brakka.ficha, id: 'p_brakka', tipo: 'npc' as const } // as const: o literal do tipo da ficha, não conversão

/** A peça "Anula o dano", com ou sem "a não ser que o golpe tenha X". */
const anula = (exceto?: ExcecaoDoAnula): PecaDaCondicao[] => [{ tipo: 'anula', ...(exceto === undefined ? {} : { exceto }) }]
const HAKI: ExcecaoDoAnula = { nome: 'Haki' }

/** Os três jeitos de a condição morar na técnica, cada um com a regra pedida. */
const JEITOS_NA_TECNICA: Readonly<Record<string, (pecas: PecaDaCondicao[]) => SeloDoGolpe>> = {
  criadaNaTecnica: (pecas) => ({ nome: 'Intangível', turnos: 2, propria: { nome: 'Intangível', cor: '#3355aa', simbolo: 'olho', tipo: 'positiva', pecas, prazo: { modo: 'turnos', n: 2, deNovo: 'renova' }, saidas: [] } }),
  ajustadaNaTecnica: (pecas) => ({ nome: 'Intangível', turnos: 2, ajuste: { rotulo: 'Véu', pecas } }),
  soONome: () => ({ nome: 'Intangível', turnos: 2, semRegra: true }),
}
const DO_MESTRE: CondicaoPropria = { id: 'cond_modelo', nome: 'Intangível', cor: '#3355aa', simbolo: 'olho', tipo: 'positiva', pecas: anula(HAKI) }

/** A condição posta no Brakka por `quemPos`, pelo caminho da batalha: o pedido traduzido e o selo que nasce dele. */
function noBrakka(pedido: SeloDoGolpe, quemPos: string | null, criadas: readonly CondicaoPropria[] = [], id = 'selo_1'): SeloDaBatalha {
  return criarSelo('tok_brakka', pedidoComACondicao(pedido, criadas, quemPos), { id, rodada: 1, tokenDaVez: null })
}

function recorteDaRosa(selos: SeloDaBatalha | SeloDaBatalha[], ficha: Personagem = fichaDaRosa): string {
  const cartas = ['rosa', 'brakka'].map((quem) => ({ id: `carta_${quem}`, tokenId: `tok_${quem}`, personagemId: `p_${quem}` }))
  const vista = vistaParaJogador(
    { turnos: { ...turnosVazios(), cartas, vez: 'carta_rosa', selos: [selos].flat() }, registro: [], regras: null },
    {
      playerId: 'jog_bia',
      meusTokens: new Set(['tok_rosa']),
      tokensNoRecorte: new Map([['tok_rosa', 'Rosa'], ['tok_brakka', 'Brakka']]),
      meusPersonagens: new Set(['p_rosa']),
      aliados: new Set(),
      equipes: undefined,
      personagens: [ficha, doBrakka],
      sistema: SISTEMA_DO_LABORATORIO,
      condicoesCriadas: [DO_MESTRE],
    },
  )
  return JSON.stringify(vista)
}

function alvosDaRosa(recorte: string): AlvoNaMira[] {
  const lido = lerEstadoParaJogador(JSON.parse(recorte))
  const quemAge = lido?.cartas.find((carta) => carta.tokenId === 'tok_rosa') ?? null
  return alvosDoRecorte({ cartas: lido?.cartas ?? [], quemAge, personagens: [fichaDaRosa], sistema: SISTEMA_DO_LABORATORIO, nomeDe: () => '', imagemDe: () => null })
}

function golpeDaRosa(nome: string): GolpeNaTela {
  const achado = golpesDeHabilidade(fichaDaRosa, SISTEMA_DO_LABORATORIO, undefined, null, null).find((golpe) => golpe.nome === nome)
  if (achado === undefined) throw new Error(`o menu não trouxe ${nome}`)
  return achado
}

let raiz: HTMLDivElement
let root: Root

/** O que a linha do Brakka diz com este golpe mirado nele. */
function linhaDoBrakka(nome: string, recorte: string): string {
  act(() => {
    root.render(<MiraDoGolpe key={`${nome}|${recorte}`} golpe={golpeDaRosa(nome)} carga={0} alvos={alvosDaRosa(recorte)} onLancar={() => true} onVoltar={() => undefined} />)
  })
  const caixa = raiz.querySelector<HTMLInputElement>('input[type="checkbox"][data-alvo="tok_brakka"]')
  if (caixa?.checked === false) act(() => caixa.click())
  return caixa?.closest('.bt-alvo')?.querySelector('.bt-alvo__conta')?.textContent ?? ''
}

/** O que o motor tira do Brakka com este golpe. */
function doMotor(nome: string, selos: SeloDaBatalha | SeloDaBatalha[]): number {
  const anulado = anulacaoNoGolpe({ turnos: { ...turnosVazios(), selos: [selos].flat() }, golpe: { nome, atacanteTokenId: 'tok_rosa' }, alvoTokenId: 'tok_brakka', alvo: doBrakka, sistema: SISTEMA_DO_LABORATORIO, atacante: fichaDaRosa, reducoes: [], nomeDoAlvo: 'Brakka', rolarD20: () => 10, dano: DANO })
  return anulado?.anulou === true ? anulado.dano : DANO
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

describe('B34: a mira e o golpe dizem o mesmo da condição que mora na técnica', () => {
  it('posta pela técnica da própria jogadora (ou criada pelo mestre), a mira diz o número do motor nos quatro jeitos', () => {
    const selos: [string, SeloDaBatalha][] = [
      ...Object.entries(JEITOS_NA_TECNICA).map(([jeito, pedido]): [string, SeloDaBatalha] => [jeito, noBrakka(pedido(anula(HAKI)), 'p_rosa')]),
      ['criadaPeloMestre', noBrakka({ nome: 'Intangível', turnos: 2 }, 'p_rosa', [DO_MESTRE])],
    ]
    for (const [jeito, selo] of selos) {
      for (const golpe of [COM_HAKI, SEM_HAKI]) {
        const chega = doMotor(golpe, selo)
        expect(`${jeito}, ${golpe}: ${linhaDoBrakka(golpe, recorteDaRosa(selo))}`).toBe(`${jeito}, ${golpe}: ${chega === DANO ? `chega ${DANO}` : `${selo.nome}: chega ${chega}`}`)
      }
      // O defeito da tela: com o Haki o golpe passa, e a mira não pode dizer 0.
      expect([jeito, doMotor(COM_HAKI, selo), doMotor(SEM_HAKI, selo)]).toEqual([jeito, DANO, jeito === 'soONome' ? DANO : 0])
    }
  })

  it('posta pela técnica do NPC, ou por uma técnica que o mestre escondeu, a mira não promete número e o recorte não muda com a regra', () => {
    for (const [jeito, pedido] of Object.entries(JEITOS_NA_TECNICA)) {
      const umaRegra = recorteDaRosa(noBrakka(pedido(anula(HAKI)), 'p_brakka'))
      const outraRegra = recorteDaRosa(noBrakka(pedido([{ tipo: 'nota', texto: 'só conta a história' }]), 'p_brakka'))
      expect(umaRegra, jeito).toBe(outraRegra)
      expect(umaRegra).not.toContain('Haki')
      for (const golpe of [COM_HAKI, SEM_HAKI]) expect(linhaDoBrakka(golpe, umaRegra)).toMatch(/^Intangível.*: pode mudar o dano$/)
    }

    // A técnica escondida não chega nem na ficha dela: a regra também não.
    const daRosa = fichaDaRosa.abas[Object.keys(fichaDaRosa.abas).find((aba) => fichaDaRosa.abas[aba]?.some((cartao) => cartao.nome === COM_HAKI)) ?? '']?.find((cartao) => cartao.nome === COM_HAKI)
    if (daRosa === undefined) throw new Error('a ficha veio sem a técnica')
    const selo = noBrakka({ ...JEITOS_NA_TECNICA.criadaNaTecnica(anula({ nome: 'Lua' })), cartaoId: daRosa.id }, 'p_rosa')
    expect(recorteDaRosa(selo)).toContain('Lua')
    expect(recorteDaRosa(selo, ocultarCartao(fichaDaRosa, daRosa.id, false))).not.toContain('Lua')
  })

  it('B37: com a Intangível certa no alvo, a condição que o NPC pôs em si não deixa dúvida, venha antes ou depois: a mira diz 0 e o golpe tira 0', () => {
    const intangivel = noBrakka({ nome: 'Intangível', turnos: 2 }, 'p_rosa', [DO_MESTRE])
    const REGRAS_DO_NPC: Readonly<Record<string, PecaDaCondicao[]>> = {
      soHistoria: [{ tipo: 'nota', texto: 'só conta a história' }],
      // A que anula em parte ganhava da Intangível quando vinha antes, e o "chega 0" seria mentira.
      anulaEmParte: [{ tipo: 'anula', corte: { porcento: 50 } }],
    }
    for (const [regra, pecas] of Object.entries(REGRAS_DO_NPC)) {
      const doNpc = noBrakka({ nome: 'Enferrujado', turnos: 2, propria: { nome: 'Enferrujado', cor: '#8a5a33', simbolo: 'olho', tipo: 'negativa', pecas, prazo: { modo: 'turnos', n: 2, deNovo: 'renova' }, saidas: [] } }, 'p_brakka', [], 'selo_2')
      for (const [ordem, selos] of [['antes', [doNpc, intangivel]], ['depois', [intangivel, doNpc]]] as const) {
        const quando = `${regra}, ${ordem}`
        expect([quando, linhaDoBrakka(SEM_HAKI, recorteDaRosa([...selos])), doMotor(SEM_HAKI, [...selos])]).toEqual([quando, 'Intangível: chega 0', 0])
        // Com o Haki a Intangível não vale, e a dúvida da outra volta.
        expect([quando, linhaDoBrakka(COM_HAKI, recorteDaRosa([...selos]))]).toEqual([quando, 'Enferrujado: pode mudar o dano'])
      }
    }
  })
})

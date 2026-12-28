/**
 * B27 (defeitos achados na tela em 27 e 28/12): a mira só promete o que o golpe faz. Na tela da jogadora (os alvos saem do
 * recorte dela), a área longe diz "fora da explosão" em quem ficou fora, o mesmo alvo que o host aponta, e a condição
 * Intangível que ela já vê na carta diz "chega 0", o mesmo número do motor. A passiva "Anula o dano" do NPC não está no
 * recorte: a linha dele segue com o número, porque dizer outra coisa entregaria o segredo da ficha.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAPA_SEM_PAREDES, foraDasCasas } from '../../../lib/batalha/alcance/quemEntra'
import { anulacaoNoGolpe } from '../../../lib/batalha/anulacaoNoGolpe'
import type { PegadaNaGrade } from '../../../lib/batalha/area'
import type { SeloDaBatalha } from '../../../lib/batalha/combate'
import { vincentArmado } from '../../../lib/batalha/fichasDaFatiaE.testkit'
import { turnosVazios } from '../../../lib/batalha/turnos'
import { vistaParaJogador } from '../../../lib/batalha/vistaDoJogador'
import { brakka, cleriga, comAs, comDano, rosa, SISTEMA_DO_LABORATORIO, tecnica } from '../../../lib/laboratorio/personas.testkit'
import { SISTEMA_ONE_PIECE } from '../../../lib/sistemaOnePiece'
import { lerEstadoParaJogador } from '../../../net/protocoloDaBatalha'
import { useMiraNoMapa } from '../../../stores/batalha/miraNoMapa'
import { alvosDoRecorte, golpesDeAtaque, golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from '../dadosDoMenu'
import { MiraDoGolpe } from '../MiraDoGolpe'

const NOME_DO_GOLPE = 'Granada de Teste'
const DANO = 10
const GRADE = 50
const DA_ROSA: PegadaNaGrade = { col: 5, row: 5, tamanho: 1 }
const DO_BRAKKA: PegadaNaGrade = { col: 8, row: 5, tamanho: 1 }
const DA_CLERIGA: PegadaNaGrade = { col: 11, row: 5, tamanho: 1 }
const LUGARES: Readonly<Record<string, PegadaNaGrade>> = { tok_rosa: DA_ROSA, tok_brakka: DO_BRAKKA, tok_cleriga: DA_CLERIGA }

const fichaDaRosa = comAs({ ...rosa.ficha, id: 'p_rosa', tipo: 'jogador' }, [
  tecnica(NOME_DO_GOLPE, rosa.ficha, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1, centro: 'ponto' }, alcance: 6 }, dano: comDano(golpe, DANO) })),
])
const doBrakka = { ...brakka.ficha, id: 'p_brakka', tipo: 'npc' as const } // as const: o literal do tipo da ficha, não conversão
const daCleriga = { ...cleriga.ficha, id: 'p_cleriga', tipo: 'npc' as const } // as const: idem
const INTANGIVEL: SeloDaBatalha = { id: 'selo_intangivel', tokenId: 'tok_brakka', nome: 'Intangível', turnos: 2, total: 2 }
/** A Intangível que o "Usar como modelo" do mestre faz: "a não ser que o golpe tenha Haki". */
const INTANGIVEL_COM_HAKI: SeloDaBatalha = { ...INTANGIVEL, regras: { condId: 'cond_modelo', tipo: 'positiva', deNovo: 'renova', anula: { exceto: { nome: 'Haki' } } } }

function golpeDeTeste(): GolpeNaTela {
  const achado = golpesDeHabilidade(fichaDaRosa, SISTEMA_DO_LABORATORIO, undefined, null, null).find((golpe) => golpe.nome === NOME_DO_GOLPE)
  if (achado === undefined) throw new Error(`o menu não trouxe ${NOME_DO_GOLPE}`)
  return achado
}

/** Os alvos como a tela da jogadora os monta: o recorte do host, pelo fio, e só a ficha dela na mão. */
function alvosDaJogadora(selos: SeloDaBatalha[]): AlvoNaMira[] {
  const cartas = ['rosa', 'brakka', 'cleriga'].map((quem) => ({ id: `carta_${quem}`, tokenId: `tok_${quem}`, personagemId: `p_${quem}` }))
  const vista = vistaParaJogador(
    { turnos: { ...turnosVazios(), cartas, vez: 'carta_rosa', selos }, registro: [], regras: null },
    {
      playerId: 'jog_bia',
      meusTokens: new Set(['tok_rosa']),
      tokensNoRecorte: new Map([['tok_rosa', 'Rosa'], ['tok_brakka', 'Brakka'], ['tok_cleriga', 'Clériga']]),
      meusPersonagens: new Set(['p_rosa']),
      aliados: new Set(),
      equipes: undefined,
      personagens: [fichaDaRosa, doBrakka, daCleriga],
      sistema: SISTEMA_DO_LABORATORIO,
    },
  )
  const lido = lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))
  const quemAge = lido?.cartas.find((carta) => carta.tokenId === 'tok_rosa') ?? null
  const alvos = alvosDoRecorte({ cartas: lido?.cartas ?? [], quemAge, personagens: [fichaDaRosa], sistema: SISTEMA_DO_LABORATORIO, nomeDe: () => '', imagemDe: () => null })
  return alvos.map((alvo) => ({ ...alvo, naGrade: { ficha: LUGARES[alvo.tokenId], deQuemAge: DA_ROSA, frente: null, mapa: { ...MAPA_SEM_PAREDES, grade: GRADE } } }))
}

let raiz: HTMLDivElement
let root: Root

const linhaDe = (tokenId: string): string => raiz.querySelector(`input[type="checkbox"][data-alvo="${tokenId}"]`)?.closest('.bt-alvo')?.querySelector('.bt-alvo__conta')?.textContent ?? ''
const caixaDe = (tokenId: string): HTMLInputElement | null => raiz.querySelector(`input[type="checkbox"][data-alvo="${tokenId}"]`)

/** Abre a mira, põe a explosão em cima do Brakka e marca os dois. */
function mirarNoBrakka(golpe: GolpeNaTela, alvos: readonly AlvoNaMira[]): void {
  act(() => {
    root.render(<MiraDoGolpe golpe={golpe} carga={0} alvos={alvos} onLancar={() => true} onVoltar={() => undefined} />)
  })
  act(() => raiz.querySelector<HTMLElement>(`[role="gridcell"][id$="-${DO_BRAKKA.col}-${DO_BRAKKA.row}"]`)?.click())
  for (const tokenId of ['tok_brakka', 'tok_cleriga']) {
    if (caixaDe(tokenId)?.checked === false) act(() => caixaDe(tokenId)?.click())
  }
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

describe('B27: a mira da jogadora promete só o que o golpe faz', () => {
  it('na explosão, quem está dentro diz o dano, quem está fora diz "fora da explosão", e é quem o host aponta', () => {
    const golpe = golpeDeTeste()
    const alvos = alvosDaJogadora([])
    mirarNoBrakka(golpe, alvos)

    expect({ brakka: linhaDe('tok_brakka'), cleriga: linhaDe('tok_cleriga') }).toEqual({ brakka: `chega ${DANO}`, cleriga: 'fora da explosão' })
    expect(raiz.querySelector('button[type="submit"]')?.textContent).toBe('Lançar em 2 alvos · 1 fora Enter')
    if (golpe.formaDoAlcance === undefined) throw new Error('o golpe veio sem a forma do alcance')
    const doHost = foraDasCasas({ forma: golpe.formaDoAlcance, quemUsa: DA_ROSA, quemUsaTokenId: 'tok_rosa', direcao: null, mapa: { ...MAPA_SEM_PAREDES, grade: GRADE }, centro: DO_BRAKKA, alvos: [{ tokenId: 'tok_brakka', ficha: DO_BRAKKA }, { tokenId: 'tok_cleriga', ficha: DA_CLERIGA }] })
    expect(doHost).toBe('tok_cleriga')
  })

  it('quem está Intangível diz "chega 0", o número do motor; sem a condição à vista, o golpe segue com o dano', () => {
    const golpe = golpeDeTeste()
    mirarNoBrakka(golpe, alvosDaJogadora([INTANGIVEL]))

    const doMotor = anulacaoNoGolpe({ turnos: { ...turnosVazios(), selos: [INTANGIVEL] }, golpe: { nome: golpe.nome, atacanteTokenId: 'tok_rosa' }, alvoTokenId: 'tok_brakka', alvo: doBrakka, sistema: SISTEMA_DO_LABORATORIO, atacante: fichaDaRosa, reducoes: [], nomeDoAlvo: 'Brakka', rolarD20: () => 10, dano: DANO })
    expect(doMotor).toMatchObject({ anulou: true, dano: 0 })
    expect(linhaDe('tok_brakka')).toBe('Intangível: chega 0')

    // Tirada a condição, volta o número: a tela não inventa corte que quem olha não vê.
    mirarNoBrakka(golpe, alvosDaJogadora([]))
    expect(linhaDe('tok_brakka')).toBe(`chega ${DANO}`)

    // Com a exceção do Haki, a arma com balas e a Mão nua dizem 0 como o motor: nenhuma das duas tem o que perguntar.
    const comHaki = alvosDaJogadora([]).map((alvo) => (alvo.tokenId === 'tok_brakka' ? { ...alvo, selosQueAnulam: [INTANGIVEL_COM_HAKI] } : alvo))
    const ataques = golpesDeAtaque(vincentArmado(), SISTEMA_ONE_PIECE, undefined, null)
    const linhas = ataques.map((ataque) => {
      mirarNoBrakka(ataque, comHaki)
      return [ataque.nome, (ataque.balas ?? []).length > 0, linhaDe('tok_brakka')]
    })
    expect(linhas).toEqual([
      ['Rosa Fúnebre', true, 'Intangível: chega 0'],
      ['Mão nua', false, 'Intangível: chega 0'],
    ])
    const semHaki = anulacaoNoGolpe({ turnos: { ...turnosVazios(), selos: [INTANGIVEL_COM_HAKI] }, golpe: { nome: 'Mão nua', atacanteTokenId: 'tok_rosa' }, alvoTokenId: 'tok_brakka', alvo: doBrakka, sistema: SISTEMA_DO_LABORATORIO, atacante: fichaDaRosa, reducoes: [], nomeDoAlvo: 'Brakka', rolarD20: () => 10, dano: DANO })
    expect(semHaki).toMatchObject({ anulou: true, dano: 0 })
  })
})

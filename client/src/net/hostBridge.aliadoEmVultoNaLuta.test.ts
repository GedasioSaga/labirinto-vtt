// @vitest-environment node
/**
 * 0.6.39, O VULTO É SÓ DISTÂNCIA (docs/planos/consertos-0.6.39/VAZAMENTOS-2.md, R1 e E): em mapa sem luz, o colega além de
 * metade do raio de visão é vulto no mapa. Na luta, a ordem dos turnos já diz que ele é aliado: a carta, a vida, o Escudo, a
 * equipe, o retrato e a ficha dele chegam como de perto. O adversário em vulto e o colega com "Nome para os jogadores"
 * seguem escondidos. Pela ponte, nas duas batalhas, pelo que sai para a Ana.
 */
import { describe, expect, it } from 'vitest'
import { alvosDoRecorte } from '../components/batalha/dadosDoMenu'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { EQUIPES, ESCUDO_DA_YUME, lutaDragonBall, lutaOnePiece, naCasa, RETRATO, type LutaAberta } from './lutaPelaPonte.testkit'
import { parseBatalhaEstado } from './protocoloDaBatalha'

/** Visão de 7 casas, nenhuma luz no mapa: vulto além de 3,5 casas. A Rosa está na casa 2. */
const SEM_LUZ = { visionCells: 7 }
const A_5_CASAS = { x: naCasa(7) }

const daFicha = (tokenId: string, carta: object) => ({ estado: { cartas: expect.arrayContaining([expect.objectContaining({ tokenId, ...carta })]) } })
/** Tudo o que a batalha mandou à Ana, num texto só. */
const fioDaLuta = (luta: LutaAberta, rota: string): string => JSON.stringify(['estado', 'aliados', 'efeitos', 'iniciada'].flatMap((tipo) => luta.saidas(`${rota}.${tipo}`)))

describe.each([
  ['One Piece', 'batalha', lutaOnePiece, { equipe: { nome: 'Bando do Chapéu', cor: '#3f7fbf' }, escudo: ESCUDO_DA_YUME }],
  ['Dragon Ball', 'batalhaDBT', lutaDragonBall, { mesmoLado: true, pv: expect.objectContaining({ atual: expect.any(Number) }) }],
] as const)('o aliado em vulto na luta, %s', (_sistema, rota, abrir, doSistema) => {
  it('a 5 casas, no escuro: vulto no mapa, inteiro na luta', async () => {
    const luta = await abrir({ mapa: SEM_LUZ, fichas: { t_bia: A_5_CASAS } })
    expect(luta.saidas('snapshot').at(-1)).toMatchObject({ map: { tokens: expect.arrayContaining([expect.objectContaining({ id: 't_bia', name: '' })]) } })
    expect(luta.saidas(`${rota}.estado`).at(-1)).toMatchObject(daFicha('t_bia', { nome: 'Yume', lado: 'aliado', personagemId: 'p_bia', ...doSistema }))
    expect(luta.saidas(`${rota}.aliados`).at(-1)).toMatchObject({ personagens: [expect.objectContaining({ id: 'p_bia', nome: 'Yume', retrato: RETRATO.p_bia, recursos: expect.any(Object) })] })
  })

  it('cruzar o limite da visão não muda a lista dos aliados', async () => {
    const luta = await abrir({ mapa: SEM_LUZ })
    for (const casa of [7, 15, 7, 3]) luta.mudar('t_bia', { x: naCasa(casa) })
    expect(luta.saidas(`${rota}.aliados`)).toHaveLength(1)
    expect(luta.saidas(`${rota}.aliados`)[0]).toMatchObject({ personagens: [expect.objectContaining({ id: 'p_bia' })] })
  })

  it('o adversário em vulto segue escondido', async () => {
    const luta = await abrir({ mapa: SEM_LUZ, fichas: { t_caio: A_5_CASAS } })
    expect(luta.saidas(`${rota}.estado`).at(-1)).toMatchObject(daFicha('t_caio', { nome: '', lado: 'outro' }))
    for (const segredo of ['Zeca', 'p_caio', RETRATO.p_caio, EQUIPES[1]?.nome]) expect(fioDaLuta(luta, rota)).not.toContain(segredo)
  })

  it.each([['de perto', 3], ['em vulto', 7], ['fora da vista e de volta', 15]])('o aliado com "Nome para os jogadores" segue escondido, %s', async (_onde, casa) => {
    const luta = await abrir({ mapa: SEM_LUZ, fichas: { t_bia: { x: naCasa(casa), publicName: 'Mercador' } } })
    luta.mudar('t_bia', { x: naCasa(3) })
    expect(luta.saidas(`${rota}.estado`).at(-1)).toMatchObject(daFicha('t_bia', { nome: 'Mercador', lado: 'outro' }))
    for (const segredo of ['Yume', 'p_bia', RETRATO.p_bia]) expect(fioDaLuta(luta, rota)).not.toContain(segredo)
    expect(luta.saidas(`${rota}.aliados`)).toEqual([])
  })
})

describe('E: o lado na luta da carta disfarçada, One Piece', () => {
  /** As cartas que a tela da Ana tem, lidas do fio como ela lê. */
  const cartasDaAna = (luta: LutaAberta) => parseBatalhaEstado(luta.saidas('batalha.estado').at(-1))?.estado?.cartas ?? []
  const carta = (luta: LutaAberta, tokenId: string) => cartasDaAna(luta).find((candidata) => candidata.tokenId === tokenId)
  /** A mira da Ana, montada do recorte que ela recebeu. */
  const mira = (luta: LutaAberta) => {
    const cartas = cartasDaAna(luta)
    const alvos = alvosDoRecorte({ cartas, quemAge: carta(luta, 't_ana') ?? null, personagens: [], sistema: SISTEMA_ONE_PIECE, nomeDe: () => '', imagemDe: () => null })
    return Object.fromEntries(alvos.map((alvo) => [alvo.tokenId, { lado: alvo.lado, motivo: alvo.motivo ?? null }]))
  }

  it('a carta do disfarçado não traz o lado, e a mira segue certa: o aliado em vulto do lado dela, o adversário do outro', async () => {
    const luta = await lutaOnePiece({ mapa: SEM_LUZ, fichas: { t_bia: A_5_CASAS, t_caio: { y: naCasa(7) } } })
    expect(carta(luta, 't_bia')?.ladoNaLuta).toBe(carta(luta, 't_ana')?.ladoNaLuta)
    expect(carta(luta, 't_caio')).toEqual({ id: 'carta_t_caio', tokenId: 't_caio', nome: '', lado: 'outro' })
    expect(mira(luta)).toEqual({ t_ana: { lado: 'eu', motivo: null }, t_bia: { lado: 'aliado', motivo: null }, t_caio: { lado: 'outro', motivo: null } })
  })

  it('o aliado com outro nome sai como uma ficha qualquer, e a Ana ainda pode marcá-lo', async () => {
    const luta = await lutaOnePiece({ fichas: { t_bia: { publicName: 'Mercador' } } })
    expect(carta(luta, 't_bia')).toEqual({ id: 'carta_t_bia', tokenId: 't_bia', nome: 'Mercador', lado: 'outro' })
    expect(mira(luta).t_bia).toEqual({ lado: 'outro', motivo: null })
  })
})

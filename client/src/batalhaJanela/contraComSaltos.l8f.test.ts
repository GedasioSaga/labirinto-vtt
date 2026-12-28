/**
 * L8f do laboratório ("Ficou da L8e" (e), docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8): o contra-ataque do
 * NPC pela Mesa da batalha (`contraOP`) leva os saltos que o mestre escolheu, como o `agir` (a jornada
 * `lab-l8e-salto-pela-mesa.spec.ts` cobre só o `agir`). O pedido entra pelo fio da janela (`lerPedido`) e sai pelo
 * `aplicarPedidoOP`, o mesmo caminho da Mesa no app.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { CENA_DO_MAPA, entradaDoMapaDoMestre } from '../components/batalha/contratoDoCombate.testkit'
import { ABA_DAS_TECNICAS } from '../lib/batalha/leituraDaFicha'
import { bastiao, comAs, passivaComGatilho, rosaGuiada, sombra, yume } from '../lib/laboratorio/personas.testkit'
import { useBatalhaStore } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'
import { aplicarPedidoOP, espelhoOP } from './espelhoOP'
import { lerPedido } from './protocolo'

/** A Rosa Guiada NPC com a Sentinela de "qualquer ação": quem foge de perto dela ganha o contra-ataque (L7d). */
const ROSA_SENTINELA = { ...comAs(rosaGuiada.ficha, [passivaComGatilho('Sentinela', rosaGuiada.ficha, { quando: 'inimigoSai', n: 1, vezes: 'umaPorRodada', efeitos: [{ tipo: 'foraDaVez', acao: 'qualquer', deGraca: true }] })]), tipo: 'npc' as const }
const NOMES = ['Sombra', 'Yume', 'Bastião'] as const

afterEach(() => {
  useBatalhaStore.getState().reset()
})

describe('L8f (e): o contra-ataque da Mesa com o salto escolhido', () => {
  it('a Sombra foge da Rosa Sentinela; o Ricochete Guiado do contra pela Mesa salta no Bastião escolhido, não na Yume mais perto', () => {
    // Depois da fuga a Sombra fica em (9,2): a Yume a 2 casas dela e o Bastião a 3 (as 3 casas do salto).
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: ROSA_SENTINELA, casa: { col: 5, row: 2 } }], b: [{ ficha: sombra.ficha, casa: { col: 6, row: 2 } }, { ficha: yume.ficha, casa: { col: 11, row: 2 } }, { ficha: bastiao.ficha, casa: { col: 12, row: 2 } }] }, { comAsCasas: true })
    mapa.vezDe('Sombra')
    const sombraId = mapa.token('Sombra')
    const { tokens, grid } = useMapStore.getState().map
    const token = tokens.find((candidato) => candidato.id === sombraId)
    if (token === undefined) throw new Error('a Sombra não está no mapa')
    useMapStore.getState().setTokenPosition(sombraId, token.x + 3 * grid, token.y)
    useBatalhaStore.getState().somarCaminho(CENA_DO_MAPA, sombraId, 3, [{ col: 6, row: 2 }, { col: 7, row: 2 }, { col: 8, row: 2 }, { col: 9, row: 2 }])
    const contra = (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.turnos.contras ?? [])[0]
    expect(contra?.tokenId).toBe(mapa.token('Rosa Guiada'))
    // B27: a Mesa abre com quem fugiu marcado, e nenhum golpe diz que ele está fora do alcance: o contra o pega de onde ele saiu.
    const golpesDaMesa = espelhoOP(CENA_DO_MAPA)?.contra?.golpes ?? []
    const semAlcancar = (tokenId: string) => golpesDaMesa.filter((golpe) => golpe.notas?.[tokenId] === 'fora do alcance').map((golpe) => golpe.nome)
    expect({ quemFugiu: semAlcancar(sombraId), longe: semAlcancar(mapa.token('Bastião')) }).toEqual({ quemFugiu: [], longe: ['Sentinela'] })
    const ricochete = (ROSA_SENTINELA.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.nome === 'Ricochete Guiado')
    // O pedido como a janela da Mesa o manda (o fio confere o formato).
    const pedido = lerPedido({ acao: 'contra', sceneKey: CENA_DO_MAPA, golpeId: contra?.golpeId ?? '', golpe: `tecnica:${ricochete?.id ?? ''}`, alvos: [sombraId], saltos: [mapa.token('Bastião')] })
    if (pedido === null) throw new Error('o fio da Mesa recusou o contra com saltos')
    const antes = NOMES.map((nome) => mapa.recurso(nome, 'hp'))
    expect(aplicarPedidoOP(pedido)).toEqual({ ok: true, motivo: null })
    mapa.ninguemReage()
    expect(NOMES.map((nome, indice) => (antes[indice] ?? 0) - mapa.recurso(nome, 'hp')), 'o salto do contra deveria cair no Bastião escolhido').toEqual([40, 0, 20])
    mapa.fechar()
  })
})

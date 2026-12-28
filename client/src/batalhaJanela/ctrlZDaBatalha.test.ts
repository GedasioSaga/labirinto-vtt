/**
 * O CTRL+Z DO MAPA COM A BATALHA LIGADA (pedido do dono de 02/11/2026: o Desfazer na batalha). Uma pilha só, pela hora: volta a
 * última coisa que o MESTRE fez, no mapa ou na batalha. O que o jogador fez no meio (o passo dele e o golpe dele) fica.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CENA_DO_MAPA, entradaDoMapaDoMestre, SAPO } from '../components/batalha/contratoDoCombate.testkit'
import type { ZonaDaBatalha } from '../lib/batalha/combate'
import { bastiao, yume } from '../lib/laboratorio/personas.testkit'
import { fraseDoCtrlZ, ultimaLinhaQueSeDesfaz } from '../regras/batalha/desfazerAUltima'
import { andarDoJogadorNaBatalha } from '../stores/batalha/passoDoJogador'
import { useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { ponteDaBatalha, useBatalhaStore } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'
import { ligarPonteDasCondicoes } from '../stores/ponteDasCondicoes'
import { useToastStore } from '../stores/toastStore'
import { desfazerComABatalha, proximoCtrlZ } from './ctrlZDaBatalha'

const JOGADORA = { tipo: 'jogador', playerId: 'jogadora_de_teste', nome: 'Jogadora de Teste' } as const

const lugarDe = (tokenId: string) => {
  const token = useMapStore.getState().map.tokens.find((candidato) => candidato.id === tokenId)
  if (token === undefined) throw new Error(`a ficha ${tokenId} não está no mapa`)
  return { x: token.x, y: token.y }
}
const linhasDePe = () => (useBatalhaStore.getState().cenas[CENA_DO_MAPA]?.registro ?? []).filter((linha) => linha.tipo === 'dano' && linha.desfeita === undefined).map((linha) => linha.autor.tipo)
const avisos = () => useToastStore.getState().toasts.map((aviso) => aviso.text)
const segundos = (n: number) => vi.advanceTimersByTime(n * 1_000)
/** A ponte do mapa põe a aura e a zona em dia numa microtarefa, e o que ela escreve no mapa agenda outra. */
const naVezDaPonte = async () => {
  for (let voltas = 0; voltas < 5; voltas += 1) await Promise.resolve()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
})

afterEach(() => {
  useBatalhaStore.getState().reset()
  vi.useRealTimers()
})

describe('Ctrl+Z do mapa com a batalha ligada', () => {
  it('dois Ctrl+Z voltam o dano do mestre e depois a ficha que ele arrastou; o passo e o golpe da jogadora ficam', () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: bastiao.ficha, casa: { col: 5, row: 2 } }], b: [{ ficha: yume.ficha, casa: { col: 9, row: 2 } }] }, { comAsCasas: true })
    const [doBastiao, daYume] = [mapa.token('Bastião'), mapa.token('Yume')]
    const [casaDoBastiao, casaDaYume, hpDaYume, hpDoBastiao] = [lugarDe(doBastiao), lugarDe(daYume), mapa.recurso('Yume', 'hp'), mapa.recurso('Bastião', 'hp')]
    const { grid } = useMapStore.getState().map

    segundos(5)
    useMapStore.getState().moveToken(doBastiao, casaDoBastiao.x + grid, casaDoBastiao.y)
    segundos(5)
    expect(useBatalhaStore.getState().darDano(CENA_DO_MAPA, { tipo: 'mestre' }, daYume, 30)).toBe(true)
    segundos(5)
    // A jogadora anda e bate, depois do mestre: nada disso é do Ctrl+Z dele.
    useMapStore.getState().applyPlayerChange((map) => ({ ...map, tokens: map.tokens.map((token) => (token.id === daYume ? { ...token, y: token.y + grid } : token)) }))
    expect(useBatalhaStore.getState().darDano(CENA_DO_MAPA, JOGADORA, doBastiao, 20)).toBe(true)

    expect(fraseDoCtrlZ(proximoCtrlZ(CENA_DO_MAPA))).toMatch(/^Ctrl\+Z desfaz na batalha: .*30/)
    expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
    expect([mapa.recurso('Yume', 'hp'), mapa.recurso('Bastião', 'hp')]).toEqual([hpDaYume, hpDoBastiao - 20])
    expect(lugarDe(doBastiao).x).toBe(casaDoBastiao.x + grid)

    expect(fraseDoCtrlZ(proximoCtrlZ(CENA_DO_MAPA))).toBe('Ctrl+Z desfaz no mapa: Bastião andou')
    expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
    expect(lugarDe(doBastiao)).toEqual(casaDoBastiao)
    expect(lugarDe(daYume)).toEqual({ x: casaDaYume.x, y: casaDaYume.y + grid })
    expect(linhasDePe()).toEqual(['jogador'])
    expect(avisos()).toEqual(['Desfeito no mapa: Bastião andou. Ctrl+Y refaz.'])

    // Sem batalha na cena, a tecla segue sendo do mapa.
    expect(desfazerComABatalha('cena_sem_batalha')).toBe(false)
    mapa.fechar()
  })

  it('a linha que a aura escreve sozinha não prende a tecla: cada Ctrl+Z volta o gesto seguinte do mestre', async () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: bastiao.ficha, casa: { col: 2, row: 2 } }, { ficha: yume.ficha, casa: { col: 9, row: 2 } }], b: [{ ficha: SAPO, casa: { col: 12, row: 9 } }] }, { comAsCasas: true })
    const desligar = ligarPonteDasCondicoes()
    const [doBastiao, daYume] = [mapa.token('Bastião'), mapa.token('Yume')]
    const [casaDoBastiao, casaDaYume] = [lugarDe(doBastiao), lugarDe(daYume)]
    const { grid } = useMapStore.getState().map

    segundos(5)
    useMapStore.getState().moveToken(doBastiao, casaDoBastiao.x + grid, casaDoBastiao.y)
    await naVezDaPonte()
    segundos(5)
    expect(useBatalhaStore.getState().porSelo(CENA_DO_MAPA, doBastiao, { nome: 'Inspirado', turnos: 3 })).toBe(true)
    segundos(5)
    useMapStore.getState().moveToken(daYume, casaDoBastiao.x + 2 * grid, casaDaYume.y)
    await naVezDaPonte()
    expect(mapa.selos('Yume')).toEqual(['Inspirado'])

    const voltou: (string | null)[] = []
    for (let vezes = 0; vezes < 3; vezes += 1) {
      segundos(5)
      voltou.push(fraseDoCtrlZ(proximoCtrlZ(CENA_DO_MAPA)))
      expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
      await naVezDaPonte()
    }
    expect(voltou).toEqual(['Ctrl+Z desfaz no mapa: Yume andou', expect.stringMatching(/^Ctrl\+Z desfaz na batalha: .*Inspirado/), 'Ctrl+Z desfaz no mapa: Bastião andou'])
    expect([mapa.selos('Bastião'), mapa.selos('Yume'), lugarDe(doBastiao), lugarDe(daYume)]).toEqual([[], [], casaDoBastiao, casaDaYume])
    desligar()
    mapa.fechar()
  })

  it('o tiro de canhão da jogadora e a armadilha em que ela pisou não são do mestre; e a vez que ele passou não volta por baixo deles', async () => {
    const mapa = entradaDoMapaDoMestre({ a: [{ ficha: bastiao.ficha, casa: { col: 2, row: 2 } }], b: [{ ficha: yume.ficha, casa: { col: 9, row: 2 } }] }, { comAsCasas: true })
    const desligar = ligarPonteDasCondicoes()
    const loja = useBatalhaStore.getState
    const { grid } = useMapStore.getState().map
    const cena = () => loja().cenas[CENA_DO_MAPA]
    const daVez = () => cena().turnos.cartas.find((carta) => carta.id === cena().turnos.vez)
    const vidas = () => [mapa.recurso('Bastião', 'hp'), mapa.recurso('Yume', 'hp')]

    // O mestre passa a vez para a ficha da jogadora e, já na vez dela, tira 30 do outro.
    segundos(5)
    expect(loja().passarVez(CENA_DO_MAPA)).toBe(true)
    const vezDela = daVez()
    if (vezDela === undefined) throw new Error('sem vez')
    const outro = [mapa.token('Bastião'), mapa.token('Yume')].find((tokenId) => tokenId !== vezDela.tokenId) ?? ''
    segundos(5)
    const antesDoDano = vidas()
    expect(loja().darDano(CENA_DO_MAPA, { tipo: 'mestre' }, outro, 30)).toBe(true)

    // Ela atira do canhão e anda para cima de uma armadilha de 60. O pedido dela chega noutra volta do relógio.
    await naVezDaPonte()
    segundos(5)
    expect(ponteDaBatalha.tiroDeCanhao?.(CENA_DO_MAPA, vezDela.tokenId, true)).toMatchObject({ linha: expect.any(String) })
    const de = lugarDe(vezDela.tokenId)
    const casa = { col: Math.floor(de.x / grid), row: Math.floor(de.y / grid) }
    const armadilha: ZonaDaBatalha = { id: 'zona_de_teste', nome: 'Runa de Teste', donoTokenId: outro, donoPersonagemId: null, forma: { tipo: 'raio', casas: 1 }, longe: false, origem: { col: casa.col, row: casa.row + 3, tamanho: 1 }, direcao: 'norte', ateRodada: 99, pegas: [], dentro: [], armadilha: { quem: 'inimigos', dano: 60, disparos: 1, escondida: true } }
    useBatalhaStore.setState({ cenas: { ...loja().cenas, [CENA_DO_MAPA]: { ...cena(), turnos: { ...cena().turnos, zonas: [armadilha] } } } })
    andarDoJogadorNaBatalha(CENA_DO_MAPA, vezDela.tokenId, 2, [casa, { ...casa, row: casa.row + 1 }, { ...casa, row: casa.row + 2 }], { playerId: JOGADORA.playerId, nome: JOGADORA.nome }, { batalha: loja, dbt: useBatalhaDBTStore.getState })
    useMapStore.getState().applyPlayerChange((map) => ({ ...map, tokens: map.tokens.map((token) => (token.id === vezDela.tokenId ? { ...token, y: token.y + 2 * grid } : token)) }))
    await naVezDaPonte()
    expect(cena().registro.at(-1)?.texto).toContain('Runa de Teste')

    // O Ctrl+Z do mestre volta o dano dele, e não o tiro nem a armadilha.
    expect(fraseDoCtrlZ(proximoCtrlZ(CENA_DO_MAPA))).toMatch(/^Ctrl\+Z desfaz na batalha: .*30/)
    expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
    const doPasso = vidas().map((vida, indice) => antesDoDano[indice] - vida)
    expect(doPasso.sort()).toEqual([0, 60])

    // Dali para trás só há a vez que ele passou, e a jogadora já jogou nela: a tecla não mexe em nada e diz por quê.
    const dePe = () => cena().registro.filter((linha) => linha.desfeita === undefined).map((linha) => linha.id)
    const antesDaTecla = [dePe(), daVez()?.id, lugarDe(vezDela.tokenId)]
    expect(fraseDoCtrlZ(proximoCtrlZ(CENA_DO_MAPA))).toMatch(/jogador já jogou/)
    expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
    expect([dePe(), daVez()?.id, lugarDe(vezDela.tokenId)]).toEqual(antesDaTecla)
    expect(avisos().at(-1)).toMatch(/jogador já jogou.*Desfazer/)

    // O Desfazer da mesa segue a ordem: a jogada dela primeiro. Voltou tudo dela, a vez volta pela tecla.
    for (const texto of ['Runa de Teste', 'canhão']) {
      const ultima = ultimaLinhaQueSeDesfaz(cena().registro)
      expect(ultima?.texto).toContain(texto)
      expect(loja().desfazer(CENA_DO_MAPA, ultima?.id ?? '', { tipo: 'mestre' })).toBe(true)
    }
    expect(desfazerComABatalha(CENA_DO_MAPA)).toBe(true)
    expect(daVez()?.tokenId).toBe(outro)
    desligar()
    mapa.fechar()
  })
})

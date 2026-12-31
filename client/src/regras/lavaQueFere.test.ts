/**
 * A LAVA QUE FERE (31/12/2026): nasce desligada, conta uma vez por ficha que está nela, e não pega quem está na ponte, no ar, na lava fria ou no
 * trecho que a comporta cortou. O balanceador faz a mesma conta da mesa. E o vulcão solto por uma alavanca, com a volta que devolve o que era.
 */
import { describe, expect, it } from 'vitest'
import { DANO_DO_CEU } from '../lib/ambiente'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { comVersaoDoFormato } from '../lib/versaoDoFormato'
import { lavaDaLuta } from '../lib/treino/ceuDaLuta'
import { OPCOES_DO_BALANCEADOR } from '../lib/treino/opcoesDoRobo'
import type { Agua, MapData, Prop, Token } from '../types/map'
import { alvoDoVulcao, efeitoDoVulcao, vulcaoDoAlvo } from './automacao/efeitos/vulcao'
import { novoMundo } from './automacao/mundo'
import { danoQueCaiNaFicha } from './danoDoCeu'
import { danoDasErupcoes } from './erupcao'
import { danoDaLavaNaCena, lavaNaFicha } from './lavaQueFere'
import { luzesDaLava } from './luz/lavaQueClareia'
import { mudarErupcao, porVulcao, VULCAO_NOVO } from './relevo/vulcao'

const G = 40
const DANO = { ligado: true, quanto: 7, aCadaS: 10 }
const RIO: Agua = { id: 'lava', tipo: 'rio', liquido: 'lava', cor: '#d9541e', largura: 2, pontos: [{ x: 40, y: 400 }, { x: 440, y: 400 }, { x: 840, y: 400 }], dano: DANO }
const ficha = (x: number, y: number, extra: Partial<Token> = {}): Token => ({ id: 'heroi', characterId: null, name: 'heroi', x, y, size: 1, image: null, ...extra })
const cena = (lava: Agua = RIO, extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'M', 25, 25, G), aguas: [lava], ...extra })
const COMPORTA: Prop = { id: 'comporta', src: '', x: 440, y: 400, width: 40, height: 80, linkedMapPath: null, mobilia: 'comporta', cortaAgua: { segundos: 3 } }
const quanto = (map: MapData, quem: Token): number => lavaNaFicha(map, quem)?.quanto ?? 0

describe('a lava que fere', () => {
  it('fere quem está nela, e só; a comporta fechada esfria o que vem depois dela, que não fere nem clareia', () => {
    const [dentro, abaixo] = [ficha(300, 400), ficha(700, 400)]
    expect([quanto(cena(), dentro), quanto(cena(), ficha(300, 600))]).toEqual([7, 0])
    // Nasce desligada, a água não fere, e a fria e a que os jogadores não veem também não.
    const semDano: Agua[] = [{ ...RIO, dano: undefined }, { ...RIO, dano: { ...DANO, ligado: false } }, { ...RIO, liquido: undefined }, { ...RIO, cor: '#3d3230' }, { ...RIO, secret: true }]
    expect(semDano.map((lava) => quanto(cena(lava), dentro))).toEqual([0, 0, 0, 0, 0])
    expect(quanto(cena(), { ...dentro, movimento: { jeito: 'voar', altura: 2 } })).toBe(0)
    const cortada = cena(RIO, { props: [COMPORTA] })
    expect([quanto(cortada, dentro), quanto(cortada, abaixo), quanto(cena(), abaixo)]).toEqual([7, 0, 7])
    const claros = (map: MapData): number => luzesDaLava(map.aguas ?? [], map, 0).filter((luz) => luz.x > 520).length
    expect(claros(cena({ ...RIO, brilhoDaLava: 80 }))).toBeGreaterThan(0)
    expect(claros(cena({ ...RIO, brilhoDaLava: 80 }, { props: [COMPORTA] }))).toBe(0)
    // Ida e volta no arquivo, com o número do formato que a conhece.
    expect(deserializeMap(serializeMap(cena())).aguas?.[0].dano).toEqual(DANO)
    expect(comVersaoDoFormato(cena()).versaoDoFormato).toBe(73)
    expect(comVersaoDoFormato(cena(semDano[0])).versaoDoFormato).not.toBe(73)
  })

  it('a soma do céu para em 20, o balanceador acerta um por rodada, e a alavanca solta o vulcão uma vez só', () => {
    let n = 0
    const { map: comVulcao, id: forma } = porVulcao(createEmptyMap('v', 'V', 96, 76, G), 0, { ...VULCAO_NOVO, raio: 24 }, { lugar: [48, 38], semente: 7, novoId: () => `a${(n += 1)}` })
    if (forma === null) throw new Error('o vulcão devia caber')
    const perto = { x: 30 * G, y: 38 * G }
    const bravo = mudarErupcao(comVulcao, 0, forma, { dano: true, quantoDano: 15, umaVez: true, duracao: 20 }).map
    const mundo = novoMundo(bravo, 1_000_000)
    const efeito = { id: 'e', ligado: true, tipo: 'vulcao', valor: 'soltar', alvo: alvoDoVulcao(0, forma), voltaAoRepetir: true } as const
    const antes = efeitoDoVulcao.valorDeAgora(efeito, mundo) ?? ''
    const solto = efeitoDoVulcao.aplicar({ efeito, sentido: 'ida', indice: 0, atrasoS: 0 }, mundo)
    expect(vulcaoDoAlvo(solto.mapa, efeito.alvo)).toMatchObject({ atividade: 'erupcao', erupcao: { desde: 1_000_000 } })
    // Uma vez: fere enquanto estoura, e depois não volta.
    expect([1_010_000, 1_030_000, 9_000_000].map((agora) => danoDasErupcoes(solto.mapa, agora))).toEqual([15, 0, 0])
    const voltou = efeitoDoVulcao.aplicar({ efeito, sentido: 'volta', indice: 0, atrasoS: 0, como: 'antes', antes }, solto).mapa
    expect(vulcaoDoAlvo(voltou, efeito.alvo)?.atividade).toBe(vulcaoDoAlvo(bravo, efeito.alvo)?.atividade)

    const chove = { chuvaDeFogo: { ligada: true, intensidade: 50, dano: { ligado: true, porTurno: 12 } } }
    const sempre = mudarErupcao(solto.mapa, 0, forma, { umaVez: false }).map
    expect(danoQueCaiNaFicha({ ...sempre, ambiente: chove }, perto).dano).toBe(DANO_DO_CEU.maximo)

    const pega = lavaDaLuta({ ...OPCOES_DO_BALANCEADOR, danoDaLava: danoDaLavaNaCena(cena()) }, 5, () => 4)
    const acertos = Array.from({ length: 4000 }, () => pega?.() ?? 0)
    expect(acertos.every((d) => d === 0 || d === quanto(cena(), ficha(300, 400)))).toBe(true)
    expect(acertos.filter((d) => d > 0).length / 1000).toBeGreaterThan(0.85)
    expect(acertos.filter((d) => d > 0).length / 1000).toBeLessThan(1.15)
    expect(lavaDaLuta({ ...OPCOES_DO_BALANCEADOR, danoDaLava: danoDaLavaNaCena(cena({ ...RIO, dano: undefined })) }, 5, () => 4)).toBeUndefined()
  })
})

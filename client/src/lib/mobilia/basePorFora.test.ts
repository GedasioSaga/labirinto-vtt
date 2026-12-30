/**
 * A BASE DE TRANSMISSÃO POR FORA (30/12/2026): cada nome do pedido acha a peça, toda peça nova tem três versões ou mais, a cena pronta vai e volta
 * do arquivo e um Ctrl+Z devolve o mapa de antes, e a cor do mestre chega ao desenho da peça e à faixa do muro sem mexer na de fábrica.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { chaveDoMovel, textoDaChave } from '../../pixi/moveis/chaveDoMovel'
import { malhasDosMateriais } from '../../pixi/paredesComMaterial'
import { useMapStore } from '../../stores/mapStore'
import { temTextura } from '../../texturas/meioTermo/moveis'
import type { Prop, TipoMobilia, Wall } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import { criarMovel, ROTULO_MOBILIA } from '../mobilia'
import { IDS_DA_BASE_POR_FORA } from './doMovelDaArteNova/ids'
import { acharObjetos, grupoDoObjeto, tituloDoGrupo } from './gruposDoObjeto'
import { TIPOS_DA_CONSTRUCAO, TIPOS_DO_OBJETO } from './pecasNovas'
import { versoesDoMovel } from './versoes'

/** Os nomes do pedido: os que ganharam desenho novo e os que já existiam. */
const NA_BUSCA: readonly (readonly [string, TipoMobilia])[] = [
  ['torre-farol', 'torreFarol'], ['farol', 'torreFarol'], ['torreão', 'torreaoComFaixa'], ['ameias', 'torreaoComFaixa'], ['guarita', 'guaritaDePedra'], ['antena-mastro', 'antenaMastro'],
  ['cabos esticados', 'antenaMastro'], ['antena parabólica grande', 'antenaGiratoria'], ['torre de treliça', 'torreDeHastes'], ['roda de hastes', 'torreDeHastes'], ['gerador de fora', 'geradorDeFora'],
  ['caixa de força', 'caixaDeForca'], ['poste com corrente', 'posteComCorrente'], ['poste de alto-falante', 'posteDeAltoFalantes'], ['holofote de vigia', 'holofoteDeVigia'], ['hélice de vento', 'heliceDeVento'],
  ['barreira', 'muretaDaBase'], ['portão de base', 'portaoDaBase'], ['sacos de areia', 'sacosDeAreia'], ['bandeira comprida', 'bandeiraComprida'], ['heliponto', 'circuloDePouso'], ['círculo de pouso', 'circuloDePouso'],
  ['trepadeira', 'trepadeiraDeParede'], ['hera', 'trepadeiraDeParede'], ['canos de cobre', 'canosDeParede'], ['radiografia', 'radiografia'], ['cadeira de couro', 'cadeiraGiratoria'],
]
const muro = (id: string, x1: number, x2: number, color?: string): Wall => ({ id, x1, y1: 200, x2, y2: 200, blocksLight: true, blocksMove: true, door: null, material: 'pedra-branca-com-faixa', ...(color === undefined ? {} : { color }) })

/** O nome da imagem que a peça pede: mudou a cor, muda o nome. */
function texto(prop: Prop): string {
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) throw new Error(`${prop.mobilia} sem desenho`)
  return textoDaChave(chave)
}

describe('a base de transmissão por fora (30/12/2026)', () => {
  beforeEach(() => useMapStore.setState({ map: { ...createEmptyMap('m', 'Costa', 30, 20, 64), offFloor: 'free' }, past: [], future: [], pisoAtivo: 0 }))

  it('todo nome do pedido acha a peça, com três versões ou mais, e a cena pronta sai inteira num Ctrl+Z', () => {
    const itens = [...TIPOS_DO_OBJETO, ...TIPOS_DA_CONSTRUCAO].map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: tituloDoGrupo(grupoDoObjeto(tipo)) }))
    for (const [nome, tipo] of NA_BUSCA) expect.soft(acharObjetos(itens, nome).map((item) => item.tipo), nome).toContain(tipo)
    for (const tipo of IDS_DA_BASE_POR_FORA) expect.soft([temTextura(tipo), (versoesDoMovel(tipo)?.opcoes.length ?? 0) >= 3], tipo).toEqual([true, true])

    const antes = useMapStore.getState().map
    expect(useMapStore.getState().porBaseDeTransmissao('noite')).toEqual([])
    const { map } = useMapStore.getState()
    expect([map.periodoFixo, map.ladoDeFora?.paisagem, map.aguas?.length, map.regions.map((r) => r.room?.name)]).toEqual(['noite', 'marAberto', 1, ['Sala de rádio']])
    // A sala de rádio sai mobiliada com as bancadas dela, e as peças novas estão todas no pátio ou no muro (menos a radiografia, que é do hospital).
    const postas = new Set(map.props.map((p) => p.mobilia))
    expect([...IDS_DA_BASE_POR_FORA.filter((tipo) => tipo !== 'radiografia'), 'bancadaDeRadio', 'radarDeParede', 'antenaGiratoria', 'torreDeHastes'].filter((tipo) => !postas.has(tipo as TipoMobilia))).toEqual([])

    const volta = deserializeMap(serializeMap(map))
    expect([volta.floor, volta.walls, volta.aguas, volta.carimbos]).toEqual([map.floor, map.walls, map.aguas, map.carimbos])
    expect(volta.props.map(({ mobilia, mobiliaVersao, x, y, width, rotation }) => ({ mobilia, mobiliaVersao, x, y, width, rotation }))).toEqual(map.props.map(({ mobilia, mobiliaVersao, x, y, width, rotation }) => ({ mobilia, mobiliaVersao, x, y, width, rotation })))
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toEqual(antes)
  })

  it('a cor do mestre troca a imagem da peça e a faixa do muro; a de fábrica não muda nada', () => {
    const torre = criarMovel('torreFarol', { x: 300, y: 300 }, 50, 'torre')
    const chave = (cor: Partial<typeof torre>): string => texto({ ...torre, ...cor })
    const deFabrica = chave({})
    expect(chave({ mobiliaCorDaLinha: '#a0463b' })).not.toBe(deFabrica)
    expect(chave({ mobiliaCor: '#6d7a55' })).not.toBe(chave({ mobiliaCorDaLinha: '#6d7a55' }))
    // A peça sem as duas tintas pede a mesma imagem de antes, letra por letra.
    expect(texto(criarMovel('barril', { x: 0, y: 0 }, 50, 'barril'))).toBe('barril|de-cima|frente|carvalho,ferro|retangular|r|7|7|1')

    const faixas = (...walls: Wall[]): (string | undefined)[] => malhasDosMateriais(walls, 64).flatMap((m) => (m.faixa === undefined ? [] : [m.faixa.cor]))
    expect(faixas(muro('a', 0, 600))).toEqual(['#35618f'])
    expect(new Set(faixas(muro('a', 0, 600, '#a0463b'), muro('b', 700, 1300)))).toEqual(new Set(['#a0463b', '#35618f']))
    // Do muro inteiro: as ligadas ponta com ponta levam a cor juntas, e a solta não.
    useMapStore.setState((s) => ({ map: { ...s.map, walls: [muro('a', 0, 600), muro('b', 600, 900), muro('solta', 1000, 1400)] } }))
    useMapStore.getState().setWallColor('a', '#a0463b', true)
    expect(useMapStore.getState().map.walls.map((w) => w.color)).toEqual(['#a0463b', '#a0463b', undefined])
  })
})

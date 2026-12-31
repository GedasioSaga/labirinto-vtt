/**
 * O QUE A JOGADORA VIU (30/12/2026): cada tipo de peça da cena em cada situação, todas juntas. A tela dela depende só do que ela viu:
 * duas mesas iguais nisso mandam as mesmas mensagens, e o que ela viu continua como ela viu até ela voltar lá.
 */
import { describe, expect, it } from 'vitest'
import { sorteador } from '../lib/batalha/batalha.fixture'
import type { MapData } from '../types/map'
import { caixa, COM_A_ZONA_REVELADA, comPecas, DE_UM_LUGAR, G, type Lugar, muro, NOMES_DOS_TIPOS, noPiso, type Passo, PELA_REGUA_DO_PASSO, por, recebe, semNada, SO_A_PARTE_VISTA, SO_NO_TERREO, SORTEADOS, type Tipo, vazio } from './oQueElaViu.fixture'

/** Dezenas de mesas por teste: com a máquina cheia, os 5 s de fábrica não bastam. */
const SEM_PRESSA_MS = 120_000

const PERTO: Lugar = [9, 12]
const AQUI: Lugar = [12, 12]
const DO_LADO: Lugar = [12, 8.5]
const LONGE: Lugar = [36, 12]
const LA: Lugar = [39, 12]

/** A casa fechada em volta de um lugar. `teto`: com telhado; senão, a sala secreta. */
function casaEm(map: MapData, [x, y]: Lugar, teto: boolean, meio = 3): MapData {
  const [a, b, c, d] = [[x - meio, y - meio], [x + meio, y - meio], [x + meio, y + meio], [x - meio, y + meio]] satisfies Lugar[]
  const daCasa = { regionId: 'casa' }
  return comPecas(map, {
    regions: [{ id: 'casa', points: caixa(a[0], a[1], c[0], c[1]), tag: '', fillColor: '#777777', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Casa', ...(teto ? { roof: true } : {}) }, ...(teto ? {} : { secret: true }) }],
    walls: [muro('casa-n', a, b, daCasa), muro('casa-l', b, c, daCasa), muro('casa-s', c, d, daCasa), muro('casa-o', d, a, daCasa)],
  })
}
const comZona = (map: MapData, [x, y]: Lugar, revealed = false): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Zona', revealed, points: caixa(x - 4, y - 4, x + 4, y + 4) }] })
/** Uma abertura no chão, por onde se vê um pedaço do andar de baixo. */
const comAbertura = (map: MapData, [x, y]: Lugar): MapData => ({ ...map, aberturas: [{ id: 'ab', tipo: 'sacada', fundo: 'andar', mostrar: 'aoVivo', deOnde: 'beira', altura: 'media', cenaDeBaixo: 'embaixo', pontos: caixa(x - 2, y - 2, x + 2, y + 2) }] })

/** Duas mesas iguais no que ela viu. */
type Par = readonly [Passo[], Passo[]]
const passeio = (perto: MapData, ...depois: MapData[]): Passo[] => [{ map: perto, ana: PERTO }, ...depois.map((map) => ({ map, ana: LONGE }))]

function situacoes(tipo: Tipo): Record<string, Par> {
  const nada = semNada(tipo)
  const uma = por(tipo, nada, 'p', AQUI)
  const outra = por(tipo, nada, 'p', AQUI, true)
  const deBaixo = (map: MapData): MapData => por(tipo, map, 'q', [AQUI[0], AQUI[1] + 0.5])
  const naCasa = (map: MapData, teto: boolean): MapData => casaEm(map, AQUI, teto)
  /**
   * A peça que vai de uma coluna a outra, com a sala secreta fechada no caminho ou sem ela. A jogadora está perto da entrada, depois se
   * afasta, e de longe dela o mestre muda a peça de lugar e a apaga.
   */
  const deAte = (de: number, ate: number, secreta = true): Passo[] => {
    const com = (map: MapData): MapData => (secreta ? naCasa(map, false) : map)
    const [map, mexida] = [AQUI, [AQUI[0], AQUI[1] + 0.5] satisfies Lugar].map((em) => com(por(tipo, nada, 'p', em, false, [de, ate])))
    return [{ map, ana: [6, 8.5] }, ...[map, mexida, com(nada)].map((m) => ({ map: m, ana: LONGE }))]
  }
  /** A peça que passa muito do que ela enxerga: a que mostra só a parte vista é a mesma até qualquer coluna. */
  const ateLonge = (ate: number): Passo[] => {
    const map = por(tipo, nada, 'p', AQUI, false, [8, ate])
    return [{ map, ana: PERTO }, { map, ana: [9, 3] }]
  }
  /** A água nova, com mato na beira, que ela vê só por um canto: na outra ponta, que ela já conhecia, nada conta até onde a água vai. */
  const porUmCanto = (ate: number): Passo[] => {
    const comMato = (map: MapData): MapData => ({ ...map, bordas: { beira: { ligado: true, valor: 100 } } })
    return [{ map: comMato(nada), ana: LONGE }, { map: comMato(por(tipo, nada, 'p', AQUI, false, [8, ate])), ana: PERTO }]
  }
  /** O rio que ela viu correr, e a comporta rio acima, que o mestre fecha com ela longe. */
  const comComporta = (fechada: boolean): MapData =>
    comPecas(por(tipo, nada, 'p', AQUI, false, [6, 18]), { props: [{ id: 'comporta', src: '', x: 7 * G, y: AQUI[1] * G, width: G, height: 2 * G, linkedMapPath: null, mobilia: 'comporta', cortaAgua: { segundos: 3 }, ...(fechada ? {} : { mobiliaVersao: 'aberta' }) }] })
  const comMuroEscondido = (map: MapData): MapData => comPecas(map, { walls: [muro('escondido', [AQUI[0], AQUI[1] - 3], [AQUI[0], AQUI[1] + 3], { hidden: true, blocksLight: false })] })
  const emVolta = (dentro: boolean): Passo[] => {
    const dosLados = por(tipo, por(tipo, nada, 'e', AQUI, false, [6, 9]), 'd', AQUI, false, [15, 18])
    const map = naCasa(dentro ? por(tipo, dosLados, 'p', AQUI, false, [9, 15]) : dosLados, false)
    return [{ map, ana: [6, 8.5] }, { map, ana: LONGE }]
  }
  /** Vista pelo chão aberto do andar de cima. */
  const deCima = (perto: MapData, ...depois: MapData[]): Passo[] => passeio(perto, ...depois).map((p) => ({ ...p, piso: 1 }))
  const embaixo = (map: MapData): Passo[] => [{ map: comAbertura(nada, AQUI), embaixo: map, ana: PERTO }]
  /** Ela já passou pelo lugar e está longe quando a mesa muda. */
  const longe: Record<string, Par> = {
    'mudada longe': [passeio(uma, uma, outra), passeio(uma, uma, uma)],
    'apagada longe': [passeio(uma, uma, nada), passeio(uma, uma, uma)],
    'apagada longe, embaixo de outra': [passeio(deBaixo(uma), deBaixo(uma), deBaixo(nada)), passeio(deBaixo(uma), deBaixo(uma), deBaixo(uma))],
    'posta longe': [passeio(nada, nada, uma), passeio(nada, nada, nada)],
    'mudada longe, e a página recarregada': [[...passeio(uma, uma, outra), { map: outra, ana: LONGE, volta: true }], [...passeio(uma, uma, uma), { map: uma, ana: LONGE, volta: true }]],
    'telhado posto longe em cima': [passeio(uma, uma, naCasa(uma, true)), passeio(uma, uma, uma)],
    'monumento posto longe em cima': [passeio(uma, uma, por('monumento', uma, 'm', AQUI)), passeio(uma, uma, uma)],
    ...(COM_A_ZONA_REVELADA.has(tipo) ? {} : { 'zona oculta revelada longe': [passeio(comZona(uma, AQUI), comZona(uma, AQUI), comZona(uma, AQUI, true)), passeio(comZona(uma, AQUI), comZona(uma, AQUI), comZona(uma, AQUI))] satisfies Par }),
    'vista na sala secreta que ela abriu, e mudada longe': [
      [naCasa(uma, false), naCasa(uma, false), naCasa(outra, false)].map((map, i): Passo => ({ map, ana: i === 0 ? [11, 13] : LONGE })),
      [naCasa(uma, false), naCasa(uma, false), naCasa(uma, false)].map((map, i): Passo => ({ map, ana: i === 0 ? [11, 13] : LONGE })),
    ],
    'vista do andar de cima, e mudada longe': [deCima(uma, uma, outra), deCima(uma, uma, uma)],
    'mudada diante de outra jogadora': [passeio(uma, uma, outra).map((p, i) => ({ ...p, bia: i === 0 ? LA : PERTO })), passeio(uma, uma, uma).map((p, i) => ({ ...p, bia: i === 0 ? LA : PERTO }))],
  }
  const acabaNaSala: Record<string, Par> = {
    'acaba dentro da sala secreta fechada': [deAte(6, 12), deAte(6, 10.5)],
    'acaba dentro da sala secreta fechada, quase toda lá': [deAte(7.5, 13.75), deAte(7.5, 12.5)],
    // O piso da sala, desenhado um pouco maior que ela.
    ...(tipo === 'gás' ? {} : { 'enche a sala secreta fechada': [deAte(8.75, 15.25), deAte(8.75, 15.25).map((p) => ({ ...p, map: naCasa(nada, false) }))] satisfies Par }),
  }
  return {
    'nunca vista': [[{ map: por(tipo, nada, 'p', LA), ana: PERTO }], [{ map: nada, ana: PERTO }]],
    ...longe,
    ...(SO_NO_TERREO.has(tipo) ? {} : { 'em outro piso': [[{ map: noPiso(uma, 1), ana: PERTO }], [{ map: nada, ana: PERTO }]] satisfies Par }),
    'longe da abertura por onde ela olha': [embaixo(por(tipo, nada, 'p', LA)), embaixo(nada)],
    ...(tipo === 'gás' ? { 'dos dois lados da sala secreta fechada, com e sem ele lá dentro': [emVolta(true), emVolta(false)] satisfies Par } : {}),
    ...(SO_A_PARTE_VISTA.has(tipo) ? { 'vista em parte': [ateLonge(34), ateLonge(43)] satisfies Par } : {}),
    ...(tipo === 'lago' || tipo === 'rio' ? { 'vista por um canto, com mato na beira': [porUmCanto(34), porUmCanto(43)] satisfies Par } : {}),
    ...(tipo === 'rio' ? { 'comporta baixada longe': [passeio(comComporta(false), comComporta(false), comComporta(true)), passeio(comComporta(false), comComporta(false), comComporta(false))] satisfies Par } : {}),
    'vista, com um muro escondido por cima': [passeio(comMuroEscondido(uma), comMuroEscondido(uma)), passeio(uma, uma)],
    'nunca vista, com o teto fechado em cima': [[{ map: naCasa(uma, true), ana: [6, 12] }], [{ map: naCasa(nada, true), ana: [6, 12] }]],
    'dentro da sala secreta fechada': [[{ map: naCasa(uma, false), ana: [6, 12] }], [{ map: naCasa(nada, false), ana: [6, 12] }]],
    // A rocha é a mesma na zona (`lib/nevoa/cavernaEscondida.ts`).
    ...(tipo === 'caverna' ? {} : { 'dentro da zona oculta': [[{ map: comZona(uma, AQUI), ana: [6, 12] }], [{ map: comZona(nada, AQUI), ana: [6, 12] }]] satisfies Par }),
    ...(DE_UM_LUGAR.has(tipo) ? {} : { 'atravessa a sala secreta fechada': [deAte(7.5, 16.5), deAte(7.5, 16.5, false)] satisfies Par }),
    ...(DE_UM_LUGAR.has(tipo) || PELA_REGUA_DO_PASSO.has(tipo) ? {} : acabaNaSala),
  }
}

/** Uma mesa sorteada, em par: igual no que ela viu, e diferente no resto. */
function mesaSorteada(semente: number): { par: Par; tipos: Tipo[] } {
  const rng = sorteador(semente)
  const entre = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1))
  const tipos: Tipo[] = []
  const mais = (map: MapData, id: string, em: Lugar, outra = false): MapData => {
    const tipo = SORTEADOS[entre(0, SORTEADOS.length - 1)]
    tipos.push(tipo)
    return por(tipo, map, id, em, outra)
  }
  const casa: Lugar = [9, 5]
  const comeco = rng() < 0.5 ? casaEm(vazio, casa, rng() < 0.5, 2) : vazio
  // O que ela vê no primeiro passo, e o que o mestre faz ali depois que ela sai.
  let perto = comeco
  for (let i = entre(1, 3); i > 0; i -= 1) perto = mais(perto, `perto-${i}`, [entre(5, 12), entre(9, 16)])
  let mexido = rng() < 0.5 ? comeco : perto
  for (let i = entre(1, 2); i > 0; i -= 1) mexido = mais(mexido, `depois-${i}`, [entre(5, 11), entre(9, 16)], rng() < 0.5)
  // O que ela nunca viu: do outro lado do mapa e dentro da casa fechada.
  const resto = (map: MapData, vez: string): MapData => {
    const longe = mais(map, `longe-${vez}`, [entre(38, 44), entre(4, 20)])
    return comeco === vazio ? longe : mais(longe, `casa-${vez}`, casa, true)
  }
  const MEIO: Lugar = [24, 12]
  const a: Passo[] = [{ map: resto(perto, 'a'), ana: PERTO }, { map: resto(perto, 'b'), ana: MEIO }, { map: resto(mexido, 'c'), ana: MEIO }]
  const b: Passo[] = [{ map: perto, ana: PERTO }, { map: perto, ana: MEIO }, { map: perto, ana: MEIO }]
  return { par: [a, b], tipos }
}

/** Onde as duas mesas mandam mensagens diferentes. */
function diferencas(pares: Record<string, Par>, periodo: 'dia' | 'noite' | null, quem: 'ana' | 'tv' = 'ana'): string[] {
  return Object.entries(pares).flatMap(([nome, [a, b]]) => {
    const [ra, rb] = [recebe(a, periodo, quem), recebe(b, periodo, quem)]
    const passo = ra.passos.findIndex((fala, i) => fala !== rb.passos[i])
    if (passo < 0) return []
    // Uma das mesas pode não ter mandado nada neste passo: a comparação é com a última tela dela.
    const [x, y] = [ra, rb].map(({ passos }) => passos.slice(0, passo + 1).filter((fala) => fala !== '[]').at(-1) ?? '')
    const i = [...x].findIndex((letra, k) => letra !== y[k])
    return [`${nome} (${quem}, ${periodo ?? 'sem hora'}): ${x.slice(Math.max(0, i - 60), i + 60)} | ${y.slice(Math.max(0, i - 60), i + 60)}`]
  })
}

describe('a tela da jogadora segue só o que ela viu', () => {
  it.each(NOMES_DOS_TIPOS)('%s', { timeout: SEM_PRESSA_MS }, (tipo) => {
    const pares = situacoes(tipo)
    const uma = por(tipo, vazio, 'p', AQUI)
    const outra = por(tipo, vazio, 'p', AQUI, true)
    const erros = [...diferencas(pares, null), ...diferencas({ 'mudada longe': pares['mudada longe'], 'posta longe': pares['posta longe'] }, 'noite')]
    // A TV da mesa mostra o que as jogadoras já exploraram, como está agora, e nada do que nenhuma delas viu.
    erros.push(...diferencas(Object.fromEntries(Object.entries(pares).filter(([nome]) => nome === 'nunca vista' || nome.includes('fechad') || nome === 'dentro da zona oculta' || nome === 'em outro piso' || nome === 'vista em parte')), null, 'tv'))
    // Voltou: a tela é a de agora, a mesma de quem viu a mudança acontecer. O que mudou na sala se vê de dentro, e na rocha, do lado.
    const la = tipo === 'sala' ? AQUI : tipo === 'caverna' ? DO_LADO : PERTO
    const foiEVoltou = (depois: MapData): Passo[] => [{ map: uma, ana: la }, { map: uma, ana: LONGE }, { map: depois, ana: LONGE }, { map: depois, ana: la }]
    const deVolta = recebe(foiEVoltou(outra))
    const viuMudar = recebe([{ map: uma, ana: la }, { map: uma, ana: LONGE }, { map: uma, ana: la }, { map: outra, ana: la }])
    if (JSON.stringify(deVolta.tela) !== JSON.stringify(viuMudar.tela)) erros.push('voltou: a tela não é a de agora')
    const semMudar = recebe(foiEVoltou(uma))
    if (JSON.stringify(deVolta.tela) === JSON.stringify(semMudar.tela)) erros.push('voltou: ela não viu a mudança')
    // E a peça à vista chega, senão a tabela não prova nada.
    if (JSON.stringify(recebe([{ map: uma, ana: PERTO }]).tela) === JSON.stringify(recebe([{ map: vazio, ana: PERTO }]).tela)) erros.push('à vista: a peça não chegou')
    // A que passa pela sala secreta fechada chega, por pouco que tenha do lado de fora.
    const semNada = JSON.stringify(recebe([{ map: casaEm(vazio, AQUI, false), ana: [6, 8.5] }]).tela)
    for (const ate of DE_UM_LUGAR.has(tipo) || PELA_REGUA_DO_PASSO.has(tipo) ? [] : [12, 13.75, 16.5]) {
      const passa = recebe([{ map: casaEm(por(tipo, vazio, 'p', AQUI, false, [7.5, ate]), AQUI, false), ana: [6, 8.5] }])
      if (JSON.stringify(passa.tela) === semNada) erros.push(`passa pela sala secreta fechada até ${ate}: a peça não chegou`)
    }
    expect(erros).toEqual([])
  })

  it('quarenta mesas sorteadas: as mensagens não dizem nada do que ela não viu, e o que ela viu não some', { timeout: SEM_PRESSA_MS }, () => {
    const erros = Array.from({ length: 40 }, (_, semente) => semente + 1).flatMap((semente) => {
      const { par, tipos } = mesaSorteada(semente)
      const achados = diferencas({ [`mesa ${semente}, ${tipos.join(' ')}`]: par }, null)
      const vista = JSON.stringify(recebe(par[0].slice(0, 1)).tela)
      const lembrada = JSON.stringify(recebe(par[0]).tela)
      const somem = ['perto-1', 'perto-2', 'perto-3'].filter((id) => vista.includes(id) && !lembrada.includes(id))
      return [...achados, ...somem.map((id) => `mesa ${semente}, ${tipos.join(' ')}: ${id} sumiu`)]
    })
    expect(erros).toEqual([])
  })
})

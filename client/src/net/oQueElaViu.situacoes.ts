/**
 * AS SITUAÇÕES DA TABELA (`hostSession.oQueElaViu.test.ts`): cada uma é um par de mesas iguais no que ela viu. Uma coluna nova entra aqui.
 *
 * A visão de jogador (`net/visaoDeTeste/visaoDeTeste.ts`) é outra ponte com esta mesma sessão: a coluna dela é a da Ana. Têm prova
 * própria o relevo (`hostSession.relevo.test.ts`), o construtor de cidade (`hostSession.construtor.test.ts`), as árvores tiradas e o chão
 * da mão (`hostSession.cidadeNaMao.test.ts`), o moinho (`hostSession.cidadeLembrada.test.ts`), o mapa do mundo (`hostSession.mundo.test.ts`)
 * e as áreas de raio, que ficam no mestre (`lib/nevoa/pacoteDoRecorte.ts`).
 */
import { sorteador } from '../lib/batalha/batalha.fixture'
import { TRECHO } from '../regras/cidade/modelos'
import type { MapData } from '../types/map'
import { COMPRIDAS, DE_PONTOS, EM_AREA, G, NOMES_DOS_TIPOS, PELO_TAMANHO, SO_NO_TERREO, caixa, comDente, comOutraCara, comPecas, ficha, lugaresNaCaixa, muro, monumentoGrande, muroComPassagem, noPiso, por, recebe, semNada, ultimaColuna, vazio, type Lugar, type Passo, type Tipo } from './oQueElaViu.fixture'

const PERTO: Lugar = [9, 12]
const AQUI: Lugar = [12, 12]
const DO_LADO: Lugar = [12, 8.5]
const LONGE: Lugar = [36, 12]
/** Depois da casa fechada e da zona, no fim de uma peça que vem do lado de cá. */
const DO_OUTRO_LADO: Lugar = [18, 12]
const LA: Lugar = [39, 12]
/** Onde ela não foi nem está. */
const NO_CANTO: Lugar = [24, 20]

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
/** A que uma peça comprida atravessa, com duas casas para cada lado. */
const zonaNoCaminho = (map: MapData): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Zona', revealed: false, points: caixa(9, 8, 16, 16) }] })
const comChuva = (map: MapData): MapData => ({ ...map, atmosfera: { sempre: { pronta: 'tempestadeRoxa' } } })
/** Uma abertura no chão, por onde se vê um pedaço do andar de baixo. */
const comAbertura = (map: MapData, [x, y]: Lugar): MapData => ({ ...map, aberturas: [{ id: 'ab', tipo: 'sacada', fundo: 'andar', mostrar: 'aoVivo', deOnde: 'beira', altura: 'media', cenaDeBaixo: 'embaixo', pontos: caixa(x - 2, y - 2, x + 2, y + 2) }] })

/** A coluna em que para uma peça de longe a longe, vista só na ponta de cá. */
const LONGE_DO_QUE_CONHECE = 28

/** Duas mesas iguais no que ela viu. */
type Par = readonly [Passo[], Passo[]]
const passeio = (perto: MapData, ...depois: MapData[]): Passo[] => [{ map: perto, ana: PERTO }, ...depois.map((map) => ({ map, ana: LONGE }))]
const passeioNoMuro = (map: MapData): Passo[] => [{ map, ana: [6, 8] }, { map, ana: [18, 8] }]

function situacoes(tipo: Tipo): Record<string, Par> {
  const nada = semNada(tipo)
  const uma = por(tipo, nada, 'p', AQUI)
  const outra = por(tipo, nada, 'p', AQUI, true)
  const deBaixo = (map: MapData): MapData => por(tipo, map, 'q', [AQUI[0], AQUI[1] + 0.5])
  // A muralha é a peça maior: a casa em volta dela também.
  const naCasa = (map: MapData, teto: boolean): MapData => casaEm(map, AQUI, teto, tipo === 'muralha' ? 5 : 3)
  /**
   * A peça que vai de uma coluna a outra, com a sala secreta fechada no caminho ou sem ela. A jogadora está perto da entrada, depois se
   * afasta, e de longe dela o mestre muda a peça de lugar e a apaga.
   */
  const comSala = (map: MapData): MapData => casaEm(map, AQUI, false)
  const deAte = (de: number, ate: number, com: (map: MapData) => MapData = comSala, anda: readonly Lugar[] = [[6, 14]], ana: Lugar = [6, 8.5]): Passo[] => {
    const [map, mexida] = [AQUI, [AQUI[0], AQUI[1] + 0.5] satisfies Lugar].map((em) => com(por(tipo, nada, 'p', em, false, [de, ate])))
    return [{ map, ana, anda }, ...[map, mexida, com(nada)].map((m) => ({ map: m, ana: LONGE }))]
  }
  const semLugar = (map: MapData): MapData => map
  /** Por onde ela anda no lugar da zona: para ela é chão aberto, e só a segura o que está do lado de fora ou o que passa. */
  const NA_ZONA: readonly Lugar[] = [[6, 14], [12, 12], [14.5, 13]]
  /** A peça que passa muito do que ela enxerga: a que mostra só a parte vista é a mesma até qualquer coluna. */
  const ateLonge = (ate: number): Passo[] => {
    const map = por(tipo, nada, 'p', AQUI, false, [8, ate])
    return [{ map, ana: PERTO }, { map, ana: [9, 3] }]
  }
  /** A que ela conheceu de ponta a ponta; do lado de cá, ela não vê o mestre mexer no lado de lá. */
  const naOutraPonta = (fim: number, ate: number, com: (map: MapData) => MapData = semLugar, linha = 12): Passo[] => {
    const [antes, agora] = [fim, ate].map((coluna) => com(por(tipo, nada, 'p', AQUI, false, [8, coluna])))
    return [...[40, 33, 25, 17, 9].map((x): Passo => ({ map: antes, ana: [x, linha] })), { map: agora, ana: [9, linha] }, { map: agora, ana: [9, linha] }]
  }
  /** O chão e o móvel ao lado da ponta de lá. */
  const comVizinhos = (map: MapData): MapData => por('móvel', por('chão', map, 'chao-vizinho', [39, 12]), 'movel-vizinho', [39, 12])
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
  const passagemEm = (lugar: (map: MapData) => MapData): Par => [passeioNoMuro(lugar(muroComPassagem(true))), passeioNoMuro(lugar(muroComPassagem(false)))]
  /** Ela já passou pelo lugar e está longe quando a mesa muda. */
  const longe: Record<string, Par> = {
    'mudada longe': [passeio(uma, uma, outra), passeio(uma, uma, uma)],
    'apagada longe': [passeio(uma, uma, nada), passeio(uma, uma, uma)],
    'apagada longe, embaixo de outra': [passeio(deBaixo(uma), deBaixo(uma), deBaixo(nada)), passeio(deBaixo(uma), deBaixo(uma), deBaixo(uma))],
    'posta longe': [passeio(nada, nada, uma), passeio(nada, nada, nada)],
    'posta longe, onde ela não foi': [passeio(nada, nada, por(tipo, nada, 'p', NO_CANTO)), passeio(nada, nada, nada)],
    'mudada longe, com chuva na cena': [passeio(uma, uma, comChuva(outra)), passeio(uma, uma, comChuva(uma))],
    'posta longe, com chuva na cena': [passeio(nada, nada, comChuva(uma)), passeio(nada, nada, comChuva(nada))],
    'mudada longe, e a página recarregada': [[...passeio(uma, uma, outra), { map: outra, ana: LONGE, volta: true }], [...passeio(uma, uma, uma), { map: uma, ana: LONGE, volta: true }]],
    'telhado posto longe em cima': [passeio(uma, uma, naCasa(uma, true)), passeio(uma, uma, uma)],
    'monumento posto longe em cima': [passeio(uma, uma, por('monumento', uma, 'm', AQUI)), passeio(uma, uma, uma)],
    'zona oculta revelada longe': [passeio(comZona(uma, AQUI), comZona(uma, AQUI), comZona(uma, AQUI, true)), passeio(comZona(uma, AQUI), comZona(uma, AQUI), comZona(uma, AQUI))],
    'vista na sala secreta que ela abriu, e mudada longe': [
      [naCasa(uma, false), naCasa(uma, false), naCasa(outra, false)].map((map, i): Passo => ({ map, ana: i === 0 ? [11, 13] : LONGE })),
      [naCasa(uma, false), naCasa(uma, false), naCasa(uma, false)].map((map, i): Passo => ({ map, ana: i === 0 ? [11, 13] : LONGE })),
    ],
    'vista do andar de cima, e mudada longe': [deCima(uma, uma, outra), deCima(uma, uma, uma)],
    'mudada diante de outra jogadora': [passeio(uma, uma, outra).map((p, i) => ({ ...p, bia: i === 0 ? LA : PERTO })), passeio(uma, uma, uma).map((p, i) => ({ ...p, bia: i === 0 ? LA : PERTO }))],
  }
  const passa: Record<string, Par> = {
    'atravessa a sala secreta fechada': [deAte(7.5, 16.5), deAte(7.5, 16.5, semLugar)],
    'atravessa a zona': [deAte(7.5, 17.5, zonaNoCaminho, NA_ZONA), deAte(7.5, 17.5, semLugar, NA_ZONA)],
  }
  const acaba: Record<string, Par> = {
    'acaba dentro da sala secreta fechada': [deAte(6, 12), deAte(6, 10.5)],
    'acaba dentro da sala secreta fechada, quase toda lá': [deAte(7.5, 13.75), deAte(7.5, 12.5)],
    // O piso da sala, desenhado um pouco maior que ela; o gás vai de casa em casa.
    'enche a sala secreta fechada': [tipo === 'gás' ? deAte(9, 15) : deAte(8.75, 15.25), deAte(9, 15).map((p) => ({ ...p, map: naCasa(nada, false) }))],
    'acaba na zona, menos da metade lá': [deAte(3, 12, zonaNoCaminho, NA_ZONA), deAte(3, 11, zonaNoCaminho, NA_ZONA)],
    'acaba na sala secreta fechada, vista do outro lado': [deAte(6, 12, comSala, [[18, 14]], DO_OUTRO_LADO), deAte(6, 10.5, comSala, [[18, 14]], DO_OUTRO_LADO)],
    'acaba na zona, vista do outro lado': [deAte(6, 12, zonaNoCaminho, [[14, 12]], DO_OUTRO_LADO), deAte(6, 11, zonaNoCaminho, [[14, 12]], DO_OUTRO_LADO)],
    'acaba na zona, quase toda lá': [deAte(7, 14, zonaNoCaminho, NA_ZONA), deAte(7, 13, zonaNoCaminho, NA_ZONA)],
  }
  /** O lugar cresce em cima da peça já pronta, com ela longe: quando ela volta, a peça para na divisa de agora. */
  const depoisDaPeca = (ate: number, antes: (map: MapData) => MapData, depois: (map: MapData) => MapData): Passo[] => {
    const map = por(tipo, nada, 'p', AQUI, false, [3, ate])
    return [{ map: antes(map), ana: [6, 8.5], anda: [[6, 14]] }, { map: antes(map), ana: LONGE }, { map: depois(map), ana: LONGE }, { map: depois(map), ana: [6, 8.5], anda: [[6, 14]] }]
  }
  const zonaMenor = (map: MapData): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Zona', revealed: false, points: caixa(11, 8, 16, 16) }] })
  const salaMenor = (map: MapData): MapData => casaEm(map, [13, 12], false, 2)
  const cresce: Record<string, Par> = {
    'acaba na zona, que cresce depois': [depoisDaPeca(13, zonaMenor, zonaNoCaminho), depoisDaPeca(12, zonaMenor, zonaNoCaminho)],
    'acaba na sala secreta fechada, que cresce depois': [depoisDaPeca(13, salaMenor, comSala), depoisDaPeca(12, salaMenor, comSala)],
  }
  /** Ela entra na zona, passa pelo meio e sai do outro lado: para ela, é chão aberto. */
  const peloMeio = (map: MapData): Passo[] => [6, 9.5, 11, 12.5, 14, 18].map((x) => ({ map: comZona(map, AQUI), ana: [x, 12], anda: [[x + 1.5, 12]] }))
  /** A cidade que o mestre fez no lugar da que ela viu, com casas de outro tamanho. */
  const cidadeDeOutraGrade: MapData = { ...vazio, cidade: uma.cidade && { ...uma.cidade, grade: uma.cidade.grade * 2, casas: [], quintal: [], obras: [], monumentos: [], muralhas: [] } }
  /** A que só tem um canto no lugar: o contorno dela lá dentro é do mestre. */
  const noCanto = (com: (map: MapData) => MapData): Par => {
    const map = por(tipo, nada, 'p', AQUI, false, [6, 12])
    return [passeio(com(map), com(map)), passeio(com(comDente(map)), com(comDente(map)))]
  }
  const zonaNoCanto = (map: MapData): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Zona', revealed: false, points: caixa(10, 12, 16, 18) }] })
  /** A sala que entra no lugar com alguém no fundo dela, vista de um lado, do outro e de perto da parede. */
  const comGuarda = (com: (map: MapData) => MapData): Par => {
    const map = com(por(tipo, nada, 'p', AQUI, false, [6, 16]))
    const olha = (tokens: MapData['tokens']): Passo[] => [[8, 12], [18, 12], [6, 8.5]].map(([x, y]): Passo => ({ map: { ...map, tokens }, ana: [x, y] }))
    return [olha([ficha('guarda', [14, 12.5])]), olha([])]
  }
  /** A rua que ela viu cortada, e a escolha da travessia, que é só do mestre, trocada longe dela. */
  const comTravessia = (travessia: 'madeira' | 'pedra'): MapData => ({ ...uma, floor: uma.floor.map((f) => ({ ...f, obra: { trechos: [['madeira', 0, 60]], travessia } })) })
  return {
    'nunca vista': [[{ map: por(tipo, nada, 'p', LA), ana: PERTO }], [{ map: nada, ana: PERTO }]],
    ...longe,
    ...(SO_NO_TERREO.has(tipo) ? {} : { 'em outro piso': [[{ map: noPiso(uma, 1), ana: PERTO }], [{ map: nada, ana: PERTO }]] satisfies Par }),
    'longe da abertura por onde ela olha': [embaixo(por(tipo, nada, 'p', LA)), embaixo(nada)],
    ...(tipo === 'gás' ? { 'dos dois lados da sala secreta fechada, com e sem ele lá dentro': [emVolta(true), emVolta(false)] satisfies Par } : {}),
    ...(COMPRIDAS.has(tipo) && !PELO_TAMANHO.has(tipo) && !EM_AREA.has(tipo) ? { 'vista em parte': [ateLonge(34), ateLonge(43)] satisfies Par } : {}),
    ...(COMPRIDAS.has(tipo) && !PELO_TAMANHO.has(tipo)
      ? { 'comprida, encurtada na outra ponta': [naOutraPonta(42, 39), naOutraPonta(42, 42)], 'comprida, aumentada na outra ponta': [naOutraPonta(36, 42), naOutraPonta(36, 36)] } satisfies Record<string, Par>
      : {}),
    ...(tipo === 'telhado' ? { 'aumentada na outra ponta por cima do que está ao lado': [naOutraPonta(36, 42, comVizinhos, 9), naOutraPonta(36, 36, comVizinhos, 9)] satisfies Par } : {}),
    ...(tipo === 'lago' || tipo === 'rio' ? { 'vista por um canto, com mato na beira': [porUmCanto(34), porUmCanto(43)] satisfies Par } : {}),
    ...(tipo === 'rio' ? { 'comporta baixada longe': [passeio(comComporta(false), comComporta(false), comComporta(true)), passeio(comComporta(false), comComporta(false), comComporta(false))] satisfies Par } : {}),
    'vista, com um muro escondido por cima': [passeio(comMuroEscondido(uma), comMuroEscondido(uma)), passeio(uma, uma)],
    'nunca vista, com o teto fechado em cima': [[{ map: naCasa(uma, true), ana: [6, 12] }], [{ map: naCasa(nada, true), ana: [6, 12] }]],
    'dentro da sala secreta fechada': [[{ map: naCasa(uma, false), ana: [6, 12] }], [{ map: naCasa(nada, false), ana: [6, 12] }]],
    // O campo é chão: na zona ele segue como está, e é o lugar que nasce em volta dele que não muda nada.
    ...(tipo === 'bosque da cidade'
      ? { 'a zona nasce em volta, longe': [passeio(uma, uma, comZona(uma, AQUI)), passeio(uma, uma, uma)], 'a sala secreta nasce em volta, longe': [passeio(uma, uma, naCasa(uma, false)), passeio(uma, uma, uma)] } satisfies Record<string, Par>
      : { 'dentro da zona oculta': [[{ map: comZona(uma, AQUI), ana: [6, 12] }], [{ map: comZona(nada, AQUI), ana: [6, 12] }]], 'dentro da zona oculta, com ela passando pelo meio': [peloMeio(uma), peloMeio(nada)] } satisfies Record<string, Par>),
    ...(COMPRIDAS.has(tipo) ? passa : {}),
    ...(COMPRIDAS.has(tipo) && !PELO_TAMANHO.has(tipo) ? { ...acaba, ...cresce } : {}),
    ...(tipo === 'monumento' || tipo === 'rua da cidade' || tipo === 'rua acesa' ? { 'com as cores e as luzes da cidade trocadas longe': [passeio(uma, uma, comOutraCara(uma)), passeio(uma, uma, uma)] satisfies Par } : {}),
    ...(tipo === 'muralha' ? { 'com a passagem dentro da zona': passagemEm((map) => comZona(map, AQUI)), 'com a passagem dentro da sala secreta fechada': passagemEm((map) => naCasa(map, false)) } : {}),
    ...(tipo === 'monumento' ? { 'a cidade inteira apagada longe': [passeio(uma, uma, vazio), passeio(uma, uma, uma)] satisfies Par } : {}),
    ...(tipo === 'monumento' || tipo === 'bosque da cidade' || tipo === 'muralha' ? { 'a cidade refeita longe, com casas de outro tamanho': [passeio(uma, uma, vazio, cidadeDeOutraGrade), passeio(uma, uma, uma, uma)] satisfies Par } : {}),
    ...(DE_PONTOS.has(tipo) ? { 'com um canto na sala secreta fechada': noCanto((map) => casaEm(map, [13, 15], false)), 'com um canto na zona': noCanto(zonaNoCanto) } : {}),
    ...(tipo === 'sala' ? { 'entra na sala secreta fechada, com um guarda no fundo': comGuarda((map) => casaEm(map, [14, 14], false)), 'entra na zona, com um guarda no fundo': comGuarda((map) => zonaNoCanto(map)) } : {}),
    ...(tipo === 'rua da cidade' ? { 'com a travessia trocada longe': [passeio(comTravessia('madeira'), comTravessia('madeira'), comTravessia('pedra')), passeio(comTravessia('madeira'), comTravessia('madeira'), comTravessia('madeira'))] satisfies Par } : {}),
  }
}

/**
 * As que cabem na casa fechada e ficam na lembrança: a luz se apaga com a distância. A cidade tem um terreno, uma grade e uma força das ruas
 * só, e duas peças que trazem o seu brigariam por ele na mesma mesa.
 */
const FORA_DO_SORTEIO: ReadonlySet<Tipo> = new Set<Tipo>(['luz', 'muralha', 'campo da cidade', 'muralha em degrau', 'rua acesa'])
const SORTEADAS = NOMES_DOS_TIPOS.filter((tipo) => !FORA_DO_SORTEIO.has(tipo))
/** Uma mesa sorteada, em par: igual no que ela viu, e diferente no resto. */
function mesaSorteada(semente: number): { par: Par; tipos: Tipo[] } {
  const rng = sorteador(semente)
  const entre = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1))
  const tipos: Tipo[] = []
  const mais = (map: MapData, id: string, em: Lugar, outra = false): MapData => {
    const tipo = SORTEADAS[entre(0, SORTEADAS.length - 1)]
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

/** O que a tabela acha de errado num tipo de peça: vazio = tudo certo. */
export function errosDoTipo(tipo: Tipo): string[] {
  const pares = situacoes(tipo)
  const uma = por(tipo, semNada(tipo), 'p', AQUI)
  const outra = por(tipo, semNada(tipo), 'p', AQUI, true)
  const erros = [...diferencas(pares, null), ...diferencas({ 'mudada longe': pares['mudada longe'], 'posta longe': pares['posta longe'] }, 'noite')]
  // A TV da mesa mostra o que as jogadoras já exploraram, como está agora, e nada do que nenhuma delas viu.
  erros.push(...diferencas(Object.fromEntries(Object.entries(pares).filter(([nome]) => nome === 'nunca vista' || nome.includes('fechad') || nome === 'dentro da zona oculta' || nome === 'em outro piso' || nome === 'vista em parte')), null, 'tv'))
  // Voltou: a tela é a de agora, a mesma de quem viu a mudança acontecer. O que mudou na sala se vê de dentro, e na rocha e na casa fechada, do lado.
  const la = tipo === 'sala' ? AQUI : tipo === 'caverna' || tipo === 'caverna cavada' || tipo === 'telhado' ? DO_LADO : PERTO
  const foiEVoltou = (depois: MapData): Passo[] => [{ map: uma, ana: la }, { map: uma, ana: LONGE }, { map: depois, ana: LONGE }, { map: depois, ana: la }]
  const deVolta = recebe(foiEVoltou(outra))
  const viuMudar = recebe([{ map: uma, ana: la }, { map: uma, ana: LONGE }, { map: uma, ana: la }, { map: outra, ana: la }])
  if (JSON.stringify(deVolta.tela) !== JSON.stringify(viuMudar.tela)) erros.push('voltou: a tela não é a de agora')
  const semMudar = recebe(foiEVoltou(uma))
  if (JSON.stringify(deVolta.tela) === JSON.stringify(semMudar.tela)) erros.push('voltou: ela não viu a mudança')
  // E a peça à vista chega, senão a tabela não prova nada.
  if (JSON.stringify(recebe([{ map: uma, ana: PERTO }]).tela) === JSON.stringify(recebe([{ map: semNada(tipo), ana: PERTO }]).tela)) erros.push('à vista: a peça não chegou')
  // A que passa pela sala secreta fechada chega, por pouco que tenha do lado de fora.
  const lugares: Record<string, (map: MapData) => MapData> = { 'a sala secreta fechada': (map) => casaEm(map, AQUI, false), 'a zona': zonaNoCaminho }
  for (const [nome, com] of COMPRIDAS.has(tipo) ? Object.entries(lugares) : []) {
    const doLado = (map: MapData): MapData => recebe([{ map: com(map), ana: [6, 8.5] }]).tela
    const semPeca = JSON.stringify(doLado(semNada(tipo)))
    for (const ate of [12.5, 13.75, 17.5]) {
      const dela = doLado(por(tipo, semNada(tipo), 'p', AQUI, false, [6.5, ate]))
      if (JSON.stringify(dela) === semPeca) erros.push(`passa por ${nome} até ${ate}: a peça não chegou`)
      // O muro que segura um degrau segura também no pedaço cortado na entrada: sem o barranco, ele mostraria onde foi o corte.
      if (tipo === 'muralha em degrau' && (dela.casasVistas ?? []).some(({ m }) => m !== undefined && m[0] === TRECHO && m[3] === undefined)) erros.push(`acaba n${nome} em ${ate}: um pedaço ficou sem o degrau`)
      // A que acaba ali vai até a beira do lugar, com meia casa de folga, como o piso da sala.
      const laDentro = ate < 15 && PELO_TAMANHO.has(tipo) ? lugaresNaCaixa(dela, 9.5, 9.5, 14.5, 14.5) : []
      if (laDentro.length > 0) erros.push(`acaba n${nome} em ${ate}: foi até ${laDentro.join(' ')}`)
    }
  }
  // A que só se compara pelo tamanho também para perto do que ela conhece.
  if (PELO_TAMANHO.has(tipo)) {
    const { tela } = recebe([9, 3].map((y) => ({ map: por(tipo, semNada(tipo), 'p', AQUI, false, [8, 43]), ana: [9, y] })))
    const ate = ultimaColuna(tela)
    if (ate > LONGE_DO_QUE_CONHECE) erros.push(`vista em parte: foi até a coluna ${ate}`)
  }
  // A cor da hora chega com a cidade e fica em todos os andares.
  if (tipo === 'rua da cidade') {
    const map: MapData = { ...uma, externa: true, cidade: uma.cidade && { ...uma.cidade, corDaHora: 1 } }
    const naEscada = [0, 1, 0, -1, 0, 2, 0].map((piso): Passo => ({ map, ana: PERTO, piso }))
    const cores = recebe(naEscada, 'noite').passos.map((fala) => /"luz":\{"periodo":"noite","cor":"([^"]+)"/.exec(fala)?.[1])
    if (new Set(cores).size !== 1) erros.push(`a cor da hora trocou na escada: ${cores.join(' ')}`)
  }
  // O prédio do monumento é um só: chega inteiro quando ela vê um lado dele, e sai inteiro quando ela vê o lugar vazio.
  if (tipo === 'monumento') {
    const biblioteca = monumentoGrande('biblioteca', [24, 12]).com
    for (const ana of [[15, 12], [33, 12], [24, 20]] satisfies Lugar[]) {
      const chegaram = recebe([{ map: biblioteca, ana }]).tela.casasVistas?.length ?? 0
      if (chegaram !== biblioteca.cidade?.obras?.length) erros.push(`a biblioteca não chegou inteira em ${ana}: ${chegaram}`)
    }
    const { com, sem } = monumentoGrande('templo', [24, 12])
    const obras = (com.cidade?.obras ?? []).map(([base]) => base)
    const [, x, y, , w, d] = obras.reduce((a, b) => (b[4] * b[5] > a[4] * a[5] ? b : a))
    const nele = ([, a, b]: readonly number[]): boolean => Math.abs(a - x) < w / 2 && Math.abs(b - y) < d / 2
    const partes = (passos: Passo[]): number => (recebe(passos).tela.casasVistas ?? []).filter(({ c: [a, b] }) => nele([0, a, b])).length
    const [todas, deUmLado]: [number, Lugar] = [obras.filter(nele).length, [15, 12]]
    if (partes([{ map: com, ana: deUmLado }]) !== todas) erros.push('o templo não chegou inteiro')
    if (partes([{ map: com, ana: deUmLado }, { map: com, ana: [3, 3] }, { map: sem, ana: [3, 3] }]) !== todas) erros.push('o templo não ficou na lembrança')
    if (partes([{ map: com, ana: deUmLado }, { map: com, ana: [3, 3] }, { map: sem, ana: [3, 3] }, { map: sem, ana: [33, 12] }]) !== 0) erros.push('o templo não saiu inteiro')
  }
  return erros
}

/** O mesmo, numa mesa sorteada. */
export function errosDaMesa(semente: number): string[] {
  const { par, tipos } = mesaSorteada(semente)
  const achados = diferencas({ [`mesa ${semente}, ${tipos.join(' ')}`]: par }, null)
  const vista = JSON.stringify(recebe(par[0].slice(0, 1)).tela)
  const lembrada = JSON.stringify(recebe(par[0]).tela)
  const somem = ['perto-1', 'perto-2', 'perto-3'].filter((id) => vista.includes(id) && !lembrada.includes(id))
  return [...achados, ...somem.map((id) => `mesa ${semente}, ${tipos.join(' ')}: ${id} sumiu`)]
}

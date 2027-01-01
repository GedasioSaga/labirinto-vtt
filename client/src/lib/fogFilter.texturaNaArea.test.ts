import { describe, expect, it } from 'vitest'
import type { AlvoDoBalde, CamadaId, MapData, PinceladaDeTextura, Region, RegionPoint, Token, Wall } from '../types/map'
import { areaFechadaPorParedes } from './baldeDeTinta'
import { createExploration, markRings } from './exploration'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { mapForImageExport } from './mapImageExport'

/**
 * TEXTURA NA ÁREA FECHADA POR PAREDES (balde de um clique, 30f2b315): o passo
 * guarda o contorno da área, só os cantos. Num salão grande de paredes soltas,
 * o jogador no meio com visão curta não via nenhum canto, e o chão saía sem a
 * textura. Agora a área sai quando a visão dele ENTRA nela, ou quando ele já
 * explorou um ponto de dentro — a mesma régua do desenho com área.
 *
 * Geometria (px de mundo, mapa 3000x1000, grade 40): salão 100..2900 x
 * 100..900 de quatro paredes soltas; a ficha em (2200, 500), visão de 150.
 */
const SALAO: AlvoDoBalde = {
  tipo: 'area',
  pontos: [
    { x: 100, y: 100 },
    { x: 2900, y: 100 },
    { x: 2900, y: 900 },
    { x: 100, y: 900 },
  ],
}
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const PAREDES = [parede('n', 100, 100, 2900, 100), parede('l', 2900, 100, 2900, 900), parede('s', 2900, 900, 100, 900), parede('o', 100, 900, 100, 100)]
const RAIO = 150
const POSSE = { p1: ['heroi'] }
const heroi = (x: number, y: number): Token => ({ id: 'heroi', characterId: null, name: 'heroi', x, y, size: 1, image: null })

function cena(ficha: Token, alvo: AlvoDoBalde = SALAO, extra: Partial<MapData> = {}): MapData {
  return {
    ...createEmptyMap('m', 'M', 3000, 1000, 40),
    walls: PAREDES,
    texturas: [{ id: 'lajotas', tipo: 'balde', textura: 'lajotas', forca: 1, alvo }],
    tokens: [ficha],
    ...extra,
  }
}

const passos = (m: MapData): string[] => (m.texturas ?? []).map((t) => t.id)

describe('textura na área de paredes soltas', () => {
  it('o jogador no meio do salão, sem ver canto nenhum, recebe a textura da área; o explorado de dentro também a traz', () => {
    expect(passos(filterMapForPlayer(cena(heroi(2200, 500)), 'p1', POSSE, RAIO).map), 'a visão está dentro da área e a textura não veio').toEqual(['lajotas'])

    // Explorou um pedaço do meio e agora está fora do salão, sem ver nada dele.
    const explorado = createExploration(cena(heroi(0, 0)))
    markRings(explorado, [[{ x: 1800, y: 400 }, { x: 2000, y: 400 }, { x: 2000, y: 600 }, { x: 1800, y: 600 }]])
    expect(passos(filterMapForPlayer(cena(heroi(1500, 980)), 'p1', POSSE, 10, explorado).map)).toEqual(['lajotas'])
  })

  it('SEGURANÇA: fora do salão sem ter explorado não sai; a área que contorna sala secreta não sai pela regra nova', () => {
    expect(passos(filterMapForPlayer(cena(heroi(1500, 980)), 'p1', POSSE, 10).map)).toEqual([])

    // O contorno da área segue as paredes da sala secreta no pé do salão: levaria a silhueta dela.
    const cofre: Region = {
      id: 'cofre',
      points: [
        { x: 1400, y: 820 },
        { x: 1600, y: 820 },
        { x: 1600, y: 900 },
        { x: 1400, y: 900 },
      ],
      tag: '',
      fillColor: '#123',
      fillPattern: 'solid',
      data: {},
      room: { shape: 'rect', name: 'cofre' },
      secret: true,
    }
    const comEntalhe: AlvoDoBalde = {
      tipo: 'area',
      pontos: [{ x: 100, y: 100 }, { x: 2900, y: 100 }, { x: 2900, y: 900 }, { x: 1600, y: 900 }, { x: 1600, y: 820 }, { x: 1400, y: 820 }, { x: 1400, y: 900 }, { x: 100, y: 900 }],
    }
    expect(passos(filterMapForPlayer(cena(heroi(2200, 500), comEntalhe, { regions: [cofre] }), 'p1', POSSE, RAIO).map)).toEqual([])
    // Controle: a mesma sala, não secreta, deixa a regra nova valer.
    expect(passos(filterMapForPlayer(cena(heroi(2200, 500), comEntalhe, { regions: [{ ...cofre, secret: false }] }), 'p1', POSSE, RAIO).map)).toEqual(['lajotas'])
  })
})

/**
 * SILHUETA DA SALA SECRETA (12/11/2026): o cofre secreto solto no meio de um
 * salão de paredes soltas. O contorno da área do salão, feito pela enchente de
 * verdade, tem um BURACO no formato do cofre. Enquanto o cofre é secreto, nem a
 * tela do jogador (pelo canto que ele conhece ou por dentro) nem a imagem
 * exportada podem levar esse buraco. As paredes do cofre ficam em cima da borda
 * dele (a ferramenta de sala) ou a 3 px para fora (desenhadas à mão: o furo).
 *
 * Geometria (mapa 35x25 de 40 px): salão 140..1260 x 140..860; cofre
 * 560..840 x 420..630; o clique do balde em (300, 300).
 */
const SEM_O_MESTRE = { grid: false, masterOnly: false }

function salaoComCofre(afastamento: number, secreto: boolean): MapData {
  const cofre: Region = {
    id: 'cofre',
    points: [
      { x: 560, y: 420 },
      { x: 840, y: 420 },
      { x: 840, y: 630 },
      { x: 560, y: 630 },
    ],
    tag: '',
    fillColor: '#123',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'cofre' },
    secret: secreto,
  }
  const a = afastamento
  const cantos: RegionPoint[] = [
    { x: 560 - a, y: 420 - a },
    { x: 840 + a, y: 420 - a },
    { x: 840 + a, y: 630 + a },
    { x: 560 - a, y: 630 + a },
  ]
  const paredesDoCofre = cantos.map((p, i): Wall => ({ ...parede(`c${i}`, p.x, p.y, cantos[(i + 1) % 4].x, cantos[(i + 1) % 4].y), regionId: 'cofre' }))
  const salao = [parede('n', 140, 140, 1260, 140), parede('l', 1260, 140, 1260, 860), parede('s', 1260, 860, 140, 860), parede('o', 140, 860, 140, 140)]
  const base: MapData = { ...createEmptyMap('m', 'M', 35, 25, 40), walls: [...salao, ...paredesDoCofre], regions: [cofre] }
  const area = areaFechadaPorParedes(base, { x: 300, y: 300 })
  if (area === null) throw new Error('o salão não fechou')
  return { ...base, texturas: [{ id: 'lajotas', tipo: 'balde', textura: 'lajotas', forca: 1, alvo: { tipo: 'area', pontos: area } }] }
}

describe('textura na área em volta de sala secreta', () => {
  it('SEGURANÇA: com o cofre secreto, a área com o buraco dele não sai para o jogador (canto conhecido ou por dentro) nem na imagem exportada', () => {
    const vazou = [0, 3].flatMap((afastamento) => {
      const m = salaoComCofre(afastamento, true)
      const saidas: [string, MapData][] = [
        ['imagem', mapForImageExport(m, SEM_O_MESTRE)],
        // Vê o canto (140, 140) do salão: a regra antiga.
        ['canto', filterMapForPlayer({ ...m, tokens: [heroi(200, 200)] }, 'p1', POSSE, 300).map],
        // No meio do salão, sem canto nenhum: a regra nova (`knownFromInside`).
        ['meio', filterMapForPlayer({ ...m, tokens: [heroi(400, 500)] }, 'p1', POSSE, 120).map],
      ]
      return saidas.filter(([, saida]) => passos(saida).length > 0).map(([onde]) => `${onde}, parede a ${afastamento} px`)
    })
    expect(vazou, 'a textura levou o buraco no formato do cofre secreto').toEqual([])
  })

  it('controle: o cofre não secreto, ou o secreto já descoberto pelo jogador, leva a área com o buraco certo', () => {
    for (const afastamento of [0, 3]) {
      const comum = salaoComCofre(afastamento, false)
      const a = afastamento
      // O buraco do cofre está no contorno (o canto de baixo à direita dele).
      expect(comum.texturas?.[0]).toMatchObject({ alvo: { pontos: expect.arrayContaining([{ x: 840 + a, y: 630 + a }]) } })
      expect(mapForImageExport(comum, SEM_O_MESTRE).texturas, `imagem, parede a ${a} px`).toEqual(comum.texturas)
      // A área comprida vai até onde ele conhece (`nevoa/ateOndeConhece.ts`), e o buraco está do lado de cá.
      const oBuraco = { alvo: { pontos: expect.arrayContaining([{ x: 840 + a, y: 630 + a }]) } }
      expect(filterMapForPlayer({ ...comum, tokens: [heroi(200, 200)] }, 'p1', POSSE, 300).map.texturas?.[0], `jogador, parede a ${a} px`).toMatchObject(oBuraco)

      // Secreto, mas descoberto por ele: volta ao normal, com o mesmo contorno.
      const secreto = salaoComCofre(afastamento, true)
      const descoberto = new Set(['cofre'])
      const recorte = filterMapForPlayer({ ...secreto, tokens: [heroi(200, 200)] }, 'p1', POSSE, 300, undefined, undefined, undefined, undefined, undefined, undefined, undefined, descoberto)
      expect(recorte.map.texturas?.[0], `descoberto, parede a ${a} px`).toMatchObject(oBuraco)
    }
  })
})

/**
 * PAREDE ESCONDIDA DE PROPÓSITO (12/11/2026): a divisa no meio do salão está
 * numa camada escondida dos jogadores, ou é parede invisível (`hidden`). O
 * jogador não a recebe, e a área da metade esquerda acaba em cima dela: a borda
 * da textura desenharia a parede na tela dele (com a camada escondida, a visão
 * enviada até passa pela parede). O mesmo na imagem, que tira a parede invisível.
 *
 * Geometria (mapa 35x25 de 40 px, camadas v2): salão 140..1260 x 140..860; a
 * divisa em x = 700; o clique do balde em (300, 300); a ficha em (400, 500).
 */
const LIVRE: CamadaId = 'livre_16bcc5fe'

function salaoComDivisa(divisa: Partial<Wall>, ocultasDoJogador: CamadaId[] = []): MapData {
  const salao = [parede('n', 140, 140, 1260, 140), parede('l', 1260, 140, 1260, 860), parede('s', 1260, 860, 140, 860), parede('o', 140, 860, 140, 140)]
  const walls = [...salao, { ...parede('divisa', 700, 140, 700, 860), ...divisa }]
  const base: MapData = { ...createEmptyMap('m', 'M', 35, 25, 40), versaoDasCamadas: 2, ocultasDoJogador, walls, tokens: [heroi(400, 500)] }
  const area = areaFechadaPorParedes(base, { x: 300, y: 300 })
  if (area === null) throw new Error('a metade do salão não fechou')
  return { ...base, texturas: [{ id: 'lajotas', tipo: 'balde', textura: 'lajotas', forca: 1, alvo: { tipo: 'area', pontos: area } }] }
}

describe('textura na área fechada por parede escondida de propósito', () => {
  it('SEGURANÇA: a área que acaba numa parede de camada escondida dos jogadores, ou numa parede invisível, não sai para o jogador; a da invisível, nem na imagem exportada', () => {
    const naCamada = filterMapForPlayer(salaoComDivisa({ camada: LIVRE }, [LIVRE]), 'p1', POSSE, 300).map
    const invisivel = filterMapForPlayer(salaoComDivisa({ hidden: true }), 'p1', POSSE, 300).map
    const imagem = mapForImageExport(salaoComDivisa({ hidden: true }), SEM_O_MESTRE)
    // A premissa: a parede não vai em nenhum dos três.
    for (const saida of [naCamada, invisivel, imagem]) expect(saida.walls.map((w) => w.id)).not.toContain('divisa')

    const saidas: [string, MapData][] = [['jogador, camada escondida', naCamada], ['jogador, parede invisível', invisivel], ['imagem, parede invisível', imagem]]
    const vazou = saidas.filter(([, saida]) => passos(saida).length > 0).map(([onde]) => onde)
    expect(vazou, 'a borda da textura desenhou a parede que quem recebe não ganha').toEqual([])
  })

  it('controle: a mesma divisa numa camada à mostra dos jogadores, ou parede comum, leva a área como hoje', () => {
    const naCamada = salaoComDivisa({ camada: LIVRE })
    expect(filterMapForPlayer(naCamada, 'p1', POSSE, 300).map.texturas, 'camada à mostra').toEqual(naCamada.texturas)

    const comum = salaoComDivisa({})
    expect(filterMapForPlayer(comum, 'p1', POSSE, 300).map.texturas, 'jogador, parede comum').toEqual(comum.texturas)
    expect(mapForImageExport(comum, SEM_O_MESTRE).texturas, 'imagem, parede comum').toEqual(comum.texturas)
  })
})

/**
 * PAREDE ESCONDIDA NO MEIO DE UM LADO (12/11/2026): o corredor de paredes
 * soltas tem, no meio do lado norte, um trecho que é a parede de uma sala
 * secreta (ou uma parede de camada escondida dos jogadores). O contorno do
 * corredor não tem canto ali, só os quatro cantos dele, a 9 casas do trecho: a
 * trava que só olhava os cantos deixava a área passar, e a borda reta da
 * textura desenhava a parede que quem recebe não ganha.
 *
 * Geometria (mapa 35x25 de 40 px, camadas v2): corredor 140..1260 x 400..520; o
 * trecho do lado norte vai de x = 500 a x = 900, entre paredes comuns em dois
 * pedaços de cada lado (a imagem tira também o pedaço que encosta na sala
 * secreta); o cofre secreto, ao norte, em 500..900 x 200..400; o clique do
 * balde e a ficha em (600, 460).
 */
function corredorCom(trecho: Wall[], extra: Partial<MapData> = {}): MapData {
  const norte = [parede('n0', 140, 400, 300, 400), parede('n1', 300, 400, 500, 400), parede('n2', 900, 400, 1100, 400), parede('n3', 1100, 400, 1260, 400)]
  const soltas = [...norte, parede('l', 1260, 400, 1260, 520), parede('s', 1260, 520, 140, 520), parede('o', 140, 520, 140, 400)]
  const base: MapData = { ...createEmptyMap('m', 'M', 35, 25, 40), versaoDasCamadas: 2, ocultasDoJogador: [], walls: [...soltas, ...trecho], tokens: [heroi(600, 460)], ...extra }
  const area = areaFechadaPorParedes(base, { x: 600, y: 460 })
  if (area === null) throw new Error('o corredor não fechou')
  return { ...base, texturas: [{ id: 'lajotas', tipo: 'balde', textura: 'lajotas', forca: 1, alvo: { tipo: 'area', pontos: area } }] }
}

/** O corredor com o cofre ao norte: a parede sul do cofre é o trecho do meio do lado norte do corredor. */
function corredorComCofre(): MapData {
  const cantos: RegionPoint[] = [{ x: 500, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 400 }, { x: 500, y: 400 }]
  const cofre: Region = { id: 'cofre', points: cantos, tag: '', fillColor: '#123', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'cofre' }, secret: true }
  const paredesDoCofre = cantos.map((p, i): Wall => ({ ...parede(`c${i}`, p.x, p.y, cantos[(i + 1) % 4].x, cantos[(i + 1) % 4].y), regionId: 'cofre' }))
  return corredorCom(paredesDoCofre, { regions: [cofre] })
}

describe('textura na área com parede escondida no meio de um lado do contorno', () => {
  it('SEGURANÇA: o lado do corredor que corre num trecho de parede de sala secreta, ou de camada escondida dos jogadores, segura a área para o jogador; na imagem, o lado da sala secreta é parede lisa, e a área sai inteira', () => {
    const comCofre = corredorComCofre()
    const comCamada = corredorCom([{ ...parede('n-meio', 500, 400, 900, 400), camada: LIVRE }], { ocultasDoJogador: [LIVRE] })
    // A premissa: o contorno são só os quatro cantos do corredor, nenhum em cima do trecho.
    for (const m of [comCofre, comCamada]) expect(m.texturas?.[0]).toMatchObject({ alvo: { pontos: [{ x: 1260, y: 400 }, { x: 1260, y: 520 }, { x: 140, y: 520 }, { x: 140, y: 400 }] } })

    const saidas: [string, MapData][] = [
      ['jogador, sala secreta', filterMapForPlayer(comCofre, 'p1', POSSE, 300).map],
      ['jogador, camada escondida', filterMapForPlayer(comCamada, 'p1', POSSE, 300).map],
    ]
    const vazou = saidas.filter(([, saida]) => passos(saida).length > 0).map(([onde]) => onde)
    expect(vazou, 'a borda reta da textura desenhou a parede que quem recebe não ganha').toEqual([])

    // A IMAGEM (23/12/2026): o lado do cofre sai como parede lisa, num traço só com as vizinhas; a textura encosta em parede que se vê.
    const imagem = mapForImageExport(comCofre, SEM_O_MESTRE)
    const norte = imagem.walls.filter((w) => w.y1 === 400 && w.y2 === 400)
    expect(norte.map((w) => [Math.min(w.x1, w.x2), Math.max(w.x1, w.x2)]), 'um traço só: nada diz onde o cofre começa').toEqual([[140, 1260]])
    expect(passos(imagem)).toHaveLength(1)
  })

  it('controle: a parede escondida a mais de uma casa do contorno, ou a sala secreta já descoberta pelo jogador, deixa a área ir como hoje', () => {
    // O lado norte inteiro de parede comum; a de camada escondida corre paralela, a uma casa e meia dele.
    const longe = corredorCom([parede('n-meio', 500, 400, 900, 400), { ...parede('longe', 500, 340, 900, 340), camada: LIVRE }], { ocultasDoJogador: [LIVRE] })
    expect(filterMapForPlayer(longe, 'p1', POSSE, 300).map.texturas, 'parede escondida longe').toEqual(longe.texturas)

    const comCofre = corredorComCofre()
    const recorte = filterMapForPlayer(comCofre, 'p1', POSSE, 300, undefined, undefined, undefined, undefined, undefined, undefined, undefined, new Set(['cofre']))
    expect(recorte.map.texturas, 'sala secreta descoberta').toEqual(comCofre.texturas)
  })
})

/**
 * O CANTO VISTO DO OUTRO LADO (12/11/2026): a câmara fechada de paredes soltas,
 * texturizada por área, e o jogador só do lado de fora, com a visão alcançando
 * os cantos da parede de frente. O canto do contorno fica em cima da parede, e
 * a parede vista por FORA dava o canto por conhecido: a área do cômodo fechado
 * ia inteira no pacote (medido: norte, sul e leste sempre; oeste nesta
 * geometria). O canto agora é perguntado um pouco para DENTRO da área.
 *
 * Geometria (mapa 30x30 de 64 px): câmara 640..1280 x 640..1280; com
 * `comCorredor`, um corredor fechado ao sul dela, 640..1280 x 1280..1472, que
 * usa a parede sul da câmara; visão de 12 casas.
 */
const VISAO_LONGA = 12 * 64

function camaraFechada(comCorredor = false): MapData {
  const camara = [parede('n', 640, 640, 1280, 640), parede('l', 1280, 640, 1280, 1280), parede('s', 1280, 1280, 640, 1280), parede('o', 640, 1280, 640, 640)]
  const corredor = comCorredor ? [parede('co', 640, 1280, 640, 1472), parede('cs', 640, 1472, 1280, 1472), parede('cl', 1280, 1472, 1280, 1280)] : []
  const base: MapData = { ...createEmptyMap('m', 'M', 30, 30, 64), walls: [...camara, ...corredor] }
  const passo = (id: string, x: number, y: number): PinceladaDeTextura => {
    const area = areaFechadaPorParedes(base, { x, y })
    if (area === null) throw new Error(`a área de ${id} não fechou`)
    return { id, tipo: 'balde', textura: 'lajotas', forca: 1, alvo: { tipo: 'area', pontos: area } }
  }
  return { ...base, texturas: [passo('camara', 960, 960), ...(comCorredor ? [passo('corredor', 960, 1376)] : [])] }
}

describe('textura na área de um cômodo fechado visto só por fora', () => {
  it('SEGURANÇA: o jogador de fora, ao norte, ao sul, ao leste ou ao oeste, vendo os cantos da parede de frente, não recebe a área da câmara (nem com o explorado dali)', () => {
    const deFora: [string, MapData, Token][] = [
      ['norte', camaraFechada(), heroi(960, 480)],
      ['sul', camaraFechada(), heroi(960, 1440)],
      ['leste', camaraFechada(), heroi(1440, 960)],
      ['oeste', camaraFechada(), heroi(480, 960)],
      ['no corredor texturizado ao sul', camaraFechada(true), heroi(960, 1376)],
    ]
    const vazou = deFora.flatMap(([onde, m, ficha]) => {
      const cena = { ...m, tokens: [ficha] }
      const soVisao = filterMapForPlayer(cena, 'p1', POSSE, VISAO_LONGA)
      // Como o host: o explorado é o da visão enviada, e o recorte seguinte já conta com ele.
      const explorado = createExploration(cena)
      markRings(explorado, soVisao.vision)
      const comExplorado = filterMapForPlayer(cena, 'p1', POSSE, VISAO_LONGA, explorado)
      // A premissa: ele vê a parede de frente (recebe alguma parede da câmara).
      expect(soVisao.map.walls.length, `${onde}: não vê parede nenhuma`).toBeGreaterThan(0)
      return [...(passos(soVisao.map).includes('camara') ? [onde] : []), ...(passos(comExplorado.map).includes('camara') ? [`${onde}, com o explorado`] : [])]
    })
    expect(vazou, 'a área da câmara fechada foi para quem só a viu por fora').toEqual([])
  })

  it('controle: quem entra na câmara recebe a área dela; quem está no corredor texturizado recebe a área do corredor', () => {
    const dentro = filterMapForPlayer({ ...camaraFechada(), tokens: [heroi(960, 960)] }, 'p1', POSSE, VISAO_LONGA).map
    expect(passos(dentro)).toEqual(['camara'])

    const noCorredor = filterMapForPlayer({ ...camaraFechada(true), tokens: [heroi(960, 1376)] }, 'p1', POSSE, VISAO_LONGA).map
    expect(passos(noCorredor)).toContain('corredor')
  })
})

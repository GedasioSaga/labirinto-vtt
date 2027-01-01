import { pisoDe } from './pisoDaEntidade'
import type { AlvoDoBalde, Drawing, MapData, PinceladaDeTextura, Prop, Region, RegionPoint, Stair, Wall } from '../types/map'
import { contextoDeCamadas } from './camadas/consulta'
import { paredesQueSeguram, presoNaParede } from './faixasDaParede'
import { chaoDaImagem, comAsZonasComoChao, paredesDaImagem, semAsMarcasDoMestre } from './imagemDosJogadores'
import { isHidden } from './itemTransform'
import { isArrivalOnly } from './pinTravel'
import { pointInPolygonInclusive, pointOnPolygonBorder, subtreeIds } from './roomNesting'
import { roomHasRoof } from './roomOps'
import { rotatePointAround, rotationTrig } from './roomRotation'
import { areaPassaPorParede, comTexturas, comTexturasImportadas, importadasParaJogador } from './texturas'
import { comCarimbos, comCarimbosImportados, importadosParaJogador } from './carimbos'
import { amostrasDaCercaCurva } from './cercaCurva'
import { objetoEscondidoDosJogadores } from './fogFilter'
import { floorPieceSamples, mostly } from './nevoa/amostras'
import { paredesSemPortoes, semPortoesSecretos } from './nevoa/cidadeEscondida'
import { salasFechadasPara } from './nevoa/escondidoDela'
import { mapaAteABorda } from './nevoa/mapaAteABorda'
import { penduradoNaSecreta } from './nevoa/penduradoNaSecreta'
import { strictlyInside } from './nevoa/salaSecreta'
import { mesaSemOsTirados } from './nevoa/semOsTirados'
import { mapaDaMesa } from '../regras/cidade/abertas'
import { ehPortaDeObra } from '../regras/cidade/imperio/portasDasObras'
import { dentroDoPredio, prediosDoMapa } from '../regras/cidade/imperio/tetosDasObras'
import { emCimaDeEscondido } from '../regras/interior/oQueEstaEmCima'
import { tunelDaFicha } from '../regras/ferrovia/quemVai'
import { gasOndePassa } from '../regras/gas'
import type { LeitorDoPreludio } from '../regras/reveladoNoPino'

/**
 * "Exportar imagem": o que o mestre escolhe no diálogo antes de salvar o PNG.
 *
 * `masterOnly` desligado é o caso de postar a imagem no grupo: nada do que é
 * só do mestre pode sair nela — item "Oculto para jogadores" (`secret`), sala
 * secreta com tudo o que está dentro, zona oculta com o que ela cobre, a porta
 * secreta (sai como parede), nome de sala escondido dos jogadores, pino de
 * chegada oculta, o que mora em camada escondida dos jogadores e o interior da
 * casa de teto fechado (o telhado sai cheio). Mesmas regras estáticas do
 * recorte do jogador (`lib/fogFilter.ts`; as peças em `imagemDosJogadores.ts`),
 * sem névoa: a imagem mostra a cena inteira.
 */
export interface ImageExportOptions {
  grid: boolean
  masterOnly: boolean
  /** O que os jogadores já leem do Prelúdio (o revelado a todos). Ausente = nada: o nome de verbete nenhum sai na imagem deles. */
  preludio?: LeitorDoPreludio
}

/** O que a exportação conta enquanto o desenho das peças não fica pronto (`pixi/canvas/esperaDasPecas.ts`). */
export interface AvisoDaExportacao {
  /** A espera passou de uns segundos. */
  esperando(): void
  /** A imagem saiu com tantos desenhos por terminar. */
  faltaram(quantos: number): void
}

/** Gera o PNG da cena atual (bytes do arquivo). Mora no canvas do editor (`pixi/PixiCanvas.tsx`). */
export type MapImageExporter = (options: ImageExportOptions, aviso?: AvisoDaExportacao) => Promise<Uint8Array>

/** Maior lado do PNG, em px: nítido para imprimir e dentro do limite de textura de qualquer placa. */
export const IMAGE_EXPORT_MAX_SIDE_PX = 2048
/** Mapa pequeno não passa do dobro: acima disso a imagem só fica pesada, sem detalhe novo. */
export const IMAGE_EXPORT_MAX_SCALE = 2
/** Nome do arquivo quando o nome do mapa não sobra nada que o sistema aceite. */
const FALLBACK_FILE_NAME = 'mapa'

/**
 * O fundo importado do térreo traz pintada uma porta ou sala secreta? A imagem dos jogadores a tapa (`lib/fundo/fundoDaImagem.ts`),
 * mas o remendo tem casos que não cobre (a porta na quina, o muro da sala): o diálogo pede que o mestre confira.
 */
export function fundoTrazSegredo(map: Pick<MapData, 'background' | 'walls' | 'regions'>): boolean {
  if (map.background.type !== 'image' || !map.background.src) return false
  return map.walls.some((w) => pisoDe(w) === 0 && w.door?.secret === true) || map.regions.some((r) => pisoDe(r) === 0 && r.secret === true)
}

/** Escala do mundo para a imagem: o mapa inteiro, maior lado até `IMAGE_EXPORT_MAX_SIDE_PX`. */
export function imageExportScale(widthPx: number, heightPx: number): number {
  const side = Math.max(widthPx, heightPx)
  if (!Number.isFinite(side) || side <= 0) return 1
  return Math.min(IMAGE_EXPORT_MAX_SCALE, IMAGE_EXPORT_MAX_SIDE_PX / side)
}

/**
 * "Cripta do Farol" vira "Cripta do Farol.png". Tira o que o Windows recusa em
 * nome de arquivo (`<>:"/\|?*` e caracteres de controle) e o ponto/espaço do fim.
 */
export function imageExportFileName(mapName: string): string {
  const cleaned = Array.from(mapName)
    .filter((char) => char.charCodeAt(0) >= 32 && !'<>:"/\\|?*'.includes(char))
    .join('')
    .trim()
    .replace(/[. ]+$/, '')
  return `${cleaned === '' ? FALLBACK_FILE_NAME : cleaned}.png`
}

/** Bytes de um data URL em base64 (`data:image/png;base64,...`), como o `extract` do Pixi devolve. */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',')
  if (!dataUrl.startsWith('data:') || comma === -1 || !dataUrl.slice(0, comma).endsWith(';base64')) {
    throw new Error('imagem gerada em formato inesperado')
  }
  const binary = atob(dataUrl.slice(comma + 1))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/**
 * O mapa como ele sai na imagem. A grade segue a opção do diálogo (não a do
 * editor), item "Oculto no editor" (`hidden`) nunca sai — no editor ele é só
 * um fantasma de trabalho — e, sem `masterOnly`, sai sem nada do que é só do
 * mestre (ver `ImageExportOptions`). Não muda o mapa recebido.
 * `piso`: o andar que `map` mostra (o gás, o abismo e o barranco guardam os andares juntos).
 */
export function mapForImageExport(cena: MapData, options: ImageExportOptions, piso = 0): MapData {
  // A casa da cidade que só o mestre abriu sai na imagem dos jogadores como o telhado que eles veem.
  // O portão secreto da muralha sai como o muro liso que eles conhecem.
  const inteiro = options.masterOnly ? cena : semPortoesSecretos(mesaSemOsTirados(mapaDaMesa(cena)))
  // O MAPA ACABA NA BORDA para os jogadores: nem a ponta do que o mestre guarda do lado de fora sai na imagem deles.
  const map = options.masterOnly ? inteiro : mapaAteABorda(inteiro)
  const shown: MapData = {
    ...map,
    showGrid: options.grid,
    tokens: map.tokens.filter((t) => !isHidden(t)),
    // Oculto no editor não sai nunca, e na imagem dos jogadores o que está em cima dele também não.
    props: map.props.filter((p) => !isHidden(p) && (options.masterOnly || !emCimaDeEscondido(p, map.props))),
    pins: map.pins.filter((p) => !isHidden(p)),
    lights: map.lights.filter((l) => !isHidden(l)),
    stairs: map.stairs.filter((s) => !isHidden(s)),
    walls: map.walls.filter((w) => !isHidden(w)),
    regions: map.regions.filter((r) => !isHidden(r)),
  }
  return options.masterOnly ? shown : withoutMasterOnly(shown, inteiro, piso, options.preludio)
}

/**
 * CAMADA ESCONDIDA DOS JOGADORES (caça de 12/11/2026, P-NEVOA): o olho
 * "Jogadores veem" de cada item (`jogadorVeItem`, o mesmo do recorte do
 * jogador), e Terreno escondido leva as texturas, o relevo, o penhasco e o
 * barranco. Sem isto o barril e a parede da camada livre escondida saíam na
 * imagem para os jogadores.
 */
function soOQueOsJogadoresVeem(map: MapData): MapData {
  const camadas = contextoDeCamadas(map)
  if ((map.ocultasDoJogador ?? map.hiddenLayers).length === 0) return map
  // A muralha é da camada dos telhados; os portões dela, paredes com porta, vão junto.
  const paredes = camadas.jogadorVe('telhados') ? map.walls : paredesSemPortoes(map.walls, map.cidade)
  const terreno = camadas.jogadorVe('terreno')
  return {
    ...map,
    walls: paredes.filter((w) => camadas.jogadorVeItem('parede', w)),
    floor: map.floor.filter((f) => camadas.jogadorVeItem('peca', f)),
    regions: map.regions.filter((r) => camadas.jogadorVeItem('regiao', r)),
    stairs: map.stairs.filter((s) => camadas.jogadorVeItem('escada', s)),
    lights: map.lights.filter((l) => camadas.jogadorVeItem('luz', l)),
    tokens: map.tokens.filter((t) => camadas.jogadorVeItem('ficha', t)),
    props: map.props.filter((p) => camadas.jogadorVeItem('objeto', p)),
    pins: map.pins.filter((p) => camadas.jogadorVeItem('pino', p)),
    lines: map.lines.filter((l) => camadas.jogadorVeItem('linha', l)),
    markers: map.markers.filter((m) => camadas.jogadorVeItem('marcador', m)),
    drawings: map.drawings.filter((d) => camadas.jogadorVeItem('desenho', d)),
    ...(map.carimbos === undefined ? {} : { carimbos: map.carimbos.filter((c) => camadas.jogadorVeItem('carimbo', c)) }),
    ...(terreno ? {} : { texturas: undefined, relevo: false, penhascos: undefined, barranco: undefined }),
  }
}

/** Afasta `p` do centro `c` em direção a ele por `px` (sem passar do centro). */
function puxarParaDentro(p: RegionPoint, c: RegionPoint, px: number): RegionPoint {
  const d = Math.hypot(c.x - p.x, c.y - p.y)
  if (!(d > px)) return c
  return { x: p.x + ((c.x - p.x) / d) * px, y: p.y + ((c.y - p.y) / d) * px }
}

/**
 * O centro e os cantos da pegada do objeto (girados, 1 px para dentro: encostar
 * na parede por fora não conta) e o arco da cerca curva, que sai da caixa reta
 * (`amostrasDaCercaCurva`, o mesmo do recorte do jogador).
 */
function pontosDoObjeto(p: Prop): RegionPoint[] {
  const centro = { x: p.x, y: p.y }
  const giro = rotationTrig(p.rotation ?? 0)
  const meiaL = p.width / 2
  const meiaA = p.height / 2
  const cantos = [
    { x: p.x - meiaL, y: p.y - meiaA },
    { x: p.x + meiaL, y: p.y - meiaA },
    { x: p.x + meiaL, y: p.y + meiaA },
    { x: p.x - meiaL, y: p.y + meiaA },
  ].map((canto) => puxarParaDentro(rotatePointAround(canto, centro, giro), centro, 1))
  return [centro, ...cantos.filter((q) => Number.isFinite(q.x) && Number.isFinite(q.y)), ...amostrasDaCercaCurva(p)]
}

/** As salas com o telhado que os jogadores veem fechado. */
export function tetosDosJogadores(map: MapData): Region[] {
  const camadas = contextoDeCamadas(map)
  return map.regions.filter(
    (r) => roomHasRoof(r.room) && camadas.jogadorVeItem('telhado', r) && r.points.length >= 3 && r.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
  )
}

/**
 * CASA DE TETO FECHADO (caça de 12/11/2026, decisão 31 do mestre): na imagem
 * para os jogadores ela sai com o telhado CHEIO (o canvas desenha o telhado
 * inteiro, `pixi/PixiCanvas.tsx`) e sem o interior, como na tela de quem está
 * fora. Sai o que mora sob o telhado que os jogadores veem: objeto com alguma
 * ponta lá dentro (a tocha presa na parede de fora, com o centro na linha,
 * também, como no recorte), ficha, pino, luz, marcador e carimbo com o centro
 * lá, escada e linha com alguma ponta, desenho com a maioria dos pontos, a
 * parede de dentro (a do contorno fica) e as salas de dentro.
 *
 * O MONUMENTO DA CAPITAL (P57) também é casa de teto fechado: o telhado dele sai sempre cheio na imagem. A porta dele fica.
 */
function semOInteriorDosTetos(map: MapData): MapData {
  const tetos = tetosDosJogadores(map)
  const predios = prediosDoMapa(map)
  if (tetos.length === 0 && predios.length === 0) return map
  const noPredio = (p: RegionPoint): boolean => predios.some((predio) => dentroDoPredio(predio, p))
  const sobTeto = (p: RegionPoint): boolean => tetos.some((teto) => pointInPolygonInclusive(p, teto.points)) || noPredio(p)
  const algumSob = (pontos: readonly RegionPoint[]): boolean => pontos.some(sobTeto)
  const maioriaSob = (pontos: readonly RegionPoint[]): boolean => pontos.length > 0 && pontos.filter(sobTeto).length * 2 > pontos.length
  const tetoIds = new Set(tetos.map((t) => t.id))
  const deDentro = new Set(
    map.regions
      // A sala com teto dentro do monumento está debaixo do telhado dele.
      .filter((r) => !tetoIds.has(r.id) || r.points.every(noPredio))
      .filter((r) => tetos.some((teto) => subtreeIds(map.regions, teto.id).has(r.id)) || (r.points.length > 0 && r.points.every(sobTeto)))
      .map((r) => r.id),
  )
  const paredeDeDentro = (w: Wall): boolean => {
    const pontos = wallPoints(w)
    if (predios.length > 0 && !ehPortaDeObra(w.id) && pontos.every(noPredio)) return true
    return tetos.some((teto) => pontos.every((p) => pointInPolygonInclusive(p, teto.points)) && !pontos.every((p) => pointOnPolygonBorder(p, teto.points)))
  }
  return {
    ...map,
    regions: map.regions.filter((r) => !deDentro.has(r.id)),
    walls: map.walls.filter((w) => !paredeDeDentro(w)),
    props: map.props.filter((p) => !algumSob(pontosDoObjeto(p)) && !emCimaDeEscondido(p, map.props, (m) => algumSob(pontosDoObjeto(m)))),
    tokens: map.tokens.filter((t) => !sobTeto(t)),
    pins: map.pins.filter((p) => !sobTeto(p)),
    lights: map.lights.filter((l) => !sobTeto(l)),
    markers: map.markers.filter((m) => !sobTeto({ x: m.cx, y: m.cy })),
    stairs: map.stairs.filter((s) => !algumSob(stairPoints(s))),
    lines: map.lines.filter((l) => !algumSob(l.points)),
    drawings: map.drawings.filter((d) => !maioriaSob(drawingPoints(d))),
    ...(map.carimbos === undefined ? {} : { carimbos: map.carimbos.filter((c) => !sobTeto(c)) }),
    ...(map.pocas === undefined ? {} : { pocas: map.pocas.filter((p) => !sobTeto(p)) }),
    ...(map.gas === undefined ? {} : { gas: gasOndePassa(map.gas, (centro) => !sobTeto(centro)) }),
    ...(map.plataformas === undefined ? {} : { plataformas: map.plataformas.filter((p) => !sobTeto({ x: p.x + p.largura / 2, y: p.y + p.altura / 2 })) }),
    ...(map.marcas === undefined ? {} : { marcas: map.marcas.filter((m) => !sobTeto(m)) }),
  }
}

/**
 * Tudo que o jogador nunca recebe por decisão do mestre, fora do mapa. `cru`: a
 * cena sem corte nenhum. As paredes "Ocultas no editor" dela contam como
 * tiradas para a textura por área que acaba nelas (as de camada escondida dos
 * jogadores também), e a tocha presa numa ficha oculta sai com ela.
 *
 * A ZONA OCULTA é chão (0.6.39, `comAsZonasComoChao`): ela sai primeiro, e o
 * resto já não pergunta por ela. O desenho e o objeto com uma ponta nela não
 * saem; a estrada que só atravessa sai inteira, senão a falta dela contaria.
 *
 * PELA SILHUETA, NÃO PELO CENTRO (caça de 12/11/2026, decisão 36 do mestre):
 * a sala secreta leva junto o objeto com QUALQUER ponta lá dentro (as amostras
 * do recorte do jogador, `objetoEscondidoDosJogadores`, e os cantos de
 * `pontosDoObjeto`); a luz presa numa ficha que não sai também não sai (a do
 * recorte, `masterHiddenTokenIds` em `lib/fogFilter.ts`). Pelo centro, o
 * armário com o centro no corredor e a ponta na sala secreta saía no PNG.
 *
 * O DESENHO segue a régua da tela do jogador (decisão 21 do mestre): a sala
 * secreta leva só o que mora nela (a maioria das amostras de
 * `amostrasDoDesenho` lá dentro, o `mostly` de `drawingInHiddenPlace`); a
 * estrada que só atravessa sai inteira, também no trecho de dentro, sem corte
 * na borda.
 */
function withoutMasterOnly(shown: MapData, cru: MapData, piso: number, preludio: LeitorDoPreludio | undefined): MapData {
  const { map: inteiro, naZona } = comAsZonasComoChao(shown)
  const naCamadaDosJogadores = soOQueOsJogadoresVeem(inteiro)
  const naCamada = new Set(naCamadaDosJogadores.walls)
  const paredesForaDaCamada = inteiro.walls.filter((w) => !naCamada.has(w))
  // O objeto PRESO só em parede que saiu pela camada (a tocha da parede escondida) sai junto: boiando no lugar dela,
  // ele desenharia a parede. Preso também numa que fica, fica.
  const seguramForaDaCamada = paredesQueSeguram(paredesForaDaCamada, inteiro.grid)
  const seguramNaCamada = seguramForaDaCamada.length === 0 ? [] : paredesQueSeguram(naCamadaDosJogadores.walls, inteiro.grid)
  const map: MapData =
    seguramForaDaCamada.length === 0
      ? naCamadaDosJogadores
      : { ...naCamadaDosJogadores, props: naCamadaDosJogadores.props.filter((p) => !presoNaParede(p, seguramForaDaCamada) || presoNaParede(p, seguramNaCamada)) }
  // Sala secreta OU região comum oculta, com as sub-salas e as paredes delas: a conta do recorte do jogador.
  const salas = salasFechadasPara(map, undefined)
  const aneisDasSalasSecretas = salas.secretRooms.map((r) => r.points)
  const naSalaSecreta = (point: RegionPoint): boolean => aneisDasSalasSecretas.some((ring) => pointInPolygonInclusive(point, ring))
  const algumNaSecreta = (points: readonly RegionPoint[]): boolean => aneisDasSalasSecretas.length > 0 && points.some(naSalaSecreta)
  const escondidoPelaSilhueta = objetoEscondidoDosJogadores(map)
  const desenhoEscondido = (d: Drawing): boolean => aneisDasSalasSecretas.length > 0 && maioriaDentro(amostrasDoDesenho(d), naSalaSecreta)
  const drawings = map.drawings.filter((d) => !d.secret && !desenhoEscondido(d))
  const { walls, tiradas } = paredesDaImagem(map, salas)
  const texturas = texturasSemSegredo(map, salas.secretRoomIds, new Set(drawings.map((d) => d.id)), aneisDasSalasSecretas, [...cru.walls.filter(isHidden), ...paredesForaDaCamada, ...tiradas])

  const pendeDaSecreta = penduradoNaSecreta(map.walls, map.grid, salas.secretRoomRings)
  const objetoFica = (p: Prop): boolean => !p.secret && !algumNaSecreta(pontosDoObjeto(p)) && !escondidoPelaSilhueta(p) && !pendeDaSecreta(p)
  // O que está em cima da mesa que não sai na imagem (secreta, noutra camada) não sai sozinho no ar.
  const naImagem = new Set(map.props.filter(objetoFica).map((p) => p.id))

  const chao = chaoDaImagem(map, cru, piso, naZona, naSalaSecreta, salas.secretRooms)
  const semSegredo: MapData = {
    ...map,
    ...chao,
    regions: map.regions.filter((r) => !salas.secretRoomIds.has(r.id) && !salas.dentroDaSecreta(r)),
    walls: paredesSemPortoes(walls, map.cidade, chao.cidade),
    // Quem vai no trem por dentro do túnel não está em cima do morro: o vagão também não sai ali (`lib/trensDaImagem.ts`).
    tokens: map.tokens.filter((t) => !t.secret && !algumNaSecreta([t]) && tunelDaFicha(cru, t) === undefined),
    props: map.props.filter((p) => naImagem.has(p.id) && !emCimaDeEscondido(p, inteiro.props, (m) => !naImagem.has(m.id))),
    pins: map.pins.filter((p) => !p.secret && !isArrivalOnly(p) && !algumNaSecreta([p])),
    lights: map.lights.filter((l) => !algumNaSecreta([l])),
    stairs: map.stairs.filter((s) => !s.secret && !algumNaSecreta(stairPoints(s))),
    drawings,
    markers: map.markers.filter((m) => !algumNaSecreta([{ x: m.cx, y: m.cy }])),
    lines: map.lines.filter((l) => !algumNaSecreta(l.points)),
    // O chão da casa inteira, com o centro por acaso na sala secreta, fica: só sai a peça que mora nela.
    floor: map.floor.filter((f) => !mostly(floorPieceSamples(f), naSalaSecreta)),
    // CARIMBOS: o objeto numa sala secreta diria o que há lá (um oásis, a mata que esconde a entrada). O de fora fica.
    carimbos: (map.carimbos ?? []).filter((c) => !algumNaSecreta([c])),
  }
  // Teto fechado por último: o interior sai depois do segredo (decisão 31, `semOInteriorDosTetos`).
  const semTeto = semOInteriorDosTetos(semAsMarcasDoMestre(semSegredo, naSalaSecreta, preludio))
  // TOCHA PRESA NA FICHA que não sai (oculta, secreta, na sala secreta, na zona, sob o teto, na camada escondida):
  // a luz sai junto, mesmo afastada dela. O halo no lugar diria onde a ficha está. Vínculo com ficha que não existe fica.
  const todasAsFichas = new Set(cru.tokens.map((t) => t.id))
  const fichasQueSaem = new Set(semTeto.tokens.map((t) => t.id))
  const presaEmFichaQueNaoSai = (l: MapData['lights'][number]): boolean =>
    l.attachedTokenId !== undefined && todasAsFichas.has(l.attachedTokenId) && !fichasQueSaem.has(l.attachedTokenId)
  const semLuzDeFichaEscondida: MapData = { ...semTeto, lights: semTeto.lights.filter((l) => !presaEmFichaQueNaoSai(l)) }
  const carimbos = semTeto.carimbos ?? []
  // Das importadas, só as que os passos que ficaram usam: o nome e a imagem das outras são do mestre.
  const comPintura = comTexturasImportadas(comTexturas(semLuzDeFichaEscondida, texturas), importadasParaJogador(map.texturasImportadas, texturas) ?? [])
  return comCarimbosImportados(comCarimbos(comPintura, carimbos), importadosParaJogador(map.carimbosImportados, carimbos) ?? [])
}

/**
 * TEXTURAS sem o que é do mestre: o balde enche a forma do alvo, então o
 * balde de uma sala secreta (ou de um desenho que não sai) desenharia a
 * silhueta dela. O que mora na zona oculta já saiu (`comAsZonasComoChao`).
 *
 * SALA SECRETA, A RÉGUA DA TELA DO JOGADOR (FX-NEVOA2-062): o caminho pintado
 * que só ATRAVESSA a sala sai inteiro, também no trecho de dentro, como o
 * desenho (decisão 21) e como na tela do jogador; tirado, a falta dele entregava
 * a sala. O pincel e a borracha que MORAM nela (a maioria dos pontos lá dentro)
 * não saem. O balde continua pela forma: a área que encosta na sala sai.
 */
function texturasSemSegredo(
  map: MapData,
  goneRegionIds: ReadonlySet<string>,
  drawingIds: ReadonlySet<string>,
  aneisDasSalasSecretas: readonly (readonly RegionPoint[])[],
  paredesTiradas: readonly Wall[],
): PinceladaDeTextura[] {
  const naSalaSecreta = (p: RegionPoint): boolean => aneisDasSalasSecretas.some((ring) => pointInPolygonInclusive(p, ring))
  // Encostada por fora (a sala vizinha, na mesma parede) fica: sem a textura, a falta dela contaria onde o segredo está.
  const areaNaSecreta = (pontos: readonly RegionPoint[]): boolean =>
    aneisDasSalasSecretas.some((ring) => pontos.some((p) => strictlyInside(ring, p))) || maioriaDentro(amostrasInternas(pontos, pontos), naSalaSecreta)
  // A ÁREA fechada por paredes não é forma do mapa: sai se o contorno encosta numa sala secreta por
  // dentro, ou se corre numa parede que a imagem tira (a do cofre, mesmo fora da borda dele): o contorno a desenharia.
  const alvoFica = (alvo: AlvoDoBalde): boolean =>
    alvo.tipo === 'area'
      ? !areaNaSecreta(alvo.pontos) && !areaPassaPorParede(alvo.pontos, paredesTiradas, map.grid, map.walls)
      : alvo.tipo === 'regiao'
      ? !goneRegionIds.has(alvo.id)
      : drawingIds.has(alvo.id)
  return (map.texturas ?? []).filter((passo) => {
    if (passo.tipo === 'balde' || passo.tipo === 'esvaziar') return alvoFica(passo.alvo)
    // A sala secreta não abre buraco na textura: o buraco desenharia a silhueta dela.
    if (passo.tipo === 'sala') return !goneRegionIds.has(passo.regiao)
    return aneisDasSalasSecretas.length === 0 || !maioriaDentro(passo.pontos, naSalaSecreta)
  })
}

function wallPoints(wall: Wall): RegionPoint[] {
  return [
    { x: wall.x1, y: wall.y1 },
    { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 },
    { x: wall.x2, y: wall.y2 },
  ]
}

function stairPoints(stair: Stair): RegionPoint[] {
  return stair.segments.flatMap((s) => [
    { x: s.x1, y: s.y1 },
    { x: s.x2, y: s.y2 },
  ])
}

/**
 * Pontos que dizem onde o desenho está. O teto fechado conta a maioria deles;
 * a sala secreta conta a maioria de `amostrasDoDesenho`.
 */
function drawingPoints(drawing: Drawing): RegionPoint[] {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
    case 'polygon':
    case 'path':
      return drawing.points
    case 'line':
      return [
        { x: drawing.x1, y: drawing.y1 },
        { x: drawing.x2, y: drawing.y2 },
      ]
    case 'circle':
    case 'ellipse':
      return [{ x: drawing.cx, y: drawing.cy }]
    case 'text':
      return [{ x: drawing.x, y: drawing.y }]
    case 'rect':
      return [{ x: drawing.x + drawing.w / 2, y: drawing.y + drawing.h / 2 }]
  }
}

/** Recuo das amostras internas: os MESMOS números de `interiorSamples` (`INTERIOR_PULL`, `INTERIOR_PULL_MIN`, `lib/fogFilter.ts`). */
const RECUO_DA_AMOSTRA = 0.15
const RECUO_MINIMO_DA_AMOSTRA_PX = 4

/**
 * Amostras internas de uma forma, a conta do recorte do jogador
 * (`interiorSamples` em `lib/fogFilter.ts`, que não é exportada): o centróide
 * e cada vértice puxado em direção a ele. Com `anel`, só as que caem dentro
 * dele (o centróide do polígono côncavo cai fora); nenhuma dentro, todas.
 */
function amostrasInternas(pontos: readonly RegionPoint[], anel?: readonly RegionPoint[]): RegionPoint[] {
  if (pontos.length === 0) return []
  const c = { x: pontos.reduce((s, p) => s + p.x, 0) / pontos.length, y: pontos.reduce((s, p) => s + p.y, 0) / pontos.length }
  const amostras = [c]
  for (const p of pontos) {
    const d = Math.hypot(c.x - p.x, c.y - p.y)
    if (!(d > 0)) continue
    const passo = Math.min(d, Math.max(d * RECUO_DA_AMOSTRA, RECUO_MINIMO_DA_AMOSTRA_PX))
    amostras.push({ x: p.x + ((c.x - p.x) * passo) / d, y: p.y + ((c.y - p.y) * passo) / d })
  }
  if (anel === undefined || anel.length < 3) return amostras
  const dentro = amostras.filter((q) => pointInPolygonInclusive(q, anel))
  return dentro.length > 0 ? dentro : amostras
}

/** Mais da metade das amostras passa no teste: o `mostly` do recorte do jogador (`lib/fogFilter.ts`). */
function maioriaDentro(amostras: readonly RegionPoint[], dentro: (p: RegionPoint) => boolean): boolean {
  return amostras.length > 0 && amostras.filter(dentro).length * 2 > amostras.length
}

function cantosDoRetangulo(rect: Extract<Drawing, { kind: 'rect' }>): RegionPoint[] {
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h },
  ]
}

/**
 * As amostras do desenho na tela do jogador, a MESMA conta de
 * `drawingSamplePoints` (`lib/fogFilter.ts`, que não é exportada): forma com
 * área, as amostras internas; linha, as pontas e o meio; traço e texto, os
 * pontos crus. É com elas que a sala secreta decide se o desenho mora nela.
 */
function amostrasDoDesenho(drawing: Drawing): RegionPoint[] {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
    case 'path':
      return drawing.points
    case 'polygon':
      return amostrasInternas(drawing.points, drawing.points)
    case 'line':
      return [
        { x: drawing.x1, y: drawing.y1 },
        { x: (drawing.x1 + drawing.x2) / 2, y: (drawing.y1 + drawing.y2) / 2 },
        { x: drawing.x2, y: drawing.y2 },
      ]
    case 'circle':
      return amostrasInternas(extremosDaElipse(drawing.cx, drawing.cy, drawing.radius, drawing.radius))
    case 'ellipse':
      return amostrasInternas(extremosDaElipse(drawing.cx, drawing.cy, drawing.rx, drawing.ry))
    case 'text':
      return [{ x: drawing.x, y: drawing.y }]
    case 'rect':
      return amostrasInternas(cantosDoRetangulo(drawing))
  }
}

/** Os quatro extremos da elipse, como `ellipseExtremes` do recorte. */
function extremosDaElipse(cx: number, cy: number, rx: number, ry: number): RegionPoint[] {
  return [
    { x: cx - rx, y: cy },
    { x: cx + rx, y: cy },
    { x: cx, y: cy - ry },
    { x: cx, y: cy + ry },
  ]
}

/**
 * O QUE FICA ESCONDIDO DOS JOGADORES: a ficha, o objeto, o carimbo, o abismo e a água que a camada apagada, a zona oculta ou a sala secreta escondem.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import { anelNaBorda, type BordaDoMapa, bordaDoMapa, dentroDaBorda } from '../../regras/bordaDoMapa'
import { pontoNaPlataforma } from '../../regras/plataforma'
import type { Abismo, Agua, BarrancoDoMapa, Carimbo, MapData, Prop, Region, RegionPoint, Token, Wall } from '../../types/map'
import { abismoMoraEm, pontoNoAbismo } from '../abismo'
import { formaNoLugar, type FormaNoLugar } from './formaNoLugar'
import { abismosDoMapa } from '../abismoPintado'
import { barrancoSemOQueMora } from '../barranco'
import { contextoDeCamadas } from '../camadas/consulta'
import { segmentsIntersect } from '../collision'
import { comParedesDaImagem } from '../importarMapa/paredesDaImagem'
import { mapaDoPiso, pisoDe, type LugarNoPiso } from '../pisos'
import { subtreeIds } from '../roomNesting'
import { terrenoDeQuemJoga } from './chaoEscondido'
import { cavernasSemASecreta, cavernasSemAZona } from './cavernaEscondida'
import { alturasSemASecreta, alturasSemAZona } from './relevoEscondido'
import { cidadeSemAsDaSecreta, cidadeSemOQueMora, paredesSemPortoes, semPortoesSecretos } from './cidadeEscondida'
import { chaveDasZonas, cortesPorLista } from './cortesDaZona'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { comOMarDela } from './marEscondido'
import { mapaAteABorda } from './mapaAteABorda'
import { aguaMoraNaZona, reguaDaZona } from './moraNaZona'
import { type ParedesSemAZona, paredesSemAZona } from './paredesForaDaZona'
import { chaoNaBorda } from './pecasNaBorda'
import { activeConcealZones, isUsablePolygon, playerHiddenRings, roofRoomsOf, salasSecretasPara, secretRoomsOf, semAsZonasAbertasA, withoutSecretMark, type QuemVe } from './salaSecreta'
import { salasSemAZona } from './salasForaDaZona'
import { interiorSamples, propSamplePoints } from './amostras'
import { pointInRing } from '../floorContour'
import { ehCamadaId } from '../camadas/padrao'

const NENHUMA: ReadonlySet<string> = new Set()

/**
 * CAMADAS NO RECORTE (`lib/camadas/consulta.ts`): o que sai para o jogador
 * passa pelo olho "Jogadores veem" da camada do item — a escolhida, se existe;
 * senão a padrão do tipo. Mapa de antes sem `ocultasDoJogador` responde pela
 * lista `hiddenLayers` de sempre (Chão segue Salas, Desenhos segue Anotações).
 *
 * O host decide por aqui tudo o que é de ficha do jogador (a própria, troca e
 * oferta, trocar a vista, quem vai junto no "(N)", sinal e laser): o olho do
 * MESTRE (`visibleTokens(..., hiddenLayers)`) deixaria passar a ficha que o
 * mestre esconde só dos jogadores. `tokens` é um subconjunto de `map.tokens`
 * quando quem chama já filtrou.
 */
export function fichasNaCamadaDoJogador(map: MapData, tokens: readonly Token[] = map.tokens): Token[] {
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  return tokens.filter((t) => camadas.jogadorVeItem('ficha', t))
}

/**
 * OBJETO QUE BARRA A PASSAGEM (`lib/obstaculosDeObjeto.ts`): o teste do objeto
 * que o host NÃO pode usar como obstáculo para o jogador, porque o recorte
 * nunca o entrega e a recusa "Objeto no caminho" contaria que ele existe:
 * - o de camada que os jogadores não veem (o olho "Jogadores veem", com a
 *   camada apagada a 0%, como em `fichasNaCamadaDoJogador`);
 * - o que tem qualquer amostra da silhueta (`propSamplePoints`, a mesma conta
 *   do recorte) em zona oculta ativa ou em sala secreta (`playerHiddenRings`).
 * `hidden` e `secret` do próprio objeto ficam com `objetoBarraPassagem`. O
 * teto fica de fora, como em `playerHiddenRings`: a sala com teto é lugar onde
 * a ficha entra andando, e o que há nela segura o passo como a parede dela.
 * As contas do mapa são feitas uma vez; o teste devolvido serve ao passo inteiro.
 */
export function objetoEscondidoDosJogadores(map: MapData): (prop: MapData['props'][number]) => boolean {
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const aneis = playerHiddenRings(map).filter((anel) => anel.length >= 3)
  return (prop) => !camadas.jogadorVeItem('objeto', prop) || (aneis.length > 0 && propSamplePoints(prop).some((p) => aneis.some((anel) => pointInRing(p, anel))))
}

/**
 * CARIMBO QUE BARRA A PASSAGEM (`lib/carimbosQueBarram.ts`), no molde do objeto
 * acima (auditoria de 16/11/2026): o carimbo que o host NÃO pode usar para
 * segurar o passo do jogador, porque o recorte (`carimbosParaJogador`) nunca o
 * entrega e a recusa "Objeto no caminho" contaria que ele existe:
 * - o de camada que os jogadores não veem (com a camada apagada a 0%);
 * - o que tem o pé (`x`, `y`, o ponto que o recorte pergunta) em zona oculta
 *   ativa ou em sala secreta (`playerHiddenRings`).
 * O teto fica de fora, como no objeto: a árvore sob o teto fechado segura o
 * passo como a parede da sala. As contas do mapa são feitas uma vez.
 */
export function carimboEscondidoDosJogadores(map: MapData): (carimbo: Carimbo) => boolean {
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const aneis = playerHiddenRings(map).filter((anel) => anel.length >= 3)
  return (carimbo) => !camadas.jogadorVeItem('carimbo', carimbo) || (aneis.length > 0 && aneis.some((anel) => pointInRing(carimbo, anel)))
}

interface LugaresDoPiso {
  /** As zonas ocultas ativas do piso; `null` com o pincel de revelar, em que vale a maioria (`naZona`). */
  readonly zonas: FormaNoLugar | null
  readonly naZona: (p: RegionPoint) => boolean
  readonly secretas: FormaNoLugar
}

/** Os lugares fechados de um piso, na regra única do recorte (`formaNoLugar.ts`). `secretas`: as que seguem fechadas. */
function lugaresDoPiso(doPiso: MapData, secretas: readonly Region[], zonaAberta: (id: string) => boolean = () => false): LugaresDoPiso {
  const zonas = faseDasZonasOcultas({ map: doPiso, revealedToPlayer: zonaAberta })
  const aneis = secretas.map((r) => r.points)
  return {
    zonas: reguaDaZona(zonas).forma(doPiso.grid),
    naZona: zonas.inConcealZone,
    secretas: formaNoLugar(secretas, (p) => aneis.some((anel) => pointInRing(p, anel)), doPiso.grid),
  }
}

/** Idem, com todas as salas secretas do mapa fechadas. A conta de cada piso só é montada se alguém perguntar. */
function lugaresPorPiso(map: MapData): (piso: number) => LugaresDoPiso {
  const porPiso = new Map<number, LugaresDoPiso>()
  return (piso) => {
    const doPiso = mapaDoPiso(map, piso)
    const pronto = porPiso.get(piso) ?? lugaresDoPiso(doPiso, secretRoomsOf(doPiso))
    porPiso.set(piso, pronto)
    return pronto
  }
}

/**
 * ABISMO (16/11/2026, `lib/abismo.ts`), no molde do carimbo acima: o abismo que
 * o host NÃO usa para segurar o passo do jogador, porque o recorte nunca o
 * entrega: todos, com a camada Terreno escondida dos jogadores; e o que MORA na
 * zona oculta ativa ou na sala secreta do piso dele, na regra única do recorte
 * (`formaNoLugar.ts`). O que passa por elas, ou acaba nelas, segura onde está na
 * tela: quem anda recebe o mapa já com ele assim (`mapaDoPasso`).
 */
export function abismoEscondidoDosJogadores(map: MapData): (abismo: Abismo) => boolean {
  if (!contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map)).jogadorVe('terreno')) return () => true
  if (playerHiddenRings(map).length === 0) return () => false
  const lugares = lugaresPorPiso(map)
  return (abismo) => {
    const { zonas, naZona, secretas } = lugares(pisoDe(abismo))
    if (zonas === null && abismoMoraEm(abismo, map.grid, naZona)) return true
    const deFora = zonas === null ? abismo : zonas.abismo(abismo)
    return deFora === null || secretas.abismo(deFora) === null
  }
}

/**
 * O ponto cai na zona oculta ativa (com o pincel de revelar) ou na sala secreta daquele piso, menos as `abertas`. A conta de cada
 * piso só é montada se alguém perguntar.
 */
export function lugarEscondidoNoPiso(map: MapData, abertas: ReadonlySet<string> = NENHUMA): (piso: number) => (p: RegionPoint) => boolean {
  const porPiso = new Map<number, (p: RegionPoint) => boolean>()
  return (piso) => {
    const pronto = porPiso.get(piso)
    if (pronto !== undefined) return pronto
    const doPiso = mapaDoPiso(map, piso)
    const { inConcealZone } = faseDasZonasOcultas({ map: doPiso, revealedToPlayer: () => false })
    const salas = secretRoomsOf(doPiso)
      .filter((r) => !abertas.has(r.id) && r.points.length >= 3)
      .map((r) => r.points)
    const novo = (p: RegionPoint): boolean => inConcealZone(p) || salas.some((anel) => pointInRing(p, anel))
    porPiso.set(piso, novo)
    return novo
  }
}

/** Com o pincel de revelar: o barranco sem o que mora na zona, guardado, porque as malhas guardam conta por ele. */
const barrancosDaPintada = new WeakMap<BarrancoDoMapa, { readonly zonas: MapData['concealZones']; readonly grid: number; readonly pronto: BarrancoDoMapa }>()

function barrancoForaDaPintada({ concealZones: zonas, grid }: MapData, barranco: BarrancoDoMapa, naZona: (p: RegionPoint) => boolean): BarrancoDoMapa {
  const guardado = barrancosDaPintada.get(barranco)
  if (guardado?.zonas === zonas && guardado.grid === grid) return guardado.pronto
  const pronto = barrancoSemOQueMora(barranco, grid, () => naZona)
  barrancosDaPintada.set(barranco, { zonas, grid, pronto })
  return pronto
}

/**
 * O QUE SEGURA O PASSO COMO ESTÁ NA TELA DELA (31/12/2026): a água, o barranco e os abismos que passam por um lugar fechado, ou acabam
 * nele, na mesma forma que o recorte manda (`formaNoLugar.ts`). `fechadas`: as salas secretas que ela não abriu. Os abismos saem rentes
 * às paredes de `map`, então as da zona já têm de ter saído. Nenhum lugar fechado: o mesmo mapa.
 */
function comAsFormasDela(map: MapData, piso: number, fechadas: (doPiso: MapData) => readonly Region[], zonaAberta?: (id: string) => boolean): MapData {
  if (map.aguas === undefined && map.barranco === undefined && map.abismos === undefined && map.abismoPintado === undefined) return map
  if (activeConcealZones(map).length === 0 && secretRoomsOf(map).length === 0) return map
  const doPiso = mapaDoPiso(map, piso)
  const { zonas, naZona, secretas } = lugaresDoPiso(doPiso, fechadas(doPiso), zonaAberta)
  const semAZona = zonas !== null ? zonas.doPasso(map) : map.barranco === undefined ? map : { ...map, barranco: barrancoForaDaPintada(map, map.barranco, naZona) }
  return secretas.doPasso(semAZona)
}

/** As paredes de cada piso sem a zona, guardadas pela lista do mapa: a ficha andando não a muda, e o passo é julgado muitas vezes. */
const paredesDoPasso = new WeakMap<Wall[], { zonas: MapData['concealZones']; porSalas: WeakMap<MapData['regions'], Map<number, ParedesSemAZona['para']>> }>()

const paredesDaCamada = cortesPorLista<Wall>()

/**
 * CAMADA ESCONDIDA (28/12/2026): o mapa sem as paredes e as portas da camada que os jogadores não veem, que a tela dela não mostra e
 * que o olhar dela atravessa: na tela ali é chão, e o passo, a bala e a chegada passam. A do mapa de antes das camadas novas segura,
 * porque a vista dela também para ali. Nada saiu: o mesmo mapa; saiu, a mesma lista de sempre (a ficha andando não a muda).
 */
export function semParedesDaCamadaEscondida(map: MapData): MapData {
  if (map.versaoDasCamadas !== 2) return map
  const dela = comCamadaApagadaOcultaDoJogador(map)
  const chave = JSON.stringify([dela.ocultasDoJogador ?? dela.hiddenLayers, dela.modeloCamadas ?? null])
  const walls = paredesDaCamada(map.walls, chave, (paredes) => {
    const camadas = contextoDeCamadas(dela)
    const ficam = paredes.filter((w) => camadas.jogadorVeItem('parede', w))
    return ficam.length === paredes.length ? paredes : ficam
  })
  // CIDADE (P30): a casa leve é da camada dos telhados. Escondida dela, nenhuma segura.
  const semCidade = map.cidade !== undefined && !contextoDeCamadas(dela).jogadorVe('telhados')
  if (semCidade) return { ...map, walls: paredesSemPortoes(walls, map.cidade), cidade: undefined }
  return walls === map.walls ? map : { ...map, walls }
}

/** CIDADE (P30): sem as casas que moram na zona oculta do térreo, a mesma conta do recorte (`cidadeEscondida.ts`). */
function cidadeForaDaZona(map: MapData, piso: number): MapData['cidade'] {
  if (map.cidade === undefined || piso !== 0) return map.cidade
  const zonas = faseDasZonasOcultas({ map: mapaDoPiso(map, piso), revealedToPlayer: () => false })
  if (zonas.zones.length === 0) return map.cidade
  return cidadeSemOQueMora(map.cidade, `zona:${chaveDasZonas(zonas.playerConcealZones)}`, reguaDaZona(zonas).mora, zonas.inConcealZone, { borda: bordaDoMapa(map), zona: true, pintada: reguaDaZona(zonas).pintada })
}

/** CIDADE (P30): sem as casas da sala secreta que continua fechada para `quem`. */
function semAsCasasDaSecreta(map: MapData, piso: number, { olhos, descobertas }: QuemVe): MapData {
  if (map.cidade === undefined || piso !== 0 || secretRoomsOf(map).length === 0) return map
  const doPiso = mapaDoPiso(map, piso)
  const abertas = new Set(salasSecretasPara(doPiso, olhos, descobertas).abertas.map((sala) => sala.id))
  const cidade = cidadeSemAsDaSecreta(map.cidade, secretRoomsOf(doPiso).filter((sala) => !abertas.has(sala.id)), bordaDoMapa(map))
  return cidade === map.cidade ? map : { ...map, walls: paredesSemPortoes(map.walls, map.cidade, cidade), cidade }
}

/**
 * CAVERNA E RELEVO (29/12/2026): a rocha que segura quem joga é a que a tela dela desenha, com a camada, a zona oculta e a sala secreta na
 * mesma ordem do recorte. `fichas`: as dela, porque o túnel em que uma delas pisa continua aberto. Só o andar em que se anda volta.
 */
function comACavernaDela(map: MapData, piso: number, fichas: readonly LugarNoPiso[], fechadas: (doPiso: MapData) => readonly Region[], zonaAberta: (id: string) => boolean = () => false): MapData {
  if (map.cavernas === undefined && map.alturas === undefined) return map
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  if (!camadas.jogadorVe('terreno')) return { ...map, cavernas: undefined, alturas: undefined }
  const doPiso = mapaDoPiso(map, piso)
  if (doPiso.cavernas === undefined && doPiso.alturas === undefined) return map
  const zonas = faseDasZonasOcultas({ map: doPiso, revealedToPlayer: zonaAberta })
  const chave = chaveDasZonas(zonas.playerConcealZones)
  const semAZona = zonas.zones.length === 0 ? doPiso.cavernas : cavernasSemAZona(doPiso, { chave, escondido: zonas.inConcealZone, noAnel: reguaDaZona(zonas).noAnel }, fichas.filter((t) => pisoDe(t) === piso))
  const secretas = fechadas(doPiso)
  const cavernas = cavernasSemASecreta({ ...doPiso, cavernas: semAZona }, secretas)
  const semOQueMoraNaZona = (): MapData => {
    const { aguaMora } = reguaDaZona(zonas)
    return { ...doPiso, alturas: alturasSemAZona(doPiso, chave, zonas.inConcealZone, (agua) => aguaMora(agua, doPiso.grid), reguaDaZona(zonas).forma(doPiso.grid)) }
  }
  const alturas = alturasSemASecreta(zonas.zones.length === 0 ? doPiso : semOQueMoraNaZona(), secretas, camadas.jogadorVe('chao'))
  return cavernas === doPiso.cavernas && cavernas?.length === map.cavernas?.length && alturas === doPiso.alturas && alturas?.length === map.alturas?.length ? map : { ...map, cavernas, alturas }
}

/**
 * PAREDE, PORTA, JANELA E GRADE (27/12/2026): o mapa do `piso` com as paredes que a camada escondida e a zona oculta deixam na tela de
 * quem joga, cortadas pela mesma conta do recorte (`paredesForaDaZona.ts`). O que some lá não segura aqui; o que só passa pela zona
 * está lá inteiro, e segura. Com zona, só as do piso voltam: quem chama anda num piso só. Nada saiu: o mesmo mapa. `olhos`: as fichas
 * de quem anda, porque o fim da Sala cortada não segura quem está dentro dela.
 */
export function semParedesDaZona(mapaInteiro: MapData, piso: number, olhos: readonly RegionPoint[]): MapData {
  const map = semParedesDaCamadaEscondida(mapaInteiro)
  if (activeConcealZones(map).length === 0) return map
  let guardado = paredesDoPasso.get(map.walls)
  if (guardado === undefined || guardado.zonas !== map.concealZones) {
    guardado = { zonas: map.concealZones, porSalas: new WeakMap() }
    paredesDoPasso.set(map.walls, guardado)
  }
  const porPiso = guardado.porSalas.get(map.regions) ?? new Map<number, ParedesSemAZona['para']>()
  guardado.porSalas.set(map.regions, porPiso)
  let para = porPiso.get(piso)
  if (para === undefined) {
    const doPiso = mapaDoPiso(comParedesDaImagem(map), piso)
    const cortadas = paredesSemAZona(doPiso, faseDasZonasOcultas({ map: doPiso, revealedToPlayer: () => false }))
    para = (deQuem) => {
      const paredes = cortadas.para(deQuem)
      return paredes === doPiso.walls ? map.walls : paredes
    }
    porPiso.set(piso, para)
  }
  const walls = para(olhos)
  // O pedido passa por aqui mais de uma vez (a sessão e o passo): o que já foi cortado volta igual.
  if (walls !== map.walls && !paredesDoPasso.has(walls)) paredesDoPasso.set(walls, { zonas: map.concealZones, porSalas: new WeakMap([[map.regions, new Map([[piso, () => walls]])]]) })
  const cidade = cidadeForaDaZona(map, piso)
  if (cidade !== map.cidade) return { ...map, walls, cidade }
  return walls === map.walls ? map : { ...map, walls }
}

/**
 * O mesmo para uma jogadora só: a zona que o mestre abriu a ela ("Revelar para…") não esconde nada na tela dela, e as paredes de lá
 * seguram. É o mapa das perguntas do mestre que não são um passo: o item que ela solta, o que a mão dela alcança, onde ela desce e
 * onde ela chega. A resposta "tem uma parede" onde ela vê chão contaria a sala. `fichas`: as dela neste mapa, no lugar em que ficam.
 */
export function semParedesDaZonaPara(map: MapData, piso: number, playerId: string, secretReveals: ReadonlyMap<string, ReadonlySet<string>>, fichas: readonly LugarNoPiso[]): MapData {
  const semAsAbertas = semAsZonasAbertasA(map, playerId, secretReveals)
  return comAsFormasDela(semParedesDaZona(comACavernaDela(semAsAbertas, piso, fichas, secretRoomsOf), piso, fichas.filter((t) => pisoDe(t) === piso)), piso, secretRoomsOf)
}

/**
 * A PAREDE BEM EMBAIXO DELA (27/12/2026): o mestre revelou a zona e a ficha ficou com o centro em cima da linha, de onde todo passo,
 * para qualquer lado, cruza a parede. Essa não a segura na saída. Só a linha exata: é a mesma conta que nunca deixa um passo ACABAR
 * em cima de uma parede (`wallContact`), e com folga ela encostaria em qualquer parede e a atravessaria no passo seguinte.
 */
export function semAParedeSobEla<T extends Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>>(paredes: T[], ela: RegionPoint): T[] {
  const embaixo = (w: T): boolean => segmentsIntersect(ela, ela, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })
  return paredes.some(embaixo) ? paredes.filter((w) => !embaixo(w)) : paredes
}

const semAMarcaDasAbertas = cortesPorLista<Region>()

/**
 * SALA SECRETA QUE JÁ ABRIU (28/12/2026): o mapa em que ela é uma sala como as outras para `quem`, no `piso`. O que há lá dentro está
 * na tela dela, e segura o passo como em qualquer lugar. Quem pergunta pelo mapa pronto não precisa saber das descobertas dela.
 * Nenhuma aberta: o mesmo mapa.
 */
export function comAsSecretasAbertas(map: MapData, piso: number, { olhos, descobertas }: QuemVe): MapData {
  if (secretRoomsOf(map).length === 0) return map
  const abertas = new Set(salasSecretasPara(mapaDoPiso(map, piso), olhos, descobertas).abertas.map((sala) => sala.id))
  if (abertas.size === 0) return map
  return { ...map, regions: semAMarcaDasAbertas(map.regions, [...abertas].sort().join(), (salas) => salas.map((r) => (abertas.has(r.id) ? withoutSecretMark(r) : r))) }
}

const chaoAteABorda = cortesPorLista<MapData['floor'][number]>()

/**
 * O abismo e o vão da plataforma até a borda, que `mapaAteABorda` deixa inteiros: é para a `ficha` que está do lado de fora. O que a
 * tem dentro não a segura, como em todo passo: cortado, ele deixaria de a ter.
 */
function buracosAteABorda(map: MapData, borda: BordaDoMapa, ficha: RegionPoint): MapData {
  const todos = abismosDoMapa(map)
  if (todos === undefined && map.plataformas === undefined) return map
  const abismos = todos?.flatMap((abismo): Abismo[] => {
    if (pontoNoAbismo(abismo, ficha)) return []
    const pontos = anelNaBorda(borda, abismo.pontos)
    if (pontos === abismo.pontos) return [abismo]
    return pontos.length === 0 ? [] : [{ ...abismo, pontos, ilhas: abismo.ilhas?.map((ilha) => anelNaBorda(borda, ilha)).filter((ilha) => ilha.length > 0) }]
  })
  const plataformas = map.plataformas?.flatMap((p) => {
    const [x, y] = [Math.max(0, p.x), Math.max(0, p.y)]
    const [largura, altura] = [Math.min(borda.largura, p.x + p.largura) - x, Math.min(borda.altura, p.y + p.altura) - y]
    return pontoNaPlataforma(p, ficha) || largura <= 0 || altura <= 0 ? [] : [{ ...p, x, y, largura, altura }]
  })
  return { ...map, abismos, abismoPintado: undefined, plataformas }
}

/**
 * O MAPA ACABA NA BORDA (29/12/2026), o lado do passo. O Chão inteiro do lado de fora não limita quem anda no mapa: no recorte ele não
 * existe. E para a ficha que ficou além da borda, nada de lá a segura: ela não vê o que seria, e só tem de voltar.
 */
function semOQueEstaAlem(map: MapData, ficha: Pick<Token, 'x' | 'y'>): MapData {
  const borda = bordaDoMapa(map)
  if (!dentroDaBorda(borda, ficha)) return buracosAteABorda(mapaAteABorda(map, new Set(map.tokens.map((t) => t.id))), borda, ficha)
  const floor = chaoAteABorda(map.floor, `borda:${borda.largura}x${borda.altura}`, (chao) => chaoNaBorda(chao, borda))
  return floor === map.floor ? map : { ...map, floor }
}

/**
 * O MAPA EM QUE QUEM JOGA ANDA, para a `ficha` (a dela, a levada ou o veículo): sem o relevo e as paredes que o recorte nunca entrega,
 * sem a parede bem embaixo dela, e com a sala secreta que já abriu como sala comum. É a porta única do passo, a pé e no veículo.
 * As abertas vêm por último: o barranco e a zona guardam a conta pela lista de salas. Nada saiu nem abriu: o mesmo mapa.
 * O que está além da borda sai antes de tudo (`semOQueEstaAlem`), e o portão secreto da muralha, antes dela.
 */
export function mapaDoPasso(doMestre: MapData, ficha: Pick<Token, 'x' | 'y' | 'piso'>, quem: QuemVe): MapData {
  const semOEscondido = semOQueElaNaoVe(doMestre, ficha, quem)
  const walls = semAParedeSobEla(semOEscondido.walls, ficha)
  return comAsSecretasAbertas(walls === semOEscondido.walls ? semOEscondido : { ...semOEscondido, walls }, pisoDe(ficha), quem)
}

/** O mesmo mapa para o que voa e vai pousar: aqui a parede bem embaixo dele conta, porque é em cima dela que ele ficaria. */
export const mapaDoPouso = (doMestre: MapData, veiculo: Pick<Token, 'x' | 'y' | 'piso'>, quem: QuemVe): MapData => comAsSecretasAbertas(semOQueElaNaoVe(doMestre, veiculo, quem), pisoDe(veiculo), quem)

function semOQueElaNaoVe(doMestre: MapData, ficha: Pick<Token, 'x' | 'y' | 'piso'>, quem: QuemVe): MapData {
  const map = semOQueEstaAlem(semPortoesSecretos(doMestre), ficha)
  const piso = pisoDe(ficha)
  const fechadas = (doPiso: MapData): readonly Region[] => {
    const abertas = new Set(salasSecretasPara(doPiso, quem.olhos, quem.descobertas).abertas.map((sala) => sala.id))
    return secretRoomsOf(doPiso).filter((sala) => !abertas.has(sala.id))
  }
  // O mar e as pontes entram aqui, e não em cada porta: o passo e o pouso respondem com a água da tela dela.
  const comARocha = comOMarDela(comACavernaDela(map, piso, quem.dela ?? quem.olhos, fechadas, quem.zonaAberta), piso, fechadas, contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map)), quem.zonaAberta)
  return comAsFormasDela(semParedesDaZona(semAsCasasDaSecreta(semORelevoEscondido(comARocha, piso, quem), piso, quem), piso, [ficha, ...(quem.dela ?? quem.olhos).filter((t) => pisoDe(t) === piso)]), piso, fechadas, quem.zonaAberta)
}

/**
 * BARRANCO E VÃO DA PLATAFORMA (27/12/2026), o par do abismo acima: o mapa em que quem joga anda no `piso`, sem os que o
 * recorte nunca entrega. São os da camada que ela não vê (o barranco mora em Terreno, a plataforma em Chão) e a plataforma com o
 * meio na zona oculta ativa ou na sala secreta do piso; o barranco delas é de `comAsFormasDela`. A sala secreta que já abriu
 * para `quem` está na tela dele, e o que há nela segura. Nada saiu: o mesmo mapa.
 */
function semORelevoEscondido(map: MapData, piso: number, quem: QuemVe): MapData {
  const { barranco, plataformas } = map
  if (barranco === undefined && plataformas === undefined) return map
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const temEsconderijo = playerHiddenRings(map).length > 0
  const abertas = temEsconderijo ? new Set(salasSecretasPara(mapaDoPiso(map, piso), quem.olhos, quem.descobertas).abertas.map((sala) => sala.id)) : NENHUMA
  const lugarEscondido = lugarEscondidoNoPiso(map, abertas)
  const doPasso = camadas.jogadorVe('terreno') ? barranco : undefined
  const ficam = !camadas.jogadorVe('chao')
    ? undefined
    : temEsconderijo
      ? plataformas?.filter((p) => !lugarEscondido(piso)({ x: p.x + p.largura / 2, y: p.y + p.altura / 2 }))
      : plataformas
  if (doPasso === barranco && ficam?.length === plataformas?.length) return map
  return { ...map, barranco: doPasso, plataformas: ficam }
}

/**
 * ÁGUA QUE BARRA A PASSAGEM (`lib/agua/regra.ts`), no molde do objeto acima: a
 * água que o host NÃO pode usar para segurar o passo do jogador,
 * porque o recorte (`aguasParaJogador`) nunca o entrega e a recusa "A água barra
 * a passagem" contaria que ela existe:
 * - a água toda, com a camada Chão escondida dos jogadores ou apagada a 0% (a
 *   água mora em Chão: sem ela, nenhuma sai);
 * - a água toda que MORA numa sala secreta ou numa zona oculta ativa, na regra única do recorte (`formaNoLugar.ts`); a que só
 *   passa por elas está inteira na tela dele e barra também lá dentro, e a que acaba nelas barra até onde a tela a mostra: quem
 *   anda recebe o mapa já com ela cortada (`mapaDoPasso`).
 * A secreta fica com `aguaQueBarra`. O teto fica de fora, como no objeto: a água
 * sob o teto fechado barra, e a recusa dela é a da parede que ele não vê
 * (`TokenMoveOptions.aguaAVista`). As contas do mapa são feitas uma vez.
 */
export function aguaEscondidaDosJogadores(map: MapData): (agua: Agua) => boolean {
  if (!contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map)).jogadorVe('chao')) return () => true
  const naZona = activeConcealZones(map).length === 0 ? null : aguaMoraNaZona(map)
  if (naZona === null && secretRoomsOf(map).length === 0) return () => false
  const lugares = lugaresPorPiso(map)
  const lembradas = new Map<string, boolean>()
  return (agua) => {
    const ja = lembradas.get(agua.id)
    if (ja !== undefined) return ja
    const agora = naZona?.(agua) === true || lugares(pisoDe(agua)).secretas.agua(agua) === null
    lembradas.set(agua.id, agora)
    return agora
  }
}

/** O mapa com as Salas da tela dela: as que a zona oculta deixa, menos as zonas abertas só a ela. Sem zona ativa: o mesmo mapa. */
export function comAsSalasDela(map: MapData, zonaAberta: (zonaId: string) => boolean = () => false): MapData {
  if (activeConcealZones(map).length === 0) return map
  const regions = salasSemAZona(map.regions, faseDasZonasOcultas({ map, revealedToPlayer: zonaAberta }))
  return regions === map.regions ? map : { ...map, regions }
}

/**
 * Os tetos que estão na tela dela, abertos ou fechados: a mesma escolha do recorte (`roofCandidates`, em
 * `faseDasParedesTetosEVisao.ts`). Ficam de fora a Sala oculta, a secreta fechada, o que mora numa delas e a da camada que ela
 * não vê. `dela` já vem de `comAsSalasDela`.
 */
function tetosNaTela(dela: MapData, { olhos, descobertas }: QuemVe): RegionPoint[][] {
  const deTeto = roofRoomsOf(dela.regions).filter((r) => isUsablePolygon(r.points))
  if (deTeto.length === 0) return []
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(dela))
  const { fechadas } = salasSecretasPara(dela, olhos, descobertas)
  const idsFechadas = new Set(fechadas.map((sala) => sala.id))
  const somem = new Set(dela.regions.filter((r) => r.hidden === true || idsFechadas.has(r.id)).flatMap((r) => [...subtreeIds(dela.regions, r.id)]))
  const aneis = fechadas.map((sala) => sala.points).filter((anel) => anel.length >= 3)
  /** Desenhada antes da secreta, a de dentro não tem o vínculo dela. */
  const dentroDeFechada = (r: Region): boolean => aneis.length > 0 && interiorSamples(r.points, r.points).every((p) => aneis.some((anel) => pointInRing(p, anel)))
  return deTeto.filter((r) => !somem.has(r.id) && camadas.jogadorVeItem('regiao', r) && camadas.jogadorVeItem('telhado', r) && !dentroDeFechada(r)).map((r) => r.points)
}

/**
 * Áreas onde nada passa de um jogador a outro (sinal, laser, rota): as salas com teto da tela de quem RECEBE, inteiras, e a
 * sala secreta ABERTA na tela de quem aponta e FECHADA para quem recebe. A fechada para os dois não entra, nem a zona oculta
 * (0.6.39) e o que mora nela: para eles o lugar é chão comum. A regra: com e sem o segredo, a tela é igual.
 */
export function aneisQueNaoPassam(map: MapData, deQuem: QuemVe, paraQuem: QuemVe): RegionPoint[][] {
  const fechadas = new Set(salasSecretasPara(map, paraQuem.olhos, paraQuem.descobertas).fechadas.map((sala) => sala.id))
  return [
    ...tetosNaTela(comAsSalasDela(map, paraQuem.zonaAberta), paraQuem),
    ...salasSecretasPara(comAsSalasDela(map, deQuem.zonaAberta), deQuem.olhos, deQuem.descobertas).abertas.filter((sala) => fechadas.has(sala.id)).map((sala) => sala.points),
  ]
}

/**
 * O veto das SOMAS à memória de um jogador (caça de 12/11/2026, N3): a planta
 * revelada (`markAll`), a memória da ficha que é olho dele, o "Dar o que o
 * grupo viu", o mapa de papel. Salas com teto, como em `aneisQueNaoPassam`
 * (o teto abre andando para dentro, e só para quem andou), e as salas secretas
 * que já ABRIRAM para ele (uma ficha `olhos` estritamente dentro, ou
 * `descobertas`): o que vem de outra memória ou da planta não pode lembrá-lo de
 * um interior que ele nunca viu. A sala secreta FECHADA não entra: lá a memória
 * é chão vazio e o recorte responde "não explorado" (sem ela o lugar virava um
 * buraco preto com o formato dela). A zona oculta e as Salas que moram nela também não,
 * pelo mesmo motivo (0.6.39): lá a memória é o chão comum que o recorte mostra.
 * O lugar da que abre é apagado pelo chamador no recorte em que ela abre.
 */
export function memoryVetoRings(map: MapData, olhos: readonly Token[], descobertas?: ReadonlySet<string>, zonaAberta?: (zonaId: string) => boolean): RegionPoint[][] {
  const dela = comAsSalasDela(map, zonaAberta)
  return [...tetosNaTela(dela, { olhos, descobertas }), ...salasSecretasPara(dela, olhos, descobertas).abertas.map((sala) => sala.points)]
}

/** O que o passo de quem joga não pode contar, junto. A ponte é um objeto. */
export interface EscondidosDosJogadores {
  objeto: (prop: Prop) => boolean
  ponte: (prop: Prop) => boolean
  carimbo: (carimbo: Carimbo) => boolean
  abismo: (abismo: Abismo) => boolean
  agua: (agua: Agua) => boolean
  terreno: ReturnType<typeof terrenoDeQuemJoga>
}

/** As quatro contas acima de uma vez, para quem precisa de todas: o veículo que o jogador dirige e o "Descer" dele. */
export function escondidosDosJogadores(map: MapData): EscondidosDosJogadores {
  const objeto = objetoEscondidoDosJogadores(map)
  return { objeto, ponte: objeto, carimbo: carimboEscondidoDosJogadores(map), abismo: abismoEscondidoDosJogadores(map), agua: aguaEscondidaDosJogadores(map), terreno: terrenoDeQuemJoga(map) }
}

/**
 * O QUE HÁ EMBAIXO DO QUE VOA, para quem joga (30/12/2026): os telhados da tela dela e o que não conta. `map`: já sem as paredes que ela não vê
 * e com a sala secreta que abriu como sala comum (`pousoDela.ts`, ou o chão de quem chega).
 */
export function embaixoParaQuemJoga(map: MapData, piso: number): { escondidos: EscondidosDosJogadores; telhados: RegionPoint[][] } {
  const doPiso = mapaDoPiso(map, piso)
  const dela = comAsSalasDela(doPiso)
  return { escondidos: escondidosDosJogadores(doPiso), telhados: tetosNaTela(dela, { olhos: [] }) }
}

/**
 * OPACIDADE 0 = O JOGADOR NÃO VÊ (revisão da fatia 6, decisão do
 * orquestrador): camada a 0% com o olho dos jogadores ligado mandava
 * `{ id, alfa: 0 }` e TODOS os itens dela no pacote — invisíveis na tela,
 * mas inteiros no fio. Para o recorte, a camada apagada entra na lista das
 * escondidas dos jogadores: os itens são cortados, ela sai de
 * `camadasDoJogador` e das duas visões. O mapa do mestre não muda (é só a
 * cópia que o recorte lê); o slider avisa "0% some para todos".
 */
export function comCamadaApagadaOcultaDoJogador(map: MapData): MapData {
  const opacidades = map.opacidadeDasCamadas
  if (opacidades === undefined) return map
  const ocultas = map.ocultasDoJogador ?? map.hiddenLayers
  const apagadas = Object.entries(opacidades).flatMap(([id, alfa]) => (alfa === 0 && ehCamadaId(id) && !ocultas.includes(id) ? [id] : []))
  return apagadas.length === 0 ? map : { ...map, ocultasDoJogador: [...ocultas, ...apagadas] }
}

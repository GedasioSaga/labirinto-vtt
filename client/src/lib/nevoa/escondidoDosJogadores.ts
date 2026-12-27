/**
 * O QUE FICA ESCONDIDO DOS JOGADORES: a ficha, o objeto, o carimbo, o abismo e a água que a camada apagada, a zona oculta ou a sala secreta escondem.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { Abismo, Agua, BarrancoDoMapa, Carimbo, MapData, Prop, RegionPoint, Token } from '../../types/map'
import { abismoMoraEm } from '../abismo'
import { barrancoSemOQueMora } from '../barranco'
import { contextoDeCamadas } from '../camadas/consulta'
import { mapaDoPiso, pisoDe } from '../pisos'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { aguaMoraNaZona } from './moraNaZona'
import { activeConcealZones, playerHiddenRings, salasSecretasPara, secretRoomsOf, type QuemVe } from './salaSecreta'
import { propSamplePoints } from './amostras'
import { pointInRing } from '../floorContour'
import { moraEm } from '../agua/recorte'
import { curvaGuardada } from '../agua/forma'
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

/**
 * ABISMO (16/11/2026, `lib/abismo.ts`), no molde do carimbo acima: o abismo que
 * o host NÃO usa para segurar o passo do jogador, porque o recorte nunca o
 * entrega: todos, com a camada Terreno escondida dos jogadores; e o que MORA na
 * zona oculta ativa ou na sala secreta do piso dele (`abismoMoraEm`, a régua do
 * recorte, com o pincel de revelar). Pedir a boca inteira lá dentro deixava a
 * ponta de fora segurar o passo onde a tela só mostra chão (27/12/2026). O que
 * só passa por elas está inteiro na tela, e segura lá dentro como em volta.
 */
export function abismoEscondidoDosJogadores(map: MapData): (abismo: Abismo) => boolean {
  if (!contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map)).jogadorVe('terreno')) return () => true
  if (playerHiddenRings(map).length === 0) return () => false
  const lugarEscondido = lugarEscondidoNoPiso(map)
  return (abismo) => abismoMoraEm(abismo, map.grid, lugarEscondido(pisoDe(abismo)))
}

/**
 * O ponto cai na zona oculta ativa (com o pincel de revelar) ou na sala secreta daquele piso, menos as `abertas`. A conta de cada
 * piso só é montada se alguém perguntar.
 */
function lugarEscondidoNoPiso(map: MapData, abertas: ReadonlySet<string> = NENHUMA): (piso: number) => (p: RegionPoint) => boolean {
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

/** O barranco sem o que mora em lugar escondido, guardado por quais salas já abriram: a ficha andando não muda nenhuma das listas, e as malhas guardam conta por ele. */
const barrancosDoPasso = new WeakMap<BarrancoDoMapa, { zonas: MapData['concealZones']; salas: MapData['regions']; grid: number; porAbertas: Map<string, BarrancoDoMapa> }>()

function barrancoDoPasso(map: MapData, barranco: BarrancoDoMapa, abertas: ReadonlySet<string>, lugarEscondido: ReturnType<typeof lugarEscondidoNoPiso>): BarrancoDoMapa {
  let guardado = barrancosDoPasso.get(barranco)
  if (guardado === undefined || guardado.zonas !== map.concealZones || guardado.salas !== map.regions || guardado.grid !== map.grid) {
    guardado = { zonas: map.concealZones, salas: map.regions, grid: map.grid, porAbertas: new Map() }
    barrancosDoPasso.set(barranco, guardado)
  }
  const chave = [...abertas].sort().join()
  const pronto = guardado.porAbertas.get(chave) ?? barrancoSemOQueMora(barranco, map.grid, lugarEscondido)
  guardado.porAbertas.set(chave, pronto)
  return pronto
}

/**
 * BARRANCO E VÃO DA PLATAFORMA (27/12/2026), o par do abismo acima: o mapa em que quem joga anda no `piso`, sem os que o
 * recorte nunca entrega. São os da camada que ela não vê (o barranco mora em Terreno, a plataforma em Chão) e os que MORAM na zona oculta
 * ativa ou na sala secreta do piso: o barranco pela régua do recorte dele, a plataforma pelo meio. O que só passa por elas
 * segura lá dentro como em volta. A sala secreta que já abriu para `quem` está na tela dele, e o que há nela segura. Nada
 * saiu: o mesmo mapa.
 */
export function semORelevoEscondido(map: MapData, piso: number, quem: QuemVe): MapData {
  const { barranco, plataformas } = map
  if (barranco === undefined && plataformas === undefined) return map
  const camadas = contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map))
  const temEsconderijo = playerHiddenRings(map).length > 0
  const abertas = temEsconderijo ? new Set(salasSecretasPara(mapaDoPiso(map, piso), quem.olhos, quem.descobertas).abertas.map((sala) => sala.id)) : NENHUMA
  const lugarEscondido = lugarEscondidoNoPiso(map, abertas)
  const doPasso = barranco === undefined || !camadas.jogadorVe('terreno') ? undefined : temEsconderijo ? barrancoDoPasso(map, barranco, abertas, lugarEscondido) : barranco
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
 * - a água toda que MORA numa sala secreta (a maioria da curva lá, `moraEm`); a
 *   que só passa por ela sai inteira (a sala fechada é chão aberto para ele) e
 *   barra também lá dentro;
 * - a água toda que mora numa zona oculta ativa (`aguaMoraNaZona`, a régua do recorte); a que só passa por ela está
 *   inteira na tela dele, e segura lá dentro como em volta (27/12/2026).
 * A secreta fica com `aguaQueBarra`. O teto fica de fora, como no objeto: a água
 * sob o teto fechado barra, e a recusa dela é a da parede que ele não vê
 * (`TokenMoveOptions.aguaAVista`). As contas do mapa são feitas uma vez.
 */
export function aguaEscondidaDosJogadores(map: MapData): (agua: Agua) => boolean {
  if (!contextoDeCamadas(comCamadaApagadaOcultaDoJogador(map)).jogadorVe('chao')) return () => true
  const naZona = activeConcealZones(map).length === 0 ? null : aguaMoraNaZona(map)
  const salas = secretRoomsOf(map)
    .map((r) => r.points)
    .filter((anel) => anel.length >= 3)
  const naSala = (p: RegionPoint): boolean => salas.some((anel) => pointInRing(p, anel))
  if (naZona === null && salas.length === 0) return () => false
  const lembradas = new Map<string, boolean>()
  return (agua) => {
    const ja = lembradas.get(agua.id)
    if (ja !== undefined) return ja
    const agora = naZona?.(agua) === true || (salas.length > 0 && moraEm(curvaGuardada(agua, map.grid), naSala))
    lembradas.set(agua.id, agora)
    return agora
  }
}

/** O que o passo de quem joga não pode contar, junto. A ponte é um objeto. */
export interface EscondidosDosJogadores {
  objeto: (prop: Prop) => boolean
  ponte: (prop: Prop) => boolean
  carimbo: (carimbo: Carimbo) => boolean
  abismo: (abismo: Abismo) => boolean
  agua: (agua: Agua) => boolean
}

/** As quatro contas acima de uma vez, para quem precisa de todas: o veículo que o jogador dirige e o "Descer" dele. */
export function escondidosDosJogadores(map: MapData): EscondidosDosJogadores {
  const objeto = objetoEscondidoDosJogadores(map)
  return { objeto, ponte: objeto, carimbo: carimboEscondidoDosJogadores(map), abismo: abismoEscondidoDosJogadores(map), agua: aguaEscondidaDosJogadores(map) }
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

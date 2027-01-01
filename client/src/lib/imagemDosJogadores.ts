/**
 * O SEGREDO QUE A IMAGEM DOS JOGADORES NÃO CONTA (23/12/2026): as peças que "Exportar imagem" e a miniatura da cena
 * (`mapImageExport.ts`) tiram do mapa quando a imagem não é do mestre. A imagem exportada mostrava a porta secreta como
 * porta, a sala da zona oculta com o nome e a parede que faltava bem onde a sala secreta encosta.
 *
 * As contas são as do recorte do jogador (`lib/nevoa/`), não cópias: a zona oculta é chão, a porta secreta é parede
 * emendada nas vizinhas, e o lado da sala secreta tem a cara da sala em que encosta. Só a névoa e a visão ficam de fora:
 * a imagem mostra a cena inteira.
 */
import type { MapData, Region, RegionPoint, Token, Wall } from '../types/map'
import { pinoComoElaLe, type LeitorDoPreludio } from '../regras/reveladoNoPino'
import { bordaDoMapa } from '../regras/bordaDoMapa'
import { gasOndePassa } from '../regras/gas'
import { gasSugado } from '../regras/ralo'
import { abismosParaJogador } from './abismo'
import { centroDoTirado } from '../regras/bordas/semMato'
import { abismosDoMapa } from './abismoPintado'
import { aguaEscondidaDosJogadores } from './nevoa/escondidoDosJogadores'
import { barrancoParaJogador } from './barranco'
import { contextoDeCamadas } from './camadas/consulta'
import { pinosDosDesafios } from './desafios'
import { chegaAsFichas } from '../regras/pinos/quemVe'
import { salasFechadasPara } from './nevoa/escondidoDela'
import { faseDasZonasOcultas } from './nevoa/faseDasZonasOcultas'
import { paredesComoElaConhece } from './nevoa/paredesDaPortaSecreta'
import { comAsAparadas } from './nevoa/soltaNaSecreta'
import { wallWithPlayerDoor, withoutLock } from './nevoa/pecasParaJogador'
import { estacoesParaJogador } from './nevoa/estacoesParaJogador'
import { trilhosSemOSegredo } from './nevoa/trilhosParaJogador'
import { mapaSemOQueMoraNaZona } from './nevoa/zonaComoChao'
import { cavernasSemASecreta, cavernasSemAZona } from './nevoa/cavernaEscondida'
import { alturasSemASecreta, alturasSemAZona } from './nevoa/relevoEscondido'
import { cidadeSemOQueMora, moraPelaMaioria } from './nevoa/cidadeEscondida'
import { chaveDosObjetos } from './nevoa/cortesDaZona'
import { caminhoMoraEm } from './penhasco'
import { isPinReadDistance } from './pins'
import { NESTING_TOLERANCE, pertoDoSegmento } from './roomNesting'
import { dentroDoAnel } from './faixasDoPoligono'
import { sumiuDoMapa } from '../documentos/recorte'
import { tokenAsSeenByPlayer } from './tokenPublicName'

const NENHUMA_FICHA: ReadonlySet<string> = new Set()
const SEMPRE = (): boolean => true
const NUNCA = (): boolean => false

type Lugar = (p: RegionPoint) => boolean

/**
 * O mapa com cada zona oculta feita de chão (`zonaComoChao.ts`): some o que mora nela, e o que só entra sai cortado na
 * borda. O pedaço que o pincel de revelar abriu fica. `naZona`: para o que se junta em formas depois (abismo, barranco,
 * plataforma), que esse corte não alcança.
 */
export function comAsZonasComoChao(map: MapData): { readonly map: MapData; readonly naZona: Lugar } {
  const zonas = faseDasZonasOcultas({ map, revealedToPlayer: NUNCA })
  // A zona é anotação do mestre: nem o contorno dela sai.
  if (zonas.zones.length === 0) return { map: { ...map, concealZones: [] }, naZona: NUNCA }
  const cortado = mapaSemOQueMoraNaZona({ map, mapaInteiro: map, remembered: undefined, zonas, fichasQueFicam: NENHUMA_FICHA, delaMesma: NENHUMA_FICHA }).map
  return { map: { ...cortado, concealZones: [] }, naZona: zonas.inConcealZone }
}

export interface ParedesDaImagem {
  readonly walls: Wall[]
  /** As que saíram sem deixar parede no lugar: o balde que enche a área fechada por elas a desenharia. */
  readonly tiradas: readonly Wall[]
}

/** As paredes como o jogador as conhece: a porta secreta e o lado da sala secreta viram parede lisa, e o de dentro some. */
export function paredesDaImagem(map: MapData, salas: ReturnType<typeof salasFechadasPara>): ParedesDaImagem {
  const walls = comAsAparadas(paredesComoElaConhece(map.walls, salas.secretRoomIds, salas.playerRegions).filter((w) => !salas.daSalaSecreta(w)), salas.soltas)
    // O cadeado e o "abre com" são do mestre: a trancada chega ao jogador como porta fechada comum.
    .map((w) => (w.door === null ? w : wallWithPlayerDoor({ ...w, door: withoutLock(w.door) })))
  const temParedeNoLugar = (w: Wall): boolean =>
    walls.some((o) =>
      [
        { x: w.x1, y: w.y1 },
        { x: w.x2, y: w.y2 },
      ].every((p) => pertoDoSegmento(p, { x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }, NESTING_TOLERANCE)),
    )
  return { walls, tiradas: map.walls.filter((w) => salas.daSalaSecreta(w) && !temParedeNoLugar(w)) }
}

/**
 * O que se junta no chão: poça, gás, plataforma, abismo, barranco, penhasco e água. `cru`: a cena sem corte nenhum, de
 * onde vêm os ralos que sugam o gás (o ralo secreto também suga).
 */
export function chaoDaImagem(
  map: MapData,
  cru: MapData,
  piso: number,
  naZona: Lugar,
  naSalaSecreta: Lugar,
  fechadas: readonly Region[],
): Pick<MapData, 'pocas' | 'gas' | 'plataformas' | 'abismos' | 'abismoPintado' | 'barranco' | 'penhascos' | 'aguas' | 'trilhos' | 'estacoes' | 'estacoesVistas' | 'ladoDeFora' | 'cidade' | 'cavernas' | 'alturas' | 'semMato'> {
  const camadas = contextoDeCamadas(map)
  const [chao, terreno] = [camadas.jogadorVe('chao'), camadas.jogadorVe('terreno')]
  const mora: Lugar = (p) => naSalaSecreta(p) || naZona(p)
  const noAnel: Lugar = (p) => cru.concealZones.some((z) => !z.revealed && dentroDoAnel(p, z.points))
  const aguaEscondida = aguaEscondidaDosJogadores(map)
  const gas = map.gas === undefined || !chao ? undefined : gasSugado(map.gas, cru.props, cru.regions)
  const cidade = map.cidade === undefined || !camadas.jogadorVe('telhados') ? undefined : cidadeSemOQueMora(map.cidade, `imagem:${chaveDosObjetos(map.regions)}`, moraPelaMaioria(naSalaSecreta), naSalaSecreta, { borda: bordaDoMapa(map) })
  const gasesQueSaem = gas === undefined ? undefined : { ...gas, gases: gas.gases.filter((g) => g.secret !== true && g.desligado !== true) }
  return {
    pocas: chao ? map.pocas?.filter((p) => p.secret !== true && !naSalaSecreta(p)) : undefined,
    gas: gasesQueSaem === undefined ? undefined : gasOndePassa(gasesQueSaem, (centro) => !naSalaSecreta(centro)),
    plataformas: chao ? map.plataformas?.filter((p) => p.secret !== true && !mora({ x: p.x + p.largura / 2, y: p.y + p.altura / 2 })) : undefined,
    // Os contornados e os do pincel já juntos, como o jogador os recebe.
    abismos: terreno ? abismosParaJogador(abismosDoMapa(map), piso, map.grid, SEMPRE, NUNCA, mora) : undefined,
    abismoPintado: undefined,
    // O vão limpo num lugar escondido contaria que há algo ali.
    semMato: map.semMato?.filter((casa) => !mora(centroDoTirado(casa, map.grid))),
    barranco: terreno ? barrancoParaJogador(map.barranco, piso, map.grid, SEMPRE, NUNCA, mora) : undefined,
    penhascos: terreno ? map.penhascos?.filter((t) => !caminhoMoraEm(t, naSalaSecreta)) : undefined,
    trilhos: terreno && map.trilhos !== undefined ? trilhosSemOSegredo(map.trilhos, mora, map.grid) : undefined,
    estacoes: undefined,
    // Medidas na linha inteira: a cortada conta o lugar de outro jeito.
    estacoesVistas: terreno ? estacoesParaJogador(cru, { piso, conhece: SEMPRE, mora, escondido: mora }) : undefined,
    aguas: chao ? map.aguas?.filter((a) => a.secret !== true && (a.pontos.length === 0 || !aguaEscondida(a))) : undefined,
    // CIDADE (P30): as casas são da camada dos telhados, e os fundos, do terreno.
    cidade: cidade === undefined || terreno ? cidade : { ...cidade, quintal: [] },
    // CAVERNA: o que a zona oculta e a sala secreta tapam vira a pedra em volta, a mesma conta do recorte.
    cavernas: terreno && map.cavernas !== undefined ? cavernasSemASecreta({ ...map, cavernas: cavernasSemAZona(map, { chave: `imagem:${chaveDosObjetos(cru.concealZones)}`, escondido: naZona, noAnel }, []) }, fechadas) : undefined,
    // RELEVO: idem, o morro como se o escondido não estivesse nele.
    alturas: terreno ? alturasSemASecreta({ ...map, alturas: alturasSemAZona(map, `imagem:${chaveDosObjetos(cru.concealZones)}`, naZona, aguaEscondida) }, fechadas, chao) : undefined,
    // A areia pintada no mar do fundo conta como Chão (`lib/agua/areiaDoFundo.ts`).
    ladoDeFora: chao || map.ladoDeFora === undefined ? map.ladoDeFora : { ...map.ladoDeFora, areia: undefined },
  }
}

/** A ficha sem o que é do mestre: o nome que os jogadores não leem, o olhar do guarda, a ronda e a rotina. */
function fichaDaImagem(token: Token): Token {
  const { vigia: _vigia, patrulha: _patrulha, rotina: _rotina, vida: _vida, ...ficha } = tokenAsSeenByPlayer(token, false)
  return ficha
}

/** A área sem o que é do mestre e o mapa desenha: o custo do terreno, quem manda nela, "Ver através das paredes" e o nome que ele escondeu. */
function salaDaImagem(comCusto: Region): Region {
  // O custo do terreno sai de toda área: é ele que desenha os triângulos do "Terreno difícil".
  const { custoDeAndar: _custo, ...semCusto } = comCusto
  const region = comCusto.custoDeAndar === undefined ? comCusto : semCusto
  if (region.room === undefined) return region
  const { faccao: _faccao, dentroVeFora: _dentro, foraVeDentro: _fora, ...room } = region.room
  return { ...region, room: room.nameHiddenFromPlayers === true ? { ...room, name: '' } : room }
}

/**
 * O que a cena desenha por cima das peças e só o mestre lê. O pino "ler só de perto" fica sem o nome, o selo do desafio
 * sai como o jogador o recebe (sem o nome dado pelo mestre, e só com o objeto dele na imagem), e o gatilho só se revelado.
 */
export function semAsMarcasDoMestre(map: MapData, naSalaSecreta: Lugar, preludio?: LeitorDoPreludio): MapData {
  const objetos = new Set(map.props.map((p) => p.id))
  const selos = pinosDosDesafios(map, 'mesa', (id) => objetos.has(id)).filter((pin) => !naSalaSecreta(pin))
  // PRELÚDIO: o nome do verbete que nem todos conhecem não sai pintado; sem o Prelúdio lido, nenhum sai.
  // PINO NOVO: a imagem é de todos, como a TV. O escondido, o de alguns e o que pede algo ficam de fora, e o resto vai só com a cara, sem o nome
  // que só aparece depois de aberto.
  const pins = map.pins.filter((pin) => chegaAsFichas(pin, [], map.pinosDoMapa)).map((bruto) => pinoComoElaLe(bruto, preludio)).map((pin) => ((isPinReadDistance(pin.lerDePerto) || pin.estilo?.semNome === true) && pin.nome !== undefined ? { ...pin, nome: undefined } : pin))
  return {
    ...map,
    tokens: map.tokens.map(fichaDaImagem),
    regions: map.regions.map(salaDaImagem),
    pins: selos.length === 0 ? pins : [...pins, ...selos],
    pinosDoMapa: undefined,
    trilhasDePinos: undefined,
    desafios: undefined,
    conveyors: undefined,
    gatilhos: map.gatilhos?.filter((g) => g.revealed),
    marcas: map.marcas?.filter((m) => !naSalaSecreta(m)),
    documentos: map.documentos?.filter((d) => !sumiuDoMapa(d) && (d.lugar.tipo !== 'ponto' || !naSalaSecreta(d.lugar))),
  }
}

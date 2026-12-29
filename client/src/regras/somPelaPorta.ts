import type { MapData, Region, SomDaSala, Token, Wall } from '../types/map'
import { areaDoContorno } from '../lib/abismo'
import { lerSomDoObjeto } from '../lib/brilhoESomDoObjeto'
import { distanciaAoTraco } from '../lib/caminhamento/malha'
import type { VideoDoYoutube } from '../lib/sons/biblioteca'
import { videoDaFonte } from '../lib/sons/youtube/refDoYoutube'
import { salaNaZonaOculta } from '../lib/nevoa/salaNaZonaOculta'
import { mapaDoPiso } from '../lib/pisos'
import { ancestorsOf, pointInPolygonInclusive } from '../lib/roomNesting'
import { bordaDoMapa, ladoDaCaixa } from './bordaDoMapa'
import { youtubeDaVez, type CandidatoDoYoutube } from './umYoutubePorVez'
import { CUSTO_DA_PORTA_FECHADA, custoAte, ondaDoBarulho, type OndaDoBarulho } from './vida/onda'

/**
 * O SOM PELA PORTA (ideia 7; protótipo aprovado em `docs/design/imersao/som-pela-porta/`, a conta em `ouvir.js`). O som
 * da sala enche a sala e sai pelas portas: fora dela, o volume cai com a distância do CAMINHO, e cada porta fechada no
 * meio abafa (tira volume e o agudo). Parede corta. A sala secreta fica calada para quem não a conhece, a menos que o
 * mestre deixe vazar (aí sai baixo e abafado, sem lado). A sala que mora na zona oculta também, até para quem pisa lá
 * dentro: para o jogador ali é chão, e só "Revelar" a zona a abre.
 *
 * O caminho é a onda do barulho da rotina (`vida/onda.ts`), com a parede infinita (corta) e a porta fechada pesando
 * `PESO_DA_PORTA` casas na escolha do caminho; a onda conta as portas fechadas do caminho (`barreiras`). O lado é a
 * entrada do som na sala de quem ouve: a casa dela por onde a onda chega primeiro, nunca o lugar de verdade.
 *
 * SOM DO YOUTUBE (23/12/2026): o player só deixa mexer no volume, então a porta fechada e a parede do vazamento só
 * abaixam (`comoSoa`: nada de corte nem de "abafado", e a tela não promete o que o ouvido não ouve). Cada jogador ouve um
 * vídeo por vez: o da sala onde está, senão o mais alto (`umYoutubePorVez.ts`; quem disputa sai de `videosQueChegam`).
 *
 * Puro: o mapa, a sala e o ouvido entram; sai o que chega. Quem chama: `net/somPelaPortaNoHost.ts` (o que vai a cada
 * jogadora), `components/SomDaSalaControls.tsx` (o "quem ouve" do mestre) e `components/SonsDaMesaNoMapa.tsx` (o que
 * sai e o que fica, embaixo do mapa). Os três escolhem quem ouve por `ouvidosDaSala`.
 */

export const SOM_PELA_PORTA = {
  /** Quanto cada porta fechada tira, quando a sala não diz (o 0,6 do protótipo). */
  abafaPadrao: 0.6,
  abafa: { min: 0.1, max: 1 },
  vazaVolume: { min: 0.05, max: 1 },
  /** Mais portas fechadas que isto no caminho, o som não passa. */
  maxPortas: 3,
  /** Corte do agudo (Hz): sem nada no meio, o pior abafado e a linha abaixo da qual se diz "abafado". */
  aberto: 18_000,
  fechado: 250,
  abafado: 1_600,
  /** O som que vaza da sala secreta: abafado como por uma parede grossa. */
  corteDoVazamento: 420,
  /** Abaixo disto ninguém percebe: não sai do mestre. */
  minimo: 0.02,
  /** A curva do protótipo (`ouvir.js`): o expoente das portas fechadas e o da distância. */
  expoenteDaPorta: 1.3,
  expoenteDaDistancia: 1.6,
  /** O ar tira o agudo: o que sobra dele (35%) a `arAteCasas` casas, e a curva do corte pelas portas. */
  arSobra: 0.35,
  arAteCasas: 14,
  expoenteDoCorte: 0.7,
  /** A régua da palavra do volume: alto, médio, baixinho; abaixo, quase nada. */
  palavra: { alto: 0.5, medio: 0.2, baixinho: 0.07 },
  /** Mais perto que isto da entrada (em casas), o som não tem lado. */
  ladoAte: 0.6,
  /** A régua dos arcos: 3 acima de `tres` de volume, 2 acima de `dois`, senão 1. */
  arcos: { tres: 0.4, dois: 0.15 },
} as const

/** O som de quem acabou de ligar: a máquina pronta, médio, 12 casas, a porta tirando 60%. */
export const SOM_DA_SALA_PADRAO: SomDaSala = { fonte: 'pronto:maquina', volume: 0.7, alcance: 12, abafa: SOM_PELA_PORTA.abafaPadrao }
/** O vazamento de quem liga "Deixar vazar" na sala secreta. */
export const VAZAMENTO_PADRAO: NonNullable<SomDaSala['vaza']> = { volume: 0.35 }

/** O que a porta fechada pesa na escolha do caminho, em casas: a mesma porta da onda da rotina. */
const PESO_DA_PORTA = CUSTO_DA_PORTA_FECHADA
/** Letras do texto do som e do vazamento: o painel, a leitura e o fio usam o mesmo. */
export const TEXTO_MAX_DO_SOM = 60
export const TEXTO_PADRAO_DO_SOM = 'Um som'
export const TEXTO_PADRAO_DO_VAZAMENTO = 'Algo atrás da parede'
/** De que lado vem, em 8 lados, a partir de cima e no sentido do relógio. */
export const LADOS_DO_SOM = ['vem de cima', 'vem de cima, à direita', 'vem da direita', 'vem de baixo, à direita', 'vem de baixo', 'vem de baixo, à esquerda', 'vem da esquerda', 'vem de cima, à esquerda'] as const

export interface Ponto {
  x: number
  y: number
}

/** O que chega a um ouvido. */
export interface ChegadaDoSom {
  /** De 0 a 1, já com a distância e as portas. */
  volume: number
  /** O corte do agudo, em Hz. */
  filtroHz: number
  /** Portas fechadas (ou paredes, no vazamento) no caminho. */
  portas: number
  abafado: boolean
  /** Índice em `LADOS_DO_SOM`; `null` = dentro da sala, vazamento, ou perto demais da entrada. */
  lado: number | null
  dentro: boolean
  vaza: boolean
  /** Casas andadas fora da sala, sem o peso das portas (só a ficha do mestre lê; nunca vai ao fio). */
  casas: number
}

/** Por que um ouvido fora da sala não ouve (só a ficha do mestre lê; nunca vai ao fio). */
export type PorQueNaoOuve = 'segredo' | 'zona' | 'fora' | 'portas' | 'longe'

/** O corte do agudo e o "abafado" que se ouvem de verdade: o vídeo do YouTube só tem volume. */
function comoSoa(som: SomDaSala, filtroHz: number, abafado: boolean): Pick<ChegadaDoSom, 'filtroHz' | 'abafado'> {
  return videoDaFonte(som.fonte) === null ? { filtroHz, abafado } : { filtroHz: SOM_PELA_PORTA.aberto, abafado: false }
}

function preso(valor: unknown, { min, max }: { min: number; max: number }): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? Math.min(max, Math.max(min, valor)) : null
}

function textoLimpo(valor: unknown): string | undefined {
  if (typeof valor !== 'string') return undefined
  // Só o começo é aparado: quem digita 'Duas palavras' passa por 'Duas ' (o fim é aparado no fio).
  const limpo = valor.replace(/\s+/g, ' ').replace(/^ /, '').slice(0, TEXTO_MAX_DO_SOM)
  return limpo === '' ? undefined : limpo
}

/** O som da sala lido do arquivo ou do painel: a base é a do objeto; o que é da porta, torto, só sai. */
export function lerSomDaSala(valor: unknown): SomDaSala | undefined {
  const base = lerSomDoObjeto(valor)
  if (base === undefined || typeof valor !== 'object' || valor === null) return undefined
  const som: SomDaSala = base
  const abafa = preso(Reflect.get(valor, 'abafa'), SOM_PELA_PORTA.abafa)
  if (abafa !== null) som.abafa = abafa
  const texto = textoLimpo(Reflect.get(valor, 'texto'))
  if (texto !== undefined) som.texto = texto
  const vaza: unknown = Reflect.get(valor, 'vaza')
  if (typeof vaza === 'object' && vaza !== null) {
    const volume = preso(Reflect.get(vaza, 'volume'), SOM_PELA_PORTA.vazaVolume)
    const textoDoVazamento = textoLimpo(Reflect.get(vaza, 'texto'))
    if (volume !== null) som.vaza = textoDoVazamento === undefined ? { volume } : { volume, texto: textoDoVazamento }
  }
  return som
}

/** A sala lida do disco: som torto some e a sala fica calada. */
export function lerSomDaSalaDoArquivo(sala: Region): Region {
  if (!Object.hasOwn(sala, 'som')) return sala
  const som = lerSomDaSala(sala.som)
  const { som: _cru, ...resto } = sala
  return som === undefined ? resto : { ...resto, som }
}

/** A sala como vai ao jogador: sem o som (ele recebe só o que ouviria, pelo `somPelaPorta`). */
export function salaSemSom(sala: Region): Region {
  if (!Object.hasOwn(sala, 'som')) return sala
  const { som: _som, ...resto } = sala
  return resto
}

/** Troca o som de uma sala; `undefined` tira. O mesmo som devolve o mesmo mapa (sem passo vazio no desfazer). */
export function comSomDaSalaNoMapa<M extends { regions: Region[] }>(map: M, id: string, som: SomDaSala | undefined): M {
  const antes = map.regions.find((r) => r.id === id)
  if (antes === undefined) return map
  const lido = som === undefined ? undefined : lerSomDaSala(som)
  const { som: _velho, ...semSom } = antes
  const depois: Region = lido === undefined ? semSom : { ...semSom, som: lido }
  if (JSON.stringify(depois) === JSON.stringify(antes)) return map
  return { ...map, regions: map.regions.map((r) => (r === antes ? depois : r)) }
}

/** O som tocando agora, ou nada: sem som ou desligado pelo mestre. */
export function somDaSalaLigado(sala: Pick<Region, 'som'>): SomDaSala | undefined {
  return sala.som === undefined || sala.som.desligado === true ? undefined : sala.som
}

/** Escondida dos jogadores: secreta ou oculta, ela ou a sala de fora. */
export function salaEscondida(regions: readonly Region[], sala: Region): boolean {
  return [sala, ...ancestorsOf(regions, sala.id)].some((r) => r.secret === true || r.hidden === true)
}

/** Quanto sobra depois de `n` portas fechadas. */
export function pelaPorta(abafa: number, n: number): number {
  return Math.pow(1 - abafa, SOM_PELA_PORTA.expoenteDaPorta * n)
}

/** Quanto sobra na distância `d` (casas) de um alcance. */
export function pelaDistancia(d: number, alcance: number): number {
  return alcance > 0 ? Math.pow(Math.max(0, 1 - d / alcance), SOM_PELA_PORTA.expoenteDaDistancia) : 0
}

/** O corte do agudo: porta fechada tira o agudo, e o ar tira um pouco. */
export function corteDoAgudo(abafa: number, n: number, d: number): number {
  const { aberto, fechado, arSobra, arAteCasas, expoenteDoCorte } = SOM_PELA_PORTA
  const k = 1 - Math.pow(1 - abafa, n)
  const ar = aberto * Math.pow(arSobra, Math.min(1, d / arAteCasas))
  return Math.max(fechado, ar * Math.pow(fechado / aberto, Math.pow(k, expoenteDoCorte)))
}

/** A palavra do volume, a mesma do protótipo. */
export function palavraDoVolume(v: number): string {
  const { alto, medio, baixinho } = SOM_PELA_PORTA.palavra
  return v >= alto ? 'alto' : v >= medio ? 'médio' : v >= baixinho ? 'baixinho' : 'quase nada'
}

function caixaDe(pontos: readonly Ponto[]): { x1: number; y1: number; x2: number; y2: number } {
  let x1 = Infinity
  let y1 = Infinity
  let x2 = -Infinity
  let y2 = -Infinity
  for (const p of pontos) {
    x1 = Math.min(x1, p.x)
    y1 = Math.min(y1, p.y)
    x2 = Math.max(x2, p.x)
    y2 = Math.max(y2, p.y)
  }
  return { x1, y1, x2, y2 }
}

/** O MAPA ACABA NA BORDA (`bordaDoMapa.ts`): a sala inteira do lado de fora é guardada do mestre, e o som dela não chega a ninguém. */
function salaForaDoMapa(map: MapData, sala: Region): boolean {
  const { x1, y1, x2, y2 } = caixaDe(sala.points)
  return ladoDaCaixa(bordaDoMapa(map), { minX: x1, minY: y1, maxX: x2, maxY: y2 }) === 'fora'
}

/** Um ponto de dentro da sala, de onde a onda sai: o meio, ou o meio da caixa, ou o primeiro canto. */
function meioDaSala(sala: Region): Ponto {
  const n = sala.points.length
  const meio = { x: sala.points.reduce((s, p) => s + p.x, 0) / Math.max(1, n), y: sala.points.reduce((s, p) => s + p.y, 0) / Math.max(1, n) }
  if (pointInPolygonInclusive(meio, sala.points)) return meio
  const c = caixaDe(sala.points)
  const daCaixa = { x: (c.x1 + c.x2) / 2, y: (c.y1 + c.y2) / 2 }
  return pointInPolygonInclusive(daCaixa, sala.points) ? daCaixa : (sala.points[0] ?? meio)
}

/** As casas da onda com o meio dentro (ou fora) de um contorno, com a distância pura (sem o peso das portas). */
function menorDistancia(onda: OndaDoBarulho, grid: number, contorno: readonly Ponto[], dentro: boolean): { d: number; meio: Ponto } | null {
  const c = dentro ? caixaDe(contorno) : null
  const col1 = c === null ? onda.coluna : Math.max(onda.coluna, Math.floor(c.x1 / grid))
  const col2 = c === null ? onda.coluna + onda.largura - 1 : Math.min(onda.coluna + onda.largura - 1, Math.floor(c.x2 / grid))
  const lin1 = c === null ? onda.linha : Math.max(onda.linha, Math.floor(c.y1 / grid))
  const lin2 = c === null ? onda.linha + onda.altura - 1 : Math.min(onda.linha + onda.altura - 1, Math.floor(c.y2 / grid))
  let melhor: { d: number; meio: Ponto } | null = null
  for (let l = lin1; l <= lin2; l += 1) {
    for (let col = col1; col <= col2; col += 1) {
      const i = (l - onda.linha) * onda.largura + (col - onda.coluna)
      const custo = onda.custo[i] ?? Infinity
      if (!Number.isFinite(custo)) continue
      const d = custo - PESO_DA_PORTA * (onda.barreiras?.[i] ?? 0)
      if (melhor !== null && d >= melhor.d) continue
      const meio = { x: (col + 0.5) * grid, y: (l + 0.5) * grid }
      if (pointInPolygonInclusive(meio, contorno) !== dentro) continue
      melhor = { d, meio }
    }
  }
  return melhor
}

/** A onda de uma sala com som, já com o quanto o som anda dentro dela até sair (o "enche a sala"). */
interface OndaDaSala {
  onda: OndaDoBarulho
  /** Distância pura do meio da sala até a primeira casa de fora: o que se desconta de quem está fora. */
  saida: number
}

const guardadas = new WeakMap<readonly Wall[], WeakMap<Region, Map<string, OndaDaSala>>>()

function ondaDaSala(map: MapData, sala: Region, alcance: number, vaza: boolean): OndaDaSala {
  const piso = sala.piso ?? 0
  const paredes = mapaDoPiso(map, piso).walls
  const porSala = guardadas.get(paredes) ?? new WeakMap<Region, Map<string, OndaDaSala>>()
  guardadas.set(paredes, porSala)
  const daSala = porSala.get(sala) ?? new Map<string, OndaDaSala>()
  porSala.set(sala, daSala)
  const chave = `${map.grid}|${alcance}|${vaza ? 1 : 0}`
  const guardada = daSala.get(chave)
  if (guardada !== undefined) return guardada
  const c = caixaDe(sala.points)
  const raio = Math.hypot(c.x2 - c.x1, c.y2 - c.y1) / 2 / Math.max(1, map.grid)
  // Vazando, a parede conta como mais uma porta fechada; sem vazar, a parede corta (custo infinito).
  const custos = { porta: PESO_DA_PORTA, parede: vaza ? PESO_DA_PORTA : Number.POSITIVE_INFINITY }
  const onda = ondaDoBarulho(map, meioDaSala(sala), alcance + raio + PESO_DA_PORTA * SOM_PELA_PORTA.maxPortas + 1, piso, custos)
  const fora = menorDistancia(onda, map.grid, sala.points, false)
  const nova = { onda, saida: fora === null ? 0 : fora.d }
  daSala.set(chave, nova)
  return nova
}

/** De que lado vem, arredondado aos 8 lados; `null` perto demais. */
function ladoDe(ouvido: Ponto, entrada: Ponto, grid: number): number | null {
  const dx = entrada.x - ouvido.x
  const dy = entrada.y - ouvido.y
  if (Math.hypot(dx, dy) < SOM_PELA_PORTA.ladoAte * grid) return null
  return ((Math.round((Math.atan2(dx, -dy) * 180) / Math.PI / 45) % 8) + 8) % 8
}

export interface OpcoesDoOuvido {
  /** Quem ouve já conhece a sala escondida (descobriu, ou está dentro). */
  conhece: boolean
  /** "Revelar para…": a zona oculta que o mestre abriu só a quem ouve. */
  zonaRevelada?: (zoneId: string) => boolean
}

/**
 * O que chega a UM ouvido vindo do som da sala; `null` = nada (longe, as portas seguram, parede, sala secreta ou na
 * zona oculta). O ouvido dentro da sala ouve inteiro, mesmo a secreta; na zona oculta, não.
 */
export function chegadaDoSom(map: MapData, sala: Region, ouvido: Ponto, opcoes: OpcoesDoOuvido): ChegadaDoSom | null {
  const som = somDaSalaLigado(sala)
  if (som === undefined || !(map.grid > 0) || sala.points.length < 3 || salaForaDoMapa(map, sala)) return null
  const { aberto, minimo } = SOM_PELA_PORTA
  const naZona = salaNaZonaOculta(map, sala, opcoes.zonaRevelada)
  if (!naZona && pointInPolygonInclusive(ouvido, sala.points)) return { volume: som.volume, filtroHz: aberto, portas: 0, abafado: false, lado: null, dentro: true, vaza: false, casas: 0 }
  const escondida = naZona || (salaEscondida(map.regions, sala) && !opcoes.conhece)
  if (escondida && som.vaza === undefined) return null
  const abafa = som.abafa ?? SOM_PELA_PORTA.abafaPadrao
  const { onda, saida } = ondaDaSala(map, sala, som.alcance, escondida)
  const custo = custoAte(onda, ouvido, map.grid)
  if (!Number.isFinite(custo)) return null
  const casa = { c: Math.floor(ouvido.x / map.grid) - onda.coluna, l: Math.floor(ouvido.y / map.grid) - onda.linha }
  const portas = onda.barreiras?.[casa.l * onda.largura + casa.c] ?? 0
  if (portas > SOM_PELA_PORTA.maxPortas) return null
  const d = Math.max(0, custo - PESO_DA_PORTA * portas - saida)
  const casas = Math.round(d)
  if (escondida && som.vaza !== undefined) {
    const volume = som.volume * som.vaza.volume * pelaDistancia(d, som.alcance)
    return volume < minimo ? null : { volume, ...comoSoa(som, SOM_PELA_PORTA.corteDoVazamento, true), portas, lado: null, dentro: false, vaza: true, casas }
  }
  const volume = som.volume * pelaDistancia(d, som.alcance) * pelaPorta(abafa, portas)
  if (volume < minimo) return null
  const filtroHz = corteDoAgudo(abafa, portas, d)
  // O lado é a entrada do som na sala de quem ouve (a casa dela onde a onda chega primeiro); fora de sala, sem lado.
  const ondeOuve = map.regions.find((r) => r.room !== undefined && r.id !== sala.id && (r.piso ?? 0) === (sala.piso ?? 0) && pointInPolygonInclusive(ouvido, r.points))
  const entrada = ondeOuve === undefined ? null : menorDistancia(onda, map.grid, ondeOuve.points, true)
  return { volume, ...comoSoa(som, filtroHz, filtroHz < SOM_PELA_PORTA.abafado), portas, lado: entrada === null ? null : ladoDe(ouvido, entrada.meio, map.grid), dentro: false, vaza: false, casas }
}

/** Quando `chegadaDoSom` dá `null`, o porquê: sala calada (secreta ou na zona oculta), portas demais, ou longe (ou atrás de parede). */
export function porQueNaoOuve(map: MapData, sala: Region, ouvido: Ponto, opcoes: OpcoesDoOuvido): PorQueNaoOuve {
  const som = somDaSalaLigado(sala)
  if (som === undefined || !(map.grid > 0)) return 'longe'
  if (salaForaDoMapa(map, sala)) return 'fora'
  const naZona = salaNaZonaOculta(map, sala, opcoes.zonaRevelada)
  const escondida = naZona || (salaEscondida(map.regions, sala) && !opcoes.conhece)
  if (escondida && som.vaza === undefined) return naZona ? 'zona' : 'segredo'
  const { onda } = ondaDaSala(map, sala, som.alcance, escondida)
  if (!Number.isFinite(custoAte(onda, ouvido, map.grid))) return 'longe'
  const casa = { c: Math.floor(ouvido.x / map.grid) - onda.coluna, l: Math.floor(ouvido.y / map.grid) - onda.linha }
  return (onda.barreiras?.[casa.l * onda.largura + casa.c] ?? 0) > SOM_PELA_PORTA.maxPortas ? 'portas' : 'longe'
}

/**
 * QUEM OUVE a sala, das fichas dadas: as à mostra no piso da sala. A semântica é a do host (o que a jogadora recebe
 * manda); o painel do mestre e a linha embaixo do mapa usam a mesma, para mostrar o que vai de verdade.
 */
export function ouvidosDaSala<T extends Pick<Token, 'hidden' | 'piso'>>(sala: Pick<Region, 'piso'>, fichas: readonly T[]): T[] {
  const piso = sala.piso ?? 0
  return fichas.filter((t) => t.hidden !== true && (t.piso ?? 0) === piso)
}

/** Uma sala com som do YouTube que chega às fichas; a `chave` é o id dela (só do lado do mestre). */
export interface VideoQueChega extends CandidatoDoYoutube {
  video: VideoDoYoutube
}

/**
 * As salas com vídeo que estas fichas (as de uma jogadora) ouviriam, com o melhor volume de cada uma e se alguma ficha
 * está nela. Na sala dentro de outra sala, a ficha está na de dentro. É a disputa de `umYoutubePorVez.ts`: o host e o
 * painel do mestre partem da mesma.
 */
export function videosQueChegam(
  map: MapData,
  fichas: readonly Pick<Token, 'x' | 'y' | 'hidden' | 'piso'>[],
  opcoesDe: (sala: Region) => OpcoesDoOuvido,
): VideoQueChega[] {
  const chegam: { sala: Region; video: VideoDoYoutube; volume: number }[] = []
  const ondeEsta = new Map<Ponto, { salaId: string; area: number }>()
  for (const sala of map.regions) {
    const video = videoDaFonte(somDaSalaLigado(sala)?.fonte)
    if (video === null) continue
    let volume = 0
    for (const ficha of ouvidosDaSala(sala, fichas)) {
      const chegada = chegadaDoSom(map, sala, ficha, opcoesDe(sala))
      if (chegada === null) continue
      volume = Math.max(volume, chegada.volume)
      if (!chegada.dentro) continue
      const area = areaDoContorno(sala.points)
      const antes = ondeEsta.get(ficha)
      if (antes === undefined || area < antes.area) ondeEsta.set(ficha, { salaId: sala.id, area })
    }
    if (volume > 0) chegam.push({ sala, video, volume })
  }
  const salasDelas = new Set([...ondeEsta.values()].map((onde) => onde.salaId))
  return chegam.map(({ sala, video, volume }) => ({ chave: sala.id, video, volume, aqui: salasDelas.has(sala.id) }))
}

/** A quantas casas da outra sala a ficha já passou da porta de verdade: um passo além da soleira ainda é a porta. */
const PASSOU_DA_PORTA_CASAS = 1.5

/** Alguma destas fichas está em `para` e já se afastou de `de`? Dentro das duas (uma sala na outra), nunca. */
export function passouDaPorta(map: MapData, fichas: readonly Ponto[], de: string, para: string): boolean {
  const salaDe = map.regions.find((r) => r.id === de)
  const salaPara = map.regions.find((r) => r.id === para)
  if (salaDe === undefined || salaPara === undefined) return true
  const longe = PASSOU_DA_PORTA_CASAS * map.grid
  return fichas.some(
    (p) =>
      pointInPolygonInclusive(p, salaPara.points) &&
      !pointInPolygonInclusive(p, salaDe.points) &&
      salaDe.points.every((a, i) => {
        const b = salaDe.points[(i + 1) % salaDe.points.length] ?? a
        return distanciaAoTraco(p.x, p.y, a.x, a.y, b.x, b.y) >= longe
      }),
  )
}

/**
 * O som do YouTube desta sala chega a esta ficha, mas a vez é de outra sala. Para o painel e a linha do mestre.
 * `daVez`: a sala que o host escolheu para o dono da ficha (`stores/videoDaVezStore.ts`), e é ela que vale. Sem dono na
 * mesa, a mesma conta do host para quem chega agora.
 */
export function outroVideoTomaAVez(map: MapData, sala: Region, ficha: Pick<Token, 'x' | 'y' | 'hidden' | 'piso'>, opcoes: OpcoesDoOuvido, daVez?: string): boolean {
  if (videoDaFonte(somDaSalaLigado(sala)?.fonte) === null) return false
  const vez = daVez ?? youtubeDaVez(videosQueChegam(map, [ficha], () => opcoes), null)?.chave
  return vez !== undefined && vez !== sala.id
}

/** O melhor que chega a qualquer um dos ouvidos (as fichas de uma jogadora). */
export function chegadaParaOuvidos(map: MapData, sala: Region, ouvidos: readonly Ponto[], opcoes: OpcoesDoOuvido): ChegadaDoSom | null {
  let melhor: ChegadaDoSom | null = null
  for (const ouvido of ouvidos) {
    const chegada = chegadaDoSom(map, sala, ouvido, opcoes)
    if (chegada !== null && (melhor === null || chegada.volume > melhor.volume)) melhor = chegada
  }
  return melhor
}

/**
 * A frase do que se ouve: "Marteladas, abafado, vem da direita" e, claro, "Um som vem de baixo, à esquerda" (sem a
 * vírgula solta entre o som e o lado; a vírgula só cerca o "abafado").
 */
export function fraseDoSom(texto: string, abafado: boolean, lado: number | null): string {
  const comoChega = abafado ? `${texto}, abafado` : texto
  const ladoTexto = lado === null ? undefined : LADOS_DO_SOM[lado]
  if (ladoTexto === undefined) return comoChega
  return abafado ? `${comoChega}, ${ladoTexto}` : `${comoChega} ${ladoTexto}`
}

/** Um arco em volta da ficha da jogadora: o lado de onde o som vem e a força (1 a 3 arcos). Nada da sala. */
export interface ArcoDoSom {
  /** Índice em `LADOS_DO_SOM` (0 = de cima, no sentido do relógio). */
  lado: number
  /** Quantos arcos: 3 acima de 0,4 de volume, 2 acima de 0,15, senão 1 (a mesma régua do protótipo). */
  arcos: 1 | 2 | 3
  abafado: boolean
}

/**
 * Os arcos do que chega (protótipo, foto 2): um por lado, o som mais forte daquele lado manda. Som sem lado (dentro da
 * sala, ou o que vaza pela parede da sala secreta) não ganha arco: só a frase.
 */
export function arcosDoSom(lista: readonly { lado?: number; abafado?: true; som: { volume: number } }[]): ArcoDoSom[] {
  const maisForte = new Map<number, { volume: number; abafado: boolean }>()
  for (const item of lista) {
    if (item.lado === undefined) continue
    const antes = maisForte.get(item.lado)
    if (antes === undefined || antes.volume < item.som.volume) maisForte.set(item.lado, { volume: item.som.volume, abafado: item.abafado === true })
  }
  return [...maisForte].map(([lado, { volume, abafado }]) => ({ lado, arcos: volume > SOM_PELA_PORTA.arcos.tres ? 3 : volume > SOM_PELA_PORTA.arcos.dois ? 2 : 1, abafado }))
}

import type { Agua, MapData, Prop, RecorteDaAgua, RegionPoint, TipoMobilia } from '../../types/map'
import { pointInPropAxis, propBoundingBox } from '../objectTransform'
import { pisoDe } from '../pisos'
import { aguaDoFundo, type MapaComFundo, naAreiaDoFundo } from './areiaDoFundo'
import { corteDoRio, noTrechoSecoDoRecorte } from './comporta'
import { aguasNoInstante } from './enchente'
import { chavesDasCelulas } from './celulasDoRecorte'
import { larguraDoRio } from './dados'
import { curvaGuardada, distanciaAoTraco } from './forma'
import { abreEFechaLigado, passagemFechada } from '../../regras/abreEFecha/estado'
import { obraNoPonto } from '../../regras/cidade/mar/pisoDasObras'
import { ehSeca } from '../../regras/cidade/mar/obraDaRua'
import { noAltoDaMuralha } from '../../regras/muralha/noAlto'
import type { MapaComAlturas } from '../../regras/relevo/dePe'
import { aguaPorCasa, chaveDaCasaDaAgua, type AguaPorCasa } from './porCasa'

/**
 * ÁGUA QUE BARRA (decisão do mestre de 12/11/2026): com "Barra a passagem"
 * ligada, a ficha do JOGADOR não entra naquela água; a visão passa por cima.
 * Quem já está dentro sai (não fica preso). A água secreta não barra: a
 * recusa contaria que ela existe. Nem a que o recorte nunca entrega a ele
 * (`escondida`: camada Chão escondida, zona oculta, a que mora na sala
 * secreta; `aguaEscondidaDosJogadores` em `lib/fogFilter.ts`).
 *
 * TODA PONTE DEIXA PASSAR (decisão do mestre de 08/12/2026): o ponto do trecho
 * que cai na pegada de uma ponte do mesmo piso (a caixa do objeto, girada com
 * ele) não é água. Quem está NA ponte não está na água: sair dela pelo lado
 * barra. A ponte que o recorte nunca entrega ao jogador (secreta, escondida,
 * `ponteEscondida`: camada, zona oculta, sala secreta) não abre passagem: abrir
 * contaria que ela existe, e a recusa continua sendo a da água que ele vê.
 *
 * ÁGUA ALTA (pedido de 08/12/2026, `docs/design/agua-niveis/PLANO.md` §3): a
 * água em Alta cobre a ponte e os degraus, e nenhum deles abre passagem nela;
 * na Baixa, valem. A água SEM "Barra a passagem" não barra nem na Alta (a Alta
 * só cobre a ponte no desenho). A ficha que estava na ponte quando a água
 * subiu está dentro da água: sai, como quem já está nela.
 *
 * O RIO SECO PELA COMPORTA (pedido de 14/12/2026, `lib/agua/comporta.ts`): o
 * trecho seco não é água, nem com "Barra a passagem". O jogador lê o mesmo
 * trecho do recorte (`RecorteDaAgua.seco`), então a recusa dos dois concorda.
 *
 * AS OBRAS DA RUA (P46, `regras/cidade/mar/pisoDasObras.ts`): a ponte, o píer, o cais e o quebra-mar da cidade do mar são
 * caminho como os objetos-ponte. O bote passa por baixo da ponte e do píer; o cais e o quebra-mar são pedra, e o param.
 *
 * EM CIMA DA MURALHA (31/12/2026, `regras/muralha/noAlto.ts`): o alto dela e a escada da torre são pedra seca, e nem a Alta os cobre.
 */

/** O que a água pergunta do mapa. O chão traz as obras da rua, e as alturas, o alto da muralha; quem monta o mapa sem eles não tem nenhum. */
export type MapaComAgua = Pick<MapData, 'aguas' | 'grid' | 'props'> & Partial<Pick<MapData, 'floor'>> & MapaComAlturas

/** Entre duas amostras do trecho andado, em casas. */
const PASSO_DA_PROVA = 0.2

/**
 * As peças que são caminho por cima da água. A ponte em todas as formas
 * (madeira, pedra, corda, laje); as pontes do castelo, da masmorra e do templo;
 * o píer, o deck, a calçada sobre a água, a passarela e a prancha do navio.
 * As duas pontes QUEBRADAS ficam de fora: têm o buraco no meio, e a peça é uma
 * só (não sabe abrir só as pontas).
 */
const CAMINHOS_SOBRE_A_AGUA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'ponte',
  'ponteSobrePilares',
  'ponteDeCorrente',
  'ponteLevadica',
  'calcadaSobreAgua',
  'pier',
  'pierTorto',
  'deckDeMadeira',
  'passarelaDeTabuas',
  'pranchaDoNavio',
  // Os degraus que descem ao canal (08/12/2026): na Baixa dá para pisar; na Alta a água os cobre.
  'degrausParaOCanal',
  // A mina e a caverna (29/12/2026): a passarela alta, as tábuas e a ponte de rochas.
  'andaimeDeMadeira',
  'tabuasTortas',
  'ponteDeRochas',
])

/** A versão com um buraco no meio do caminho ('tipo/versão'): pela mesma razão das pontes quebradas, ela não leva por cima da água. */
const COM_BURACO_NO_CAMINHO: ReadonlySet<string> = new Set(['ponteDeRochas/vao', 'ponteDeCorrente/partida', 'andaimeDeMadeira/quebrado', 'tabuasTortas/partida'])

/** O objeto é caminho por cima da água (`CAMINHOS_SOBRE_A_AGUA`)? A ponte levadiça erguida não é: embaixo dela é o fosso. */
export function ehCaminhoSobreAAgua(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'abreEFecha' | 'passagemNaTela'>): boolean {
  if (prop.mobilia === undefined || COM_BURACO_NO_CAMINHO.has(`${prop.mobilia}/${prop.mobiliaVersao ?? ''}`)) return false
  return CAMINHOS_SOBRE_A_AGUA.has(prop.mobilia) && !(abreEFechaLigado(prop) && passagemFechada(prop))
}

/** As pontes do piso que o jogador recebe, com medidas que servem (arquivo estragado não abre nada). */
function pontesDoPiso(props: readonly Prop[], piso: number, ponteEscondida: (prop: Prop) => boolean): Prop[] {
  return props.filter(
    (p) =>
      ehCaminhoSobreAAgua(p) &&
      p.hidden !== true &&
      p.secret !== true &&
      pisoDe(p) === piso &&
      [p.x, p.y, p.width, p.height].every(Number.isFinite) &&
      p.width > 0 &&
      p.height > 0 &&
      !ponteEscondida(p),
  )
}

/** O ponto cai na pegada de alguma das pontes: a caixa do objeto no eixo dele (`pointInPropAxis`). */
function naPonte(pontes: readonly Prop[], p: RegionPoint): boolean {
  return pontes.some((ponte) => {
    const caixa = propBoundingBox(ponte)
    const q = pointInPropAxis(ponte, p)
    return q.x >= caixa.minX && q.x <= caixa.maxX && q.y >= caixa.minY && q.y <= caixa.maxY
  })
}

/** O caminho por cima da água no ponto. `naAlta`: com a água cobrindo as pontes, sobra só a pedra. */
type CaminhoNaAgua = (p: RegionPoint, naAlta: boolean) => boolean

function caminhosDoPiso(map: MapaComAgua, piso: number, ponteEscondida: (prop: Prop) => boolean): CaminhoNaAgua {
  // `?? []`: mapa montado fora do `deserializeMap` (teste, cena antiga em cache) pode vir sem a lista.
  const pontes = pontesDoPiso(map.props ?? [], piso, ponteEscondida)
  const obraEm = obraNoPonto(map.floor, piso, map.grid)
  const noAlto = noAltoDaMuralha(map, piso)
  return (p, naAlta) => {
    const obra = obraEm?.(p) ?? null
    return (obra !== null && (!naAlta || ehSeca(obra))) || (!naAlta && naPonte(pontes, p)) || noAlto?.(p) === true
  }
}

/** O ponto do piso está em cima da água, numa ponte-objeto, numa obra da rua ou no alto da muralha? */
export function porCimaDaAguaDoPiso(map: MapaComAgua, piso: number, ponteEscondida: (prop: Prop) => boolean = () => false): (p: RegionPoint) => boolean {
  const caminho = caminhosDoPiso(map, piso, ponteEscondida)
  return (p) => caminho(p, false)
}

/** O ponto cai numa ponte do piso que abre passagem (a mesma de `aguaQueBarra`, sem o recorte do jogador)? */
export function naPonteDoPiso(props: readonly Prop[] | undefined, piso: number, p: RegionPoint, ponteEscondida: (prop: Prop) => boolean = () => false): boolean {
  const pontes = pontesDoPiso(props ?? [], piso, ponteEscondida)
  return pontes.length > 0 && naPonte(pontes, p)
}

/** Uma água na prova do trecho: a forma que quem pergunta tem dela, repartida pelas casas (`porCasa.ts`), e de onde o rio está seco. */
interface AguaNaProva {
  agua: Agua
  porCasa: AguaPorCasa
  /** A distância ao longo do rio de onde ele está seco pela comporta até a foz (`Infinity` = cheio; `-Infinity` = seco inteiro, o anel). */
  secoDesde: number
  /** Só na lava: a água pintada depois, por cima dela. Onde ela está, a lava não barra nem fere, como no desenho (`cobreALava`, em `campo.ts`). */
  cobertaPor?: readonly AguaNaProva[]
}

/** A primeira água que barra o trecho de `de` a `ate`, ou `null`. */
export type ProvaDaAgua = (de: RegionPoint, ate: RegionPoint) => Agua | null

function molha({ porCasa, secoDesde }: AguaNaProva, p: RegionPoint): boolean {
  const s = porCasa.medida(p.x, p.y)
  return s !== null && !(s >= secoDesde)
}

/** O ponto está dentro da água, e não numa ponte. Na Alta a água cobre as pontes: para ela, não há ponte nenhuma (e quem estava numa está dentro dela). */
const estaDentro = (a: AguaNaProva, caminho: CaminhoNaAgua, p: RegionPoint): boolean => molha(a, p) && !caminho(p, a.agua.nivel === 'alta') && a.cobertaPor?.some((b) => molha(b, p)) !== true

function provaCom(aguas: readonly AguaNaProva[], caminho: CaminhoNaAgua, grid: number, escondida: (agua: Agua, p: RegionPoint) => boolean): ProvaDaAgua {
  // As águas que chegam em cada casa: quase toda casa do mapa responde "nenhuma", e o ponto nem é medido.
  const daCasa = new Map<number, readonly AguaNaProva[]>()
  const aguasNaCasa = (col: number, lin: number): readonly AguaNaProva[] => {
    const chave = chaveDaCasaDaAgua(col, lin)
    let lista = daCasa.get(chave)
    if (lista === undefined) {
      lista = aguas.filter((a) => a.porCasa.naCasa(col, lin))
      daCasa.set(chave, lista)
    }
    return lista
  }
  const estaNa = (a: AguaNaProva, p: RegionPoint): boolean => estaDentro(a, caminho, p)
  return (de, ate) => {
    const comprimento = Math.hypot(ate.x - de.x, ate.y - de.y)
    const passos = Math.max(1, Math.ceil(comprimento / (grid * PASSO_DA_PROVA)))
    let coluna = NaN
    let linha = NaN
    let lista: readonly AguaNaProva[] = []
    for (let i = 1; i <= passos; i += 1) {
      const t = i / passos
      const x = de.x + (ate.x - de.x) * t
      const y = de.y + (ate.y - de.y) * t
      const col = Math.floor(x / grid)
      const lin = Math.floor(y / grid)
      // Várias amostras seguidas caem na mesma casa.
      if (col !== coluna || lin !== linha) {
        coluna = col
        linha = lin
        lista = aguasNaCasa(col, lin)
      }
      for (const a of lista) {
        const p = { x, y }
        if (estaNa(a, p) && !estaNa(a, de) && !escondida(a.agua, p)) return a.agua
      }
    }
    return null
  }
}

/** A água cortada que a jogadora recebeu, pronta para a prova: o trecho seco veio no recorte. */
function naProvaDoRecorte(agua: Agua, seco: { desde: number } | undefined, grid: number): AguaNaProva {
  return { agua, porCasa: aguaPorCasa(agua, grid), secoDesde: seco === undefined ? Infinity : agua.anel === true ? -Infinity : seco.desde }
}

/** A água do mapa do mestre pronta para a prova, com o corte da comporta dela. */
function naProvaDoMestre(map: Pick<MapData, 'grid' | 'props'>, agua: Agua): AguaNaProva {
  const corte = corteDoRio(agua, map.props, map.grid)
  return { agua, porCasa: aguaPorCasa(agua, map.grid), secoDesde: corte === null ? Infinity : agua.anel === true ? -Infinity : corte.s }
}

/** As águas do piso que servem, com o corte da comporta de cada uma. */
function aguasDoPisoQue(map: Pick<MapData, 'aguas' | 'grid' | 'props'>, piso: number, serve: (agua: Agua) => boolean, agora: number): AguaNaProva[] {
  const doPiso = aguasNoInstante(map.aguas, agora).filter((a) => a.recorte === undefined && a.secret !== true && pisoDe(a) === piso)
  return doPiso.flatMap((agua, k) => (serve(agua) ? [{ ...naProvaDoMestre(map, agua), ...porCimaDaLava(agua, doPiso.slice(k + 1), (b) => naProvaDoMestre(map, b)) }] : []))
}

/** A água pintada depois desta lava, em cima dela. */
function porCimaDaLava(lava: Agua, depois: readonly Agua[], naProva: (agua: Agua) => AguaNaProva): Pick<AguaNaProva, 'cobertaPor'> {
  if (lava.liquido !== 'lava') return {}
  const cobertaPor = depois.filter((b) => b.liquido !== 'lava').map(naProva)
  return cobertaPor.length === 0 ? {} : { cobertaPor }
}

const aguasQueBarram = (map: Pick<MapData, 'aguas' | 'grid' | 'props'>, piso: number, agora: number): AguaNaProva[] => aguasDoPisoQue(map, piso, (a) => a.barra === true && a.secret !== true, agora)

/** A água que `serve` em cima de cada ponto do piso, fora das pontes e do trecho que a comporta secou; `null` = nenhuma. No mapa do mestre. */
export function aguaEmCima(map: MapaComAgua, piso: number, serve: (agua: Agua) => boolean, agora: number = Date.now()): (p: RegionPoint) => Agua | null {
  const aguas = aguasDoPisoQue(map, piso, serve, agora)
  if (aguas.length === 0) return () => null
  const caminho = caminhosDoPiso(map, piso, () => false)
  return (p) => aguas.find((a) => estaDentro(a, caminho, p))?.agua ?? null
}

/**
 * O ponto está em alguma água do piso (com ou sem "Barra a passagem"; a lava não conta)? `null` = o piso não tem água nenhuma.
 * É do bote (`regras/veiculo/naAgua.ts`): a ponte por cima não o tira da água, e o trecho que a comporta secou não é água. O cais
 * e o quebra-mar são pedra até o fundo: ali não há água.
 * Vale também para a água cortada do recorte: a tela de quem rema segura o bote na margem que ela conhece.
 * `escondida` (no mestre, a resposta a quem joga): o ponto dela é seco, e a água inteira escondida é como a que não existe.
 * Sem água desenhada, o mar do fundo com areia pintada (`areiaDoFundo.ts`, térreo): tudo é água, menos a areia.
 */
export function aguaNoPiso(
  map: MapaComAgua & MapaComFundo,
  piso: number,
  escondida?: (agua: Agua, p: RegionPoint) => boolean,
  agora: number = Date.now(),
): ((p: RegionPoint) => boolean) | null {
  const aguas = aguasNoInstante(map.aguas, agora)
    .filter((a) => a.liquido !== 'lava' && a.secret !== true && pisoDe(a) === piso)
    .map((agua) => (agua.recorte === undefined ? naProvaDoMestre(map, agua) : naProvaDoRecorte(agua, agua.recorte.seco, map.grid)))
    .filter((a) => escondida === undefined || temParteAVista(a, map.grid, escondida))
  if (aguas.length === 0 && piso === 0) return marDoFundo(map, escondida)
  if (aguas.length === 0) return null
  const naAgua = (p: RegionPoint): boolean => aguas.some((a) => molha(a, p) && escondida?.(a.agua, p) !== true)
  const obraEm = obraNoPonto(map.floor, piso, map.grid)
  if (obraEm === null) return naAgua
  return (p) => {
    const obra = obraEm(p)
    return (obra === null || !ehSeca(obra)) && naAgua(p)
  }
}

/** O mar do fundo em volta da areia pintada nele. `null` = sem areia, o fundo é só desenho e não diz onde há água. */
function marDoFundo(map: MapaComFundo, escondida: ((agua: Agua, p: RegionPoint) => boolean) | undefined): ((p: RegionPoint) => boolean) | null {
  const fundo = aguaDoFundo(map)
  const naAreia = naAreiaDoFundo(map)
  return fundo === null || naAreia === null ? null : (p) => !naAreia(p) || escondida?.(fundo, p) === true
}

/**
 * Alguma parte da água não está escondida? De meia em meia casa, por dentro dela: a beira em cima da linha da zona, ou da borda do
 * mapa, não é água à vista.
 */
function temParteAVista({ agua, porCasa }: AguaNaProva, grid: number, escondida: (agua: Agua, p: RegionPoint) => boolean): boolean {
  const curva = curvaGuardada(agua, grid)
  const sobra = agua.tipo === 'rio' ? (larguraDoRio(agua) * grid) / 2 : 0
  const xs = curva.filter((_, i) => i % 2 === 0)
  const ys = curva.filter((_, i) => i % 2 === 1)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  for (let y = y0 - sobra + grid / 4; y < y1 + sobra; y += grid / 2) {
    for (let x = x0 - sobra + grid / 4; x < x1 + sobra; x += grid / 2) if (porCasa.medida(x, y) !== null && !escondida(agua, { x, y })) return true
  }
  return false
}

/** A água que barra em cima de cada ponto do piso (fora das pontes), ou `null` no seco: onde uma ficha não deve nascer. As `escondidas` são as de `provaDaAguaQueBarra`. */
export function aguaQueBarraNoPonto(
  map: MapaComAgua,
  piso: number,
  escondida: (agua: Agua, p: RegionPoint) => boolean = () => false,
  ponteEscondida: (prop: Prop) => boolean = () => false,
  agora: number = Date.now(),
): (p: RegionPoint) => Agua | null {
  const aguas = aguasQueBarram(map, piso, agora)
  if (aguas.length === 0) return () => null
  const caminho = caminhosDoPiso(map, piso, ponteEscondida)
  return (p) => aguas.find((a) => estaDentro(a, caminho, p) && !escondida(a.agua, p))?.agua ?? null
}

/**
 * A prova da água que barra no piso `piso`, pronta para muitos trechos: a busca do passo em batalha pergunta casa por
 * casa, e montar as pontes e os cortes a cada pergunta pesava. `null` sem água que barre. A água em que a ficha já
 * está não conta (fora de ponte), nem o ponto `escondida` dela, nem o ponto em cima de uma ponte que o jogador recebe.
 */
export function provaDaAguaQueBarra(
  map: MapaComAgua,
  piso: number,
  escondida: (agua: Agua, p: RegionPoint) => boolean = () => false,
  ponteEscondida: (prop: Prop) => boolean = () => false,
  /** O relógio de parede (ms): a SALA QUE INUNDA (6a, `enchente.ts`) só barra acima do limiar. */
  agora: number = Date.now(),
): ProvaDaAgua | null {
  const naProva = aguasQueBarram(map, piso, agora)
  if (naProva.length === 0) return null
  return provaCom(naProva, caminhosDoPiso(map, piso, ponteEscondida), map.grid, escondida)
}

/** A primeira água que barra o trecho de `de` a `ate` no piso `piso`, ou `null` (`provaDaAguaQueBarra`). */
export function aguaQueBarra(
  map: MapaComAgua,
  piso: number,
  de: RegionPoint,
  ate: RegionPoint,
  escondida?: (agua: Agua, p: RegionPoint) => boolean,
  ponteEscondida?: (prop: Prop) => boolean,
  agora?: number,
): Agua | null {
  return provaDaAguaQueBarra(map, piso, escondida, ponteEscondida, agora)?.(de, ate) ?? null
}

/**
 * O ponto (px de mundo) está na água que o JOGADOR recebeu cortada
 * (`Agua.recorte`, sem os pontos)? O rio pelos trechos e a largura; o lago e
 * o mar pelas células conhecidas com água (uma casa: grosso, mas só escolhe a
 * frase da recusa).
 */
export function pontoNoRecorte(agua: Agua, grid: number, x: number, y: number): boolean {
  return pontoNoLeitoDoRecorte(agua, grid, x, y) && !noTrechoSecoDoRecorte(agua, x, y)
}

/**
 * O ponto (px de mundo) está no LEITO da água que o jogador recebeu, com água ou seco pela comporta? A forma do
 * recorte, como o `pontoNaAgua` é a do mestre. A cachoeira lê este (`cachoeira.ts`): a cortina do rio seco continua
 * montada e some no tempo da água que passa (`pixi/cachoeiraDoMapa.ts`, pelo `secoNoRio`), como no mestre.
 */
export function pontoNoLeitoDoRecorte(agua: Agua, grid: number, x: number, y: number): boolean {
  const r = agua.recorte
  if (r === undefined) return false
  if (agua.tipo === 'rio') {
    const meia = (larguraDoRio(agua) * grid) / 2
    return (r.trechos ?? []).some((t) => distanciaAoTraco(t.pontos, x, y) <= meia)
  }
  return naCelulaDoRecorte(r, x, y)
}

/** O ponto cai numa célula de água que ela conhece. Vale para o lago e o mar. */
export const naCelulaDoRecorte = (r: Pick<RecorteDaAgua, 'celula' | 'celulas' | 'faixas'>, x: number, y: number): boolean =>
  r.celula > 0 && chavesDasCelulas(r).has(`${Math.floor(x / r.celula)},${Math.floor(y / r.celula)}`)

/**
 * O par de `provaDaAguaQueBarra` na tela da jogadora, com as águas cortadas do recorte: a prévia do passo em batalha
 * faz a conta do mestre com o que ela tem. Na casa da beira do lago vale o lado da margem que ela conhece (`porCasa.ts`).
 * `null` sem água que barre.
 */
export function provaDaAguaDoRecorte(map: MapaComAgua, piso: number, ignora: (agua: Agua) => boolean = () => false, escondida: (agua: Agua, p: RegionPoint) => boolean = () => false): ProvaDaAgua | null {
  const naProva = recortesQueBarram(map, piso, ignora)
  if (naProva.length === 0) return null
  return provaCom(naProva, caminhosDoPiso(map, piso, () => false), map.grid, escondida)
}

function recortesQueBarram(map: Pick<MapData, 'aguas' | 'grid'>, piso: number, ignora: (agua: Agua) => boolean): AguaNaProva[] {
  const doPiso = (map.aguas ?? []).filter((a) => a.recorte !== undefined && pisoDe(a) === piso)
  const cortada = (agua: Agua): AguaNaProva => naProvaDoRecorte(agua, agua.recorte?.seco, map.grid)
  return doPiso.flatMap((agua, k) => (agua.barra !== true || ignora(agua) ? [] : [{ ...cortada(agua), ...porCimaDaLava(agua, doPiso.slice(k + 1), cortada) }]))
}

/**
 * Onde a água que barra pega quem sai de `de`, na tela da jogadora: o caminho do clique procura primeiro por fora dela. A água em que a
 * ficha já está não conta. `null` = nenhuma água que barre.
 */
export function aguaNoCaminhoDoRecorte(map: MapaComAgua, piso: number, de: RegionPoint, ignora: (agua: Agua) => boolean): ((p: RegionPoint) => boolean) | null {
  const caminho = caminhosDoPiso(map, piso, () => false)
  const aguas = recortesQueBarram(map, piso, ignora).filter((a) => !estaDentro(a, caminho, de))
  return aguas.length === 0 ? null : (p) => aguas.some((a) => estaDentro(a, caminho, p))
}

/**
 * LAVA (15/11/2026): a primeira água que barra o trecho, entre as que o
 * jogador recebeu (o recorte). O host só diz `agua` na recusa (o protocolo não
 * mudou); a tela dele acha qual foi para dizer "A lava barra a passagem". A
 * água em que a ficha já está não conta, como em `aguaQueBarra`.
 */
export function aguaDoRecorteQueBarra(aguas: readonly Agua[] | undefined, grid: number, piso: number, de: RegionPoint, ate: RegionPoint): Agua | null {
  if (aguas === undefined || grid <= 0) return null
  const lista = aguas.filter((a) => a.barra === true && a.recorte !== undefined && pisoDe(a) === piso && !pontoNoRecorte(a, grid, de.x, de.y))
  if (lista.length === 0) return null
  const passos = Math.max(1, Math.ceil(Math.hypot(ate.x - de.x, ate.y - de.y) / (grid * PASSO_DA_PROVA)))
  // Amostra por amostra (a de fora), a primeira água que o trecho alcança.
  for (let i = 1; i <= passos; i += 1) {
    const t = i / passos
    const x = de.x + (ate.x - de.x) * t
    const y = de.y + (ate.y - de.y) * t
    const agua = lista.find((a) => pontoNoRecorte(a, grid, x, y))
    if (agua !== undefined) return agua
  }
  return null
}

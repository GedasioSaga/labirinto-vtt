import type { Agua, MapData, Prop, RegionPoint, TipoMobilia } from '../../types/map'
import { pointInPropAxis, propBoundingBox } from '../objectTransform'
import { pisoDe } from '../pisos'
import { corteDoRio, noTrechoSeco, noTrechoSecoDoRecorte } from './comporta'
import { aguasNoInstante } from './enchente'
import { larguraDoRio } from './dados'
import { caixaDaAgua, distanciaAoTraco, pontoNaAgua } from './forma'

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
 */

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
  'deckDeMadeira',
  'passarelaDeTabuas',
  'pranchaDoNavio',
  // Os degraus que descem ao canal (08/12/2026): na Baixa dá para pisar; na Alta a água os cobre.
  'degrausParaOCanal',
])

/** O objeto é caminho por cima da água (`CAMINHOS_SOBRE_A_AGUA`)? */
export function ehCaminhoSobreAAgua(prop: Pick<Prop, 'mobilia'>): boolean {
  return prop.mobilia !== undefined && CAMINHOS_SOBRE_A_AGUA.has(prop.mobilia)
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

/** O ponto cai numa ponte do piso que abre passagem (a mesma de `aguaQueBarra`, sem o recorte do jogador)? */
export function naPonteDoPiso(props: readonly Prop[] | undefined, piso: number, p: RegionPoint): boolean {
  const pontes = pontesDoPiso(props ?? [], piso, () => false)
  return pontes.length > 0 && naPonte(pontes, p)
}

/** Uma água na prova do trecho: a forma que quem pergunta tem dela e a caixa que a contém (o trecho longe dela nem é amostrado). */
interface AguaNaProva {
  agua: Agua
  caixa: { x0: number; y0: number; x1: number; y1: number }
  naAgua: (p: RegionPoint) => boolean
}

/** A primeira água que barra o trecho de `de` a `ate`, ou `null`. */
export type ProvaDaAgua = (de: RegionPoint, ate: RegionPoint) => Agua | null

function provaCom(aguas: readonly AguaNaProva[], pontes: readonly Prop[], grid: number, escondida: (agua: Agua, p: RegionPoint) => boolean): ProvaDaAgua {
  return (de, ate) => {
    const comprimento = Math.hypot(ate.x - de.x, ate.y - de.y)
    const passos = Math.max(1, Math.ceil(comprimento / (grid * PASSO_DA_PROVA)))
    for (const { agua, caixa, naAgua } of aguas) {
      if (Math.max(de.x, ate.x) < caixa.x0 || Math.min(de.x, ate.x) > caixa.x1 || Math.max(de.y, ate.y) < caixa.y0 || Math.min(de.y, ate.y) > caixa.y1) continue
      // Na Alta a água cobre as pontes: para ela, não há ponte nenhuma (e quem estava numa está dentro dela).
      const sobreAPonte = (p: RegionPoint): boolean => agua.nivel !== 'alta' && pontes.length > 0 && naPonte(pontes, p)
      if (!sobreAPonte(de) && naAgua(de)) continue
      for (let i = 1; i <= passos; i += 1) {
        const t = i / passos
        const p = { x: de.x + (ate.x - de.x) * t, y: de.y + (ate.y - de.y) * t }
        if (naAgua(p) && !sobreAPonte(p) && !escondida(agua, p)) return agua
      }
    }
    return null
  }
}

/**
 * A prova da água que barra no piso `piso`, pronta para muitos trechos: a busca do passo em batalha pergunta casa por
 * casa, e montar as pontes e os cortes a cada pergunta pesava. `null` sem água que barre. A água em que a ficha já
 * está não conta (fora de ponte), nem o ponto `escondida` dela, nem o ponto em cima de uma ponte que o jogador recebe.
 */
export function provaDaAguaQueBarra(
  map: Pick<MapData, 'aguas' | 'grid' | 'props'>,
  piso: number,
  escondida: (agua: Agua, p: RegionPoint) => boolean = () => false,
  ponteEscondida: (prop: Prop) => boolean = () => false,
  /** O relógio de parede (ms): a SALA QUE INUNDA (6a, `enchente.ts`) só barra acima do limiar. */
  agora: number = Date.now(),
): ProvaDaAgua | null {
  const aguas = aguasNoInstante(map.aguas, agora).filter((a) => a.barra === true && a.secret !== true && a.recorte === undefined && pisoDe(a) === piso)
  if (aguas.length === 0) return null
  const grid = map.grid
  const naProva = aguas.map((agua): AguaNaProva => {
    const corte = corteDoRio(agua, map.props, grid)
    return { agua, caixa: caixaDaAgua(agua, grid), naAgua: (p) => pontoNaAgua(agua, grid, p.x, p.y) && !noTrechoSeco(agua, corte, grid, p.x, p.y) }
  })
  // `?? []`: mapa montado fora do `deserializeMap` (teste, cena antiga em cache) pode vir sem a lista.
  return provaCom(naProva, pontesDoPiso(map.props ?? [], piso, ponteEscondida), grid, escondida)
}

/** A primeira água que barra o trecho de `de` a `ate` no piso `piso`, ou `null` (`provaDaAguaQueBarra`). */
export function aguaQueBarra(
  map: Pick<MapData, 'aguas' | 'grid' | 'props'>,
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
  if (!(r.celula > 0) || r.celulas === undefined) return false
  return r.celulas.includes(`${Math.floor(x / r.celula)},${Math.floor(y / r.celula)}`)
}

/** Dois trechos da margem a esta diferença de distância do ponto empatam (erro de arredondamento). */
const EMPATE_DA_MARGEM_PX = 1e-6

/** O ponto está do lado da terra da margem conhecida mais perto (a água fica do lado positivo de quem anda nela: `areaComSinal`, `recorte.ts`)? Sem margem a até `alcance` px, não. */
function naTerraDaMargem(margens: readonly number[][], p: RegionPoint, alcance: number): boolean {
  let distancia = alcance
  let afastado: number | null = null
  for (const m of margens) {
    for (let i = 0; i + 3 < m.length; i += 2) {
      const [ax, ay, bx, by] = [m[i], m[i + 1], m[i + 2], m[i + 3]]
      if (Math.min(ax, bx) - p.x > alcance || p.x - Math.max(ax, bx) > alcance || Math.min(ay, by) - p.y > alcance || p.y - Math.max(ay, by) > alcance) continue
      const comprimento = Math.hypot(bx - ax, by - ay)
      if (comprimento === 0) continue
      const d = distanciaAoTraco([ax, ay, bx, by], p.x, p.y)
      const lado = ((bx - ax) * (p.y - ay) - (by - ay) * (p.x - ax)) / comprimento
      // Na quina dois trechos empatam: vale o que está mais de frente para o ponto.
      const empate = Math.abs(d - distancia) < EMPATE_DA_MARGEM_PX
      if (empate && afastado !== null ? Math.abs(lado) <= Math.abs(afastado) : d > distancia) continue
      distancia = d
      afastado = lado
    }
  }
  // Em cima da margem é terra: a ficha que passa pela quina do lago não entrou nele.
  return afastado !== null && afastado <= 0
}

/**
 * O par de `provaDaAguaQueBarra` na tela da jogadora, com as águas cortadas do recorte: a prévia do passo em batalha
 * faz a conta do mestre com o que ela tem. Na casa da beira do lago vale o lado da margem que ela conhece (a até uma
 * diagonal de casa: a margem está nessa casa). `null` sem água que barre.
 */
export function provaDaAguaDoRecorte(map: Pick<MapData, 'aguas' | 'grid' | 'props'>, piso: number, ignora: (agua: Agua) => boolean = () => false): ProvaDaAgua | null {
  const grid = map.grid
  const naProva: AguaNaProva[] = []
  for (const agua of map.aguas ?? []) {
    const r = agua.recorte
    if (agua.barra !== true || r === undefined || pisoDe(agua) !== piso || ignora(agua)) continue
    const caixa = { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity }
    if (agua.tipo === 'rio') {
      naProva.push({ agua, caixa, naAgua: (p) => pontoNoRecorte(agua, grid, p.x, p.y) })
      continue
    }
    if (!(r.celula > 0)) continue
    const celulas = new Set(r.celulas ?? [])
    const margens = r.margens ?? []
    naProva.push({ agua, caixa, naAgua: (p) => celulas.has(`${Math.floor(p.x / r.celula)},${Math.floor(p.y / r.celula)}`) && !naTerraDaMargem(margens, p, r.celula * Math.SQRT2) })
  }
  if (naProva.length === 0) return null
  return provaCom(naProva, pontesDoPiso(map.props ?? [], piso, () => false), grid, () => false)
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

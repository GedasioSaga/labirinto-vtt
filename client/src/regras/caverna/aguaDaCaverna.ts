/**
 * A ÁGUA E A LAVA DA CAVERNA (29/12/2026): o que o pincel do modo Água pinta vira uma `Agua` comum, com a marca `daCaverna`. A forma sai das
 * células: o chão pintado, mais um palmo por baixo da rocha, para a pedra cobrir a beira. Nenhum código novo na malha: a água lê o chão que
 * existe e se refaz a cada pincelada.
 *
 * Chão seco cercado de água é ilha (`Agua.ilhas`, 31/12/2026); só o cisco vira água.
 *
 * O contorno é preso às células (`CEDE`): lido de volta, dá as mesmas. Por isso repintar o mesmo lugar não encolhe nem estica a água.
 *
 * A água fica no nível em que o traço começou: para as contas daqui, só ele é chão (`cenaDoNivel`), e os outros níveis são lugar seco. No abismo
 * ela só nasce depois dos degraus da beira. Medidas em quadrados da caverna, salvo onde diz px. Pura.
 */
import { areaComSinal, invertido } from '../../lib/agua/aneis'
import { AGUAS_MAX, LARGURA_DO_RIO, PONTOS_MAX, larguraDoRio, liquidoDa, semCamposVazios } from '../../lib/agua/dados'
import { curvaGuardada, noFioDaAgua, pontoNaAgua } from '../../lib/agua/forma'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { Agua, RegionPoint } from '../../types/map'
import { caixaDosPontos, caixasSeTocam, comprimento, dentroDoContorno, distanciaAoTrecho, entre, enxugar, type Caixa, type Ponto } from '../cidade/contas'
import { DE_OUTRO, cavar, naoEscreve, pincelar, type CenaDaCaverna } from './gestos'
import { ABISMO, CELULAS, CHAO, ROCHA, SEM, cadaCelula, ehAberta, type MedidaDaMalha } from './malha'
import { voltasCruas } from './previa'
import { alargar, curva, tamanhoDaLinha } from './ruido'

/** Até quantas células a água entra por baixo da rocha. */
const SOB_A_ROCHA = 2
/** E a que distância de um chão seco ela não entra: por baixo de parede fina, apareceria do outro lado. */
const LONGE_DO_SECO = 3
/** Quanto o contorno amaciado pode sair do lugar, em células. Abaixo de 0,35 nenhum meio de célula muda de lado. */
const CEDE = 0.3
/** Chão seco cercado, até este tanto de células, vira água: é um cisco, e não uma ilha. */
const CISCO = 9
/** Quão perto da linha do meio do traço a célula já está nele, em quadrados. */
const NA_LINHA = 0.75
/** Menor que isto, em quadrados, não é rio. */
const MENOR_RIO = 1

/** O jeito da água que vai nascer: tudo menos o lugar e a forma dela. */
export type CaraDaAgua = Omit<Agua, 'id' | 'tipo' | 'pontos' | 'piso' | 'recorte' | 'reto' | 'daCaverna' | 'doFundo' | 'secret'>

export interface PincelDaAgua {
  readonly tipo: 'lago' | 'rio'
  readonly cara: CaraDaAgua
  /** Em quadrados. */
  readonly largura: number
  readonly novoId: () => string
}

export interface CenaDaAgua {
  readonly cena: CenaDaCaverna
  readonly piso: number
  /** Px de mundo por quadrado da caverna. */
  readonly grade: number
  /** A casa do mapa, em px de mundo: é nela que a largura do rio se mede. */
  readonly grid: number
  /** As do mapa inteiro, na ordem dele. */
  readonly aguas: readonly Agua[]
}

export interface AguaFeita {
  readonly cena: CenaDaCaverna
  /** O que se cavou junto, em quadrados; `null` = nada. */
  readonly caixa: Caixa | null
  /** A mesma lista que entrou = nenhuma água mudou. */
  readonly aguas: readonly Agua[]
  /** A água em que o pincel mexeu por último. */
  readonly tocada?: string
  readonly aviso?: string
}

const nada = ({ cena, aguas }: CenaDaAgua, aviso?: string): AguaFeita => ({ cena, caixa: null, aguas, ...(aviso === undefined ? {} : { aviso }) })

export const ehDaqui = (agua: Agua, piso: number): boolean => agua.daCaverna === true && pisoDe(agua) === piso

const molhavel = ({ celulas, reservas }: CenaDaCaverna, q: number): boolean => celulas[q] === CHAO && !naoEscreve(reservas[q])

/** A água do abismo começa a esta distância da beira, em células: os degraus dela ficam à vista. Na fenda estreita, à segunda. */
const LONGE_DA_BEIRA: readonly number[] = [5, 2]

/** A cena em que só o nível `nivel` é chão. */
function cenaDoNivel(cena: CenaDaCaverna, nivel: number, longe = 0): CenaDaCaverna {
  if (nivel === CHAO && !cena.celulas.some((v) => ehAberta(v) && v !== CHAO)) return cena
  let celulas = cena.celulas.map((v) => (v === nivel ? CHAO : ehAberta(v) ? SEM : v))
  for (let k = 0; k < longe; k += 1) celulas = semABeira(cena, celulas)
  return { ...cena, celulas }
}

/** Tira do chão a fileira de células que encosta no que não é chão. */
function semABeira({ L, A }: MedidaDaMalha, celulas: Uint8Array): Uint8Array {
  return celulas.map((v, q) => {
    if (v !== CHAO) return v
    const i = q % L
    return (i > 0 && celulas[q - 1] !== CHAO) || (i < L - 1 && celulas[q + 1] !== CHAO) || (q >= L && celulas[q - L] !== CHAO) || (q < L * (A - 1) && celulas[q + L] !== CHAO) ? SEM : v
  })
}

/** O nível em que este lago está: o que mais aparece debaixo dele. */
function cenaDoLago(c: CenaDaAgua, cena: CenaDaCaverna, lago: Agua): CenaDaCaverna {
  const dentro = celulasDoLago(lago, cena, c.grade, c.grid)
  const quantas = [0, 0, 0, 0, 0]
  for (let q = 0; q < dentro.length; q += 1) if (dentro[q] === 1 && ehAberta(cena.celulas[q])) quantas[cena.celulas[q]] += 1
  const maior = Math.max(...quantas)
  return cenaDoNivel(cena, maior === 0 ? CHAO : quantas.indexOf(maior))
}

/** No abismo a cor escurece com a fundura. */
const FUNDURA = 0.55
const maisEscura = (cor: string): string => (/^#[0-9a-f]{6}$/i.test(cor) ? `#${[1, 3, 5].map((k) => Math.round(parseInt(cor.slice(k, k + 2), 16) * FUNDURA).toString(16).padStart(2, '0')).join('')}` : cor)

const celulaDe = ({ L, A }: MedidaDaMalha, [x, y]: Ponto): number => {
  const [i, j] = [Math.floor(x * CELULAS), Math.floor(y * CELULAS)]
  return i < 0 || j < 0 || i >= L || j >= A ? -1 : j * L + i
}

/** As células cujo meio cai na água do lago, fileira por fileira. */
export function celulasDoLago(agua: Agua, { L, A }: MedidaDaMalha, grade: number, grid: number): Uint8Array {
  const dentro = new Uint8Array(L * A)
  const lado = grade / CELULAS
  const fileiras: number[][] = []
  // Par ou ímpar: o anel da ilha (`Agua.ilhas`) tira o chão seco do meio do lago.
  for (const xy of [curvaGuardada(agua, grid), ...(agua.ilhas ?? [])]) {
    const n = xy.length / 2
    for (let k = 0; k < n; k += 1) {
      const u = ((k + 1) % n) * 2
      const [ax, ay, bx, by] = [xy[k * 2] / lado - 0.5, xy[k * 2 + 1] / lado - 0.5, xy[u] / lado - 0.5, xy[u + 1] / lado - 0.5]
      const [de, ate] = ay < by ? [ay, by] : [by, ay]
      for (let j = Math.max(0, Math.ceil(de)); j < ate && j < A; j += 1) (fileiras[j] ??= []).push(ax + ((j - ay) / (by - ay)) * (bx - ax))
    }
  }
  fileiras.forEach((xs, j) => {
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil(xs[k])); i < xs[k + 1] && i < L; i += 1) dentro[j * L + i] = 1
  })
  return dentro
}

const caixaDoLago = (agua: Agua, grade: number, grid: number): Caixa => {
  const xy = curvaGuardada(agua, grid)
  return caixaDosPontos(Array.from({ length: xy.length / 2 }, (_, k): Ponto => [xy[k * 2] / grade, xy[k * 2 + 1] / grade]))
}

/** Os lugares em volta de uma célula até `raio`, do mais perto para o mais longe. */
const emVolta = (raio: number): readonly (readonly [number, number])[] => {
  const lugares: [number, number][] = []
  for (let v = -raio; v <= raio; v += 1) for (let u = -raio; u <= raio; u += 1) if ((u !== 0 || v !== 0) && comprimento(u, v) <= raio + 0.3) lugares.push([u, v])
  return lugares.sort((a, b) => comprimento(...a) - comprimento(...b))
}
const PERTO = emVolta(SOB_A_ROCHA)
const LONGE = emVolta(LONGE_DO_SECO)

/** A água das células abertas, e a que entra por baixo da rocha para a pedra cobrir a beira. */
function comARocha(cena: CenaDaCaverna, abertas: Uint8Array): Uint8Array {
  const { L, A, celulas } = cena
  const olhadas = new Set<number>()
  const servem = new Set<number>()
  for (let q = 0; q < abertas.length; q += 1) {
    if (abertas[q] === 0) continue
    const i = q % L
    const j = (q - i) / L
    for (const [u, v] of PERTO) {
      const [x, y] = [i + u, j + v]
      const r = y * L + x
      if (x < 0 || y < 0 || x >= L || y >= A || celulas[r] !== ROCHA || olhadas.has(r)) continue
      olhadas.add(r)
      // Chão seco, a Sala e o que não é caverna: perto deles a rocha é fina demais para esconder água.
      const seco = LONGE.some(([a, b]) => {
        const [s, t] = [x + a, y + b]
        return s >= 0 && t >= 0 && s < L && t < A && celulas[t * L + s] !== ROCHA && abertas[t * L + s] === 0
      })
      if (!seco) servem.add(r)
    }
  }
  // Só a que encosta na água, direto ou por outra pedra molhada: a solta viraria um laguinho dentro da pedra, que ninguém vê nem apaga.
  const molhadas = abertas.slice()
  for (let entrou = true; entrou; ) {
    entrou = false
    for (const r of servem) {
      const i = r % L
      if (!((i > 0 && molhadas[r - 1] === 1) || (i < L - 1 && molhadas[r + 1] === 1) || molhadas[r - L] === 1 || molhadas[r + L] === 1)) continue
      molhadas[r] = 1
      servem.delete(r)
      entrou = true
    }
  }
  return molhadas
}

/** Os meios dos lados da escadinha, amaciados sem passar de `CEDE`. Cada ponto só depende das células em volta dele. */
function amaciar(cantos: readonly Ponto[]): Ponto[] {
  const n = cantos.length
  const meios = cantos.map(([x, y], k): Ponto => [(x + cantos[(k + 1) % n][0]) / 2, (y + cantos[(k + 1) % n][1]) / 2])
  const janela = Math.min(4, Math.floor((n - 1) / 2))
  const macios = meios.map(([x, y], k): Ponto => {
    let [sx, sy, peso] = [0, 0, 0]
    for (let d = -janela; d <= janela; d += 1) {
      const p = janela + 1 - Math.abs(d)
      const [u, v] = meios[(k + d + n) % n]
      sx += u * p
      sy += v * p
      peso += p
    }
    const [dx, dy] = [sx / peso - x, sy / peso - y]
    const parte = Math.min(1, CEDE / Math.max(1e-9, comprimento(dx, dy)))
    return [x + dx * parte, y + dy * parte]
  })
  // Na parede reta sobra só quem vira: o ponto no meio de um trecho liso não diz nada.
  const noLiso = (k: number): boolean => {
    const [[ax, ay], [bx, by], [cx, cy]] = [macios[(k - 1 + n) % n], macios[k], macios[(k + 1) % n]]
    return Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) < 1e-6
  }
  return macios.filter((_, k) => !noLiso(k))
}

/** Os contornos de fora das células molhadas, em px de mundo, do maior para o menor. O buraco é de quem chama: a pedra a água cobre, a ilha não. */
export function contornos(medida: MedidaDaMalha, molhadas: Uint8Array, caixa: Caixa, grade: number): RegionPoint[][] {
  const lado = grade / CELULAS
  return voltasCruas(medida, (q) => molhadas[q] === 1, caixa)
    .map((cantos) => ({ cantos, area: areaComSinal(cantos.flat()) }))
    .filter(({ area }) => area > 0)
    .sort((a, b) => b.area - a.area)
    .map(({ cantos }) => {
      let pontos = amaciar(cantos)
      for (let folga = 0.1; pontos.length > PONTOS_MAX; folga *= 1.6) pontos = enxugar(pontos, folga)
      return pontos.map(([x, y]) => ({ x: noFioDaAgua(x * lado), y: noFioDaAgua(y * lado) }))
    })
}

/** O lago refeito, e quantas células secas ele cobriu por estar em volta delas. */
interface Formado {
  readonly lagos: readonly Agua[]
  readonly coberto: number
}

/** O lago com estas células abertas; em pedaços, o maior fica com o id. O cisco cercado entra na conta como molhado: assim repintar dá o mesmo. */
function formar(c: CenaDaAgua, cena: CenaDaCaverna, abertas: Uint8Array, base: Agua, novoId: () => string): Formado {
  let coberto = 0
  for (;;) {
    const lagos = contornar(c, cena, abertas, base, novoId)
    let agora = 0
    let deOutros = 0
    for (const lago of lagos) {
      const dentro = celulasDoLago(lago, cena, c.grade, c.grid)
      for (let q = 0; q < dentro.length; q += 1) {
        if (dentro[q] === 0 || abertas[q] === 1 || cena.celulas[q] === ROCHA) continue
        if (molhavel(cena, q)) {
          abertas[q] = 1
          agora += 1
        } else deOutros += 1
      }
    }
    coberto += agora
    if (agora === 0) return { lagos, coberto: coberto + deOutros }
  }
}

function contornar({ grade }: CenaDaAgua, cena: CenaDaCaverna, abertas: Uint8Array, base: Agua, novoId: () => string): Agua[] {
  const { L } = cena
  let [i0, j0, i1, j1] = [Infinity, Infinity, -1, -1]
  for (let q = abertas.indexOf(1); q >= 0; q = abertas.indexOf(1, q + 1)) {
    const i = q % L
    const j = (q - i) / L
    i0 = Math.min(i0, i)
    i1 = Math.max(i1, i)
    j0 = Math.min(j0, j)
    j1 = j
  }
  if (i1 < 0) return []
  const caixa = alargar([i0 / CELULAS, j0 / CELULAS, (i1 + 1) / CELULAS, (j1 + 1) / CELULAS], SOB_A_ROCHA)
  const molhadas = comARocha(cena, abertas)
  const lagos = contornos(cena, molhadas, caixa, grade)
  const ilhas = lagos.map((): number[][] => [])
  for (const anel of contornos(cena, ilhasDeChao(cena, molhadas, caixa), caixa, grade)) {
    // Do menor lago que a cerca: a do laguinho de uma ilha não é do lago em volta dela.
    const dono = lagos.reduce((achou, lago, k) => (pontoNoAnel(lago, anel[0]) ? k : achou), -1)
    if (dono >= 0) ilhas[dono].push(anel.flatMap(({ x, y }) => [x, y]))
  }
  return lagos.map((pontos, k) => semCamposVazios({ ...base, id: k === 0 ? base.id : novoId(), pontos, reto: true, ilhas: ilhas[k] }))
}

const pontoNoAnel = (anel: readonly RegionPoint[], { x, y }: RegionPoint): boolean => {
  let dentro = false
  for (let k = 0, u = anel.length - 1; k < anel.length; u = k, k += 1) if (anel[k].y > y !== anel[u].y > y && x < anel[k].x + ((y - anel[k].y) * (anel[u].x - anel[k].x)) / (anel[u].y - anel[k].y)) dentro = !dentro
  return dentro
}

/** O que a água cerca sem molhar e tem mais chão seco que um cisco. A pedra que está junto vai na ilha: a água não aparece no pé dela. */
function ilhasDeChao(cena: CenaDaCaverna, molhadas: Uint8Array, caixa: Caixa): Uint8Array {
  const { L, A, celulas } = cena
  const [i0, j0, i1, j1] = [Math.max(0, Math.floor(caixa[0] * CELULAS)), Math.max(0, Math.floor(caixa[1] * CELULAS)), Math.min(L, Math.ceil(caixa[2] * CELULAS)) - 1, Math.min(A, Math.ceil(caixa[3] * CELULAS)) - 1]
  const olhadas = molhadas.slice()
  const ilhas = new Uint8Array(L * A)
  for (let j = j0; j <= j1; j += 1) {
    for (let i = i0; i <= i1; i += 1) {
      if (olhadas[j * L + i] === 1) continue
      const parte = [j * L + i]
      olhadas[parte[0]] = 1
      let [seco, solta] = [0, false]
      for (let k = 0; k < parte.length; k += 1) {
        const q = parte[k]
        const u = q % L
        const v = (q - u) / L
        if (celulas[q] !== ROCHA) seco += 1
        // Chegou à borda da caixa do lago: é o lado de fora.
        if (u === i0 || u === i1 || v === j0 || v === j1) solta = true
        for (const [r, cabe] of [[q - 1, u > i0], [q + 1, u < i1], [q - L, v > j0], [q + L, v < j1]] as const) {
          if (!cabe || olhadas[r] === 1) continue
          olhadas[r] = 1
          parte.push(r)
        }
      }
      if (!solta && seco > CISCO) for (const q of parte) ilhas[q] = 1
    }
  }
  return ilhas
}

/** As células abertas de um lago, hoje. */
function abertasDoLago(c: CenaDaAgua, cena: CenaDaCaverna, agua: Agua): Uint8Array {
  const dentro = celulasDoLago(agua, cena, c.grade, c.grid)
  for (let q = 0; q < dentro.length; q += 1) if (dentro[q] === 1 && !molhavel(cena, q)) dentro[q] = 0
  return dentro
}

const lagosPerto = (c: CenaDaAgua, caixa: Caixa): Agua[] => c.aguas.filter((a) => a.tipo === 'lago' && ehDaqui(a, c.piso) && caixasSeTocam(alargar(caixaDoLago(a, c.grade, c.grid), 1), caixa))

/** A lista com cada água da tabela trocada pelo que ficou dela, no mesmo lugar da ordem. */
const trocar = (aguas: readonly Agua[], por: ReadonlyMap<string, readonly Agua[]>, novas: readonly Agua[] = []): Agua[] => [...aguas.flatMap((a) => por.get(a.id) ?? [a]), ...novas]

const CHEIO = 'O mapa já tem o máximo de águas. Apague uma para pintar outra.'

/** Numa área não há começo do traço: vale o nível que mais aparece dentro dela; sem chão nenhum, é a rocha que ela vai cavar. */
function comecoDaArea({ cena }: CenaDaAgua, contorno: readonly Ponto[]): number {
  const doNivel = new Map<number, { quantas: number; readonly q: number }>()
  let rocha = -1
  pincelar(cena, contorno, 0, (q) => {
    const aqui = cena.celulas[q]
    if (!ehAberta(aqui)) {
      if (rocha < 0 && !naoEscreve(cena.reservas[q])) rocha = q
      return
    }
    const nivel = doNivel.get(aqui)
    if (nivel === undefined) doNivel.set(aqui, { quantas: 1, q })
    else nivel.quantas += 1
  }, true)
  return [...doNivel.values()].sort((a, b) => b.quantas - a.quantas)[0]?.q ?? rocha
}

/** O pincel do modo Água. Começou na rocha, cava e molha; começou no chão, só molha o chão. `fechado`: os pontos são o contorno de um lago. */
export function pintarAgua(c: CenaDaAgua, pontos: readonly Ponto[], pincel: PincelDaAgua, fechado = false): AguaFeita {
  const comeco = pontos.length === 0 ? -1 : fechado ? comecoDaArea(c, pontos) : celulaDe(c.cena, pontos[0])
  if (comeco < 0) return nada(c)
  const cavado = ehAberta(c.cena.celulas[comeco]) || c.cena.reservas[comeco] === DE_OUTRO ? { cena: c.cena, caixa: null } : cavar(c.cena, pontos, pincel.largura, fechado)
  const nivel = ehAberta(cavado.cena.celulas[comeco]) ? cavado.cena.celulas[comeco] : CHAO
  if (nivel !== ABISMO) return pintarNoNivel(c, cavado.cena, cenaDoNivel(cavado.cena, nivel), cavado.caixa, pontos, pincel, fechado)
  const noFundo = { ...pincel, cara: { ...pincel.cara, cor: maisEscura(pincel.cara.cor) } }
  for (const longe of LONGE_DA_BEIRA) {
    const cena = cenaDoNivel(cavado.cena, ABISMO, longe)
    let cabe = false
    pincelar(cena, pontos, pincel.largura, (q) => { cabe ||= molhavel(cena, q) }, fechado)
    if (cabe) return pintarNoNivel(c, cavado.cena, cena, cavado.caixa, pontos, noFundo, fechado)
  }
  return nada(c, 'O abismo é estreito demais aqui: pinte mais para o meio dele.')
}

/** `cena` é `inteira` com só o nível do traço como chão. */
function pintarNoNivel(c: CenaDaAgua, inteira: CenaDaCaverna, cena: CenaDaCaverna, caixa: Caixa | null, pontos: readonly Ponto[], pincel: PincelDaAgua, fechado: boolean): AguaFeita {
  if (pincel.tipo === 'rio') return { ...porRio(c, cena, caixa, pontos, pincel), cena: inteira }
  const cobertas = new Set<number>()
  const dentro = pincelar(cena, pontos, pincel.largura, (q) => { if (molhavel(cena, q)) cobertas.add(q) }, fechado)
  if (cobertas.size === 0) return nada(c, 'Pinte no chão da caverna, ou comece na rocha para cavar junto.')
  // O pincel largo passa por cima da parede: o chão do outro lado, que ele não alcança por dentro da pincelada, fica seco. A área foi contornada
  // de propósito: molha tudo o que há nela.
  const alcancadas = fechado ? cobertas : porDentro(cena, cobertas, pontos).alcancadas
  const pintadas = new Uint8Array(cena.celulas.length)
  for (const q of alcancadas) pintadas[q] = 1
  const liquido = liquidoDa(pincel.cara)
  const abertas = pintadas.slice()
  const juntas: Agua[] = []
  const por = new Map<string, readonly Agua[]>()
  for (const lago of lagosPerto(c, dentro)) {
    const dele = abertasDoLago(c, cena, lago)
    if (liquidoDa(lago) === liquido) {
      if (!encosta(cena, dele, pintadas)) continue
      juntas.push(lago)
      for (let q = 0; q < dele.length; q += 1) if (dele[q] === 1) abertas[q] = 1
    } else if (descontar(dele, pintadas)) por.set(lago.id, formar(c, cena, dele, lago, pincel.novoId).lagos)
  }
  const base = juntas[0] ?? nova(c.piso, 'lago', pincel)
  const { lagos } = formar(c, cena, abertas, base, pincel.novoId)
  for (const lago of juntas) por.set(lago.id, lago === base ? lagos : [])
  // A mesma pincelada de novo: a forma volta idêntica, e o gesto não vira um passo do desfazer.
  if (caixa === null && por.size === 1 && juntas.length === 1 && lagos.length === 1 && mesmaForma(lagos[0], base)) return { ...nada(c), tocada: base.id }
  const aguas = trocar(c.aguas, por, juntas.length === 0 ? lagos : [])
  if (aguas.length > AGUAS_MAX) return nada(c, CHEIO)
  return { cena: inteira, caixa, aguas, tocada: base.id }
}

const mesmaForma = (a: Agua, b: Agua): boolean => a.pontos.length === b.pontos.length && a.pontos.every(({ x, y }, k) => x === b.pontos[k].x && y === b.pontos[k].y) && JSON.stringify(a.ilhas ?? []) === JSON.stringify(b.ilhas ?? [])

const nova = (piso: number, tipo: 'lago' | 'rio', { cara, novoId }: PincelDaAgua): Agua => ({ ...cara, id: novoId(), tipo, pontos: [], daCaverna: true, ...(piso === 0 ? {} : { piso }) })

/** O que se pintou cai neste lago ou é vizinho dele? */
function encosta({ L, A }: MedidaDaMalha, dele: Uint8Array, pintadas: Uint8Array): boolean {
  for (let q = pintadas.indexOf(1); q >= 0; q = pintadas.indexOf(1, q + 1)) {
    const i = q % L
    if (dele[q] === 1 || (i > 0 && dele[q - 1] === 1) || (i < L - 1 && dele[q + 1] === 1) || (q >= L && dele[q - L] === 1) || (q < L * (A - 1) && dele[q + L] === 1)) return true
  }
  return false
}

/** Tira de `dele` o que está em `fora`. Falso = nada saiu. */
function descontar(dele: Uint8Array, fora: Uint8Array): boolean {
  let saiu = false
  for (let q = 0; q < dele.length; q += 1) {
    if (dele[q] === 0 || fora[q] === 0) continue
    dele[q] = 0
    saiu = true
  }
  return saiu
}

const emPx = (linha: readonly Ponto[], grade: number): RegionPoint[] => linha.map(([x, y]) => ({ x: noFioDaAgua(x * grade), y: noFioDaAgua(y * grade) }))

function porRio(c: CenaDaAgua, cena: CenaDaCaverna, caixa: Caixa | null, pontos: readonly Ponto[], pincel: PincelDaAgua): AguaFeita {
  const enxuto = enxugar(pontos, 0.4)
  if (enxuto.length < 2 || tamanhoDaLinha(enxuto) < MENOR_RIO) return nada(c, 'Puxe o rio um pouco mais.')
  if (c.aguas.length >= AGUAS_MAX) return nada(c, CHEIO)
  const linha = curva(enxuto, 1.5)
  const largura = entre((pincel.largura * c.grade) / c.grid, LARGURA_DO_RIO.min, LARGURA_DO_RIO.max)
  const rio = semCamposVazios({ ...nova(c.piso, 'rio', pincel), pontos: emPx(linha, c.grade), largura })
  const vaza = doOutroLado(cena, linha, (largura * c.grid) / c.grade / 2)
  return { cena, caixa, aguas: [...c.aguas, rio], tocada: rio.id, ...(vaza ? { aviso: 'O rio apareceu do outro lado da parede. Use um pincel menor.' } : {}) }
}

/** Das células que o traço cobre, as que se alcançam a partir da linha do meio dele sem sair delas; o resto está atrás de rocha. */
function porDentro(cena: CenaDaCaverna, cobertas: ReadonlySet<number>, pontos: readonly Ponto[]): { readonly alcancadas: readonly number[]; readonly sobram: number } {
  const { L } = cena
  const faltam = new Set(cobertas)
  const alcancadas: number[] = []
  const linha = pontos.length > 1 ? pontos : [pontos[0], pontos[0]]
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    cadaCelula(cena, caixaDosPontos([a, b], NA_LINHA), (q, x, y) => { if (distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) <= NA_LINHA && faltam.delete(q)) alcancadas.push(q) })
  }
  // A linha inteira correu por dentro da pedra: vale tudo o que o pincel achou aberto.
  if (alcancadas.length === 0) return { alcancadas: [...cobertas], sobram: 0 }
  for (let k = 0; k < alcancadas.length; k += 1) for (const d of [-1, 1, -L, L]) if (faltam.delete(alcancadas[k] + d)) alcancadas.push(alcancadas[k] + d)
  return { alcancadas, sobram: faltam.size }
}

/** A faixa do rio cai em chão que não está ligado a ele por dentro da própria faixa? */
function doOutroLado(cena: CenaDaCaverna, linha: readonly Ponto[], meia: number): boolean {
  const faixa = new Set<number>()
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    cadaCelula(cena, caixaDosPontos([a, b], meia), (q, x, y) => { if (distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) <= meia && molhavel(cena, q)) faixa.add(q) })
  }
  return porDentro(cena, faixa, linha).sobram > 1
}

/** O Alt do modo Água: tira a água só de onde passa. O lago encolhe, parte em dois ou some; do rio sai o trecho. */
export function tirarAgua(c: CenaDaAgua, pontos: readonly Ponto[], largura: number, novoId: () => string, fechado = false): AguaFeita {
  if (pontos.length === 0) return nada(c)
  const { cena } = c
  const fora = new Uint8Array(cena.celulas.length)
  const dentro = pincelar(cena, pontos, largura, (q) => { fora[q] = 1 }, fechado)
  const por = new Map<string, readonly Agua[]>()
  let fechou = 0
  for (const lago of lagosPerto(c, dentro)) {
    const noNivel = cenaDoLago(c, cena, lago)
    const dele = abertasDoLago(c, noNivel, lago)
    if (!descontar(dele, fora)) continue
    const { lagos, coberto } = formar(c, noNivel, dele, lago, novoId)
    fechou += coberto
    if (lagos.length !== 1 || !mesmaForma(lagos[0], lago)) por.set(lago.id, lagos)
  }
  for (const rio of c.aguas) {
    if (rio.tipo !== 'rio' || !ehDaqui(rio, c.piso)) continue
    const sobra = semOTrecho(c, rio, pontos, largura / 2, novoId, fechado)
    if (sobra !== null) por.set(rio.id, sobra)
  }
  if (por.size === 0) return nada(c, fechou > 0 ? 'É pequeno demais para uma ilha, e a água fechou de novo. Use um pincel maior.' : undefined)
  const aguas = trocar(c.aguas, por)
  return aguas.length > AGUAS_MAX ? nada(c, CHEIO) : { cena, caixa: null, aguas }
}

/** O rio sem o trecho debaixo do pincel; `null` = o pincel não passou nele. */
function semOTrecho({ grade, grid }: CenaDaAgua, rio: Agua, traco: readonly Ponto[], raio: number, novoId: () => string, fechado: boolean): Agua[] | null {
  const xy = curvaGuardada(rio, grid)
  // Encostar na margem já conta: ninguém mira na linha do meio.
  const alcance = raio + (larguraDoRio(rio) * grid) / grade / 4
  const linha = traco.length > 1 ? traco : [traco[0], traco[0]]
  const debaixo = (x: number, y: number): boolean => fechado ? dentroDoContorno(traco, x, y) : linha.some(([bx, by], k) => k > 0 && distanciaAoTrecho(x, y, linha[k - 1][0], linha[k - 1][1], bx, by) <= alcance)
  const pedacos: Ponto[][] = [[]]
  let saiu = false
  for (let k = 0; k + 1 < xy.length; k += 2) {
    const [x, y] = [xy[k] / grade, xy[k + 1] / grade]
    if (!debaixo(x, y)) pedacos[pedacos.length - 1].push([x, y])
    else {
      saiu = true
      if (pedacos[pedacos.length - 1].length > 0) pedacos.push([])
    }
  }
  if (!saiu) return null
  // O rio partido não dá mais a volta.
  const { anel: _anel, ...aberto } = rio
  return pedacos.filter((p) => p.length > 1 && tamanhoDaLinha(p) >= MENOR_RIO).map((p, k) => semCamposVazios({ ...aberto, id: k === 0 ? rio.id : novoId(), pontos: emPx(enxugar(p, 0.08), grade) }))
}

/** A água da Caverna neste ponto do andar (px de mundo): a que está por cima. */
export function aguaDaCavernaNoPonto(aguas: readonly Agua[] | undefined, piso: number, grid: number, p: RegionPoint): Agua | null {
  let achada: Agua | null = null
  for (const a of aguas ?? []) if (ehDaqui(a, piso) && pontoNaAgua(a, grid, p.x, p.y)) achada = a
  return achada
}

/** O contorno de uma água, para o fio dourado de quem está sob o mouse: o lago fechado, o rio pela linha do meio. Em px de mundo. */
export function contornoDaAgua(agua: Agua, grid: number): readonly number[] {
  const xy = curvaGuardada(agua, grid)
  return agua.tipo === 'rio' || areaComSinal(xy) >= 0 ? xy : invertido(xy)
}

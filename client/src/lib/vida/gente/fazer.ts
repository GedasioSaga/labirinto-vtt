import type { MapData, Prop } from '../../../types/map'
import type { FazerDaGente } from '../../../types/mapa/genteDeFundo'
import { festaDoLugar, type PalcoDaFesta } from '../../../regras/populacao/enfeites/festaViva'
import { noMundo } from '../../../regras/populacao/enfeites/noMundo'
import { mapaDoPiso } from '../../pisos'
import { movelServe } from '../jeitos/moveis'
import { type AceitaPonto, noContorno, pontoQueServe, type SalaDaVida, sortearPontoNaSala } from '../sala'
import type { Ponto, Sorte } from '../tipos'

/**
 * O QUE A GENTE FAZ (R1.1 da rotina de NPC), o `ponto` do protótipo (`docs/design/imersao/rotina/gente.js`): para onde
 * cada figurante vai, por área.
 * - passeia: um ponto livre sorteado da sala.
 * - assiste: em meia roda na frente do que se vê (o objeto da sala mais perto do meio dela; sem objeto, o meio), de 1,8
 *   a 5,8 casas, olhando para lá, e fica 12 s.
 * - trabalha: ao lado de um objeto da sala (a bancada antes; sem ela, qualquer um), olhando para ele, e fica 7 s.
 * - fila: em fila na frente do balcão (até 9 por coluna), olhando para ele, e fica 12 s.
 * - feira (B8, só com o evento ligado; o mestre não escolhe): 1 em cada 6 atende atrás de uma banca da sala; dos outros, uma
 *   parte passeia e o resto escolhe uma banca e espera na frente dela.
 * - festa (30/12/2026, só com os enfeites dela no lugar; o mestre não escolhe): 4 em cada 10 dançam em volta do fogo ou do mastro, 5 veem quem
 *   toca, em meia roda na frente do palco, e o resto passeia.
 * Sem lugar para o que faz (sala sem balcão, tudo ocupado), passeia. Puro: a sorte entra por parâmetro.
 */

export interface AlvoDoFazer {
  ponto: Ponto
  /** Para onde olha ao chegar, em radianos; ausente = como chegou. */
  olha?: number
  /** Quanto fica ali, em ms (sem isto, a espera comum do passeio). */
  esperaMs?: number
}

/** O que o passo faz com a área: o que ela diz ou, com o evento ligado, a feira ou a festa. */
export type FazerDoPasso = FazerDaGente | 'feira' | 'festa'

const TENTATIVAS = 14
const ESPERA_ASSISTINDO_MS = 12000
const ESPERA_TRABALHANDO_MS = 7000
/** A fila: uma pessoa a cada 0,8 casa, 9 por coluna, colunas a 0,9 casa. */
const PASSO_DA_FILA = 0.8
const POR_COLUNA = 9
const ENTRE_COLUNAS = 0.9
/** A feira: um feirante a cada 6 pessoas, a parte que só passeia, quantos esperam em cada banca e quanto o feirante fica. */
const UM_FEIRANTE_A_CADA = 6
const PASSEIAM_NA_FEIRA = 0.35
const POR_BANCA = 5
const ESPERA_NA_BANCA_MS = 20_000
/** O feirante fica a isto da beira de trás da banca, em casas. */
const ATRAS_DA_BANCA_CASAS = 0.45
/** A festa: de cada 10, os primeiros dançam na roda e os seguintes, até este, ficam diante do palco. Sem um dos dois, o outro fica com todos. */
const NA_RODA_DE_10 = 4
const ATE_O_PALCO_DE_10 = 9
/** Quem dança anda este tanto da volta por vez, sempre para o mesmo lado, e quase não para. */
const VOLTA_NA_RODA = { minima: (35 * Math.PI) / 180, sorte: (25 * Math.PI) / 180 } as const
const ESPERA_NA_RODA_MS = 350
/** A roda fica a isto da peça do meio, em casas, com esta largura; mais longe que `perto`, ele entra em qualquer ponto dela. */
const RODA_CASAS = { longe: 1.1, largura: 0.9, perto: 2.5 } as const
/** A plateia: a abertura da meia roda (de cada lado) e de quantas a quantas casas da frente do palco. */
const PLATEIA = { abertura: 1.15, minima: 1.5, sorte: 3.6 } as const

/** Quantos pontos quem passeia na rua compara antes de ir ao mais longe. */
const PASSEIOS_OLHADOS_NA_RUA = 4

/** Os objetos da sala (no piso dela). */
function objetosDaSala(map: MapData, sala: SalaDaVida): Prop[] {
  return mapaDoPiso(map, sala.piso).props.filter((p) => noContorno(sala, p))
}

/** O meio da caixa da sala; na rua torta ele cairia fora dela, e vale a casa mais perto. */
function meioDaSala(sala: SalaDaVida): Ponto {
  if (sala.rua !== undefined) return sala.rua.meio
  const xs = sala.sala.points.map((p) => p.x)
  const ys = sala.sala.points.map((p) => p.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

function assistir(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, _vez: number, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  const meio = meioDaSala(sala)
  const objetos = objetosDaSala(map, sala)
  const foco = objetos.reduce<Ponto>((melhor, o) => (Math.hypot(o.x - meio.x, o.y - meio.y) < Math.hypot(melhor.x - meio.x, melhor.y - meio.y) ? o : melhor), objetos[0] ?? meio)
  const g = map.grid
  for (let k = 0; k < TENTATIVAS; k += 1) {
    const a = Math.PI * (0.08 + sorte() * 0.84)
    const d = (1.8 + sorte() * 4) * g
    const ponto = { x: foco.x + Math.cos(a) * d * 1.1, y: foco.y + 0.6 * g + Math.sin(a) * d }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: Math.atan2(foco.y - ponto.y, foco.x - ponto.x), esperaMs: ESPERA_ASSISTINDO_MS }
  }
  return null
}

function trabalhar(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, _vez: number, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  const objetos = objetosDaSala(map, sala)
  const bancadas = objetos.filter((o) => movelServe(o, 'trabalha'))
  const lista = bancadas.length > 0 ? bancadas : objetos
  const g = map.grid
  for (let k = 0; k < TENTATIVAS && lista.length > 0; k += 1) {
    const o = lista[Math.floor(sorte() * lista.length)]
    if (o === undefined) continue
    const x = o.x - o.width / 2 - 0.5 * g + sorte() * (o.width + g)
    const y = sorte() < 0.5 ? o.y - o.height / 2 - 0.5 * g : o.y + o.height / 2 + 0.5 * g
    const ponto = { x, y }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: Math.atan2(o.y - y, o.x - x), esperaMs: ESPERA_TRABALHANDO_MS }
  }
  return null
}

function fila(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, vez: number, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  const balcao = objetosDaSala(map, sala).find((o) => movelServe(o, 'atende'))
  if (balcao === undefined) return null
  const g = map.grid
  for (let k = 0; k < TENTATIVAS; k += 1) {
    const n = (vez + k) % (POR_COLUNA * 4)
    const coluna = Math.floor(n / POR_COLUNA)
    const x = balcao.x - coluna * ENTRE_COLUNAS * g + (sorte() - 0.5) * 0.2 * g
    const y = balcao.y + balcao.height / 2 + 0.7 * g + (n % POR_COLUNA) * PASSO_DA_FILA * g
    const ponto = { x, y }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: -Math.PI / 2, esperaMs: ESPERA_ASSISTINDO_MS }
  }
  return null
}

/** Atrás de uma banca (o feirante, pelo número dele) ou na frente de uma sorteada; `null` = sem banca, sem lugar ou é dos que passeiam. */
function naFeira(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, vez: number, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  const bancas = objetosDaSala(map, sala).filter((o) => movelServe(o, 'atende'))
  if (bancas.length === 0) return null
  const g = map.grid
  const dele = vez % UM_FEIRANTE_A_CADA === 0 ? bancas[Math.floor(vez / UM_FEIRANTE_A_CADA) % bancas.length] : undefined
  if (dele !== undefined) {
    const ponto = { x: dele.x, y: dele.y - dele.height / 2 - ATRAS_DA_BANCA_CASAS * g }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: Math.PI / 2, esperaMs: ESPERA_NA_BANCA_MS }
  }
  if (sorte() < PASSEIAM_NA_FEIRA) return null
  for (let k = 0; k < TENTATIVAS; k += 1) {
    const banca = bancas[Math.floor(sorte() * bancas.length)]
    if (banca === undefined) continue
    const x = banca.x + (sorte() - 0.5) * 0.3 * g
    const y = banca.y + banca.height / 2 + 0.7 * g + Math.floor(sorte() * POR_BANCA) * PASSO_DA_FILA * g
    const ponto = { x, y }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: -Math.PI / 2, esperaMs: ESPERA_ASSISTINDO_MS }
  }
  return null
}

/** O próximo ponto de quem dança: um pedaço da volta adiante de onde ele está, olhando para o meio. */
function naRoda(sala: SalaDaVida, { meio, raio }: { meio: Ponto; raio: number }, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined, de: Ponto | undefined): AlvoDoFazer | null {
  const g = sala.grid
  const dentro = de !== undefined && Math.hypot(de.x - meio.x, de.y - meio.y) < raio + RODA_CASAS.perto * g ? Math.atan2(de.y - meio.y, de.x - meio.x) : null
  for (let k = 0; k < TENTATIVAS; k += 1) {
    // Um trecho tapado se pula: a tentativa seguinte vai mais adiante na volta.
    const a = dentro === null ? sorte() * Math.PI * 2 : dentro + (k + 1) * (VOLTA_NA_RODA.minima + sorte() * VOLTA_NA_RODA.sorte)
    const d = raio + (RODA_CASAS.longe + sorte() * RODA_CASAS.largura) * g
    const ponto = { x: meio.x + Math.cos(a) * d, y: meio.y + Math.sin(a) * d }
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: a + Math.PI, esperaMs: ESPERA_NA_RODA_MS }
  }
  return null
}

/** Na meia roda diante do palco, virado para quem toca. */
function dianteDoPalco(sala: SalaDaVida, { meio, giro, fundo }: PalcoDaFesta, folga: number, sorte: Sorte, aceita: AceitaPonto | undefined): AlvoDoFazer | null {
  for (let k = 0; k < TENTATIVAS; k += 1) {
    const a = (sorte() * 2 - 1) * PLATEIA.abertura
    const d = fundo / 2 + (PLATEIA.minima + sorte() * PLATEIA.sorte) * sala.grid
    const ponto = noMundo(meio, giro, { x: Math.sin(a) * d, y: Math.cos(a) * d })
    if (pontoQueServe(sala, ponto, folga, aceita)) return { ponto, olha: Math.atan2(meio.y - ponto.y, meio.x - ponto.x), esperaMs: ESPERA_ASSISTINDO_MS }
  }
  return null
}

function naFesta(map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, vez: number, aceita: AceitaPonto | undefined, de: Ponto | undefined): AlvoDoFazer | null {
  const festa = festaDoLugar(map, sala.sala.id)
  // Só com varais, ou com o palco e a roda apagados: juntam-se no meio.
  if (festa === null || (festa.palco === null && festa.roda === null)) return assistir(map, sala, folga, sorte, vez, aceita)
  const parte = vez % 10
  if (parte >= ATE_O_PALCO_DE_10) return null
  if (festa.roda !== null && (parte < NA_RODA_DE_10 || festa.palco === null)) return naRoda(sala, festa.roda, folga, sorte, aceita, de)
  return festa.palco === null ? null : dianteDoPalco(sala, festa.palco, folga, sorte, aceita)
}

type Escolha = (map: MapData, sala: SalaDaVida, folga: number, sorte: Sorte, vez: number, aceita: AceitaPonto | undefined, de: Ponto | undefined) => AlvoDoFazer | null
const FAZERES: Readonly<Record<FazerDoPasso, Escolha>> = { passeia: () => null, assiste: assistir, trabalha: trabalhar, fila, feira: naFeira, festa: naFesta }

/**
 * Para onde o figurante vai agora, pelo que a área faz; `null` = nem passear dá (sala sem ponto livre). `aceita` é o
 * trecho que ele alcança (ou, ao nascer, o pedaço da porta): o ponto fora dele não serve. Ausente = todo ponto livre.
 * `de`: onde ele está. Na rua, quem passeia vai ao mais longe de uns poucos pontos, e a multidão segue o comprido dela.
 */
export function alvoDoFazer(map: MapData, sala: SalaDaVida, fazer: FazerDoPasso, folga: number, sorte: Sorte, vez: number, aceita?: AceitaPonto, de?: Ponto): AlvoDoFazer | null {
  const doFazer = FAZERES[fazer](map, sala, folga, sorte, vez, aceita, de)
  if (doFazer !== null) return doFazer
  const sorteados = Array.from({ length: sala.rua === undefined || de === undefined ? 1 : PASSEIOS_OLHADOS_NA_RUA }, () => sortearPontoNaSala(sala, folga, sorte, aceita))
  const longe = (p: Ponto | null): number => (p === null || de === undefined ? 0 : Math.hypot(p.x - de.x, p.y - de.y))
  const ponto = sorteados.reduce((melhor, p) => (melhor === null || longe(p) > longe(melhor) ? p : melhor))
  return ponto === null ? null : { ponto }
}

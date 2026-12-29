import { ehMovelDasSalas, MOVEIS_DAS_SALAS } from './doMovelDeImagem/todos'
import { eixoDoMuro, lerTracadoDoMuro, type PontoDoMuro } from './muroDeFogo'

/**
 * OS FIOS (25/12/2026, pedido do dono: a torre, os "fios" e os painéis da Marinha): peças de linha. O mestre as traça como
 * o muro de fogo, e a linha mora no mesmo campo (`Prop.tracado`, em frações da caixa).
 *
 * - `esticado`: vai de poste em poste, com a barriga do peso em cada vão. A ponta e os cantos encaixam no poste perto.
 * - `chao`: o cabo grosso que faz curva.
 *
 * - `cordao` (26/12/2026, o Cassino): o cordão de veludo, com um poste em cada ponto (`cordao.ts`).
 *
 * Nenhum barra a passagem. Pura: sem Pixi, sem store, sem DOM.
 */
export type JeitoDoFio = 'esticado' | 'chao' | 'cordao'

/** O jeito do fio, ou `null` = o tipo não é fio. */
export function jeitoDoFio(tipo: string | undefined): JeitoDoFio | null {
  return ehMovelDasSalas(tipo) ? (MOVEIS_DAS_SALAS[tipo].fio ?? null) : null
}

/** O objeto que o mestre TRAÇA no mapa, em vez de pôr com um clique: o muro de fogo e os fios. */
export function ehObjetoTracado(tipo: string | undefined): boolean {
  return tipo === 'muroDeFogo' || jeitoDoFio(tipo) !== null
}

/** Quanto da meia faixa responde ao clique: a caixa do fio é folgada para o desenho caber, e o clique é só junto dele. */
const MEIA_DO_CLIQUE: Readonly<Record<JeitoDoFio, number>> = { esticado: 0.8, chao: 0.4, cordao: 0.5 }

export function meiaDoClique(tipo: string | undefined, meia: number): number {
  const jeito = jeitoDoFio(tipo)
  return jeito === null ? meia : meia * MEIA_DO_CLIQUE[jeito]
}

/** Os postes em que o fio esticado prende: o da Marinha e o da rua de hoje. Os dois têm a travessa no mesmo lugar do desenho. */
export function ehPosteDeFio(tipo: string | undefined): boolean {
  return tipo === 'posteDeFio' || tipo === 'posteDeRede'
}

/**
 * O poste segura o fio? O de travessa partida não tem mais onde prender (28/12/2026): a ponta passa por ele solta. O fio que já
 * estava preso num mapa salvo fica onde está, e só deixa de andar junto com o poste.
 */
export function seguraOFio(poste: { readonly mobilia?: string; readonly mobiliaVersao?: string }): boolean {
  return ehPosteDeFio(poste.mobilia) && poste.mobiliaVersao !== 'quebrado'
}

/** Até onde a ponta procura o poste, em casas do meio dele: o clique em qualquer parte do poste encaixa (o canto fica a 0,71). */
const ALCANCE_DO_ENCAIXE = 0.75
/** O fio que volta por onde veio não tem direção no canto. */
const MEIA_VOLTA = 0.01
/** Onde fica a travessa no desenho do poste, em casas acima do meio da pegada. */
const TRAVESSA_ACIMA = 0.13

interface PosteNoMapa {
  readonly id: string
  readonly locked?: boolean
  readonly mobilia?: string
  readonly mobiliaVersao?: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly rotation?: number
}

/** O poste mais perto de um canto do traço, dentro do alcance do encaixe. */
function posteDoCanto(ponto: PontoDoMuro, objetos: readonly PosteNoMapa[], grade: number): PosteNoMapa | null {
  let perto: PosteNoMapa | null = null
  let menor = ALCANCE_DO_ENCAIXE * grade
  for (const objeto of objetos) {
    if (!seguraOFio(objeto)) continue
    const longe = Math.hypot(objeto.x - ponto.x, objeto.y - ponto.y)
    if (longe > menor) continue
    menor = longe
    perto = objeto
  }
  return perto
}

/** Há um poste onde a ponta do fio encaixa a partir deste ponto? */
export function encaixaNumPoste(ponto: PontoDoMuro, objetos: readonly PosteNoMapa[], grade: number): boolean {
  return posteDoCanto(ponto, objetos, grade) !== null
}

/**
 * O giro novo dos postes que o traço encontra, para a travessa cruzar o fio (na curva, pelo meio do ângulo): id -> graus.
 * Só vira quem ainda está reto como nasceu: o poste que o mestre girou, e o travado, ficam como ele pôs.
 */
export function girosDosPostes(pontos: readonly PontoDoMuro[], objetos: readonly PosteNoMapa[], grade: number): Map<string, number> {
  const giros = new Map<string, number>()
  const lugares = pontos.map((ponto) => posteDoCanto(ponto, objetos, grade) ?? ponto)
  pontos.forEach((ponto, i) => {
    const poste = posteDoCanto(ponto, objetos, grade)
    if (poste === null || poste.locked === true || (poste.rotation ?? 0) !== 0 || giros.has(poste.id)) return
    let x = 0
    let y = 0
    for (const [a, b] of [[lugares[i - 1], lugares[i]], [lugares[i], lugares[i + 1]]]) {
      const longe = a === undefined || b === undefined ? 0 : Math.hypot(b.x - a.x, b.y - a.y)
      if (longe === 0) continue
      x += (b.x - a.x) / longe
      y += (b.y - a.y) / longe
    }
    if (Math.hypot(x, y) < MEIA_VOLTA) return
    // De -89 a 90: o poste nunca fica de cabeça para baixo.
    const cruzado = Math.round((Math.atan2(y, x) * 180) / Math.PI) + 90
    const giro = cruzado > 90 ? cruzado - 180 : cruzado
    if (giro !== 0) giros.set(poste.id, (giro + 360) % 360)
  })
  return giros
}

/** Os objetos com o giro novo de quem o fio virou. */
export function comGiros<T extends { readonly id: string }>(objetos: readonly T[], giros: ReadonlyMap<string, number>): T[] {
  return objetos.map((objeto) => (giros.has(objeto.id) ? { ...objeto, rotation: giros.get(objeto.id) } : objeto))
}

/** O ponto da travessa onde o fio encaixa, com o giro do poste. */
export function travessaDoPoste(poste: Pick<PosteNoMapa, 'x' | 'y' | 'height' | 'rotation'>): PontoDoMuro {
  const giro = ((poste.rotation ?? 0) * Math.PI) / 180
  const acima = TRAVESSA_ACIMA * poste.height
  return { x: poste.x + Math.sin(giro) * acima, y: poste.y - Math.cos(giro) * acima }
}

/** O traço com cada canto encaixado na travessa do poste mais perto; longe de todo poste, o canto fica onde está. */
export function encaixarNosPostes(pontos: readonly PontoDoMuro[], objetos: readonly PosteNoMapa[], grade: number): PontoDoMuro[] {
  return pontos.map((ponto) => {
    // O mesmo poste que `girosDosPostes` vira: medido pela travessa, o poste virava e a ponta ficava solta ao lado dele.
    const poste = posteDoCanto(ponto, objetos, grade)
    return poste === null ? ponto : travessaDoPoste(poste)
  })
}

/** Os cabos do fio esticado, em casas para cada lado da linha: um por isolador da travessa. */
const CABOS = [-0.353, -0.2, 0.2, 0.353] as const
/** A barriga: cresce com o vão e para no teto, senão o vão comprido encostava no chão. */
const BARRIGA_POR_CASA = 0.035
const BARRIGA_MAXIMA = 0.32
const PASSOS_POR_CASA = 3
const PASSOS_NO_VAO = { min: 8, max: 48 } as const

/** Um ponto do cabo no referencial do objeto; `barriga` = quanto ele desceu ali, em px. */
export interface PontoDoCabo {
  readonly x: number
  readonly y: number
  readonly barriga: number
}

/** A direção de través em cada canto: a média dos dois vãos, para o cabo não pular de lado no poste. */
function traveses(pontos: readonly PontoDoMuro[]): PontoDoMuro[] {
  const dosVaos = pontos.slice(1).map((b, i) => {
    const a = pontos[i]
    const longe = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { x: -(b.y - a.y) / longe, y: (b.x - a.x) / longe }
  })
  return pontos.map((_ponto, i) => {
    const antes = dosVaos[Math.max(0, i - 1)]
    const depois = dosVaos[Math.min(dosVaos.length - 1, i)]
    const x = antes.x + depois.x
    const y = antes.y + depois.y
    const longe = Math.hypot(x, y)
    // A volta inteira (o fio que volta pelo mesmo caminho) não tem través do meio.
    return longe < 1e-6 ? depois : { x: x / longe, y: y / longe }
  })
}

/** Cada cabo do fio esticado, de ponta a ponta, na unidade de `largura` e `altura`; `casa` = quanto vale uma casa nela. */
export function cabosEsticados(largura: number, altura: number, tracado: readonly PontoDoMuro[] | undefined, casa: number): PontoDoCabo[][] {
  const eixo = eixoDoMuro(largura, altura, tracado === undefined ? undefined : lerTracadoDoMuro(tracado))
  if (eixo === null || !(casa > 0)) return []
  const { pontos } = eixo
  const lados = traveses(pontos)
  return CABOS.map((lado) => {
    const cabo: PontoDoCabo[] = []
    for (let i = 1; i < pontos.length; i += 1) {
      const a = pontos[i - 1]
      const b = pontos[i]
      const vao = Math.hypot(b.x - a.x, b.y - a.y) / casa
      const fundo = Math.min(BARRIGA_MAXIMA, vao * BARRIGA_POR_CASA) * casa
      const passos = Math.min(PASSOS_NO_VAO.max, Math.max(PASSOS_NO_VAO.min, Math.ceil(vao * PASSOS_POR_CASA)))
      for (let k = i === 1 ? 0 : 1; k <= passos; k += 1) {
        const t = k / passos
        const barriga = 4 * fundo * t * (1 - t)
        const nx = lados[i - 1].x + (lados[i].x - lados[i - 1].x) * t
        const ny = lados[i - 1].y + (lados[i].y - lados[i - 1].y) * t
        cabo.push({ x: a.x + (b.x - a.x) * t + nx * lado * casa, y: a.y + (b.y - a.y) * t + ny * lado * casa + barriga, barriga })
      }
    }
    return cabo
  })
}

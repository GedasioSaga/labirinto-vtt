/**
 * DAS LINHAS AOS BLOCOS (28/12/2026): o que se desenha dos trilhos, em blocos de 8 x 8 casas. O mestre e a jogadora desenham os mesmos
 * blocos; o dela passa antes pelo que ela conhece (`lib/nevoa/trilhosParaJogador.ts`). Pura.
 *
 * Nada aqui depende de quanto a linha mede: a amostra e o dormente contam dentro de cada vão entre dois pontos. Assim, esticar a linha
 * longe dela não muda nenhum byte do que a jogadora já tem.
 */
import type { BlocoDeTrilhos, JeitoDoTrecho, Trilho } from '../../types/mapa/ferrovia'
import { CASAS_DO_BLOCO } from '../bordas/bloco'
import { gravarBlocoDeTrilhos, PONTOS_POR_TIRA, type DormenteDoTrilho, type PecasDoBloco, type PortalDoTrilho, type TiraDeTrilho } from './blocoDeTrilhos'
import { linhaDoTrilho, lugarNaLinha, maisPerto, posDoS, type LinhaDoTrilho } from './linha'
import { malhaDosTrilhos } from './malha'
import { comprimentoDoDormente, ENTRE_DORMENTES, LARGURA_DO_DORMENTE } from './tabelas'
import { jeitoNaPos } from './trechos'

interface DormenteNaLinha {
  s: number
  x: number
  y: number
  ang: number
  jeito: JeitoDoTrecho | null
}

interface PecasDaLinha {
  linha: LinhaDoTrilho
  /** Por bloco. */
  tiras: Map<string, TiraDeTrilho[]>
  portais: Map<string, PortalDoTrilho[]>
  dormentes: DormenteNaLinha[]
  dormentesDoBloco: Map<string, number[]>
  blocos: Set<string>
}

const blocoDe = (x: number, y: number, grid: number): string => `${Math.floor(x / (CASAS_DO_BLOCO * grid))},${Math.floor(y / (CASAS_DO_BLOCO * grid))}`

function por<T>(mapa: Map<string, T[]>, chave: string, item: T): void {
  const lista = mapa.get(chave)
  if (lista === undefined) mapa.set(chave, [item])
  else lista.push(item)
}

function tirasDaLinha(trilho: Trilho, linha: LinhaDoTrilho, grid: number): Pick<PecasDaLinha, 'tiras' | 'portais'> {
  const { xy, pos, ang } = linha
  const tiras = new Map<string, TiraDeTrilho[]>()
  const portais = new Map<string, PortalDoTrilho[]>()
  const jeitos: (JeitoDoTrecho | null)[] = []
  let aberta: { bloco: string; tira: TiraDeTrilho } | null = null
  for (let i = 0; i + 2 < pos.length; i += 2) {
    const bloco = blocoDe(xy[i * 2 + 2], xy[i * 2 + 3], grid)
    const jeito = jeitoNaPos(trilho.trechos, pos[i + 1])
    jeitos.push(jeito)
    if (aberta === null || aberta.bloco !== bloco || aberta.tira.jeito !== jeito || aberta.tira.xy.length >= PONTOS_POR_TIRA * 2) {
      const tira: TiraDeTrilho = { tipo: trilho.tipo, bitola: trilho.bitola, jeito, xy: [xy[i * 2], xy[i * 2 + 1]], angDe: ang[i], angAte: ang[i] }
      aberta = { bloco, tira }
      por(tiras, bloco, tira)
    }
    aberta.tira.xy.push(xy[i * 2 + 4], xy[i * 2 + 5])
    aberta.tira.angAte = ang[i + 2]
  }
  const portal = (i: number, antes: JeitoDoTrecho | null, depois: JeitoDoTrecho | null): void => {
    if (antes === depois) return
    const oQue = antes === 'tunel' || depois === 'tunel' ? 'boca' : 'cabeceira'
    const adiante = oQue === 'boca' ? depois === 'tunel' : depois === 'ponte'
    por(portais, blocoDe(xy[i * 2], xy[i * 2 + 1], grid), {
      oQue,
      x: xy[i * 2],
      y: xy[i * 2 + 1],
      ang: ang[i] + (adiante ? 0 : Math.PI),
      bitola: trilho.bitola,
      tipo: trilho.tipo,
    })
  }
  for (let k = 1; k < jeitos.length; k += 1) portal(k * 2, jeitos[k - 1], jeitos[k])
  if (linha.fechada && jeitos.length > 1) portal(0, jeitos[jeitos.length - 1], jeitos[0])
  return { tiras, portais }
}

function dormentesDaLinha(trilho: Trilho, linha: LinhaDoTrilho, grid: number): DormenteNaLinha[] {
  const saida: DormenteNaLinha[] = []
  let doVao = 0
  for (let i = 1; i < linha.pos.length; i += 1) {
    if (!Number.isInteger(linha.pos[i])) continue
    const [s0, s1] = [linha.s[doVao], linha.s[i]]
    const quantos = Math.round((s1 - s0) / (ENTRE_DORMENTES * grid))
    // Curto demais para um dormente: o pedaço soma com o vão seguinte. Vários deles juntos deixavam casas de linha sem nenhum.
    if (quantos === 0) continue
    doVao = i
    for (let k = 0; k < quantos; k += 1) {
      const s = s0 + ((s1 - s0) * (k + 0.5)) / quantos
      saida.push({ s, ...lugarNaLinha(linha, s), jeito: jeitoNaPos(trilho.trechos, posDoS(linha, s)) })
    }
  }
  return saida
}

const pecasGuardadas = new WeakMap<Trilho, { grid: number; pecas: PecasDaLinha }>()

function pecasDaLinha(trilho: Trilho, grid: number): PecasDaLinha {
  const antes = pecasGuardadas.get(trilho)
  if (antes !== undefined && antes.grid === grid) return antes.pecas
  const linha = linhaDoTrilho(trilho, grid)
  const { tiras, portais } = tirasDaLinha(trilho, linha, grid)
  const dormentes = dormentesDaLinha(trilho, linha, grid)
  const dormentesDoBloco = new Map<string, number[]>()
  dormentes.forEach((d, i) => por(dormentesDoBloco, blocoDe(d.x, d.y, grid), i))
  const pecas = { linha, tiras, portais, dormentes, dormentesDoBloco, blocos: new Set([...tiras.keys(), ...portais.keys(), ...dormentesDoBloco.keys()]) }
  pecasGuardadas.set(trilho, { grid, pecas })
  return pecas
}

/** O dormente que mudou por causa de outra linha: outro lugar e outro comprimento, ou `null`, que é não ter nenhum. */
type Ajuste = { x: number; y: number; comp: number } | null
type Ajustes = Map<string, Map<number, Ajuste>>

/** No desvio, um dormente só segura os dois caminhos; no cruzamento, uma das duas linhas perde os que cairiam em cima da outra. */
function ajustesDosDormentes(trilhos: readonly Trilho[], grid: number): Ajustes {
  const ajustes: Ajustes = new Map()
  const porId = new Map(trilhos.map((t) => [t.id, t]))
  const mudar = (id: string, i: number, ajuste: Ajuste): void => {
    const daLinha = ajustes.get(id) ?? new Map<number, Ajuste>()
    // O que já saiu não volta.
    if (daLinha.get(i) !== null) daLinha.set(i, ajuste)
    ajustes.set(id, daLinha)
  }
  const { desvios, cruzamentos } = malhaDosTrilhos(trilhos, grid)
  for (const d of desvios) {
    const [ramo, principal] = [porId.get(d.ramo), porId.get(d.principal)]
    if (ramo === undefined || principal === undefined) continue
    const [doRamo, daPrincipal] = [pecasDaLinha(ramo, grid), pecasDaLinha(principal, grid)]
    const comp = comprimentoDoDormente(principal.bitola)
    const abertura: { s: number; lado: number }[] = [{ s: d.s, lado: 0 }]
    const n = doRamo.dormentes.length
    for (let k = 0; k < n; k += 1) {
      const i = d.ponta === 'comeco' ? k : n - 1 - k
      const dormente = doRamo.dormentes[i]
      const perto = maisPerto(daPrincipal.linha, dormente)
      if (dormente.jeito === 'tunel' || perto === null || perto.distancia >= comp * grid) break
      if (jeitoNaPos(principal.trechos, posDoS(daPrincipal.linha, perto.s)) === 'tunel') break
      const la = lugarNaLinha(daPrincipal.linha, perto.s)
      const lado = Math.cos(la.ang) * (dormente.y - la.y) - Math.sin(la.ang) * (dormente.x - la.x)
      // Atravessado, o dormente do ramo só sai de cima do leito da principal.
      if (d.suave || perto.distancia < ((comp + LARGURA_DO_DORMENTE) / 2) * grid) mudar(d.ramo, i, null)
      abertura.push({ s: perto.s, lado })
    }
    if (!d.suave || abertura.length < 2) continue
    abertura.sort((a, b) => a.s - b.s)
    const [de, ate] = [abertura[0].s, abertura[abertura.length - 1].s]
    daPrincipal.dormentes.forEach((dormente, i) => {
      if (dormente.s < de || dormente.s > ate) return
      const depois = Math.max(1, abertura.findIndex((a) => a.s >= dormente.s))
      const [a, b] = [abertura[depois - 1], abertura[depois]]
      const lado = b.s > a.s ? a.lado + ((b.lado - a.lado) * (dormente.s - a.s)) / (b.s - a.s) : b.lado
      const antes = ajustes.get(d.principal)?.get(i)
      const compAntes = antes === undefined || antes === null ? comp : antes.comp
      const novo = comp + Math.abs(lado) / grid
      // Dois ramos no mesmo lugar: vale o dormente mais comprido.
      if (novo > compAntes) mudar(d.principal, i, { x: dormente.x - Math.sin(dormente.ang) * (lado / 2), y: dormente.y + Math.cos(dormente.ang) * (lado / 2), comp: novo })
    })
  }
  for (const c of cruzamentos) {
    const [a, b] = [porId.get(c.a), porId.get(c.b)]
    if (a === undefined || b === undefined) continue
    const lados = [
      { trilho: a, s: c.sa },
      { trilho: b, s: c.sb },
    ].map(({ trilho, s }) => {
      const { linha } = pecasDaLinha(trilho, grid)
      const { ang } = lugarNaLinha(linha, s)
      return { trilho, s, ang: ((ang % Math.PI) + Math.PI) % Math.PI, jeito: jeitoNaPos(trilho.trechos, posDoS(linha, s)) }
    })
    // Em túnel não há dormente à vista, e a ponte passa por cima: só no mesmo nível uma tira os da outra.
    if (lados.some((l) => l.jeito === 'tunel') || lados[0].jeito !== lados[1].jeito) continue
    // Quem fica sai do ângulo, e nunca da ordem da lista do mestre.
    const [fica, perde] = lados[0].ang <= lados[1].ang ? lados : [lados[1], lados[0]]
    const meia = ((comprimentoDoDormente(fica.trilho.bitola) + LARGURA_DO_DORMENTE) / 2) * grid
    pecasDaLinha(perde.trilho, grid).dormentes.forEach((d, i) => {
      if (Math.abs(d.s - perde.s) > CASAS_DO_BLOCO * grid) return
      if (Math.abs(Math.cos(fica.ang) * (d.y - c.em.y) - Math.sin(fica.ang) * (d.x - c.em.x)) < meia) mudar(perde.trilho.id, i, null)
    })
  }
  return ajustes
}

const numeros = new WeakMap<Trilho, number>()
let ultimoNumero = 0
function numeroDe(trilho: Trilho): number {
  const antes = numeros.get(trilho)
  if (antes !== undefined) return antes
  ultimoNumero += 1
  numeros.set(trilho, ultimoNumero)
  return ultimoNumero
}

/** Blocos prontos, pelas linhas que tocam cada um e os vizinhos. Passou do teto, começa de novo. */
const TETO_DE_PRONTOS = 6000
const prontos = new Map<string, BlocoDeTrilhos>()

/**
 * Os blocos destas linhas, em ordem de linha e coluna. O bloco que não mudou volta o MESMO objeto. `paraOMestre` leva o túnel, que
 * ela nunca recebe.
 */
export function blocosDosTrilhos(trilhos: readonly Trilho[], grid: number, paraOMestre: boolean): BlocoDeTrilhos[] {
  const linhasDoBloco = new Map<string, Trilho[]>()
  for (const trilho of trilhos) for (const id of pecasDaLinha(trilho, grid).blocos) por(linhasDoBloco, id, trilho)
  let ajustes: Ajustes | null = null
  const lugares = [...linhasDoBloco.keys()].map((id) => id.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0])
  return lugares.flatMap(([coluna, linha]) => {
    const id = `${coluna},${linha}`
    const emVolta = new Set<number>()
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) for (const t of linhasDoBloco.get(`${coluna + dx},${linha + dy}`) ?? []) emVolta.add(numeroDe(t))
    const chave = `${grid}|${paraOMestre ? 'm' : 'j'}|${id}|${[...emVolta].sort((a, b) => a - b).join(',')}`
    const pronto = prontos.get(chave)
    if (pronto !== undefined) return pronto.p === '' ? [] : [pronto]
    const mudados = (ajustes ??= ajustesDosDormentes(trilhos, grid))
    const pecas: PecasDoBloco = { tiras: [], dormentes: [], portais: [] }
    for (const trilho of linhasDoBloco.get(id) ?? []) {
      const daLinha = pecasDaLinha(trilho, grid)
      pecas.tiras.push(...(daLinha.tiras.get(id) ?? []).filter((t) => paraOMestre || t.jeito !== 'tunel'))
      pecas.portais.push(...(daLinha.portais.get(id) ?? []))
      const comp = comprimentoDoDormente(trilho.bitola)
      for (const i of daLinha.dormentesDoBloco.get(id) ?? []) {
        const d = daLinha.dormentes[i]
        const ajuste = mudados.get(trilho.id)?.get(i)
        if (d.jeito === 'tunel' || ajuste === null) continue
        const peca: DormenteDoTrilho = { x: d.x, y: d.y, ang: d.ang, comp, tipo: trilho.tipo, ponte: d.jeito === 'ponte' }
        pecas.dormentes.push(ajuste === undefined ? peca : { ...peca, ...ajuste })
      }
    }
    const vazio = pecas.tiras.length + pecas.dormentes.length + pecas.portais.length === 0
    const bloco = vazio ? { id, p: '' } : gravarBlocoDeTrilhos(coluna, linha, pecas, grid)
    if (prontos.size >= TETO_DE_PRONTOS) prontos.clear()
    prontos.set(chave, bloco)
    return vazio ? [] : [bloco]
  })
}

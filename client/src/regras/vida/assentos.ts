import type { MapData, Prop, RegionPoint, Wall } from '../../types/map'
import { distanciaAoTraco } from '../../lib/caminhamento/malha'
import { segmentsIntersect } from '../../lib/collision'
import { ehMovelDoChao, ehMovelRedondo, tamanhoPadrao, vistaDoMovel } from '../../lib/doMobilia/catalogo'
import { LADOS_DO_OBJETO, usoDoObjeto, type LadoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { ehParedeDeObjeto } from '../../lib/obstaculosDeObjeto'
import { mapaDoPiso } from '../../lib/pisos'
import { dentroDaSala, salaDaVida, type SalaDaVida } from '../../lib/vida/sala'
import { CORPO_DO_FIGURANTE, type Ponto, type Sorte } from '../../lib/vida/tipos'

/*
 * ONDE SE SENTA (Cidade viva, parte 1, etapa C2; o dono em 17/12/2026: "seria legal fazer os npcs interagissem com a
 * cadeira e mesa tipo na loja eles se sentam na cadeira"). Regra pura, a mesma no mestre e na jogadora:
 * - `lugaresDoPiso`: cada lugar de sentar do piso (o ponto, para onde olha, o piso e a mesa que olha). Sai só do objeto e
 *   das mesas perto dele, então o mapa inteiro do mestre e o recorte da jogadora dão o mesmo lugar para o que ela vê.
 * - `assentosDaSala`: o mestre. Os lugares da sala com o ponto de CHEGADA ao lado: a cadeira pode barrar o passo, então
 *   quem senta anda até a chegada e desliza até o lugar. Lugar sem chegada livre e alcançável a partir da porta não conta.
 * - `escolherAssento` e `dividirAssentos`: quem senta onde, sem duas pessoas no mesmo lugar; a ficha com vida tem
 *   prioridade e tira o figurante do lugar. A sorte entra por parâmetro (mesma semente, mesma divisão).
 * O que serve para sentar é a tabela de uso (`lib/mobilia/usoDoObjeto.ts`), nunca a forma. Só o piso pedido: ninguém
 * sobe a escada `levaAoPiso` para sentar (1ª versão). O cache e a ocupação viva são do app (C3), não daqui.
 */

/** Os números da regra; cada um pode ser trocado por quem chama. */
export interface AjusteDosAssentos {
  /** O assento a até isto (casas) de uma mesa ou balcão olha para ela; mais longe, olha para a frente dele. */
  readonly mesaPertoCasas: number
  /** A chegada fica a isto (casas) da beira da peça, para o lado escolhido. */
  readonly chegadaCasas: number
  /** E a no máximo isto (casas) do lugar: o deslize até sentar é curto. */
  readonly chegadaMaximaCasas: number
  /** O lugar desenhado na mesa ou no balcão (a banqueta do balcão de taverna) fica a isto (casas) da beira da frente. */
  readonly recuoDoLugarDesenhadoCasas: number
  /** O corpo de quem senta (casas): a folga da chegada à parede, ao objeto que barra e aos outros móveis. */
  readonly corpoCasas: number
  /** O passo da busca do caminho da porta à chegada (casas). */
  readonly passoDaBuscaCasas: number
}

export const AJUSTE_DOS_ASSENTOS: AjusteDosAssentos = {
  mesaPertoCasas: 1.5,
  chegadaCasas: 0.45,
  chegadaMaximaCasas: 1.2,
  recuoDoLugarDesenhadoCasas: 0.3,
  corpoCasas: CORPO_DO_FIGURANTE,
  passoDaBuscaCasas: 0.5,
}

/** Um lugar de sentar, igual para o mestre e para a jogadora. */
export interface LugarDeSentar {
  /** `<id do objeto>#<lugar>`: único no mapa. */
  readonly chave: string
  readonly objeto: string
  /** O número do lugar na peça (o banco de 3 tem 0, 1 e 2). */
  readonly lugar: number
  /** Onde fica quem está sentado, em px de mundo. */
  readonly ponto: Ponto
  /** Para onde olha quem está sentado, em radianos (0 = leste, o y cresce para baixo). */
  readonly olha: number
  readonly piso: number
  /** A mesa ou o balcão para onde olha; ausente = olha para a frente do assento. */
  readonly mesa?: string
}

/** Um lugar de sentar da sala, com o ponto de chegada (só o mestre). */
export interface Assento extends LugarDeSentar {
  readonly sala: string
  /** Onde quem vai sentar para de andar; dali desliza até o `ponto`. */
  readonly chegada: Ponto
}

// ---------- a geometria da peça ----------

/** A peça no mundo: o centro, os eixos dela depois do giro e a meia medida sem giro. */
interface Quadro {
  readonly c: Ponto
  /** O rumo do eixo da largura (o leste da peça) e o da altura (o sul dela). */
  readonly ex: Ponto
  readonly ey: Ponto
  readonly mw: number
  readonly mh: number
  readonly redondo: boolean
}

/** Cada lado da peça sem giro, como rumo: o y cresce para baixo, então o sul é +y. */
const RUMO_DO_LADO: Readonly<Record<LadoDoObjeto, Ponto>> = {
  norte: { x: 0, y: -1 },
  leste: { x: 1, y: 0 },
  sul: { x: 0, y: 1 },
  oeste: { x: -1, y: 0 },
}
const OPOSTO: Readonly<Record<LadoDoObjeto, LadoDoObjeto>> = { norte: 'sul', leste: 'oeste', sul: 'norte', oeste: 'leste' }
const LATERAIS: Readonly<Record<LadoDoObjeto, readonly LadoDoObjeto[]>> = {
  norte: ['oeste', 'leste'],
  sul: ['oeste', 'leste'],
  leste: ['norte', 'sul'],
  oeste: ['norte', 'sul'],
}
/**
 * A mesa atrás do assento não conta: o cosseno entre a frente dele e o rumo da mesa tem de passar disto (120°). A
 * cadeira de lado para a mesa (90°) vira para ela; a de costas, com o encosto entre os dois, não.
 */
const COS_DA_MESA_ATRAS = -0.5

function quadroDe(prop: Prop): Quadro | null {
  if (![prop.x, prop.y, prop.width, prop.height].every(Number.isFinite) || !(prop.width > 0) || !(prop.height > 0)) return null
  const giro = typeof prop.rotation === 'number' && Number.isFinite(prop.rotation) ? prop.rotation : 0
  const r = (giro * Math.PI) / 180
  const cos = Math.cos(r)
  const sin = Math.sin(r)
  // O giro é no sentido do relógio na tela (y para baixo): girado 90°, o sul da peça olha para o oeste.
  return { c: { x: prop.x, y: prop.y }, ex: { x: cos, y: sin }, ey: { x: -sin, y: cos }, mw: prop.width / 2, mh: prop.height / 2, redondo: ehMovelRedondo(prop.mobilia, vistaDoMovel(prop)) }
}

function noMundo(q: Quadro, u: number, v: number): Ponto {
  return { x: q.c.x + u * q.ex.x + v * q.ey.x, y: q.c.y + u * q.ex.y + v * q.ey.y }
}

function naPeca(q: Quadro, p: Ponto): { u: number; v: number } {
  const dx = p.x - q.c.x
  const dy = p.y - q.c.y
  return { u: dx * q.ex.x + dy * q.ex.y, v: dx * q.ey.x + dy * q.ey.y }
}

function rumoNoMundo(q: Quadro, lado: LadoDoObjeto): Ponto {
  const d = RUMO_DO_LADO[lado]
  return { x: d.x * q.ex.x + d.y * q.ey.x, y: d.x * q.ex.y + d.y * q.ey.y }
}

/** Do ponto (u, v) da peça até a beira dela, andando para o lado `lado`. */
function ateABeira(q: Quadro, u: number, v: number, lado: LadoDoObjeto): number {
  if (lado === 'norte') return q.mh + v
  if (lado === 'sul') return q.mh - v
  if (lado === 'leste') return q.mw - u
  return q.mw + u
}

/** O ponto está na pegada da peça crescida de `folga` px (a elipse, se a peça é redonda). */
function naPegada(q: Quadro, p: Ponto, folga: number): boolean {
  const { u, v } = naPeca(q, p)
  if (q.redondo) return Math.hypot(u / (q.mw + folga), v / (q.mh + folga)) <= 1
  return Math.abs(u) <= q.mw + folga && Math.abs(v) <= q.mh + folga
}

/** O ponto da mesa mais perto de `p` (na mesa redonda, a borda no rumo do centro); `p` mesmo se ele está em cima dela. */
function pertoNaMesa(q: Quadro, p: Ponto): Ponto {
  const { u, v } = naPeca(q, p)
  if (q.redondo) {
    const k = Math.hypot(u / q.mw, v / q.mh)
    return k <= 1 ? p : noMundo(q, u / k, v / k)
  }
  return noMundo(q, Math.max(-q.mw, Math.min(q.mw, u)), Math.max(-q.mh, Math.min(q.mh, v)))
}

function unitario(d: Ponto): Ponto | null {
  const n = Math.hypot(d.x, d.y)
  return n < 1e-9 ? null : { x: d.x / n, y: d.y / n }
}

/** O cosseno entre dois rumos unitários. */
function cosseno(a: Ponto, b: Ponto): number {
  return a.x * b.x + a.y * b.y
}

// ---------- os lugares de cada peça ----------

/** Uma mesa ou balcão do piso, para onde o assento perto olha. */
interface MesaDoPiso {
  readonly id: string
  readonly q: Quadro
}

/** Um lado de onde se chega ao lugar: o rumo e quanto andar do lugar até a chegada. */
interface LadoDeChegar {
  readonly rumo: Ponto
  readonly distancia: number
}

interface LugarComChegadas {
  readonly lugar: LugarDeSentar
  /** Na ordem de tentar: a frente, os dois lados, as costas. */
  readonly chegadas: readonly LadoDeChegar[]
}

/** O lado padrão de quem senta sem mesa: o sul (o encosto em cima), senão o primeiro da tabela. */
function frentePadrao(frentes: readonly LadoDoObjeto[]): LadoDoObjeto {
  return frentes.includes('sul') ? 'sul' : (frentes[0] ?? 'sul')
}

/** Quantos sentam na peça esticada: o banco de 3 com o dobro do comprimento senta 6; a cadeira esticada segue com 1. */
function lugaresEsticados(prop: Prop, base: number, aoComprido: boolean, grid: number): number {
  if (base <= 1 || prop.mobilia === undefined) return Math.max(1, base)
  const padrao = tamanhoPadrao(prop.mobilia, vistaDoMovel(prop), grid)
  const dePartida = aoComprido ? padrao.width : padrao.height
  const agora = aoComprido ? prop.width : prop.height
  return dePartida > 0 ? Math.max(1, Math.round((base * agora) / dePartida)) : base
}

/** A mesa mais perto do lugar que ele pode olhar (não atrás do encosto), ou `null`. */
function mesaQueOlha(ponto: Ponto, q: Quadro, frentes: readonly LadoDoObjeto[], mesas: readonly MesaDoPiso[], alcance: number): { mesa: MesaDoPiso; rumo: Ponto } | null {
  let melhor: { mesa: MesaDoPiso; rumo: Ponto } | null = null
  let menor = Number.POSITIVE_INFINITY
  for (const mesa of mesas) {
    const alvo = pertoNaMesa(mesa.q, ponto)
    const longe = Math.hypot(alvo.x - ponto.x, alvo.y - ponto.y)
    if (longe > alcance || longe >= menor) continue
    // Em cima da mesa (a cadeira enfiada embaixo dela), olha para o meio.
    const rumo = unitario(longe < 1e-6 ? { x: mesa.q.c.x - ponto.x, y: mesa.q.c.y - ponto.y } : { x: alvo.x - ponto.x, y: alvo.y - ponto.y })
    if (rumo === null || !frentes.some((l) => cosseno(rumoNoMundo(q, l), rumo) >= COS_DA_MESA_ATRAS)) continue
    melhor = { mesa, rumo }
    menor = longe
  }
  return melhor
}

/** O lado da peça (dos quatro) que mais aponta para `rumo`. */
function ladoDoRumo(q: Quadro, rumo: Ponto): LadoDoObjeto {
  let melhor: LadoDoObjeto = 'sul'
  let maior = Number.NEGATIVE_INFINITY
  for (const lado of LADOS_DO_OBJETO) {
    const d = cosseno(rumoNoMundo(q, lado), rumo)
    if (d > maior + 1e-9) {
      maior = d
      melhor = lado
    }
  }
  return melhor
}

/** Os lugares de um assento (cadeira, banco, sofá...), em fila no comprido dele. */
function lugaresDoAssento(prop: Prop, q: Quadro, base: number, frenteDaTabela: readonly LadoDoObjeto[], mesas: readonly MesaDoPiso[], piso: number, grid: number, aj: AjusteDosAssentos): LugarComChegadas[] {
  // A cadeira de perfil (vista Lado) não diz o lado do encosto: serve de todo lado.
  const frentes = vistaDoMovel(prop) === 'lado' ? LADOS_DO_OBJETO : frenteDaTabela
  const aoComprido = frentes.some((l) => l === 'norte' || l === 'sul')
  const n = lugaresEsticados(prop, base, aoComprido, grid)
  const out: LugarComChegadas[] = []
  for (let k = 0; k < n; k += 1) {
    const t = -1 + (2 * k + 1) / n
    const u = aoComprido ? t * q.mw : 0
    const v = aoComprido ? 0 : t * q.mh
    const ponto = noMundo(q, u, v)
    const olhando = mesaQueOlha(ponto, q, frentes, mesas, aj.mesaPertoCasas * grid)
    const rumo = olhando === null ? rumoNoMundo(q, frentePadrao(frentes)) : olhando.rumo
    const frente = ladoDoRumo(q, rumo)
    const ordem: readonly LadoDoObjeto[] = [frente, ...LATERAIS[frente], OPOSTO[frente]]
    out.push({
      lugar: { chave: `${prop.id}#${k}`, objeto: prop.id, lugar: k, ponto, olha: Math.atan2(rumo.y, rumo.x), piso, ...(olhando === null ? {} : { mesa: olhando.mesa.id }) },
      chegadas: ordem.map((lado) => ({ rumo: rumoNoMundo(q, lado), distancia: ateABeira(q, u, v, lado) + aj.chegadaCasas * grid })),
    })
  }
  return out
}

/**
 * Os lugares desenhados na mesa ou no balcão (os banquinhos da mesa de jogo, as banquetas do balcão de taverna): em fila
 * em cada lado da `frente`, um pouco para dentro da beira, olhando para o meio da peça. Chega-se só pela frente.
 */
function lugaresDesenhados(prop: Prop, q: Quadro, total: number, lados: readonly LadoDoObjeto[], piso: number, grid: number, aj: AjusteDosAssentos): LugarComChegadas[] {
  const out: LugarComChegadas[] = []
  lados.forEach((lado, i) => {
    const base = Math.floor(total / lados.length) + (i < total % lados.length ? 1 : 0)
    if (base <= 0) return
    const aoComprido = lado === 'norte' || lado === 'sul'
    const n = lugaresEsticados(prop, base, aoComprido, grid)
    const fundura = aoComprido ? q.mh : q.mw
    const recuo = Math.min(aj.recuoDoLugarDesenhadoCasas * grid, fundura / 2)
    const fora = RUMO_DO_LADO[lado]
    const rumo = rumoNoMundo(q, lado)
    for (let k = 0; k < n; k += 1) {
      const t = -1 + (2 * k + 1) / n
      const u = aoComprido ? t * q.mw : fora.x * (q.mw - recuo)
      const v = aoComprido ? fora.y * (q.mh - recuo) : t * q.mh
      const numero = out.length
      out.push({
        lugar: { chave: `${prop.id}#${numero}`, objeto: prop.id, lugar: numero, ponto: noMundo(q, u, v), olha: Math.atan2(-rumo.y, -rumo.x), piso, mesa: prop.id },
        chegadas: [{ rumo, distancia: recuo + aj.chegadaCasas * grid }],
      })
    }
  })
  return out
}

/** Os móveis que valem no piso: nem escondidos nem secretos (a jogadora não os recebe, e ninguém senta no ar). */
function moveisDoPiso(map: MapData, piso: number): Prop[] {
  return mapaDoPiso(map, piso).props.filter((p) => p.mobilia !== undefined && p.hidden !== true && p.secret !== true)
}

function lugaresComChegadas(map: MapData, piso: number, aj: AjusteDosAssentos): LugarComChegadas[] {
  const grid = map.grid
  const moveis = moveisDoPiso(map, piso)
  const mesas: MesaDoPiso[] = []
  for (const prop of moveis) {
    const uso = prop.mobilia === undefined ? undefined : usoDoObjeto(prop.mobilia)
    const q = quadroDe(prop)
    if (uso !== undefined && uso.papel !== 'assento' && q !== null) mesas.push({ id: prop.id, q })
  }
  const out: LugarComChegadas[] = []
  for (const prop of moveis) {
    const uso = prop.mobilia === undefined ? undefined : usoDoObjeto(prop.mobilia)
    const q = quadroDe(prop)
    if (uso === undefined || q === null) continue
    if (uso.papel === 'assento') out.push(...lugaresDoAssento(prop, q, uso.lugares, uso.frente, mesas, piso, grid, aj))
    else if (uso.lugares !== undefined && uso.lugares > 0) out.push(...lugaresDesenhados(prop, q, uso.lugares, uso.frente, piso, grid, aj))
  }
  return out
}

function ajusteDe(parcial: Partial<AjusteDosAssentos> | undefined): AjusteDosAssentos {
  return parcial === undefined ? AJUSTE_DOS_ASSENTOS : { ...AJUSTE_DOS_ASSENTOS, ...parcial }
}

/**
 * Todos os lugares de sentar do piso, na ordem dos objetos. Só lê os objetos (tipo, posição, giro, tamanho e vista):
 * o mestre com o mapa inteiro e a jogadora com o recorte dão o mesmo lugar, o mesmo olhar e o mesmo piso.
 */
export function lugaresDoPiso(map: MapData, piso: number, ajuste?: Partial<AjusteDosAssentos>): LugarDeSentar[] {
  return lugaresComChegadas(map, piso, ajusteDe(ajuste)).map((l) => l.lugar)
}

// ---------- a chegada, alcançável a partir da porta ----------

/**
 * O teto de pontos da busca: 40 mil é a sala de 100x100 casas no passo de meia casa. Acima disso o passo cresce, e a
 * busca fica mais rígida (corredor estreito pode não contar), nunca mais frouxa.
 */
const TETO_DE_PONTOS_DA_BUSCA = 40_000

/** O que a busca da sala sabe responder. */
interface AlcanceDaSala {
  /** Na sala e a um corpo de toda barreira (parede, porta fechada, objeto que barra). */
  livre(p: Ponto): boolean
  /** Livre e ligado à porta sem cruzar barreira. */
  chega(p: Ponto): boolean
}

/** A menor distância do ponto ao contorno da sala. */
function longeDoContorno(pontos: readonly RegionPoint[], p: Ponto): number {
  let menor = Number.POSITIVE_INFINITY
  pontos.forEach((a, i) => {
    const b = pontos[(i + 1) % pontos.length]
    menor = Math.min(menor, distanciaAoTraco(p.x, p.y, a.x, a.y, b.x, b.y))
  })
  return menor
}

/**
 * A BUSCA DA SALA: uma rede de pontos a cada `passo` px na caixa da sala; um ponto vale se está livre, e dois vizinhos se
 * ligam se a reta entre eles não cruza barreira. Começa nas portas da sala (o ponto livre logo para dentro de cada uma);
 * sala sem porta começa no maior pedaço livre. As barreiras ficam em baldes de uma casa, então a sala grande não paga por
 * parede longe. É mais rígida que a malha do motor (`lib/caminhamento/`): a chegada que ela aceita, o figurante alcança.
 * Ela não usa a malha do motor porque aquela cobre o mapa inteiro e mora no cache da agenda (estado do app); esta fica
 * na caixa da sala e não guarda nada.
 */
function alcanceDaSala(map: MapData, s: SalaDaVida, corpo: number, passoPedido: number): AlcanceDaSala {
  const g = s.grid
  const xs = s.sala.points.map((p) => p.x)
  const ys = s.sala.points.map((p) => p.y)
  const x0 = Math.min(...xs)
  const y0 = Math.min(...ys)
  // Os baldes: casas inteiras da caixa da sala, com uma de folga em volta (a parede da borda cai nela).
  const colunasDoBalde = Math.ceil((Math.max(...xs) - x0) / g) + 3
  const linhasDoBalde = Math.ceil((Math.max(...ys) - y0) / g) + 3
  const colunaDoBalde = (x: number): number => Math.max(0, Math.min(colunasDoBalde - 1, Math.floor((x - x0) / g) + 1))
  const linhaDoBalde = (y: number): number => Math.max(0, Math.min(linhasDoBalde - 1, Math.floor((y - y0) / g) + 1))
  const baldes = new Map<number, number[]>()
  s.barreiras.forEach((w, i) => {
    for (let l = linhaDoBalde(Math.min(w.y1, w.y2) - corpo); l <= linhaDoBalde(Math.max(w.y1, w.y2) + corpo); l += 1)
      for (let c = colunaDoBalde(Math.min(w.x1, w.x2) - corpo); c <= colunaDoBalde(Math.max(w.x1, w.x2) + corpo); c += 1) {
        const k = l * colunasDoBalde + c
        const lista = baldes.get(k)
        if (lista === undefined) baldes.set(k, [i])
        else lista.push(i)
      }
  })
  /** As barreiras dos baldes da caixa de `a` a `b` (pode repetir: só se pergunta se alguma serve). */
  const barreirasEntre = (a: Ponto, b: Ponto): Wall[] => {
    const out: Wall[] = []
    for (let l = linhaDoBalde(Math.min(a.y, b.y)); l <= linhaDoBalde(Math.max(a.y, b.y)); l += 1)
      for (let c = colunaDoBalde(Math.min(a.x, b.x)); c <= colunaDoBalde(Math.max(a.x, b.x)); c += 1)
        for (const i of baldes.get(l * colunasDoBalde + c) ?? []) out.push(s.barreiras[i])
    return out
  }
  const livre = (p: Ponto): boolean => dentroDaSala(s, p) && barreirasEntre(p, p).every((w) => distanciaAoTraco(p.x, p.y, w.x1, w.y1, w.x2, w.y2) >= corpo)
  const cruza = (a: Ponto, b: Ponto): boolean => barreirasEntre(a, b).some((w) => segmentsIntersect(a, b, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }))

  const largura = Math.max(...xs) - x0
  const altura = Math.max(...ys) - y0
  // A sala enorme (o bairro sem teto com bancos de praça) alarga o passo até caber no teto de pontos.
  const passo = Math.max(passoPedido, Math.sqrt((largura * altura) / TETO_DE_PONTOS_DA_BUSCA))
  const nx = Math.max(1, Math.ceil(largura / passo))
  const ny = Math.max(1, Math.ceil(altura / passo))
  const pontoDoNo = (i: number): Ponto => ({ x: x0 + ((i % nx) + 0.5) * passo, y: y0 + (Math.floor(i / nx) + 0.5) * passo })
  const noLivre = new Uint8Array(nx * ny)
  for (let i = 0; i < noLivre.length; i += 1) noLivre[i] = livre(pontoDoNo(i)) ? 1 : 0
  /** Os nós livres em volta de `p` (o dele e os oito vizinhos) que a reta de `p` alcança. */
  const nosEmVolta = (p: Ponto): number[] => {
    const ci = Math.floor((p.x - x0) / passo)
    const li = Math.floor((p.y - y0) / passo)
    const out: number[] = []
    for (let l = li - 1; l <= li + 1; l += 1)
      for (let c = ci - 1; c <= ci + 1; c += 1) {
        if (c < 0 || l < 0 || c >= nx || l >= ny) continue
        const i = l * nx + c
        if (noLivre[i] === 1 && !cruza(p, pontoDoNo(i))) out.push(i)
      }
    return out
  }
  const alcancado = new Uint8Array(nx * ny)
  const fila = new Int32Array(nx * ny)
  const espalhar = (inicio: readonly number[], marca: Uint8Array): number => {
    let fim = 0
    for (const i of inicio)
      if (marca[i] === 0) {
        marca[i] = 1
        fila[fim++] = i
      }
    for (let k = 0; k < fim; k += 1) {
      const i = fila[k]
      const c = i % nx
      const p = pontoDoNo(i)
      for (const j of [c > 0 ? i - 1 : -1, c < nx - 1 ? i + 1 : -1, i - nx, i + nx]) {
        if (j < 0 || j >= nx * ny || marca[j] === 1 || noLivre[j] === 0 || cruza(p, pontoDoNo(j))) continue
        marca[j] = 1
        fila[fim++] = j
      }
    }
    return fim
  }

  const sementes = sementesDasPortas(map, s, livre).flatMap(nosEmVolta)
  if (sementes.length > 0) espalhar(sementes, alcancado)
  else {
    // Sem porta: o maior pedaço livre da sala.
    const visto = new Uint8Array(nx * ny)
    let maior: number[] = []
    for (let i = 0; i < noLivre.length; i += 1) {
      if (noLivre[i] === 0 || visto[i] === 1) continue
      const tamanho = espalhar([i], visto)
      if (tamanho > maior.length) maior = Array.from(fila.subarray(0, tamanho))
    }
    for (const i of maior) alcancado[i] = 1
  }
  return { livre, chega: (p) => livre(p) && nosEmVolta(p).some((i) => alcancado[i] === 1) }
}

/** Até quantas casas do contorno a porta conta como da sala, e as distâncias (casas) em que se procura o ponto de entrar. */
const PORTA_NO_CONTORNO_CASAS = 0.25
const PARA_DENTRO_DA_PORTA_CASAS: readonly number[] = [0.5, 0.75, 1]

/** O ponto livre logo para dentro de cada porta no contorno da sala (a secreta também: ela também dá na sala). */
function sementesDasPortas(map: MapData, s: SalaDaVida, livre: (p: Ponto) => boolean): Ponto[] {
  const g = s.grid
  const out: Ponto[] = []
  const portas: readonly Wall[] = mapaDoPiso(map, s.piso).walls.filter((w) => w.door !== null)
  for (const w of portas) {
    const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
    const normal = unitario({ x: -(w.y2 - w.y1), y: w.x2 - w.x1 })
    if (normal === null || longeDoContorno(s.sala.points, meio) > PORTA_NO_CONTORNO_CASAS * g) continue
    const achado = PARA_DENTRO_DA_PORTA_CASAS.flatMap((d) => [1, -1].map((lado) => ({ x: meio.x + normal.x * lado * d * g, y: meio.y + normal.y * lado * d * g }))).find(livre)
    if (achado !== undefined) out.push(achado)
  }
  return out
}

/**
 * OS ASSENTOS DA SALA (o mestre): os lugares do piso dela que ficam dentro dela, cada um com a chegada. A chegada é o
 * primeiro lado que serve, na ordem frente, lados, costas (o lugar desenhado na mesa, só a frente dele): a até
 * `chegadaMaximaCasas` do lugar, livre de barreira, fora da pegada de outro móvel, sem parede entre ela e o lugar e
 * alcançável a partir da porta. Sem chegada, o lugar não conta. Sala que não existe: nenhum.
 */
export function assentosDaSala(map: MapData, salaId: string, ajuste?: Partial<AjusteDosAssentos>): Assento[] {
  const aj = ajusteDe(ajuste)
  const s = salaDaVida(map, salaId)
  if (s === null) return []
  const lugares = lugaresComChegadas(map, s.piso, aj).filter((l) => dentroDaSala(s, l.lugar.ponto))
  if (lugares.length === 0) return []
  const g = s.grid
  const corpo = aj.corpoCasas * g
  const alcance = alcanceDaSala(map, s, corpo, Math.max(1, aj.passoDaBuscaCasas * g))
  const pegadas = moveisDoPiso(map, s.piso).flatMap((p) => {
    const q = p.mobilia === undefined || ehMovelDoChao(p.mobilia) ? null : quadroDe(p)
    return q === null ? [] : [q]
  })
  const paredes = s.barreiras.filter((w) => !ehParedeDeObjeto(w.id))
  const out: Assento[] = []
  for (const { lugar, chegadas } of lugares) {
    const chegada = chegadas
      .filter((c) => c.distancia <= aj.chegadaMaximaCasas * g)
      .map((c) => ({ x: lugar.ponto.x + c.rumo.x * c.distancia, y: lugar.ponto.y + c.rumo.y * c.distancia }))
      .find(
        (p) =>
          alcance.livre(p) &&
          !pegadas.some((q) => naPegada(q, p, corpo)) &&
          !paredes.some((w) => segmentsIntersect(p, lugar.ponto, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })) &&
          alcance.chega(p),
      )
    if (chegada !== undefined) out.push({ ...lugar, sala: salaId, chegada })
  }
  return out
}

// ---------- quem senta onde ----------

/** Quem ocupa um assento: a ficha com vida (pelo id da ficha) ou o figurante (pelo id do mestre). */
export type QuemSenta = { readonly tipo: 'ficha'; readonly id: string } | { readonly tipo: 'figurante'; readonly id: number }

/** A ocupação da cena: a chave do assento e quem está nele. Da sessão; nunca vai ao arquivo nem à jogadora. */
export type OcupacaoDosAssentos = ReadonlyMap<string, QuemSenta>

export const SEM_OCUPACAO: OcupacaoDosAssentos = new Map()

/** Entre os mais perto do `perto`, sorteia entre estes (para a gente não lotar sempre a mesma mesa). */
export const VIZINHOS_DO_SORTEIO = 3

export function mesmaPessoa(a: QuemSenta, b: QuemSenta): boolean {
  return a.tipo === b.tipo && a.id === b.id
}

/** A chave do assento onde `quem` está, ou `null`. */
export function ondeSenta(ocupacao: OcupacaoDosAssentos, quem: QuemSenta): string | null {
  for (const [chave, q] of ocupacao) if (mesmaPessoa(q, quem)) return chave
  return null
}

/** `quem` senta em `chave`: sai de onde estava, e quem estava em `chave` sai (quem chama já o levantou). */
export function comSentado(ocupacao: OcupacaoDosAssentos, chave: string, quem: QuemSenta): OcupacaoDosAssentos {
  const nova = new Map([...ocupacao].filter(([k, q]) => k !== chave && !mesmaPessoa(q, quem)))
  nova.set(chave, quem)
  return nova
}

/** `quem` levanta. Quem não estava sentado devolve a mesma ocupação. */
export function semSentado(ocupacao: OcupacaoDosAssentos, quem: QuemSenta): OcupacaoDosAssentos {
  return ondeSenta(ocupacao, quem) === null ? ocupacao : new Map([...ocupacao].filter(([, q]) => !mesmaPessoa(q, quem)))
}

export interface OpcoesDaEscolha {
  /** Só os assentos que olham esta mesa (o dia da ficha que aponta para uma mesa). */
  readonly mesa?: string
  /** De onde vem: sorteia entre os `vizinhos` assentos de chegada mais perto. Ausente = entre todos. */
  readonly perto?: Ponto
  readonly vizinhos?: number
}

export interface EscolhaDoAssento {
  readonly assento: Assento
  /** O figurante que estava no assento e levanta (a ficha com vida tem prioridade), ou `null`. */
  readonly desaloja: QuemSenta | null
}

function sortear<T>(itens: readonly T[], chegadaDe: (t: T) => Ponto, sorte: Sorte, opcoes: OpcoesDaEscolha): T {
  const { perto } = opcoes
  const lista =
    perto === undefined
      ? itens
      : itens
          .map((t, i) => ({ t, i, longe: Math.hypot(chegadaDe(t).x - perto.x, chegadaDe(t).y - perto.y) }))
          .sort((a, b) => a.longe - b.longe || a.i - b.i)
          .slice(0, Math.max(1, opcoes.vizinhos ?? VIZINHOS_DO_SORTEIO))
          .map((e) => e.t)
  return lista[Math.min(lista.length - 1, Math.floor(sorte() * lista.length))]
}

/**
 * O assento de `quem`: o que ele já ocupa (se serve), senão um livre sorteado; a ficha com vida, sem livre, fica com o
 * de um figurante, que levanta (`desaloja`). Nunca tira uma ficha do lugar. Nenhum: `null` (fica em pé, passeia).
 */
export function escolherAssento(assentos: readonly Assento[], ocupacao: OcupacaoDosAssentos, quem: QuemSenta, sorte: Sorte, opcoes: OpcoesDaEscolha = {}): EscolhaDoAssento | null {
  const servem = opcoes.mesa === undefined ? assentos : assentos.filter((a) => a.mesa === opcoes.mesa)
  const ja = ondeSenta(ocupacao, quem)
  const onde = ja === null ? undefined : servem.find((a) => a.chave === ja)
  if (onde !== undefined) return { assento: onde, desaloja: null }
  const livres = servem.filter((a) => !ocupacao.has(a.chave))
  if (livres.length > 0) return { assento: sortear(livres, (a) => a.chegada, sorte, opcoes), desaloja: null }
  if (quem.tipo !== 'ficha') return null
  const deFigurante = servem.flatMap((assento) => {
    const ocupante = ocupacao.get(assento.chave)
    return ocupante !== undefined && ocupante.tipo === 'figurante' ? [{ assento, ocupante }] : []
  })
  if (deFigurante.length === 0) return null
  const escolhido = sortear(deFigurante, (e) => e.assento.chegada, sorte, opcoes)
  return { assento: escolhido.assento, desaloja: escolhido.ocupante }
}

/** Um pedido de assento na divisão. */
export interface PedidoDeAssento {
  readonly quem: QuemSenta
  readonly perto?: Ponto
  readonly mesa?: string
}

export interface DivisaoDosAssentos {
  readonly ocupacao: OcupacaoDosAssentos
  /** Os figurantes que perderam o lugar para uma ficha nesta divisão (levantam e vão para a chegada). */
  readonly desalojados: readonly QuemSenta[]
  /** Quem pediu e não achou assento. */
  readonly semLugar: readonly QuemSenta[]
}

/**
 * DIVIDE os assentos: as fichas com vida primeiro, depois os figurantes, cada grupo na ordem dos pedidos. Parte de
 * `antes` (o assento que sumiu do mapa sai). Nenhum assento fica com duas pessoas nem uma pessoa com dois assentos; a
 * mesma sorte (semente) dá a mesma divisão.
 */
export function dividirAssentos(assentos: readonly Assento[], pedidos: readonly PedidoDeAssento[], sorte: Sorte, antes: OcupacaoDosAssentos = SEM_OCUPACAO): DivisaoDosAssentos {
  const existem = new Set(assentos.map((a) => a.chave))
  let ocupacao: OcupacaoDosAssentos = new Map([...antes].filter(([chave]) => existem.has(chave)))
  const ordem = [...pedidos.filter((p) => p.quem.tipo === 'ficha'), ...pedidos.filter((p) => p.quem.tipo === 'figurante')]
  const desalojados: QuemSenta[] = []
  const semLugar: QuemSenta[] = []
  for (const pedido of ordem) {
    const escolha = escolherAssento(assentos, ocupacao, pedido.quem, sorte, { mesa: pedido.mesa, perto: pedido.perto })
    if (escolha === null) {
      semLugar.push(pedido.quem)
      continue
    }
    if (escolha.desaloja !== null) desalojados.push(escolha.desaloja)
    ocupacao = comSentado(ocupacao, escolha.assento.chave, pedido.quem)
  }
  return { ocupacao, desalojados, semLugar }
}

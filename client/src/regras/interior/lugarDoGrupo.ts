import { ehMovelDoChao, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { posicaoValida, type ContextoDaPosicao, type RetanguloGirado } from '../posicaoValida'
import { andada, type Chao, firme, FRENTE, livreEm, MOVEL, percorre, pinta, type Ret, TAPETE, type Varredura, varredura, vazioDesde } from './chaoDaSala'
import { DIRECAO_DO_LADO, giroPara, type PecaPosta } from './colocacao'
import { BIT_DO_LADO, doQuadroAoMundo, girar, LADOS, noQuadro, type GradeDaSala, type Lado } from './gradeDaSala'
import type { GrupoDoMeio, PecaDoGrupo } from './gruposDoMeio'
import { PENDURADAS } from './regua/moveis'
import { ehRenteAoPiso } from './rentesAoPiso'

/*
 * ONDE O GRUPO CABE (24/12/2026, item 17): os lugares de um grupo de `gruposDoMeio.ts` na malha da sala
 * (`chaoDaSala.ts`), soltos no maior vazio ou de costas para uma parede, e as peças dele de pé no mundo. Quem chama:
 * `meioDaSala.ts`, `consertosDoMeio.ts` e `quantidadeNaSala.ts`.
 */

/** O grupo virado `voltas` quartos de volta, com a caixa dele. */
export interface GrupoVirado { readonly pecas: readonly PecaDoGrupo[]; readonly caixas: readonly Ret[]; readonly caixa: Ret }

export function virado(grupo: GrupoDoMeio, voltas: number): GrupoVirado {
  const pecas = grupo.pecas.map((p) => {
    let [x, y] = [p.x, p.y]
    for (let k = 0; k < voltas; k += 1) [x, y] = [-y, x]
    return { ...p, x, y, costas: LADOS[(LADOS.indexOf(p.costas) + voltas) % 4] }
  })
  const caixas = pecas.map((p): Ret => {
    const t = tamanhoPadrao(p.tipo, 'frente', 1)
    const deitada = p.costas === 'leste' || p.costas === 'oeste'
    const [w, h] = deitada ? [t.height, t.width] : [t.width, t.height]
    return { x1: p.x - w / 2, y1: p.y - h / 2, x2: p.x + w / 2, y2: p.y + h / 2 }
  })
  const caixa = { x1: Math.min(...caixas.map((r) => r.x1)), y1: Math.min(...caixas.map((r) => r.y1)), x2: Math.max(...caixas.map((r) => r.x2)), y2: Math.max(...caixas.map((r) => r.y2)) }
  return { pecas, caixas, caixa }
}

/** Um lugar para o grupo: o meio dele no quadro, a parede das costas quando ele encosta, e a nota (menor é melhor). */
export interface Lugar { readonly grupo: GrupoDoMeio; readonly v: GrupoVirado; readonly x: number; readonly y: number; readonly parede?: Lado; readonly nota: number }

/** O que os lugares precisam saber do chão: a malha, o que a cobre, o maior vazio (`onde`) e quanto ele pesa. */
export interface ChaoAgora { readonly k: Chao; readonly em: Uint8Array; readonly onde: Ret; readonly vazio: number; readonly varrido: Varredura }
export const chaoAgora = (k: Chao, em: Uint8Array, m: { readonly onde: Ret; readonly vazio: number }): ChaoAgora => ({ k, em, onde: m.onde, vazio: m.vazio, varrido: varredura(k, em) })

/** Quanto pesa na nota a peça de parede (o grupo solto vem antes), o canto (que fica nu) e o sorteio. */
const PESO_DA_PAREDE = 0.35
const PESO_DO_CANTO = 0.06
const PESO_DA_SORTE = 0.05
/** Livre na frente do que encosta, em casas, e o passo com que ele é tentado ao longo da parede. */
const FRENTE_NA_PAREDE = 0.5
const PASSO_NA_PAREDE = 0.125
/** Onde, ao longo do vazio, o grupo solto é tentado (0 = numa ponta, 1 = na outra), e quanto ele sai do prumo da conta. */
const ONDE_NO_VAZIO: readonly number[] = [0, 0.25, 0.5, 0.75, 1]
const TORTO = 0.15

const cruza = (a: Ret, b: Ret): boolean => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

/** O maior vazio da sala com o grupo posto ali; longe do vazio de agora, ele não muda. */
function vazioCom(a: ChaoAgora, v: GrupoVirado, x: number, y: number, rascunho: Uint8Array): number {
  if (!cruza(andada(v.caixa, x, y), a.onde)) return a.vazio
  rascunho.set(a.em)
  for (const [i, r] of v.caixas.entries()) pinta(a.k, rascunho, andada(r, x, y), ehRenteAoPiso(v.pecas[i].tipo) ? TAPETE : MOVEL)
  const primeira = Math.min(a.k.linhas - 1, Math.max(0, Math.floor((v.caixa.y1 + y) / a.k.passo) - 1))
  return vazioDesde(a.k, rascunho, a.varrido, primeira)
}

/** Os lugares do grupo solto dentro do maior vazio, com o corredor em volta. */
export function lugaresSoltos(a: ChaoAgora, grupo: GrupoDoMeio, passagem: number, sorte: () => number): Lugar[] {
  const out: Lugar[] = []
  const gosto = sorte() * PESO_DA_SORTE
  const rascunho = new Uint8Array(a.em.length)
  const R = a.onde
  for (const voltas of [0, 1]) {
    const v = virado(grupo, voltas)
    const [folgaX, folgaY] = [R.x2 - R.x1 - (v.caixa.x2 - v.caixa.x1) - 2 * passagem, R.y2 - R.y1 - (v.caixa.y2 - v.caixa.y1) - 2 * passagem]
    if (folgaX < 0 || folgaY < 0) continue
    const torto = (sorte() * 2 - 1) * TORTO
    const noMeio = (t: number, folga: number): number => (folga > 2 * TORTO && t > 0 && t < 1 ? torto : 0)
    for (const ty of folgaY < a.k.passo ? [0.5] : ONDE_NO_VAZIO)
      for (const tx of folgaX < a.k.passo ? [0.5] : ONDE_NO_VAZIO) {
        const x = R.x1 + passagem - v.caixa.x1 + folgaX * tx + noMeio(tx, folgaX)
        const y = R.y1 + passagem - v.caixa.y1 + folgaY * ty - noMeio(ty, folgaY)
        if (livreEm(a.k, a.em, andada(v.caixa, x, y), MOVEL | TAPETE | FRENTE, 2)) out.push({ grupo, v, x, y, nota: vazioCom(a, v, x, y, rascunho) + gosto })
      }
  }
  return out
}

/** A face da parede do lado `lado`, em casas no quadro, no ponto `ao` da fileira da casa; `null` = ali não há encosto. */
function faceEm(g: GradeDaSala, k: Chao, lado: Lado, coluna: number, linha: number, ao: number): number | null {
  const d = DIRECAO_DO_LADO[lado]
  const deitada = d.x === 0
  const casa = (deitada ? linha : Math.floor(ao)) * g.colunas + (deitada ? Math.floor(ao) : coluna)
  const dentro = deitada ? ao >= 0 && ao < g.colunas : ao >= 0 && ao < g.linhas
  if (!dentro || g.dentro[casa] === 0 || (g.encosto[casa] & BIT_DO_LADO[lado]) === 0) return null
  const rumo = deitada ? d.y : d.x
  const outro = Math.floor(ao / k.passo)
  const pisa = (n: number): boolean => {
    const [c, l] = deitada ? [outro, n] : [n, outro]
    return c >= 0 && l >= 0 && c < k.colunas && l < k.linhas && k.pisa[l * k.colunas + c] === 1
  }
  // Do meio da casa até o último ponto de chão: a beira dele é a face.
  let n = Math.floor(((deitada ? linha : coluna) + 0.5) / k.passo) - (rumo < 0 ? 1 : 0)
  while (pisa(n)) n += rumo
  return (rumo < 0 ? n + 1 : n) * k.passo
}

/** Os lugares do grupo de costas para uma parede, na sala inteira: a frente livre, fora da porta e da frente dos outros. */
export function lugaresNaParede(g: GradeDaSala, a: ChaoAgora, grupo: GrupoDoMeio, sorte: () => number): Lugar[] {
  const out: Lugar[] = []
  const gosto = sorte() * PESO_DA_SORTE
  const rascunho = new Uint8Array(a.em.length)
  LADOS.forEach((lado, voltas) => {
    const v = virado(grupo, voltas)
    const d = DIRECAO_DO_LADO[lado]
    const deitada = d.x === 0
    const meia = (deitada ? v.caixa.x2 - v.caixa.x1 : v.caixa.y2 - v.caixa.y1) / 2
    for (let i = 0; i < g.dentro.length; i += 1) {
      if (g.dentro[i] === 0 || (g.encosto[i] & BIT_DO_LADO[lado]) === 0) continue
      const [coluna, linha] = [i % g.colunas, Math.floor(i / g.colunas)]
      for (let q = 0; q < 1; q += Math.max(PASSO_NA_PAREDE, a.k.passo)) {
        const ao = (deitada ? coluna : linha) + q
        const pontas = [ao - meia + 0.02, ao, ao + meia - 0.02]
        for (let t = Math.ceil(ao - meia); t < ao + meia; t += 1) pontas.push(t + 0.5 < ao + meia ? t + 0.5 : ao)
        const faces = pontas.map((t) => faceEm(g, a.k, lado, coluna, linha, t))
        if (faces.some((f) => f === null)) continue
        const face = (deitada ? d.y : d.x) < 0 ? Math.max(...faces.map((f) => f ?? 0)) : Math.min(...faces.map((f) => f ?? 0))
        const x = deitada ? ao - (v.caixa.x1 + v.caixa.x2) / 2 : lado === 'oeste' ? face - v.caixa.x1 : face - v.caixa.x2
        const y = !deitada ? ao - (v.caixa.y1 + v.caixa.y2) / 2 : lado === 'norte' ? face - v.caixa.y1 : face - v.caixa.y2
        const r = andada(v.caixa, x, y)
        if (!livreEm(a.k, a.em, r, MOVEL | TAPETE | FRENTE, 1)) continue
        const diante = { x1: r.x1 - Math.max(0, d.x) * FRENTE_NA_PAREDE, x2: r.x2 - Math.min(0, d.x) * FRENTE_NA_PAREDE, y1: r.y1 - Math.max(0, d.y) * FRENTE_NA_PAREDE, y2: r.y2 - Math.min(0, d.y) * FRENTE_NA_PAREDE }
        if (!percorre(a.k, diante, (n) => a.k.pisa[n] === 1 && (a.em[n] & MOVEL) === 0)) continue
        const canto = [ao - meia - 0.5, ao + meia + 0.5].some((t) => (deitada ? t < 0 || t >= g.colunas : t < 0 || t >= g.linhas))
        out.push({ grupo, v, x, y, parede: lado, nota: vazioCom(a, v, x, y, rascunho) + PESO_DA_PAREDE - (canto ? PESO_DO_CANTO : 0) + gosto })
      }
    }
  })
  return out
}

/** Os lugares conferidos no mundo por grupo, a tantas casas um do outro. */
const LONGE_UM_DO_OUTRO = 0.6
const LUGARES_CONFERIDOS = 5
/** Os melhores lugares de um grupo, longe um do outro: cinco vizinhos do mesmo ponto falhariam pelo mesmo motivo. */
export function espalhados(lugares: readonly Lugar[]): Lugar[] {
  const out: Lugar[] = []
  for (const l of [...lugares].sort((a, b) => a.nota - b.nota)) {
    if (out.length === LUGARES_CONFERIDOS) break
    if (out.every((q) => q.parede !== l.parede || Math.hypot(q.x - l.x, q.y - l.y) >= LONGE_UM_DO_OUTRO)) out.push(l)
  }
  return out
}

/** O giro da cadeira que alguém puxou, em graus. */
const GIRO_SOLTO = 9
/** O passo com que o grupo de parede anda até a face, em casas, e até quanto. */
const PASSO_ATE_A_FACE = 1 / 32
const ATE_A_FACE = 0.3
/** Recuar mais que isto deixaria as costas do móvel longe da parede (a régua: 0,25). */
const RECUO = 0.2

/** Uma peça em (x, y) do quadro, em casas, com as costas para `costas`. */
export function pecaEm(g: GradeDaSala, peca: string, tipo: PecaPosta['tipo'], x: number, y: number, costas: Lado, torto = 0): PecaPosta {
  const centro = doQuadroAoMundo(g.quadro, noQuadro(g, x, y))
  const t = tamanhoPadrao(tipo, 'frente', g.lado)
  return { peca, tipo, x: centro.x, y: centro.y, giro: (giroPara('norte', costas) + g.quadro.giro + torto + 360) % 360, largura: t.width, altura: t.height }
}

/** Todas as peças valem no mundo: fora das paredes, das portas e das outras. */
export const deEmPe = (cx: ContextoDaPosicao, novas: readonly PecaPosta[], outras: readonly RetanguloGirado[]): boolean =>
  novas.every((p) => !firme(p) || posicaoValida(p, { ...cx, outras }).ok)

/** As peças do grupo no mundo, de pé; `null` = não ficam. */
export function dePe(g: GradeDaSala, cx: ContextoDaPosicao, atuais: readonly PecaPosta[], fixos: readonly RetanguloGirado[], l: Lugar, sorte: () => number): PecaPosta[] | null {
  const outras = [...atuais.filter(firme), ...fixos]
  const noLugar = (dx: number, dy: number, soltas: boolean): PecaPosta[] =>
    l.v.pecas.map((p) => {
      const posta = pecaEm(g, `meio:${l.grupo.id}`, p.tipo, l.x + p.x + dx, l.y + p.y + dy, p.costas, soltas && p.solta === true ? (sorte() * 2 - 1) * GIRO_SOLTO : 0)
      const daParede = l.parede !== undefined && p.costas === l.parede && !ehMovelDoChao(p.tipo)
      return daParede ? { ...posta, costas: girar(DIRECAO_DO_LADO[p.costas], { x: 0, y: 0 }, g.quadro.giro) } : posta
    })
  // A conta de pé não vê o que não barra: o canteiro e a horta (de chão) e o que pende da parede. Sem esta, o espelho e o
  // cabide andavam até 0,3 casa parede adentro, e o centro saía da sala: o Trocar não os achava e, na secreta, o recorte
  // da jogadora não os via como da sala (24/12/2026).
  const naSala = (p: PecaPosta): boolean => l.parede === undefined || !(ehMovelDoChao(p.tipo) || PENDURADAS.has(p.tipo)) || posicaoValida(p, { ...cx, outras: [] }).ok
  const vale = (novas: readonly PecaPosta[]): boolean => deEmPe(cx, novas, outras) && novas.every(naSala)
  const primeira = noLugar(0, 0, l.parede === undefined)
  if (l.parede === undefined) {
    if (vale(primeira)) return primeira
    const semGiro = noLugar(0, 0, false)
    return vale(semGiro) ? semGiro : null
  }
  // O da parede: a malha para um pouco antes da face (ou depois dela). Recua até valer e, valendo, anda até encostar.
  const d = DIRECAO_DO_LADO[l.parede]
  let novas = primeira
  let anda = 0
  while (!vale(novas) && anda > -RECUO) {
    anda -= PASSO_ATE_A_FACE
    novas = noLugar(d.x * anda, d.y * anda, false)
  }
  if (!vale(novas)) return null
  for (let q = anda + PASSO_ATE_A_FACE; q <= ATE_A_FACE; q += PASSO_ATE_A_FACE) {
    const maisPerto = noLugar(d.x * q, d.y * q, false)
    if (!vale(maisPerto)) break
    novas = maisPerto
  }
  return novas
}

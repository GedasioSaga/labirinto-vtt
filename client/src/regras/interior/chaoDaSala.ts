import { ehMovelDeCimaDaMesa } from '../../lib/doMobilia/catalogo'
import type { RetanguloGirado } from '../posicaoValida'
import type { PecaPosta } from './colocacao'
import { doMundoAoQuadro, LADOS, type GradeDaSala, type Lado } from './gradeDaSala'
import { FRENTE_DO_MOVEL, PENDURADAS } from './regua/moveis'
import { ehRenteAoPiso } from './rentesAoPiso'

/*
 * O CHÃO DA SALA NO MUNDO (24/12/2026, item 17): a malha de quem procura lugar depois de a arrumação estar de pé. Diz
 * onde se pisa, o que cobre cada ponto (tapete, móvel ou a frente livre de um móvel), qual é o maior pedaço vazio e
 * quanto do chão tem móvel: a mesma conta da régua (`regua/medida.ts`), pelas peças do arranjo e sem montar o mapa.
 * Tudo no quadro da sala, em casas. Quem chama: `meioDaSala.ts`, `lugarDoGrupo.ts` e `consertosDoMeio.ts`.
 */

/** A malha do chão, em casas: fina na sala comum, grossa no salão, para o clique responder na hora. */
const PASSO_FINO = 1 / 8
const PASSO_GROSSO = 1 / 4
const SALA_COMUM = 48

/** Um retângulo no quadro da sala, em casas. */
export interface Ret { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number }

/** O chão da sala na malha: onde se pisa e a frente das portas (1 = a casa colada, 2 = a seguinte). */
export interface Chao {
  readonly passo: number
  readonly colunas: number
  readonly linhas: number
  readonly pisa: Uint8Array
  readonly porta: Uint8Array
  readonly pontos: number
}

export function chaoDa(g: GradeDaSala): Chao {
  const passo = g.colunas * g.linhas <= SALA_COMUM ? PASSO_FINO : PASSO_GROSSO
  const colunas = Math.round(g.colunas / passo)
  const linhas = Math.round(g.linhas / passo)
  const pisa = new Uint8Array(colunas * linhas)
  const porta = new Uint8Array(colunas * linhas)
  const daPorta = new Uint8Array(g.dentro.length)
  for (const p of g.portas) p.frente.slice(0, p.secreta ? 1 : 2).forEach((casas, fundo) => { for (const i of casas) daPorta[i] = daPorta[i] === 0 ? fundo + 1 : Math.min(daPorta[i], fundo + 1) })
  const emCasas = (x: number, y: number): { x: number; y: number } => {
    const q = doMundoAoQuadro(g.quadro, { x, y })
    return { x: (q.x - g.quadro.origem.x) / g.lado, y: (q.y - g.quadro.origem.y) / g.lado }
  }
  const paredes = (g.paredes ?? []).map((w) => ({ a: emCasas(w.x1, w.y1), b: emCasas(w.x2, w.y2), meia: w.meia / g.lado }))
  let pontos = 0
  for (let l = 0; l < linhas; l += 1)
    for (let c = 0; c < colunas; c += 1) {
      const [x, y] = [(c + 0.5) * passo, (l + 0.5) * passo]
      const casa = Math.floor(y) * g.colunas + Math.floor(x)
      if (g.dentro[casa] === 0) continue
      porta[l * colunas + c] = daPorta[casa]
      const naParede = paredes.some(({ a, b, meia }) => {
        const [dx, dy] = [b.x - a.x, b.y - a.y]
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        return Math.hypot(x - a.x - t * dx, y - a.y - t * dy) < meia
      })
      if (naParede) continue
      pisa[l * colunas + c] = 1
      pontos += 1
    }
  return { passo, colunas, linhas, pisa, porta, pontos }
}

/** A caixa da peça no quadro da sala, em casas. */
export function caixaDa(g: GradeDaSala, p: RetanguloGirado): Ret {
  const q = doMundoAoQuadro(g.quadro, p)
  const a = ((p.giro - g.quadro.giro) * Math.PI) / 180
  const [cos, sen] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))]
  const [w, h] = [(p.largura * cos + p.altura * sen) / g.lado, (p.largura * sen + p.altura * cos) / g.lado]
  const [x, y] = [(q.x - g.quadro.origem.x) / g.lado, (q.y - g.quadro.origem.y) / g.lado]
  return { x1: x - w / 2, y1: y - h / 2, x2: x + w / 2, y2: y + h / 2 }
}

/** O que cobre o chão: 1 = tapete, 2 = móvel, 4 = a frente livre de um móvel. */
export const TAPETE = 1
export const MOVEL = 2
export const FRENTE = 4

/** Passa por cada ponto da malha com o meio dentro do retângulo; `false` = parou no meio. */
export function percorre(k: Chao, r: Ret, faz: (i: number) => boolean): boolean {
  const c1 = Math.max(0, Math.ceil(r.x1 / k.passo - 0.5))
  const c2 = Math.min(k.colunas - 1, Math.ceil(r.x2 / k.passo - 0.5) - 1)
  const l1 = Math.max(0, Math.ceil(r.y1 / k.passo - 0.5))
  const l2 = Math.min(k.linhas - 1, Math.ceil(r.y2 / k.passo - 0.5) - 1)
  for (let l = l1; l <= l2; l += 1) for (let c = c1; c <= c2; c += 1) if (!faz(l * k.colunas + c)) return false
  return true
}
export const pinta = (k: Chao, em: Uint8Array, r: Ret, bit: number): boolean => percorre(k, r, (i) => { em[i] |= bit; return true })

/** A faixa de `fundo` casas na frente do móvel, no quadro. */
export function frenteDa(g: GradeDaSala, p: PecaPosta, fundo: number): Ret {
  const r = caixaDa(g, p)
  const lado = LADOS[(LADOS.indexOf(costasDa(g, p)) + 2) % 4]
  if (lado === 'norte') return { ...r, y1: r.y1 - fundo, y2: r.y1 }
  if (lado === 'sul') return { ...r, y1: r.y2, y2: r.y2 + fundo }
  return lado === 'leste' ? { ...r, x1: r.x2, x2: r.x2 + fundo } : { ...r, x1: r.x1 - fundo, x2: r.x1 }
}

export const firme = (p: PecaPosta): boolean => !ehRenteAoPiso(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo) && !PENDURADAS.has(p.tipo) && p.emCima !== true

export function cobertoPor(g: GradeDaSala, k: Chao, pecas: readonly PecaPosta[], fixos: readonly RetanguloGirado[]): Uint8Array {
  const em = new Uint8Array(k.pisa.length)
  for (const f of fixos) pinta(k, em, caixaDa(g, f), MOVEL)
  for (const p of pecas) {
    if (ehRenteAoPiso(p.tipo)) pinta(k, em, caixaDa(g, p), TAPETE)
    if (!firme(p)) continue
    pinta(k, em, caixaDa(g, p), MOVEL)
    const fundo = FRENTE_DO_MOVEL[p.tipo] ?? 0
    if (fundo > 0) pinta(k, em, frenteDa(g, p, fundo), FRENTE)
  }
  return em
}

/** O maior retângulo de chão sem móvel nem tapete, e a parte do chão com móvel. */
export function medir(k: Chao, em: Uint8Array): { readonly onde: Ret; readonly casas: number; readonly vazio: number; readonly ocupado: number } {
  const v = varrer(k, em, new Uint16Array(k.colunas + 1), 0, 0)
  let cheios = 0
  for (let i = 0; i < em.length; i += 1) if (k.pisa[i] === 1 && (em[i] & MOVEL) !== 0) cheios += 1
  return { onde: v.onde, casas: v.maior * k.passo * k.passo, vazio: v.maior / Math.max(1, k.pontos), ocupado: cheios / Math.max(1, k.pontos) }
}

/** O retrato da varredura antes de cada linha: quem muda só da linha `l` para baixo recomeça dali (a nota de cada lugar é uma varredura). */
export interface Varredura { readonly alturas: Uint16Array; readonly maiores: Uint32Array }

export function varredura(k: Chao, em: Uint8Array): Varredura {
  const passo = k.colunas + 1
  const alturas = new Uint16Array(passo * k.linhas)
  const maiores = new Uint32Array(k.linhas)
  const altura = new Uint16Array(passo)
  let maior = 0
  for (let l = 0; l < k.linhas; l += 1) {
    alturas.set(altura, l * passo)
    maiores[l] = maior
    maior = varrer(k, em, altura, l, maior, l + 1).maior
  }
  return { alturas, maiores }
}

/** A parte do chão que o maior vazio toma, com `em` igual ao da varredura até a linha `l`. */
export function vazioDesde(k: Chao, em: Uint8Array, v: Varredura, l: number): number {
  const passo = k.colunas + 1
  return varrer(k, em, v.alturas.slice(l * passo, (l + 1) * passo), l, v.maiores[l]).maior / Math.max(1, k.pontos)
}

/** O maior retângulo de chão nu das linhas `de` a `ate`, em pontos: a pilha das alturas, linha a linha. */
function varrer(k: Chao, em: Uint8Array, altura: Uint16Array, de: number, jaMaior: number, ate = k.linhas): { readonly maior: number; readonly onde: Ret } {
  const pilha = new Int32Array(k.colunas + 2)
  let [maior, esquerda, direita, topoDoMaior, linha] = [jaMaior, 0, 0, 0, 0]
  for (let l = de; l < ate; l += 1) {
    let n = 0
    for (let c = 0; c <= k.colunas; c += 1) {
      const i = l * k.colunas + c
      const h = c < k.colunas && k.pisa[i] === 1 && (em[i] & (MOVEL | TAPETE)) === 0 ? altura[c] + 1 : 0
      while (n > 0 && altura[pilha[n - 1]] >= h) {
        const topo = altura[pilha[n - 1]]
        n -= 1
        const inicio = n === 0 ? 0 : pilha[n - 1] + 1
        if (topo * (c - inicio) <= maior) continue
        maior = topo * (c - inicio)
        esquerda = inicio
        direita = c
        topoDoMaior = topo
        linha = l
      }
      altura[c] = h
      pilha[n] = c
      n += 1
    }
    altura[k.colunas] = 0
  }
  return { maior, onde: { x1: esquerda * k.passo, x2: direita * k.passo, y1: (linha + 1 - topoDoMaior) * k.passo, y2: (linha + 1) * k.passo } }
}

export const andada = (r: Ret, x: number, y: number): Ret => ({ x1: r.x1 + x, y1: r.y1 + y, x2: r.x2 + x, y2: r.y2 + y })

/** Todo o retângulo é chão livre dos `bits`, e fora das `porta` primeiras casas da frente de cada porta. */
export const livreEm = (k: Chao, em: Uint8Array, r: Ret, bits: number, porta: number): boolean =>
  percorre(k, r, (i) => k.pisa[i] === 1 && (em[i] & bits) === 0 && (k.porta[i] === 0 || k.porta[i] > porta))

/** O lado do quadro para onde ficam as costas da peça. */
export const costasDa = (g: GradeDaSala, p: PecaPosta): Lado => LADOS[((Math.round((p.giro - g.quadro.giro) / 90) % 4) + 4) % 4]

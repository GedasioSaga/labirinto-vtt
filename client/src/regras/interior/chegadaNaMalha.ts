import type { TipoMobilia } from '../../types/map'
import type { RetanguloGirado } from '../posicaoValida'
import { caixaDa, firme, frenteDa, percorre, pinta, MOVEL, type Chao, type Ret } from './chaoDaSala'
import type { PecaPosta } from './colocacao'
import type { GradeDaSala } from './gradeDaSala'
import { ehAssento, ehTampo } from './regua/comodos'
import { FAMILIA_DO_MOVEL, FRENTE_DO_MOVEL } from './regua/moveis'

/*
 * A CHEGADA A PÉ NA MALHA (24/12/2026, item 17): quantas portas e quantos móveis de uso ficam sem caminho desde a
 * primeira porta. A de `salaNoMundo.ts` conta por casa inteira, e na cozinha de 4x4 um armário de meia casa de fundo
 * fechava a sala; esta anda na malha fina, com o corpo de quem passa, como a régua (`regua/espaco.ts`). A cadeira não
 * barra: quem passa a empurra. Quem chama: `meioDaSala.ts` e `consertosDoMeio.ts`.
 */

/** Meia largura de quem passa, em casas (0,56 casa = 0,84 m; a régua pede 0,75 m). */
const CORPO = 0.28
/** Até onde a mão alcança o móvel, da beira do caminho. */
const ALCANCE = 0.4

const deUso = (tipo: TipoMobilia): boolean => FRENTE_DO_MOVEL[tipo] !== undefined || FAMILIA_DO_MOVEL.has(tipo) || ehTampo(tipo)

export function semChegada(g: GradeDaSala, k: Chao, pecas: readonly PecaPosta[], fixos: readonly RetanguloGirado[]): number {
  const cheio = new Uint8Array(k.pisa.length)
  for (const f of fixos) pinta(k, cheio, caixaDa(g, f), MOVEL)
  const firmes = pecas.filter(firme)
  for (const p of firmes) if (!ehAssento(p.tipo) || p.largura > g.lado) pinta(k, cheio, caixaDa(g, p), MOVEL)
  const passa = ondePassa(k, cheio)
  const visto = new Uint8Array(k.pisa.length)
  const portas = g.portas.filter((p) => !p.secreta).map((p) => p.frente[0] ?? [p.ancora])
  const fila: number[] = []
  const entra = (i: number): void => {
    if (passa[i] === 0 || visto[i] === 1) return
    visto[i] = 1
    fila.push(i)
  }
  const naCasa = (casa: number): Ret => {
    const [c, l] = [casa % g.colunas, Math.floor(casa / g.colunas)]
    return { x1: c, y1: l, x2: c + 1, y2: l + 1 }
  }
  for (const casa of portas[0] ?? []) percorre(k, naCasa(casa), (i) => { entra(i); return true })
  for (let n = 0; n < fila.length; n += 1) {
    const i = fila[n]
    const c = i % k.colunas
    if (c > 0) entra(i - 1)
    if (c < k.colunas - 1) entra(i + 1)
    if (i >= k.colunas) entra(i - k.colunas)
    if (i < visto.length - k.colunas) entra(i + k.colunas)
  }
  const chega = (r: Ret): boolean => !percorre(k, r, (i) => visto[i] === 0)
  const portasRuins = portas.slice(1).filter((casas) => !casas.some((casa) => chega(naCasa(casa)))).length
  return portasRuins + firmes.filter((p) => {
    if (!deUso(p.tipo)) return false
    if ((FRENTE_DO_MOVEL[p.tipo] ?? 0) > 0) return !chega(frenteDa(g, p, ALCANCE))
    const r = caixaDa(g, p)
    return !chega({ x1: r.x1 - ALCANCE, y1: r.y1 - ALCANCE, x2: r.x2 + ALCANCE, y2: r.y2 + ALCANCE })
  }).length
}

/** Os pontos em que o corpo cabe: longe `CORPO` de todo móvel e de toda parede. */
function ondePassa(k: Chao, cheio: Uint8Array): Uint8Array {
  const raio = CORPO / k.passo
  const longe: number[] = []
  const n = Math.floor(raio)
  for (let y = -n; y <= n; y += 1) for (let x = -n; x <= n; x += 1) if ((x !== 0 || y !== 0) && Math.hypot(x, y) <= raio) longe.push(x, y)
  const passa = Uint8Array.from(k.pisa)
  for (let i = 0; i < passa.length; i += 1) {
    if (k.pisa[i] === 1 && cheio[i] === 0) continue
    passa[i] = 0
    const [c, l] = [i % k.colunas, Math.floor(i / k.colunas)]
    for (let q = 0; q < longe.length; q += 2) {
      const [x, y] = [c + longe[q], l + longe[q + 1]]
      if (x >= 0 && y >= 0 && x < k.colunas && y < k.linhas) passa[y * k.colunas + x] = 0
    }
  }
  return passa
}

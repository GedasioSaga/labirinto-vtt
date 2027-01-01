/** AS CONTAS DE LUGAR DO CONSTRUTOR: os cantos de uma casa, a linha de uma rua, a beira dela e as caixas do que mudou. Puras e sem estado. */
import { caixaDosPontos, cantosDoRetangulo, comprimento, type Caixa, type MedidaDaLinha, type Ponto } from '../cidade/contas'
import { curva } from '../cidade/mar/curvas'
import { ZONAS, type Medida } from './catalogo'
import type { AguaDaCidade, Casa, Faixa, Lado, Muro, Segmento, Terreno, Zona } from './tipos'

/** O trecho de rua que ele deixou vazio de propósito. */
export const VAGO = -1

type NoLugar = Pick<Casa, 'x' | 'y' | 'giro'>
export const cantosDaCasa = (c: NoLugar & Pick<Casa, 'w' | 'd'>): Terreno => cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d)
/** A casa com o quintal dela atrás. */
export const terrenoDaCasa = ({ x, y, giro, w, d, q }: NoLugar & Pick<Casa, 'w' | 'd' | 'q'>): Terreno => cantosDoRetangulo(x + (Math.sin(giro) * q) / 2, y - (Math.cos(giro) * q) / 2, giro, w, d + q)
export const portaDaCasa = ({ x, y, giro, d }: NoLugar & Pick<Casa, 'd'>): Ponto => [x - Math.sin(giro) * (d / 2), y + Math.cos(giro) * (d / 2)]
export const linhaDoMuro = (m: Pick<Muro, 'p' | 'fechada'>): readonly Ponto[] => (m.fechada ? [...m.p, m.p[0]] : m.p)

const linhas = new WeakMap<readonly Ponto[], readonly Ponto[]>()
/** A linha curva da rua (ou da obra), amostrada. O registro guarda só os pontos que o mestre deu. */
export function linhaDaRua({ p, reta }: { readonly p: readonly Ponto[]; readonly reta?: boolean }): readonly Ponto[] {
  if (reta === true) return p
  let linha = linhas.get(p)
  if (linha === undefined) linhas.set(p, (linha = curva(p)))
  return linha
}

const suaves = new WeakMap<readonly Ponto[], readonly Ponto[]>()
/** O contorno de um bairro como ele se vê: os pontos dele, ou a curva que passa por eles. */
export function contornoDoBairro({ p, curva: suave }: { readonly p: readonly Ponto[]; readonly curva?: boolean }): readonly Ponto[] {
  if (suave !== true) return p
  let pronto = suaves.get(p)
  if (pronto === undefined) suaves.set(p, (pronto = curva([...p, p[0]], 1.5).slice(0, -1)))
  return pronto
}
/** O bairro que tem contorno, e não só beira pintada. */
export type ZonaComForma = Zona & { readonly p: readonly Ponto[] }
export const temForma = (zona: Zona): zona is ZonaComForma => zona.p !== undefined

export const folgaDaAgua = (...formas: readonly (AguaDaCidade | null)[]): number => Math.max(...formas.map((a) => a?.raio ?? a?.folga ?? 0)) + 7

/** As caixas ao longo de uma linha: uma caixa só para uma rua comprida pegaria meia cidade. */
export function caixasDaLinha(linha: readonly Ponto[], folga: number): Caixa[] {
  const caixas: Caixa[] = []
  for (let i = 0; i < Math.max(1, linha.length - 1); i += 8) caixas.push(caixaDosPontos(linha.slice(i, i + 9), folga))
  return caixas
}

/** Só onde a linha nova difere da velha. */
export function caixasDaMudanca(antes: readonly Ponto[], depois: readonly Ponto[], folga: number): Caixa[] {
  const tem = (linha: readonly Ponto[]): ReadonlySet<string> => new Set(linha.map(String))
  const [velhos, novos] = [tem(antes), tem(depois)]
  // O vizinho do ponto que mudou também conta: o trecho entre os dois andou.
  const mudados = (linha: readonly Ponto[], outros: ReadonlySet<string>): readonly Ponto[] => linha.filter((_, i) => [i - 1, i, i + 1].some((k) => k >= 0 && k < linha.length && !outros.has(String(linha[k]))))
  const pontos = [...mudados(antes, novos), ...mudados(depois, velhos)]
  if (pontos.length === 0) return antes.length === depois.length ? caixasDaLinha(depois, folga) : [caixaDosPontos(depois, folga)]
  return [caixaDosPontos(pontos, folga + 6)]
}
/** O mesmo para o que nasceu ou saiu: aí é a linha inteira, e o miolo dela. */
export const caixasDaTroca = (antes: readonly Ponto[] | null, depois: readonly Ponto[] | null, folga: number): Caixa[] =>
  antes !== null && depois !== null ? caixasDaMudanca(antes, depois, folga) : [caixaDosPontos(antes ?? depois ?? [], folga)]

export interface LugarNaBeira {
  readonly x: number
  readonly y: number
  readonly giro: number
}
/** O lugar de uma casa de frente `w` encostada na rua, com o meio dela a `s` do começo. */
export function naBeira(medida: MedidaDaLinha, larguraDaRua: number, lado: Lado, s: number, w: number, d: number, recuo: number): LugarNaBeira {
  const a = medida.em(Math.max(0, s - w / 2))
  const b = medida.em(Math.min(medida.total, s + w / 2))
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const sinal = lado === 'e' ? 1 : -1
  const nx = (-(b[1] - a[1]) / l) * sinal
  const ny = ((b[0] - a[0]) / l) * sinal
  // Na curva o meio da corda fica para dentro do eixo: a frente conta do eixo.
  const [cx, cy] = medida.em(s)
  const fora = Math.max(0, (cx - (a[0] + b[0]) / 2) * nx + (cy - (a[1] + b[1]) / 2) * ny)
  const f = larguraDaRua / 2 + recuo + d / 2 + fora
  return { x: (a[0] + b[0]) / 2 + nx * f, y: (a[1] + b[1]) / 2 + ny * f, giro: Math.atan2(nx, -ny) }
}

/** De que lado da linha o ponto está e em que fração do comprimento. */
export function ladoELugar(linha: readonly Ponto[], x: number, y: number): { readonly lado: Lado; readonly t: number } {
  let melhor: { readonly d: number; readonly s: number; readonly lado: Lado } = { d: Infinity, s: 0, lado: 'e' }
  let ate = 0
  for (let i = 1; i < linha.length; i += 1) {
    const [a, b] = [linha[i - 1], linha[i]]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1e-6
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / (l * l)))
    const d = comprimento(x - a[0] - (b[0] - a[0]) * t, y - a[1] - (b[1] - a[1]) * t)
    if (d < melhor.d) melhor = { d, s: ate + t * l, lado: (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0 ? 'e' : 'd' }
    ate += l
  }
  return { lado: melhor.lado, t: melhor.s / (ate || 1) }
}

/** As faixas de um lado da rua, com os buracos preenchidos de "sem dono". */
export function faixasCheias(faixas: readonly Faixa[]): readonly Faixa[] {
  const cheias: Faixa[] = []
  let ate = 0
  for (const f of faixas) {
    if (f[0] > ate + 1e-6) cheias.push([ate, f[0], 0, 0])
    cheias.push(f)
    ate = f[1]
  }
  if (ate < 1 - 1e-6) cheias.push([ate, 1, 0, 0])
  return cheias
}

export interface JeitoDoLote {
  readonly frentes: readonly Medida[]
  readonly recuo: number
  readonly vao: number
  readonly fundo: number
}
/** O que ele mexeu no bairro muda a medida das casas: tamanho, distância e quintal. */
export function jeitoDoLote({ tipo, tamanho, aperto, quintal }: Pick<Zona, 'tipo' | 'tamanho' | 'aperto' | 'quintal'>): JeitoDoLote {
  const { frentes, recuo, vao, fundo } = ZONAS[tipo]
  const porArea = [...frentes].sort((a, b) => a[0] * a[1] - b[0] * b[1])
  const n = porArea.length
  const de = Math.max(0, Math.round((tamanho - 0.5) * 2 * (n - 1)))
  const ate = Math.min(n, Math.round(n + (tamanho - 0.5) * 2 * (n - 1)))
  return {
    frentes: tamanho === 0.5 ? frentes : porArea.slice(de, Math.max(de + 1, ate)), recuo,
    vao: vao * (0.15 + (1 - aperto) * 1.7) + (aperto < 0.4 ? (0.4 - aperto) * 7 : 0), fundo: fundo * quintal * 2,
  }
}

export const segmento = (linha: readonly Ponto[], i: number, largura: number, id: number): Segmento => ({ a: linha[i - 1], b: linha[i], r: largura / 2, id })

/**
 * A TERRA QUE SE PUXA: a ilha e o continente são a beira do mar, e a conta da costa (`regras/cidade/mar/acomodar.ts`) já sabe pôr a areia, as
 * pedras, as casas e as pontes onde a água avança ou recua. Aqui o ponto puxado vira só o pedaço entre a margem velha e a nova. Puro.
 */
import { caixaDosPontos, caixasSeTocam, comprimento, dentroDoContorno, type Ponto } from '../cidade/contas'
import { tracoDaForma } from '../cidade/mar/campo'
import { meioDoContorno } from './arruar'
import { distanciaAoContorno } from './indice'
import type { AguaDaCidade } from './tipos'

export const ehTerra = ({ faz }: Pick<AguaDaCidade, 'faz'>): boolean => faz === 'terra'

/** A terra que não toca a borda do mapa se leva inteira; a que toca é o continente, e só a beira dela se puxa. */
export const ehIlhaInteira = ({ faz, p }: AguaDaCidade, [largura, altura]: Ponto): boolean => faz === 'terra' && p.every(([x, y]) => x > 1 && y > 1 && x < largura - 1 && y < altura - 1)

/** Um ponto de dentro da terra: é por ele que os gestos da ilha a acham. */
export function pontoDeDentro({ p }: Pick<AguaDaCidade, 'p'>): Ponto {
  const meio = meioDoContorno(p)
  const paraDentro = p.map(([x, y]): Ponto => [x + (meio[0] - x) * 0.15, y + (meio[1] - y) * 0.15])
  return [meio, ...paraDentro].find(([x, y]) => dentroDoContorno(p, x, y)) ?? meio
}

/** De quanto em quanto do traço se pergunta se ali é terra, em casas: o retângulo só tem os quatro cantos. */
const PASSO_DO_TRACO = 1
/** Este traço de Mar ou de Terra encosta nesta terra? `raio` 0 = o traço dá a volta, e vale o que está dentro dele. */
export function tocaNaTerra(terra: AguaDaCidade, traco: readonly Ponto[], raio: number): boolean {
  const margem = tracoDaForma(terra)
  if (!caixasSeTocam(caixaDosPontos(traco, raio), caixaDosPontos(margem))) return false
  const naMargem = ([x, y]: Ponto): boolean => distanciaAoContorno(margem, x, y) < raio
  const volta = raio > 0 ? traco : [...traco, traco[0]]
  const passou = volta.some((b, i) => {
    const a = volta[Math.max(0, i - 1)]
    const partes = Math.max(1, Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / PASSO_DO_TRACO))
    return Array.from({ length: partes }, (_, k): Ponto => [b[0] + ((a[0] - b[0]) * k) / partes, b[1] + ((a[1] - b[1]) * k) / partes]).some(naMargem)
  })
  return passou || (raio === 0 && margem.some(([x, y]) => dentroDoContorno(traco, x, y)))
}

export interface PedacoDaCosta {
  readonly traco: readonly Ponto[]
  readonly faz: 'agua' | 'terra'
}
const iguais = (a: Ponto | undefined, b: Ponto | undefined): boolean => a !== undefined && b !== undefined && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.01

/** `k` = o ponto mexido na lista nova; no que saiu, o lugar em que ele estava. `null` = a margem não andou. */
export function pedacoDaCosta(terra: AguaDaCidade, nova: readonly Ponto[], k: number, mexido: Ponto): PedacoDaCosta | null {
  if (nova.length < 3) return null
  // O ponto mexido vai para o meio da volta: o pedaço que muda fica inteiro, sem passar pela emenda do anel.
  const virar = (p: readonly Ponto[]): readonly Ponto[] => {
    const de = (k + Math.floor(p.length / 2)) % p.length
    return [...p.slice(de), ...p.slice(0, de)]
  }
  const volta = (p: readonly Ponto[]): readonly Ponto[] => tracoDaForma({ faz: 'terra', p: virar(p), beira: 'praia', folga: 0 })
  const [velha, outra] = [volta(terra.p), volta(nova)]
  const menor = Math.min(velha.length, outra.length)
  let [a, b] = [0, 0]
  while (a < menor && iguais(velha[a], outra[a])) a += 1
  while (b < menor - a && iguais(velha[velha.length - 1 - b], outra[outra.length - 1 - b])) b += 1
  const entre = (p: readonly Ponto[]): readonly Ponto[] => p.slice(Math.max(0, a - 1), p.length - Math.max(0, b - 1))
  const traco = [...entre(velha), ...[...entre(outra)].reverse()]
  if (traco.length < 4) return null
  const entrou = nova.some((p) => p === mexido)
  // O ponto novo fora da margem velha é terra que cresceu; o que saiu de dentro da margem nova também.
  return { traco, faz: dentroDoContorno(entrou ? velha : outra, mexido[0], mexido[1]) === entrou ? 'agua' : 'terra' }
}

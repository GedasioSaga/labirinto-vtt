/**
 * TROCAR A TERRA (P58): uma ilha muda, e só ela se refaz. As margens que a mudança não toca continuam os mesmos números, para nenhuma
 * outra ilha se mexer nem um décimo; as tocadas e as formas novas se medem juntas num pedaço do mapa. Pura.
 */
import { areaComSinal } from '../../../../lib/agua/aneis'
import { caixaDosPontos, caixasSeTocam, curto, type Caixa, type Ponto } from '../../contas'
import { aneisDoCampo, beiraDosAneis, fechado, pares, type MarEmCasas } from '../aneisDoMar'
import { fazerCampo, medidorDaForma, tracoDaForma, type FormaDoMar } from '../campo'
import { passarDaMoldura } from '../margem'
import { terrasDoMar, type MarMedido, type Terra } from './terras'

/** Mar em volta do que se refaz: a conta da margem precisa dele. */
const FOLGA_DO_PEDACO = 12

/** Um número é o anel de antes, no lugar dele na lista antiga; uma lista é um anel novo, em casas. */
export type AnelTrocado = number | readonly number[]

export interface AneisTrocados {
  readonly ilhas: readonly AnelTrocado[]
  readonly bancos: readonly AnelTrocado[]
}

const ehNovo = (a: AnelTrocado): a is readonly number[] => typeof a !== 'number'
export const aneisNovos = (aneis: readonly AnelTrocado[]): (readonly number[])[] => aneis.filter(ehNovo)
/** A lista inteira, com os anéis de antes no lugar dos números. */
export const montarAneis = <T>(trocados: readonly AnelTrocado[], antes: readonly T[], novo: (xy: readonly number[]) => T): T[] => trocados.map((a) => (ehNovo(a) ? novo(a) : antes[a]))
/** O mesmo mar com os anéis trocados. */
export const comOsAneis = <T extends MarEmCasas>(mar: T, { ilhas, bancos }: AneisTrocados): T => ({ ...mar, ilhas: montarAneis(ilhas, mar.ilhas, (xy) => xy), bancos: montarAneis(bancos, mar.bancos, (xy) => xy) })

const largaDe = (f: FormaDoMar): number => f.raio ?? f.folga ?? 0

/** A forma nova encosta nesta terra? */
function toca(forma: FormaDoMar, terra: Terra, donoDe: (x: number, y: number, alcance?: number) => Terra | null): boolean {
  const larga = largaDe(forma) + 1
  if (!caixasSeTocam(caixaDosPontos(tracoDaForma(forma), larga), terra.caixa)) return false
  const medir = medidorDaForma(forma)
  return terra.p.some(([x, y]) => medir(x, y) > -1) || tracoDaForma(forma).some(([x, y]) => donoDe(x, y, Math.min(9, larga)) === terra)
}

const juntar = (caixas: readonly Caixa[]): Caixa => [Math.min(...caixas.map((c) => c[0])), Math.min(...caixas.map((c) => c[1])), Math.max(...caixas.map((c) => c[2])), Math.max(...caixas.map((c) => c[3]))]

/**
 * Tira as terras `saem` e põe as formas `novas` por cima do que fica. `beiraDaNova` = que beira há em cada ponto de uma forma nova que
 * já vem pronta (a ilha que só mudou de tamanho guarda a areia onde ela estava).
 */
export function trocarTerra(mar: MarMedido, saem: ReadonlySet<Terra>, novas: readonly FormaDoMar[], beiraDaNova?: (x: number, y: number) => number): AneisTrocados {
  const { todas, donoDe } = terrasDoMar(mar)
  const formas = novas.map((f): FormaDoMar => ({ ...f, p: passarDaMoldura(f.p, mar.largura, mar.altura) }))
  const tocadas = todas.filter((t) => !saem.has(t) && formas.some((f) => toca(f, t, donoDe)))
  const fora = [...saem, ...tocadas]
  const [semIlhas, semBancos] = [new Set(fora.flatMap((t) => [t.qual, ...t.lagoas])), new Set(fora.flatMap((t) => t.areias))]
  const ilhas = mar.ilhas.flatMap((_, k) => (semIlhas.has(k) ? [] : [k]))
  const bancos = mar.bancos.flatMap((_, k) => (semBancos.has(k) ? [] : [k]))
  if (formas.length === 0) return { ilhas, bancos }

  const [a, b, c, d] = juntar([...tocadas.map((t) => t.caixa), ...formas.map((f) => caixaDosPontos(tracoDaForma(f), largaDe(f)))])
  const [x0, y0] = [Math.max(0, Math.floor(a - FOLGA_DO_PEDACO)), Math.max(0, Math.floor(b - FOLGA_DO_PEDACO))]
  const [x1, y1] = [Math.min(mar.largura, Math.ceil(c + FOLGA_DO_PEDACO)), Math.min(mar.altura, Math.ceil(d + FOLGA_DO_PEDACO))]
  const levar = ([x, y]: Ponto): Ponto => [x - x0, y - y0]
  const daqui = (xy: readonly number[]): number[] => xy.map((v, i) => v - (i % 2 === 0 ? x0 : y0))
  const deVolta = (xy: readonly number[]): number[] => xy.map((v, i) => curto(v + (i % 2 === 0 ? x0 : y0)))
  const prontas = tocadas.flatMap((t) => [t.qual, ...t.lagoas]).map((k) => ({ xy: mar.ilhas[k], area: areaComSinal(mar.ilhas[k]) })).sort((u, v) => Math.abs(v.area) - Math.abs(u.area))
    .map(({ xy, area }): FormaDoMar => ({ faz: area >= 0 ? 'terra' : 'agua', reta: true, pronta: true, beira: 'falesia', p: fechado(pares(daqui(xy))) }))
  const naBeira = tocadas.length > 0 || beiraDaNova === undefined ? beiraDosAneis(prontas.map((f) => f.p), tocadas.flatMap((t) => t.areias.map((k) => daqui(mar.bancos[k])))) : (x: number, y: number): number => beiraDaNova(x + x0, y + y0)
  const campo = fazerCampo({ base: 'agua', formas: [...prontas, ...formas.map((f): FormaDoMar => ({ ...f, p: f.p.map(levar) }))] }, x1 - x0, y1 - y0, [], { beiraEm: naBeira, origem: [x0, y0] })
  const feitos = aneisDoCampo(campo)
  return { ilhas: [...ilhas, ...feitos.ilhas.map(deVolta)], bancos: [...bancos, ...feitos.bancos.map(deVolta)] }
}

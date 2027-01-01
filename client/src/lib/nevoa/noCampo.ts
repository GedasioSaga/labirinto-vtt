/**
 * O QUE DO QUINTAL É CHÃO PARA A ZONA OCULTA E A SALA SECRETA. O campo em volta fica inteiro, senão a roça aparada desenharia o lugar escondido. O que o
 * mestre desenhou no Construtor não é campo: o enfeite e o caminho saem com o lugar deles, e a praça ou a plantação fica se algum pedaço dela
 * está de fora, mas a que está toda lá dentro some. Puro.
 */
import type { PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { casasAbertas } from '../../regras/cidade/abertas'
import { dentroDoContorno } from '../../regras/cidade/contas'
import { emRetalhos } from '../../regras/cidade/retalho'
import { doConstrutor, quintalDoConstrutor } from '../../regras/construtor/quintal'
import type { RegionPoint } from '../../types/map'
import type { CidadeDoMapa } from '../../types/mapa/cidade'

interface Desenhado {
  readonly enfeites: ReadonlySet<string>
  /** De que área é cada retalho, e todos os dela. */
  readonly areas: ReadonlyMap<string, readonly RegionPoint[]>
}

/** O lugar em centésimos de casa, como o bloco o guarda. */
const chave = (p: PecaDoQuintal): string => `${p.tipo === 'objeto' ? p.peca : p.tipo}|${Math.round(p.x * 100)}|${Math.round(p.y * 100)}`
const desenhados = new WeakMap<CidadeDoMapa, Desenhado>()

function desenhadoEm(cidade: CidadeDoMapa): Desenhado | null {
  if (cidade.construtor === undefined) return null
  let pronto = desenhados.get(cidade)
  if (pronto === undefined) {
    const daMao = doConstrutor(cidade.construtor)
    const areas = daMao.areas.flatMap((a) => {
      const retalhos = emRetalhos(a.p, 'praca')
      const lugares = retalhos.map((r): RegionPoint => ({ x: r.x * cidade.grade, y: r.y * cidade.grade }))
      return retalhos.map((r) => [chave(r), lugares] as const) // as const: o par vira entrada do Map
    })
    const pecas = quintalDoConstrutor(daMao, [...cidade.casas, ...casasAbertas({ cidade }).map((a) => a.c)])
    pronto = { enfeites: new Set(pecas.filter((p) => p.tipo !== 'retalho' || p.qual === 'terra').map(chave)), areas: new Map(areas) }
    desenhados.set(cidade, pronto)
  }
  return pronto
}

/** Diz de cada peça se ela fica mesmo com o meio dela dentro do lugar. */
export function noCampo(cidade: CidadeDoMapa | undefined, escondido: (p: RegionPoint) => boolean): (p: PecaDoQuintal) => boolean {
  const bairros = cidade?.bairros ?? []
  const daMao = cidade === undefined ? null : desenhadoEm(cidade)
  const passa = new Map<readonly RegionPoint[], boolean>()
  return (p) => {
    if (p.tipo === 'roca') return true
    if (daMao !== null) {
      const area = p.tipo === 'retalho' && p.qual !== 'terra' ? daMao.areas.get(chave(p)) : undefined
      if (area !== undefined) {
        const fica = passa.get(area) ?? area.some((lugar) => !escondido(lugar))
        passa.set(area, fica)
        return fica
      }
      if (daMao.enfeites.has(chave(p))) return false
    }
    // A copa é do campo quando está fora de todo bairro. O retalho que o mapa já não tem é lembrança, e sai como o resto do lugar.
    return p.tipo !== 'retalho' && !bairros.some((b) => dentroDoContorno(b.contorno, p.x, p.y))
  }
}

/** LEVAR, APAGAR E COPIAR a seleção inteira, com bairro ou sem. O bairro leva junto o que nasceu com ele e o que está inteiro dentro dele. */
import { areaDoContorno, caixaDosPontos, curto, type Caixa, type Ponto } from '../cidade/contas'
import type { JeitoDoMoinho } from '../cidade/gestoDoMoinho'
import { MENOR_BAIRRO, apagarBairro, apararRuas, doBairro, encherDeRuas, exigeBairro, largarChao, naAgua, noMapa, tomarChao } from './bairro'
import { apagarVarios, assentar, colar, comOsDonos, copiar, ehCasa, ehRua, levarVarios, porQueNaoCabe, type Copia } from './casas'
import type { Cidade } from './cidade'
import { fazer, naoDa, valorDe } from './fazer'
import { giraEmVolta } from './indice'
import { caixasDaLinha, linhaDaRua, type ZonaComForma } from './lugares'
import { Recusa } from './mesa'
import { EM_VOLTA_DA_RUA } from './ruas'
import type { Casa, Escolhido, Feito, Planta } from './tipos'
import { nomeDaCasa } from './vestir'

type Leva = (p: Ponto) => Ponto
const chaveDe = ({ tabela, id }: Escolhido): string => `${tabela}|${id}`

/** O que vai junto quando o bairro anda. */
interface DentroDoBairro {
  readonly ruas: readonly number[]
  readonly areas: readonly number[]
  readonly muros: readonly number[]
  readonly casas: readonly number[]
  readonly plantas: readonly number[]
}
export function dentroDoBairro(c: Cidade, id: number): DentroDoBairro {
  const { dentro, caixa } = doBairro(exigeBairro(c, id))
  const inteiro = ({ p }: { readonly p: readonly Ponto[] }): boolean => p.every(([x, y]) => dentro(x, y))
  const noChao = ({ x, y }: Casa | Planta): boolean => x > caixa[0] && x < caixa[2] && y > caixa[1] && y < caixa[3] && dentro(x, y) && c.donoDoChao(x, y)?.id === id
  const { ruas, areas, muros, casas, plantas } = c.mesa.t
  return {
    ruas: [...ruas.values()].filter((r) => r.da === id || inteiro(r)).map((r) => r.id),
    areas: [...areas.values()].filter(inteiro).map((r) => r.id),
    muros: [...muros.values()].filter((r) => r.trancada !== true && inteiro(r)).map((r) => r.id),
    casas: [...casas.values()].filter((r) => (r.mao || r.trancada) && noChao(r)).map((r) => r.id),
    plantas: [...plantas.values()].filter((r) => r.mao && noChao(r)).map((r) => r.id),
  }
}
const escolhidos = ({ ruas, areas, muros, casas, plantas }: DentroDoBairro): Escolhido[] => [
  ...ruas.map((id): Escolhido => ({ tabela: 'ruas', id })), ...areas.map((id): Escolhido => ({ tabela: 'areas', id })), ...muros.map((id): Escolhido => ({ tabela: 'muros', id })),
  ...casas.map((id): Escolhido => ({ tabela: 'casas', id })), ...plantas.map((id): Escolhido => ({ tabela: 'plantas', id })),
]

/** Leva o bairro inteiro. As casas que nasceram sozinhas não viajam: o lote é o mesmo, e a mesma casa nasce no lugar novo. */
function levarBairro(c: Cidade, id: number, leva: Leva, vira: number): Escolhido[] {
  const antes = exigeBairro(c, id)
  const vaiJunto = dentroDoBairro(c, id)
  const dele = vaiJunto.casas.map((n) => c.exige('casas', n))
  const trancada = dele.find((r) => r.trancada)
  if (trancada !== undefined) throw new Recusa(`${nomeDaCasa(trancada)} está trancada e segura o bairro aqui. Destranque a casa para levar tudo.`, { tabela: 'casas', id: trancada.id })
  for (const casa of [...c.mesa.t.casas.values()]) if (casa.zona === id && !casa.mao) c.mesa.tira('casas', casa.id)
  for (const r of dele) c.mesa.tira('casas', r.id)
  const caixas = levarAsLinhas(c, vaiJunto, leva)
  const lugar = doBairro(antes)
  c.mesa.troca('zonas', id, { p: noMapa(c, antes.p.map(leva)), ordem: c.mesa.novoId() })
  const zona = exigeBairro(c, id)
  largarChao(c, antes, lugar)
  tomarChao(c, zona, () => true)
  if (caixas.length > 0) c.acomodar(caixas)
  apararRuas(c, naAgua(c), doBairro(zona).caixa, (r) => r.da === id)
  for (const r of dele) {
    const [x, y] = leva([r.x, r.y])
    const nova: Casa = { ...r, x: curto(x), y: curto(y), giro: r.giro + vira }
    if (porQueNaoCabe(c, nova) === null) assentar(c, nova)
    else c.darUmPasso(nova)
  }
  for (const n of vaiJunto.plantas) {
    const r = c.pega('plantas', n)
    if (r === null) continue
    const [x, y] = leva([r.x, r.y])
    c.mesa.troca('plantas', n, { x: curto(x), y: curto(y), giro: r.giro + vira })
  }
  encherDeRuas(c, zona)
  return [{ tabela: 'zonas', id }, ...escolhidos(vaiJunto)]
}
/** As ruas, as praças e os muros do bairro no lugar novo. Devolve as caixas do que mudou, no velho e no novo. */
function levarAsLinhas(c: Cidade, { ruas, areas, muros }: DentroDoBairro, leva: Leva): Caixa[] {
  const caixas: Caixa[] = []
  const levada = (p: readonly Ponto[]): { readonly p: readonly Ponto[] } => ({ p: noMapa(c, p.map(leva)) })
  for (const n of ruas) {
    const r = c.exige('ruas', n)
    for (const o of [r, c.mesa.troca('ruas', n, levada(r.p))]) caixas.push(...caixasDaLinha(linhaDaRua(o), r.largura / 2 + EM_VOLTA_DA_RUA))
  }
  for (const n of areas) {
    const r = c.exige('areas', n)
    for (const o of [r, c.mesa.troca('areas', n, levada(r.p))]) caixas.push(caixaDosPontos(o.p, 3))
  }
  for (const n of muros) {
    const r = c.exige('muros', n)
    for (const o of [r, c.mesa.troca('muros', n, levada(r.p))]) caixas.push(...caixasDaLinha(o.p, 3))
  }
  return caixas
}

/** Os bairros com contorno que estão na seleção. */
const bairrosDa = (c: Cidade, selecao: readonly Escolhido[]): readonly ZonaComForma[] => selecao.flatMap((s) => (s.tabela === 'zonas' ? (c.bairros.get(s.id)?.zona ?? []) : []))

/** Move ou gira o que está selecionado, com bairro ou sem. O contorno para na beira do mapa. */
function levarTudo(c: Cidade, selecao: readonly Escolhido[], leva: Leva, vira: number, nome: string): Feito<number> {
  const bairros = bairrosDa(c, selecao)
  if (bairros.length === 0) return levarVarios(c, selecao, leva, vira, nome)
  const { largura: L, altura: A } = c.mesa
  const [x0, y0, x1, y1] = caixaDosPontos(bairros.flatMap((z) => z.p.map(leva)))
  if (x1 - x0 > L - 4 || y1 - y0 > A - 4) return naoDa('O bairro não cabe no mapa desse jeito.')
  const [volta, desce] = [Math.max(0, 2 - x0) - Math.max(0, x1 - L + 2), Math.max(0, 2 - y0) - Math.max(0, y1 - A + 2)]
  const noLugar: Leva = (v) => {
    const [x, y] = leva(v)
    return [x + volta, y + desce]
  }
  return fazer(c, nome, [(x0 + x1) / 2 + volta, (y0 + y1) / 2 + desce], () => {
    const foram = new Set<string>()
    for (const z of bairros) for (const o of levarBairro(c, z.id, noLugar, vira)) foram.add(chaveDe(o))
    const resto = selecao.filter((s) => s.tabela !== 'zonas' && !foram.has(chaveDe(s)) && c.pega(s.tabela, s.id) !== null)
    if (resto.length > 0) levarVarios(c, resto, noLugar, vira, nome)
    return foram.size
  })
}
export const moverTudo = (c: Cidade, selecao: readonly Escolhido[], dx: number, dy: number): Feito<number> => levarTudo(c, selecao, ([x, y]) => [x + dx, y + dy], 0, selecao.length > 1 ? 'Mover a seleção' : 'Mover')
export const girarTudo = (c: Cidade, selecao: readonly Escolhido[], meio: Ponto, giro: number): Feito<number> => levarTudo(c, selecao, (p) => giraEmVolta(p, meio, giro), giro, 'Girar')

export function apagarTudo(c: Cidade, selecao: readonly Escolhido[]): Feito<number> {
  const bairros = selecao.filter((s) => s.tabela === 'zonas')
  if (bairros.length === 0) return apagarVarios(c, selecao)
  return fazer(c, selecao.length === 1 ? 'Apagar o bairro' : 'Apagar a seleção', null, () => {
    for (const s of bairros) if (c.pega('zonas', s.id) !== null) apagarBairro(c, s.id)
    const resto = selecao.filter((s) => s.tabela !== 'zonas' && c.pega(s.tabela, s.id) !== null)
    if (resto.length > 0) apagarVarios(c, resto)
    return selecao.length
  })
}

// ---------------------------------------------------------------- copiar e colar

export type CopiaComBairro = Copia & { readonly bairros: readonly ZonaComForma[]; /** O que foi copiado é um moinho: colar põe outro igual (`moinhoNoConstrutor.ts`). */ readonly moinho?: JeitoDoMoinho }
export function copiarTudo(c: Cidade, selecao: readonly Escolhido[]): CopiaComBairro {
  const bairros = bairrosDa(c, selecao)
  const tudo = new Map([...selecao.filter((s) => s.tabela !== 'zonas'), ...bairros.flatMap((z) => escolhidos(dentroDoBairro(c, z.id)))].map((s) => [chaveDe(s), s]))
  if (bairros.length === 0) return { ...copiar(c, [...tudo.values()]), bairros }
  const caixa = caixaDosPontos(bairros.flatMap((z) => z.p))
  const copia = tudo.size > 0 ? copiar(c, [...tudo.values()]) : { dePontos: [], soltos: [], zonas: [] }
  return { ...copia, bairros, meio: [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], caixa }
}

export function colarTudo(c: Cidade, copia: CopiaComBairro, [x, y]: Ponto): Feito<Escolhido[]> {
  if (copia.bairros.length === 0) return colar(c, copia, [x, y])
  const leva: Leva = ([u, v]) => [u + x - copia.meio[0], v + y - copia.meio[1]]
  return fazer(c, 'Colar', [x, y], () => {
    const nova = new Map<number, number>()
    for (const z of copia.bairros) {
      const p = noMapa(c, z.p.map(leva))
      if (areaDoContorno(p) < MENOR_BAIRRO) throw new Recusa('O bairro não cabe aqui: o mapa acaba perto demais.')
      const { id } = c.mesa.poe('zonas', { ...z, id: 0, nome: '', p, ordem: c.mesa.proximo })
      nova.set(z.id, id)
      tomarChao(c, exigeBairro(c, id), () => true, true)
    }
    colarAsRuasDele(c, copia, nova, leva)
    const resto: Copia = {
      ...copia,
      dePontos: copia.dePontos.filter(({ r }) => !(ehRua(r) && nova.has(r.da ?? 0))).map(({ tabela, r }) => ({ tabela, r: ehRua(r) ? { ...r, faixas: comOsDonos(r.faixas, (z) => nova.get(z) ?? z) } : r })),
      soltos: copia.soltos.map((r) => (ehCasa(r) ? { ...r, zona: nova.get(r.zona) ?? r.zona } : r)),
      zonas: copia.zonas.filter((z) => !nova.has(z.id)),
    }
    const postos = resto.dePontos.length + resto.soltos.length > 0 ? valorDe(colar(c, resto, [x, y])) : []
    for (const id of nova.values()) {
      const zona = exigeBairro(c, id)
      apararRuas(c, naAgua(c), doBairro(zona).caixa, (r) => r.da === id)
      tomarChao(c, zona, () => true)
      encherDeRuas(c, zona)
    }
    return [...[...nova.values()].map((id): Escolhido => ({ tabela: 'zonas', id })), ...postos]
  })
}
/** As ruas que nasceram no bairro copiado continuam sendo dele; as casas de sempre nascem sozinhas. */
function colarAsRuasDele(c: Cidade, { dePontos }: Copia, nova: ReadonlyMap<number, number>, leva: Leva): void {
  const caixas: Caixa[] = []
  for (const { r } of dePontos) {
    const da = ehRua(r) ? nova.get(r.da ?? 0) : undefined
    if (!ehRua(r) || da === undefined) continue
    const rua = c.mesa.poe('ruas', { ...r, id: 0, p: noMapa(c, r.p.map(leva)), da, faixas: comOsDonos({ e: r.faixas.e.filter((f) => f[2] === r.da), d: r.faixas.d.filter((f) => f[2] === r.da) }, () => da) })
    caixas.push(...caixasDaLinha(linhaDaRua(rua), rua.largura / 2 + 3))
  }
  if (caixas.length > 0) c.acomodar(caixas)
}

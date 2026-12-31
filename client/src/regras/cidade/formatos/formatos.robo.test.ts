/**
 * OS OITO FORMATOS DA CIDADE (P66), erguidos como o worker ergue. As catorze do protótipo aprovado (`__fixtures__/prototipo.json`, tiradas dele com
 * a mesma semente e as mesmas escolhas) saem com as mesmas ruas, muros, castelo, cores e água; e as sementes de cada formato, com as escolhas
 * revezando, não deixam casa na água, casa sem rua, margem sem ponte nem pedaço sem caminho.
 *
 * No dia a dia são seis sementes de cada um. As sessenta levam uns 25 minutos, e rodam com `SEMENTES_DOS_FORMATOS=60` quando a planta muda.
 */
import { describe, expect, it } from 'vitest'
import { pontoNaAgua } from '../../../lib/agua/forma'
import type { TipoDaCidade } from '../../../types/mapa/cidadeDoMar'
import type { CaraDoBairro, EscolhasDoFormato, FormatoDaCidade } from '../../../types/mapa/formatoDaCidade'
import { comprimento, dentroDoContorno, distanciaDaLinha, type Ponto } from '../contas'
import { X, Y } from '../modelos'
import { cenaDoMapa } from '../noMapa'
import prototipo from './__fixtures__/prototipo.json'
import { FORMATOS, MARGENS, PONTES, formatosDoTipo } from './escolhas'
import { arvoresNoCampo, bairrosSemEfeito, erguerOFormato, faltasDoFormato, type CidadeComFormato } from './formatos.testkit'

/** O vitest põe as variáveis do processo no `import.meta.env` (o projeto não tem `@types/node`). */
const SEMENTES_PEDIDAS: unknown = import.meta.env.SEMENTES_DOS_FORMATOS
const SEMENTES = Number(SEMENTES_PEDIDAS ?? 6)
/** As primeiras saem no menor tamanho; as outras, no de sempre. */
const PEQUENAS = Math.floor((SEMENTES * 5) / 6)
const NA_CAPITAL = Math.ceil(SEMENTES / 3)
/** Sementes que já deram trabalho e rodam sempre: em Entre canais, a avenida que encosta na margem pelas duas pontas; em Um centro, o bairro sem casas no meio de um lote só. */
const SEMPRE: Partial<Readonly<Record<FormatoDaCidade, readonly number[]>>> = { separados: [35, 44], centro: [2, 4] }
/** O programa parte em dois o bairro que uma rua ou a água corta, e poda a casa espremida: mudam poucas. */
const CASAS_DE_DIFERENCA = 0.05
const NO_LUGAR = 0.05
/** O contorno do muro sai com menos pontos que o do protótipo: vale a distância até a linha dele. */
const NO_MURO = 1.5
/** O programa tira a rua sem casa e emenda as pontas na água: medido em 31/12/2026, até 13% das pontas de rua do protótipo ficam a mais que isto. */
const NA_RUA = 6
const PONTAS_DE_DIFERENCA = 0.13
/** De 576 pontos da grade, até 21 trocam de terra para água na beira (medido no mesmo dia, em Entre canais). */
const PONTOS_DA_BEIRA = 23
const LADO_DA_AMOSTRA = 24
/** O campo da menor delas tem perto de 700 árvores; sem a mata do campo, nenhuma passava de 250. */
const ARVORES_NO_CAMPO = 500
/** Em volta do meio do bairro sem casas. */
const NO_MEIO_DO_BAIRRO = 4

/** Na capital a escolha do bairro segue outro caminho, o das classes; a planta dela é lenta, e dois formatos bastam. */
const NA_CAPITAL_TAMBEM: readonly FormatoDaCidade[] = ['centro', 'rio']

const SEM_CASAS: CaraDoBairro = { cor: null, aperto: null, traca: null, semCasas: true }
const tipoDe = (tipo: string): TipoDaCidade | undefined => (tipo === 'imperio' ? tipo : undefined)
const formatoDe = (id: string): FormatoDaCidade => {
  const achado = FORMATOS.find((f) => f.id === id)
  if (achado === undefined) throw new Error(id)
  return achado.id
}

/** Cada semente com outra água, outra margem, outra ponte; parque, castelo e bairro sem casas revezando. */
const escolhasDaSemente = (qual: FormatoDaCidade, s: number): Partial<EscolhasDoFormato> & Pick<EscolhasDoFormato, 'qual'> => ({
  qual, tamanho: s <= PEQUENAS || s > SEMENTES ? 70 : 100, rios: s % 4, largRio: (s % 5) / 4, serpente: (s % 7) / 6, afluente: s % 3 === 0, anel: s % 4 === 1 ? true : null, lago: s % 5 === 2,
  margem: MARGENS[s % 3].id, ponte: PONTES[s % 5].id, parque: s % 4 === 3, castelo: s % 6 === 5 ? true : null, aldeias: s % 4, favela: s % 3, caras: s % 2 === 0 ? [null, SEM_CASAS] : [],
})

function erradasDaCidade(nome: string, { map, pronta }: CidadeComFormato, semCasas: boolean): string[] {
  const { casas, ...faltas } = faltasDoFormato(map)
  const cidade = map.cidade
  const mancha = pronta.manchas?.[1]
  const noVazio = !semCasas || cidade === undefined || mancha === undefined ? 0
    : cidade.casas.filter((c) => comprimento(c[X] - mancha[0] - pronta.origem[0], c[Y] - mancha[1] - pronta.origem[1]) < NO_MEIO_DO_BAIRRO).length
  const quais = Object.entries({ ...faltas, noVazio }).filter(([, n]) => n !== 0)
  return casas === 0 || quais.length > 0 ? [`${nome}: ${casas} casas ${JSON.stringify(Object.fromEntries(quais))}`] : []
}

describe('os formatos da cidade', () => {
  it.each(prototipo.map((p) => [`${p.tipo} ${p.formato}`, p] as const))('%s: a mesma cidade do protótipo aprovado', (_nome, p) => { // as const: o par como tupla
    const { map, pronta } = erguerOFormato(tipoDe(p.tipo), { qual: formatoDe(p.formato), ...(p.formato === 'centro' ? { rios: 1 } : {}) }, 7)
    const { casas = [], monumentos = [], muralhas = [] } = map.cidade ?? {}
    // O mapa do programa cresce de cem em cem casas, e a moldura do protótipo fica no meio dele.
    const sobras = pronta.lados.map((lado, k) => lado - p.lados[k])
    expect(sobras.every((sobra) => sobra >= 0 && sobra < 100)).toBe(true)
    const [ox, oy] = [pronta.origem[0] + sobras[0] / 2, pronta.origem[1] + sobras[1] / 2]
    expect(Math.abs(casas.length - p.casas) / p.casas).toBeLessThan(CASAS_DE_DIFERENCA)
    expect(pronta.manchas?.map(([, , cor]) => cor)).toEqual(p.manchas.map(([, , cor]) => cor))
    const castelos = monumentos.filter((m) => m.tipo === 'castelo').map((m) => [m.x - ox, m.y - oy])
    expect(castelos.length).toBe(p.castelo.length)
    castelos.forEach(([x, y], i) => expect(comprimento(x - p.castelo[i][0], y - p.castelo[i][1])).toBeLessThan(NO_LUGAR))
    expect(Math.abs(monumentos.length - castelos.length - p.monumentos.length)).toBeLessThanOrEqual(1)
    const semMuro = p.muros.filter(([x, y]) => !muralhas.some((m) => distanciaDaLinha(m.fechada ? [...m.p, m.p[0]] : m.p, ox + Number(x), oy + Number(y)) < NO_MURO))
    // O muro que ficou em volta de um pedaço sem casa sai no fim da obra.
    expect(semMuro.length).toBeLessThanOrEqual(1)
    const linhas = cenaDoMapa(map).ruas.map((r) => r.linha)
    const semRua = p.ruas.flatMap(([x0, y0, x1, y1]) => [[Number(x0) + ox, Number(y0) + oy], [Number(x1) + ox, Number(y1) + oy]]).filter(([x, y]) => !linhas.some((l) => distanciaDaLinha(l, x, y) < NA_RUA))
    expect(semRua.length / (p.ruas.length * 2)).toBeLessThan(PONTAS_DE_DIFERENCA)
    const agua = map.aguas?.find((a) => a.id === map.cidade?.mar?.agua)
    const errados = p.agua.flatMap((linha, j) => [...linha].filter((c, i) => {
      const onde: Ponto = [ox + ((i + 0.5) / LADO_DA_AMOSTRA) * p.lados[0], oy + ((j + 0.5) / LADO_DA_AMOSTRA) * p.lados[1]]
      return (agua !== undefined && pontoNaAgua(agua, map.grid, onde[0] * map.grid, onde[1] * map.grid)) !== (c === '1')
    }))
    expect(errados.length).toBeLessThanOrEqual(PONTOS_DA_BEIRA)
    expect(arvoresNoCampo(map)).toBeGreaterThan(ARVORES_NO_CAMPO)
  }, 120_000)

  it('a escolha de um bairro vale no chão todo dele, em todo formato: sem casas ele esvazia, com outra cor ele muda', () => {
    expect([...FORMATOS.flatMap((f) => bairrosSemEfeito(undefined, f.id, 7)), ...NA_CAPITAL_TAMBEM.flatMap((qual) => bairrosSemEfeito('imperio', qual, 7))]).toEqual([])
  }, 300_000)

  it.each(FORMATOS.map((f) => [f.nome, f.id] as const))(`%s: ${SEMENTES} sementes e a cheia, nada fora do lugar`, (_nome, qual) => { // as const: o par como tupla
    const erradas: string[] = []
    const sementes = new Set([...Array.from({ length: SEMENTES }, (_, k) => k + 1), ...(SEMPRE[qual] ?? [])])
    for (const s of sementes) erradas.push(...erradasDaCidade(`${qual} ${s}`, erguerOFormato(undefined, escolhasDaSemente(qual, s), s), s % 2 === 0))
    if (formatosDoTipo('imperio').some((f) => f.id === qual)) for (let s = 1; s <= NA_CAPITAL; s += 1) erradas.push(...erradasDaCidade(`imperio ${qual} ${s}`, erguerOFormato('imperio', { ...escolhasDaSemente(qual, s), castelo: null }, s), s % 2 === 0))
    const cheia = erguerOFormato(undefined, { qual }, 7, 10_000)
    erradas.push(...erradasDaCidade(`cheia ${qual}`, cheia, false))
    for (const m of cheia.map.cidade?.muralhas ?? []) if (m.fechada && !(cheia.map.cidade?.casas ?? []).some((c) => dentroDoContorno(m.p, c[X], c[Y]))) erradas.push(`cheia ${qual}: muro sem casa`)
    expect(erradas).toEqual([])
  }, 1_800_000)
})

/**
 * OS PONTOS TURÍSTICOS DE UMA CIDADE: lê a cidade que está de pé e põe os lugares prontos onde há terreno, com a entrada virada para a rua mais
 * perto. Rua, praça e muralha não mudam. Dentro do muro não sobra vão, e na ilha cheia também não: ali os do meio da cidade abrem um quarteirão
 * (`quarteirao.ts`), com o mesmo teto. A praia fica na beira do mar, e a cidade sem mar não a tem. Refazer troca só os que vieram daqui (`LugarNoMapa.daCidade`). Puro.
 */
import type { MapData } from '../../types/map'
import type { CorDoLugar, EntradaDoLugar, EscolhasDoLugar, TamanhoDoLugar, TipoDeLugar } from '../../types/mapa/lugares'
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, TIPOS_DE_LUGAR } from '../../types/mapa/lugares'
import { dentroDoContorno, sorte, type Ponto } from '../cidade/contas'
import { aindaEComoNasceu } from '../cidade/pronta/lugar'
import { linhaDaMuralha } from '../cidade/terreno'
import { leitorDaBeira } from './beiraDoMar'
import { lerOMiolo } from './miolo'
import { comOLugar, ladosDoLugar, plantaDoLugar, virarPonto } from './montar'
import type { PlantaDoLugar } from './planta'
import { abrirQuarteiroes, comMarca, tirados, type PedidoDeAbrir } from './quarteirao'
import { contador, lerACidade, ocupacaoDoMapa } from './terrenoLivre'

export const PONTOS_NA_CIDADE = { minimo: 1, maximo: 14 } as const

export interface PedidoDosPontos {
  /** `null` = o tamanho da cidade decide. */
  readonly quantos: number | null
  /** Pelo menos um; com mais pontos que tipos, eles se repetem com outro arranjo. */
  readonly quais: readonly TipoDeLugar[]
  readonly semente: number
  readonly zona?: string
  /** Os da cidade que não saem: ausente = todos dão lugar aos novos. */
  readonly ficam?: ReadonlySet<string>
}

export interface PontosPostos {
  readonly map: MapData
  readonly pedidos: number
  readonly postos: number
  /** Quantas casas deram o lugar delas ao jardim e aos teatros de dentro do muro. */
  readonly abriram: number
  /** A praia foi pedida numa cidade sem mar. */
  readonly semMar: boolean
}

/** Quantos a cidade pede sozinha, e o maior tamanho que combina com ela. */
const PELA_CIDADE: readonly { readonly ate: number; readonly quantos: number; readonly tamanho: TamanhoDoLugar }[] = [
  { ate: 250, quantos: 2, tamanho: 'pequeno' },
  { ate: 1200, quantos: 4, tamanho: 'medio' },
  { ate: 5000, quantos: 5, tamanho: 'medio' },
  { ate: Number.POSITIVE_INFINITY, quantos: 6, tamanho: 'grande' },
]
const MENORES: Readonly<Record<TamanhoDoLugar, readonly TamanhoDoLugar[]>> = { grande: ['grande', 'medio', 'pequeno'], medio: ['medio', 'pequeno'], pequeno: ['pequeno'] }

/** Os que pedem terreno ficam fora do muro e não abrem casa; os do meio querem o centro; o parque e o mirante, a vista do mar. */
const DE_FORA: ReadonlySet<TipoDeLugar> = new Set<TipoDeLugar>(['circo', 'arena', 'zoologico', 'estadio', 'pistaDeCorrida'])
const DO_MEIO: ReadonlySet<TipoDeLugar> = new Set<TipoDeLugar>(['jardim', 'teatroAberto', 'teatroFechado', 'termas', 'museu', 'feiraNoturna'])
const PERTO_DO_MAR: ReadonlySet<TipoDeLugar> = new Set<TipoDeLugar>(['parque', 'mirante'])

/** A quantas casas cada quadrado do mapa está do que foi marcado; sem nada marcado, tudo longe. */
function distancias(colunas: number, linhas: number, marcado: Uint8Array): Uint16Array {
  const longe = 65_535
  const d = new Uint16Array(colunas * linhas).fill(longe)
  let beira: number[] = []
  marcado.forEach((v, q) => {
    if (v === 1) {
      d[q] = 0
      beira.push(q)
    }
  })
  for (let passo = 1; beira.length > 0; passo += 1) {
    const proxima: number[] = []
    for (const q of beira) {
      const c = q % colunas
      for (const n of [c > 0 ? q - 1 : -1, c < colunas - 1 ? q + 1 : -1, q - colunas, q + colunas]) {
        if (n < 0 || n >= d.length || d[n] !== longe) continue
        d[n] = passo
        proxima.push(n)
      }
    }
    beira = proxima
  }
  return d
}

type Busca = (tipo: TipoDeLugar, planta: PlantaDoLugar, daVez: number, tamanho: TamanhoDoLugar) => Achado | null

interface Achado {
  readonly nota: number
  readonly em: Ponto
  readonly entrada: EntradaDoLugar
}

export function comOsPontosNaCidade(antes: MapData, { quantos, quais, semente, zona, ficam }: PedidoDosPontos, novoId: () => string): PontosPostos {
  const eraComoNasceu = aindaEComoNasceu(antes)
  const deAntes = (antes.lugares ?? []).filter((l) => l.daCidade === true && ficam?.has(l.id) !== true)
  let map = tirados(antes, deAntes)
  const { cidade } = map
  if (cidade === undefined || cidade.casas.length === 0 || quais.length === 0) return { map, pedidos: 0, postos: 0, abriram: 0, semMar: false }
  const pelaCidade = PELA_CIDADE.find((p) => cidade.casas.length <= p.ate) ?? PELA_CIDADE[0]
  const { ocupado, rua, agua } = lerACidade(map)
  const { colunas, linhas } = ocupado
  const [daRua, daAgua] = [distancias(colunas, linhas, rua), distancias(colunas, linhas, agua)]
  const temMar = agua.includes(1)
  const semMar = !temMar && quais.includes('praia')
  const valem = temMar ? quais : quais.filter((t) => t !== 'praia')
  if (valem.length === 0) return { map, pedidos: 0, postos: 0, abriram: 0, semMar }
  const pedidos = quantos ?? Math.min(pelaCidade.quantos, valem.length)
  const daGrade = cidade.grade / map.grid
  const xs = cidade.casas.map((c) => c[0] * daGrade)
  const ys = cidade.casas.map((c) => c[1] * daGrade)
  const media = (v: readonly number[]): number => v.reduce((s, n) => s + n, 0) / v.length
  const [mx, my] = [media(xs), media(ys)]
  const raio = Math.max(12, Math.sqrt(media(xs.map((x, i) => (x - mx) ** 2 + (ys[i] - my) ** 2))) * 1.4)
  const muros = (cidade.muralhas ?? []).filter((m) => m.fechada).map((m) => linhaDaMuralha(m).map(([x, y]): Ponto => [x * daGrade, y * daGrade]))
  const dentroDoMuro = (x: number, y: number): boolean => muros.some((m) => dentroDoContorno(m, x, y))
  // O arquipélago pode ter o muro de uma ilha só: a cidade é murada quando a maior parte das casas está dentro.
  const murada = xs.filter((x, i) => dentroDoMuro(x, ys[i])).length * 2 > xs.length
  const passo = Math.max(colunas, linhas) > 400 ? 3 : Math.max(colunas, linhas) > 160 ? 2 : 1
  const abreCasas = (tipo: TipoDeLugar): boolean => (murada ? DO_MEIO.has(tipo) : !DE_FORA.has(tipo))
  const miolo = valem.some(abreCasas) ? lerOMiolo(map, cidade) : null
  // Para a praia, a água não conta como terreno tomado: é nela que a faixa de mar cai.
  const { aguas: _aguas, ...semAgua } = map
  const seco = temMar && valem.includes('praia') ? ocupacaoDoMapa(semAgua, 0) : null
  const daRuaDoMiolo = miolo === null ? daRua : distancias(colunas, linhas, miolo.rua)

  // A ordem sai da semente, e os que pedem mais terreno escolhem primeiro.
  const sorteados = TIPOS_DE_LUGAR.filter((t) => valem.includes(t)).map((tipo, i) => ({ tipo, n: sorte(semente, 31, i) })).sort((a, b) => a.n - b.n).map((s) => s.tipo)
  const lista = Array.from({ length: pedidos }, (_, i) => sorteados[i % sorteados.length]).sort((a, b) => Number(DE_FORA.has(a)) - Number(DE_FORA.has(b)))
  // O que não couber dá a vez a outro; na ilha pequena, em que poucos cabem, o que coube pode vir de novo em outra ilha.
  const tentativas = [...lista, ...sorteados.slice(pedidos), ...sorteados]
  const postos: Ponto[] = []
  const abrir: PedidoDeAbrir[] = []

  /** O melhor canto para a planta. `custo` = quanto o terreno pesa ali; `null` = não serve. */
  const procurar = (planta: PlantaDoLugar, daVez: number, ruas: Uint16Array, custo: (canto: Ponto, lados: Ponto, meio: Ponto, entrada: EntradaDoLugar) => number | null): Achado | null => {
    let melhor: Achado | null = null
    for (const entrada of ENTRADAS_DO_LUGAR) {
      const [w, h] = ladosDoLugar(planta, entrada)
      const [px, py] = virarPonto(planta, entrada, planta.entrada)
      for (let l = 0; l + h <= linhas; l += passo) {
        for (let c = 0; c + w <= colunas; c += passo) {
          const [x, y] = [c + w / 2, l + h / 2]
          const doTerreno = custo([c, l], [w, h], [x, y], entrada)
          if (doTerreno === null) continue
          const [gc, gl] = [Math.min(colunas - 1, Math.max(0, Math.floor(c + px))), Math.min(linhas - 1, Math.max(0, Math.floor(l + py)))]
          const vizinho = postos.reduce((menor, [a, b]) => Math.min(menor, Math.hypot(a - x, b - y)), Number.POSITIVE_INFINITY)
          const nota = doTerreno + Math.min(200, ruas[gl * colunas + gc]) * 1.4 + Math.max(0, raio * 0.8 - vizinho) * 1.1 + sorte(daVez, c, l) * 3
          if (melhor === null || nota < melhor.nota) melhor = { nota, em: [c, l], entrada }
        }
      }
    }
    return melhor
  }

  const custoDoMar = (tipo: TipoDeLugar, x: number, y: number): number => (temMar && PERTO_DO_MAR.has(tipo) ? Math.min(200, daAgua[Math.floor(y) * colunas + Math.floor(x)]) * 0.9 : 0)

  /** Os do meio querem o miolo: dentro do muro, abrindo o quarteirão que tiver menos casa. */
  const noMiolo: Busca = (tipo, planta, daVez) => {
    if (miolo === null || !murada || !DO_MEIO.has(tipo)) return null
    const custo = miolo.custo()
    return procurar(planta, daVez, daRuaDoMiolo, (canto, lados, [x, y]) => {
      if (!dentroDoMuro(x, y)) return null
      const abre = custo(canto, lados)
      return abre === null ? null : abre + Math.hypot(x - mx, y - my) * 0.8
    })
  }

  /** Na cidade sem muralha e sem terreno que chegue (a ilha cheia de casa), o quarteirão sai de onde houver menos casa. */
  const noQuarteirao: Busca = (tipo, planta, daVez) => {
    if (miolo === null || murada || !abreCasas(tipo)) return null
    const custo = miolo.custo()
    return procurar(planta, daVez, daRuaDoMiolo, (canto, lados, [x, y]) => {
      const abre = custo(canto, lados)
      return abre === null ? null : abre + Math.hypot(x - mx, y - my) * (PERTO_DO_MAR.has(tipo) ? 0.2 : 0.8) + custoDoMar(tipo, x, y)
    })
  }

  /** A praia só fica na beira do mar: em terra livre ou, na cidade sem muralha, abrindo as casas da orla. */
  const naBeira: Busca = (_tipo, planta, daVez, tamanho) => {
    if (seco === null) return null
    const cabe = leitorDaBeira(seco, agua, tamanho)
    const custo = miolo !== null && abreCasas('praia') ? miolo.custo(true) : null
    const livre = procurar(planta, daVez, daRua, (canto, lados, [x, y], entrada) => (cabe(entrada, canto, lados)?.livre === true ? Math.hypot(x - mx, y - my) * 0.45 : null))
    if (livre !== null || custo === null) return livre
    return procurar(planta, daVez, daRuaDoMiolo, (canto, lados, [x, y], entrada) => {
      const beira = cabe(entrada, canto, lados)
      if (beira === null) return null
      const [c, l, w, h] = beira.terra
      const abre = custo([c, l], [w, h])
      return abre === null ? null : abre + Math.hypot(x - mx, y - my) * 0.45
    })
  }

  /** No terreno livre, que na cidade murada é o de fora do muro. */
  const noLivre: Busca = (tipo, planta, daVez) => {
    const livres = contador(ocupado)
    return procurar(planta, daVez, daRua, ([c, l], [w, h], [x, y]) => {
      if (livres(c, l, w, h) > 0 || (DE_FORA.has(tipo) && dentroDoMuro(x, y))) return null
      return Math.hypot(x - mx, y - my) * (DO_MEIO.has(tipo) ? 0.8 : temMar && PERTO_DO_MAR.has(tipo) ? 0.2 : 0.45) + custoDoMar(tipo, x, y)
    })
  }

  tentativas.forEach((tipo, k) => {
    if (postos.length >= pedidos) return
    const daVez = Math.floor(sorte(semente, 57, k) * 1_000_000)
    const cor: CorDoLugar = CORES_DO_LUGAR[Math.floor(sorte(semente, 58, k) * CORES_DO_LUGAR.length) % CORES_DO_LUGAR.length]
    for (const onde of tipo === 'praia' ? [naBeira] : [noMiolo, noLivre, noQuarteirao]) {
      for (const tamanho of MENORES[pelaCidade.tamanho]) {
        const planta = plantaDoLugar({ tipo, tamanho, semente: daVez })
        const melhor = onde(tipo, planta, daVez, tamanho)
        if (melhor === null) continue
        const escolhas: EscolhasDoLugar = { tipo, tamanho, cor, entrada: melhor.entrada, gente: 'media', semente: daVez }
        const posto = comOLugar(map, 0, escolhas, { em: melhor.em }, novoId, { ...(zona === undefined ? {} : { zona }), ...(tipo === 'praia' ? { noMar: true } : {}) })
        if (posto === null) continue
        const { id } = posto.lugar
        map = { ...posto.map, lugares: (posto.map.lugares ?? []).map((lugar) => (lugar.id === id ? { ...lugar, daCidade: true } : lugar)) }
        const [w, h] = ladosDoLugar(planta, melhor.entrada)
        for (const { m } of seco === null ? [ocupado] : [ocupado, seco]) {
          for (let l = Math.max(0, melhor.em[1] - 1); l < Math.min(linhas, melhor.em[1] + h + 1); l += 1) m.fill(1, l * colunas + Math.max(0, melhor.em[0] - 1), l * colunas + Math.min(colunas, melhor.em[0] + w + 1))
        }
        postos.push([melhor.em[0] + w / 2, melhor.em[1] + h / 2])
        // Quem caiu em terreno livre não abre nada, mas segura o pedaço dele para os próximos.
        const pedido = onde === noLivre ? undefined : miolo?.tomar(id, melhor.em, [w, h])
        if (pedido !== undefined && pedido.casas.length + pedido.becos.length > 0) abrir.push(pedido)
        return
      }
    }
  })
  return { map: comMarca(abrirQuarteiroes(map, abrir, novoId), eraComoNasceu), pedidos, postos: postos.length, abriram: abrir.reduce((soma, p) => soma + p.casas.length, 0), semMar }
}

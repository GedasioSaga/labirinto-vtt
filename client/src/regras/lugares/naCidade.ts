/**
 * OS PONTOS TURÍSTICOS DE UMA CIDADE: lê a cidade que está de pé e põe os lugares prontos onde há terreno, com a entrada virada para a rua mais
 * perto. Nada da cidade muda: nem casa, nem rua, nem muralha. Refazer troca só os que vieram daqui (`LugarNoMapa.daCidade`). Puro.
 */
import type { MapData } from '../../types/map'
import type { CorDoLugar, EntradaDoLugar, EscolhasDoLugar, TamanhoDoLugar, TipoDeLugar } from '../../types/mapa/lugares'
import { CORES_DO_LUGAR, ENTRADAS_DO_LUGAR, TIPOS_DE_LUGAR } from '../../types/mapa/lugares'
import { CASA, FORA, LIVRE, RUA, dentroDoContorno, sorte, type Ponto } from '../cidade/contas'
import { ESCOLHAS_PADRAO } from '../cidade/gestos'
import { cenaDoMapa } from '../cidade/noMapa'
import { marComTerra } from '../cidade/obstaculos'
import { linhaDaMuralha, terrenoDoBairro } from '../cidade/terreno'
import { comOLugar, ladosDoLugar, plantaDoLugar, virarPonto } from './montar'
import { contador, ocupacaoDoMapa } from './terrenoLivre'
import { semOsLugares } from './tirar'

export const PONTOS_NA_CIDADE = { minimo: 1, maximo: 8 } as const

export interface PedidoDosPontos {
  /** `null` = o tamanho da cidade decide. */
  readonly quantos: number | null
  /** Pelo menos um; com mais pontos que tipos, eles se repetem com outro arranjo. */
  readonly quais: readonly TipoDeLugar[]
  readonly semente: number
  readonly zona?: string
}

export interface PontosPostos {
  readonly map: MapData
  readonly pedidos: number
  readonly postos: number
}

/** Quantos a cidade pede sozinha, e o maior tamanho que combina com ela. */
const PELA_CIDADE: readonly { readonly ate: number; readonly quantos: number; readonly tamanho: TamanhoDoLugar }[] = [
  { ate: 250, quantos: 2, tamanho: 'pequeno' },
  { ate: 1200, quantos: 4, tamanho: 'medio' },
  { ate: 5000, quantos: 5, tamanho: 'medio' },
  { ate: Number.POSITIVE_INFINITY, quantos: 6, tamanho: 'grande' },
]
const MENORES: Readonly<Record<TamanhoDoLugar, readonly TamanhoDoLugar[]>> = { grande: ['grande', 'medio', 'pequeno'], medio: ['medio', 'pequeno'], pequeno: ['pequeno'] }

/** O circo e a arena pedem terreno: ficam fora do muro. O jardim e os teatros querem o meio da cidade; o parque, a beira do mar. */
const DE_FORA: ReadonlySet<TipoDeLugar> = new Set<TipoDeLugar>(['circo', 'arena'])
const DO_MEIO: ReadonlySet<TipoDeLugar> = new Set<TipoDeLugar>(['jardim', 'teatroAberto', 'teatroFechado'])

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

/** A cidade em casas do mapa: o que está tomado, o que é rua e o que é água. */
function lerACidade(map: MapData): { readonly ocupado: ReturnType<typeof ocupacaoDoMapa>; readonly rua: Uint8Array; readonly agua: Uint8Array } {
  // O mar com terra cobre o mapa inteiro na conta comum: quem diz onde ele molha é o terreno da cidade.
  const mar = marComTerra(map)
  const ocupado = ocupacaoDoMapa(mar === undefined ? map : { ...map, aguas: map.aguas?.filter((a) => a !== mar) }, 0)
  const cena = cenaDoMapa(map)
  const daCidade = cena.grade / map.grid
  const [W, H] = [map.width / daCidade, map.height / daCidade]
  const { M } = terrenoDoBairro(cena, { id: 0, contorno: [[0, 0], [W, 0], [W, H], [0, H]], semente: 0, escolhas: ESCOLHAS_PADRAO, paleta: 'barro', vazios: [], ruasDele: [] }, cena.casas)
  const [rua, agua] = [new Uint8Array(ocupado.m.length), new Uint8Array(ocupado.m.length)]
  for (let j = 0; j < M.A; j += 1) {
    for (let i = 0; i < M.L; i += 1) {
      const v = M.m[j * M.L + i]
      if (v === LIVRE || v === FORA) continue
      const c = Math.floor((M.x0 + (i + 0.5) / 2) * daCidade)
      const l = Math.floor((M.y0 + (j + 0.5) / 2) * daCidade)
      if (c < 0 || l < 0 || c >= ocupado.colunas || l >= ocupado.linhas) continue
      const q = l * ocupado.colunas + c
      ocupado.m[q] = 1
      if (v === RUA) rua[q] = 1
      else if (v !== CASA && mar !== undefined) agua[q] = 1
    }
  }
  return { ocupado, rua, agua }
}

export function comOsPontosNaCidade(antes: MapData, { quantos, quais, semente, zona }: PedidoDosPontos, novoId: () => string): PontosPostos {
  let map = semOsLugares(antes, (antes.lugares ?? []).filter((l) => l.daCidade === true))
  const { cidade } = map
  if (cidade === undefined || cidade.casas.length === 0 || quais.length === 0) return { map, pedidos: 0, postos: 0 }
  const pelaCidade = PELA_CIDADE.find((p) => cidade.casas.length <= p.ate) ?? PELA_CIDADE[0]
  const pedidos = quantos ?? Math.min(pelaCidade.quantos, quais.length)
  const { ocupado, rua, agua } = lerACidade(map)
  const { colunas, linhas } = ocupado
  const [daRua, daAgua] = [distancias(colunas, linhas, rua), distancias(colunas, linhas, agua)]
  const temMar = agua.includes(1)
  const daGrade = cidade.grade / map.grid
  const xs = cidade.casas.map((c) => c[0] * daGrade)
  const ys = cidade.casas.map((c) => c[1] * daGrade)
  const media = (v: readonly number[]): number => v.reduce((s, n) => s + n, 0) / v.length
  const [mx, my] = [media(xs), media(ys)]
  const raio = Math.max(12, Math.sqrt(media(xs.map((x, i) => (x - mx) ** 2 + (ys[i] - my) ** 2))) * 1.4)
  const muros = (cidade.muralhas ?? []).filter((m) => m.fechada).map((m) => linhaDaMuralha(m).map(([x, y]): Ponto => [x * daGrade, y * daGrade]))
  const dentroDoMuro = (x: number, y: number): boolean => muros.some((m) => dentroDoContorno(m, x, y))
  const passo = Math.max(colunas, linhas) > 400 ? 3 : Math.max(colunas, linhas) > 160 ? 2 : 1

  // A ordem sai da semente, e os que pedem mais terreno escolhem primeiro.
  const sorteados = TIPOS_DE_LUGAR.filter((t) => quais.includes(t)).map((tipo, i) => ({ tipo, n: sorte(semente, 31, i) })).sort((a, b) => a.n - b.n).map((s) => s.tipo)
  const lista = Array.from({ length: pedidos }, (_, i) => sorteados[i % sorteados.length]).sort((a, b) => Number(DE_FORA.has(a)) - Number(DE_FORA.has(b)))
  const postos: Ponto[] = []

  lista.forEach((tipo, k) => {
    const daVez = Math.floor(sorte(semente, 57, k) * 1_000_000)
    const cor: CorDoLugar = CORES_DO_LUGAR[Math.floor(sorte(semente, 58, k) * CORES_DO_LUGAR.length) % CORES_DO_LUGAR.length]
    for (const tamanho of MENORES[pelaCidade.tamanho]) {
      const planta = plantaDoLugar({ tipo, tamanho, semente: daVez })
      const livres = contador(ocupado)
      let melhor: { readonly nota: number; readonly em: Ponto; readonly entrada: EntradaDoLugar } | null = null
      for (const entrada of ENTRADAS_DO_LUGAR) {
        const [w, h] = ladosDoLugar(planta, entrada)
        const [px, py] = virarPonto(planta, entrada, planta.entrada)
        for (let l = 0; l + h <= linhas; l += passo) {
          for (let c = 0; c + w <= colunas; c += passo) {
            if (livres(c, l, w, h) > 0) continue
            const [x, y] = [c + w / 2, l + h / 2]
            const [gc, gl] = [Math.min(colunas - 1, Math.max(0, Math.floor(c + px))), Math.min(linhas - 1, Math.max(0, Math.floor(l + py)))]
            const doMeio = Math.hypot(x - mx, y - my)
            const dentro = dentroDoMuro(x, y)
            if (dentro && DE_FORA.has(tipo)) continue
            const vizinho = postos.reduce((menor, [a, b]) => Math.min(menor, Math.hypot(a - x, b - y)), Number.POSITIVE_INFINITY)
            const nota = Math.min(200, daRua[gl * colunas + gc]) * 1.4
              + doMeio * (DO_MEIO.has(tipo) ? 0.8 : tipo === 'parque' && temMar ? 0.2 : 0.45)
              + (tipo === 'parque' && temMar ? Math.min(200, daAgua[Math.floor(y) * colunas + Math.floor(x)]) * 0.9 : 0)
              + Math.max(0, raio * 0.8 - vizinho) * 1.1
              + sorte(daVez, c, l) * 3
            if (melhor === null || nota < melhor.nota) melhor = { nota, em: [c, l], entrada }
          }
        }
      }
      if (melhor === null) continue
      const escolhas: EscolhasDoLugar = { tipo, tamanho, cor, entrada: melhor.entrada, gente: 'media', semente: daVez }
      const posto = comOLugar(map, 0, escolhas, { em: melhor.em }, novoId, zona === undefined ? {} : { zona })
      if (posto === null) continue
      const { id } = posto.lugar
      map = { ...posto.map, lugares: (posto.map.lugares ?? []).map((lugar) => (lugar.id === id ? { ...lugar, daCidade: true } : lugar)) }
      const [w, h] = ladosDoLugar(planta, melhor.entrada)
      for (let l = Math.max(0, melhor.em[1] - 1); l < Math.min(linhas, melhor.em[1] + h + 1); l += 1) ocupado.m.fill(1, l * colunas + Math.max(0, melhor.em[0] - 1), l * colunas + Math.min(colunas, melhor.em[0] + w + 1))
      postos.push([melhor.em[0] + w / 2, melhor.em[1] + h / 2])
      return
    }
  })
  return { map, pedidos, postos: postos.length }
}

/**
 * O TRAÇO NOVO NA MALHA (28/12/2026): começar perto da ponta de uma linha a continua; perto do meio dela sai um desvio; terminar no
 * próprio começo fecha a volta. A mesma conta serve ao rascunho e ao soltar: o que se vê é o que nasce. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import { curvasFechadas, linhaDoTrilho, raioPedido } from './linha'
import { encaixeNoPonto } from './malha'
import { bitolaValida, TETO_DE_LINHAS, TETO_DE_PONTOS, TETO_DE_PONTOS_NO_MAPA } from './tabelas'
import { abrirCurvas, sairPelaTangente, suavizarTraco } from './tracado'
import { marcarTrecho, remapearTrechos } from './trechos'

/** Até onde a ponta do traço procura uma linha para encostar, em casas. */
export const ALCANCE_DO_ENCAIXE = 0.75
/** A volta menor que isto (casas) é um rabisco, e não um anel. */
const VOLTA_MINIMA = 6
/** A ponte começa e acaba no chão firme: quanto ela passa da margem, em casas. */
const FOLGA_DA_PONTE = 1

export interface TracoDoMestre {
  readonly pontos: readonly RegionPoint[]
  /** À mão a curva é amaciada; ponto a ponto ela passa por cada clique. */
  readonly aMao: boolean
  readonly tipo: Trilho['tipo']
  readonly bitola: number
  readonly piso?: number
  /** A régua "Curva suave", de 0 a 1. */
  readonly suavidade: number
}

export interface LinhaDoTraco {
  readonly trilho: Trilho
  /** O trilho já existia e cresceu. */
  readonly continua: boolean
  /** O pedaço que nasceu agora, em `pos`. */
  readonly de: number
  readonly ate: number
}

const comprimento = (pontos: readonly RegionPoint[]): number =>
  pontos.reduce((soma, p, i) => (i === 0 ? 0 : soma + Math.hypot(p.x - pontos[i - 1].x, p.y - pontos[i - 1].y)), 0)

const arredondado = (p: RegionPoint): RegionPoint => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })

/** A linha que nasce (ou cresce) deste traço. `null` = curto demais para ser uma linha. */
export function linhaDoTraco(trilhos: readonly Trilho[], traco: TracoDoMestre, id: string, grid: number): LinhaDoTraco | null {
  const { pontos: bruto, tipo, piso } = traco
  if (bruto.length < 2 || comprimento(bruto) < grid) return null
  const alcance = ALCANCE_DO_ENCAIXE * grid
  const inicio = encaixeNoPonto(trilhos, bruto[0], { tipo, bitola: traco.bitola, piso }, alcance, grid)
  // Quem encosta numa linha ganha a bitola dela: com outra, os aços não se encontrariam.
  const bitola = trilhos.find((t) => t.id === inicio?.id)?.bitola ?? bitolaValida(traco.bitola)
  const daBitola = trilhos.filter((t) => Math.abs(t.bitola - bitola) < 0.05)
  const fim = encaixeNoPonto(inicio === null ? trilhos : daBitola, bruto[bruto.length - 1], { tipo, bitola, piso }, alcance, grid)
  const [a, z] = [bruto[0], bruto[bruto.length - 1]]
  const base = { id, ...(piso === undefined || piso === 0 ? {} : { piso }), tipo }

  if (inicio === null && fim === null && comprimento(bruto) >= VOLTA_MINIMA * grid && Math.hypot(a.x - z.x, a.y - z.y) <= alcance) {
    const volta = traco.aMao ? suavizarTraco(bruto.slice(0, -1), traco.suavidade, grid, true) : bruto.slice(0, -1)
    if (volta.length < 3) return null
    return { trilho: { ...base, pontos: volta.map(arredondado), bitola, anel: true }, continua: false, de: 0, ate: volta.length }
  }

  const daBitolaDoFim = inicio === null && fim !== null ? (trilhos.find((t) => t.id === fim.id)?.bitola ?? bitola) : bitola
  const encostado = [inicio?.em ?? a, ...bruto.slice(1, -1), fim?.em ?? z]
  let pontos = traco.aMao ? suavizarTraco(encostado, traco.suavidade, grid) : encostado
  if (inicio !== null) pontos = sairPelaTangente(pontos, inicio.ang, grid)
  if (fim !== null) pontos = sairPelaTangente([...pontos].reverse(), fim.ang, grid).reverse()
  // A ponta que encosta fica no lugar exato dela; o resto cabe em décimos de px.
  const novos = pontos.map((p, i) => ((i === 0 && inicio !== null) || (i === pontos.length - 1 && fim !== null) ? { x: p.x, y: p.y } : arredondado(p)))

  const antes = inicio?.ponta == null ? undefined : trilhos.find((t) => t.id === inicio.id)
  if (antes === undefined || inicio === null) {
    return { trilho: { ...base, pontos: novos, bitola: daBitolaDoFim }, continua: false, de: 0, ate: novos.length - 1 }
  }
  const fechaAVolta = fim !== null && fim.id === antes.id && fim.ponta !== null && fim.ponta !== inicio.ponta
  const noFim = inicio.ponta === 'fim'
  const cresce = fechaAVolta ? novos.slice(1, -1) : novos.slice(1)
  const todos = noFim ? [...antes.pontos, ...cresce] : [...cresce.reverse(), ...antes.pontos]
  const trilho = remapearTrechos(antes, todos, grid)
  const [de, ate] = noFim ? [antes.pontos.length - 1, todos.length - (fechaAVolta ? 0 : 1)] : [0, cresce.length]
  return { trilho: fechaAVolta ? { ...trilho, anel: true } : trilho, continua: true, de, ate }
}

/** Ponte onde a linha passa por cima do vazio (`sobreOVazio`: água ou abismo), só no pedaço que acabou de nascer. */
export function comPonteSozinha({ trilho, de, ate }: LinhaDoTraco, sobreOVazio: (x: number, y: number) => boolean, grid: number): Trilho {
  const linha = linhaDoTrilho(trilho, grid)
  const vaos: { de: number; ate: number }[] = []
  let aberto: { de: number; ate: number } | null = null
  linha.pos.forEach((pos, i) => {
    if (pos < de || pos > ate || !sobreOVazio(linha.xy[i * 2], linha.xy[i * 2 + 1])) {
      aberto = null
      return
    }
    if (aberto === null) {
      aberto = { de: i, ate: i }
      vaos.push(aberto)
    } else aberto.ate = i
  })
  const amostraEm = (i: number, passo: number): number => {
    let k = i
    while (k + passo >= 0 && k + passo < linha.s.length && Math.abs(linha.s[k] - linha.s[i]) < FOLGA_DA_PONTE * grid) k += passo
    return linha.pos[k]
  }
  return vaos.reduce((t, vao) => marcarTrecho(t, amostraEm(vao.de, -1), amostraEm(vao.ate, 1), 'ponte', grid), trilho)
}

/** Cabe no arquivo? Passar dos tetos faria a cena reabrir sem a linha. */
export function cabemNoMapa(trilhos: readonly Trilho[]): boolean {
  return trilhos.length <= TETO_DE_LINHAS && trilhos.every((t) => t.pontos.length <= TETO_DE_PONTOS) && trilhos.reduce((n, t) => n + t.pontos.length, 0) <= TETO_DE_PONTOS_NO_MAPA
}

/** Cada volta de "Abrir as curvas" amacia mais um pouco; mais voltas que isto já desmanchariam o desenho do mestre. */
const VOLTAS_DE_ABRIR = 8
const FORCA_DE_ABRIR = 0.4

/** A linha com as curvas abertas até o trem dela caber, ou até onde dá sem tirar as pontas do lugar. */
export function comCurvasAbertas(trilho: Trilho, grid: number): Trilho {
  const raio = raioPedido(trilho.bitola)
  let atual = trilho
  for (let i = 0; i < VOLTAS_DE_ABRIR && curvasFechadas(linhaDoTrilho(atual, grid), raio, grid).length > 0; i += 1) {
    atual = remapearTrechos(atual, abrirCurvas(atual, FORCA_DE_ABRIR, grid).map(arredondado), grid)
  }
  return atual
}

/**
 * O QUE O MOUSE PEGA: os níveis da escolha (o bairro, o quarteirão, a casa), as alças do que está escolhido e a casa com um lado puxado.
 * Só conta: quem ouve o mouse e quem desenha moram em `components/construtor/`. Puro.
 */
import { comprimento, dentroDoContorno, distanciaAoTrecho, entre, retangulosSeTocam, type Caixa, type Ponto } from '../cidade/contas'
import { FRENTES } from './catalogo'
import { ehIlhaInteira } from './costa'
import { cantosDaCasa } from './lugares'
import type { Olhar } from './olhar'
import type { TabelaComPontos } from './gestos'
import type { PecaNoMuro } from './muroNaMao'
import type { Casa, Escolhido } from './tipos'

/** `quarteirao` = o ponto dentro dele: quarteirão não é registro, sai das ruas em volta. */
export interface EscolhaNoMapa {
  readonly itens: readonly Escolhido[]
  readonly quarteirao: Ponto | null
}
const NADA: EscolhaNoMapa = { itens: [], quarteirao: null }
const so = (item: Escolhido): EscolhaNoMapa => ({ itens: [item], quarteirao: null })

/** O bairro com contorno em que a casa está; `null` na casa solta e na que nasceu só de uma rua. */
export function bairroDaCasa(olhar: Olhar, casa: Casa): number | null {
  return olhar.bairros.has(casa.zona) ? casa.zona : (olhar.donoDoChao(casa.x, casa.y)?.id ?? null)
}

/** Em que bairro a escolha está: o dele, o do quarteirão ou o da casa. */
export function bairroDaEscolha(olhar: Olhar, { itens, quarteirao }: EscolhaNoMapa): number | null {
  if (quarteirao !== null) return olhar.donoDoChao(...quarteirao)?.id ?? null
  const unico = itens.length === 1 ? itens[0] : undefined
  if (unico?.tabela === 'zonas') return unico.id
  const casa = unico?.tabela === 'casas' ? olhar.pega('casas', unico.id) : null
  return casa === null ? null : bairroDaCasa(olhar, casa)
}

/**
 * O clique desce um nível de cada vez: o bairro, o quarteirão, a casa. Já no quarteirão ou na casa, clicar em outra casa do mesmo bairro a
 * pega direto: quem troca dez casas não sobe e desce dez vezes. Fora de bairro, a casa é pega na hora.
 */
export function queOCliquePega(olhar: Olhar, antes: EscolhaNoMapa, [x, y]: Ponto, folga: number): EscolhaNoMapa {
  const alvo = olhar.alvoEm(x, y, folga)
  if (alvo === null) return NADA
  const casa = alvo.tabela === 'casas' ? olhar.pega('casas', alvo.id) : null
  if (casa === null && alvo.tabela !== 'zonas') return so(alvo)
  const bairro = casa === null ? alvo.id : bairroDaCasa(olhar, casa)
  if (bairro === null) return so(alvo)
  const noBairro = so({ tabela: 'zonas', id: bairro })
  if (bairroDaEscolha(olhar, antes) !== bairro) return noBairro
  const naCasa = antes.itens[0]?.tabela === 'casas'
  const ponto: Ponto = casa === null ? [x, y] : [casa.x, casa.y]
  const jaNele = antes.quarteirao !== null && olhar.quarteirao(...antes.quarteirao)?.tem(...ponto) === true
  if (casa !== null && (naCasa || jaNele)) return so(alvo)
  // No chão do quarteirão já escolhido, ou com uma casa escolhida, o clique volta ao bairro inteiro.
  if (casa === null && (naCasa || jaNele)) return noBairro
  if (olhar.quarteirao(...ponto) !== null) return { itens: [], quarteirao: ponto }
  return casa === null ? noBairro : so(alvo)
}

/** Por que a casa não assenta aqui, só com o que se confere no mesmo quadro do mouse; a conta inteira é a do worker. */
export function oQueImpede(olhar: Olhar, casa: Pick<Casa, 'x' | 'y' | 'giro' | 'w' | 'd'> & { readonly id?: number }): string | null {
  const P = cantosDaCasa(casa)
  const { largura, altura } = olhar.dados
  if (P.some(([x, y]) => x < 0 || y < 0 || x > largura || y > altura)) return 'o mapa acaba aqui'
  const raio = comprimento(casa.w, casa.d) / 2
  const caixa: Caixa = [casa.x - raio, casa.y - raio, casa.x + raio, casa.y + raio]
  const pontos: readonly Ponto[] = [...P, ...P.map(([x, y], i): Ponto => [(x + P[(i + 1) % 4][0]) / 2, (y + P[(i + 1) % 4][1]) / 2])]
  const naRua = olhar.ruas.perto(caixa).some((s) => pontos.some(([x, y]) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r - 0.1) || dentroDoContorno(P, (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2))
  if (naRua) return 'há uma rua aqui'
  // A que nasceu sozinha cede o lugar: só a que ele mexeu segura.
  return olhar.casas.perto(caixa).some((o) => o.id !== casa.id && (o.mao || o.trancada) && retangulosSeTocam(P, cantosDaCasa(o))) ? 'há outra casa que você mexeu aqui' : null
}

// ---------------------------------------------------------------- as alças

export type LadoDaCasa = 'esquerda' | 'direita' | 'fundo' | 'frente'
export type Alca =
  | { readonly tipo: 'ponto' | 'novo'; readonly x: number; readonly y: number; readonly k: number; readonly ponta: boolean }
  | { readonly tipo: 'lado'; readonly x: number; readonly y: number; readonly lado: LadoDaCasa }
  | { readonly tipo: 'tam' | 'mover'; readonly x: number; readonly y: number }
  /** A torre, o portão ou o canhão do muro escolhido. */
  | { readonly tipo: 'noMuro'; readonly x: number; readonly y: number; readonly peca: PecaNoMuro }
  /** `presa`: a da casa e a da planta, que giram sozinhas; a outra gira o grupo em volta do meio. */
  | { readonly tipo: 'girar'; readonly x: number; readonly y: number; readonly meio: Ponto; readonly presa: boolean }

/** Quanto as alças ficam longe do que elas mexem, em pixels da tela. */
const [ACIMA, ENTRE_ELAS, NA_FRENTE] = [34, 19, 26]
/** Casa menor que isto na tela não mostra as alças dos lados: elas se cobririam. */
const CABEM_OS_LADOS = 44
/** Entre dois pontos mais juntos que isto, em casas da grade, o ponto a mais só atrapalha. */
const CABE_UM_PONTO = 9
const DE_PONTOS: readonly TabelaComPontos[] = ['zonas', 'ruas', 'areas', 'aguas', 'obras', 'muros']
export const temPontos = (tabela: Escolhido['tabela']): tabela is TabelaComPontos => DE_PONTOS.some((t) => t === tabela)

interface ComPontos {
  readonly p: readonly Ponto[]
  readonly fechada: boolean
  /** A rua em anel repete o primeiro ponto no fim. */
  readonly anel: boolean
}
export function pontosQueSePuxam(olhar: Olhar, { tabela, id }: Escolhido): ComPontos | null {
  if (!temPontos(tabela)) return null
  const p = tabela === 'zonas' ? olhar.bairros.get(id)?.zona.p : olhar.pega(tabela, id)?.p
  if (p === undefined || p.length === 0) return null
  const anel = tabela === 'ruas' && p.length > 3 && p[0].join() === p[p.length - 1].join()
  return { p: anel ? p.slice(0, -1) : p, anel, fechada: anel || tabela === 'zonas' || tabela === 'areas' || (tabela === 'aguas' && olhar.pega('aguas', id)?.raio === undefined) || (tabela === 'muros' && olhar.pega('muros', id)?.fechada === true) }
}

/** A água, o cais ou a muralha que ele trancou. */
export function estaTrancada(olhar: Olhar, { tabela, id }: Escolhido): boolean {
  return (tabela === 'aguas' || tabela === 'obras' || tabela === 'muros' || tabela === 'casas') && olhar.pega(tabela, id)?.trancada === true
}
/** O mar que tem terra não se puxa: é a beira da terra que se puxa. */
export const ehMarComTerra = (olhar: Olhar, { tabela, id }: Escolhido): boolean => tabela === 'aguas' && olhar.pega('aguas', id)?.qual === 'mar' && olhar.dados.tabelas.aguas.some((a) => a.faz === 'terra')

/** `px`: quantas casas da grade tem um pixel; `livre`: o pedaço de mapa à vista. */
export function alcasDe(olhar: Olhar, itens: readonly Escolhido[], px: number, livre: Caixa): readonly Alca[] {
  if (itens.length === 0) return []
  const [unico] = itens
  if (itens.length > 1) return emCima(olhar.caixaDe(itens), px, livre, false)
  if (estaTrancada(olhar, unico) || ehMarComTerra(olhar, unico)) return []
  const pontos = pontosQueSePuxam(olhar, unico)
  const agua = unico.tabela === 'aguas' ? olhar.pega('aguas', unico.id) : null
  // O continente só se puxa: levar e girar são da ilha.
  const inteira = agua?.faz !== 'terra' || ehIlhaInteira(agua, [olhar.dados.largura, olhar.dados.altura])
  if (pontos !== null) return [...dosPontos(olhar, pontos), ...(inteira ? emCima(olhar.caixaDe(itens), px, livre, true) : [])]
  const casa = unico.tabela === 'casas' ? olhar.pega('casas', unico.id) : null
  const girar = (r: { readonly x: number; readonly y: number; readonly giro: number }, frente: number): Alca => ({ tipo: 'girar', x: r.x - Math.sin(r.giro) * (frente + px * NA_FRENTE), y: r.y + Math.cos(r.giro) * (frente + px * NA_FRENTE), meio: [r.x, r.y], presa: true })
  if (casa !== null) return [girar(casa, casa.d / 2), ...(Math.min(casa.w, casa.d) / px > CABEM_OS_LADOS ? dosLados(casa) : [])]
  const planta = unico.tabela === 'plantas' ? olhar.pega('plantas', unico.id) : null
  if (planta === null) return []
  const canto = (planta.r + px * 6) * Math.SQRT1_2
  return planta.grupo === 'solta' ? [girar(planta, planta.r)] : [girar(planta, planta.r), { tipo: 'tam', x: planta.x + canto, y: planta.y - canto }]
}

/** Mover e girar ficam em cima da caixa e nunca saem da tela, mesmo num bairro maior que ela. */
function emCima(caixa: Caixa | null, px: number, livre: Caixa, mover: boolean): readonly Alca[] {
  if (caixa === null || caixa[2] < livre[0] || caixa[0] > livre[2] || caixa[3] < livre[1] || caixa[1] > livre[3]) return []
  const lado = mover ? ENTRE_ELAS * px : 0
  const x = entre((Math.max(caixa[0], livre[0]) + Math.min(caixa[2], livre[2])) / 2, livre[0] + 40 * px, livre[2] - 40 * px)
  const y = Math.max(caixa[1] - ACIMA * px, livre[1] + 22 * px)
  const girar: Alca = { tipo: 'girar', x: x + lado, y, meio: [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], presa: false }
  return mover ? [{ tipo: 'mover', x: x - lado, y }, girar] : [girar]
}

function dosPontos({ dados: { largura, altura } }: Olhar, { p, fechada }: ComPontos): readonly Alca[] {
  const n = p.length
  const novos = Array.from({ length: fechada ? n : n - 1 }, (_, k): Alca | null => {
    const [a, b] = [p[k], p[(k + 1) % n]]
    const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    return comprimento(b[0] - a[0], b[1] - a[1]) > CABE_UM_PONTO && x > 0 && y > 0 && x < largura && y < altura ? { tipo: 'novo', x, y, k: k + 1, ponta: false } : null
  }).filter((a) => a !== null)
  const deles = p.map(([x, y], k): Alca => ({ tipo: 'ponto', x, y, k, ponta: !fechada && (k === 0 || k === n - 1) }))
  return [...novos, ...deles.filter(({ x, y }) => x > -2 && y > -2 && x < largura + 2 && y < altura + 2)]
}

/** Para que lado da casa cada alça puxa: ao longo da frente, e para a frente. */
const SENTIDO: Readonly<Record<LadoDaCasa, Ponto>> = { esquerda: [-1, 0], direita: [1, 0], fundo: [0, -1], frente: [0, 1] }
const LADOS_DA_CASA: readonly LadoDaCasa[] = ['esquerda', 'direita', 'fundo', 'frente']
function doLado(casa: Casa, u: number, v: number): Ponto {
  const [co, si] = [Math.cos(casa.giro), Math.sin(casa.giro)]
  return [casa.x + u * co - v * si, casa.y + u * si + v * co]
}
const dosLados = (casa: Casa): readonly Alca[] => LADOS_DA_CASA.map((lado) => {
  const [u, v] = SENTIDO[lado]
  const [x, y] = doLado(casa, (u * casa.w) / 2, (v * casa.d) / 2)
  return { tipo: 'lado', lado, x, y }
})

/** A casa com um lado puxado até ali: ela salta entre as medidas que têm planta por dentro, e o lado oposto não sai do lugar. */
export function casaPeloLado(casa: Casa, lado: LadoDaCasa, [x, y]: Ponto): Pick<Casa, 'w' | 'd' | 'x' | 'y'> {
  const [u, v] = SENTIDO[lado]
  const [co, si] = [Math.cos(casa.giro), Math.sin(casa.giro)]
  const [dx, dy] = [x - casa.x, y - casa.y]
  const quer = u !== 0 ? u * (dx * co + dy * si) + casa.w / 2 : v * (dy * co - dx * si) + casa.d / 2
  const custo = ([w, d]: Ponto): number => Math.abs((u !== 0 ? w : d) - quer) + Math.abs(u !== 0 ? d - casa.d : w - casa.w) * 1.2
  const [w, d] = FRENTES.reduce((m, f) => (custo(f) < custo(m) ? f : m))
  // Sem planta daquela medida exata, o fundo muda junto: a frente continua na rua.
  const [cx, cy] = doLado(casa, (u * (w - casa.w)) / 2, ((v === 0 ? -1 : v) * (d - casa.d)) / 2)
  return { w, d, x: cx, y: cy }
}

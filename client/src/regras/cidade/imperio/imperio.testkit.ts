/** As faltas do que só a capital e o terreno em volta têm, por uma conta à parte da que põe cada coisa no lugar. Tudo zero = pronta. */
import { pontoNaAgua } from '../../../lib/agua/forma'
import type { MapData } from '../../../types/map'
import type { MonumentoDoMapa } from '../../../types/mapa/imperio'
import { lerBlocoDoQuintal } from '../blocoDoQuintal'
import { Blocos, caixaDosPontos, cantosDoRetangulo, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, retangulosSeTocam, type Cantos, type Ponto } from '../contas'
import { cantosDaCasa } from '../modelos'
import { cenaDoMapa } from '../noMapa'
import { linhaDaMuralha } from '../terreno'
import { pilaresDoAqueduto } from './aqueduto'
import { MONUMENTOS, temAguaNaFrente } from './monumentos'
import { gruposDePredios, partesDePe } from './obrasDePe'
import { cantosDoMonumento } from './obstaculos'
import { ehPortaDeObra } from './portasDasObras'

export interface FaltasDoImperio {
  monumentoNaRua: number
  monumentoNoMuro: number
  monumentoNoAqueduto: number
  monumentoSobreposto: number
  monumentoSemRua: number
  monumentoNaAgua: number
  palacioPartido: number
  casaNoAqueduto: number
  pilarNaRua: number
  /** Peça do deserto ou da areia de ferro em cima de rua, casa ou monumento. */
  terrenoNaCidade: number
  /** Prédio em que não se entra, e porta com pedra ou casa na frente. */
  predioSemPorta: number
  portaTapada: number
}

interface Trecho { readonly a: Ponto; readonly b: Ponto; readonly r: number }

/** A frente do monumento fica a no máximo tanto da rua; o porto, a tanto da água. */
const [ATE_A_RUA, ATE_A_AGUA] = [2, 7]
/** O que nasce sozinho no terreno. A leira, a trilha e a estaca correm junto do canal e da estrada por gosto. */
const DO_TERRENO = /^(puas|ourico|ima\d|poca|cratera|oasis|espinheiro|lamina|escoria|chapa|placa|sucata|engrenagem|paraRaio|arenito|ossada|caveira|torreEmRuina)/
/** O espinho nasce rente à rua; o corpo dele não entra nela. */
const RENTE = 0.2

const trechosDe = (linha: readonly Ponto[], largura: number): Trecho[] => linha.slice(1).map((b, i) => ({ a: linha[i], b, r: largura / 2 }))

/** Quantos pontos do chão deste monumento, de casa em casa, estão na água. */
export function chaoMolhado(map: MapData, { x, y, giro, w, d }: Pick<MonumentoDoMapa, 'x' | 'y' | 'giro' | 'w' | 'd'>): number {
  let n = 0
  for (let u = -w / 2; u <= w / 2; u += 1) for (let v = -d / 2; v <= d / 2; v += 1) {
    const [px, py] = [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
    if ((map.aguas ?? []).some((a) => pontoNaAgua(a, map.grid, px * map.grid, py * map.grid))) n += 1
  }
  return n
}

export function faltasDoImperio(map: MapData): FaltasDoImperio {
  const cena = cenaDoMapa(map)
  const [monumentos, aquedutos] = [map.cidade?.monumentos ?? [], map.cidade?.aquedutos ?? []]
  const ruas = cena.ruas.flatMap((r) => trechosDe(r.linha, r.largura))
  const muros = (map.cidade?.muralhas ?? []).flatMap((m) => trechosDe(linhaDaMuralha(m), m.largura))
  const canos = aquedutos.flatMap((a) => trechosDe(a.p, a.largura))
  const casas = cena.casas.map((c) => ({ P: cantosDaCasa(c) }))
  const obras = monumentos.map((m) => ({ m, P: cantosDoMonumento(m) }))
  const naAgua = (x: number, y: number): boolean => (map.aguas ?? []).some((a) => pontoNaAgua(a, map.grid, x * map.grid, y * map.grid))
  const passaEm = (P: Cantos, lista: readonly Trecho[]): boolean => lista.some((s) => distanciaDoRetangulo(P, s.a, s.b) < s.r - 0.02)
  // A obra que recebe a água encosta nele por construção.
  const acabaEm = (s: Trecho, P: Cantos): boolean => distanciaDoRetangulo(P, s.b, [s.b[0] + 0.01, s.b[1]]) < 1.2
  const faltas: FaltasDoImperio = { monumentoNaRua: 0, monumentoNoMuro: 0, monumentoNoAqueduto: 0, monumentoSobreposto: 0, monumentoSemRua: 0, monumentoNaAgua: 0, palacioPartido: 0, casaNoAqueduto: 0, pilarNaRua: 0, terrenoNaCidade: 0, predioSemPorta: 0, portaTapada: 0 }
  obras.forEach(({ m, P }, i) => {
    if (passaEm(P, ruas)) faltas.monumentoNaRua += 1
    if (passaEm(P, muros)) faltas.monumentoNoMuro += 1
    if (passaEm(P, canos.filter((s) => !acabaEm(s, P)))) faltas.monumentoNoAqueduto += 1
    if (obras.some((o, k) => k > i && retangulosSeTocam(P, o.P)) || casas.some((o) => retangulosSeTocam(P, o.P))) faltas.monumentoSobreposto += 1
    const [fx, fy] = [m.x - Math.sin(m.giro) * (m.d / 2), m.y + Math.cos(m.giro) * (m.d / 2)]
    const frente = cantosDoRetangulo(fx, fy, m.giro, m.w, 0.2)
    if (!ruas.some((s) => distanciaDoRetangulo(frente, s.a, s.b) < s.r + ATE_A_RUA)) faltas.monumentoSemRua += 1
    const molhado = P.some(([x, y]) => naAgua(x, y)) || naAgua(m.x, m.y)
    const semAgua = temAguaNaFrente(m.tipo) && !naAgua(m.x - Math.sin(m.giro) * (m.d / 2 + ATE_A_AGUA), m.y + Math.cos(m.giro) * (m.d / 2 + ATE_A_AGUA))
    if (molhado || semAgua) faltas.monumentoNaAgua += 1
    if (m.tipo === 'palacio' && (m.w < MONUMENTOS.palacio.w || m.d < MONUMENTOS.palacio.d || P.some(([x, y]) => x < 0 || y < 0 || x > map.width || y > map.height))) faltas.palacioPartido += 1
  })
  faltas.casaNoAqueduto = casas.filter(({ P }) => passaEm(P, canos)).length
  faltas.pilarNaRua = aquedutos.flatMap((a) => pilaresDoAqueduto(cena, a)).filter((p) => passaEm(cantosDoRetangulo(p.x, p.y, p.giro, 1.4, 2), ruas)).length
  const [ruasPerto, casasPerto] = [new Blocos<Trecho>(16), new Blocos<Cantos>(16)]
  for (const s of ruas) ruasPerto.por(caixaDosPontos([s.a, s.b], s.r), s)
  for (const { P } of casas) casasPerto.por(caixaDosPontos(P, 0), P)
  for (const p of (map.cidade?.quintal ?? []).flatMap(lerBlocoDoQuintal)) {
    const nome = p.tipo === 'objeto' ? p.peca : p.tipo === 'daAreia' ? p.qual : ''
    if (!DO_TERRENO.test(nome)) continue
    const aqui = [p.x, p.y, p.x, p.y] as const // literal: a caixa de um ponto
    const naRua = ruasPerto.perto(aqui).some((s) => distanciaAoTrecho(p.x, p.y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r - RENTE)
    const naCasa = casasPerto.perto(aqui).some((P) => dentroDoContorno(P, p.x, p.y))
    if (naRua || naCasa || obras.some(({ P }) => dentroDoContorno(P, p.x, p.y))) faltas.terrenoNaCidade += 1
  }
  const portas = map.walls.filter((w) => ehPortaDeObra(w.id)).map((w): readonly [Ponto, Ponto] => [[w.x1 / map.grid, w.y1 / map.grid], [w.x2 / map.grid, w.y2 / map.grid]])
  const partes = partesDePe(map.cidade?.obras ?? [], [])
  const meios = portas.map(([a, b]): Ponto => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
  faltas.predioSemPorta = gruposDePredios(partes).filter((g) => !meios.some(([x, y]) => g.some((p) => p.trechos.some((t) => distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) < 0.1)))).length
  faltas.portaTapada = portas.filter(([a, b], i) => {
    // Um passo para cada lado: um deles tem de estar livre de pedra e de casa.
    const [nx, ny] = [b[1] - a[1], a[0] - b[0]].map((v) => (v / Math.hypot(b[0] - a[0], b[1] - a[1])) * 1.2)
    const tapado = (x: number, y: number): boolean => partes.some((p) => dentroDoContorno(p.contorno, x, y)) || casasPerto.perto([x, y, x, y]).some((P) => dentroDoContorno(P, x, y))
    return tapado(meios[i][0] + nx, meios[i][1] + ny) && tapado(meios[i][0] - nx, meios[i][1] - ny)
  }).length
  return faltas
}

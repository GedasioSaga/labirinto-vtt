/**
 * A ILHA INTEIRA: a costa muda de um jeito para o outro (a baía abraça o porto, o pico tem o morro no meio, a comprida põe a vila numa ponta e a base
 * na outra), e nela cabem a praia, o porto, a vila, a base murada, a bateria no morro, o farol, a mata e as trilhas que ligam tudo. Puro.
 */
import { dentroDoContorno, type Ponto } from '../../cidade/contas'
import { comFolga, costaPelosPontos, poligonoDoMuro } from '../formas'
import { anelDeMuralha, bateria, canhoesNaMuralha, canhoesNasTorres, muroFino, paraFora, porticoComNome } from '../muros'
import { andando, apontarPara, comecarObra, daBeira, longe, type PlantaDaBase } from '../obra'
import { cargas, comCais, enfeitar, ENFEITES_DO_PATIO as E, guarnicao, notaDosVizinhos, pedrasDaCosta, porCais, porDoca, porPatio, porPredios, porTerra, verdeEmVolta, volta, type Pedido } from '../partes'

/** Tudo em fração do terreno: a costa (no sentido do relógio), e onde fica cada coisa. */
interface Mapa {
  readonly costa: readonly Ponto[]
  readonly base: Ponto
  readonly lados: Ponto
  readonly vila: Ponto
  readonly daVila: Ponto
  readonly morro: Ponto
  readonly raioDoMorro: number
  readonly farol: Ponto
  readonly porto: Ponto
  readonly rumoDoPorto: Ponto
  /** De onde sai a trilha do farol: a vila ou o portão da base, o que se liga por terra. */
  readonly peloFarol: 'vila' | 'base'
  /** O lado da doca seca, se há. */
  readonly doca?: { readonly em: Ponto; readonly rumo: Ponto }
}
const MAPAS: Readonly<Record<'baia' | 'pico' | 'comprida', Mapa>> = {
  baia: {
    costa: [[0.09, 0.5], [0.13, 0.27], [0.27, 0.11], [0.45, 0.07], [0.63, 0.09], [0.8, 0.13], [0.92, 0.3], [0.94, 0.53], [0.9, 0.74], [0.79, 0.88], [0.68, 0.86], [0.62, 0.73], [0.52, 0.65], [0.41, 0.68], [0.36, 0.8], [0.27, 0.91], [0.16, 0.86], [0.1, 0.7]],
    base: [0.68, 0.37], lados: [0.205, 0.225], vila: [0.25, 0.68], daVila: [0.16, 0.22], morro: [0.3, 0.3], raioDoMorro: 0.13, farol: [0.79, 0.76], porto: [0.47, 0.6], rumoDoPorto: [0, 1], peloFarol: 'base', doca: { em: [0.84, 0.47], rumo: [1, 0.06] },
  },
  pico: {
    costa: [[0.07, 0.52], [0.1, 0.32], [0.22, 0.17], [0.38, 0.1], [0.55, 0.08], [0.72, 0.13], [0.86, 0.23], [0.93, 0.42], [0.9, 0.62], [0.82, 0.78], [0.67, 0.87], [0.5, 0.91], [0.33, 0.89], [0.2, 0.82], [0.1, 0.69]],
    base: [0.72, 0.46], lados: [0.175, 0.27], vila: [0.24, 0.62], daVila: [0.16, 0.22], morro: [0.4, 0.33], raioDoMorro: 0.14, farol: [0.16, 0.36], porto: [0.47, 0.8], rumoDoPorto: [0, 1], peloFarol: 'vila',
  },
  comprida: {
    costa: [[0.04, 0.58], [0.08, 0.41], [0.19, 0.31], [0.32, 0.29], [0.45, 0.21], [0.59, 0.12], [0.76, 0.1], [0.9, 0.17], [0.96, 0.34], [0.94, 0.54], [0.86, 0.7], [0.72, 0.76], [0.59, 0.73], [0.47, 0.76], [0.34, 0.83], [0.2, 0.86], [0.09, 0.76]],
    base: [0.74, 0.42], lados: [0.175, 0.25], vila: [0.22, 0.58], daVila: [0.17, 0.24], morro: [0.49, 0.4], raioDoMorro: 0.13, farol: [0.09, 0.56], porto: [0.44, 0.68], rumoDoPorto: [0.1, 1], peloFarol: 'vila',
  },
}

export function ilhaInteira(jeito: 'baia' | 'pico' | 'comprida', semente: number, [W, H]: Ponto, { predios, canhoes }: Pedido): PlantaDaBase {
  const o = comecarObra(semente, W, H)
  const m = MAPAS[jeito]
  // A mesma ilha pode sair ao espelho: a semente muda o lado da base e da vila.
  const espelho = o.sorte() < 0.5
  const no = ([x, y]: Ponto, torta = 0): Ponto => [(espelho ? 1 - x : x) * W + o.torto(0, torta), y * H + o.torto(0, torta)]
  const para = ([x, y]: Ponto): Ponto => [espelho ? -x : x, y]
  const pontos = m.costa.map((p) => no(p, 2.4))
  const costa = costaPelosPontos(espelho ? [...pontos].reverse() : pontos)
  const daBase = no(m.base, 1.5)
  const muro = poligonoDoMuro(o, daBase, [m.lados[0] * W, m.lados[1] * H], 7, 22, 0.5, 3.4)
  const n = muro.length
  const portao = andando(muro[0], muro[1], longe(muro[0], muro[1]) / 2)
  // Na ilha menor o mar em volta é curto: o cais encolhe para não passar da beira do terreno.
  const caisQueCabe = (contorno: readonly Ponto[], de: Ponto, largura: number, comprido: number): ReturnType<typeof comCais> => {
    const rumo = para(m.rumoDoPorto)
    const { ponta } = comCais(contorno, de, rumo, largura, 0)
    const ateABeira = Math.min(...([[ponta[0], rumo[0], W], [ponta[1], rumo[1], H]] as const).map(([p, r, lado]) => (r === 0 ? Infinity : (r > 0 ? lado - p : p) / Math.abs(r)))) // as const: dois trios
    return comCais(contorno, de, rumo, largura, Math.max(3, Math.min(comprido, ateABeira - 2.4)))
  }
  const porto = caisQueCabe(costa, no(m.porto), 5, 12)
  const segundo = caisQueCabe(porto.contorno, [no(m.porto)[0] + (espelho ? 13 : -13), no(m.porto)[1]], 3, 8)
  const K = 1.4
  const doca = m.doca === undefined ? null : comCais(segundo.contorno, no(m.doca.em), para(m.doca.rumo), 5.4 * K + 1, 2.5)
  porTerra(o, (doca ?? segundo).contorno, true, { faixa: 3.4 })
  // O morro tem a altura de verdade: sobe-se por escadas, e a bateria do alto alcança mais longe.
  const morro = no(m.morro, 2)
  // O morro não entra no mar nem encosta no muro: se a costa sorteada aperta, ele encolhe.
  const raio = Math.min(m.raioDoMorro * W, daBeira(costa, morro) - 3, daBeira(muro, morro) - 4.5)
  o.morro({ em: morro, raio, altura: 6, andares: 2 })
  const escolhido = canhoes.bateria > 0
  if (escolhido) {
    const alvo: Ponto = [morro[0], -40]
    o.peca('bateriaEmArco', morro, { giro: 0, versao: 'comLajes' })
    o.peca('canhaoGiratorioDuplo', [morro[0], morro[1] - 0.3], { giro: apontarPara(morro, alvo), canhao: true })
  }
  o.reservar(morro, [raio * 1.75, raio * 1.75])
  o.reservar(morro, [raio * 1.75, raio * 1.75], 45)
  o.canteiro(comFolga(muro, -0.2), 'laje-de-base', 0.3)
  // A muralha com andar olha para o mar aberto, ao norte; o resto do muro é fino, e a doca abre o lado dela.
  const doNorte = muro.map((_, i) => i).filter((i) => (muro[i][1] + muro[(i + 1) % n][1]) / 2 < daBase[1] - m.lados[1] * H * 0.5)
  const daDoca = doca === null ? -1 : muro.map((_, i) => i).reduce((q, i) => (longe(andando(muro[i], muro[(i + 1) % n], 6), doca.raiz) < longe(andando(muro[q], muro[(q + 1) % n], 6), doca.raiz) ? i : q), 0)
  const fino = muroFino(o, muro, { nus: 1, semMuro: [...doNorte, ...(daDoca > 0 && !doNorte.includes(daDoca) ? [daDoca] : [])] })
  const grosso = anelDeMuralha(o, muro, { portoes: [], escadaCada: 1, semMuralha: muro.map((_, i) => i).filter((i) => !doNorte.includes(i)) })
  const oPortao = fino.portoes[0]
  if (oPortao !== undefined) porticoComNome(o, oPortao, 2.6)
  porCais(o, porto, 'concreto-do-cais')
  porCais(o, segundo, 'conves-de-navio-cinzento')
  if (doca !== null) {
    o.canteiro(doca.caixa, 'concreto-do-cais', 0)
    porDoca(o, doca, K, 'comNavio')
  }
  // As trilhas: do porto à base e à vila, da vila ao farol, e da estrada ao pé do morro. Tortas, porque ninguém as traçou com régua.
  const farol = no(m.farol, 1)
  const vila = no(m.vila, 1.5)
  const trilha = (a: Ponto, b: Ponto, meia: number, material: string): void => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const curva = (t: number, k: number): Ponto => [a[0] + dx * t - dy * k, a[1] + dy * t + dx * k]
    const [k1, k2] = [o.entre(-0.1, 0.1), o.entre(-0.1, 0.1)]
    const cru: Ponto[] = [a, curva(0.33, k1), curva(0.67, k2), b]
    // A trilha contorna o morro: o ponto que cairia nele escorrega para a beira.
    o.caminho(meia, material, cru.map((p) => (longe(p, morro) < raio + 3 ? andando(morro, p, raio + 3.4) : p)), 0.6)
  }
  const largo = andando(porto.raiz, daBase, 5)
  o.largo(largo, 4.2, 'cascalho', 0.6)
  o.visita(largo)
  const saida = fino.portoes[0]?.fora ?? portao
  trilha(porto.raiz, largo, 1.6, 'cascalho')
  trilha(segundo.raiz, largo, 1.2, 'cascalho')
  trilha(largo, saida, 1.7, 'cascalho')
  trilha(largo, vila, 1.3, 'terra-batida')
  const vemDe = m.peloFarol === 'vila' ? vila : andando(saida, largo, 1)
  trilha(vemDe, andando(farol, vemDe, 4.6), 1, 'terra-batida')
  const peDoMorro = andando(morro, largo, raio + 1.6)
  trilha(largo, peDoMorro, 1, 'terra-batida')
  o.visita(peDoMorro)
  o.peca('torreFarol', farol, { emblema: true, lados: [6.4, 6.4], versao: 'comEmblema' })
  o.visita(andando(farol, vemDe, 4.6))
  const patio: Ponto = [daBase[0], daBase[1] + m.lados[1] * H * 0.2]
  porPatio(o, patio, 4.8, portao)
  const alto = { contorno: muro, portoes: fino.portoes, lados: grosso.lados }
  const noAlto = canhoesNaMuralha(o, alto, canhoes.muralha) + canhoesNasTorres(o, alto, canhoes.torres)
  if (noAlto > 0) o.faltou(`${noAlto} ${noAlto === 1 ? 'canhão' : 'canhões'} no alto`)
  const { casa, ...daMarinha } = predios
  porPredios(o, daMarinha, { area: muro, margem: 3, patio, alcance: m.lados[0] * W * 1.5, entrePredios: 1.6, escala: 0.72, nota: notaDosVizinhos(o, portao) })
  // A vila em volta do largo dela, com o poço e a feira; as casas viram para ele.
  o.largo(vila, 3.6, 'terra-batida', 0.6)
  o.visita(vila)
  o.perto('poco', [vila[0], vila[1] - 4.8], {}, 3)
  const daVila = volta(vila, m.daVila[0] * W, m.daVila[1] * H)
  const terraDaVila = (p: Ponto): boolean => daBeira(costa, p) > 5 && longe(p, morro) > raio + 4 && !dentroDoContorno(comFolga(muro, 3), p[0], p[1])
  porPredios(o, { casa }, { area: daVila, margem: 0.4, patio: vila, alcance: Math.max(m.daVila[0] * W, m.daVila[1] * H), entrePredios: 2, nota: (p) => (terraDaVila(p) ? 0 : 40) })
  let faltam = canhoes.bateria - (escolhido ? 1 : 0)
  for (let i = 1; i < n && faltam > 0; i += 1) {
    if (doNorte.includes(i) || i === daDoca) continue
    const [a, b] = [muro[i], muro[(i + 1) % n]]
    const em = paraFora(andando(a, b, longe(a, b) / 2), a, b, 5)
    if (bateria(o, em, paraFora(em, a, b, 20), i % 2 === 0 ? 'casamata' : 'canhaoLongo', 6, (p) => dentroDoContorno(costa, p[0], p[1]) && daBeira(costa, p) > 4)) faltam -= 1
  }
  if (faltam > 0) o.faltou(faltam === 1 ? 'uma bateria' : `${faltam} baterias`)
  enfeitar(o, muro, patio, [E.estatua, E.mastro, E.antena, E.treino, E.altoFalantes, E.holofotes(4), E.caixaDAgua, E.canteiros(3), E.gerador, E.sacos(3), E.bancos(3), E.morteiros(3)])
  const foraDaBase = (p: Ponto): boolean => !dentroDoContorno(comFolga(muro, 4), p[0], p[1]) && longe(p, morro) > raio + 1.5
  enfeitar(o, volta(largo, 13, 9), largo, [{ tipo: 'pilhaDeCaixas', quantos: 2 }, { tipo: 'barrisEmDuasCamadas', quantos: 2 }, { tipo: 'cordasEnroladas', quantos: 2 }, { tipo: 'conteiner', quantos: 2 }], foraDaBase)
  enfeitar(o, daVila, vila, [E.bancos(3), { tipo: 'fogueira', quantos: 1 }, { tipo: 'barril', quantos: 4 }, { tipo: 'bote', quantos: 1 }], terraDaVila)
  cargas(o, muro, 8)
  pedrasDaCosta(o, costa, 34)
  // A mata cobre o que sobrou, mais fechada longe da praia.
  verdeEmVolta(o, comFolga(costa, -1.2), Math.round((W * H) / 58), foraDaBase, 0.82)
  guarnicao(o, [
    { area: volta(patio, 9, 7), peso: 4, fazer: 'passeia', nome: 'Pátio' }, { area: volta(largo, 9, 6), peso: 2, fazer: 'trabalha', nome: 'Porto' }, { area: volta(vila, 9, 7), peso: 3, fazer: 'passeia', nome: 'Vila' },
    { area: porto.caixa, peso: 1, fazer: 'trabalha', nome: 'Cais' },
  ])
  return o.pronta(porto.ponta)
}

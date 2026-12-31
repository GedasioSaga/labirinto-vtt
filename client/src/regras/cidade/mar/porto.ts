/**
 * O PORTO (P46): o que o cais, o píer e a beira do mar ganham sozinhos. Barcos amarrados e parados, guindaste, carga, a feira do
 * peixe, e na praia as palmeiras, os botes, as redes e as pedras. Só enfeite, como o quintal: não segura passo nem visão, e cada
 * coisa nasce do lugar dela. Puro.
 */
import type { BarcoDoPorto, NomeDaPecaDoQuintal, PecaDoQuintal } from '../blocoDoQuintal'
import { Blocos, caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, medirLinha, mistura, sorte, type MedidaDaLinha, type Ponto } from '../contas'
import { cantosDaCasa } from '../modelos'
import { barradoDoQuintal, trechosDasRuas, type CenaDaCidade, type RuaDaCena, type TrechoDeRua } from '../terreno'
import { LARGURA_DA_AREIA } from './aneisDoMar'
import { CAIS, FALESIA, PRAIA, aguaEm, beiraEm, rumoDoMar } from './campo'
import { campoDaCena } from './campoDaCena'
import { aMaisNaLargura, pedacosEmCasas } from './linhaPorTipo'
import { ehBeira } from './obraDaRua'

const VOLTA = Math.PI * 2
/** Comprimento e largura de cada barco, em casas. */
export const BARCOS: Readonly<Record<BarcoDoPorto, readonly [comprimento: number, boca: number]>> = {
  navio: [12.6, 4], navioDeDois: [10.4, 3.6], pesqueiro: [6, 3], veleiro: [5.4, 2.6], cargueiro: [5.8, 2], velaAberta: [5.8, 2.8], balsa: [5.6, 3.6], bote: [3, 1.5],
}
const NO_CAIS: readonly BarcoDoPorto[] = ['navio', 'navioDeDois', 'pesqueiro', 'navio', 'cargueiro', 'veleiro', 'navioDeDois']
const NO_PIER: readonly BarcoDoPorto[] = ['veleiro', 'pesqueiro', 'cargueiro', 'navioDeDois', 'veleiro', 'bote', 'pesqueiro', 'navio']
const NO_LARGO: readonly BarcoDoPorto[] = ['velaAberta', 'pesqueiro', 'velaAberta', 'veleiro', 'navio', 'velaAberta', 'navioDeDois', 'bote']
const CARGA: readonly NomeDaPecaDoQuintal[] = ['caixas', 'sacos', 'barril', 'cordas', 'caixas', 'barrilDePeixe', 'troncos0']
const FEIRA: readonly NomeDaPecaDoQuintal[] = ['banca', 'toldo', 'barraca0', 'banca', 'barraca1']
/** Barcos no mar de fábrica, e o mar que cada um pede em volta. */
const NO_MAR_DE_FABRICA = 12
const LONGE_DO_OUTRO = 26
/** No meio da régua, as rochas de fábrica. */
const MEIO = 0.5
/** O farolete da ponta do quebra-mar é maior que o do píer: é por ele que o navio acha a entrada. */
const FAROLETE_DO_QUEBRAMAR = 1.3
/** Travessia de barco mais comprida que isto, em casas, tem um veleiro no lugar do bote. */
const LONGA_PARA_BOTE = 34

type Objeto = Extract<PecaDoQuintal, { tipo: 'objeto' }>

/** Uma parte da rua que é obra na água, em casas. */
interface ObraNaAgua {
  readonly tipo: string
  readonly rua: RuaDaCena
  readonly linha: readonly Ponto[]
  readonly largura: number
  readonly medida: MedidaDaLinha
}

interface Amarrado {
  readonly raio: number
  readonly pontos: readonly Ponto[]
}

/** O barco pintado mais perto do rumo, com o giro que sobra: a luz nele erra no máximo 45 graus. */
function viradaPara(nome: BarcoDoPorto | 'guindaste', giro: number): { readonly peca: NomeDaPecaDoQuintal; readonly giro: number } {
  const quartos = Math.round((giro / VOLTA) * 4)
  const graus = [0, 90, 180, 270] as const // as const: o nome da peça sai do número
  return { peca: `${nome}${graus[((quartos % 4) + 4) % 4]}`, giro: giro - (quartos * VOLTA) / 4 }
}

const noCorpo = (partes: readonly number[], x: number, y: number, giro: number, comp: number): Ponto[] => partes.map((t) => [x + Math.cos(giro) * comp * t, y + Math.sin(giro) * comp * t])

/** As partes das ruas que são obra, e as que são só travessia (balsa e barco), em casas. */
function obrasDaCena({ ruas, grade }: CenaDaCidade): ObraNaAgua[] {
  return ruas.flatMap((rua) => (rua.obra === undefined || rua.linha.length < 2 ? [] : pedacosEmCasas(rua.linha, rua.obra.trechos, grade).flatMap(({ tipo, linha }): ObraNaAgua[] =>
    (tipo === null || tipo === 'nada' || tipo === 'costao' || tipo === 'canal' ? [] : [{ tipo, rua, linha, largura: rua.largura + aMaisNaLargura(tipo), medida: medirLinha(linha) }]))))
}

/** O píer dobra em L? */
function viraNoMeio(linha: readonly Ponto[]): boolean {
  const [a, b, c, d] = [linha[0], linha[1], linha[linha.length - 2], linha[linha.length - 1]]
  const l = comprimento(b[0] - a[0], b[1] - a[1]) * comprimento(d[0] - c[0], d[1] - c[1])
  return l > 0 && ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])) / l < 0.5
}

/** Põe em `pecas` o porto e a beira do mar. Mapa sem mar, ou mar que não é de uma cidade: nada. */
export function portoDaCidade(cena: CenaDaCidade, pecas: PecaDoQuintal[]): void {
  const campo = campoDaCena(cena)
  const { mar } = cena
  if (campo === null || mar?.enfeites === undefined) return
  const { largura, altura, enfeites } = mar
  const todas = obrasDaCena(cena)
  const deAgua = (o: ObraNaAgua): boolean => o.tipo === 'balsa' || o.tipo === 'barco'
  const obras = todas.filter((o) => !deAgua(o))
  const trechos = new Blocos<{ readonly a: Ponto; readonly b: Ponto; readonly r: number; readonly obra: ObraNaAgua }>()
  for (const obra of obras) for (let i = 1; i < obra.linha.length; i += 1) {
    const [a, b] = [obra.linha[i - 1], obra.linha[i]]
    trechos.por(caixaDosPontos([a, b], obra.largura / 2 + 3), { a, b, r: obra.largura / 2, obra })
  }
  const barrado = barradoDoQuintal(cena)
  /** O que o mestre pôs no mapa, com as casas e as ruas: na água, só o que é dele. */
  const doMestre = new Blocos<TrechoDeRua>()
  for (const { p, r, passageiro } of barrado.linhas) {
    if (passageiro !== true) for (let i = 0; i < Math.max(1, p.length - 1); i += 1) doMestre.por(caixaDosPontos([p[i], p[i + 1] ?? p[i]], r + 1), { a: p[i], b: p[i + 1] ?? p[i], r })
  }
  const livreDoMestre = (x: number, y: number, folga: number): boolean =>
    doMestre.perto([x - folga, y - folga, x + folga, y + folga]).every(({ a, b, r }) => distanciaAoTrecho(x, y, ...a, ...b) > r + folga) && !barrado.areas.some(({ p, chao }) => chao !== true && dentroDoContorno(p, x, y))
  const barcos: Amarrado[] = []
  const por = (peca: NomeDaPecaDoQuintal, x: number, y: number, giro = 0, tam = 1): void => {
    const objeto: Objeto = { tipo: 'objeto', peca, x: curto(x), y: curto(y), giro, tam: curto(tam) }
    if (objeto.x >= 0 && objeto.y >= 0 && objeto.x < largura && objeto.y < altura) pecas.push(objeto)
  }

  /** O barco inteiro fica na água, longe das outras obras, do que é do mestre e dos outros barcos? */
  const cabe = (x: number, y: number, giro: number, nome: BarcoDoPorto, dele: ObraNaAgua | null): boolean => {
    const [comp, boca] = BARCOS[nome]
    const raio = boca / 2
    const perto = raio + 0.5
    return noCorpo([-0.5, -0.25, 0, 0.25, 0.5], x, y, giro, comp).every((p) => aguaEm(campo, ...p) > (dele !== null ? 0.5 : raio + 0.6)
      && p[0] > 2 && p[1] > 2 && p[0] < largura - 2 && p[1] < altura - 2
      && trechos.perto([p[0] - perto, p[1] - perto, p[0] + perto, p[1] + perto]).every((t) => t.obra === dele || distanciaAoTrecho(...p, ...t.a, ...t.b) > t.r + raio + 0.3)
      && livreDoMestre(...p, raio)
      && barcos.every((b) => b.pontos.every((v) => comprimento(v[0] - p[0], v[1] - p[1]) > raio + b.raio + 0.35)))
  }
  const amarrar = (x: number, y: number, giro: number, nome: BarcoDoPorto, dele: ObraNaAgua | null): boolean => {
    if (!cabe(x, y, giro, nome, dele)) return false
    const [comp, boca] = BARCOS[nome]
    barcos.push({ raio: boca / 2, pontos: noCorpo([-0.45, -0.2, 0, 0.2, 0.45], x, y, giro, comp) })
    const v = viradaPara(nome, giro)
    por(v.peca, x, y, v.giro)
    return true
  }
  /** Ponto da obra a `s` do começo e `fora` casas para o lado, com o rumo dela. */
  const naObra = ({ medida }: ObraNaAgua, s: number, fora: number): { readonly x: number; readonly y: number; readonly rumo: number } => {
    const [a, b] = [medida.em(Math.max(0, s - 0.6)), medida.em(Math.min(medida.total, s + 0.6))]
    const rumo = Math.atan2(b[1] - a[1], b[0] - a[0])
    const [x, y] = medida.em(s)
    return { x: x - Math.sin(rumo) * fora, y: y + Math.cos(rumo) * fora, rumo }
  }
  /** Uma fila de barcos encostados num lado da obra. Não coube o sorteado, tenta os menores: cais com vão vazio parece porto morto. */
  const fila = (obra: ObraNaAgua, lado: number, nomes: readonly BarcoDoPorto[], q: (k: number) => number, folga: number): void => {
    const { total } = obra.medida
    let s = 1.2
    for (let k = 0; s < total - 2; k += 1) {
      const primeiro = Math.floor(q(k) * nomes.length)
      const coube = [nomes[primeiro], nomes[(primeiro + 3) % nomes.length], 'pesqueiro' as const, 'veleiro' as const, 'bote' as const].find((nome) => { // as const: os três menores, pelo nome do tipo
        const [comp, boca] = BARCOS[nome]
        if (s + comp > total + 1) return false
        const { x, y, rumo } = naObra(obra, s + comp / 2, lado * (obra.largura / 2 + boca / 2 + 0.3))
        return amarrar(x, y, rumo + (q(k + 40) < 0.5 ? 0 : Math.PI), nome, obra)
      })
      s += coube === undefined ? 2.5 : BARCOS[coube][0] + 0.8 + q(k + 80) * folga
    }
  }
  /** O navio grande escolhe antes dos outros o primeiro vão do cais em que ele cabe. */
  const encostarONavio = (obra: ObraNaAgua): boolean => {
    const [comp, boca] = BARCOS.navio
    for (let s = comp / 2; s < obra.medida.total - comp / 2 + 0.5; s += 1.5) {
      const { x, y, rumo } = naObra(obra, s, (obra.rua.obra?.mar ?? 1) * (obra.largura / 2 + boca / 2 + 0.3))
      if (amarrar(x, y, rumo, 'navio', obra)) return true
    }
    return false
  }

  const doCais = obras.filter((o) => o.tipo === 'cais').sort((a, b) => b.medida.total - a.medida.total)
  if (enfeites.navio) doCais.some(encostarONavio)
  doCais.forEach((obra, n) => {
    const { total } = obra.medida
    const q = (k: number): number => sorte(obra.rua.chave, 101, k)
    const lado = obra.rua.obra?.mar ?? 1
    fila(obra, lado, NO_CAIS, q, 3)
    for (let s = 6 + q(200) * 4, k = 0; s < total - 4; s += 17 + q(210 + k) * 8, k += 1) {
      const { x, y, rumo } = naObra(obra, s, lado * 0.9)
      const v = viradaPara('guindaste', rumo + (lado > 0 ? Math.PI / 2 : -Math.PI / 2))
      if (livreDoMestre(x, y, 1)) por(v.peca, x, y, v.giro)
    }
    // A feira do peixe: uma fila de bancas do lado da cidade, só no cais maior.
    const [deFeira, ateFeira] = n === 0 && total > 24 ? [total * 0.55, total * 0.55 + 14] : [0, 0]
    for (let s = 1.5, k = 0; s < total - 1; s += 1.7 + q(300 + k) * 1.6, k += 1) {
      const feira = s > deFeira && s < ateFeira
      const { x, y } = naObra(obra, s, -lado * (feira ? 1.4 : 1.1 + q(340 + k) * 0.7))
      if (!livreDoMestre(x, y, 0.6)) continue
      if (feira) {
        por(FEIRA[k % FEIRA.length], x, y)
        const p = naObra(obra, s + 0.6, lado * 0.1)
        if (q(380 + k) < 0.7) por(q(420 + k) < 0.5 ? 'caixoteDePeixe' : 'barrilDePeixe', p.x, p.y)
        s += 1
      } else if (q(460 + k) < 0.62) por(CARGA[Math.floor(q(500 + k) * CARGA.length)], x, y, (q(540 + k) - 0.5) * 0.5, 0.95)
    }
  })
  for (const obra of obras) {
    const { total } = obra.medida
    if (obra.tipo === 'quebramar') {
      const [a, b] = [obra.medida.em(0.4), obra.medida.em(total - 0.4)]
      const [x, y] = aguaEm(campo, ...a) > aguaEm(campo, ...b) ? a : b
      if (livreDoMestre(x, y, 0.6)) por('farolete', x, y, 0, FAROLETE_DO_QUEBRAMAR)
      continue
    }
    // A rampa da balsa também é píer, mas ali quem encosta é a balsa.
    if (obra.tipo !== 'pier' || obra.rua.obra?.feitio !== 'pier' || total <= 7) continue
    const q = (k: number): number => sorte(obra.rua.chave, 103, k)
    for (const lado of [1, -1]) fila(obra, lado, NO_PIER, (k) => q(k + (lado + 1) * 300), 2)
    // O píer que dobra acaba num farolete: é ele que se vê do mar.
    if (viraNoMeio(obra.linha)) {
      const [px, py] = obra.medida.em(total - 1)
      if (livreDoMestre(px, py, 0.6)) por('farolete', px, py)
      continue
    }
    const { x, y } = naObra(obra, total - 1.4, 0.4)
    if (livreDoMestre(x, y, 0.5)) por(q(900) < 0.5 ? 'cordas' : 'barrilDePeixe', x, y)
  }
  // A balsa espera quem chega, na margem em que a travessia começa.
  for (const travessia of todas.filter(deAgua)) {
    const { total } = travessia.medida
    const nome: BarcoDoPorto = travessia.tipo === 'balsa' ? 'balsa' : total > LONGA_PARA_BOTE ? 'veleiro' : 'bote'
    const [comp, boca] = BARCOS[nome]
    if (total < comp + 1) continue
    const { x, y, rumo } = naObra(travessia, comp / 2 + 0.3, 0)
    if (aguaEm(campo, x, y) > boca / 2) amarrar(x, y, rumo, nome, obras.find((o) => o.rua === travessia.rua) ?? travessia)
  }
  aoLargo()
  naBeira()

  /** Barcos ancorados onde o mar é fundo. Pedindo mais que o de sempre, eles ficam mais perto um do outro. */
  function aoLargo(): void {
    if (campo === null) return
    const { barcos: quantos } = enfeites
    const aperto = Math.min(1, NO_MAR_DE_FABRICA / Math.max(1, quantos))
    const passo = aperto < 1 ? 9 : 13
    const lugares: (readonly [x: number, y: number, h: number])[] = []
    for (let j = 0; j * passo < altura; j += 1) for (let i = 0; i * passo < largura; i += 1) lugares.push([(i + 0.5) * passo, (j + 0.5) * passo, sorte(107, i, j)])
    const postos: Ponto[] = []
    for (const [x, y, h] of lugares.sort((a, b) => a[2] - b[2])) {
      if (postos.length >= quantos) break
      if (Math.min(aguaEm(campo, x, y), x, y, largura - x, altura - y) < 9 || postos.some((p) => comprimento(p[0] - x, p[1] - y) < LONGE_DO_OUTRO * aperto)) continue
      if (amarrar(x, y, h * 40, NO_LARGO[Math.floor(h * 997) % NO_LARGO.length], null)) postos.push([x, y])
    }
  }

  /** A vida da praia e do pé do penhasco: palmeiras, botes puxados na areia, redes e pedras. */
  function naBeira(): void {
    if (campo === null) return
    const { rochas } = enfeites
    const obrasPerto = new Blocos<{ readonly a: Ponto; readonly b: Ponto; readonly r: number }>()
    for (const r of cena.ruas) if (r.obra?.feitio !== undefined && !ehBeira(r.obra.feitio)) for (let i = 1; i < r.linha.length; i += 1) obrasPerto.por(caixaDosPontos([r.linha[i - 1], r.linha[i]], r.largura / 2 + 6), { a: r.linha[i - 1], b: r.linha[i], r: r.largura / 2 })
    const ruas = trechosDasRuas(cena.ruas)
    const casas = new Blocos<readonly Ponto[]>()
    for (const c of cena.casas) {
      const P = cantosDaCasa(c, 0.8)
      casas.por(caixaDosPontos(P), P)
    }
    const longe = (indice: Blocos<{ readonly a: Ponto; readonly b: Ponto; readonly r: number }>, x: number, y: number, folga: number): boolean =>
      indice.perto([x, y, x, y]).every(({ a, b, r }) => distanciaAoTrecho(x, y, ...a, ...b) > r + folga)
    const livre = (x: number, y: number, doPorto: number): boolean => longe(obrasPerto, x, y, doPorto) && longe(ruas, x, y, 0.9) && livreDoMestre(x, y, 0.8)
      && !casas.perto([x, y, x, y]).some((P) => dentroDoContorno(P, x, y)) && barcos.every((b) => b.pontos.every((v) => comprimento(v[0] - x, v[1] - y) > b.raio + 1.4))
    const passo = 2.4
    for (let j = 0; j * passo < altura; j += 1) {
      for (let i = 0; i * passo < largura; i += 1) {
        const x = (i + 0.5 + (sorte(124, i, j) - 0.5) * 0.9) * passo
        const y = (j + 0.5 + (sorte(125, i, j) - 0.5) * 0.9) * passo
        const d = aguaEm(campo, x, y)
        if (d < -LARGURA_DA_AREIA - 0.6 || d > 2.6) continue
        const h = sorte(123, i, j)
        const beira = beiraEm(campo, x, y)
        if (beira === CAIS || !livre(x, y, 2.5)) continue
        const [torto, medida] = [sorte(127, i, j), sorte(126, i, j)]
        if (beira === FALESIA) {
          if (d > 0.7 && h < 0.42 * (rochas / MEIO)) por(h < 0.13 ? 'rochedo' : h < 0.3 ? 'rochaDoMar0' : 'rochaDoMar1', x, y, (torto - 0.5) * 1.2, h < 0.13 ? 0.8 : mistura(0.8, 1.7, medida))
          continue
        }
        const mar = beira === PRAIA ? rumoDoMar(campo, x, y) : null
        if (mar === null) continue
        if (d < -2.2 && h < 0.3) por(h < 0.15 ? 'palmeira0' : 'palmeira1', x, y, 0, mistura(0.8, 1.15, medida))
        else if (cena.estilo !== undefined && d < -1 && d > -2.8 && h > 0.52 && h < 0.63) por(h < 0.575 ? 'sol1' : 'sol0', x, y, h * 40)
        else if (d < -1.1 && d > -2.6 && h > 0.3 && h < 0.36) {
          const v = viradaPara('bote', Math.atan2(mar[1], mar[0]) + (h - 0.33) * 12)
          por(v.peca, x, y, v.giro)
        } else if (d < -1.4 && h > 0.36 && h < 0.42) por('rede', x, y, (torto - 0.5) * 1.4)
        else if (d < -0.6 && h > 0.42 && h < 0.52) por('pedraDaPraia', x, y, torto * VOLTA, mistura(0.5, 1, medida))
        else if (d > 0.4 && h > 1 - 0.14 * rochas) por('rochaDoMar0', x, y, 0, 0.9)
      }
    }
    if (rochas <= MEIO) return
    // Pedras soltas mais ao largo, em grupos: o recife que o barco contorna.
    const doRecife = 4.2
    for (let j = 0; j * doRecife < altura; j += 1) {
      for (let i = 0; i * doRecife < largura; i += 1) {
        const h = sorte(129, i, j)
        if (sorte(128, Math.floor(i / 4), Math.floor(j / 4)) > (rochas - MEIO) * 1.5 || h > 0.6) continue
        const [x, y] = [(i + 0.5 + (h - 0.3)) * doRecife, (j + 0.5 + (sorte(130, i, j) - 0.5) * 0.9) * doRecife]
        const d = aguaEm(campo, x, y)
        if (d < 2.8 || d > 7 || !livre(x, y, 6)) continue
        por(h < 0.3 ? 'rochaDoMar0' : 'rochaDoMar1', x, y, (h - 0.3) * 3, mistura(0.8, 1.9, sorte(126, i, j)))
      }
    }
  }
}

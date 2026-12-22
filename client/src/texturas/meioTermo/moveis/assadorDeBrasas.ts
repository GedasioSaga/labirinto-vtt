/**
 * ASSADOR COMPRIDO DE BRASAS, COM ESPETO (22/12/2026, família "Balcão e fogo da taverna" do item 16 do goal): o cocho de
 * pedra cheio de brasa, no meio do salão, com o leitão assando no espeto de tora. É a luz mais forte da casa e o lugar em
 * volta do qual a taverna se senta. A `churrasqueira` é de encostar na parede, e o `fossoDeBrasas` tem grade de ferro.
 *
 * A 25% de zoom sobra uma barra laranja salpicada de preto numa moldura de pedra, com o bicho dourado atravessado no
 * meio. A barra acesa é o que se vê primeiro; o leitão, em segundo, porque é a única forma grande e lisa em cima do grão.
 *
 * A BRASA é um chão de torrões, e não uma mancha laranja: cada torrão tem a cor dele (preto, laranja ou amarelo, conforme
 * o calor do lugar), uma cara clara e uma escura e a película de cinza; entre os frios, a fresta acende. O calor vem em
 * manchas: aceso por igual, o leito lia como tapete.
 *
 * O LEITÃO visto do alto é a silhueta: a anca larga, o pescoço, as orelhas caídas e o focinho, com as patas de trás
 * esticadas e amarradas no espeto. Um pedaço de carne enrolado, no lugar dele, lia como casulo ou trouxa.
 *
 * Esticado, ele ganha brasa, pedra e fogo; o leitão fica do mesmo tamanho, no meio. As outras versões (espeto vazio, sem
 * espeto, de ferro, apagado) estão em `versoes/assadorDeBrasasVersoes.ts`. Dois lugares de material: `pedra` (a moldura)
 * e `madeira` (o espeto). A brasa, a chama, o ferro dos ganchos, a corda e o assado são de cor fixa.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, TOM_DA_CORDA, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { mancha, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { linguas, type Lingua } from './apoioDoFogoEVela'
import { blocoRustico, passo } from './fossoDeArena'
import { CARVAO, CINZA_FRIA } from './fogueiraApagada'

/** A medida de partida (px do protótipo): 3 x 1,1 casas. */
const PEGADA_DO_ASSADOR: Ponto = [168, 61.6]
/** Três décimos de casa de altura (px): a moldura. */
export const ALTURA_DA_BORDA = 16.8
/** A grossura da moldura de pedra (px). */
export const BORDA = 11
/** O escuro levantado: o carvão na sombra, quase sem cor. */
export const ESCURO_DO_CARVAO: Rgb = [0x48, 0x40, 0x3c]
export const FERRO_DO_GANCHO: MaterialDaPeca = { classe: 'metal', rgb: [0x5f, 0x60, 0x60] }
const FULIGEM: Rgb = [0x52, 0x48, 0x42]
/** O calor na pedra em volta e na carne por baixo. */
const CALOR: Rgb = [0xec, 0x9a, 0x54]

/** A medida do desenho: esticado, ele cresce de verdade; menor que a de partida, encolhe por igual. */
export function medidaDoAssador(c: ContextoDoMovel): Ponto {
  const k = Math.min(1, c.w / PEGADA_DO_ASSADOR[0], c.h / PEGADA_DO_ASSADOR[1])
  return [c.w / k, c.h / k]
}

// ---------- o leito de brasas ----------

export interface Leito {
  readonly caixa: Caixa
  /** O sorteio dos torrões e das manchas de calor. */
  readonly sem: number
  /** O calor do leito inteiro: 1 = o de partida, 0 = apagado. */
  readonly calor: number
  /** Quanto da película de cinza cobre os torrões (0 a 1). */
  readonly cinza: number
}

/** O lado médio de um torrão (px): uns 6 px na tela a 64 px por casa. */
const TORRAO = 5.2
/** A cor do torrão, do carvão frio ao miolo mais quente. */
const RAMPA_DO_CALOR: readonly (readonly [number, Rgb])[] = [[0, CARVAO], [0.3, [0x86, 0x42, 0x30]], [0.58, [0xdc, 0x72, 0x3c]], [0.8, [0xee, 0x9e, 0x50]], [1, [0xf3, 0xcb, 0x74]]]
/** O que cada torrão guarda na tabela: o meio (x, y), quanto está aceso, a cinza dele e para onde vira a cara clara. */
const CAMPOS = 6

function noCalor(k: number, s: Float32Array): void {
  let i = 1
  while (i < RAMPA_DO_CALOR.length - 1 && k > RAMPA_DO_CALOR[i][0]) i += 1
  const [de, corDe] = RAMPA_DO_CALOR[i - 1]
  const [ate, corAte] = RAMPA_DO_CALOR[i]
  const t = Math.max(0, Math.min(1, (k - de) / (ate - de)))
  for (let q = 0; q < 3; q += 1) s[q] = corDe[q] + (corAte[q] - corDe[q]) * t
}

/** O calor num ponto do leito, de 0 a perto de 1: em manchas compridas, mais fraco junto da moldura. */
function calorEm({ caixa: [x0, y0, x1, y1], sem, calor }: Leito, x: number, y: number): number {
  const daBeira = Math.min(x - x0, x1 - x, (y - y0) * 1.5, (y1 - y) * 1.5)
  const manchado = 0.64 + ruido(x * 0.045 + sem, y * 0.075) * 1.15 + ruido(x * 0.16, y * 0.16 + sem) * 0.4
  return calor * manchado * (0.42 + 0.58 * passo(-1, 11, daBeira))
}

/** A textura do leito: o torrão mais perto dá a cor, e a distância ao segundo mais perto dá a fresta. */
function texDoLeito(q: Leito, luz: Ponto): Textura {
  const [x0, y0, x1, y1] = q.caixa
  const nx = Math.ceil((x1 - x0) / TORRAO) + 4
  const ny = Math.ceil((y1 - y0) / TORRAO) + 4
  const torroes = new Float32Array(nx * ny * CAMPOS)
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const o = (j * nx + i) * CAMPOS
      const x = x0 + (i - 1.5 + (hash(i, j, q.sem) - 0.5) * 0.9) * TORRAO
      const y = y0 + (j - 1.5 + (hash(i, j, q.sem + 1) - 0.5) * 0.9) * TORRAO
      const volta = hash(i, j, q.sem + 2) * Math.PI * 2
      torroes[o] = x
      torroes[o + 1] = y
      torroes[o + 2] = passo(0.44, 1.12, calorEm(q, x, y) + (hash(i, j, q.sem + 3) - 0.5) * 0.74)
      torroes[o + 3] = hash(i, j, q.sem + 4) < q.cinza ? 0.24 + 0.38 * hash(i, j, q.sem + 5) : 0
      torroes[o + 4] = Math.cos(volta)
      torroes[o + 5] = Math.sin(volta)
    }
  }
  const [lx, ly] = luz
  return (_u, _v, x, y, _p, s) => {
    const i0 = Math.floor((x - x0) / TORRAO + 1.5)
    const j0 = Math.floor((y - y0) / TORRAO + 1.5)
    let d1 = Infinity
    let d2 = Infinity
    let meu = 0
    for (let j = Math.max(0, j0 - 1); j <= Math.min(ny - 1, j0 + 1); j += 1) {
      for (let i = Math.max(0, i0 - 1); i <= Math.min(nx - 1, i0 + 1); i += 1) {
        const o = (j * nx + i) * CAMPOS
        const dx = x - torroes[o]
        const dy = y - torroes[o + 1]
        const d = dx * dx + dy * dy
        if (d < d1) {
          d2 = d1
          d1 = d
          meu = o
        } else if (d < d2) d2 = d
      }
    }
    const fresta = Math.sqrt(d2) - Math.sqrt(d1)
    const aceso = torroes[meu + 2]
    const [nxf, nyf] = [torroes[meu + 4], torroes[meu + 5]]
    // Duas caras por torrão: uma virada para a luz, outra de costas. É o que faz carvão, e não bolinha.
    const cara = passo(-0.5, 0.5, (x - torroes[meu]) * nxf + (y - torroes[meu + 1]) * nyf)
    const virada = (nxf * lx + nyf * ly) * (cara * 2 - 1)
    const quente = calorEm(q, x, y)
    const borda = passo(1.5, 0.2, fresta)
    if (aceso < 0.2) {
      noCalor(aceso, s)
      s[3] += 0.3 * virada - 0.3 * borda
      tingir(s, CINZA_FRIA, torroes[meu + 3] * passo(-0.1, 0.24, ruido(x * 0.6 + q.sem, y * 0.6) + 0.12 * virada) * (1 - borda))
      // Entre os frios, a fresta deixa ver o fogo de baixo.
      const brilho = borda * passo(0.3, 0.72, quente)
      if (brilho <= 0.02) return
      const [r, g, b] = [s[0], s[1], s[2]]
      noCalor(0.3 + 0.5 * quente, s)
      s[0] = r + (s[0] - r) * brilho
      s[1] = g + (s[1] - g) * brilho
      s[2] = b + (s[2] - b) * brilho
      s[4] = brilho
      return
    }
    // O torrão aceso: o miolo claro, a beira mais funda, e um véu de cinza num ou noutro.
    noCalor(Math.max(0.16, aceso + 0.12 * virada - 0.4 * borda + ruido(x * 0.7, y * 0.7 + q.sem) * 0.24), s)
    tingir(s, CINZA_FRIA, torroes[meu + 3] * 0.6 * passo(0.02, 0.28, ruido(x * 0.6 + q.sem, y * 0.6)))
    s[4] = 0.3 + 0.7 * passo(0.2, 0.5, aceso)
  }
}

/** O leito inteiro. Vai antes da moldura: a pedra cobre a beira dele. */
export function leitoDeBrasas(c: ContextoDoMovel, cena: Cena, q: Leito): void {
  const [x0, y0, x1, y1] = q.caixa
  cena.partes.push(c.peca(caixa(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 1), liso(CARVAO), { tabua: 0, bisel: 0, contorno: 0, textura: texDoLeito(q, luzNaCoisa(c.giro, 0)), semente: q.sem }))
}

/** Uma fogueirinha do leito: onde (fração do comprimento, de -1 a 1, e do través) e o tamanho dela. */
export type Fogo = readonly [number, number, number]

/** As três línguas de cada fogueirinha: o desvio, a altura, a meia largura (px) e para onde a ponta pende. */
const LINGUAS_DO_FOGO: readonly (readonly [number, number, number, number, number])[] = [[-3.1, 0.6, 6.8, 2.3, -0.7], [0.4, 0, 11.4, 3.1, 0.5], [3.7, 1, 7.6, 2.4, 0.6]]

/** A chama baixa, aqui e ali: cada fogo é diferente do vizinho, e as pontas sobem na tela em qualquer giro. */
export function chamasBaixas(c: ContextoDoMovel, cena: Cena, [x0, y0, x1, y1]: Caixa, fogos: readonly Fogo[], sem: number): void {
  const [mx, my, hx, hy] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2]
  const lista = fogos.flatMap(([ao, de, k], i) => LINGUAS_DO_FOGO
    .filter((_, j) => j !== Math.floor(hash(i, 1, sem) * 4))
    .map(([dx, dy, alta, larga, torta], j): Lingua => ({
      x: mx + ao * hx + dx * k,
      y: my + de * hy + dy * k,
      alta: alta * k * (0.84 + 0.36 * hash(i, 10 + j, sem)),
      larga: larga * k,
      torta: torta * (hash(i, 2, sem) < 0.5 ? 1 : -1),
      semMiolo: alta * k < 9 ? true : undefined,
    })))
  linguas(c, cena, lista, sem)
}

/** Os fogos de um leito deste comprimento: um a cada casa e pouco, fora de fila. */
export function fogosDoLeito([x0, , x1]: Caixa, cada: number, sem: number): Fogo[] {
  const n = Math.max(2, Math.round((x1 - x0) / cada))
  return Array.from({ length: n }, (_, i): Fogo => [
    ((i + 0.5 + (hash(i, 1, sem) - 0.5) * 0.7) / n) * 1.88 - 0.94,
    0.12 + (hash(i, 2, sem) - 0.5) * 1.1,
    0.74 + 0.46 * hash(i, 3, sem),
  ])
}

// ---------- a moldura de pedra ----------

/** As pedras de uma fiada, em comprimentos desiguais: onde cada uma começa e acaba. */
function cortes(de: number, ate: number, media: number, sem: number): Ponto[] {
  const n = Math.max(1, Math.round((ate - de) / media))
  const pesos = Array.from({ length: n }, (_, i) => 0.62 + 0.86 * hash(i, 1, sem))
  const soma = pesos.reduce((a, b) => a + b, 0)
  let x = de
  return pesos.map((p): Ponto => {
    const daqui = x
    x += (p / soma) * (ate - de)
    return [daqui, x]
  })
}

/** O comprimento médio de uma pedra da moldura (px): meia casa. */
const PEDRA_DA_BORDA = 25
/** A junta entre duas pedras (px). */
const JUNTA = 1.1

/** Uma pedra da moldura: aparelhada, de quina quebrada, com o tom e o calor dela. */
function pedraDaBorda(c: ContextoDoMovel, cena: Cena, [x0, y0, x1, y1]: Caixa, sem: number): void {
  const rocha = c.m.pedra
  const quente = hash(6, sem, 951) - 0.5
  const rgb: Rgb = [rocha.rgb[0] * (1 + 0.09 * quente), rocha.rgb[1] * (1 + 0.02 * quente), rocha.rgb[2] * (1 - 0.09 * quente)]
  const j = JUNTA / 2
  // Nenhum lado sai de régua: cada quina anda um nada para dentro.
  const t = (k: number): number => 0.9 * hash(k, sem, 952)
  const forma = blocoRustico([[x0 + j + t(1), y0 + j + t(2)], [x1 - j - t(3), y0 + j + t(4)], [x1 - j - t(5), y1 - j - t(6)], [x0 + j + t(7), y1 - j - t(8)]], sem, 1.4, 3.4)
  cena.partes.push(c.peca(forma, { ...rocha, rgb }, {
    eixo: x1 - x0 > y1 - y0 ? 0 : Math.PI / 2,
    bisel: 2.3,
    contorno: 0.14,
    tom: 0.88 + 0.2 * hash(7, sem, 951),
    semente: sem,
    projeta: { dist: 3, forca: 0.36, suave: 1.6 },
  }))
}

/** A moldura inteira: o leito de argamassa, a sombra no chão e as pedras das quatro fiadas, em cata-vento. */
export function molduraDePedra(c: ContextoDoMovel, cena: Cena, [hx, hy]: Ponto, sem: number): void {
  const fora = caixa(-hx, -hy, hx, hy, 3)
  const vao = caixa(-hx + BORDA, -hy + BORDA, hx - BORDA, hy - BORDA, 1)
  cena.sombras.push(contato(fora, 0.36), { forma: fora, z: ALTURA_DA_BORDA })
  cena.partes.push(c.peca(menos(caixa(-hx + 0.7, -hy + 0.7, hx - 0.7, hy - 0.7, 3), vao), liso(c.m.pedra.rgb), { tabua: 0, bisel: 0, contorno: 0, tom: 0.6, semente: sem, projeta: { dist: 4.6, forca: 0.4, suave: 2.6 } }))
  let n = 1
  const por = (b: Caixa): void => {
    pedraDaBorda(c, cena, b, sem + n)
    n += 1
  }
  for (const [a, b] of cortes(-hx, hx - BORDA, PEDRA_DA_BORDA, sem + 1)) por([a, -hy, b, -hy + BORDA])
  for (const [a, b] of cortes(-hy, hy - BORDA, PEDRA_DA_BORDA, sem + 2)) por([hx - BORDA, a, hx, b])
  for (const [a, b] of cortes(-hx + BORDA, hx, PEDRA_DA_BORDA, sem + 3)) por([a, hy - BORDA, b, hy])
  for (const [a, b] of cortes(-hy + BORDA, hy, PEDRA_DA_BORDA, sem + 4)) por([-hx, a, -hx + BORDA, b])
}

/** O anel em volta do vão, com `longe` px, e a distância (0 a 1) do vão até o ponto. */
function emVoltaDoVao([x0, y0, x1, y1]: Caixa, longe: number): { forma: Forma; fora: (x: number, y: number) => number } {
  return {
    forma: menos(caixa(x0 - longe, y0 - longe, x1 + longe, y1 + longe, longe * 0.7), caixa(x0, y0, x1, y1)),
    fora: (x, y) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(y0 - y, y - y1, 0)) / longe,
  }
}

/** A fuligem que pegou na quina de dentro da moldura, desfiada. */
export function fuligemNaBorda(c: ContextoDoMovel, cena: Cena, vao: Caixa, longe: number, forca: number, sem: number): void {
  const { forma, fora } = emVoltaDoVao(vao, longe)
  const textura: Textura = (_u, _v, x, y, _p, s) => { s[5] = forca * Math.max(0, 1 - fora(x, y) + ruido(x * 0.2 + sem, y * 0.2) * 0.7) ** 1.4 }
  cena.partes.push(c.peca(forma, liso(FULIGEM), { bisel: 0, contorno: 0, textura, semente: sem }))
}

/** O calor batendo na quina de dentro da moldura: laranja rente ao vão, some em poucos px. */
export function calorNaBorda(c: ContextoDoMovel, cena: Cena, vao: Caixa, longe: number, forca: number, sem: number): void {
  const { forma, fora } = emVoltaDoVao(vao, longe)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    s[4] = 1
    s[5] = forca * Math.max(0, 1 - fora(x, y)) ** 1.7 * (0.86 + ruido(x * 0.12 + sem, y * 0.12) * 0.6)
  }
  cena.partes.push(c.peca(forma, liso(CALOR), { bisel: 0, contorno: 0, textura, semente: sem }))
}

/** O assador de pedra sem o que vai por cima: o leito, a moldura, a fuligem e o calor. Devolve o vão. */
export function cochoDePedra(c: ContextoDoMovel, cena: Cena, [W, H]: Ponto, calor: number, cinza: number, sem: number): Caixa {
  const [hx, hy] = [W / 2 - 0.4, H / 2 - 2.6]
  const vao: Caixa = [-hx + BORDA, -hy + BORDA, hx - BORDA, hy - BORDA]
  leitoDeBrasas(c, cena, { caixa: vao, sem, calor, cinza })
  molduraDePedra(c, cena, [hx, hy], sem + 100)
  fuligemNaBorda(c, cena, vao, 6.5, calor > 0 ? 0.5 : 0.66, sem + 200)
  if (calor > 0) calorNaBorda(c, cena, vao, 8.5, 0.72, sem + 201)
  return vao
}

// ---------- o espeto ----------

const CORDA: MaterialDaPeca = { classe: 'corda', rgb: misturar(TOM_DA_CORDA, [0xb4, 0x9c, 0x6d], 0.5) }

export interface Espeto extends Lugar {
  /** Meio comprimento (px). */
  readonly meio: number
  /** Até onde, do meio para fora, o fogo queimou a madeira (px); 0 = nova. */
  readonly queimado: number
  readonly sem: number
}

const MEIA_DO_ESPETO = 3

/** A tora do espeto: roliça, um nada torta, com o corte claro nas pontas e o miolo tostado. `alto`: a altura dela sobre a brasa (px). */
export function espetoDeTora(c: ContextoDoMovel, cena: Cena, q: Espeto, alto: number): void {
  const { meio, queimado, sem } = q
  const por = porNoLugar(c, cena, q)
  const PASSOS = 9
  const lado = (sinal: 1 | -1): Ponto[] => Array.from({ length: PASSOS + 1 }, (_, i): Ponto => [-meio + (2 * meio * i) / PASSOS, sinal * (MEIA_DO_ESPETO + (hash(i, sinal + 2, sem) - 0.5) * 0.7) + (hash(i, 9, sem) - 0.5) * 0.6])
  const forma = poligono([...lado(-1), ...lado(1).reverse()])
  const madeira = c.m.madeira
  const luz = luzNaCoisa(c.giro, q.ang)
  const veio = texturaDaClasse(madeira.classe)
  const volume = noLugar(q, (ao, de, s) => {
    const t = Math.max(-1, Math.min(1, de / (MEIA_DO_ESPETO + 0.2)))
    s[3] += Math.max(-0.42, Math.min(0.14, claridade(luz, 0, inclinacaoDoRolo(t * 0.92) * 0.8)))
    if (queimado <= 0) return
    const k = passo(queimado + 9, queimado - 9, Math.abs(ao) + ruido(ao * 0.2 + sem, de * 0.4) * 9)
    tingir(s, CARVAO, 0.72 * k)
    tingir(s, CINZA_FRIA, 0.5 * k * passo(0.14, 0.36, ruido(ao * 0.4 + sem * 3, de * 0.9)))
  })
  // Sem sombra no chão: o cocho a esconde inteira, e na vista 3/4 ela viraria uma coluna de pé na brasa.
  por(forma, madeira, {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    tom: 1.04,
    semente: sem,
    projeta: { dist: alto * 0.34, forca: 0.42, suave: 1.6 },
    textura: (u, v, x, y, p, s, escala) => {
      veio?.(u, v, x, y, p, s, escala)
      volume(u, v, x, y, p, s, escala)
    },
  })
  for (const ponta of [-1, 1]) por(elipse(ponta * (meio - 0.2), 0, 1.3, MEIA_DO_ESPETO * 0.94), madeira, { tabua: 0, bisel: 0, contorno: 0.16, tom: 1.24, semente: sem + 1 })
}

/** O gancho de ferro que segura o espeto: a chapa atravessada por baixo (`baixo`) e as duas pontas que abraçam a tora. */
export function gancho(c: ContextoDoMovel, cena: Cena, x: number, y: number, parte: 'baixo' | 'pontas', sem: number): void {
  if (parte === 'baixo') {
    const chapa = uniao(caixa(x - 2, y - 8, x + 2, y + 8, 1.6), elipse(x, y, 3.8, 3.8))
    cena.partes.push(c.peca(chapa, FERRO_DO_GANCHO, { tabua: 0, bisel: 1, contorno: 0.24, metal: 0.16, semente: sem, projeta: { dist: 1.6, forca: 0.4, suave: 0.8 } }))
    return
  }
  for (const [i, lado] of [-1, 1].entries()) {
    const ponta = cadeia([[x - 0.4, y + lado * 6.4], [x, y + lado * 4.4], [x + 0.7, y + lado * 2.7]], 1.45)
    cena.partes.push(c.peca(ponta, FERRO_DO_GANCHO, { tabua: 0, bisel: 1.4, contorno: 0.24, metal: 0.3, tom: 1.2, semente: sem + 1 + i, projeta: { dist: 2, forca: 0.42, suave: 0.9 } }))
  }
}

/** A corda enrolada na tora, de `x0` a `x1`, com as duas pontas soltas. */
export function amarrado(c: ContextoDoMovel, cena: Cena, x0: number, x1: number, y: number, meia: number, sem: number): void {
  const voltas = Math.max(2, Math.round((x1 - x0) / 2.5))
  const passoDaVolta = (x1 - x0) / voltas
  const solta = cadeia([[x1 - 1, y + meia * 0.6], [x1 + 1.6, y + meia + 3.4], [x1 - 0.6, y + meia + 6.6], [x1 + 2, y + meia + 8.8]], 0.95)
  cena.partes.push(c.peca(solta, CORDA, { bisel: 0.9, contorno: 0.24, semente: sem, projeta: { dist: 1.4, forca: 0.36, suave: 0.8 } }))
  for (let i = 0; i < voltas; i += 1) {
    const x = x0 + (i + 0.5) * passoDaVolta
    const torta = 0.7 + 0.5 * (hash(i, 1, sem) - 0.5)
    cena.partes.push(c.peca(capsula(x - torta, y - meia, x + torta, y + meia, passoDaVolta * 0.52), CORDA, { eixo: Math.PI / 2, bisel: passoDaVolta * 0.46, contorno: 0.26, tom: 0.89 + 0.12 * hash(i, 2, sem), semente: sem + 1 + i, projeta: { dist: 0.9, forca: 0.34, suave: 0.6 } }))
  }
}

// ---------- o leitão ----------

const ASSADO: Rgb = [0xae, 0x73, 0x47]
const TOSTADO: Rgb = [0x72, 0x45, 0x2e]
const DOURADO: Rgb = [0xcf, 0x9d, 0x66]
/** O couro fino das orelhas e do focinho, mais claro que o lombo: é por eles que se vê que é um porco. */
const COURO_CLARO: Rgb = [0xc2, 0x87, 0x5c]

/** O corpo, da anca (-28) ao pescoço (16), e a cabeça, da nuca (9) ao focinho (32): ao longo e a meia largura (px). */
const CORPO: readonly Ponto[] = [[-28.6, 1.6], [-27.6, 6.4], [-24, 10.8], [-18.5, 12.8], [-12, 11.8], [-5, 10.8], [2, 11.6], [7, 12], [11.4, 10], [15.4, 7]]
const CABECA: readonly Ponto[] = [[9.6, 5.6], [12.4, 8.2], [16.6, 9], [20.6, 7.9], [23.8, 5.8], [27, 4.6], [30.4, 4.5], [32, 3.2]]
/** Até onde vão os talhos do lombo (px ao longo) e a distância entre eles. */
const TALHOS = { de: -20, ate: 5, cada: 8.4 } as const

/** A meia largura da silhueta no ponto `ao` do perfil. */
function larguraEm(perfil: readonly Ponto[], ao: number): number {
  let i = 1
  while (i < perfil.length - 1 && ao > perfil[i][0]) i += 1
  const [x0, m0] = perfil[i - 1]
  const [x1, m1] = perfil[i]
  return Math.max(0.6, m0 + (m1 - m0) * Math.max(0, Math.min(1, (ao - x0) / (x1 - x0))))
}

const espelhada = (perfil: readonly Ponto[]): Ponto[] => [...perfil, ...[...perfil].reverse().map(([ao, de]): Ponto => [ao, -de])]

/** A pele assada: roliça, dourada do lado da luz, tostada em manchas, com o fogo refletido por baixo. */
function texDaPele(c: ContextoDoMovel, lugar: Lugar, perfil: readonly Ponto[], talhos: boolean, sem: number): Textura {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  return noLugar(lugar, (ao, de, s, escala) => {
    const q = Math.max(-1, Math.min(1, de / larguraEm(perfil, ao)))
    const queimou = ruido(ao * 0.12 + sem, de * 0.15)
    s[3] += Math.max(-0.42, Math.min(0.07, claridade(luz, 0, inclinacaoDoRolo(q * 0.93)))) + ruido(ao * 0.5, de * 0.5 + sem) * 0.07
    tingir(s, TOSTADO, 0.55 * passo(0.06, 0.36, queimou + 0.18 * Math.abs(q)))
    // O lustro da gordura: uma faixa partida ao longo do lombo, do lado da luz.
    const crista = Math.abs(q - (luz[1] < 0 ? -0.36 : 0.36))
    tingir(s, DOURADO, 0.8 * passo(0.32, 0.04, crista) * passo(-0.22, 0.12, ruido(ao * 0.17 + sem * 2, de * 0.3)))
    if (talhos && ao > TALHOS.de && ao < TALHOS.ate && Math.abs(q) < 0.76) {
      // Os talhos em xadrez no couro: abertos no fogo, escuros no fundo e claros na beira.
      const some = passo(0.76, 0.56, Math.abs(q)) * passo(TALHOS.de, TALHOS.de + 3, ao) * passo(TALHOS.ate, TALHOS.ate - 3, ao)
      for (const cruza of [1, -1]) {
        const t = (ao + cruza * de * 0.9 + 60) / TALHOS.cada
        const d = (t - Math.round(t)) * TALHOS.cada * 0.74
        s[3] -= 0.27 * some * traco(d, 0.42, escala)
        s[3] += 0.05 * some * traco(d - 1, 0.42, escala)
      }
    }
    // O fogo de baixo pega na beira inteira.
    const beira = passo(0.82, 1, Math.abs(q))
    tingir(s, CALOR, 0.45 * beira)
    s[4] = 0.5 * beira
  })
}

/** A orelha: a folha caída para fora, larga na raiz, com a dobra escura no meio. */
const ORELHA: readonly Ponto[] = [[20.6, 4], [22.4, 8], [20.2, 12.2], [14.6, 16], [11.6, 13.4], [12.6, 8.6], [15.6, 5]]
const DOBRA_DA_ORELHA: readonly Ponto[] = [[18.8, 6.4], [19.4, 9], [15.2, 13.2], [14, 11.4], [15.2, 8.2]]

/** O leitão no espeto, de cabeça para +x: as patas esticadas, o corpo, a cabeça com as orelhas caídas e o rabinho. */
function leitaoAssado(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const pele = liso(ASSADO)
  const couro = liso(COURO_CLARO)
  const naBrasa = { dist: 5.4, forca: 0.42, suave: 2.2 } as const
  const membro = (pontos: readonly Ponto[], r: number, k: number): void => {
    por(cadeia(pontos, r), pele, { tabua: 0, bisel: r * 0.94, contorno: 0.2, tom: 0.95, semente: sem + k, projeta: naBrasa })
  }
  const casco = (x: number, y: number, ang: number, k: number): void => {
    por(elipseGirada(x, y, 2.3, 1.9, ang), liso(TOSTADO), { tabua: 0, bisel: 1, contorno: 0.2, tom: 0.86, semente: sem + k })
  }
  for (const [i, lado] of [-1, 1].entries()) {
    // As de trás vão para a tora, onde a corda as prende; as da frente se dobram ao lado da cabeça.
    membro([[-20, 8.2 * lado], [-30, 6.6 * lado], [-37, 4.2 * lado]], 3, 1 + i)
    casco(-39.6, 3.6 * lado, -0.3 * lado, 3 + i)
    membro([[3, 9.6 * lado], [9.6, 14 * lado], [4.4, 15.2 * lado]], 2.7, 5 + i)
    casco(2, 15.4 * lado, 0.2 * lado, 7 + i)
  }
  // O rabinho, enrolado.
  por(cadeia([[-27.4, 1.8], [-30.2, 3], [-31.8, 1.2], [-30.2, 0]], 0.95), couro, { tabua: 0, bisel: 0.8, contorno: 0.22, tom: 1.02, semente: sem + 9, projeta: { dist: 1, forca: 0.34, suave: 0.6 } })
  const corpo = mancha(espelhada(CORPO))
  por(corpo, pele, { tabua: 0, bisel: 0, contorno: 0.13, textura: texDaPele(c, lugar, CORPO, true, sem), semente: sem + 10, projeta: naBrasa })
  por(mancha(espelhada(CABECA)), pele, { tabua: 0, bisel: 0, contorno: 0.13, tom: 1.05, textura: texDaPele(c, lugar, CABECA, false, sem + 1), semente: sem + 11, projeta: { dist: 2, forca: 0.4, suave: 1.3 } })
  // O focinho chato, com as duas ventas, em cima da tora que sai da boca.
  por(elipse(31.6, 0, 2.3, 4.6), couro, { tabua: 0, bisel: 1, contorno: 0.18, tom: 1.04, semente: sem + 12, projeta: { dist: 1.6, forca: 0.36, suave: 0.8 } })
  for (const [i, lado] of [-1, 1].entries()) {
    por(elipse(32.1, 1.8 * lado, 0.72, 0.92), liso(TOSTADO), { bisel: 0, contorno: 0, tom: 0.76, semente: sem + 13 + i })
    por(capsula(23, 4 * lado, 24.8, 3.4 * lado, 0.55), liso(TOSTADO), { bisel: 0, contorno: 0, tom: 0.74, semente: sem + 15 + i })
    por(mancha(ORELHA.map(([ao, de]): Ponto => [ao, de * lado])), couro, { tabua: 0, bisel: 1.2, contorno: 0.2, semente: sem + 17 + i, projeta: { dist: 2.2, forca: 0.42, suave: 1.1 } })
    por(mancha(DOBRA_DA_ORELHA.map(([ao, de]): Ponto => [ao, de * lado])), liso(TOSTADO), { bisel: 0, contorno: 0, alfa: 0.6, suave: 1.1, semente: sem + 19 + i })
  }
}

// ---------- a de partida ----------

/** Onde a tora do espeto passa, um nada acima do meio do vão (px), e o quanto ela é torta. */
export const EIXO_DO_ESPETO = { y: -1.4, torto: 0.008 } as const

export const montarAssadorDeBrasas: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CARVAO
  const medida = medidaDoAssador(c)
  noTamanho(c, cena, medida, (alvo) => {
    const vao = cochoDePedra(c, alvo, medida, 1, 0.5, 11100)
    chamasBaixas(c, alvo, vao, fogosDoLeito(vao, 24, 11120), 11130)
    const { y, torto } = EIXO_DO_ESPETO
    const meio = medida[0] / 2 - 1.4
    const pe = medida[0] / 2 - BORDA / 2
    for (const [i, x] of [-pe, pe].entries()) gancho(c, alvo, x, y, 'baixo', 11140 + i * 5)
    espetoDeTora(c, alvo, { x: 0, y, ang: torto, meio, queimado: 46, sem: 11150 }, 11)
    for (const [i, x] of [-pe, pe].entries()) gancho(c, alvo, x, y, 'pontas', 11140 + i * 5)
    amarrado(c, alvo, -pe + 5, -pe + 15, y - 0.4, MEIA_DO_ESPETO + 0.5, 11160)
    leitaoAssado(c, alvo, { x: 3, y, ang: torto }, 11170)
    amarrado(c, alvo, -34.6, -29.6, y - 0.2, 6, 11200)
  })
}

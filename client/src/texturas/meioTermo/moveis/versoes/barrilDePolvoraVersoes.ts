/**
 * As outras versões do BARRIL DE PÓLVORA (a de partida, o barril fechado, está em `barrilDePolvora.ts`). As quatro cabem
 * na mesma pegada e guardam o par que diz "perigo": o vermelho da tampa dentro do aro claro.
 *
 * O TRIO são três barriletes encostados, um de cada tamanho e virado para um lado: três iguais liam como roda dentada. O
 * TOMBADO tem a boca virada para fora da luz e o pó aberto em leque; a tampa caiu ao lado. O ACESO é o fechado com o
 * pavio queimando: a fagulha é a única coisa quente da família, e se acha do outro lado do mapa. O ABERTO mostra o pó
 * até a boca, em monte e com a concha espetada: raso e liso, ele lia como barril vazio.
 *
 * O ESTOURADO (29/12/2026, a mina do dono) é a marca que ele deixa: a mesma da dinamite, com as aduelas partidas no lugar do papel.
 * Pegada de 1,6 x 1,6 casa. Quem troca o barril por ele é o "Ao acionar" do detonador.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { capsula, caixa, dentroDe, elipse, menos, poligono, type Ponto } from '../formas'
import { contato, ruido, type Cena } from '../motor'
import { levada, mancha, porNoLugar, sombraNoChao, type Lugar, type Por } from '../apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { semEstourar } from '../apoioDosFardosSacosEVasos'
import { crescida, ESCURO_DA_POLVORA, POLVORA, porPo, preso } from '../apoioDaPolvoraCaixaEMochila'
import { ALTURA_DO_BARRIL, barrilEmPe, pavio, PEGADA_DO_BARRIL, RAIO_DO_BARRIL, raioDaTampa, tampaPintada, type BarrilEmPe } from '../barrilDePolvora'
import { naPegada as naMedida } from '../apoioDaCasaEDoHospital'
import { porEstouro } from '../dinamite'
import { quartosDoGiro } from '../pipaDeitada'
import type { VersoesDesenhadas } from '.'

const NO_CHAO: Lugar = { x: 0, y: 0, ang: 0 }

function naPegada(c: ContextoDoMovel, cena: Cena, desenhar: (alvo: Cena) => void): void {
  noTamanho(c, cena, PEGADA_DO_BARRIL, (alvo) => {
    alvo.corDoPiso = ESCURO_DA_POLVORA
    desenhar(alvo)
  })
}

// ---------- o trio ----------

/** Os três barriletes, do que fica por baixo na sombra para o que fica por cima dela: o meio, o giro e o raio (px). */
const TRIO: readonly (readonly [number, number, number, number])[] = [[-4.2, 10.4, 0.7, 9.1], [10.3, -5.2, -0.9, 9.2], [-9.8, -9.7, 0.18, 9.7]]

function trio(c: ContextoDoMovel, cena: Cena): void {
  naPegada(c, cena, (alvo) => {
    const po = mancha([[6.4, 8.8], [10.4, 7.2], [14.6, 9.6], [15.2, 13.2], [11.8, 15.4], [7.6, 13.8]])
    alvo.sombras.push(contato(po, 0.22))
    porPo(c, porNoLugar(c, alvo, NO_CHAO), NO_CHAO, { forma: po, solto: 2.2, alto: 1.6, rampa: 3, sem: 41 })
    TRIO.forEach(([x, y, ang, raio], i) => {
      const q: BarrilEmPe = { x, y, ang, raio, topo: c.g * 0.34, sem: 720 + 9 * i }
      const por = barrilEmPe(c, alvo, q)
      tampaPintada(por, q, { raio: raioDaTampa(raio), sem: 720 + 9 * i }, c.m.pintura)
      if (i === 0) pavio(c, por, q, [[0.6, -1], [3.4, -2.8], [6.6, 0.4], [10.6, -0.6]], 0.7)
      if (i === 1) pavio(c, por, q, [[-0.4, 0.8], [-1.6, 3.6], [1.4, 6.8]], 0.7)
      if (i === 2) pavio(c, por, q, [[0.8, 0.6], [3.4, 2.6], [5.4, 0.2], [8.4, 1.6]], 0.7)
    })
  })
}

// ---------- o tombado ----------

/** Meio comprimento, a barriga e a boca do barril deitado (px), e as aduelas que se veem de cima. */
const DEITADO = { meio: 13, barriga: 10.7, boca: 8.9, aduelas: 7 } as const

/** O barril deitado ao longo de x, com a boca para +x: as aduelas pela volta do cilindro, os quatro aros e a boca aberta. */
function barrilDeitado(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): Por {
  const { meio, barriga, boca, aduelas } = DEITADO
  const por = porNoLugar(c, cena, lugar)
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const larga = (x: number): number => boca + (barriga - boca) * (1 - (x / meio) ** 2)
  const beira = Array.from({ length: 13 }, (_, i): Ponto => [-meio + (i / 12) * 2 * meio, larga(-meio + (i / 12) * 2 * meio)])
  const forma = poligono([...beira.map(([x, y]): Ponto => [x, -y]), ...[...beira].reverse()])
  sombraNoChao(cena, levada(forma, lugar), 19, true)
  /** A luz da volta do barril no ponto, para a madeira e para o aro. */
  const daVolta = (px: number, py: number): number => claridade(luz, (-px / meio) * 0.16, inclinacaoDoRolo((py / larga(px)) * 0.97) * 0.72)
  por(forma, c.m.madeira, {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    tom: 1.06,
    semente: sem,
    textura: noLugar(lugar, (px, py, s, escala) => {
      const volta = (Math.asin(preso(py / larga(px), -1, 1)) / Math.PI + 0.5) * aduelas
      const i = Math.floor(volta)
      const f = Math.min(volta - i, 1 - volta + i) * ((Math.PI * barriga) / aduelas)
      s[3] += daVolta(px, py) * 0.9 + (hash(i, sem, 991) - 0.5) * 0.16 + ruido(px * 0.07 + i * 9, py * 1.4) * 0.12 - 0.34 * traco(f, 0.42, escala)
    }),
  })
  for (const [x, m] of [[-meio + 1.7, 1.5], [-meio * 0.44, 1.1], [meio * 0.44, 1.1], [meio - 2.3, 2.1]]) {
    por(dentroDe(caixa(x - m, -barriga - 1, x + m, barriga + 1), crescida(forma, 0.3)), c.m.aros, {
      tabua: 0,
      bisel: 0.3,
      contorno: 0.2,
      metal: 0.04,
      semente: sem + 2,
      projeta: { dist: 0.7, forca: 0.34, suave: 0.5 },
      textura: noLugar(lugar, (px, py, s) => {
        s[3] += daVolta(px, py) + 0.03 + ruido(px * 0.3, py * 0.3 + sem) * 0.1
        semEstourar(s)
      }),
    })
  }
  // A boca, um nada virada para quem olha: sem ela o pó parecia sair de baixo do barril.
  por(elipse(meio - 0.3, 0, 2.3, boca - 0.2), c.m.aros, { tabua: 0, bisel: 0.7, contorno: 0.24, metal: 0.05, tom: 0.9, semente: sem + 3 })
  por(elipse(meio + 0.1, 0, 1.6, boca - 1.7), liso(POLVORA), { bisel: 0, contorno: 0.2, tom: 0.8, semente: sem + 4 })
  return por
}

function tombado(c: ContextoDoMovel, cena: Cena): void {
  naPegada(c, cena, (alvo) => {
    const lugar: Lugar = { x: 3.9, y: -4.2, ang: 2.42 }
    const noChao = porNoLugar(c, alvo, NO_CHAO)
    const leque = mancha([[-1.6, 1.6], [-6.4, -4.4], [-13.4, -4.6], [-16.6, 0.8], [-16.9, 7.6], [-14.8, 13.4], [-9.6, 17], [-2.2, 16.6], [3.4, 13], [4, 7.4]])
    const monte = mancha([[-0.4, 4], [-5.4, -1.6], [-9.6, 0.4], [-11.4, 5.4], [-8.4, 9.8], [-2.4, 9.8], [1.6, 7]])
    alvo.sombras.push(contato(monte, 0.3))
    porPo(c, noChao, NO_CHAO, { forma: leque, solto: 2.4, alto: 1.8, rampa: 5, sem: 51 })
    porPo(c, noChao, NO_CHAO, { forma: monte, solto: 1, alto: 4.4, rampa: 5.4, sem: 52 }, { projeta: { dist: 1.2, forca: 0.24, suave: 1.6 } })
    // A tampa caiu para o lado da sombra e ficou com pó por cima.
    const daTampa: Lugar = { x: 11.2, y: 11.4, ang: 0.5 }
    const disco = elipse(daTampa.x, daTampa.y, 7.9, 7.9)
    alvo.sombras.push(contato(disco, 0.36), { forma: disco, z: 3 })
    const naTampa = porNoLugar(c, alvo, daTampa)
    naTampa(elipse(0, 0, 7.9, 7.9), c.m.madeira, { tabua: 0, bisel: 0.8, contorno: 0.24, tom: 0.92, semente: 741 })
    tampaPintada(naTampa, daTampa, { raio: 7.3, sem: 742, solta: true }, c.m.pintura)
    porPo(c, noChao, NO_CHAO, { forma: mancha([[2.4, 11.6], [5, 9.4], [8.2, 11.4], [8.6, 15], [5.2, 17], [2, 15.4]]), solto: 1.8, alto: 1.2, rampa: 2.6, sem: 53 })
    barrilDeitado(c, alvo, lugar, 743)
  })
}

// ---------- o aceso ----------

/** A fagulha, de fora para dentro: o clarão, a chama e o miolo. */
const CLARAO: Rgb = [0xdc, 0x82, 0x4e]
const CHAMA: Rgb = [0xe2, 0x9c, 0x5e]
const MIOLO: Rgb = [0xee, 0xda, 0xa4]

/** O fogo do pavio: o clarão que tinge o que está em volta, as pontas da chama e as fagulhas que saltam. */
function fagulha(por: Por, lugar: Lugar, x: number, y: number, sem: number): void {
  const R = 11
  por(elipse(x, y, R, R), liso(CLARAO), {
    bisel: 0,
    contorno: 0,
    textura: noLugar(lugar, (px, py, s) => {
      const t = 1 - Math.hypot(px - x, py - y) / R
      s[4] = 1
      s[5] = t <= 0 ? 0 : 0.66 * t * t + 0.12 * t
    }),
  })
  const pontas = (raio: number, n: number, salto: number): Ponto[] =>
    Array.from({ length: n * 2 }, (_, i): Ponto => {
      const a = (i / (n * 2)) * Math.PI * 2 + sem
      const r = raio * (i % 2 === 0 ? 0.8 + 0.5 * hash(i, sem, salto) : 0.46)
      return [x + Math.cos(a) * r, y + Math.sin(a) * r]
    })
  const acesa = (cor: Rgb): { textura: ReturnType<typeof noLugar> } => ({ textura: noLugar(lugar, (_px, _py, s) => { tingir(s, cor, 1); s[4] = 1 }) })
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + hash(i, sem, 71) * 0.6
    const [de, l] = [4.6 + 3.6 * hash(i, sem, 72), 0.6 + 1.5 * hash(i, sem, 73)]
    por(capsula(x + Math.cos(a) * de, y + Math.sin(a) * de, x + Math.cos(a) * (de + l), y + Math.sin(a) * (de + l), 0.42), liso(CHAMA), { bisel: 0, contorno: 0, ...acesa(i % 3 === 0 ? MIOLO : CHAMA) })
  }
  por(poligono(pontas(4.6, 7, 74)), liso(CHAMA), { bisel: 0, contorno: 0, suave: 0.5, ...acesa(CHAMA) })
  por(poligono(pontas(2.7, 6, 75)), liso(MIOLO), { bisel: 0, contorno: 0, suave: 0.5, ...acesa(MIOLO) })
}

function aceso(c: ContextoDoMovel, cena: Cena): void {
  naPegada(c, cena, (alvo) => {
    const q: BarrilEmPe = { x: 0, y: 0, ang: 0.9, raio: RAIO_DO_BARRIL, topo: c.g * ALTURA_DO_BARRIL, sem: 760 }
    const por = barrilEmPe(c, alvo, q)
    tampaPintada(por, q, { raio: raioDaTampa(q.raio), sem: 760 }, c.m.pintura)
    const fio: Ponto[] = [[4.6, 3.4], [7, -0.6], [4.4, -5.6], [-1.6, -5.8], [-5.2, -1.6]]
    pavio(c, por, q, fio, 1)
    // A ponta que já queimou: preta, logo antes do fogo.
    por(capsula(-3.6, -3.8, -5.2, -1.6, 1.05), liso(ESCURO_DA_POLVORA), { bisel: 0.5, contorno: 0, suave: 0.6 })
    fagulha(por, q, -5.8, -0.6, 77)
  })
}

// ---------- o aberto ----------

function aberto(c: ContextoDoMovel, cena: Cena): void {
  naPegada(c, cena, (alvo) => {
    const raio = 15.4
    const q: BarrilEmPe = { x: -3.8, y: -3.9, ang: 0.3, raio, topo: c.g * ALTURA_DO_BARRIL, sem: 780 }
    // A tampa encostada no pé, do lado da sombra: é ela que guarda o vermelho desta versão.
    const daTampa: Lugar = { x: 8.5, y: 8.5, ang: -0.62 }
    const disco = elipse(daTampa.x, daTampa.y, 10.9, 10.9)
    alvo.sombras.push(contato(disco, 0.36), { forma: disco, z: 5 })
    const naTampa = porNoLugar(c, alvo, daTampa)
    naTampa(elipse(0, 0, 10.9, 10.9), c.m.madeira, { tabua: 0, bisel: 0.9, contorno: 0.24, tom: 0.92, semente: 781 })
    tampaPintada(naTampa, daTampa, { raio: 10.2, sem: 782, solta: true }, c.m.pintura)
    const por = barrilEmPe(c, alvo, q)
    const r = raio * 0.755
    const boca = elipse(0, 0, r, r)
    por(boca, liso(POLVORA), { bisel: 0, contorno: 0.3, tom: 0.7, semente: 783 })
    porPo(c, por, q, { forma: mancha([[-r * 0.9, -r * 0.3], [-r * 0.4, -r * 0.86], [r * 0.4, -r * 0.88], [r * 0.9, -r * 0.24], [r * 0.82, r * 0.5], [r * 0.2, r * 0.92], [-r * 0.6, r * 0.74]]), solto: 1.2, alto: 5.2, rampa: r * 0.86, sem: 61 })
    concha(c, alvo, { x: q.x - 2.4, y: q.y + 1.2, ang: -0.54 }, 784)
    // O que transbordou, por cima do aro.
    porPo(c, por, q, { forma: mancha([[-r * 0.5, r * 0.78], [-r * 0.98, r * 0.52], [-r * 1.16, r * 0.78], [-r * 0.9, r * 1.02], [-r * 0.6, r * 1.06]]), solto: 1.4, alto: 0.8, rampa: 1.6, sem: 62 })
  })
}

const MADEIRA_DA_CONCHA: Rgb = [0xb6, 0x92, 0x64]

/** Meio comprimento e meia largura da pá da concha, e o comprimento do cabo (px). */
const PA = { a: 5, b: 3.9, cabo: 10.6 } as const

/**
 * A concha de tirar pó, deitada ao longo de x com a boca para -x: a pá de meia-cana, aberta na frente e meio cheia, e o
 * cabo por cima do aro. Redonda e com o pó por igual dentro, ela lia como lupa.
 */
function concha(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const { a, b, cabo } = PA
  const veio = (tom: number): ReturnType<typeof noLugar> => noLugar(lugar, (px, py, s) => { s[3] += tom + ruido(px * 0.16 + sem, py * 1.5) * 0.16 })
  const madeira = liso(MADEIRA_DA_CONCHA)
  por(capsula(a - 0.6, 0, a + cabo, 0, 1.15), madeira, { tabua: 0, bisel: 0.9, contorno: 0.24, semente: sem, projeta: { dist: 1.9, forca: 0.44, suave: 0.8 }, textura: veio(0) })
  por(elipse(a + cabo, 0, 1.6, 1.5), madeira, { tabua: 0, bisel: 0.9, contorno: 0.24, semente: sem, projeta: { dist: 1.6, forca: 0.4, suave: 0.8 }, textura: veio(0.02) })
  const pa = poligono([[-a, -b * 0.86], [-a * 0.2, -b], [a * 0.66, -b * 0.92], [a, -b * 0.4], [a, b * 0.4], [a * 0.66, b * 0.92], [-a * 0.2, b], [-a, b * 0.86]])
  const vao = poligono([[-a - 1, -b * 0.62], [-a * 0.2, -b * 0.72], [a * 0.44, -b * 0.62], [a * 0.68, 0], [a * 0.44, b * 0.62], [-a * 0.2, b * 0.72], [-a - 1, b * 0.62]])
  por(pa, liso(misturar(MADEIRA_DA_CONCHA, POLVORA, 0.34)), { bisel: 0, contorno: 0.1, semente: sem + 1, recesso: { k: 1.2, forca: 0.4 }, projeta: { dist: 1.6, forca: 0.44, suave: 0.8 } })
  porPo(c, por, lugar, { forma: mancha([[-a * 0.5, -b * 0.5], [a * 0.2, -b * 0.52], [a * 0.46, 0], [a * 0.2, b * 0.5], [-a * 0.6, b * 0.46], [-a * 0.9, 0]]), solto: 0.7, alto: 1.8, rampa: 2, sem: 63 })
  por(menos(pa, vao), madeira, { tabua: 0, bisel: 0.6, contorno: 0.24, tom: 1.06, semente: sem + 2, textura: veio(0.04) })
}

const estourado = naMedida(1.6, 1.6, (o, _largura, _altura, c) => porEstouro(o, quartosDoGiro(c.giro), 43, c.m.madeira, 9))

export const versoesDoBarrilDePolvora: VersoesDesenhadas = { trio, tombado, aceso, aberto, estourado }

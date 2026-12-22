/**
 * As VERSÕES do casulo de teia (22/12/2026, item 16 do goal): a 1ª, do tamanho de gente, é o desenho de
 * `../casuloDeTeia.ts`. As três ocupam a mesma pegada.
 *
 * - TRIO: três presas pequenas (rato, morcego, gato), de meia casa cada, cada uma num rumo, na mesma teia.
 * - RASGADO: o casulo velho que se abriu. Pelo rasgo aparecem o crânio, de rosto para cima, e as costelas; um antebraço
 *   caiu para fora. Uns cordões ainda atravessam o buraco e a seda da beira virou aba.
 *
 * O osso é o marfim velho de `../cranio.ts`: quente contra a seda fria, e é essa diferença que o mostra a 25% de zoom.
 */
import { hash, type Rgb } from '../../../ruido'
import { pontaSolta, type FioDeTeia } from '../apoioDasTeias'
import { amarrar, casuloDeGente, naVoltaDoCordao, penugem, porCorpo, porTeiaEmVolta, rodaDoChao, tamanhoDaPeca, veuEmVolta, type Amarra, type Casulo, type CorpoDoCasulo, type Cordao } from '../casuloDeTeia'
import type { MontarMovel } from '../contexto'
import { cadeia, capsula, dentroDe, elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, ruido, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from '../motor'
import type { VersoesDesenhadas } from '.'

// ---------- o trio ----------

const PERFIL_DE_BICHO: readonly Ponto[] = [[0, 0.16], [0.07, 0.52], [0.2, 0.84], [0.38, 1], [0.56, 0.96], [0.74, 0.7], [0.9, 0.36], [1, 0.16]]

function cordoesDeBicho(semente: number): Cordao[] {
  const vira = semente % 2 === 0 ? 1 : -1
  return [
    ...Array.from({ length: 8 }, (_, i): Cordao => ({
      em: 0.09 + i * 0.117,
      inclina: vira * (i < 4 ? 0.36 : -0.4) + (hash(i, 1, semente) - 0.5) * 0.16,
      meia: 0.85 + 0.35 * hash(i, 2, semente),
    })),
    { em: 0.45, inclina: vira * -1.35, meia: 0.8 },
  ]
}

/** [x, y] do meio (frações da meia pegada), o rumo, o comprimento e a largura (frações da altura da pegada) e a curva. */
const BICHOS: readonly (readonly [number, number, number, number, number, number])[] = [
  [-0.56, 0.1, -0.5, 0.82, 0.21, -1.4],
  [0.08, -0.12, 1.28, 0.7, 0.19, 1.2],
  [0.6, 0.14, 0.34, 0.76, 0.185, 1.3],
]
/** As amarras de cada bicho: a altura no corpo, o flanco e o chão, em frações da meia pegada. */
const AMARRAS_DOS_BICHOS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[0.02, 0, -0.96, 0.78], [0.3, -1, -0.93, -0.3], [0.62, -1, -0.56, -0.9], [0.98, 0, -0.17, -0.82], [0.5, 1, -0.4, 0.92]],
  [[0.03, 0, 0.02, -0.95], [0.4, 1, -0.2, 0.3], [0.97, 0, 0.18, 0.95], [0.3, -1, 0.34, -0.74]],
  [[0.02, 0, 0.3, -0.3], [0.35, -1, 0.72, -0.8], [0.7, -1, 0.95, -0.22], [0.98, 0, 0.96, 0.7], [0.45, 1, 0.5, 0.94]],
]

const montarTrio: MontarMovel = (c, cena) => {
  const k = tamanhoDaPeca(c)
  const casulos = BICHOS.map(([x, y, rumo, longo, largo, curva], i): Casulo => ({
    x: x * c.hw, y: y * c.hh, rumo, longo: longo * c.h, largo: largo * c.h, curva: curva * k, perfil: PERFIL_DE_BICHO, cordoes: cordoesDeBicho(i + 4), k: k * 0.88, semente: 5 + i,
  }))
  const corpos = casulos.map((z) => porCorpo(c, cena, z))
  const amarras = AMARRAS_DOS_BICHOS.map((lista) => lista.map(([t, lado, x, y]): Amarra => ({ t, lado, chao: [x * c.hw, y * c.hh] })))
  const fios = corpos.flatMap((corpo, i) => [...amarras[i].flatMap((a, n) => amarrar(corpo, a, 2400 + i * 9 + n)), ...penugem(corpo, 2430 + i)])
  porTeiaEmVolta(c, cena, [...fios, ...rodaDoChao([0, 0], amarras.flat(), 2440)], veuEmVolta(c, corpos))
}

// ---------- o rasgado ----------

const OSSO: MaterialDaPeca = { classe: 'liso', rgb: [0xd8, 0xcb, 0xae] }
const MANCHA_DO_OSSO: Rgb = [0xa8, 0x93, 0x70]
/** O escuro de dentro do casulo e o das órbitas. */
const OCO: MaterialDaPeca = { classe: 'liso', rgb: [0x66, 0x60, 0x55] }
const ORBITA: MaterialDaPeca = { classe: 'liso', rgb: [0x4a, 0x40, 0x36] }
const ABA: MaterialDaPeca = { classe: 'liso', rgb: [0xd6, 0xda, 0xd3] }

const texturaDoOsso: Textura = (_u, _v, x, y, p, s) => {
  s[3] += ruido(x * 0.4 + p.su, y * 0.4 + p.sv) * 0.09
  const suja = Math.min(1, Math.max(0, (ruido(x * 0.16 + p.sv, y * 0.16 + p.su) - 0.04) / 0.24)) * 0.5
  for (let q = 0; q < 3; q += 1) s[q] += (MANCHA_DO_OSSO[q] - s[q]) * suja
}

/** A costela mergulha na seda: escurece para o flanco. */
function osso(corpo: CorpoDoCasulo): Textura {
  return (u, v, x, y, p, s, escala) => {
    texturaDoOsso(u, v, x, y, p, s, escala)
    const [a, b] = corpo.noCorpo(x, y)
    s[3] -= 0.42 * Math.min(1, Math.abs(b) / corpo.raio(a)) ** 2
  }
}

/** A seda da aba: uns fios finos, para não ler como papel. */
const texturaDaAba: Textura = (_u, _v, x, y, p, s, escala) => {
  s[3] += ruido(x * 0.3 + p.su, y * 0.3) * 0.08 + Math.cos((x * 0.7 + y) * 3.1 + p.sv) * 0.035 * Math.min(1, Math.max(0, escala - 1))
}

/** O rasgo, em [altura, través] do corpo: larga no rosto, aperta no pescoço e abre no peito. */
const RASGO: readonly Ponto[] = [
  [0.045, 0.1], [0.07, -0.5], [0.12, -0.74], [0.19, -0.62], [0.235, -0.4], [0.29, -0.62], [0.35, -0.56], [0.42, -0.72], [0.49, -0.5], [0.55, -0.56],
  [0.63, -0.12], [0.57, 0.1], [0.55, 0.42], [0.48, 0.5], [0.42, 0.74], [0.34, 0.56], [0.28, 0.66], [0.24, 0.42], [0.18, 0.72], [0.11, 0.66],
]
/** Os cordões que ainda atravessam o rasgo, por cima do osso. Com bisel cheio e contorno eles liam como cano. */
const CORDOES_INTEIROS: readonly Cordao[] = [
  { em: 0.235, inclina: 0.42, meia: 0.8 },
  { em: 0.27, inclina: 0.36, meia: 0.6 },
  { em: 0.45, inclina: 0.7, meia: 0.8 },
  { em: 0.56, inclina: -0.46, meia: 0.7 },
]
/** As abas: a base na beira do rasgo (dois índices) e a ponta, em [altura, través]. */
const ABAS: readonly (readonly [number, number, Ponto])[] = [[2, 4, [0.2, -1.02]], [6, 8, [0.4, -1.1]], [12, 14, [0.55, 0.98]], [15, 17, [0.27, 1.06]]]
const AMARRAS_DO_RASGADO: readonly (readonly [number, number, number, number])[] = [
  [0.02, 0, -0.97, 0.16], [0.09, -1, -0.88, -0.74], [0.27, -1, -0.5, -0.92], [0.17, 1, -0.78, 0.86], [0.5, -1, 0.14, -0.95],
  [0.72, 1, 0.62, 0.84], [0.66, -1, 0.44, -0.8], [0.88, 1, 0.84, 0.8], [0.88, -1, 0.84, -0.58], [0.99, 0, 0.98, 0.22],
]

const montarRasgado: MontarMovel = (c, cena) => {
  const k = tamanhoDaPeca(c)
  const z = casuloDeGente(c)
  const corpo = porCorpo(c, cena, z)
  const boca = poligono(RASGO.map(([t, q]) => corpo.ponto(t, q)))
  const p = (forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca): void => { cena.partes.push(c.peca(forma, mat, { contorno: 0.12, ...o })) }
  const noBuraco = (forma: Forma, o: OpcoesDaPeca): void => p(dentroDe(forma, boca), OSSO, { textura: texturaDoOsso, projeta: { dist: 1.3 * k, forca: 0.3, suave: 0.9 }, ...o })
  p(boca, OCO, { contorno: 0.3, bisel: 0, suave: 0.7, recesso: { k: 2.4 * k, forca: 0.34 }, semente: 11 })

  // O tronco: a espinha no fundo, as costelas em arco saindo do osso do peito e as duas clavículas.
  noBuraco(cadeia([0.24, 0.36, 0.5, 0.64].map((t) => corpo.ponto(t, 0.02)), 1.1 * k), { bisel: 0.9, luz: -0.3, semente: 12 })
  for (let i = 0; i < 5; i += 1) {
    for (const lado of [-1, 1]) {
      const arco = Array.from({ length: 8 }, (_, n) => {
        const q = 0.05 + 0.12 * n
        return corpo.ponto(0.345 + i * 0.047 + 0.3 * (q - 0.36) ** 2 - 0.03 + 0.012 * i * q, lado * q)
      })
      noBuraco(cadeia(arco, (0.86 - i * 0.05) * k), { bisel: 0.75 * k, luz: -0.05 - 0.03 * i, textura: osso(corpo), semente: 13 + i })
    }
  }
  noBuraco(cadeia([corpo.ponto(0.315, 0), corpo.ponto(0.385, 0.02), corpo.ponto(0.45, 0)], 1.35 * k), { bisel: 1 * k, luz: 0.04, semente: 19 })
  for (const lado of [-1, 1]) noBuraco(cadeia([corpo.ponto(0.31, lado * 0.06), corpo.ponto(0.29, lado * 0.36), corpo.ponto(0.305, lado * 0.72)], 0.85 * k), { bisel: 0.7 * k, luz: 0, semente: 20 })

  // O crânio, de rosto para cima, com a testa virada para a ponta do casulo.
  const rosto = (a: number, b: number): Ponto => {
    const [x, y] = corpo.ponto(0.128, 0.02)
    const [co, si] = [Math.cos(z.rumo + 0.16), Math.sin(z.rumo + 0.16)]
    return [x + (a * co - b * si) * k, y + (a * si + b * co) * k]
  }
  const em = (a: number, b: number, ra: number, rb: number): Forma => { const [x, y] = rosto(a, b); return elipseGirada(x, y, ra * k, rb * k, z.rumo + 0.16) }
  noBuraco(uniao(em(-0.9, 0, 5, 4.7), em(3.1, 0, 3.4, 2.9)), { bisel: 3 * k, luz: 0.06, semente: 21 })
  for (const lado of [-1, 1]) {
    p(em(0.7, lado * 1.95, 1.35, 1.5), ORBITA, { bisel: 0, contorno: 0, suave: 0.5, recesso: { k: 0.8, forca: 0.2 }, semente: 22 })
    p(em(4.9, lado * 0.8, 0.8, 0.34), ORBITA, { bisel: 0, contorno: 0, suave: 0.45, alfa: 0.8, semente: 23 })
  }
  p(poligono([rosto(2.1, 0), rosto(3.4, -0.75), rosto(3.2, 0), rosto(3.4, 0.75)]), ORBITA, { bisel: 0, contorno: 0, suave: 0.4, semente: 24 })
  p(em(4.9, 0, 0.8, 0.3), ORBITA, { bisel: 0, contorno: 0, suave: 0.45, alfa: 0.8, semente: 25 })

  // As abas de seda, viradas para fora, e os cordões que ainda seguram.
  for (const [n, [de, ate, ponta]] of ABAS.entries()) {
    const [a, b] = [corpo.ponto(...RASGO[de]), corpo.ponto(...RASGO[ate])]
    const bico = corpo.ponto(...ponta)
    const cheio: Ponto = [(a[0] + b[0]) / 2 + (bico[0] - (a[0] + b[0]) / 2) * 0.55, (a[1] + b[1]) / 2 + (bico[1] - (a[1] + b[1]) / 2) * 0.55]
    p(poligono([a, [a[0] + (cheio[0] - a[0]) * 0.7, a[1] + (cheio[1] - a[1]) * 0.8], bico, [b[0] + (cheio[0] - b[0]) * 0.7, b[1] + (cheio[1] - b[1]) * 0.8], b]), ABA, { bisel: 1.5 * k, luz: n < 2 ? 0.06 : -0.08, textura: texturaDaAba, projeta: { dist: 1.6 * k, forca: 0.3, suave: 1.2 }, semente: 30 + n })
  }
  for (const [n, cordao] of CORDOES_INTEIROS.entries()) p(cadeia(naVoltaDoCordao(corpo, z, cordao, -0.86, 0.86), cordao.meia * k), ABA, { bisel: 0.5 * k, contorno: 0.04, luz: 0.04, textura: texturaDaAba, projeta: { dist: 1.3 * k, forca: 0.26, suave: 1.1 }, semente: 40 + n })

  // O antebraço que caiu para fora: os dois ossos, o punho e os dedos abertos no chão.
  const cotovelo = corpo.ponto(0.5, 0.5)
  const punho: Ponto = [cotovelo[0] + 5.4 * k, cotovelo[1] + 10.4 * k]
  const braco = uniao(capsula(cotovelo[0] - 0.9 * k, cotovelo[1], punho[0] - 0.8 * k, punho[1], 0.75 * k), capsula(cotovelo[0] + 0.9 * k, cotovelo[1] - 0.3 * k, punho[0] + 0.7 * k, punho[1] - 0.4 * k, 0.75 * k))
  const dedos = [0.1, 0.5, 0.92, 1.34, 1.9].map((a, i) => cadeia([punho, [punho[0] + Math.cos(a) * 2.4 * k, punho[1] + Math.sin(a) * 2.2 * k], [punho[0] + Math.cos(a - 0.18) * (i === 4 ? 3.6 : 5) * k, punho[1] + Math.sin(a - 0.18) * (i === 4 ? 3.4 : 4.4) * k]], 0.46 * k))
  const mao = [...dedos, elipse(punho[0], punho[1], 1.25 * k, 1.1 * k)].reduce((a, b) => uniao(a, b))
  cena.sombras.push(contato(mao, 0.34))
  p(mao, OSSO, { bisel: 0.6 * k, textura: texturaDoOsso, semente: 50 })
  p(braco, OSSO, { bisel: 0.8 * k, textura: texturaDoOsso, projeta: { dist: 1.8 * k, forca: 0.34, suave: 1.3 }, semente: 51 })

  const amarras = AMARRAS_DO_RASGADO.map(([t, lado, x, y]): Amarra => ({ t, lado, chao: [x * c.hw, y * c.hh] }))
  // Na beira do rasgo a seda desfia: pontas soltas que se enrolam para dentro e para fora.
  const desfiado = RASGO.flatMap(([t, q], i): FioDeTeia[] => {
    if (i % 2 === 0) return []
    const de = corpo.ponto(t, q)
    return [{ pontos: pontaSolta(de, hash(i, 1, 2450) * Math.PI * 2, 3 + 2.6 * hash(i, 2, 2450), i % 4 === 1 ? 2.6 : -2.6, 6), meia: 0.34, forca: (u) => 0.76 - 0.3 * u }]
  })
  porTeiaEmVolta(c, cena, [...amarras.flatMap((a, i) => amarrar(corpo, a, 2300 + i)), ...rodaDoChao([0, 0], amarras, 2321), ...penugem(corpo, 2340), ...desfiado], veuEmVolta(c, [corpo]))
}

export const versoesDoCasuloDeTeia: VersoesDesenhadas = { trio: montarTrio, rasgado: montarRasgado }

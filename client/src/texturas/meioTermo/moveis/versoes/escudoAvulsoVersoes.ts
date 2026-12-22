/**
 * As VERSÕES do escudo largado (22/12/2026, item 16 do goal): a 1ª, o redondo de tábuas com a faixa, é o desenho de
 * `../escudoAvulso.ts`.
 *
 * - `gomos`: o redondo pintado em gomos de duas cores, gastos, com as tábuas aparecendo por baixo.
 * - `deCostas`: o de aço, largado de face para baixo: o bojo por dentro, a almofada e as duas alças de couro.
 * - `dePonta`: o de ponta, de campo pintado, borda clara, quina no meio e uma estrela de oito pontas.
 * - `quebrado`: um terço faltando, as tábuas lascadas, o aro torto e os cacos em volta.
 */
import type { Rgb } from '../../../ruido'
import { cadeia, caixa, dentroDe, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { QUARTO, type ContextoDoMovel } from '../contexto'
import { claridade, liso, noTamanho, tingir, traco } from '../apoioDosLivrosEPapeis'
import { ACO, cravo, ESCURO_DO_FERRO, type Coisa } from '../apoioDasMiudezasDeMesa'
import { contida, FERRUGEM, limitar, postaEm, type Onde } from '../apoioDasArmas'
import { ALTURA_DO_ESCUDO, bossa, CAL, cortesDoEscudo, escudoRedondo, gomos, LARGURA_DO_ARO, luzDoBojo, polido, TABUA_DO_ESCUDO, tinta, tintaQueResta, veioDaTabua } from '../apoioDosEscudos'
import { PEGADA_DO_ESCUDO, RAIO_DO_ESCUDO } from '../escudoAvulso'
import type { VersoesDesenhadas } from '.'

const COURO: MaterialDaPeca = liso([0x7e, 0x57, 0x3c])

// ---------- o de aço, de costas ----------

/** Uma alça de couro em pé (y ao comprido), que faz ponte de um rebite ao outro por cima da almofada. */
function alca({ por, luz, pintada }: Coisa, x: number, meia: number, alta: number, rebiteDela: MaterialDaPeca, sem: number): void {
  por(poligono([[x - meia, -alta], [x + meia, -alta], [x + meia * 0.84, 0], [x + meia, alta], [x - meia, alta], [x - meia * 0.84, 0]]), COURO, {
    bisel: 0.7,
    contorno: 0.26,
    semente: sem,
    projeta: { dist: 3, forca: 0.5, suave: 1.1 },
    textura: pintada((px, py, s, escala) => {
      // A ponte: sobe das pontas para o meio. O pesponto corre rente às duas beiras.
      s[3] += contida(claridade(luz, 0, (-0.8 * py) / alta) + 0.08 + ruido(px * 0.8, py * 0.5 + sem) * 0.14)
      const ponto = py / 1.5
      s[3] += 0.16 * traco(Math.abs(px - x) - meia + 0.85, 0.2, escala) * (ponto - Math.floor(ponto) < 0.62 ? 1 : 0)
    }),
  })
  for (const lado of [-1, 1]) cravo(por, x, lado * (alta - 1.5), 0.85, rebiteDela, sem + 1, 0.94)
}

function deCostas(q: Onde, pintura: MaterialDaPeca, metal: MaterialDaPeca): void {
  const R = RAIO_DO_ESCUDO
  const coisa = postaEm(q, { x: 0, y: 0, ang: -0.32 })
  const { por, sombra, luz, pintada } = coisa
  const claro = polido(metal, 138)
  sombra(elipse(0, 0, R, R), ALTURA_DO_ESCUDO + 1.5)
  // A beira virada para fora, e o fundo do prato: na sombra da beira do lado da luz, aceso do outro.
  por(elipse(0, 0, R, R), metal, { tabua: 0, bisel: 1.1, contorno: 0.26, metal: 0.08, tom: 1.08, semente: 9720 })
  const fundo = R - 1.9
  por(elipse(0, 0, fundo, fundo), ACO, {
    tabua: 0,
    bisel: 0,
    contorno: 0,
    metal: 0,
    tom: 0.86,
    semente: 9721,
    recesso: { k: 2.6, forca: 0.4 },
    textura: pintada((px, py, s, escala) => {
      const r = Math.hypot(px, py)
      s[3] += contida(luzDoBojo(luz, px, py, R, -0.8) + ruido(px * 0.34 + 4, py * 0.34) * 0.13 + ruido(px * 0.95, py * 0.95 + 5) * 0.06)
      // O degrau em que o ferreiro virou a chapa: a parede dele olha para dentro.
      s[3] += 0.12 * traco(r - fundo * 0.76, 0.34, escala) - 0.16 * traco(r - fundo * 0.76 - 0.8, 0.34, escala)
      tingir(s, FERRUGEM, 0.32 * limitar(ruido(px * 0.24 + 11, py * 0.24 + 3) * 3.4 - 0.8, 0, 1))
    }),
  })
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * Math.PI * 2
    cravo(por, Math.cos(a) * fundo * 0.89, Math.sin(a) * fundo * 0.89, 0.72, claro, 9722, 0.92)
  }
  // A almofada do braço, em losangos de pesponto, e as duas alças por cima dela.
  por(caixa(-9.6, -7.6, 10, 7.6, 2.8), { ...pintura, rgb: tinta(pintura.rgb) }, {
    tabua: 0,
    bisel: 2.2,
    contorno: 0.26,
    tom: 0.9,
    semente: 9730,
    projeta: { dist: 1.4, forca: 0.44, suave: 0.9 },
    textura: pintada((px, py, s, escala) => {
      const d = (v: number): number => (v - Math.round(v)) * 4.4 * Math.SQRT1_2
      const [a, b] = [d((px + py) / 4.4), d((px - py) / 4.4)]
      s[3] += ruido(px * 0.4, py * 0.4 + 2) * 0.12 + 0.06 - 0.2 * Math.max(traco(a, 0.28, escala), traco(b, 0.28, escala))
    }),
  })
  alca(coisa, -4.6, 2.3, 13, claro, 9740)
  alca(coisa, 5.4, 1.6, 11, claro, 9750)
  // A fivela da alça do braço.
  por(menos(caixa(-7.4, -9.4, -1.8, -5.6, 0.8), caixa(-6.1, -8.4, -3.1, -6.6, 0.3)), claro, { tabua: 0, bisel: 0.6, contorno: 0.26, metal: 0.08, tom: 0.98, semente: 9755, projeta: { dist: 0.8, forca: 0.36, suave: 0.5 } })
}

// ---------- o de ponta ----------

/** Meio contorno do escudo de ponta, do meio de cima ao bico: o alto um nada curvo e o lado numa curva só. */
function meioDePonta(): Ponto[] {
  const alto = [0, 0.33, 0.66].map((v): Ponto => [14.4 * v, -17.2 + 1.7 * v * v])
  const [p0, p1, p2, p3]: readonly Ponto[] = [[14.4, -15.5], [15.6, -2], [11, 11], [0, 18.6]]
  const lado = Array.from({ length: 13 }, (_, i): Ponto => {
    const t = i / 12
    const [a, b, d, e] = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3]
    return [a * p0[0] + b * p1[0] + d * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + d * p2[1] + e * p3[1]]
  })
  return [...alto, ...lado]
}

/** O contorno inteiro, encolhido `k` px para dentro (o campo, da borda para dentro). */
function contornoDePonta(k: number): Forma {
  const meio = meioDePonta()
  const f = poligono([...meio, ...meio.slice(1, -1).reverse().map(([x, y]): Ponto => [-x, y])])
  return k === 0 ? f : { b: f.b, d: (x, y) => f.d(x, y) + k }
}

/** A estrela de oito pontas: quatro compridas em cruz e quatro curtas nas diagonais. */
const LONGA = 8.4
const CURTA = 5
const VALE = 2.7

function dePonta(q: Onde, pintura: MaterialDaPeca, metal: MaterialDaPeca): void {
  const { por, sombra, luz, pintada } = postaEm(q, { x: 0, y: 0, ang: 0.27 })
  const claro = polido(metal, 158)
  const inteiro = contornoDePonta(0)
  sombra(inteiro, ALTURA_DO_ESCUDO)
  por(inteiro, claro, { tabua: 0, bisel: 1, contorno: 0.26, metal: 0.06, semente: 9760 })
  // As duas águas do campo, com a quina no meio, e o bojo por cima delas.
  const duasAguas = (px: number, py: number): number => {
    const lado = limitar(px * 2.2, -1, 1)
    return (claridade(luz, 0.3, 0) * (1 - lado) + claridade(luz, -0.3, 0) * (1 + lado)) / 2 + luzDoBojo(luz, px, py, 18, 0.24)
  }
  por(contornoDePonta(2.3), liso(tinta(pintura.rgb)), {
    tabua: 0,
    bisel: 0,
    contorno: 0,
    semente: 9761,
    recesso: { k: 0.9, forca: 0.26 },
    textura: pintada((px, py, s, escala) => {
      const resta = tintaQueResta(px, py, 21, 9762, 0.42)
      tingir(s, TABUA_DO_ESCUDO.rgb, 0.7 * (1 - resta / 0.93))
      s[3] += contida(duasAguas(px, py) + ruido(px * 0.3, py * 0.3 + 6) * 0.1 + 0.12 * traco(px, 0.34, escala))
    }),
  })
  const estrela = Array.from({ length: 16 }, (_, i): Ponto => {
    const r = i % 2 === 1 ? VALE : i % 4 === 0 ? LONGA : CURTA
    const a = (i / 16) * Math.PI * 2 - QUARTO
    return [Math.cos(a) * r, Math.sin(a) * r - 3.4]
  })
  por(poligono(estrela), claro, {
    tabua: 0,
    bisel: 0,
    contorno: 0.16,
    metal: 0,
    tom: 1.02,
    semente: 9764,
    projeta: { dist: 0.9, forca: 0.36, suave: 0.5 },
    textura: pintada((px, py, s, escala) => {
      // Cada ponta tem duas faces: a quina corre do meio ao bico, e cada face cai para o lado dela.
      const a = Math.atan2(py + 3.4, px) + QUARTO
      const p = (a / (Math.PI * 2)) * 8
      const meio = Math.round(p)
      const t = (meio / 8) * Math.PI * 2 - QUARTO
      const qual = limitar((p - meio) * 6 * escala, -1, 1)
      const [nx, ny] = [-Math.sin(t) * 0.62, Math.cos(t) * 0.62]
      s[3] += (claridade(luz, -nx, -ny) * (1 + qual) + claridade(luz, nx, ny) * (1 - qual)) / 2
    }),
  })
}

// ---------- o quebrado ----------

/** Até onde vai cada tábua, da esquerda para a direita (y, em px): as duas primeiras estão inteiras. */
const ONDE_PARTIU: readonly number[] = [99, 99, 12.6, 6.6, -0.6, -8.6]
/** Os dentes da lasca, de um lado ao outro da tábua: quanto cada ponta passa do corte (px). */
const LASCA: readonly number[] = [1.6, -1.9, 3.6, -0.6, 1.4, -2.4, 0.4]
const MADEIRA_NOVA: Rgb = [0xd2, 0xaa, 0x74]
/** Os cacos no chão: [x, y, giro, comprido, largo]. */
const CACOS: readonly (readonly [number, number, number, number, number])[] = [[11.8, 10.6, -0.7, 9.4, 4.6], [4.4, 16.6, 0.2, 5.4, 1.7], [16.6, 3.4, 1.2, 4.6, 1.5], [13.4, 16.2, 0.9, 3, 1.2]]

/** Um arco do aro, de um ângulo ao outro, de pontas redondas. */
function arcoDoAro(r: number, meia: number, de: number, ate: number): Forma {
  const [meio, abre] = [(de + ate) / 2, (ate - de) / 2]
  const [ax, ay, bx, by] = [Math.cos(de) * r, Math.sin(de) * r, Math.cos(ate) * r, Math.sin(ate) * r]
  const VOLTA = Math.PI * 2
  return {
    b: [-r - meia, -r - meia, r + meia, r + meia],
    d(x, y) {
      let a = Math.atan2(y, x) - meio
      a -= Math.round(a / VOLTA) * VOLTA
      if (Math.abs(a) <= abre) return Math.abs(Math.hypot(x, y) - r) - meia
      return Math.min(Math.hypot(x - ax, y - ay), Math.hypot(x - bx, y - by)) - meia
    },
  }
}

/** O que a sombra vê do escudo quebrado: o contorno grosso, sem os dentes da lasca. */
const VULTO_DO_QUEBRADO: readonly Ponto[] = [[-20, 0], [-17.6, -9.6], [-10, -17.4], [0, -20], [10, -17.4], [17.6, -9.6], [19.2, -2], [13, -6], [6.8, 1.4], [6, 8], [-0.4, 13.4], [-0.6, 19.6], [-10, 17.4], [-17.6, 9.6]]

function quebrado(q: Onde, pintura: MaterialDaPeca, metal: MaterialDaPeca): void {
  const R = RAIO_DO_ESCUDO
  const sem = 9770
  const coisa = postaEm(q, { x: 0, y: 0, ang: -0.12 })
  const { por, sombra, luz, pintada } = coisa
  const cortes = cortesDoEscudo({ R, quantas: 6, sem })
  const cor = tinta(pintura.rgb)
  const disco = elipse(0, 0, R - 0.9, R - 0.9)
  const tabuas = ONDE_PARTIU.map((fim, i) => {
    const [x0, x1] = [cortes[i] + 0.3, cortes[i + 1] - 0.3]
    const n = LASCA.length - 1
    const dentes = LASCA.map((passa, j): Ponto => [x1 + ((x0 - x1) * j) / n, fim + LASCA[(j + i * 2) % LASCA.length] * 0.9 + passa * 0.3])
    return dentroDe(poligono([[x0, -R - 1], [x1, -R - 1], ...dentes]), disco)
  })
  // O aro: o arco que ficou preso, a ponta que se soltou para baixo e a que entortou para fora.
  const meiaDoAro = LARGURA_DO_ARO / 2
  const [de, ate, r] = [1.78, 5.94, R - meiaDoAro]
  const pontaPresa: Ponto = [Math.cos(ate) * r, Math.sin(ate) * r]
  const ferro = [cadeia([[3.6, 16.4], [0.4, 18.6], [Math.cos(de) * r, Math.sin(de) * r]], meiaDoAro), cadeia([pontaPresa, [19, -2.6], [17.4, 0.6], [14, 1.4]], meiaDoAro)].reduce(uniao, arcoDoAro(r, meiaDoAro, de, ate))
  sombra(poligono(VULTO_DO_QUEBRADO), ALTURA_DO_ESCUDO)
  for (const [i, [x, y, giro, a, b]] of CACOS.entries()) {
    const caco = postaEm(q, { x, y, ang: giro })
    const forma = poligono([[-a / 2, -b * 0.32], [-a * 0.34, -b / 2], [a * 0.3, -b * 0.46], [a / 2, -b * 0.1], [a * 0.36, b * 0.16], [a * 0.44, b * 0.42], [-a * 0.2, b / 2], [-a * 0.5, b * 0.2]])
    caco.sombra(forma, 1.6)
    caco.por(forma, TABUA_DO_ESCUDO, {
      tabua: 0,
      bisel: 0.6,
      contorno: 0.24,
      tom: 0.96 + 0.05 * i,
      semente: sem + 40 + i,
      textura: caco.pintada((px, py, s) => {
        s[3] += veioDaTabua(py, px, i, sem)
        if (i === 0) tingir(s, cor, 0.8 * limitar((2.6 - px) * 0.8, 0, 1) * limitar(0.9 - ruido(px * 0.4, py * 1.4) * 2.4, 0, 1))
      }),
    })
  }
  tabuas.forEach((forma, i) => {
    const fim = ONDE_PARTIU[i]
    por(forma, TABUA_DO_ESCUDO, {
      tabua: 0,
      bisel: 0.5,
      contorno: 0.2,
      semente: sem + i,
      projeta: { dist: 0.6, forca: 0.26, suave: 0.5 },
      textura: pintada((px, py, s, escala) => {
        const novo = limitar((py - fim + 3.4 + ruido(px * 1.4, i) * 3) / 2.2, 0, 1)
        tingir(s, cor, tintaQueResta(px, py, R, sem, 0.12) * (1 - novo))
        tingir(s, CAL, 0.9 * (1 - novo) * tintaQueResta(px, py, R, sem + 1, 0.2) * traco(Math.hypot(px, py) - R * 0.7, 0.7, escala))
        tingir(s, MADEIRA_NOVA, 0.7 * novo)
        s[3] += contida(veioDaTabua(px, py, i, sem) + luzDoBojo(luz, px, py, R))
        // A rachadura que sobe da quebra, e dois talhos de espada.
        if (i === 2 || i === 3) s[3] -= 0.36 * traco(px - (cortes[i] + cortes[i + 1]) / 2 - 0.5 * Math.sin(py * 0.9 + i), 0.24 * limitar((py + 9) / 8, 0, 1), escala)
      }),
    })
  })
  por(ferro, metal, { tabua: 0, bisel: 1, contorno: 0.26, metal: 0.08, tom: 1.02, semente: sem + 20, projeta: { dist: 1, forca: 0.4, suave: 0.6 } })
  const claro = polido(metal, 138)
  for (const a of [2.1, 2.65, 3.2, 3.75, 4.3, 4.85, 5.4]) cravo(por, Math.cos(a) * (R - 1.15), Math.sin(a) * (R - 1.15), 0.72, claro, sem + 21, 0.92)
  bossa(coisa, R * 0.21, metal, sem + 30)
  // O talho que entortou a bossa.
  por(cadeia([[-2.6, 1.6], [0.2, 0.4], [2.6, 0.6]], 0.42), metal, { tabua: 0, bisel: 0, contorno: 0, metal: 0, tom: 0.62, alfa: 0.8, semente: sem + 35 })
  // Os talhos na madeira: o fundo escuro e a beira clara.
  for (const [ax, ay, bx, by] of [[-13.4, -6.4, -8.6, -10.6], [6.4, -13.6, 10.4, -9.6]]) {
    por(cadeia([[ax, ay], [bx, by]], 0.42), TABUA_DO_ESCUDO, { tabua: 0, bisel: 0, contorno: 0, tom: 0.5, semente: sem + 36 })
    por(cadeia([[ax + 0.5, ay + 0.6], [bx + 0.5, by + 0.6]], 0.3), liso(MADEIRA_NOVA), { bisel: 0, contorno: 0, alfa: 0.85, semente: sem + 37 })
  }
}

/** Uma versão com o tamanho e o escuro neutro prontos. */
function comTamanho(desenhar: (q: Onde, pintura: MaterialDaPeca, metal: MaterialDaPeca) => void): VersoesDesenhadas[string] {
  return (c: ContextoDoMovel, cena) => {
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DO_ESCUDO, (alvo) => desenhar({ c, cena: alvo }, c.m.pintura, c.m.metal))
  }
}

export const versoesDoEscudoAvulso: VersoesDesenhadas = {
  gomos: comTamanho((q, pintura, metal) => {
    escudoRedondo(q, { x: 0, y: 0, ang: 0.38 }, { R: RAIO_DO_ESCUDO, quantas: 5, pintura: gomos(pintura.rgb, 8, 0.16), metal, sem: 9710 })
  }),
  deCostas: comTamanho(deCostas),
  dePonta: comTamanho(dePonta),
  quebrado: comTamanho(quebrado),
}

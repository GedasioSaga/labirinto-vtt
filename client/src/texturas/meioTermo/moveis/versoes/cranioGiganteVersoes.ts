/**
 * As VERSÕES da caveira gigante (22/12/2026, item 16, família Crânios e ossos gigantes): a 1ª, de osso, é o desenho de
 * `../cranioGigante.ts`.
 *
 * - `passagem`: de pedra, talhada na parede (o norte dela é cortado reto e encosta no muro). A boca é um vão de uma casa: a
 *   mandíbula abre dos dois lados e os degraus descem para o escuro, embaixo dos dentes de cima.
 * - `gosma`: de pedra, também na parede: a gosma cai dos dentes num lençol só e se desmancha numa poça, na beira do canal.
 *   Um tanto escorreu de uma das órbitas.
 * - `olhosAcesos`: de osso, inteira, com a mandíbula fechada e um ponto de luz em cada órbita.
 * - `emChamas`: de osso, com a calota arrombada: o fogo sai por cima, entre os tições, e a brasa acende a garganta, as órbitas
 *   e o nariz.
 * - `meioEnterrada`: caída de lado, com a terra até o nariz.
 *
 * Na pedra os dentes são de osso de verdade: a fila clara é o que faz ler "boca" no meio de tanto cinza.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { caixa, elipse, elipseGirada, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type Textura } from '../motor'
import { liso, luzNaCoisa, tingir, type Risco } from '../apoioDosLivrosEPapeis'
import { tonsDaRuina } from '../apoioDaRuinaDePedra'
import { clarao, linguas, type Lingua } from '../apoioDoFogoEVela'
import {
  alisar,
  calombo,
  cano,
  crista,
  emendar,
  escadaDaPedra,
  escadaDoDente,
  esculpir,
  porDente,
  porEscultura,
  porTerra,
  pousar,
  VAO,
  type Escada,
  type Pousado,
  type Pouso,
  type Relevo,
} from '../apoioDosOssosGigantes'
import { deOsso, naPegadaDaCaveira, pedrasDoPe, porCaveira, vaosDaCaveira, type Caveira } from '../cranioGigante'
import type { VersoesDesenhadas } from '.'

// ---------- a pedra ----------

/** O muro em que as duas de pedra se encostam: nada passa do alto da pegada. */
const NO_MURO: Forma = caixa(-84, -95, 84, 200)
const LADO_DO_CINZEL = 15

const dePedra = (c: ContextoDoMovel): Pick<Caveira, 'escada' | 'dentes' | 'planos' | 'corte'> => ({
  escada: escadaDaPedra(c.m.pedra),
  dentes: escadaDoDente(c.m.osso),
  planos: LADO_DO_CINZEL,
  corte: NO_MURO,
})

/** Os dois lados de um relevo que só tem o direito. */
const espelhado = (direito: Relevo): Relevo => (x, y) => direito(x < 0 ? -x : x, y)

const RACHAS_DA_PEDRA: Caveira['rachas'] = [
  [1.1, [[30, -72], [26, -58], [32, -48], [24, -38], [27, -27], [20, -18]]],
  [0.7, [[32, -48], [43, -44], [47, -35]]],
  [0.8, [[-76, -30], [-62, -34], [-55, -28], [-46, -33]]],
]

/** As da que cospe gosma: outras, para as duas de pedra não serem a mesma caveira. */
const RACHAS_DA_GOSMA: Caveira['rachas'] = [
  [1.2, [[-44, -78], [-36, -66], [-41, -55], [-29, -46], [-32, -35], [-22, -27], [-25, -17]]],
  [0.8, [[-29, -46], [-17, -49], [-10, -43]]],
  [0.75, [[-32, -35], [-44, -30], [-49, -21]]],
  [0.8, [[76, -34], [65, -37], [58, -31], [50, -36]]],
]
/** O pedaço que caiu do alto da testa, do outro lado da racha. */
const LASCA: readonly Ponto[] = [[34, -74], [47, -76], [58, -66], [55, -56], [44, -53], [37, -61]]

// ---------- a passagem ----------

/** Os degraus que descem para a garganta: de baixo (claro) para cima (no escuro). */
function porDegraus(c: ContextoDoMovel, cena: Cena): void {
  const tons = tonsDaRuina(c.m.pedra)
  const degraus: readonly (readonly [y0: number, y1: number, meia: number, claro: number])[] = [[56, 70, 31, 0.1], [69, 82, 33, 0.42], [81, 95, 35, 0.8]]
  degraus.forEach(([y0, y1, meia, claro], i) => {
    const cor = misturar(misturar(VAO, tons[0], 0.75), misturar(tons[1], tons[2], 0.35), claro)
    const textura: Textura = (_u, _v, x, y, _p, s) => {
      // Cada degrau é mais fundo atrás: a sombra do de cima, e a beira gasta de quem pisa.
      s[3] += -0.42 * Math.max(0, 1 - (y - y0) / 5) + 0.16 * ruido(x * 0.12 + i * 7, y * 0.12) + 0.08 * ruido(x * 0.5, y * 0.5 + i)
    }
    cena.partes.push(c.peca(caixa(-meia, y0, meia, y1, 1.2), liso(cor), { tabua: 0, bisel: 1, contorno: 0.26, semente: 70 + i, textura, projeta: { dist: 1.4, forca: 0.3, suave: 1 } }))
  })
}

const BRACO_ABERTO = crista(alisar([[56, -8, 11, 13], [68, 12, 12, 16], [68, 38, 12.5, 17], [61, 64, 12.5, 17], [49, 84, 12, 15]], 2), 0.62)

const passagem = naPegadaDaCaveira((c, cena) => {
  const luz = luzNaCoisa(c.giro, 0)
  const pedra = dePedra(c)
  // A garganta: o vão inteiro, do céu da boca à soleira.
  cena.partes.push(c.peca(poligono([[-58, 0], [58, 0], [60, 40], [52, 68], [42, 95], [-42, 95], [-52, 68], [-60, 40]]), liso(VAO), { tabua: 0, bisel: 0, contorno: 0, semente: 61 }))
  porDegraus(c, cena)
  const bracos = esculpir(espelhado(BRACO_ABERTO), [-84, -24, 84, 95], luz, { corte: caixa(-84, -40, 84, 95) })
  porEscultura(c, cena, bracos, luz, { escada: pedra.escada, sem: 63, planos: 12 }, 22, { projeta: { dist: 5, forca: 0.5, suave: 2 } })
  // Os dentes de baixo, em pé na beira de dentro dos braços.
  const deBaixo: readonly (readonly [x: number, y: number, rumo: number, larga: number, alta: number])[] = [[58, 26, -2.2, 10, 13], [56, 41, -2.15, 10.6, 14], [52, 56, -2.1, 11, 15], [46, 70, -2.05, 11, 15.5], [38.5, 83, -1.95, 11.4, 17.5]]
  deBaixo.forEach(([x, y, rumo, larga, alta], i) => {
    for (const lado of [-1, 1]) {
      if (lado * (i + 1) === -2) continue
      porDente(c, cena, { x: lado * x, y, rumo: lado > 0 ? rumo : Math.PI - rumo, larga, alta }, pedra.dentes, luz, 80 + i * 2 + (lado > 0 ? 1 : 0), 2.4)
    }
  })
  porCaveira(c, cena, { ...pedra, pouso: { x: 0, y: -36, ang: 0, kx: 1.02, ky: 0.88 }, sem: 21, rachas: RACHAS_DA_PEDRA, faltam: [-3], semBoca: true, alta: 40 })
})

// ---------- a gosma ----------

const GOSMA: Escada = [rgb('#4e5e32'), rgb('#6c8348'), rgb('#8aa26c'), rgb('#aebd72'), rgb('#cdd894')]
const BRILHO_DA_GOSMA: Rgb = rgb('#eef2d4')

/** A poça em que ela se desmancha, na beira do canal: o meio e os raios de cada lobo (px). */
const LOBOS: readonly (readonly [cx: number, cy: number, rx: number, ry: number])[] = [[-3, 84, 40, 10.5], [-34, 86, 17, 8.6], [26, 87, 20, 7.6], [44, 82, 9, 6.4], [-52, 80, 6, 4]]
/** Os respingos soltos: o meio e o raio (px). */
const RESPINGOS: readonly (readonly [number, number, number])[] = [[57, 87, 3.6], [61, 77, 1.9], [-61, 88, 2.6]]

/** O lençol que cai dos dentes, com quatro dobras tortas, e a poça. Em cordas separadas ela lia como uma mão verde. */
function relevoDaGosma(x: number, y: number): number {
  const torto = x + 2.4 * Math.sin(y * 0.075 + 0.6)
  const desce = limitar01((y - 44) / 40)
  const meia = 23 + 8 * desce * desce + 1.5 * Math.sin(y * 0.19 + (x > 0 ? 2 : 0))
  const u = torto / meia
  const dobra = 2.7 * Math.cos(torto * 0.4 + 0.9 * Math.sin(y * 0.09)) * (1 - 0.55 * desce)
  let z = (14 - 6 * desce) * (1 - u * u * u * u) + dobra * Math.max(0, 1 - u * u)
  if (y > 79) z -= ((y - 79) / 3.4) ** 2
  for (const [cx, cy, rx, ry] of LOBOS) z = emendar(z, calombo(x - cx, y - cy, rx, ry, 5.6, 0.94), 4)
  for (const [cx, cy, r] of RESPINGOS) z = Math.max(z, calombo(x - cx, y - cy, r * 1.2, r, r, 0.4))
  return z + 0.9 * ruido(x * 0.13, y * 0.1)
}

/** Os brilhos da gosma: riscos curtos ao longo da queda e a lua de cada bolha. */
function porBrilhos(c: ContextoDoMovel, cena: Cena): void {
  const riscos: readonly (readonly [number, number, number, number])[] = [[-18.5, 55, 9, 1.3], [-3.4, 60, 12, 1.7], [12, 54, 8, 1.3], [-20, 73, 4, 1], [13, 73, 5, 1.1], [-38, 81.6, 1, 6], [22, 82.4, 1, 6.6]]
  riscos.forEach(([x, y, meio, m], i) => cena.partes.push(c.peca(elipse(x, y, m, meio), liso(BRILHO_DA_GOSMA), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.82, semente: 120 + i })))
  const bolhas: readonly (readonly [number, number, number])[] = [[-9, 85, 3.6], [-28, 87, 2.6], [6, 88, 2.2], [33, 86, 3], [-43, 85, 1.8], [19, 66, 2]]
  bolhas.forEach(([x, y, r], i) => {
    cena.partes.push(
      c.peca(elipse(x, y, r, r), liso(GOSMA[2]), { tabua: 0, bisel: r * 0.5, contorno: 0.3, semente: 130 + i }),
      c.peca(elipse(x - r * 0.3, y - r * 0.34, r * 0.3, r * 0.26), liso(BRILHO_DA_GOSMA), { tabua: 0, bisel: 0, contorno: 0, semente: 140 + i }),
    )
  })
}

/** O que escorre de uma das órbitas (px da caveira): a poça na beira de baixo dela e dois fios que descem a maçã. */
const FIOS_DO_CHORO = [cano([[28, 31, 3.4, 1], [27.4, 43, 2.3, 1], [28.4, 54, 3.8, 1.4]]), cano([[39.5, 31, 2.8, 1], [40.4, 38, 1.8, 1], [40, 44, 2.9, 1]])]
const relevoDoChoro: Relevo = (x, y) => FIOS_DO_CHORO.reduce((z, fio) => emendar(z, fio(x, y), 3), calombo(x - 33.5, y - 30.6, 14, 4.2, 4.6, 0.6))

const BEICO = crista(alisar([[56, 2, 10, 12], [62, 22, 11, 14], [57, 44, 11, 14], [45, 58, 11, 13.5], [34, 66, 10, 12]], 2), 0.62)

const gosma = naPegadaDaCaveira((c, cena) => {
  const luz = luzNaCoisa(c.giro, 0)
  const pedra = dePedra(c)
  cena.partes.push(c.peca(poligono([[-52, 6], [52, 6], [54, 40], [40, 62], [-40, 62], [-54, 40]]), liso(VAO), { tabua: 0, bisel: 0, contorno: 0, semente: 61 }))
  const beico = esculpir(espelhado(BEICO), [-84, -16, 84, 88], luz)
  porEscultura(c, cena, beico, luz, { escada: pedra.escada, sem: 65, planos: 12, mancha: { cor: GOSMA[1], quanto: 0.3 } }, 20, { projeta: { dist: 4, forca: 0.5, suave: 1.8 } })
  const jorro = esculpir(relevoDaGosma, [-65, 34, 64, 96], luz, { vinco: 1.2, pe: 2.4, corte: caixa(-84, 34, 84, 95) })
  porEscultura(c, cena, jorro, luz, { escada: GOSMA, sem: 67 }, 6, { projeta: { dist: 2.6, forca: 0.4, suave: 1.6 } })
  porBrilhos(c, cena)
  const posto = porCaveira(c, cena, { ...pedra, pouso: { x: 0, y: -30, ang: 0, kx: 1.02, ky: 0.9 }, sem: 27, rachas: RACHAS_DA_GOSMA, buraco: LASCA, faltam: [2], semBoca: true, alta: 40, mancha: { cor: rgb('#6f7d5e'), quanto: 0.34 } })
  const daOrbita = esculpir(posto.relevo(relevoDoChoro), posto.caixa([17, 22, 49, 62]), luz, { pe: 0 })
  porEscultura(c, cena, daOrbita, luz, { escada: GOSMA, sem: 88 }, 0, { projeta: { dist: 2, forca: 0.4, suave: 1 } })
  // Os fios que ainda pendem dos dentes.
  const fios: readonly (readonly [x: number, y: number, desce: number])[] = [[-26, 78, 9], [-9, 86, 7], [18, 84, 10]]
  fios.forEach(([x, y, desce], i) => {
    const [px, py] = posto.ponto([x, y])
    const fio = esculpir(cano([[px, py - 5, 2.4, 0], [px + 0.6, py + desce * 0.5, 1.6, 0], [px + 0.3, py + desce, 2.7, 0]]), [px - 5, py - 10, px + 6, py + desce + 6], luz, { pe: 0 })
    porEscultura(c, cena, fio, luz, { escada: GOSMA, sem: 90 + i }, 0, { projeta: { dist: 1.8, forca: 0.36, suave: 0.8 } })
  })
})

// ---------- a mandíbula de osso ----------

/** A mandíbula fechada, com o queixo, no desenho da caveira: só o lado direito. */
const MANDIBULA = crista(alisar([[59, 30, 8, 12], [56, 58, 9.5, 14], [43, 84, 11, 17], [22, 98, 12, 20], [0, 101, 12.5, 21]], 2), 0.6)
/** Os dentes de baixo, do meio para o lado. */
const DE_BAIXO: readonly (readonly [x: number, larga: number])[] = [[4.2, 8.2], [12.2, 7.8], [19.8, 7.6], [27, 7.2], [33.2, 6.2]]

/** Põe a mandíbula. `desce` = quanto a boca abre (px da caveira). */
function porMandibula(c: ContextoDoMovel, cena: Cena, pouso: Pouso, osso: Pick<Caveira, 'escada' | 'dentes' | 'mancha'>, desce: number, sem: number, faltam: readonly number[]): void {
  const luz = luzNaCoisa(c.giro, 0)
  const posto = pousar({ ...pouso, y: pouso.y + desce * pouso.ky })
  const e = esculpir(posto.relevo(espelhado(MANDIBULA)), posto.caixa([-73, 14, 73, 117]), luz)
  porEscultura(c, cena, e, luz, { escada: osso.escada, sem, mancha: osso.mancha }, 18, { projeta: { dist: 2, forca: 0.4, suave: 1.4 } })
  DE_BAIXO.forEach(([dx, larga], i) => {
    for (const lado of [-1, 1]) {
      if (faltam.includes(lado * (i + 1))) continue
      const t = dx / 38
      const [x, y] = posto.ponto([lado * dx, 98 - 13 * t * t])
      porDente(c, cena, { x, y, rumo: posto.rumo(-Math.PI / 2 + lado * t * 0.3), larga: larga * posto.k, alta: 15 * posto.k }, osso.dentes, luz, sem + 10 + i * 2 + (lado > 0 ? 1 : 0), 1.2)
    }
  })
}

// ---------- os olhos acesos ----------

const LUZ_DO_OLHO: Rgb = rgb('#7cca9e')
const MIOLO_DO_OLHO: Rgb = rgb('#dcf3e0')

/** Um ponto de luz no fundo da órbita: a parede acesa em volta, a brasa verde e o miolo claro. */
function porOlho(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, r: number, sem: number): void {
  clarao(c, cena, [x, y], r * 3.1, r * 2.6, 0.9, sem, LUZ_DO_OLHO)
  const aceso = (forma: Forma, cor: Rgb, i: number): void => {
    const textura: Textura = (_u, _v, _x, _y, _p, s) => { s[4] = 1 }
    cena.partes.push(c.peca(forma, liso(cor), { tabua: 0, bisel: 0, contorno: 0, suave: 0.6, semente: sem + i, textura }))
  }
  aceso(elipse(x, y, r, r * 0.92), LUZ_DO_OLHO, 1)
  aceso(elipse(x, y - r * 0.05, r * 0.52, r * 0.48), MIOLO_DO_OLHO, 2)
}

const olhosAcesos = naPegadaDaCaveira((c, cena) => {
  const osso = deOsso(c, 0.24)
  const pouso: Pouso = { x: 0, y: -8, ang: 0, kx: 0.95, ky: 0.87 }
  pedrasDoPe(c, cena, [[-66, 60, 12, 4], [64, 66, 11, 4]], 31)
  porMandibula(c, cena, pouso, osso, 0, 45, [])
  const posto = porCaveira(c, cena, {
    ...osso,
    pouso,
    sem: 33,
    semBoca: true,
    rachas: [
      [1.05, [[52, -78], [44, -66], [48, -55], [37, -46], [39, -34], [30, -27], [32, -17]]],
      [0.7, [[37, -46], [25, -48], [17, -42]]],
      [0.75, [[-77, -28], [-66, -31], [-60, -24], [-51, -27], [-47, -20]]],
      [0.6, [[-14, -91], [-10, -80], [-15, -72]]],
    ],
  })
  // A luz escapa da órbita e lambe a maçã e o lado do nariz.
  for (const lado of [-1, 1]) {
    clarao(c, cena, posto.ponto([lado * 34, 24]), 34, 28, 0.36, 50, LUZ_DO_OLHO)
    porOlho(c, cena, posto.ponto([lado * 32.5, 20]), 5.4, 52)
  }
})

// ---------- em chamas ----------

const BRASA: Rgb = rgb('#e6793f')
const BRASA_CLARA: Rgb = rgb('#f3c66a')
const BRASA_FUNDA: Rgb = rgb('#8a3f26')
const ARROMBADA: readonly Ponto[] = [[-52, -47], [-45, -62], [-29, -68], [-17, -79], [2, -74], [18, -82], [36, -70], [49, -58], [54, -42], [41, -29], [24, -34], [9, -21], [-9, -31], [-25, -22], [-41, -32]]

/** O leito aceso: a brasa funda na beira, o laranja e o miolo claro, com os carvões escuros por cima. */
function brasa(forma: Forma, fundura: number, sem: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const t = Math.min(1, -forma.d(x, y) / fundura) + 0.5 * ruido(x * 0.16 + sem, y * 0.16)
    const cor = t < 0.45 ? misturar(BRASA_FUNDA, BRASA, t / 0.45) : misturar(BRASA, BRASA_CLARA, (t - 0.45) / 0.55)
    const carvao = ruido(x * 0.34 + sem * 2, y * 0.34) > 0.2 ? 0.62 : 0
    for (let i = 0; i < 3; i += 1) s[i] = cor[i] + (BRASA_FUNDA[i] * 0.72 - cor[i]) * carvao
    s[4] = 1
  }
}

/** O preto que a chama deixou no osso em volta de cada vão, e que sobe mais do que desce. */
function fuligem(vaos: readonly Forma[]): Risco {
  const SOBE = 6
  return (px, py, s) => {
    let k = 0
    for (const v of vaos) {
      const b = v.b
      if (px < b[0] - 9 || px > b[2] + 9 || py < b[1] - 15 || py > b[3] + 8) continue
      // A volta redonda da caixa arredonda os cantos: pela forma só, o preto acabava num quadrado.
      const [mx, my] = [(b[2] - b[0]) / 2, (b[3] - b[1]) / 2]
      const redonda = (Math.hypot((px - b[0]) / mx - 1, (py + SOBE / 2 - b[1]) / my - 1) - 1) * my
      const longe = Math.max(0, redonda, Math.min(v.d(px, py), v.d(px, py + SOBE)))
      k = Math.max(k, 1 - longe / (4.5 + 7 * ruido(px * 0.11, py * 0.07)))
    }
    if (k > 0) tingir(s, rgb('#54463c'), Math.min(0.72, k * 0.9))
  }
}

/** Os tições na boca do fogo: tapam o pé da labareda, que sem eles acabava numa linha reta. */
function porTicoes(c: ContextoDoMovel, cena: Cena, posto: Pousado): void {
  const ticoes: readonly (readonly [x: number, y: number, meio: number, giro: number])[] = [[-37, -40, 6.4, 0.5], [-24, -36, 8, -0.3], [-10, -41, 7, 0.24], [4, -34, 8.6, -0.18], [18, -41, 7, 0.4], [30, -37, 7.4, -0.36], [42, -42, 5.6, 0.2], [-2, -28, 5, 0.6]]
  ticoes.forEach(([x, y, meio, giro], i) => {
    const [px, py] = posto.ponto([x, y])
    const forma = elipseGirada(px, py, meio, 3.3, giro)
    const textura: Textura = (_u, _v, qx, qy, _p, s) => {
      // A beira e as trincas do carvão ainda acesas.
      const acesa = limitar01(1 + forma.d(qx, qy) / 1.3) + (ruido(qx * 0.5 + i, qy * 0.8) > 0.26 ? 0.8 : 0)
      tingir(s, BRASA, Math.min(1, acesa) * 0.85)
      s[4] = Math.min(1, acesa)
    }
    cena.partes.push(c.peca(forma, liso(rgb('#4d3a31')), { tabua: 0, bisel: 1.6, contorno: 0, semente: 230 + i, textura }))
  })
}

function porBrasa(c: ContextoDoMovel, cena: Cena, forma: Forma, fundura: number, sem: number): void {
  cena.partes.push(c.peca(forma, liso(BRASA), { tabua: 0, bisel: 0, contorno: 0, suave: 0.8, semente: sem, textura: brasa(forma, fundura, sem) }))
}

/** As línguas de fogo de um vão, do fundo para a frente: `n` ao longo de `meia` px para cada lado. */
function fogoDe(cx: number, cy: number, meia: number, alta: number, n: number, sem: number): Lingua[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0 : (2 * i) / (n - 1) - 1
    const sorte = hash(i, sem, 6201)
    return { x: cx + t * meia, y: cy + (hash(i, sem, 6202) - 0.5) * 7, alta: alta * (1 - 0.42 * t * t) * (0.78 + 0.42 * sorte), larga: (meia / n) * 1.5 + 4, torta: (sorte - 0.5) * 1.3, ...(Math.abs(t) > 0.8 ? { semMiolo: true as const } : {}) }
  })
}

const emChamas = naPegadaDaCaveira((c, cena) => {
  const osso = deOsso(c, 0.2)
  const pouso: Pouso = { x: 0, y: 8, ang: 0, kx: 0.95, ky: 0.7 }
  clarao(c, cena, [0, 10], 84, 80, 0.4, 150)
  porMandibula(c, cena, pouso, osso, 7, 151, [2, -4])
  const posto: Pousado = pousar(pouso)
  // A garganta acesa, entre os dentes de cima e os de baixo.
  const garganta = posto.forma(poligono([[-41, 58], [41, 58], [38, 84], [24, 97], [0, 101], [-24, 97], [-38, 84]]))
  porBrasa(c, cena, garganta, 9, 160)
  const queimado = misturar(VAO, BRASA_FUNDA, 0.6)
  const arrombada = poligono(ARROMBADA)
  porCaveira(c, cena, {
    ...osso,
    mancha: { cor: rgb('#6b5a49'), quanto: 0.55 },
    pouso,
    sem: 153,
    semBoca: true,
    faltam: [-3],
    vaos: [...vaosDaCaveira(queimado), { forma: arrombada, parede: 4, fundo: 16, cor: queimado }],
    rachas: [
      [0.9, [[54, -42], [62, -37], [61, -27], [68, -20]]],
      [0.9, [[-41, -32], [-51, -26], [-49, -15]]],
      [0.8, [[9, -21], [5, -13], [8, -5]]],
    ],
    riscos: [fuligem([posto.forma(arrombada), ...vaosDaCaveira().map((v) => posto.forma(v.forma))])],
  })
  // O fogo por dentro: o leito, menor que o vão, para a parede do osso aparecer em volta.
  const dentro = (f: Forma, folga: number): Forma => ({ b: f.b, d: (x, y) => f.d(x, y) + folga })
  porBrasa(c, cena, posto.forma(dentro(arrombada, 5)), 12, 161)
  const vaos = vaosDaCaveira()
  vaos.forEach((v, i) => porBrasa(c, cena, posto.forma(dentro(v.forma, i < 2 ? 5.4 : 3)), i < 2 ? 8 : 5, 162 + i))
  // A labareda nasce no meio do leito: na frente dela sobra a brasa, e a beira queimada do osso.
  const [ox, oy] = posto.ponto([1, -50])
  linguas(c, cena, fogoDe(ox, oy - 7, 31, 54, 5, 3), 170)
  linguas(c, cena, fogoDe(ox + 2, oy + 2, 34, 62, 6, 9), 190)
  porTicoes(c, cena, posto)
  for (const lado of [-1, 1]) {
    const [x, y] = posto.ponto([lado * 34, 26])
    linguas(c, cena, fogoDe(x, y, 8, 22, 3, 14 + lado), 215 + lado * 10)
  }
})

// ---------- meio enterrada ----------

function terraDaFrente(x: number, y: number): number {
  let z = calombo(x + 8, y - 68, 80, 31, 13, 0.8)
  z = emendar(z, calombo(x + 62, y - 34, 23, 38, 11, 0.6), 4)
  z = emendar(z, calombo(x - 56, y - 60, 29, 27, 12, 0.6), 4)
  return emendar(z, calombo(x + 6, y - 50, 24, 16, 12, 0.5), 4)
}

/** O chão que ela afundou, em volta da calota. */
const terraDeTras: Relevo = (x, y) => emendar(calombo(x + 2, y + 4, 82, 84, 7, 0.9), calombo(x - 50, y + 50, 26, 22, 7, 0.5), 3)

const meioEnterrada = naPegadaDaCaveira((c, cena) => {
  const luz = luzNaCoisa(c.giro, 0)
  porTerra(c, cena, luz, { relevo: terraDeTras, caixa: [-81, -91, 81, 90], sem: 201, torroes: [[-70, -48, 4], [-76, -36, 2.4], [70, -58, 3], [62, 6, 3.4]] })
  porCaveira(c, cena, {
    ...deOsso(c, 0.42),
    pouso: { x: 5, y: -10, ang: -0.27, kx: 0.92, ky: 0.9 },
    sem: 203,
    semBoca: true,
    faltam: [-1, 3],
    alta: 26,
    buraco: [[-46, -66], [-34, -72], [-25, -63], [-29, -52], [-41, -50], [-51, -56]],
    rachas: [
      [1.2, [[-29, -52], [-20, -44], [-23, -33], [-11, -27], [-12, -15], [-3, -9]]],
      [0.8, [[-11, -27], [2, -31], [8, -25]]],
      [0.9, [[66, -60], [55, -53], [58, -43], [47, -36], [49, -25]]],
      [0.7, [[-51, -56], [-60, -50], [-64, -40]]],
    ],
  })
  porTerra(c, cena, luz, { relevo: terraDaFrente, caixa: [-82, -6, 82, 93], sem: 205, torroes: [[-34, 38, 4], [22, 45, 3], [-49, 6, 3.4], [44, 40, 4.4], [66, 30, 2.6], [8, 38, 2.2]] })
  pedrasDoPe(c, cena, [[-44, 70, 20, 5], [40, 76, 18, 5], [2, 60, 10, 2]], 41)
})

export const versoesDoCranioGigante: VersoesDesenhadas = { passagem, gosma, olhosAcesos, emChamas, meioEnterrada }

/**
 * MAPA ABERTO visto de cima (22/12/2026, item 16 do goal, família "Livros e papéis de mesa"): o mapa do tesouro
 * desenrolado na mesa. A folha amarelada com as DUAS PONTAS ainda enroladas, a ilha com a costa em marrom, os morros e
 * o mato, o mar esverdeado, a rota pontilhada até o X vermelho e a rosa dos ventos no canto. Nenhuma letra. Uma ADAGA
 * largada segura o canto da direita.
 *
 * O papel não é chapado: ondula de leve entre os rolos (a luz sai da inclinação dele) e a tinta fica por baixo dessa
 * luz, então o desenho acompanha a folha.
 *
 * A 25% de zoom (uns 11 px) sobram a folha clara com as duas pontas mais escuras e a ilha no verde do mar; a rota, o X
 * e a adaga somem.
 *
 * Medidas na pegada de partida (0,7 x 0,4 casa); maior ou menor, o mapa cresce por igual. O giro só serve para a luz.
 * Sem material escolhido: papel, tinta e aço são fixos. As outras versões estão em `versoes/mapaAbertoVersoes.ts`.
 */
import { misturar, type Rgb } from '../../ruido'
import { caixa, elipse, poligono, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from './motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, porNoLugar, type Lugar } from './apoioDosCaixotes'
import {
  caraDoPapel, claridade, distanciaAoTraco, ESCURO_DO_PAPEL, folhaTorta, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, noTamanho, rolo, tingir, traco,
  type Canto, type Risco,
} from './apoioDosLivrosEPapeis'

/** A pegada de partida (px do protótipo): 0,7 x 0,4 casa. */
export const PEGADA_DO_MAPA: Ponto = [39.2, 22.4]

export const PAPEL_DO_MAPA: Rgb = [0xe2, 0xd2, 0xa6]
export const PAPEL_DO_MAPA_FUNDO: Rgb = [0xc4, 0xab, 0x78]
export const COSTA: Rgb = [0x7d, 0x63, 0x43]
const ROTA: Rgb = [0xa8, 0x5a, 0x46]
export const MAR: Rgb = [0xa9, 0xc0, 0xb8]
const MATO: Rgb = [0x84, 0x8c, 0x58]

// ---------- a folha ----------

/** A folha do mapa aberta na mesa: o papel amarelado, o desenho e a beira gasta. */
export function folhaDoMapa(c: ContextoDoMovel, cena: Cena, a: number, b: number, sem: number, riscos: readonly Risco[], cantos: readonly Canto[] = [], mais?: Risco): void {
  const lugar: Lugar = { x: 0, y: 0, ang: 0 }
  const forma = folhaTorta(a, b, sem, 0.45)
  const cara = caraDoPapel(a, b, luzNaCoisa(c.giro, 0), sem, cantos, 0.13)
  cena.sombras.push(contato(forma, 0.28), { forma, z: 1.4, forca: 0.22 })
  for (const [sx, sy, sobe] of cantos) {
    cena.sombras.push({ forma: poligono([[sx * a, sy * b], [sx * (a - 5), sy * b], [sx * a, sy * (b - 5)]]), z: sobe * 3, forca: 0.24, suave: 1.1 })
  }
  porNoLugar(c, cena, lugar)(forma, liso(PAPEL_DO_MAPA), {
    tabua: 0,
    bisel: 0,
    contorno: 0.18,
    semente: sem,
    textura: (_u, _v, x, y, _p, s, escala) => {
      for (const r of riscos) r(x, y, s, escala)
      cara(x, y, s, escala)
      // A idade: manchas de umidade e a beira amarelada.
      const mancha = ruido(x * 0.11 + sem * 7, y * 0.13)
      if (mancha > 0.16) tingir(s, PAPEL_DO_MAPA_FUNDO, 0.5 * Math.min(1, (mancha - 0.16) * 6))
      const borda = Math.min(a - Math.abs(x), b - Math.abs(y)) + ruido(x * 0.5, y * 0.5 + sem) * 1.6
      if (borda < 1.6) tingir(s, PAPEL_DO_MAPA_FUNDO, 0.7 * Math.min(1, 1 - borda / 1.6))
      mais?.(x, y, s, escala)
    },
  })
}

/** Uma ponta do mapa que não quis abrir: o rolo em pé na beira, `lado` -1 a da esquerda. */
export function pontaEnrolada(c: ContextoDoMovel, cena: Cena, lado: -1 | 1, x: number, meio: number, r: number, sem: number): void {
  rolo(c, cena, { x: lado * x, y: 0, ang: QUARTO, meio, r, cor: PAPEL_DO_MAPA, sem, bocas: [1], beira: lado * 0.55 })
}

// ---------- o que se desenha no mapa ----------

/** Pinta o mar e a terra pela distância à costa (`agua` > 0 no mar), com a linha marrom e os fios da maré. */
export function tingirCosta(agua: number, s: Float32Array, escala: number, terra: Rgb = PAPEL_DO_MAPA): void {
  if (agua > 0) {
    tingir(s, MAR, 0.78)
    tingir(s, COSTA, 0.34 * traco(agua - 1.35, 0.3, escala) + 0.2 * traco(agua - 2.5, 0.28, escala))
  } else {
    tingir(s, terra, 0.7)
    if (agua > -1.4) tingir(s, PAPEL_DO_MAPA_FUNDO, 0.6 * (1 + agua / 1.4))
  }
  tingir(s, COSTA, 0.95 * traco(agua, 0.5, escala))
}

/** A mancha de uma ilha: a distância à costa (positiva no mar), pelos raios e três ondas de beira. */
export function ilha(cx: number, cy: number, rx: number, ry: number, fase: number, torta = 1): (x: number, y: number) => number {
  const menor = Math.min(rx, ry)
  return (x, y) => {
    const dx = (x - cx) / rx
    const dy = (y - cy) / ry
    const a = Math.atan2(dy, dx)
    const raio = 1 + torta * (0.16 * Math.sin(2 * a + fase) + 0.13 * Math.sin(3 * a + fase * 2.3) + 0.07 * Math.sin(5 * a + fase * 3.1))
    return (Math.sqrt(dx * dx + dy * dy) - raio) * menor
  }
}

/** Um morro: as duas encostas, a da sombra riscada. */
function morro(cx: number, cy: number, k: number): Risco {
  const linha: readonly Ponto[] = [[cx - 1.7 * k, cy + 1.1 * k], [cx - 0.1 * k, cy - 1.3 * k], [cx + 1.8 * k, cy + 1.1 * k]]
  const sombra = poligono([[cx - 0.1 * k, cy - 1.3 * k], [cx + 1.8 * k, cy + 1.1 * k], [cx + 0.2 * k, cy + 1.1 * k], [cx + 0.45 * k, cy + 0.1 * k]])
  return (px, py, s, escala) => {
    if (Math.abs(px - cx) > 3 * k || Math.abs(py - cy) > 3 * k) return
    const d = sombra.d(px, py)
    tingir(s, COSTA, 0.5 * (d < -0.4 / escala ? 1 : traco(d, 0.01, escala)))
    tingir(s, COSTA, 0.9 * traco(distanciaAoTraco(px, py, linha), 0.4, escala))
  }
}

/** O mato: três copinhas juntas. */
function mato(cx: number, cy: number): Risco {
  return (px, py, s, escala) => {
    for (const [dx, dy] of [[0, 0], [1.3, 0.5], [0.4, 1.1]]) tingir(s, MATO, 0.8 * traco(Math.hypot(px - cx - dx, py - cy - dy), 0.6, escala))
  }
}

/** A rota pontilhada por uma polilinha, com o X no fim; `k` é o tamanho dos pingos e do X. */
export function rota(pontos: readonly Ponto[], k = 1): Risco {
  // Os pingos saem de passo em passo pelo comprimento da linha.
  const pingos: Ponto[] = []
  let falta = 0
  for (let i = 1; i < pontos.length; i += 1) {
    const [[ax, ay], [bx, by]] = [pontos[i - 1], pontos[i]]
    const l = Math.hypot(bx - ax, by - ay)
    let t = falta
    for (; t < l; t += 1.75 * k) pingos.push([ax + ((bx - ax) * t) / l, ay + ((by - ay) * t) / l])
    falta = t - l
  }
  const [fx, fy] = pontos[pontos.length - 1]
  const semOsDoX = pingos.filter(([x, y]) => Math.hypot(x - fx, y - fy) > 2.2 * k)
  return (px, py, s, escala) => {
    let menor = Infinity
    for (const [x, y] of semOsDoX) menor = Math.min(menor, (px - x) ** 2 + (py - y) ** 2)
    tingir(s, ROTA, 0.95 * traco(Math.sqrt(menor), 0.55 * k, escala))
    const [x, y] = [px - fx, py - fy]
    if (Math.max(Math.abs(x), Math.abs(y)) < 2 * k) {
      const fora = Math.max(0, Math.max(Math.abs(x), Math.abs(y)) - 1.35 * k)
      tingir(s, [0xa2, 0x40, 0x34], traco(Math.min(Math.abs(x - y), Math.abs(x + y)) * 0.707 + fora, 0.56 * k, escala))
    }
  }
}

/** A rosa dos ventos: quatro pontas compridas, meio claras e meio escuras, quatro curtas e o anel. */
export function rosaDosVentos(cx: number, cy: number, r: number): Risco {
  return (px, py, s, escala) => {
    const [x, y] = [px - cx, py - cy]
    const longe = Math.hypot(x, y)
    if (longe > r + 1) return
    tingir(s, COSTA, 0.6 * traco(longe - r * 0.62, 0.26, escala))
    // Dobrada em oitavos: cada ponta é um triângulo fino; `lado` diz qual metade dela.
    const a = Math.atan2(y, x)
    for (const [giro, alcance, base, forca] of [[Math.PI / 4, r * 0.62, 0.34, 0.6], [0, r, 0.3, 0.95]] as const) {
      const q = a - giro - Math.round((a - giro) / QUARTO) * QUARTO
      const [ao, de] = [Math.cos(q) * longe, Math.sin(q) * longe]
      const larga = base * r * (1 - ao / alcance)
      const d = Math.max(Math.abs(de) - larga * Math.min(1, ao / (0.24 * r)), -ao)
      const k = traco(d + 0.4, 0.4 + Math.min(0, d + 0.4) * -1, escala)
      if (k > 0 && ao > 0 && ao < alcance) tingir(s, de > 0 ? COSTA : misturar(COSTA, PAPEL_DO_MAPA, 0.55), forca * k)
    }
  }
}

// ---------- a adaga ----------

const ACO: MaterialDaPeca = { classe: 'metal', rgb: [0xac, 0xb2, 0xb4] }
const LATAO: MaterialDaPeca = { classe: 'metal', rgb: [0xa8, 0x88, 0x4c] }
const COURO_DO_CABO: Rgb = [0x64, 0x42, 0x30]

/** A adaga deitada: a ponta para a esquerda do lugar, a lâmina de duas faces, a guarda, o cabo enrolado e o pomo. */
function adaga(c: ContextoDoMovel, cena: Cena, q: Lugar, sem: number): void {
  const por = porNoLugar(c, cena, q)
  const luz = luzNaCoisa(c.giro, q.ang)
  const lamina = poligono([[-8.2, 0], [-6.2, -0.85], [0, -1.15], [0, 1.15], [-6.2, 0.85]])
  const cabo = caixa(1, -0.85, 5, 0.85, 0.5)
  const sombra = { dist: 1.2, forca: 0.42, suave: 0.7 }
  for (const f of [lamina, cabo]) cena.sombras.push({ forma: levada(f, q), z: 2, forca: 0.26 })
  por(lamina, ACO, {
    bisel: 0,
    contorno: 0.16,
    metal: 0,
    semente: sem,
    projeta: sombra,
    textura: noLugar(q, (px, py, s, escala) => {
      s[3] += claridade(luz, 0, py < 0 ? 0.5 : -0.5) + ruido(px * 0.6 + sem, py) * 0.08 + 0.14 * traco(py, 0.24, escala)
    }),
  })
  por(cabo, liso(COURO_DO_CABO), {
    tabua: 0,
    bisel: 0.3,
    contorno: 0.24,
    semente: sem + 1,
    projeta: sombra,
    textura: noLugar(q, (px, py, s) => {
      s[3] += claridade(luz, 0, inclinacaoDoRolo(py / 1) * 0.6) + 0.12 * Math.sin((px + py * 0.5) * 4.4)
    }),
  })
  por(caixa(-0.4, -2.5, 1, 2.5, 0.6), LATAO, { bisel: 0.5, contorno: 0.24, metal: 0.26, semente: sem + 2, projeta: sombra })
  por(elipse(5.7, 0, 1.25, 1.25), LATAO, { bisel: 0.8, contorno: 0.24, metal: 0.26, semente: sem + 3, projeta: sombra })
}

// ---------- o mapa de ilha ----------

const ILHA = ilha(-2.4, 0.4, 9, 6, 0.7)
const ILHOTA = ilha(9.4, 5, 2.3, 1.5, 2.2, 0.8)
const PEDRA_NO_MAR = ilha(-12.2, -6.2, 1.6, 1.1, 1.1, 0.8)

const desenhoDaIlha: Risco = (x, y, s, escala) => {
  tingirCosta(Math.min(ILHA(x, y), ILHOTA(x, y), PEDRA_NO_MAR(x, y)) + ruido(x * 0.9, y * 0.9) * 0.7, s, escala)
}

export const montarMapaAberto: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DO_MAPA, (cena) => {
    cena.corDoPiso = ESCURO_DO_PAPEL
    folhaDoMapa(c, cena, 16.8, 9.7, 9601, [
      desenhoDaIlha,
      morro(-7.4, -1.1, 0.85),
      morro(-3.6, -2.5, 1),
      morro(0.2, -1.9, 0.8),
      mato(-8.4, 1),
      mato(1.4, 3.4),
      mato(-3.6, 4),
      rota([[-10.4, 4.4], [-6.6, 3], [-2.6, 2.3], [0.6, 1.6], [2.8, 0.4], [4.6, -1]]),
      rosaDosVentos(11.2, -5.4, 3.3),
    ])
    pontaEnrolada(c, cena, -1, 17, 10.3, 2.2, 9611)
    pontaEnrolada(c, cena, 1, 17, 10.3, 2.2, 9621)
    adaga(c, cena, { x: 12, y: 7.2, ang: 0.42 }, 9631)
  })
}

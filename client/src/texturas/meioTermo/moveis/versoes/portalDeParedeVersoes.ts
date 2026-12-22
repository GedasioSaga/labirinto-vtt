/**
 * As VERSÕES do PORTAL DE PAREDE (22/12/2026, item 16 do goal): violeta com cristais, rubro em ferro com chifres, dourado
 * com colunas e o apagado. A de partida (ciano, em pedra lavrada) é o `montarPortalDeParede` de `../portalDeParede.ts`.
 *
 * Trocar só a cor da luz não bastava: a 25% as quatro viravam a mesma peça. Cada uma tem outra silhueta. A VIOLETA é pedra
 * bruta com os cristais saindo dos lados. A RUBRA é um arco de ferro com dois chifres que avançam para quem chega. A
 * DOURADA tem uma coluna em cada ponta, com a rosácea de ouro no capitel, os raios embutidos na pedra e os degraus em
 * meia-lua. A APAGADA é a de partida em ruína: o fecho escorregou, um bloco rachou e o vão ficou cinza.
 */
import { hash, rgb, type Rgb } from '../../../ruido'
import { LILAS, fazerCristal, texturaDoCristal, type CristalEscrito, type EscadaDoCristal } from '../../../../carimbos/pintados/_cristais'
import { caixa, dentroDe, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { liso, luzNaCoisa } from '../apoioDosLivrosEPapeis'
import { girada, passo } from '../fossoDeArena'
import { acesa, DOURADO, entre, porLuz, RUBRO, VIOLETA, type TintaDaLuz } from '../apoioDosPortaisDeLuz'
import { assentar, ateABoca, BOCA, comLuz, DEGRAU_DE_BAIXO, DEGRAU_DE_CIMA, ESCURO_DO_PORTAL, montarPortal, naMoldura, nosDegraus, porDegraus, vao, type PedraLavrada } from '../portalDeParede'
import type { VersoesDesenhadas } from '.'

const PE_RETO = poligono([[-61, 4], [61, 4], [60.4, 30.4], [-60.4, 30.4]])

// ---------- violeta: pedra bruta e cristais ----------

const BRUTAS: readonly PedraLavrada[] = [
  { cantos: [[-72, -25], [-52, -29.6], [-28, -30.2], [-25, -8], [-34, 6], [-58, 9.4], [-73, 3]], sem: 111, tom: 0.92, gasta: 3.4 },
  { cantos: [[27, -30], [55, -30.4], [72.6, -22], [71, 4], [52, 10], [32, 6], [25.6, -10]], sem: 118, tom: 0.98, gasta: 3.4 },
]
const FECHO_BRUTO: readonly PedraLavrada[] = [{ cantos: [[-27, -28.4], [-9, -30.8], [22, -30], [27.4, -22], [21, -11.4], [-8, -12.4], [-22, -10.6]], sem: 125, tom: 1.03, gasta: 3 }]

/** Os cristais dos lados, do mais fundo para o da frente, e os três do alto. */
const CRISTAIS: readonly CristalEscrito[] = [
  { x: -52, y: -12, rumo: 212, comprimento: 27, largura: 10, sobe: 24, roda: 12 },
  { x: 53, y: -13, rumo: -28, comprimento: 25, largura: 9, sobe: 28, roda: 40 },
  { x: -23, y: -17, rumo: 254, comprimento: 14, largura: 6.4, sobe: 48, roda: 20 },
  { x: 27, y: -18, rumo: 288, comprimento: 12.6, largura: 6, sobe: 50, roda: 5 },
  { x: -50, y: -3, rumo: 174, comprimento: 30, largura: 12.4, sobe: 18, roda: 34 },
  { x: 51, y: -1, rumo: 6, comprimento: 29, largura: 13, sobe: 16, roda: 16 },
  { x: -47, y: 5, rumo: 138, comprimento: 20, largura: 8, sobe: 30, roda: 4 },
  { x: 49, y: 5, rumo: 48, comprimento: 18, largura: 7, sobe: 34, roda: 28 },
]
/** As lascas que caíram nos degraus. */
const LASCAS: readonly CristalEscrito[] = [
  { x: -39, y: 25, rumo: 200, comprimento: 9, largura: 3.8, sobe: 0, roda: 10 },
  { x: 33, y: 14.6, rumo: 24, comprimento: 7.4, largura: 3.2, sobe: 0, roda: 30 },
  { x: 40, y: 26.6, rumo: 330, comprimento: 6, largura: 3, sobe: 0, roda: 18 },
  { x: -29, y: 12.8, rumo: 96, comprimento: 5.4, largura: 2.8, sobe: 0, roda: 0 },
]

/** O lilás dos cristais com os dois claros mais fundos: acesos pelo portal, os claros de lá estouravam em branco. */
const LILAS_ACESO: EscadaDoCristal = [LILAS[0], LILAS[1], LILAS[2], rgb('#b7a5cc'), rgb('#c6b5da'), rgb('#d2c6e0')]

/** O cristal nasce já na posição da tela e volta para a da coisa: assim as facetas pegam a luz certa em qualquer giro. */
function porCristalNaTela(c: ContextoDoMovel, cena: Cena, e: CristalEscrito, numero: number, acende: number): void {
  const giro = (Math.round(c.giro / 90) * Math.PI) / 2
  const p = fazerCristal(e, giro, numero)
  const pintar = texturaDoCristal(p, { escada: LILAS_ACESO, acende, pe: acende > 0.2 ? 0.05 : undefined, semFissura: e.largura < 5 })
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const textura: Textura = (u, v, x, y, q, s, escala) => pintar(u, v, x * co - y * si, x * si + y * co, q, s, escala)
  cena.partes.push(c.peca(girada(p.forma, 0, 0, -giro), liso(LILAS[2]), { bisel: 0.7, contorno: 0.12, semente: numero, textura, projeta: { dist: 1.2 + e.largura * 0.16, forca: 0.42, suave: 1.4 } }))
}

/** A pedra do violeta: a do mapa com um nada de lilás frio, para conversar com o cristal. */
const pedraArroxeada = (pedra: MaterialDaPeca): MaterialDaPeca => ({ ...pedra, rgb: entre(pedra.rgb, [0x7a, 0x72, 0x80], 0.35) })

const violeta = montarPortal({
  tinta: VIOLETA,
  sem: 12,
  pe: caixa(-72, -29, 71.6, 7, 7),
  degraus: (c, cena, tinta) => {
    porDegraus(c, cena, tinta, pedraArroxeada(c.m.pedra), [DEGRAU_DE_BAIXO.map((p) => ({ ...p, gasta: 4 })), DEGRAU_DE_CIMA.map((p) => ({ ...p, gasta: 4 }))], PE_RETO)
    LASCAS.forEach((e, i) => porCristalNaTela(c, cena, e, 160 + i, tinta === null ? 0 : 0.2))
  },
  moldura: (c, cena, tinta) => assentar(c, cena, BRUTAS, { material: pedraArroxeada(c.m.pedra), tinta, alcance: naMoldura, bisel: 3.4, sobe: 4.6, corta: vao(1.6) }),
  porCima: (c, cena, tinta) => {
    assentar(c, cena, FECHO_BRUTO, { material: pedraArroxeada(c.m.pedra), tinta, alcance: naMoldura, bisel: 3.4, sobe: 3 })
    CRISTAIS.forEach((e, i) => porCristalNaTela(c, cena, e, 140 + i, tinta === null ? 0.05 : 0.24))
  },
})

// ---------- rubro: ferro e chifres ----------

const OSSO_ESCURO: Rgb = rgb('#6c5b50')
const OSSO: Rgb = rgb('#b9a78a')
const OSSO_CLARO: Rgb = rgb('#d6cab2')

/** A linha mole que passa pelos pontos (Catmull-Rom), com `n` passos por trecho. */
function curva(pontos: readonly Ponto[], n: number): Ponto[] {
  const saida: Ponto[] = []
  const em = (i: number): Ponto => pontos[Math.max(0, Math.min(pontos.length - 1, i))]
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const [a, b, d, e] = [em(i - 1), em(i), em(i + 1), em(i + 2)]
    for (let j = 0; j < n; j += 1) {
      const t = j / n
      const eixo = (q: 0 | 1): number => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t)
      saida.push([eixo(0), eixo(1)])
    }
  }
  saida.push(pontos[pontos.length - 1])
  return saida
}

/** O lado da casinha da grade de distâncias do chifre (px): fina o bastante para a ponta não engrossar. */
const CASINHA = 0.7

/**
 * A distância de `forma` lida de uma grade, com a conta entre as casinhas. O motor pergunta a distância umas cinco vezes por
 * ponto da imagem, e a do chifre passa por vinte trechos de curva: perguntada direto, os dois chifres custavam mais do que
 * o resto do portal.
 */
function naGrade(forma: Forma): Forma {
  const [x0, y0, x1, y1] = [forma.b[0] - 2, forma.b[1] - 2, forma.b[2] + 2, forma.b[3] + 2]
  const largura = Math.ceil((x1 - x0) / CASINHA) + 2
  const altura = Math.ceil((y1 - y0) / CASINHA) + 2
  const grade = new Float32Array(largura * altura)
  for (let j = 0; j < altura; j += 1) for (let i = 0; i < largura; i += 1) grade[j * largura + i] = forma.d(x0 + i * CASINHA, y0 + j * CASINHA)
  return {
    b: forma.b,
    d(x, y) {
      const gx = Math.max(0, Math.min(largura - 1.001, (x - x0) / CASINHA))
      const gy = Math.max(0, Math.min(altura - 1.001, (y - y0) / CASINHA))
      const i = Math.floor(gx)
      const [fx, fy] = [gx - i, gy - Math.floor(gy)]
      const k = Math.floor(gy) * largura + i
      const emCima = grade[k] + (grade[k + 1] - grade[k]) * fx
      const embaixo = grade[k + largura] + (grade[k + largura + 1] - grade[k + largura]) * fx
      return emCima + (embaixo - emCima) * fy
    },
  }
}

/** Um chifre roliço, que afina do pé à ponta, com anéis no pé. */
function chifre(c: ContextoDoMovel, cena: Cena, pontos: readonly Ponto[], meia: number, sem: number): void {
  const eixo = curva(pontos, 4)
  const n = eixo.length - 1
  const grossa = eixo.map((_, i) => meia * (1 - i / n) ** 0.78 + 0.45)
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  /** Onde o ponto cai no chifre: ao longo dele (0 a 1), atravessado (-1 a 1) e o quanto o lado olha para a luz. */
  const lido = { t: 0, q: 0, luz: 0 }
  const ler = (x: number, y: number): number => {
    let menor = Infinity
    for (let i = 0; i < n; i += 1) {
      const [ax, ay] = eixo[i]
      const [dx, dy] = [eixo[i + 1][0] - ax, eixo[i + 1][1] - ay]
      const longe = Math.sqrt(dx * dx + dy * dy)
      const h = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (longe * longe)))
      const r = grossa[i] + (grossa[i + 1] - grossa[i]) * h
      const [px, py] = [x - ax - dx * h, y - ay - dy * h]
      const d = Math.sqrt(px * px + py * py) - r
      if (d >= menor) continue
      menor = d
      lido.t = (i + h) / n
      lido.q = Math.max(-1, Math.min(1, ((x - ax) * dy - (y - ay) * dx) / longe / r))
      lido.luz = (dy * lx - dx * ly) / longe
    }
    return menor
  }
  const forma = naGrade({
    b: [Math.min(...eixo.map(([x], i) => x - grossa[i])), Math.min(...eixo.map(([, y], i) => y - grossa[i])), Math.max(...eixo.map(([x], i) => x + grossa[i])), Math.max(...eixo.map(([, y], i) => y + grossa[i]))],
    d: ler,
  })
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    ler(x, y)
    const { t, q, luz } = lido
    const [de, para, k] = t < 0.55 ? [OSSO_ESCURO, OSSO, passo(0, 0.55, t)] : [OSSO, OSSO_CLARO, passo(0.55, 1, t)]
    for (let i = 0; i < 3; i += 1) s[i] = de[i] + (para[i] - de[i]) * k
    // Roliço: o lado que olha para a luz clareia, o outro escurece.
    s[3] += 0.32 * q * luz - 0.07 * q * q + 0.05 * ruido(t * 30 + sem, q * 2)
    if (t < 0.62) s[3] -= 0.2 * passo(0.45, 0.95, Math.sin(t * 62 + q * q * 1.6)) * (1 - t / 0.62)
  }
  cena.partes.push(c.peca(forma, liso(OSSO), { bisel: 0, contorno: 0.24, tabua: 0, semente: sem, textura, projeta: { dist: 5.5, forca: 0.36, suave: 1.8 } }))
}

/** O arco de ferro: uma ferradura larga em volta da boca, cortada na altura do degrau. */
const ARCO: Forma = menos(menos(elipse(0, BOCA.y, 63, 29.8), vao(1.8)), caixa(-90, 9.6, 90, 60))
const REBITES: readonly number[] = [188, 206, 226, 248, 292, 314, 334, 352]
/** Os chifres saem do ombro do arco, abrem e viram para quem chega. */
const CHIFRE: readonly Ponto[] = [[43, -20], [57, -25.4], [70, -20], [75.6, -5], [72, 11], [61, 22.6]]

const rubro = montarPortal({
  tinta: RUBRO,
  sem: 21,
  pe: caixa(-61, -29, 61, 9, 14),
  degraus: (c, cena, tinta) => {
    const escura: MaterialDaPeca = { ...c.m.pedra, rgb: entre(c.m.pedra.rgb, [0x6a, 0x5e, 0x5c], 0.6) }
    porDegraus(c, cena, tinta, escura, [DEGRAU_DE_BAIXO, DEGRAU_DE_CIMA], PE_RETO)
    // A quina de cada degrau é uma chapa de ferro pregada.
    for (const [x, y] of [[59, 28.6], [45, 18.6]] as const) {
      cena.partes.push(c.peca(caixa(-x, y - 2.1, x, y + 2, 0.8), c.m.metal, { bisel: 1, contorno: 0.2, semente: 71 + y, textura: comLuz(c.m.metal, tinta, nosDegraus) }))
      for (let i = 0; i < 6; i += 1) cena.partes.push(c.peca(elipse(-x + 5 + ((2 * x - 10) * i) / 5, y, 1.15, 1.15), c.m.metal, { bisel: 1.1, contorno: 0.24, semente: 81 + i, tom: 1.18 }))
    }
  },
  moldura: (c, cena, tinta) => {
    const luz = comLuz(c.m.metal, tinta, naMoldura)
    cena.partes.push(c.peca(ARCO, c.m.metal, {
      bisel: 3,
      contorno: 0.24,
      semente: 91,
      metal: 0.24,
      projeta: { dist: 4.6, forca: 0.36, suave: 1.6 },
      // A nervura: um friso alto no meio da ferradura, claro de um lado e escuro do outro.
      textura: (u, v, x, y, p, s, escala) => {
        luz(u, v, x, y, p, s, escala)
        const daBoca = ateABoca(x, y)
        s[3] += 0.16 * (1 - Math.min(1, Math.abs(daBoca - 6.2) / 1.1)) - 0.2 * (1 - Math.min(1, Math.abs(daBoca - 8) / 1))
      },
    }))
    REBITES.forEach((graus, i) => {
      const a = (graus * Math.PI) / 180
      cena.partes.push(c.peca(elipse(Math.cos(a) * 57.6, BOCA.y + Math.sin(a) * 25.2, 2.1, 2.1), c.m.metal, { bisel: 1.9, contorno: 0.3, semente: 100 + i, tom: 1.2, projeta: { dist: 0.9, forca: 0.3, suave: 0.6 } }))
    })
  },
  porCima: (c, cena, tinta) => {
    // O bico do meio, que segura a luz por cima como uma garra.
    cena.partes.push(c.peca(poligono([[-9, -30.6], [9, -30.6], [6.6, -20], [0, -9.6], [-6.6, -20]]), c.m.metal, { bisel: 2.8, contorno: 0.24, metal: 0.24, semente: 97, tom: 1.08, textura: comLuz(c.m.metal, tinta, naMoldura), projeta: { dist: 2.6, forca: 0.36, suave: 1.2 } }))
    chifre(c, cena, CHIFRE, 8.4, 131)
    chifre(c, cena, CHIFRE.map(([x, y]): Ponto => [-x, y]), 8.4, 137)
    // A bossa de ferro de onde o chifre sai: sem ela, a raiz aparecia redonda e cortada, como um toco.
    for (const lado of [-1, 1]) {
      cena.partes.push(c.peca(elipse(lado * 44.5, -20.4, 9, 9), c.m.metal, { bisel: 6.4, contorno: 0.28, semente: 141 + lado, metal: 0.24, textura: comLuz(c.m.metal, tinta, naMoldura), projeta: { dist: 2.2, forca: 0.36, suave: 1 } }))
    }
  },
})

// ---------- dourado: colunas, raios e degraus em meia-lua ----------

const OURO: MaterialDaPeca = { classe: 'metal', rgb: [0xbc, 0x92, 0x4e] }
const CREME: Rgb = [0xc8, 0xb8, 0x94]
/** A pedra do dourado: a do mapa puxada para o creme, um tom abaixo dele. No creme cheio, o chanfro estourava em branco. */
const pedraClara = (pedra: MaterialDaPeca): MaterialDaPeca => ({ ...pedra, rgb: entre(pedra.rgb, CREME, 0.38) })
const VERGA: readonly PedraLavrada[] = [
  { cantos: [[-60, -29.4], [-24.6, -30], [-24.6, 3], [-60, 3]], sem: 211, tom: 1 },
  { cantos: [[24.6, -30], [60, -29.4], [60, 3], [24.6, 3]], sem: 214, tom: 1.03 },
]
const FECHO_DO_SOL: readonly PedraLavrada[] = [{ cantos: [[-23.6, -30.6], [23.6, -30.6], [23.6, -12], [-23.6, -12]], sem: 219, tom: 1.02 }]
const COLUNA = { x: 65, y: -12.4, r: 13 } as const
/** As juntas dos degraus em meia-lua: o rumo de cada uma, do meio da boca (rad; 0 = para a frente). */
const JUNTAS_DE_BAIXO = [-1.02, -0.5, 0.06, 0.58, 1.06]
const JUNTAS_DE_CIMA = [-0.72, -0.12, 0.62]

/** Oito pétalas em bico, da ponta `fora` ao vale `dentro` (px). */
const rosacea = (x: number, y: number, fora: number, dentro: number): Forma =>
  poligono(Array.from({ length: 16 }, (_, i): Ponto => {
    const [a, r] = [(i / 16) * Math.PI * 2, i % 2 === 0 ? fora : dentro]
    return [x + Math.cos(a) * r, y + Math.sin(a) * r]
  }))

/** O degrau em meia-lua, com as juntas em leque. */
function meiaLua(c: ContextoDoMovel, cena: Cena, material: MaterialDaPeca, tinta: TintaDaLuz | null, rx: number, ry: number, juntas: readonly number[], tom: number, sem: number): void {
  const luz = comLuz(material, tinta, nosDegraus)
  const forma = dentroDe(elipse(0, 4, rx, ry), caixa(-80, 3, 80, 60))
  cena.partes.push(c.peca(forma, material, {
    bisel: 1.9,
    contorno: 0.2,
    tom,
    semente: sem,
    projeta: { dist: 2.8, forca: 0.34, suave: 1.2 },
    textura: (u, v, x, y, p, s, escala) => {
      luz(u, v, x, y, p, s, escala)
      const longe = Math.hypot(x, (y + 14) * 1.5)
      const rumo = Math.atan2(x, (y + 14) * 1.5)
      for (const junta of juntas) {
        const d = Math.abs(rumo - junta) * longe
        if (d < 1.1) s[3] -= 0.42 * (1 - d / 1.1)
      }
    },
  }))
}

const dourado = montarPortal({
  tinta: DOURADO,
  sem: 33,
  pe: caixa(-78.4, -28, 78.4, 3.2, 1.4),
  degraus: (c, cena, tinta) => {
    const clara: MaterialDaPeca = pedraClara(c.m.pedra)
    const chao = dentroDe(elipse(0, 4, 62, 26.6), caixa(-80, 3, 80, 60))
    cena.sombras.push(contato(chao, 0.34), { forma: chao, z: 7 })
    meiaLua(c, cena, clara, tinta, 62, 26.6, JUNTAS_DE_BAIXO, 0.97, 231)
    meiaLua(c, cena, clara, tinta, 47, 16.6, JUNTAS_DE_CIMA, 1.05, 237)
  },
  moldura: (c, cena, tinta) => {
    const clara: MaterialDaPeca = pedraClara(c.m.pedra)
    assentar(c, cena, VERGA, { material: clara, tinta, alcance: naMoldura, bisel: 2.2, sobe: 4.6, corta: vao(1.8) })
  },
  porCima: (c, cena, tinta) => {
    const clara: MaterialDaPeca = pedraClara(c.m.pedra)
    const ouroAceso = comLuz(OURO, tinta, naMoldura)
    assentar(c, cena, FECHO_DO_SOL, { material: clara, tinta, alcance: naMoldura, bisel: 2.2, sobe: 3 })
    // Os raios embutidos: um longo, um curto, abrindo da boca para fora.
    for (let i = -6; i <= 6; i += 1) {
      if (i === 0) continue
      const a = -Math.PI / 2 + i * 0.205
      const [de, ate] = [3.4, i % 2 === 0 ? 14 : 9.4]
      const em = (longe: number, ang: number): Ponto => [Math.cos(ang) * (BOCA.rx + longe * 1.5), BOCA.y + Math.sin(ang) * (BOCA.ry + longe)]
      cena.partes.push(c.peca(poligono([em(de, a - 0.05), em(ate, a), em(de, a + 0.05)]), OURO, { bisel: 0.8, contorno: 0.2, metal: 0.12, tom: 0.95, semente: 240 + i, textura: ouroAceso }))
    }
    // O sol do fecho.
    cena.partes.push(c.peca(elipse(0, -20.6, 6.4, 6.4), OURO, { bisel: 2.2, contorno: 0.22, metal: 0.08, tom: 0.9, semente: 260, textura: ouroAceso, projeta: { dist: 1, forca: 0.3, suave: 0.8 } }))
    porLuz(c, cena, elipse(0, -20.6, 3.2, 3.2), tinta === null ? OURO.rgb : tinta.alva, 261, acesa(tinta === null ? 0.3 : 0.95))
    for (const lado of [-1, 1]) {
      const [x, y] = [lado * COLUNA.x, COLUNA.y]
      cena.partes.push(c.peca(caixa(x - 13.4, y - 15.6, x + 13.4, y + 15.6, 1.4), clara, { bisel: 2, contorno: 0.2, semente: 271 + lado, tom: 0.9, textura: comLuz(clara, tinta, naMoldura), projeta: { dist: 4, forca: 0.32, suave: 1.4 } }))
      cena.partes.push(c.peca(elipse(x, y, COLUNA.r, COLUNA.r), clara, { bisel: 2.6, contorno: 0.2, semente: 281 + lado, tom: 0.97, textura: comLuz(clara, tinta, naMoldura), projeta: { dist: 2.6, forca: 0.36, suave: 1.2 } }))
      // A rosácea de ouro do capitel. Um aro com um botão no meio lia como caixa de som.
      cena.partes.push(c.peca(rosacea(x, y, 9.4, 5), OURO, { bisel: 2, contorno: 0.24, metal: 0.08, tom: 0.88, semente: 291 + lado, projeta: { dist: 1, forca: 0.32, suave: 0.8 } }))
      cena.partes.push(c.peca(elipse(x, y, 2.6, 2.6), OURO, { bisel: 1.8, contorno: 0.26, metal: 0.08, semente: 295 + lado, tom: 0.94 }))
    }
  },
})

// ---------- apagado: a moldura em ruína ----------

/** O bloco da esquerda rachou em dois; o da direita perdeu a quina de baixo. */
const RACHADOS: readonly PedraLavrada[] = [
  { cantos: [[-77.4, -28], [-54, -29.8], [-57, -19], [-51, -8], [-56, 0], [-53, 9], [-75.6, 9.8]], sem: 311, tom: 0.9, gasta: 2.6 },
  { cantos: [[-52, -30], [-28.4, -30], [-29, 8.6], [-51, 8.4], [-53.6, 0], [-48.6, -8], [-54.4, -19]], sem: 316, tom: 0.98, gasta: 2 },
  { cantos: [[28, -29.6], [77, -28.4], [76, -6], [69, -3], [64, 4], [55, 5], [51, 9.4], [28, 8.8]], sem: 322, tom: 0.94, gasta: 2.4 },
]
const FECHO_CAIDO: readonly PedraLavrada[] = [{ cantos: [[-24.6, -28], [25, -30.4], [23, -11], [-15, -8.4], [-21, -13]], sem: 331, tom: 1.02, gasta: 2.4 }]
const DEGRAU_QUEBRADO: readonly PedraLavrada[] = [
  { cantos: [[-47, 4], [-16.4, 4], [-17, 20.6], [-33, 20.4], [-38, 15], [-46.6, 14]], sem: 341, tom: 0.98, gasta: 2 },
  { cantos: [[-15.4, 4], [17.4, 4], [17.2, 20.8], [-15.8, 20.6]], sem: 342, tom: 1.02, gasta: 2.6 },
  { cantos: [[18.4, 4], [47, 4], [46.4, 12], [39, 20.6], [18.2, 20.8]], sem: 343, tom: 0.95, gasta: 2 },
]
/** O que se soltou: o meio, os meios lados e a volta. */
const PEDACOS: readonly (readonly [number, number, number, number, number])[] = [
  [66, 13, 6, 4.4, 0.5],
  [56.5, 17.5, 3.4, 2.6, 1.2],
  [-42, 19.6, 3.8, 2.8, 0.3],
  [27, 25, 2.6, 2, 2],
  [-8, 24.6, 2, 1.6, 0.8],
]

const apagado = montarPortal({
  tinta: null,
  sem: 44,
  pe: caixa(-76.8, -29, 75, 6, 2),
  degraus: (c, cena) => porDegraus(c, cena, null, c.m.pedra, [DEGRAU_DE_BAIXO.map((p) => ({ ...p, gasta: 3.4, tom: (p.tom ?? 1) * 0.95 })), DEGRAU_QUEBRADO], PE_RETO),
  moldura: (c, cena) => assentar(c, cena, RACHADOS, { material: c.m.pedra, tinta: null, alcance: naMoldura, bisel: 2.6, sobe: 4.6, sulco: true, corta: vao(2) }),
  porCima: (c, cena) => {
    // A fuligem que a luz deixou na pedra em volta da boca.
    porLuz(c, cena, vao(15), ESCURO_DO_PORTAL, 351, (_u, _v, x, y, _p, s) => {
      const d = ateABoca(x, y)
      s[5] = d < 1.5 ? 0 : 0.42 * (1 - passo(1.5, 14 + 9 * ruido(x * 0.11, y * 0.16 + 5), d))
    })
    assentar(c, cena, FECHO_CAIDO, { material: c.m.pedra, tinta: null, alcance: naMoldura, bisel: 2.6, sobe: 4, sulco: true })
    PEDACOS.forEach(([x, y, a, b, volta], i) => {
      const cantos = Array.from({ length: 6 }, (_, k): Ponto => {
        const t = (k / 6) * Math.PI * 2 + 0.3
        const r = 0.82 + 0.34 * hash(i, k, 371)
        return [Math.cos(t) * a * r, Math.sin(t) * b * r]
      })
      const forma = girada(poligono(cantos.map(([px, py]): Ponto => [x + px, y + py])), x, y, volta)
      cena.sombras.push(contato(forma, 0.3), { forma, z: b * 1.6 })
      cena.partes.push(c.peca(forma, c.m.pedra, { bisel: Math.min(2.2, b * 0.7), contorno: 0.2, semente: 361 + i, tom: 0.96 + 0.1 * hash(i, 3, 372), projeta: { dist: 1.6, forca: 0.32, suave: 0.8 } }))
    })
  },
})

export const versoesDoPortalDeParede: VersoesDesenhadas = { violeta, rubro, dourado, apagado }

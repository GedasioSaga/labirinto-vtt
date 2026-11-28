/**
 * ESFERA ARMILAR de cima com volume (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`;
 * temas Clockpunk, Torre do relógio, observatório e gabinete de sábio): o instrumento de anéis de latão em volta do
 * globinho, de pé num suporte de quatro pernas curvas de madeira.
 *
 * Visto de cima, com o eixo dos polos apontado para o alto: o ANEL DO HORIZONTE (o largo, de latão, com os graus
 * gravados e as quatro marcas dos rumos) e as PERNAS curvas com as sapatas, parados; por dentro, girando juntos em volta
 * do eixo: o EQUADOR (com as horas gravadas), a FAIXA DA ECLÍPTICA (inclinada, por isso um nada oval de cima, com os
 * doze signos marcados), os dois COLUROS (os anéis de pé pelos polos, que de cima são a cruz), o CÍRCULO POLAR e o
 * GLOBINHO visto do polo (o mar, as terras e a calota branca).
 *
 * ARMILAR (a 1ª, a de `MONTADORES`, `montarEsferaArmilarInteira`): os anéis de dentro giram pelo animador `girar`
 * (`ANIMACAO_DO_ESFERA_ARMILAR`, `montarEsferaArmilarQueMexe` por cima de `montarEsferaArmilar`). PLANETÁRIO
 * (`versoes/esferaArmilarVersoes.ts`): o mesmo suporte e o mesmo anel, com o SOL de latão aceso no meio e quatro braços
 * com os planetas (a Terra com a Lua), cada braço com o próprio período (`PECAS_QUE_GIRAM_DA_ESFERA_ARMILAR`). As
 * sombras dos anéis ficam na parte parada (como na engrenagem): a luz não gira junto.
 *
 * Na 3/4 (perfil derivado): o anel do horizonte, os anéis e o globinho sobem juntos (as sombras soltas a 0,62 casa,
 * um tampo fino); as pernas e as sapatas ficam no chão.
 *
 * O desenho é feito em 84 x 84 px (1,5 casa) e escala inteiro com o menor lado, centrado; o pivô é o meio da pegada.
 * Materiais: `aneis` (os anéis, os braços e o sol: metal) e `base` (as pernas: madeira). O mar, as terras, a calota e
 * os planetas são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import { anel, barra, cadeia, dentroDe, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'

const LADO_DO_DESENHO = 84
const GRAUS = Math.PI / 180
const PIVO = { x: 0.5, y: 0.5 } as const
/** A altura do anel do horizonte na 3/4. */
const ALTURA_DOS_ANEIS = 0.62 * G
const HORIZONTE = { fora: 35, dentro: 29.4 } as const
const EQUADOR = { fora: 27.3, dentro: 25.4 } as const
const GLOBO = 6.4

/** Os anéis de dentro dão a volta em 20 s. */
export const ANIMACAO_DO_ESFERA_ARMILAR: AnimacaoDoMovel = { animador: 'girar', pivo: PIVO, periodoMs: 20000 }

const MAR: MaterialDaPeca = { classe: 'liso', rgb: [0x5e, 0x7c, 0x84] }
const TERRA: MaterialDaPeca = { classe: 'liso', rgb: [0x9c, 0x8a, 0x64] }
const CALOTA: MaterialDaPeca = { classe: 'liso', rgb: [0xe8, 0xe6, 0xde] }
const GRAVADO: MaterialDaPeca = { classe: 'metal', rgb: [0x4a, 0x3c, 0x2c] }
const SOL: Rgb = [0xe2, 0xb2, 0x66]
const ESCURO_DA_ESFERA: Rgb = [0x4c, 0x40, 0x37]

/** Os planetas do planetário: o raio da órbita, o do planeta, a cor, o ângulo de partida e o período. */
const PLANETAS: readonly { readonly orbita: number; readonly raio: number; readonly cor: Rgb; readonly angulo: number; readonly periodoMs: number; readonly lua?: boolean }[] = [
  { orbita: 10.5, raio: 1.6, cor: [0x9a, 0x94, 0x8c], angulo: 30, periodoMs: 6000 },
  { orbita: 15.5, raio: 2.3, cor: [0xd6, 0xc6, 0x9c], angulo: 160, periodoMs: 10000 },
  { orbita: 21, raio: 2.5, cor: [0x5e, 0x7e, 0x86], angulo: 250, periodoMs: 16000, lua: true },
  { orbita: 26.4, raio: 2, cor: [0xa0, 0x64, 0x4c], angulo: 340, periodoMs: 30000 },
]

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w, c.h) / LADO_DO_DESENHO

function deLatao(c: ContextoDoMovel, cena: Cena, forma: Forma, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, c.m.aneis, { tabua: 0, bisel: 0.7 * k, tom: 1.02, metal: 0.58, contorno: 0.3, projeta: { dist: 0.8 * k, forca: 0.32 }, semente, ...extra }))
}

/** `n` riscos gravados em volta do meio, do raio r0 ao r1 (uma forma só, o risco mais perto pelo ângulo). */
function riscos(r0: number, r1: number, n: number, larg: number, fase = 0): Forma {
  const passo = (2 * Math.PI) / n
  return {
    // A caixa justa: a maior peça do móvel (a que dá a cor da frente na 3/4) tem de ser o anel, não a gravação.
    b: [-r1, -r1, r1, r1],
    d(x, y) {
      const a = fase + Math.round((Math.atan2(y, x) - fase) / passo) * passo
      const ao = x * Math.cos(a) + y * Math.sin(a)
      return Math.max(Math.abs(-x * Math.sin(a) + y * Math.cos(a)) - larg / 2, r0 - ao, ao - r1)
    },
  }
}

/** A brasa mansa do sol de latão: clara no meio, acesa de leve (não pega sombra). */
function texSol(raio: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const t = Math.min(1, Math.hypot(x + raio * 0.3, y + raio * 0.3) / (raio * 1.4))
    s[0] = SOL[0] * (1.06 - 0.2 * t)
    s[1] = SOL[1] * (1.06 - 0.24 * t)
    s[2] = SOL[2] * (1.04 - 0.28 * t)
    s[4] = 0.4
  }
}

// ---------- a parte parada ----------

/** As quatro pernas curvas de madeira com as sapatas (só o pedaço de fora do anel aparece de cima) e as sombras. */
function pernas(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  for (let i = 0; i < 4; i += 1) {
    const a = (45 + i * 90) * GRAUS
    const em = (r: number, desvio: number): Ponto => [(Math.cos(a) * r - Math.sin(a) * desvio) * k, (Math.sin(a) * r + Math.cos(a) * desvio) * k]
    const perna = cadeia([em(31.5, 0), em(35.5, 1.2), em(38.6, 0.6)], 1.9 * k)
    const [sx, sy] = em(39.4, -0.4)
    const sapata = uniao(elipse(sx, sy, 2.4 * k, 2.4 * k), elipse(em(37.8, -2)[0], em(37.8, -2)[1], 1.1 * k, 1.1 * k))
    cena.sombras.push(contato(uniao(perna, sapata), 0.3))
    cena.partes.push(c.peca(perna, c.m.base, { tabua: 0, eixo: a, bisel: 1 * k, tom: 0.92, contorno: 0.3, projeta: { dist: 0.6 * k, forca: 0.3 }, semente: 47000 + i }))
    cena.partes.push(c.peca(sapata, c.m.base, { tabua: 0, eixo: a, bisel: 1.1 * k, tom: 0.84, contorno: 0.3, semente: 47010 + i }))
  }
}

/** O anel do horizonte: o latão largo, os graus gravados, as quatro marcas dos rumos; e as sombras soltas dos anéis. */
function horizonte(c: ContextoDoMovel, cena: Cena, sombraDeDentro: Forma): void {
  const k = reguaDe(c)
  const z = ALTURA_DOS_ANEIS * k
  cena.sombras.push({ forma: anel(0, 0, HORIZONTE.fora * k, HORIZONTE.fora * k, HORIZONTE.dentro * k, HORIZONTE.dentro * k), z, solta: true, suave: 1.6 * k, forca: 0.3 })
  cena.sombras.push({ forma: sombraDeDentro, z, solta: true, suave: 1.6 * k, forca: 0.26 })
  // O tampo que leva os anéis na 3/4: um pingo no meio (todas as peças centradas caem nele, o menor), mas com a caixa
  // indo até o sul do anel, para a 3/4 desenhá-lo DEPOIS dos tampos das sombras (a frente delas fica por baixo dos anéis).
  cena.sombras.push({ forma: { b: [-0.5 * k, -0.5 * k, 0.5 * k, (HORIZONTE.fora + 1) * k], d: (x, y) => Math.hypot(x, y) - 0.5 * k }, z, solta: true, forca: 0 })
  const aro = anel(0, 0, HORIZONTE.fora * k, HORIZONTE.fora * k, HORIZONTE.dentro * k, HORIZONTE.dentro * k)
  deLatao(c, cena, aro, 47100, { bisel: 1.4 * k })
  cena.partes.push(c.peca(dentroDe(riscos((HORIZONTE.fora - 2.2) * k, (HORIZONTE.fora - 1.2) * k, 72, 0.4 * k), aro), GRAVADO, { bisel: 0, contorno: 0, alfa: 0.5, semente: 47101 }))
  cena.partes.push(c.peca(anel(0, 0, (HORIZONTE.fora - 2.6) * k, (HORIZONTE.fora - 2.6) * k, (HORIZONTE.fora - 3) * k, (HORIZONTE.fora - 3) * k), GRAVADO, { bisel: 0, contorno: 0, alfa: 0.4, semente: 47102 }))
  for (let i = 0; i < 4; i += 1) {
    const a = i * 90 * GRAUS - 90 * GRAUS
    const ponta = (r: number, w: number): Ponto => [(Math.cos(a) * r - Math.sin(a) * w) * k, (Math.sin(a) * r + Math.cos(a) * w) * k]
    cena.partes.push(c.peca(poligono([ponta(HORIZONTE.dentro + 0.6, -1.2), ponta(HORIZONTE.fora - 3.4, 0), ponta(HORIZONTE.dentro + 0.6, 1.2)]), GRAVADO, { bisel: 0, contorno: 0, alfa: 0.55, semente: 47103 + i }))
  }
}

/** A parte parada da ARMILAR: as pernas, o anel do horizonte e as sombras dos anéis de dentro e do globinho. */
export const montarEsferaArmilar: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DA_ESFERA
  pernas(c, cena)
  horizonte(c, cena, uniao(anel(0, 0, EQUADOR.fora * k, EQUADOR.fora * k, EQUADOR.dentro * k, EQUADOR.dentro * k), elipse(0, 0, GLOBO * k, GLOBO * k)))
}

// ---------- a parte que gira ----------

/** O globinho visto do polo: o mar, as terras (manchas sorteadas em volta), a calota branca e o pino do eixo. */
function globinho(c: ContextoDoMovel, cena: Cena): void {
  const k = reguaDe(c)
  const r = GLOBO * k
  const globo = elipse(0, 0, r, r)
  cena.partes.push(c.peca(globo, MAR, { tabua: 0, bisel: r * 0.7, tom: 1, contorno: 0.3, projeta: { dist: 1 * k, forca: 0.32 }, semente: 47200 }))
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * 2 * Math.PI + hash(i, 4720, 1) * 0.9
    const pontos: Ponto[] = []
    for (let j = 0; j < 7; j += 1) {
      const b = (j / 7) * 2 * Math.PI
      const rr = (1.1 + hash(i, j, 4721) * 0.9) * k
      pontos.push([Math.cos(a) * 4.2 * k + Math.cos(b) * rr * 1.3, Math.sin(a) * 4.2 * k + Math.sin(b) * rr])
    }
    cena.partes.push(c.peca(dentroDe(poligono(pontos), globo), TERRA, { tabua: 0, bisel: 0.3 * k, tom: 1, contorno: 0.12, semente: 47201 + i }))
  }
  cena.partes.push(c.peca(elipse(0, 0, 2 * k, 2 * k), CALOTA, { tabua: 0, bisel: 0.8 * k, tom: 1, contorno: 0.16, semente: 47206 }))
  deLatao(c, cena, elipse(0, 0, 0.8 * k, 0.8 * k), 47207, { bisel: 0.5 * k, tom: 1.16 })
}

/** Os anéis de dentro da ARMILAR que giram juntos: os coluros, a eclíptica, o equador, o círculo polar e o globinho. */
export const montarEsferaArmilarQueMexe: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DA_ESFERA
  const R = EQUADOR.fora - 0.4
  deLatao(c, cena, menos(uniao(barra(-R * k, 0, R * k, 0, 1.5 * k), barra(0, -R * k, 0, R * k, 1.5 * k)), elipse(0, 0, GLOBO * k, GLOBO * k)), 47300, { bisel: 0.4 * k, tom: 0.92 })
  const ecliptica = menos(elipseGirada(0, 0, 24.4 * k, 22.4 * k, 32 * GRAUS), elipseGirada(0, 0, 21.4 * k, 19.5 * k, 32 * GRAUS))
  deLatao(c, cena, ecliptica, 47301, { bisel: 0.6 * k, tom: 1.08 })
  cena.partes.push(c.peca(dentroDe(riscos(19 * k, 25 * k, 12, 0.5 * k, 15 * GRAUS), ecliptica), GRAVADO, { bisel: 0, contorno: 0, alfa: 0.55, semente: 47302 }))
  const equador = anel(0, 0, EQUADOR.fora * k, EQUADOR.fora * k, EQUADOR.dentro * k, EQUADOR.dentro * k)
  deLatao(c, cena, equador, 47303, { bisel: 0.6 * k })
  cena.partes.push(c.peca(dentroDe(riscos(EQUADOR.dentro * k, EQUADOR.fora * k, 24, 0.4 * k), equador), GRAVADO, { bisel: 0, contorno: 0, alfa: 0.45, semente: 47304 }))
  deLatao(c, cena, anel(0, 0, 10.6 * k, 10.6 * k, 9.4 * k, 9.4 * k), 47305, { bisel: 0.4 * k, tom: 0.98 })
  globinho(c, cena)
}

/** ARMILAR inteira (a 1ª, a de `MONTADORES` e a de "menos movimento"). */
export const montarEsferaArmilarInteira: MontarMovel = (c, cena) => {
  montarEsferaArmilar(c, cena)
  montarEsferaArmilarQueMexe(c, cena)
}

// ---------- o planetário ----------

/** A parte parada do PLANETÁRIO: as pernas, o anel do horizonte e o sol de latão aceso no meio. */
export const montarEsferaArmilarPlanetarioParado: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DA_ESFERA
  pernas(c, cena)
  horizonte(c, cena, elipse(0, 0, 6 * k, 6 * k))
  const sol = elipse(0, 0, 6 * k, 6 * k)
  cena.partes.push(c.peca(sol, c.m.aneis, { tabua: 0, bisel: 3 * k, tom: 1.1, metal: 0.6, contorno: 0.28, textura: texSol(6 * k), projeta: { dist: 1 * k, forca: 0.3 }, semente: 47400 }))
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * 2 * Math.PI + 22.5 * GRAUS
    cena.partes.push(c.peca(dentroDe(barra(Math.cos(a) * 2.4 * k, Math.sin(a) * 2.4 * k, Math.cos(a) * 5.4 * k, Math.sin(a) * 5.4 * k, 0.4 * k), sol), GRAVADO, { bisel: 0, contorno: 0, alfa: 0.3, semente: 47401 + i }))
  }
}

/** Um braço do planetário (a peça que gira): a vara de latão, o pé do planeta, o planeta e, na Terra, a Lua. */
function bracoDoPlaneta(i: number): MontarMovel {
  return (c, cena) => {
    const k = reguaDe(c)
    const p = PLANETAS[i]
    if (p === undefined) return
    cena.corDoPiso = ESCURO_DA_ESFERA
    const a = p.angulo * GRAUS
    const [x, y] = [Math.cos(a) * p.orbita * k, Math.sin(a) * p.orbita * k]
    deLatao(c, cena, barra(Math.cos(a) * 6.6 * k, Math.sin(a) * 6.6 * k, x, y, 1.1 * k), 47500 + i * 10, { bisel: 0.3 * k, tom: 0.96 })
    deLatao(c, cena, elipse(x, y, (p.raio + 0.7) * k, (p.raio + 0.7) * k), 47501 + i * 10, { bisel: 0.4 * k, tom: 0.9 })
    const planeta: MaterialDaPeca = { classe: 'liso', rgb: p.cor }
    cena.partes.push(c.peca(elipse(x, y, p.raio * k, p.raio * k), planeta, { tabua: 0, bisel: p.raio * 0.75 * k, tom: 1, contorno: 0.3, projeta: { dist: 0.9 * k, forca: 0.32 }, semente: 47502 + i * 10 }))
    if (p.lua === true) {
      const [lx, ly] = [x + Math.cos(a + 1.2) * 4.4 * k, y + Math.sin(a + 1.2) * 4.4 * k]
      deLatao(c, cena, barra(x, y, lx, ly, 0.6 * k), 47503 + i * 10, { bisel: 0.2 * k })
      cena.partes.push(c.peca(elipse(lx, ly, 1 * k, 1 * k), CALOTA, { tabua: 0, bisel: 0.7 * k, tom: 0.9, contorno: 0.3, projeta: { dist: 0.6 * k, forca: 0.3 }, semente: 47504 + i * 10 }))
    }
  }
}

/** PLANETÁRIO inteiro: a parte parada e os quatro braços em repouso. */
export const montarEsferaArmilarPlanetario: MontarMovel = (c, cena) => {
  montarEsferaArmilarPlanetarioParado(c, cena)
  PLANETAS.forEach((_, i) => bracoDoPlaneta(i)(c, cena))
}

/** Uma peça que gira em volta do meio da pegada: o montador dela e o animador `girar` com o período dela. */
export interface PecaQueGiraDaEsfera {
  readonly montar: MontarMovel
  readonly animacao: AnimacaoDoMovel
}

/** As peças que giram de cada versão, na ordem de desenho, e a parte parada que fica por baixo delas. */
export const PECAS_QUE_GIRAM_DA_ESFERA_ARMILAR: Readonly<Record<'armilar' | 'planetario', readonly PecaQueGiraDaEsfera[]>> = {
  armilar: [{ montar: montarEsferaArmilarQueMexe, animacao: ANIMACAO_DO_ESFERA_ARMILAR }],
  planetario: PLANETAS.map((p, i): PecaQueGiraDaEsfera => ({ montar: bracoDoPlaneta(i), animacao: { animador: 'girar', pivo: PIVO, periodoMs: p.periodoMs } })),
}
export const PARTES_PARADAS_DA_ESFERA_ARMILAR: Readonly<Record<'armilar' | 'planetario', MontarMovel>> = {
  armilar: montarEsferaArmilar,
  planetario: montarEsferaArmilarPlanetarioParado,
}

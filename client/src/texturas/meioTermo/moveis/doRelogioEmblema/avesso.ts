/**
 * O AVESSO do relógio de fachada (`../relogioEmblema.ts`): o mostrador visto de dentro, sem arco nem pilastras. O disco
 * enche a pegada. O vidro leitoso deixa passar a luz de fora; através dele aparecem, ESPELHADOS, os traços das horas, a
 * âncora (encostada no vidro, por isso mais nítida) e a flecha. Do lado de cá ficam o mancal com a porca do eixo, os dois
 * contrapesos curtos escondidos atrás dela e os dois pés de latão em que o aro assenta. Não é um objeto.
 *
 * 15/12/2026 (a crítica: o mostrador lia como placa de proibido, com quatro ponteiros): saíram as três travessas da
 * armação (uma delas cruzava o disco de 1 h a 7 h) e o peitoril de pedra (uma régua solta, mais larga que o aro); os
 * contrapesos encolheram para trás da porca e a flecha ficou tão nítida quanto a âncora, com a ponta no 5.
 */
import { hash, type Rgb } from '../../../ruido'
import { batida, escorrido, FERRUGEM, sujar, tingir as porTom } from '../canhaoColossal'
import { anel, barra, dentroDe, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, ruido } from '../motor'
import { limitar, suave, tingir } from '../pedraDeMuralha'
import { tomDoAro, tracosDasHoras } from './mostrador'
import { ARO, GRAUS, LUZ_X, LUZ_Y, VIDRO, type Obra } from './obra'
import { formaDaAncora, formaDaFlecha } from './ponteiros'

/** Quem olha por trás vê o ângulo do outro lado do eixo das doze. */
const espelhado = (graus: number): number => 180 - graus

// ---------- as cores da luz que atravessa ----------

/** O leite do vidro inteiro com a luz atrás: claro e pouco rosado, nunca o rosa de bala. */
const LEITE: Rgb = [0xf4, 0xcd, 0xd4]
const LEITE_NO_MEIO: Rgb = [0xe4, 0xbf, 0xc7]
const LEITE_NA_BEIRA: Rgb = [0xb0, 0x8f, 0x9b]
const VULTO: Rgb = [0x55, 0x3d, 0x4c]
const CHUMBO: Rgb = [0x6f, 0x50, 0x5f]
/** A luz rosada que lambe a beira do ferro do lado de cá. */
const RESVALO: Rgb = [0xb8, 0x8c, 0x98]

/** Os pés de latão: onde cada um pega o aro (de lado, em casas do desenho), a largura no aro e no chão. */
const PES = { em: 0.56, noAro: 0.15, noChao: 0.27 } as const
/** Os contrapesos, atrás da porca: até onde o braço vai e o raio da bolacha (o dos minutos é o maior). */
const CONTRAPESO_DOS_MINUTOS = { longe: 0.19, raio: 0.055 } as const
const CONTRAPESO_DAS_HORAS = { longe: 0.15, raio: 0.05 } as const
/** De onde vem o claro de fora, em casas do desenho: do alto, um pouco para a direita. */
const CLARO = { x: 0.3, y: -0.42 } as const

/**
 * O vidro inteiro, sem chumbos (15/12/2026, a segunda crítica: os cinco raios de chumbo vistos por trás liam como vidro
 * trincado, e o avesso não pede trinca; ela fica só no parado).
 */
function vidro(o: Obra, disco: Forma): void {
  const { g, q } = o
  o.por(disco, (x, y, s, p) => {
    const [cx, cy] = [x / g, y / g]
    const r = Math.sqrt(cx * cx + cy * cy)
    const doClaro = Math.hypot(cx - CLARO.x, (cy - CLARO.y) * 0.92)
    // De viés: a malha do ruído, em pé, aparecia como quadrados no vidro claro.
    const [u, v] = [(x * 0.82 + y * 0.57) / q, (y * 0.82 - x * 0.57) / q]
    const leite = ruido(u * 0.026 + 5, v * 0.026) * 0.6 + ruido(u * 0.085, v * 0.07 + 4) * 0.22
    const longe = limitar(doClaro / 1.75 + leite * 0.42, 0, 1)
    tingir(s, LEITE, 1)
    tingir(s, LEITE_NO_MEIO, suave(0.15, 0.7, longe) * 0.8)
    tingir(s, LEITE_NA_BEIRA, suave(0.72, 1.15, longe) * 0.55)
    // A poeira de dentro, rala: na metade de baixo e em línguas que descem.
    tingir(s, CHUMBO, 0.2 * suave(0.35, 1.3, cy) * suave(-0.25, 0.3, ruido(x * 0.045 / q, y * 0.06 / q)))
    tingir(s, CHUMBO, escorrido(x * 0.34 / q, y * 0.8 / q, suave(1.25, -0.2, cy + 0.2) * 0.8, p) * 0.16)
    tingir(s, VULTO, 0.5 * suave(VIDRO - 0.11, VIDRO, r))
    s[4] = 0.9
  }, { contorno: 0.2 })
}

/** O que está do lado de fora e só aparece como vulto: os traços, a âncora e a flecha. */
function vultos(o: Obra, horas: number, minutos: number, disco: Forma): void {
  const { g } = o
  const escuro = (_x: number, _y: number, s: Float32Array): void => {
    tingir(s, VULTO, 1)
    s[4] = 0.5
  }
  o.por(dentroDe(formaDaFlecha(espelhado(minutos), g), disco), escuro, { contorno: 0, suave: 0.016 * g, alfa: 0.86 })
  o.por(tracosDasHoras(g), escuro, { contorno: 0, suave: 0.014 * g, alfa: 0.86 })
  o.por(formaDaAncora(espelhado(horas), g), escuro, { contorno: 0, suave: 0.012 * g, alfa: 0.9 })
}

// ---------- o ferro do lado de cá ----------

/** O ferro contra a luz: escuro, com a batida da forja, a ferrugem e um fio rosado na beira que olha para o vidro. */
function ferroContraALuz(o: Obra, forma: Forma, tom: (x: number, y: number) => number, opcoes: { bisel?: number; projeta?: number } = {}): void {
  const { g, q, tons } = o
  o.por(forma, (x, y, s, p) => {
    porTom(s, tons.ferro, tom(x, y) + batida(x / q, y / q, p) * 0.6)
    sujar(s, FERRUGEM, 0.4 * suave(0.06, 0.32, ruido(x * 0.07 / q, y * 0.07 / q)))
    tingir(s, RESVALO, 0.42 * suave(2 * q, 0.3 * q, -forma.d(x, y)))
  }, { bisel: opcoes.bisel ?? 0, contorno: 0.34, projeta: { dist: (opcoes.projeta ?? 0.03) * g, forca: 0.3, suave: 0.03 * g } })
}

function aro(o: Obra): void {
  const { g, q, tons } = o
  const [r0, r1] = [VIDRO * g, ARO * g]
  o.por(anel(0, 0, r1, r1, r0, r0), (x, y, s, p) => {
    const r = Math.sqrt(x * x + y * y)
    const deFora = (x * LUZ_X + y * LUZ_Y) / r
    const t = (r - r0) / (r1 - r0)
    porTom(s, tons.ferragem, tomDoAro(t, deFora) * 0.62 + 0.02 + batida(x / q, y / q, p) * 0.6)
    sujar(s, [0x5a, 0x62, 0x60], 0.4 * suave(0.1, 0.9, y / r1) * suave(0, 0.3, ruido(x * 0.05 / q, y * 0.06 / q) + 0.1))
    // A luz do vidro na quina de dentro.
    tingir(s, RESVALO, 0.6 * suave(0.2, 0.02, t) * suave(1.4, -0.6, y / r1))
  }, { contorno: 0.36 })
  // As orelhas que chumbam o aro na parede, quatro, com a porca.
  for (const graus of [38, 142, 218, 322]) {
    const a = (graus + (hash(graus, 1, 5) - 0.5) * 6) * GRAUS
    const [c, sn] = [Math.cos(a), Math.sin(a)]
    const [de, ate] = [1.3 * g, 1.44 * g]
    ferroContraALuz(o, uniao(barra(c * de, sn * de, c * ate, sn * ate, 0.2 * g), elipse(c * ate, sn * ate, 0.1 * g, 0.1 * g)), (x, y) => 0.2 - (0.1 * ((x - c * ate) + (y - sn * ate))) / (0.1 * g), { bisel: 0.02 * g })
    porca(o, c * ate, sn * ate, 0.052 * g, 0.4 + graus)
  }
}

/** Uma porca sextavada, com cada face no seu tom e a ponta do parafuso no meio. */
function porca(o: Obra, cx: number, cy: number, r: number, giro: number): void {
  const pontos: Ponto[] = []
  for (let i = 0; i < 6; i += 1) pontos.push([cx + Math.cos(giro + (i * Math.PI) / 3) * r, cy + Math.sin(giro + (i * Math.PI) / 3) * r])
  ferroContraALuz(o, poligono(pontos), (x, y) => {
    const face = Math.round((Math.atan2(y - cy, x - cx) - giro - Math.PI / 6) / (Math.PI / 3))
    const a = giro + Math.PI / 6 + (face * Math.PI) / 3
    const fora = Math.hypot(x - cx, y - cy) / r
    return 0.26 + (fora > 0.62 ? 0.26 * (Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y) : 0.06)
  }, { bisel: 0.12 * r, projeta: 0.025 })
  const p = 0.42 * r
  ferroContraALuz(o, elipse(cx, cy, p, p), (x, y) => 0.32 + (0.3 * ((x - cx) * LUZ_X + (y - cy) * LUZ_Y)) / p, { projeta: 0.01 })
}

/** Um contrapeso: o braço que sai do eixo do lado contrário ao do ponteiro e a bolacha de ferro na ponta. */
function contrapeso(o: Obra, graus: number, longe: number, raio: number): void {
  const { g } = o
  const a = (graus + 180) * GRAUS
  const [c, sn] = [Math.cos(a), Math.sin(a)]
  const [px, py] = [c * longe * g, sn * longe * g]
  const doLado = -sn * LUZ_X + c * LUZ_Y
  ferroContraALuz(o, barra(c * 0.08 * g, sn * 0.08 * g, px, py, 0.062 * g), (x, y) => 0.22 + 0.16 * doLado * (-x * sn + y * c > 0 ? 1 : -1), { bisel: 0.014 * g, projeta: 0.04 })
  const r = raio * g
  ferroContraALuz(o, elipse(px, py, r, r), (x, y) => {
    const [dx, dy] = [x - px, y - py]
    const fora = Math.hypot(dx, dy) / r
    const deFora = (dx * LUZ_X + dy * LUZ_Y) / (r * Math.max(0.2, fora))
    return fora > 0.78 ? 0.24 + 0.3 * deFora : fora > 0.7 ? 0.04 : 0.2 + 0.07 * deFora
  }, { bisel: 0.02 * g, projeta: 0.05 })
  porca(o, px, py, 0.36 * r, graus * GRAUS)
}

/** O mancal, o cordão de solda e a porca grande do eixo. */
function eixo(o: Obra): void {
  const { g, tons } = o
  const r = 0.21 * g
  ferroContraALuz(o, elipse(0, 0, r, r), (x, y) => {
    const fora = Math.hypot(x, y) / r
    const deFora = (x * LUZ_X + y * LUZ_Y) / (r * Math.max(0.2, fora))
    return fora > 0.86 ? 0.28 + 0.3 * deFora : 0.2 + 0.06 * deFora
  }, { bisel: 0.02 * g, projeta: 0.05 })
  // A solda nova, em gomos desiguais e mais clara que o ferro velho.
  const solda = 0.15 * g
  o.por(anel(0, 0, solda, solda, solda - 0.034 * g, solda - 0.034 * g), (x, y, s) => {
    const volta = Math.atan2(y, x) * 5.2 + ruido(x * 0.1, y * 0.1) * 2
    const gomo = volta - Math.floor(volta)
    porTom(s, tons.ferro, 0.36 + 0.26 * (1 - Math.abs(gomo * 2 - 1)) + 0.16 * ((x * LUZ_X + y * LUZ_Y) / solda))
    sujar(s, [0x6a, 0x62, 0x78], 0.3)
  }, { contorno: 0.36 })
  porca(o, 0, 0, 0.112 * g, 0.22)
}

/** Os dois pés curtos de latão, presos na barriga do aro e abertos no chão. A sombra de baixo da 3/4 nasce no pé deles. */
function pes(o: Obra): void {
  const { g, q, tons } = o
  const chao = o.meiaAltura - 0.02
  const noAro = (x: number): number => Math.sqrt(Math.max(0, (ARO - 0.03) ** 2 - x * x))
  for (const lado of [-1, 1]) {
    const [a, b] = [PES.em - PES.noAro / 2, PES.em + PES.noAro / 2]
    const [c, d] = [PES.em - PES.noChao / 2, PES.em + PES.noChao / 2]
    const forma = poligono([[lado * a * g, noAro(a) * g], [lado * b * g, noAro(b) * g], [lado * d * g, chao * g], [lado * c * g, chao * g]])
    o.por(forma, (x, y, s, p) => {
      // O lado que olha para a luz (a esquerda) um pouco mais claro, e a quina de baixo no escuro do chão.
      const deLado = (lado * x - PES.em * g) / (0.5 * PES.noChao * g)
      porTom(s, tons.ferragem, 0.14 - 0.08 * deLado * lado - 0.1 * suave(noAro(PES.em) * g, chao * g, y) + batida(x / q, y / q, p) * 0.5)
      sujar(s, [0x5a, 0x62, 0x60], 0.3 * suave(0.1, 0.6, ruido(x * 0.06 / q, y * 0.06 / q)))
    }, { bisel: 0.02 * g, contorno: 0.36, projeta: { dist: 0.03 * g, forca: 0.3, suave: 0.03 * g } })
    porca(o, lado * PES.em * g, (noAro(PES.em) + 0.05) * g, 0.03 * g, 0.5)
  }
}

/** O avesso inteiro. `horas` e `minutos`: os ângulos dos ponteiros vistos de FRENTE, em graus. */
export function avesso(o: Obra, horas: number, minutos: number): void {
  const { g } = o
  // Encostado na parede: a sombra é a do aro, caída para a direita e para baixo.
  o.cena.sombras.push(contato(elipse(0.07 * g, 0.075 * g, (ARO + 0.02) * g, (ARO + 0.01) * g), 0.24))
  const disco = elipse(0, 0, (VIDRO + 0.02) * g, (VIDRO + 0.02) * g)
  vidro(o, disco)
  vultos(o, horas, minutos, disco)
  // Os pés antes do aro: a barriga dele cobre a pega de cada um.
  pes(o)
  aro(o)
  contrapeso(o, espelhado(minutos), CONTRAPESO_DOS_MINUTOS.longe, CONTRAPESO_DOS_MINUTOS.raio)
  contrapeso(o, espelhado(horas), CONTRAPESO_DAS_HORAS.longe, CONTRAPESO_DAS_HORAS.raio)
  eixo(o)
}

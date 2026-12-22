/**
 * VERSÕES DA CAMA DESFEITA (22/12/2026): revirada com o colchão torto, podre com furos, e a de casal. A de quem acabou
 * de levantar é a `camaDesfeita.ts`. O id de cada uma é o que o mapa grava.
 */
import { misturar, type Rgb } from '../../../ruido'
import { caixa, dentroDe, uniao, type Ponto } from '../formas'
import { contato } from '../motor'
import { QUARTO, type MontarMovel } from '../contexto'
import { porNoLugar, tufoDePalha, type Lugar } from '../apoioDosCaixotes'
import { porFiapos, rasgar } from '../tapeteRasgado'
import { derramado, madeiraDeAnos, pedacoNoChao } from '../apoioDosMoveisGastos'
import {
  ALTO_DO_COLCHAO, avesso, caidaEmLeque, contornoDoPano, corDaCoberta, fronha, lencolNoColchao, lisoDe, novaCama, PANO_DE_CAMA, porBarras, porColchao, porEstrado, porPontas, porTravesseiro, soABainha, sombraNoPano, texDoPano, volumeDasDobras,
  type Colchao, type Dobra,
} from '../apoioDaCamaDesfeita'
import { CORPO_DA_LARGURA } from '../camaDesfeita'

const COLCHAO_CRU: Rgb = [0xce, 0xc4, 0xac]

/** REVIRADA: o colchão torto para fora do estrado, o lençol arrancado e a coberta jogada no chão. */
const revirada: MontarMovel = (c, cena) => {
  const q = novaCama(c, cena, CORPO_DA_LARGURA * c.w, c.m.madeira)
  const { k, em, lv, av } = q
  const cor = corDaCoberta(c.m.cobertor)
  const L = cena.partes
  const P = c.peca
  porBarras(c, cena, q)
  porEstrado(c, cena, q)

  const [tx, ty] = em(0.235, 0.19)
  porTravesseiro(c, cena, { x: tx, y: ty, ang: 1.3, a: lv * 0.36, b: av * 0.078, mat: fronha(c.m.travesseiro), sem: 22, cova: [-0.2, 0.1, 2.6 * k], degrau: 2.4 * k })

  const [cx, cy] = em(0.64, 0.55)
  const colchao: Colchao = { x: cx, y: cy, ang: 0.17, a: lv * 0.46, b: av * 0.435, k, cor: COLCHAO_CRU, sem: 21, riscado: 0.6 }
  porColchao(c, cena, colchao)

  // O lençol arrancado: ainda preso do lado esquerdo, puxado para onde a coberta caiu.
  const [co, si] = [Math.cos(colchao.ang), Math.sin(colchao.ang)]
  const no = (fx: number, fy: number): Ponto => [cx + fx * colchao.a * co - fy * colchao.b * si, cy + fx * colchao.a * si + fy * colchao.b * co]
  const lencol = contornoDoPano([no(-1.05, 0.02), no(-0.62, -0.13), no(-0.1, 0), no(0.4, -0.12), no(0.86, 0.04), no(1.08, 0.3), no(0.95, 0.72), no(0.5, 0.9), no(0, 0.74), no(-0.5, 0.86), no(-1.06, 0.7), no(-0.96, 0.36)])
  const rugas: Dobra[] = [
    { a: no(-1, 0.1), m: no(-0.1, 0.06), b: no(0.9, 0.46), l0: 4 * k, l1: 5 * k, alto: 4 * k },
    { a: no(-0.98, 0.3), m: no(-0.2, 0.22), b: no(0.9, 0.56), l0: 3.6 * k, l1: 5 * k, alto: 4.2 * k },
    { a: no(-1, 0.52), m: no(-0.2, 0.4), b: no(0.86, 0.66), l0: 3.8 * k, l1: 4.6 * k, alto: 3.8 * k },
    { a: no(-0.7, 0.78), m: no(-0.2, 0.62), b: no(0.7, 0.78), l0: 3.6 * k, l1: 4.4 * k, alto: 3.6 * k },
    { a: no(0.3, -0.06), m: no(0.5, 0.1), b: no(0.98, 0.34), l0: 3 * k, l1: 4.2 * k, alto: 3.4 * k },
  ]
  L.push(P(lencol, lisoDe(PANO_DE_CAMA), {
    tabua: 0, bisel: 0, contorno: 0.16, semente: 85, projeta: { dist: 1.8 * k, forca: 0.32, suave: 1.2 * k },
    textura: texDoPano(c, { volume: volumeDasDobras(rugas, 0.7 * k, 23), sem: 23, luz: { topo: 4 * k, teto: 0.06 } }),
  }))

  // A coberta, arrastada: um punhado em cima do lençol que passa a barra e se abre no chão.
  const arrastada = contornoDoPano([
    em(0.36, 0.52), em(0.6, 0.455), em(0.9, 0.465), em(1.14, 0.45), em(1.35, 0.49), em(1.4, 0.545), em(1.5, 0.6), em(1.46, 0.67), em(1.51, 0.735), em(1.43, 0.8), em(1.42, 0.87),
    em(1.31, 0.905), em(1.24, 0.97), em(1.13, 0.955), em(1.02, 0.985), em(0.93, 0.89), em(0.87, 0.77), em(0.72, 0.68), em(0.5, 0.65), em(0.34, 0.6),
  ])
  const arrasto: Dobra[] = [
    { a: em(0.5, 0.5), m: em(1.0, 0.455), b: em(1.36, 0.495), l0: 3 * k, l1: 5 * k, alto: 4.6 * k },
    { a: em(0.42, 0.545), m: em(1.06, 0.5), b: em(1.5, 0.605), l0: 3 * k, l1: 5.6 * k, alto: 5.2 * k },
    { a: em(0.42, 0.59), m: em(1.05, 0.56), b: em(1.51, 0.735), l0: 3 * k, l1: 5.8 * k, alto: 5.4 * k },
    { a: em(0.52, 0.62), m: em(1.04, 0.63), b: em(1.42, 0.865), l0: 3 * k, l1: 5.6 * k, alto: 5 * k },
    { a: em(0.64, 0.645), m: em(1.0, 0.71), b: em(1.24, 0.965), l0: 3 * k, l1: 5.4 * k, alto: 4.8 * k },
    { a: em(0.74, 0.67), m: em(0.98, 0.78), b: em(1.02, 0.98), l0: 3 * k, l1: 4.6 * k, alto: 4.4 * k },
  ]
  cena.sombras.push(contato(arrastada, 0.36), { forma: arrastada, z: 4 * k })
  L.push(P(arrastada, lisoDe(cor), {
    tabua: 0, bisel: 1.4 * k, contorno: 0.12, semente: 86, projeta: { dist: 2.6 * k, forca: 0.4, suave: 1.5 * k },
    textura: texDoPano(c, {
      volume: volumeDasDobras(arrasto, 0.9 * k, 24), sem: 24, listras: [[2.6 * k, 0.75 * k]], corDaListra: avesso(cor), bainha: soABainha(arrastada, [em(1.12, 0.3), em(1.12, 0.7), em(0.96, 1.1)], [-lv * 2, 0]),
    }),
  }))
  // A ponta de cima, virada do avesso.
  const ponta = contornoDoPano([em(0.33, 0.53), em(0.52, 0.435), em(0.8, 0.445), em(0.98, 0.5), em(0.8, 0.545), em(0.66, 0.6), em(0.46, 0.65), em(0.33, 0.61)])
  L.push(P(ponta, lisoDe(avesso(cor)), {
    tabua: 0, bisel: 1.4 * k, contorno: 0.12, semente: 89, projeta: { dist: 2.2 * k, forca: 0.4, suave: 1.2 * k },
    textura: texDoPano(c, {
      volume: volumeDasDobras([{ a: em(0.36, 0.59), m: em(0.6, 0.5), b: em(0.96, 0.49), l0: 4 * k, l1: 3.6 * k, alto: 3.6 * k }, { a: em(0.42, 0.52), m: em(0.6, 0.45), b: em(0.8, 0.46), l0: 3 * k, l1: 3 * k, alto: 3 * k }], 0.7 * k, 25),
      sem: 25, luz: { teto: 0.08 }, listras: [[2.2 * k, 0.65 * k]], corDaListra: cor, bainha: soABainha(ponta, [em(0.3, 0.56), em(0.6, 0.475), em(1.1, 0.51)], [0, -av]),
    }),
  }))
  porPontas(c, cena, q)
}

// ---------- a podre ----------

const PANO_PODRE: Rgb = [0xae, 0xa0, 0x82]
const UMIDADE: Rgb = [0x6e, 0x5c, 0x42]
const MOFO: Rgb = [0x66, 0x68, 0x50]
/** A lã que ficou anos no úmido: a cor escolhida ainda se adivinha. */
const LA_PODRE: Rgb = [0x6c, 0x66, 0x5a]

/** PODRE: o colchão afundado e furado, com a palha saindo, a coberta em trapos e um poste da cabeceira no chão. */
const podre: MontarMovel = (c, cena) => {
  const mad = madeiraDeAnos(c.m.madeira, 0.72)
  const q = novaCama(c, cena, CORPO_DA_LARGURA * c.w, mad)
  const { k, em, lv, av, corpo: [, yC, xD] } = q
  const L = cena.partes
  const chao = porNoLugar(c, cena, { x: 0, y: 0, ang: 0 })
  // O poste que se soltou da cabeceira, e a palha que o vento levou.
  const meio = (xD + c.hw) / 2
  pedacoNoChao(c, cena, { x: meio + 0.8 * k, y: yC + 34 * k, ang: QUARTO + 0.1 }, { x0: -22 * k, x1: 20 * k, y0: -3.3 * k, y1: 3.3 * k, tom: 1, sem: 41 }, { alto: 7 * k, k, mat: mad, grossura: 2.4 * k })
  tufoDePalha(chao, meio - 1 * k, em(0, 0.9)[1], 8 * k, 11 * k, 10, 42, 0.92)
  porBarras(c, cena, q)
  porEstrado(c, cena, q, [3, 7])

  const [cx, cy] = em(0.5, 0.505)
  const lugar: Lugar = { x: cx, y: cy, ang: -0.02 }
  const [a, b] = [lv * 0.505, av * 0.49]
  const no = (fx: number, fy: number): Ponto => [fx * a, fy * b]
  const furoGrande = contornoDoPano([no(-0.62, -0.32), no(-0.2, -0.42), no(0.2, -0.3), no(0.5, -0.34), no(0.42, -0.1), no(0.12, 0.02), no(-0.3, -0.04), no(-0.7, -0.1)])
  const furoPequeno = contornoDoPano([no(0.52, 0.34), no(0.8, 0.28), no(0.86, 0.42), no(0.62, 0.5), no(0.46, 0.44)])
  // A palha do enchimento, no fundo do furo: entre um fio e outro ainda se vê o estrado.
  tufoDePalha(chao, cx - a * 0.12, cy - b * 0.15, a * 1.1, b * 0.2, 15, 43, 0.84)
  const colchao: Colchao = {
    ...lugar, a, b, k, cor: PANO_PODRE, sem: 31, riscado: 0.34, furos: uniao(furoGrande, furoPequeno),
    afunda: (px, py) => -5.5 * k * Math.exp(-((px * px) / (a * a * 0.5) + ((py + b * 0.16) * (py + b * 0.16)) / (b * b * 0.16))),
    riscos: [derramado(a * 0.2, -b * 0.12, a * 0.95, b * 0.34, 0.34, 6, UMIDADE), derramado(-a * 0.5, b * 0.32, a * 0.5, b * 0.16, 0.36, 7, MOFO), derramado(a * 0.6, -b * 0.62, a * 0.42, b * 0.12, 0.3, 8, UMIDADE)],
  }
  porColchao(c, cena, colchao)
  tufoDePalha(chao, cx + a * 0.02, cy - b * 0.02, a * 0.5, b * 0.05, 5, 44, 0.92)
  tufoDePalha(chao, cx - a * 0.5, cy - b * 0.3, a * 0.24, b * 0.05, 4, 45, 0.92)

  const [tx, ty] = em(0.52, 0.105)
  porTravesseiro(c, cena, {
    x: tx, y: ty, ang: 0.09, a: lv * 0.37, b: av * 0.07, mat: lisoDe(misturar(fronha(c.m.travesseiro).rgb, UMIDADE, 0.28)), sem: 32, cova: [-0.1, 0, 3.4 * k], degrau: 4 * k,
    riscos: [derramado(lv * 0.14, 0, lv * 0.22, av * 0.055, 0.24, 9, UMIDADE)],
  })

  // O que sobrou da coberta: os trapos do pé da cama, pendurados até o chão.
  const cor = misturar(c.m.cobertor.rgb, LA_PODRE, 0.5)
  const beira = contornoDoPano([em(-0.05, 0.62), em(0.3, 0.56), em(0.62, 0.64), em(1.06, 0.57), em(1.24, 0.66), em(1.3, 0.8), em(1.2, 0.93), em(1.02, 0.98), em(0.4, 1.0), em(-0.05, 0.98)])
  // Um rombo grande, um rasgo que abre na beira e um furo miúdo: dois furos iguais lado a lado viravam um par de olhos.
  const rombos = [[0.3, 0.86, 8.5, 5, 0.35], [1.12, 0.7, 9, 3.6, 2.75], [0.66, 0.72, 2.6, 3.4, 0.4]].map(([fx, fy, rx, ry, giro]) => {
    const [x, y] = em(fx, fy)
    return { x, y, rx: rx * k, ry: ry * k, giro }
  })
  const naPegada = caixa(-c.hw + 0.6 * k, -c.hh, c.hw - 0.6 * k, c.hh)
  const trapo = rasgar(dentroDe(beira, naPegada), rombos, 33)
  const dobras: Dobra[] = [
    { a: em(0, 0.68), m: em(0.5, 0.64), b: em(1.24, 0.7), l0: 4 * k, l1: 5 * k, alto: 3.6 * k },
    { a: em(0, 0.8), m: em(0.6, 0.74), b: em(1.24, 0.8), l0: 4 * k, l1: 5 * k, alto: 3.4 * k },
    { a: em(0.1, 0.92), m: em(0.6, 0.86), b: em(1.16, 0.9), l0: 4 * k, l1: 5 * k, alto: 3.6 * k },
  ]
  cena.sombras.push(contato(trapo, 0.3))
  // Só a beira de cima desfia: nos furos, que são pequenos, os fiapos viravam um mosaico.
  porFiapos(c, cena, { corpo: trapo, beira, ate: caixa(-c.hw + 3 * k, -c.hh, xD, em(0, 0.68)[1], 0), cor: misturar(cor, PANO_PODRE, 0.3), atravessam: 0, semente: 34 })
  L.push(c.peca(trapo, lisoDe(cor), {
    tabua: 0, bisel: 0.9 * k, contorno: 0.1, semente: 87, projeta: { dist: 1.8 * k, forca: 0.36, suave: 1.1 * k },
    textura: texDoPano(c, { volume: volumeDasDobras(dobras, 0.9 * k, 35), sem: 35, luz: { topo: 3.6 * k }, riscos: [derramado(em(0.7, 0)[0], em(0, 0.88)[1], lv * 0.3, av * 0.06, 0.3, 10, UMIDADE)] }),
  }))
  porPontas(c, cena, q, true)
}

// ---------- a de casal ----------

/** DE CASAL: quem dormia à esquerda levantou e jogou a coberta para o outro lado, que ainda está arrumado. */
const deCasal: MontarMovel = (c, cena) => {
  const medida = Math.min(c.w / 61.6, c.h / 112)
  const q = novaCama(c, cena, c.w - 14.5 * medida, c.m.madeira)
  const { k, em, lv, av, corpo: [xE, yC, xD, yP] } = q
  const L = cena.partes
  const P = c.peca
  const cor = corDaCoberta(c.m.cobertor)

  const caida = caidaEmLeque({ x: xD, y0: em(0, 0.34)[1], y1: em(0, 0.86)[1], fora: c.hw - xD - 0.7 * k, n: 5, alto: 3.4 * k, sem: 52 })
  cena.sombras.push(contato(caida.beira, 0.34), { forma: caida.beira, z: 2.6 * k })
  L.push(P(caida.beira, lisoDe(cor), { tabua: 0, bisel: 1 * k, contorno: 0.12, semente: 81, textura: texDoPano(c, { volume: volumeDasDobras(caida.dobras, 0.7 * k, 52), sem: 52, listras: [[2.5 * k, 0.75 * k]], corDaListra: avesso(cor) }) }))
  sombraNoPano(c, cena, caixa(xE, yC, xD, yP), ALTO_DO_COLCHAO * c.g * 0.27, 0.2)
  porBarras(c, cena, q)

  const rugas: Dobra[] = [
    { a: em(0.02, 0.25), m: em(0.17, 0.29), b: em(0.25, 0.48), l0: 2.6 * k, l1: 4 * k, alto: 1.7 * k },
    { a: em(0.45, 0.22), m: em(0.32, 0.25), b: em(0.23, 0.36), l0: 2.4 * k, l1: 3.6 * k, alto: 1.5 * k },
    { a: em(-0.01, 0.4), m: em(0.12, 0.43), b: em(0.2, 0.6), l0: 2.6 * k, l1: 4 * k, alto: 1.7 * k },
    { a: em(0.44, 0.3), m: em(0.31, 0.34), b: em(0.24, 0.46), l0: 2.4 * k, l1: 3.6 * k, alto: 1.5 * k },
    { a: em(-0.01, 0.55), m: em(0.09, 0.59), b: em(0.14, 0.76), l0: 2.6 * k, l1: 3.8 * k, alto: 1.6 * k },
    { a: em(0.36, 0.42), m: em(0.26, 0.47), b: em(0.18, 0.66), l0: 2.4 * k, l1: 3.4 * k, alto: 1.4 * k },
    { a: em(-0.01, 0.72), m: em(0.06, 0.77), b: em(0.08, 0.92), l0: 2.4 * k, l1: 3.2 * k, alto: 1.4 * k },
  ]
  const lencol = lencolNoColchao(q)
  L.push(P(lencol.forma, lisoDe(PANO_DE_CAMA), { tabua: 0, bisel: 0, contorno: 0.16, semente: 82, textura: texDoPano(c, { volume: volumeDasDobras(rugas, 0.55 * k, 53, lencol.beira), sem: 53, luz: { topo: 2.4 * k, teto: 0.06 } }) }))

  const [ex, ey] = em(0.26, 0.12)
  const [dx, dy] = em(0.75, 0.105)
  porTravesseiro(c, cena, { x: dx, y: dy, ang: 0.03, a: lv * 0.212, b: av * 0.08, mat: fronha(c.m.travesseiro), sem: 54, degrau: 6 * k })
  porTravesseiro(c, cena, { x: ex, y: ey, ang: -0.12, a: lv * 0.212, b: av * 0.084, mat: fronha(c.m.travesseiro), sem: 55, cova: [0.05, 0.1, 4.2 * k], degrau: 6 * k })

  const naCama = contornoDoPano([
    em(0.58, 0.25), em(0.7, 0.245), em(1.01, 0.25), em(1.04, 0.4), em(1.045, 0.6), em(1.04, 0.8), em(1.01, 0.97), em(0.7, 1.005), em(0.3, 1.0), em(0.16, 0.985), em(0.22, 0.8), em(0.32, 0.62), em(0.46, 0.42),
  ])
  const dobras: Dobra[] = [
    { a: em(0.5, 0.42), m: em(0.74, 0.44), b: em(1.05, 0.52), l0: 6 * k, l1: 5 * k, alto: 4 * k },
    { a: em(0.46, 0.56), m: em(0.74, 0.54), b: em(1.05, 0.6), l0: 7 * k, l1: 4.6 * k, alto: 4.6 * k },
    { a: em(0.38, 0.72), m: em(0.72, 0.64), b: em(1.05, 0.67), l0: 7.4 * k, l1: 4.6 * k, alto: 4.8 * k },
    { a: em(0.34, 0.9), m: em(0.72, 0.78), b: em(1.05, 0.74), l0: 7.4 * k, l1: 4.8 * k, alto: 4.6 * k },
    { a: em(0.62, 0.98), m: em(0.82, 0.88), b: em(1.04, 0.82), l0: 6 * k, l1: 4.8 * k, alto: 4 * k },
  ]
  L.push(P(naCama, lisoDe(cor), {
    tabua: 0, bisel: 2.2 * k, contorno: 0.12, semente: 83, projeta: { dist: 2.2 * k, forca: 0.28, suave: 1.4 * k },
    textura: texDoPano(c, { volume: volumeDasDobras(dobras, 0.9 * k, 56), sem: 56 }),
  }))
  // O lençol virado por cima da coberta, do lado que ficou arrumado.
  const virado = contornoDoPano([em(0.5, 0.235), em(0.76, 0.225), em(1.01, 0.235), em(1.03, 0.29), em(1.01, 0.325), em(0.78, 0.315), em(0.52, 0.33)])
  L.push(P(virado, lisoDe(PANO_DE_CAMA), {
    tabua: 0, bisel: 0, contorno: 0.16, semente: 88, projeta: { dist: 1.4 * k, forca: 0.32, suave: 1 * k },
    textura: texDoPano(c, { volume: volumeDasDobras([{ a: em(0.5, 0.28), m: em(0.76, 0.27), b: em(1.04, 0.28), l0: 6 * k, l1: 6 * k, alto: 2.4 * k }], 0.6 * k, 57), sem: 57, luz: { topo: 2.6 * k, teto: 0.06 } }),
  }))
  // A aba: o canto de cima jogado para o outro lado, do avesso; ela dobra no `vinco`, de cima até o pé.
  const vinco = [em(0.08, 0.985), em(0.15, 0.82), em(0.23, 0.64), em(0.35, 0.47), em(0.44, 0.33), em(0.56, 0.235)]
  const aba = contornoDoPano([
    ...vinco, em(0.66, 0.3), em(0.7, 0.4), em(0.79, 0.49), em(0.8, 0.565), em(0.71, 0.63), em(0.6, 0.67), em(0.53, 0.77), em(0.4, 0.83), em(0.32, 0.94), em(0.2, 1.005),
  ])
  const naAba: Dobra[] = [
    { a: em(0.55, 0.26), m: em(0.42, 0.5), b: em(0.12, 0.97), l0: 4.4 * k, l1: 5 * k, alto: 4.2 * k },
    { a: em(0.44, 0.42), m: em(0.6, 0.46), b: em(0.78, 0.53), l0: 4 * k, l1: 6.4 * k, alto: 4.2 * k },
    { a: em(0.34, 0.56), m: em(0.5, 0.58), b: em(0.62, 0.65), l0: 4 * k, l1: 5.4 * k, alto: 3.8 * k },
    { a: em(0.26, 0.7), m: em(0.4, 0.72), b: em(0.46, 0.8), l0: 4 * k, l1: 5.4 * k, alto: 3.8 * k },
  ]
  L.push(P(aba, lisoDe(avesso(cor)), {
    tabua: 0, bisel: 1.6 * k, contorno: 0.12, semente: 84, projeta: { dist: 2.6 * k, forca: 0.32, suave: 1.4 * k },
    textura: texDoPano(c, { volume: volumeDasDobras(naAba, 0.7 * k, 58), sem: 58, luz: { teto: 0.08 }, listras: [[2.6 * k, 0.75 * k]], corDaListra: cor, bainha: soABainha(aba, vinco.map(([x, y]) => [x + 5.4 * k, y + 1 * k]), [-lv, 0]) }),
  }))
  porPontas(c, cena, q)
}

export const versoesDaCamaDesfeita: Readonly<Record<string, MontarMovel>> = { revirada, podre, deCasal }

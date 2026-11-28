/**
 * POSTE DE LUZ MODERNO (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema
 * Cidade moderna): o poste de aço da rua de hoje, com a LUMINÁRIA de LED na ponta do braço, sem marca. As versões:
 *
 * - SIMPLES (a 1ª, `montarPosteDeLuzModerno`): o poste na ponta esquerda da pegada e UM braço que atravessa a pegada
 *   para a direita (o poste fica na calçada e a luz cai na rua);
 * - DUPLO (`montarPosteDeLuzModernoDuplo`): o poste no meio, de canteiro de avenida, com um braço para cada lado.
 *
 * De cima com volume: no chão, a SAPATA de concreto e a FLANGE de aço com as quatro porcas; o topo do POSTE, redondo,
 * com o brilho do lado da luz; o BRAÇO fino; a LUMINÁRIA em gota achatada (a carcaça de alumínio com a costura e a
 * fotocélula no dorso, junto do braço) e, debaixo dela, a POÇA DE LUZ no chão, fria e fraca (emissão, alfa que cai do
 * centro). O poste alto deixa a sombra comprida pintada no chão (desgirada pelo quarto de volta: sempre para baixo à
 * direita na tela) e o braço e a luminária, soltos no ar, a deles, longe.
 *
 * Na 3/4 (perfil `DERIVADO`): o poste é a coluna que sobe até o braço, o braço e a luminária são tampos no ar na
 * altura dele; a sapata e a flange ficam no chão (a caixa delas é esticada para trás: o meio cai fora do poste). A
 * poça de luz sobe com a luminária e vira o brilho em volta dela.
 *
 * Pegada de partida: 2 x 0,5 casa; o comprimento acompanha a largura da pegada e a grossura, o menor lado. Material:
 * `metal` (o poste, o braço e a carcaça; o inox lê como o aço galvanizado de rua); o concreto, a lente e a luz são fixos.
 * A luz de verdade é a do tipo (`LUZ_DOS_OBJETOS`, no relatório do L11).
 */
import { caixa, capsula, elipse, uniao, type Forma } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { desgirado } from './tesouroDeOuro'

type Rgb3 = readonly [number, number, number]

/** O concreto da sapata e o escuro das porcas. */
const CONCRETO: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: [0xa3, 0xa0, 0x98] }
const PORCA: MaterialDaPeca = { classe: 'metal', rgb: [0x5c, 0x5d, 0x5e] }
/** A fotocélula: a cúpula de acrílico cinza-claro no dorso da luminária. */
const FOTOCELULA: MaterialDaPeca = { classe: 'liso', rgb: [0xb4, 0xb6, 0xb3] }
/** A luz do LED: branco frio contido (nenhum canal acima de 245), o brilho da borda e a poça no chão. */
const LUZ_DO_LED: Rgb3 = [0xe2, 0xe1, 0xd6]
const COR_DA_POCA: Rgb3 = [224, 222, 206]
const ALFA_DA_POCA = 0.1
const POCA_EM_CASAS = 1.2
/** A altura do braço e da luminária, em casas (uns 4 m: o poste de rua de bairro). */
const ALTURA = 2.6
/** A meia pegada de partida (px do protótipo): 2 x 0,5 casa. */
const MEIO_COMPRIMENTO = 56
const MEIA_FUNDURA = 14

/** O alumínio da carcaça: o grão fino da pintura eletrostática e a costura da tampa ao comprido. */
function texCarcaca(cy: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    s[3] += ruido(x * 0.9 + 7, y * 0.9) * 0.025 + (Math.abs(y - cy) < 0.35 ? -0.07 : 0)
  }
}

/** A poça de luz: a cor fria com alfa que cai suave do centro até `r` (emissão: não pega sombra). */
function texPoca(cx: number, cy: number, r: number): Textura {
  return (_u, _v, x, y, _p, s) => {
    const q = Math.min(1, ((x - cx) * (x - cx) + (y - cy) * (y - cy)) / (r * r))
    s[0] = COR_DA_POCA[0]
    s[1] = COR_DA_POCA[1]
    s[2] = COR_DA_POCA[2]
    s[4] = 1
    s[5] = ALFA_DA_POCA * (1 - q) * (1 - q)
  }
}

/** A forma com a caixa esticada para trás: o meio dela sai do poste e a 3/4 a deixa no chão. */
function noChao(f: Forma, atras: number): Forma {
  return { b: [f.b[0], f.b[1] - atras, f.b[2], f.b[3]], d: f.d }
}

/** O pé do poste em (px, 0): a sapata, a flange com as porcas, a coluna e o topo. */
function poste(c: ContextoDoMovel, cena: Cena, px: number, k: number, metal: MaterialDaPeca): void {
  const P = c.peca
  const H = ALTURA * c.g
  const L = cena.partes
  // A sombra comprida do poste, pintada no chão (desgirada: cai sempre para baixo à direita na tela).
  const [sx, sy] = desgirado(SOMBRA_X * H, SOMBRA_Y * H, c.giro)
  cena.sombras.push(
    { forma: capsula(px, 0, px + sx, sy, 2.4 * k), z: 0, suave: 1.6, forca: 0.32 },
    contato(caixa(px - 8.5 * k, -8.5 * k, px + 8.5 * k, 8.5 * k, 1.4 * k), 0.3),
    { forma: elipse(px, 0, 3.4 * k, 3.4 * k), z: H },
  )
  L.push(P(noChao(caixa(px - 8.5 * k, -8.5 * k, px + 8.5 * k, 8.5 * k, 1.4 * k), 20 * k), CONCRETO, { tabua: 0, bisel: 1.1 * k, contorno: 0.22, tom: 1.02, semente: 7301 }))
  L.push(P(noChao(elipse(px, 0, 6.2 * k, 6.2 * k), 14 * k), metal, { tabua: 0, bisel: 1.1 * k, contorno: 0.24, tom: 0.92, metal: 0.3, semente: 7302 }))
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    L.push(P(elipse(px + Math.cos(a) * 4.6 * k, Math.sin(a) * 4.6 * k, 0.95 * k, 0.95 * k), PORCA, { tabua: 0, bisel: 0.5 * k, contorno: 0.3, metal: 0.4, semente: 7303 + i }))
  }
  // O topo do poste: o tubo de aço visto de cima, com o tampão e o brilho do lado da luz.
  L.push(P(elipse(px, 0, 3.4 * k, 3.4 * k), metal, { tabua: 0, bisel: 1.6 * k, contorno: 0.26, tom: 1.06, metal: 0.45, semente: 7310 }))
}

/** O braço do poste (px) até a luminária em (lx, 0), apontada para o lado de `rumo` (+1 direita, -1 esquerda). */
function luminaria(c: ContextoDoMovel, cena: Cena, px: number, lx: number, rumo: number, k: number, metal: MaterialDaPeca, semente: number): void {
  const P = c.peca
  const H = ALTURA * c.g
  const L = cena.partes
  const meio = 15.5 * k
  const larg = 6.4 * k
  const pescoco = lx - rumo * meio
  // O braço: do poste até o pescoço da luminária, solto no ar.
  const braco = capsula(px + rumo * 2.6 * k, 0, pescoco, 0, 1.25 * k)
  // A carcaça: a gota achatada, mais estreita no pescoço (o encaixe do braço).
  const carcaca = uniao(elipse(lx + rumo * 1.5 * k, 0, meio - 1.5 * k, larg), capsula(pescoco + rumo * 2 * k, 0, lx, 0, larg * 0.62))
  cena.sombras.push({ forma: braco, z: H - 1.5 * k, solta: true, forca: 0.2 }, { forma: carcaca, z: H, solta: true, forca: 0.24 })
  // A poça de luz no chão debaixo da lente (sobe com a luminária na 3/4: vira o brilho em volta dela).
  const raio = POCA_EM_CASAS * c.g
  L.push(P(elipse(lx, 0, raio, raio), { classe: 'liso', rgb: [COR_DA_POCA[0], COR_DA_POCA[1], COR_DA_POCA[2]] }, { tabua: 0, bisel: 0, contorno: 0, textura: texPoca(lx, 0, raio), semente: semente }))
  L.push(P(braco, metal, { tabua: 0, bisel: 0.8 * k, contorno: 0.26, tom: 1.02, metal: 0.4, semente: semente + 1 }))
  // O brilho que escapa por baixo da carcaça, na borda: a lente acesa vista de raspão.
  L.push(P(uniao(elipse(lx + rumo * 1.5 * k, 0, meio - 0.6 * k, larg + 0.9 * k), elipse(lx, 0, 4 * k, 4 * k)), { classe: 'liso', rgb: [LUZ_DO_LED[0], LUZ_DO_LED[1], LUZ_DO_LED[2]] }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.5, suave: 0.9 * k, textura: (_u, _v, _x, _y, _p, s) => { s[4] = 0.8 }, semente: semente + 2 }))
  L.push(P(carcaca, metal, { tabua: 0, bisel: 2.6 * k, contorno: 0.24, tom: 1.16, metal: 0.38, textura: texCarcaca(0), semente: semente + 3 }))
  // A fotocélula no dorso, junto do pescoço, e o parafuso da tampa na ponta.
  L.push(P(elipse(pescoco + rumo * 4.2 * k, 0, 1.5 * k, 1.5 * k), FOTOCELULA, { tabua: 0, bisel: 0.8 * k, contorno: 0.3, metal: 0.25, semente: semente + 4, projeta: { dist: 0.6 * k, forca: 0.3 } }))
  L.push(P(elipse(lx + rumo * (meio - 2.6 * k), 0, 0.6 * k, 0.6 * k), PORCA, { tabua: 0, bisel: 0.3 * k, contorno: 0.2, semente: semente + 5 }))
}

/** A escala da grossura: o menor dos dois lados, contra a pegada de partida. */
function escala(c: ContextoDoMovel): number {
  return Math.min(c.hh / MEIA_FUNDURA, c.hw / MEIO_COMPRIMENTO)
}

/** SIMPLES: o poste na ponta esquerda e o braço atravessando a pegada para a direita. */
export const montarPosteDeLuzModerno: MontarMovel = (c, cena) => {
  const k = escala(c)
  const metal = c.m.metal
  const px = -c.hw + 10.5 * k
  poste(c, cena, px, k, metal)
  luminaria(c, cena, px, c.hw - 17.5 * k, 1, k, metal, 7320)
}

/** DUPLO: o poste no meio, de canteiro, com um braço e uma luminária para cada lado. */
export const montarPosteDeLuzModernoDuplo: MontarMovel = (c, cena) => {
  const k = escala(c)
  const metal = c.m.metal
  poste(c, cena, 0, k, metal)
  luminaria(c, cena, 0, -(c.hw - 17.5 * k), -1, k, metal, 7330)
  luminaria(c, cena, 0, c.hw - 17.5 * k, 1, k, metal, 7340)
}

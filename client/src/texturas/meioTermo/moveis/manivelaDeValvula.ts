/**
 * MANIVELA DE VÁLVULA (pedido do mestre de 07/12/2026; só enfeite, como as alavancas). A roda de válvula de casa de
 * máquinas e de esgoto de masmorra: o CANO que sobe do piso pelos dois lados e atravessa por trás, o CORPO da válvula
 * no meio, e na frente dele a RODA grande de cinco raios, de frente para quem olha, com o CUBO e a porca da haste, e o
 * MANÍPULO de madeira preso no aro, por onde se gira. Os pés do cano ficam nos FLANGES parafusados no piso, com a
 * mancha de óleo entre eles. O cano, embaixo e úmido, enferruja mais que a roda.
 *
 * DESENHADA DE FRENTE, como o painel de válvulas (perfil `EM_PE`): de cima, a roda seria uma risca. A roda fica a um
 * palmo da parede e faz nela a sombra translúcida, deslocada para baixo à direita.
 *
 * Não é o painel de válvulas da Oficina (`painelDeValvulas.ts`: a chapa com os manômetros e dois volantes pequenos):
 * aqui é uma roda só, grande, que se lê de longe.
 *
 * O desenho é feito em 56 x 56 px (1 x 1 casa) e escala inteiro com o menor lado, centrado. Materiais: `roda` (a roda,
 * o cubo e a porca) e `canos` (os canos, o corpo da válvula e os flanges). A madeira do manípulo é fixa.
 */
import { anel, barra, caixa, cadeia, capsula, elipse, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { ESCURO_DO_FERRO, sombraNaParede, texFerroGasto } from './alavancaDeParede'

const LADO_DO_DESENHO = 56
const GRAUS = Math.PI / 180

/** A roda (centro, raio de fora e de dentro do aro, em px do desenho), os raios e o manípulo (ângulo no aro). */
const CENTRO: Ponto = [0, -4.5]
const RAIO_DA_RODA = 14.5
const RAIO_DE_DENTRO = 11.9
const RAIOS = 5
const ANGULO_DO_MANIPULO = -50
/** Os canos: o x de cada lado, o raio e o chão (o pé dos flanges), em px do desenho. */
const LADO_DO_CANO = 20
const RAIO_DO_CANO = 2.9
const CHAO = 25.5
/** A sombra da roda na parede (px do desenho) e a força. */
const SOMBRA_DA_RODA: Ponto = [3, 2.8]
const FORCA_DA_SOMBRA = 0.34

const MADEIRA_DO_MANIPULO = materialDaPeca('nogueira')
const OLEO: MaterialDaPeca = { classe: 'liso', rgb: [0x33, 0x2f, 0x2c] }

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w, c.h) / LADO_DO_DESENHO

function peca(c: ContextoDoMovel, cena: Cena, forma: Forma, mat: MaterialDaPeca, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.7 * k, tom: 1, metal: 0.5, contorno: 0.3, semente, ...extra }))
}

/** Os canos em U por trás da roda, os flanges do piso e do cotovelo, e o corpo da válvula. */
function canos(c: ContextoDoMovel, cena: Cena, k: number): void {
  const P = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([x, y]) => [x * k, y * k] as const)
  const [cx, cy] = CENTRO
  for (const x of [-LADO_DO_CANO, LADO_DO_CANO]) cena.sombras.push(contato(caixa((x - 5) * k, (CHAO - 1) * k, (x + 6) * k, (CHAO + 1) * k, 1 * k), 0.3))
  cena.partes.push(c.peca(elipse(2 * k, (CHAO - 0.6) * k, 13 * k, 1.8 * k), OLEO, { bisel: 0, contorno: 0, alfa: 0.24, suave: 1.4 * k, semente: 53000 }))
  const textura = texFerroGasto(0.12, (cy - RAIO_DO_CANO) * k, CHAO * k)
  // A ponta redonda de cada subida fica escondida dentro do flange do piso (com ela no chão, o cano lia como pé de mesa).
  peca(c, cena, cadeia(P([[-LADO_DO_CANO, CHAO - RAIO_DO_CANO - 0.2], [-LADO_DO_CANO, cy], [LADO_DO_CANO, cy], [LADO_DO_CANO, CHAO - RAIO_DO_CANO - 0.2]]), RAIO_DO_CANO * k), c.m.canos, 53001, { eixo: 0, bisel: 1.2 * k, tom: 0.86, metal: 0.5, textura, projeta: { dist: 1.1 * k, forca: 0.34, suave: 0.6 * k } })
  // Os flanges: o do pé de cada cano, no piso, e o anel de parafusos no meio de cada subida.
  for (const [i, x] of [-LADO_DO_CANO, LADO_DO_CANO].entries()) {
    peca(c, cena, caixa((x - 5.4) * k, (CHAO - 3.4) * k, (x + 5.4) * k, CHAO * k, 1 * k), c.m.canos, 53010 + i * 5, { bisel: 0.9 * k, tom: 0.8, metal: 0.42, textura, projeta: { dist: 0.5 * k, forca: 0.3 } })
    for (const [j, dx] of [-3.8, 3.8].entries()) peca(c, cena, elipse((x + dx) * k, (CHAO - 1.7) * k, 0.8 * k, 0.8 * k), c.m.canos, 53011 + i * 5 + j, { bisel: 0.5 * k, tom: 1.1 })
    peca(c, cena, caixa((x - 4.1) * k, 8.5 * k, (x + 4.1) * k, 10.9 * k, 0.5 * k), c.m.canos, 53013 + i * 5, { bisel: 0.6 * k, tom: 1.02, metal: 0.5, projeta: { dist: 0.6 * k, forca: 0.3 } })
  }
  // O corpo da válvula por trás da roda: o bojo e a tampa, que aparecem entre os raios.
  peca(c, cena, elipse(cx * k, cy * k, 8.4 * k, 9.6 * k), c.m.canos, 53020, { bisel: 2.4 * k, tom: 0.74, metal: 0.45, textura, projeta: { dist: 0.8 * k, forca: 0.32 } })
  peca(c, cena, elipse(cx * k, cy * k, 5.2 * k, 5.2 * k), c.m.canos, 53021, { bisel: 1.4 * k, tom: 0.86, metal: 0.5 })
}

/** A roda: o aro, os cinco raios, o cubo, a porca da haste e o manípulo de madeira, com a sombra na parede. */
function roda(c: ContextoDoMovel, cena: Cena, k: number): void {
  const [cx, cy] = [CENTRO[0] * k, CENTRO[1] * k]
  const aro = anel(cx, cy, RAIO_DA_RODA * k, RAIO_DA_RODA * k, RAIO_DE_DENTRO * k, RAIO_DE_DENTRO * k)
  let raios: Forma = elipse(cx, cy, 3.7 * k, 3.7 * k)
  for (let i = 0; i < RAIOS; i += 1) {
    const a = (-90 + i * (360 / RAIOS)) * GRAUS
    raios = uniao(raios, barra(cx, cy, cx + Math.cos(a) * (RAIO_DE_DENTRO + 0.6) * k, cy + Math.sin(a) * (RAIO_DE_DENTRO + 0.6) * k, 2.1 * k))
  }
  const am = ANGULO_DO_MANIPULO * GRAUS
  const rm = (RAIO_DA_RODA + RAIO_DE_DENTRO) / 2
  const [mx, my] = [cx + Math.cos(am) * rm * k, cy + Math.sin(am) * rm * k]
  const manipulo = capsula(mx, my, mx + 1.5 * k, my + 1.5 * k, 2.3 * k)
  sombraNaParede(c, cena, uniao(uniao(aro, raios), manipulo), [SOMBRA_DA_RODA[0] * k, SOMBRA_DA_RODA[1] * k], FORCA_DA_SOMBRA, 1.2 * k, 53030)
  const textura = texFerroGasto(0.08, cy - RAIO_DA_RODA * k, cy + RAIO_DA_RODA * k)
  peca(c, cena, raios, c.m.roda, 53031, { bisel: 0.8 * k, tom: 0.94, metal: 0.55, textura, projeta: { dist: 1 * k, forca: 0.34 } })
  peca(c, cena, aro, c.m.roda, 53032, { bisel: 1.2 * k, tom: 1, metal: 0.58, textura, projeta: { dist: 1.2 * k, forca: 0.36, suave: 0.6 * k } })
  // O cubo e a porca quadrada da haste, com o brilho do uso na quina.
  peca(c, cena, elipse(cx, cy, 3.7 * k, 3.7 * k), c.m.roda, 53033, { bisel: 1.3 * k, tom: 0.96, metal: 0.55 })
  peca(c, cena, caixa(cx - 1.7 * k, cy - 1.7 * k, cx + 1.7 * k, cy + 1.7 * k, 0.3 * k), c.m.roda, 53034, { bisel: 0.6 * k, tom: 1.14, metal: 0.6, projeta: { dist: 0.5 * k, forca: 0.3 } })
  // O manípulo: o pé de ferro no aro e a madeira por cima, virada para quem olha.
  peca(c, cena, elipse(mx, my, 1.9 * k, 1.9 * k), c.m.roda, 53035, { bisel: 0.6 * k, tom: 1.06, metal: 0.55 })
  cena.partes.push(c.peca(manipulo, MADEIRA_DO_MANIPULO, { tabua: 0, eixo: 45 * GRAUS, bisel: 1.3 * k, tom: 1, contorno: 0.3, projeta: { dist: 1.1 * k, forca: 0.34, suave: 0.6 * k }, semente: 53036 }))
}

/** A manivela de válvula inteira (sem versões). */
export const montarManivelaDeValvula: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DO_FERRO
  canos(c, cena, k)
  roda(c, cena, k)
}

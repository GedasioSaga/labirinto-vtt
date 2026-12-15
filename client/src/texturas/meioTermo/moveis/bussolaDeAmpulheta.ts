/**
 * BÚSSOLA DE AMPULHETA (14/12/2026, as peças de torre militar em ruína), de 0,6 x 0,8 casa, vista de frente: uma
 * ampulheta de madeira torneada, com os dois pratos, as três colunas (duas na frente e uma atrás, vista pelo vidro) e,
 * no lugar da areia, duas esferas de vidro com uma agulha em cada, unidas por um colar de latão. Ponteiras de latão em
 * cima (o botão) e embaixo (os três pés).
 *
 * DESENHADA DE FRENTE nas duas vistas (perfil `EM_PE`). VERSÕES: `emPe` (a 1ª, aqui), com as agulhas desencontradas, e
 * `deitada` (`versoes/bussolaDeAmpulhetaVersoes.ts`): a mesma peça tombada de lado no chão, um quarto menor para caber na
 * pegada, com as duas agulhas apontando para o mesmo canto. A luz não tomba com ela: é sempre de cima, à esquerda.
 *
 * MATERIAIS: `armacao` (a madeira dos pratos e das colunas) e `ponteiras` (o botão, os pés, o colar e os pinos). O vidro
 * e as agulhas têm cor própria. ESCALA: o desenho é feito em 33,6 x 44,8 (56 por casa) e cresce inteiro com o lado mais
 * justo, centrado.
 */
import type { Rgb } from '../../ruido'
import { naEscala, por, sujar, tingir as porTom, tonsDe, type EscalaDeTons, type Pintura, type Prancheta } from './canhaoColossal'
import type { MontarMovel } from './contexto'
import { agulha, LUZ_X, LUZ_Y, miolo, pele, REFLEXO_DA_PEQUENA, type Esfera } from './doBussola/vidro'
import { caixa, capsula, dentroDe, elipse, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido } from './motor'
import { pisoDaCor, suave } from './pedraDeMuralha'

const LARGURA = 33.6
const ALTURA = 44.8
const PISO = 22

/** As medidas ao longo do eixo (a: do botão aos pés) e de través (b), com a ampulheta em pé. */
const PRATO = { fora: 13.4, dentro: 10.8, grosso: 2.5, degrau: 1.5, de: 15.8 } as const
const COLUNA = { b: 10.4, raio: 1.15, conta: 1.95 } as const
const BOLA = { a: 7.9, r: 7.0 } as const

/** Em pé: a ampulheta como foi feita. Deitada: tombada para a esquerda, um quarto menor, apoiada na beira dos pratos. */
interface Pose {
  readonly em: (a: number, b: number) => Ponto
  readonly s: number
  /** O rumo do eixo na tela (de cima para baixo da ampulheta) e o de través. */
  readonly eixo: Ponto
  readonly traves: Ponto
  /** Para onde a ponta vermelha de cada agulha aponta (graus da tela): a de cima e a de baixo. */
  readonly agulhas: readonly [number, number]
}

const EM_PE: Pose = { em: (a, b) => [b, a], s: 1, eixo: [0, 1], traves: [1, 0], agulhas: [-52, 124] }
const ESCALA_DEITADA = 0.745
const DEITADA: Pose = {
  em: (a, b) => [a * ESCALA_DEITADA, PISO - PRATO.fora * ESCALA_DEITADA + b * ESCALA_DEITADA],
  s: ESCALA_DEITADA,
  eixo: [1, 0],
  traves: [0, 1],
  agulhas: [218, 218],
}

const AZINHAVRE: Rgb = [0x5c, 0x66, 0x62]
const ESCURO_DA_MADEIRA: Rgb = [0x34, 0x26, 0x28]
/** O escuro em que o motor levanta o pixel escuro demais: o da madeira, na luz exata do piso. */
const PISO_DE_LUZ: Rgb = pisoDaCor([0x3a, 0x2e, 0x32])

/** Uma caixa nas medidas da ampulheta (a0..a1 ao longo, b0..b1 de través), já na pose. */
function caixaNa(pose: Pose, a0: number, a1: number, b0: number, b1: number, raio: number): Forma {
  const [p, q] = [pose.em(a0, b0), pose.em(a1, b1)]
  return caixa(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), raio * pose.s)
}

function bolaNa(pose: Pose, a: number, b: number, r: number): Forma {
  const [x, y] = pose.em(a, b)
  return elipse(x, y, r * pose.s, r * pose.s)
}

/** A madeira torneada: a luz de través (o lado que olha para a luz acende), o veio ao longo e o encardido nas pontas. */
function pintarTorneado(pose: Pose, tons: EscalaDeTons, centro: Ponto, meia: number, sal: number): Pintura {
  const [tx, ty] = pose.traves
  const paraALuz = tx * LUZ_X + ty * LUZ_Y
  return (x, y, s) => {
    const t = ((x - centro[0]) * tx + (y - centro[1]) * ty) / meia
    const aoLongo = (x * pose.eixo[0] + y * pose.eixo[1]) / pose.s
    const veio = ruido(aoLongo * 0.09 + sal, t * 2.2 + sal) * 0.16 + ruido(aoLongo * 0.5, t * 6 + sal) * 0.05
    porTom(s, tons, 0.36 + 0.42 * t * paraALuz - 0.12 * t * t + veio)
    sujar(s, ESCURO_DA_MADEIRA, 0.3 * suave(0.55, 1, Math.abs(t)))
  }
}

function pintarLatao(tons: EscalaDeTons, centro: Ponto, r: number): Pintura {
  return (x, y, s) => {
    porTom(s, tons, 0.46 + (0.4 * ((x - centro[0]) * LUZ_X + (y - centro[1]) * LUZ_Y)) / r)
    sujar(s, AZINHAVRE, 0.4 * suave(0.05, 0.3, ruido(x * 0.6 + centro[0], y * 0.6)))
  }
}

/** Um prato: a laje torneada e o degrau mais estreito do lado do vidro. `lado` = -1 o de cima, 1 o de baixo. */
function prato(pr: Prancheta, pose: Pose, lado: -1 | 1, madeira: EscalaDeTons): void {
  const a0 = lado * PRATO.de
  const a1 = a0 + lado * PRATO.degrau
  const a2 = a1 + lado * PRATO.grosso
  const ordem = (p: number, q: number): [number, number] => (p < q ? [p, q] : [q, p])
  const [d0, d1] = ordem(a0, a1)
  const [l0, l1] = ordem(a1, a2)
  for (const [forma, meia, centroA] of [
    [caixaNa(pose, d0, d1, -PRATO.dentro, PRATO.dentro, 0.6), PRATO.dentro, (d0 + d1) / 2],
    [caixaNa(pose, l0, l1, -PRATO.fora, PRATO.fora, 1.1), PRATO.fora, (l0 + l1) / 2],
  ] as const) {
    por(pr, forma, pintarTorneado(pose, madeira, pose.em(centroA, 0), meia * pose.s, 3 + lado), { bisel: 0.7 * pose.s, contorno: 0.34, projeta: { dist: 0.8 * pose.s, forca: 0.34 } })
  }
}

/** Uma coluna torneada: a haste fina e as três contas. */
function coluna(pr: Prancheta, pose: Pose, b: number, madeira: EscalaDeTons, opcoes: { alfa?: number; dentroDe?: Forma } = {}): void {
  const [p, q] = [pose.em(-PRATO.de - 0.2, b), pose.em(PRATO.de + 0.2, b)]
  let forma: Forma = capsula(p[0], p[1], q[0], q[1], COLUNA.raio * pose.s)
  for (const a of [-9.6, 0, 9.6]) {
    const [x, y] = pose.em(a, b)
    const [rx, ry] = pose.eixo[1] === 1 ? [COLUNA.conta, COLUNA.conta * 0.72] : [COLUNA.conta * 0.72, COLUNA.conta]
    forma = uniao(forma, elipse(x, y, rx * pose.s, ry * pose.s))
  }
  const final = opcoes.dentroDe ? dentroDe(forma, opcoes.dentroDe) : forma
  por(pr, final, pintarTorneado(pose, madeira, pose.em(0, b), COLUNA.conta * pose.s, 7 + b), { contorno: opcoes.alfa ? 0 : 0.34, alfa: opcoes.alfa ?? 1, projeta: opcoes.alfa ? undefined : { dist: 0.7 * pose.s, forca: 0.32 } })
}

function ampulhetaNa(pose: Pose): MontarMovel {
  return (c, cena) => {
    const pr: Prancheta = { c, cena, k: Math.min(c.w / LARGURA, c.h / ALTURA) }
    const madeira = tonsDe(c.m.armacao.rgb, [0.95, 0.9, 0.92], 0.5)
    const latao = tonsDe(c.m.ponteiras.rgb)
    cena.corDoPiso = PISO_DE_LUZ
    const bolas: Esfera[] = [-1, 1].map((lado) => {
      const [cx, cy] = pose.em(lado * BOLA.a, 0)
      return { cx, cy, r: BOLA.r * pose.s }
    })
    // A sombra no chão: em pé, a dos pés; deitada, a da peça inteira ao comprido.
    const pe = pose === EM_PE ? caixa(-13, PISO - 1.6, 13, PISO + 0.8, 1) : caixa(-16, PISO - 1.6, 16, PISO + 0.8, 1)
    cena.sombras.push(contato(naEscala(pe, pr.k), 0.34))
    // A coluna de trás, os pratos e o vidro por cima dela.
    coluna(pr, pose, 0, madeira)
    for (const [i, e] of bolas.entries()) miolo(pr, e, 'escuro', 13 + i * 5)
    const vidros = uniao(elipse(bolas[0].cx, bolas[0].cy, bolas[0].r, bolas[0].r), elipse(bolas[1].cx, bolas[1].cy, bolas[1].r, bolas[1].r))
    coluna(pr, pose, 0, madeira, { alfa: 0.17, dentroDe: vidros })
    for (const [i, e] of bolas.entries()) {
      agulha(pr, { cx: e.cx, cy: e.cy, comprimento: e.r * 1.5, largura: e.r * 0.27, angulo: pose.agulhas[i], pino: latao })
      pele(pr, e, 'escuro', REFLEXO_DA_PEQUENA)
    }
    // O colar de latão entre as duas bolas.
    por(pr, caixaNa(pose, -1.3, 1.3, -3.3, 3.3, 0.5), pintarLatao(latao, pose.em(0, 0), 3.3 * pose.s), { bisel: 0.4 * pose.s, contorno: 0.34, projeta: { dist: 0.5 * pose.s, forca: 0.32 } })
    for (const lado of [-1, 1] as const) prato(pr, pose, lado, madeira)
    for (const b of [-COLUNA.b, COLUNA.b]) coluna(pr, pose, b, madeira)
    // As ponteiras: o botão em cima, com o pescoço, e os três pés embaixo.
    const topo = -(PRATO.de + PRATO.degrau + PRATO.grosso)
    por(pr, caixaNa(pose, topo - 0.8, topo + 0.2, -0.9, 0.9, 0.3), pintarLatao(latao, pose.em(topo, 0), 2 * pose.s), { contorno: 0.34 })
    const botao = bolaNa(pose, topo - 1.5, 0, 1.0)
    por(pr, botao, pintarLatao(latao, pose.em(topo - 1.5, 0), 1.0 * pose.s), { contorno: 0.36, projeta: { dist: 0.5 * pose.s, forca: 0.32 } })
    for (const b of [-9.4, 0, 9.4]) {
      const r = b === 0 ? 1.0 : 1.2
      por(pr, bolaNa(pose, -topo + 1.2, b, r), pintarLatao(latao, pose.em(-topo + 1.2, b), r * pose.s), { contorno: 0.36, projeta: { dist: 0.4 * pose.s, forca: 0.3 } })
    }
  }
}

/** EM PÉ (a 1ª versão): as agulhas desencontradas, a de cima para o alto, a de baixo para baixo. */
export const montarBussolaDeAmpulheta: MontarMovel = ampulhetaNa(EM_PE)
/** DEITADA: tombada de lado no chão, as duas agulhas para o mesmo canto. */
export const montarBussolaDeAmpulhetaDeitada: MontarMovel = ampulhetaNa(DEITADA)

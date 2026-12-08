/**
 * ALAVANCA DE PAREDE (pedido do mestre de 07/12/2026, "Em objetos eu preciso de uma alavanca"; só enfeite: a alavanca
 * que abre porta é o pino `alavanca` e não muda). A alavanca de masmorra dos jogos de terror: a PLACA de ferro
 * chumbada na parede com quatro rebites, a FENDA em arco cortada nela, o CUBO do eixo no pé do arco e o CABO subindo
 * inclinado para a direita, puxado até perto do fim da fenda, com a BOLA na ponta. A ferrugem é contida: manchas
 * redondas e miúdas, sem escorrido em listra.
 *
 * DESENHADA DE FRENTE, como o quadro de chaves e o painel de válvulas: de cima, uma alavanca de parede é um risco na
 * parede. A sombra é a da parede (a placa e o cabo a um palmo dela), pintada como peça translúcida deslocada para baixo
 * à direita: nenhuma sombra tem altura, e por isso a 3/4 sai igual (perfil derivado sem estrutura).
 *
 * O desenho é feito em 42 x 42 px (0,75 x 0,75 casa) e escala inteiro com o menor lado, centrado. Materiais: `placa`
 * (a placa e os rebites) e `alavanca` (o cubo, o cabo e a bola).
 *
 * Também exporta o ferro gasto (`texFerroGasto`), a sombra na parede (`sombraNaParede`) e as medidas da bola, que o
 * painel de alavancas, a alavanca de chão e a manivela de válvula usam.
 */
import type { Rgb } from '../../ruido'
import { barra, caixa, elipse, menos, uniao, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type OpcoesDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'

const LADO_DO_DESENHO = 42
const GRAUS = Math.PI / 180

/** A placa (px do desenho), o cubo do eixo, o arco da fenda (raio e meia abertura em graus) e o cabo. */
const PLACA = { oeste: -11, leste: 9, norte: -16, sul: 18 } as const
const CUBO: Ponto = [-1, 10]
const RAIO_DA_FENDA = 12.5
const ABERTURA_DA_FENDA = 40
const LARGURA_DA_FENDA = 2.6
/** O cabo: o ângulo a partir do alto (positivo para a direita), o comprimento até o centro da bola e a grossura. */
const ANGULO_DO_CABO = 28
const COMPRIMENTO_DO_CABO = 24
const GROSSURA_DO_CABO = 2.3
/** A bola na ponta do cabo (raio em px do desenho); o painel de alavancas usa uma menor. */
export const RAIO_DA_BOLA = 3.9

/**
 * A ferrugem: o marrom alaranjado apagado (abaixo do da armadura enferrujada, #9a6a46, para nada estourar no ferro
 * escuro) e o quanto ela cobre no miolo da mancha.
 */
const FERRUGEM: Rgb = [0x7e, 0x57, 0x40]
const FERRUGEM_NO_MIOLO = 0.42
/** A sombra na parede: o deslocamento da placa e o do cabo (mais longe da parede), em px do desenho, e a força. */
const SOMBRA_DA_PLACA: Ponto = [2, 1.8]
const SOMBRA_DO_CABO: Ponto = [3.2, 3]
const FORCA_DA_SOMBRA = 0.4

const SOMBRA: MaterialDaPeca = { classe: 'liso', rgb: [0x1c, 0x17, 0x13] }
const FUNDO_DA_FENDA: MaterialDaPeca = { classe: 'liso', rgb: [0x24, 0x21, 0x1f] }
/** O escuro em que o pixel escuro demais é levantado: o do ferro (o do painel de válvulas), não a nogueira do padrão. */
export const ESCURO_DO_FERRO: Rgb = [0x4b, 0x41, 0x39]

const DO_METAL = texturaDaClasse('metal')

/**
 * O FERRO GASTO das quatro alavancas: o metal do material, a luz de cima caindo um pouco para baixo e as manchas de
 * ferrugem. A mancha sai de dois ruídos redondos (o grande e o miúdo, que desfaz a borda), nunca de linha: escorrido
 * reto vira listra no zoom de 50%. `ferrugem` (0 a 0,3) puxa a mancha: a base no chão enferruja mais que o cabo.
 * `norte` e `sul` (px do protótipo) são o alto e o pé da peça, para a luz de cima.
 */
export function texFerroGasto(ferrugem: number, norte: number, sul: number): Textura {
  const altura = Math.max(1, sul - norte)
  return (u, v, x, y, p, s, escala) => {
    if (DO_METAL !== null) DO_METAL(u, v, x, y, p, s, escala)
    s[3] += 0.04 - 0.08 * ((y - norte) / altura)
    const mancha = ruido(x * 0.12 + p.su, y * 0.12 + p.sv) + 0.45 * ruido(x * 0.38 + p.sv, y * 0.38 + p.su)
    const t = Math.min(1, Math.max(0, (mancha + ferrugem - 0.3) / 0.28))
    const q = t * t * (3 - 2 * t) * FERRUGEM_NO_MIOLO
    s[0] += (FERRUGEM[0] - s[0]) * q
    s[1] += (FERRUGEM[1] - s[1]) * q
    s[2] += (FERRUGEM[2] - s[2]) * q
    // Onde a ferrugem come, o ferro perde o brilho.
    s[3] -= q * 0.1
  }
}

/** A mesma forma deslocada (a sombra dela na parede). */
export function deslocada(f: Forma, dx: number, dy: number): Forma {
  return { b: [f.b[0] + dx, f.b[1] + dy, f.b[2] + dx, f.b[3] + dy], d: (x, y) => f.d(x - dx, y - dy) }
}

/** A sombra de `forma` na parede atrás dela, translúcida e macia, deslocada para baixo à direita (`desvio` em px). */
export function sombraNaParede(c: ContextoDoMovel, cena: Cena, forma: Forma, desvio: Ponto, forca: number, suave: number, semente: number): void {
  cena.partes.push(c.peca(deslocada(forma, desvio[0], desvio[1]), SOMBRA, { bisel: 0, contorno: 0, alfa: forca, suave, semente }))
}

const reguaDe = (c: ContextoDoMovel): number => Math.min(c.w, c.h) / LADO_DO_DESENHO

function peca(c: ContextoDoMovel, cena: Cena, forma: Forma, mat: MaterialDaPeca, semente: number, extra: Partial<OpcoesDaPeca> = {}): void {
  const k = reguaDe(c)
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.7 * k, tom: 1, metal: 0.5, contorno: 0.3, semente, ...extra }))
}

/** A fenda em arco: o anel fino em volta do cubo, cortado à meia abertura de cada lado do alto. */
function formaDaFenda(k: number): Forma {
  const [cx, cy] = [CUBO[0] * k, CUBO[1] * k]
  let fenda: Forma | null = null
  const passos = 10
  for (let i = 0; i < passos; i += 1) {
    const a0 = (-ABERTURA_DA_FENDA + (i * 2 * ABERTURA_DA_FENDA) / passos - 90) * GRAUS
    const a1 = (-ABERTURA_DA_FENDA + ((i + 1) * 2 * ABERTURA_DA_FENDA) / passos - 90) * GRAUS
    const trecho = barra(cx + Math.cos(a0) * RAIO_DA_FENDA * k, cy + Math.sin(a0) * RAIO_DA_FENDA * k, cx + Math.cos(a1) * RAIO_DA_FENDA * k, cy + Math.sin(a1) * RAIO_DA_FENDA * k, LARGURA_DA_FENDA * k)
    fenda = fenda === null ? trecho : uniao(fenda, trecho)
  }
  return fenda ?? elipse(cx, cy, 0, 0)
}

/** A placa: o pano de ferro gasto, os quatro rebites dos cantos e a fenda em arco, funda e escura. */
function placa(c: ContextoDoMovel, cena: Cena, k: number): void {
  const { oeste, leste, norte, sul } = PLACA
  const forma = caixa(oeste * k, norte * k, leste * k, sul * k, 1.8 * k)
  sombraNaParede(c, cena, forma, [SOMBRA_DA_PLACA[0] * k, SOMBRA_DA_PLACA[1] * k], FORCA_DA_SOMBRA, 1.4 * k, 50000)
  peca(c, cena, forma, c.m.placa, 50001, { bisel: 1.5 * k, tom: 0.9, metal: 0.4, textura: texFerroGasto(0.12, norte * k, sul * k) })
  for (const [i, [x, y]] of ([[oeste + 2.4, norte + 2.4], [leste - 2.4, norte + 2.4], [oeste + 2.4, sul - 2.4], [leste - 2.4, sul - 2.4]] as const).entries()) {
    peca(c, cena, elipse(x * k, y * k, 1.05 * k, 1.05 * k), c.m.placa, 50010 + i, { bisel: 0.8 * k, tom: 1.18, metal: 0.45, contorno: 0.26 })
  }
  // A fenda: a beira de cima pega sombra (o recesso), o fundo é o escuro da parede atrás.
  cena.partes.push(c.peca(formaDaFenda(k), FUNDO_DA_FENDA, { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: 0.9 * k, forca: 0.3 }, semente: 50020 }))
}

/** O cubo, o cabo e a bola, com a sombra do cabo na parede. */
function cabo(c: ContextoDoMovel, cena: Cena, k: number): void {
  const [cx, cy] = [CUBO[0] * k, CUBO[1] * k]
  const a = (ANGULO_DO_CABO - 90) * GRAUS
  const [bx, by] = [cx + Math.cos(a) * COMPRIMENTO_DO_CABO * k, cy + Math.sin(a) * COMPRIMENTO_DO_CABO * k]
  const haste = barra(cx, cy, bx, by, GROSSURA_DO_CABO * k)
  const bola = elipse(bx, by, RAIO_DA_BOLA * k, RAIO_DA_BOLA * k)
  sombraNaParede(c, cena, uniao(haste, bola), [SOMBRA_DO_CABO[0] * k, SOMBRA_DO_CABO[1] * k], FORCA_DA_SOMBRA * 0.85, 1 * k, 50030)
  // O cubo: a arruela larga presa na placa e o pino do eixo por cima.
  peca(c, cena, elipse(cx, cy, 3.6 * k, 3.6 * k), c.m.alavanca, 50031, { bisel: 1.2 * k, tom: 0.92, metal: 0.5, projeta: { dist: 0.6 * k, forca: 0.3 } })
  peca(c, cena, haste, c.m.alavanca, 50032, { eixo: a, bisel: 0.9 * k, tom: 1, metal: 0.55, textura: texFerroGasto(0.02, by, cy), projeta: { dist: 1 * k, forca: 0.34 } })
  peca(c, cena, elipse(cx, cy, 1.5 * k, 1.5 * k), c.m.alavanca, 50033, { bisel: 0.7 * k, tom: 1.16, metal: 0.6 })
  // O colar onde o cabo entra na bola, e a bola: bisel quase do raio, para ela sair redonda.
  const [gx, gy] = [cx + Math.cos(a) * (COMPRIMENTO_DO_CABO - RAIO_DA_BOLA - 0.6) * k, cy + Math.sin(a) * (COMPRIMENTO_DO_CABO - RAIO_DA_BOLA - 0.6) * k]
  peca(c, cena, elipse(gx, gy, 1.9 * k, 1.9 * k), c.m.alavanca, 50034, { bisel: 0.7 * k, tom: 0.96, metal: 0.55 })
  peca(c, cena, bola, c.m.alavanca, 50035, { bisel: RAIO_DA_BOLA * 0.8 * k, tom: 0.86, metal: 0.62, projeta: { dist: 1.2 * k, forca: 0.36, suave: 0.6 * k } })
  // O brilho gasto da bola, no alto à esquerda, ralo.
  const brilho = menos(elipse(bx - 1.2 * k, by - 1.3 * k, 1.5 * k, 1.1 * k), elipse(bx + 2 * k, by + 2 * k, RAIO_DA_BOLA * k, RAIO_DA_BOLA * k))
  peca(c, cena, brilho, c.m.alavanca, 50036, { bisel: 0, contorno: 0, tom: 1.5, metal: 0.3, alfa: 0.35, suave: 0.6 * k })
}

/** A alavanca de parede inteira (sem versões). */
export const montarAlavancaDeParede: MontarMovel = (c, cena) => {
  const k = reguaDe(c)
  cena.corDoPiso = ESCURO_DO_FERRO
  placa(c, cena, k)
  cabo(c, cena, k)
}

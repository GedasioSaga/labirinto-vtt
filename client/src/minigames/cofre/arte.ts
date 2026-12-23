/**
 * ARTE DO COFRE: o cofre de ferro do mapa visto de frente (cantoneiras rebitadas, a roda de quatro braços à esquerda,
 * a alavanca e as dobradiças à direita). Ao abrir, a roda gira, a porta corre para a dobradiça e a folha fica aberta ao
 * lado, com a luz saindo da prateleira. Pixel art só com retângulo, na tela lógica de 240x135, como o baú.
 */
import { CENTRO_X, CHAO_Y, desenharFundo, desenharLuz } from '../abrir/cenario'
import { bloco, contorno, COR, luz, misturar, pix } from '../abrir/desenho'
import type { OpcoesDeDesenho } from '../abrir/tipos'
import { abertura, type Estado } from './sim'

/** O corpo: de X a X + W, do topo Y aos pés no chão. */
const X = 78
const W = 84
const Y = 26
const PES = 3
const H_CORPO = CHAO_Y - PES - Y
/** A porta, dentro da moldura do corpo. */
const PORTA_X = X + 9
const PORTA_Y = Y + 9
const PORTA_W = W - 18
const PORTA_H = H_CORPO - 18
/** A dobradiça: a beira direita da porta. */
const DOBRADICA_X = PORTA_X + PORTA_W
/** A roda, um pouco à esquerda do meio da porta. */
const RODA_X = PORTA_X + 22
const RODA_Y = PORTA_Y + Math.round(PORTA_H / 2)
const RAIO_DA_RODA = 12
/** A folha aberta, de lado: quanto ela mostra depois da dobradiça. */
const FOLHA_ABERTA = 30
const GROSSURA_DA_FOLHA = 4
/** A roda gira nesta primeira parte da abertura; a porta, no resto. */
const PARTE_DA_RODA = 0.34
/** O ferro do cofre: o do estilo, mais frio e fechado que o das cintas do baú. */
const FERRO = misturar(COR.ferro, COR.azul, 0.12)

/** Por onde a armadilha sai: o meio do vão, na altura da prateleira de baixo. */
export const BOCA: readonly [number, number] = [CENTRO_X, PORTA_Y + PORTA_H - 14]

const easeOut = (u: number): number => 1 - Math.pow(1 - u, 3)
const easeInOut = (u: number): number => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
const entre01 = (u: number): number => Math.min(1, Math.max(0, u))

function rebite(g: CanvasRenderingContext2D, x: number, y: number): void {
  pix(g, contorno(FERRO), x, y + 1, 2, 1)
  pix(g, luz(FERRO, 1.45), x, y, 2, 1)
}

function pintarCorpo(g: CanvasRenderingContext2D): void {
  pix(g, COR.sombra, X - 5, CHAO_Y - 1, W + 10, 3)
  for (const px of [X + 5, X + W - 13]) bloco(g, luz(FERRO, 0.8), px, CHAO_Y - PES - 1, 8, PES + 1)
  bloco(g, FERRO, X, Y, W, H_CORPO)
  pix(g, luz(FERRO, 1.12), X + 1, Y + 1, W - 2, 2)
  pix(g, luz(FERRO, 0.8), X + 1, Y + H_CORPO - 4, W - 2, 3)
  // As cantoneiras em L e os rebites em volta.
  for (const [cx, cy, sx, sy] of [[X, Y, 1, 1], [X + W, Y, -1, 1], [X, Y + H_CORPO, 1, -1], [X + W, Y + H_CORPO, -1, -1]] as const) {
    const cor = luz(FERRO, 1.18)
    pix(g, cor, sx > 0 ? cx + 1 : cx - 15, sy > 0 ? cy + 1 : cy - 5, 14, 4)
    pix(g, cor, sx > 0 ? cx + 1 : cx - 5, sy > 0 ? cy + 1 : cy - 15, 4, 14)
  }
  for (let rx = X + 3; rx < X + W - 3; rx += 11) {
    rebite(g, rx, Y + 3)
    rebite(g, rx, Y + H_CORPO - 5)
  }
  for (let ry = Y + 13; ry < Y + H_CORPO - 10; ry += 11) {
    rebite(g, X + 3, ry)
    rebite(g, X + W - 5, ry)
  }
}

/** O vão escuro com duas prateleiras; `acende` é a luz que sai dele. */
function pintarDentro(g: CanvasRenderingContext2D, acende: number): void {
  pix(g, contorno(FERRO), PORTA_X - 1, PORTA_Y - 1, PORTA_W + 2, PORTA_H + 2)
  pix(g, COR.sombra, PORTA_X, PORTA_Y, PORTA_W, PORTA_H)
  pix(g, luz(FERRO, 0.5), PORTA_X + 3, PORTA_Y + 2, PORTA_W - 6, PORTA_H - 4)
  pix(g, luz(FERRO, 0.38), PORTA_X + 3, PORTA_Y + 2, PORTA_W - 6, 5)
  for (const f of [0.5, 0.98]) {
    const py = PORTA_Y + Math.round(PORTA_H * f) - 3
    pix(g, luz(FERRO, 0.95), PORTA_X + 2, py, PORTA_W - 4, 1)
    pix(g, luz(FERRO, 0.62), PORTA_X + 2, py + 1, PORTA_W - 4, 2)
    pix(g, COR.sombra, PORTA_X + 3, py + 3, PORTA_W - 6, 2)
  }
  if (acende <= 0) return
  const brilho = g.createRadialGradient(CENTRO_X, RODA_Y, 2, CENTRO_X, RODA_Y, 58)
  brilho.addColorStop(0, `rgba(242,193,78,${(0.42 * acende).toFixed(3)})`)
  brilho.addColorStop(1, 'rgba(242,193,78,0)')
  g.fillStyle = brilho
  g.fillRect(CENTRO_X - 58, RODA_Y - 58, 116, 116)
}

/** A roda de quatro braços, girada de `giro` (0..1 = meia volta). `achata` a espreme junto com a porta. */
function pintarRoda(g: CanvasRenderingContext2D, x: number, giro: number, achata: number): void {
  const cor = COR.latao
  const passos = 28
  for (let i = 0; i < passos; i++) {
    const a = (i / passos) * Math.PI * 2
    pix(g, contorno(cor), x + Math.cos(a) * RAIO_DA_RODA * achata - 1, RODA_Y + Math.sin(a) * RAIO_DA_RODA - 1, 3, 3)
  }
  for (let i = 0; i < passos; i++) {
    const a = (i / passos) * Math.PI * 2
    pix(g, luz(cor, Math.sin(a) < 0 ? 1.18 : 0.92), x + Math.cos(a) * RAIO_DA_RODA * achata, RODA_Y + Math.sin(a) * RAIO_DA_RODA, 2, 2)
  }
  for (let braco = 0; braco < 4; braco++) {
    const a = braco * (Math.PI / 2) + giro * Math.PI + Math.PI / 4
    for (let d = 2; d < RAIO_DA_RODA; d++) pix(g, luz(cor, 1.05), x + Math.cos(a) * d * achata, RODA_Y + Math.sin(a) * d, 2, 2)
  }
  bloco(g, luz(cor, 1.1), x - 2, RODA_Y - 2, 6, 6)
}

/** A porta fechada ou a meio caminho, com a largura `w` (a beira da dobradiça não sai do lugar). */
function pintarPorta(g: CanvasRenderingContext2D, w: number, giro: number): void {
  const x = DOBRADICA_X - w
  bloco(g, luz(FERRO, 1.06), x, PORTA_Y, w, PORTA_H)
  if (w < 12) return
  const achata = w / PORTA_W
  // O campo afundado da porta e a alavanca.
  const borda = Math.max(2, Math.round(5 * achata))
  pix(g, luz(FERRO, 0.72), x + borda, PORTA_Y + 5, w - 2 * borda, PORTA_H - 10)
  pix(g, luz(FERRO, 0.94), x + borda + 1, PORTA_Y + 6, w - 2 * borda - 2, PORTA_H - 12)
  pintarRoda(g, Math.round(x + (RODA_X - PORTA_X) * achata), giro, achata)
  const ax = Math.round(x + 48 * achata)
  bloco(g, COR.latao, ax, RODA_Y - 9 + Math.round(6 * giro), Math.max(2, Math.round(4 * achata)), 15)
}

/** A folha aberta: a face de dentro da porta, do lado de fora do corpo, e a grossura dela. */
function pintarFolhaAberta(g: CanvasRenderingContext2D, w: number): void {
  if (w <= 0) return
  const x = DOBRADICA_X + 1
  const cresce = Math.round((w / FOLHA_ABERTA) * 3)
  bloco(g, luz(FERRO, 0.82), x, PORTA_Y - cresce, w, PORTA_H + 2 * cresce)
  if (w > 12) {
    pix(g, luz(FERRO, 0.6), x + 4, PORTA_Y - cresce + 6, w - 10, PORTA_H + 2 * cresce - 12)
    // Os ferrolhos que a roda puxou.
    for (const f of [0.25, 0.5, 0.75]) bloco(g, COR.latao, x + w - 5, PORTA_Y + Math.round(PORTA_H * f) - 2, 6, 4)
  }
  bloco(g, luz(FERRO, 1.15), x + w - 1, PORTA_Y - cresce, GROSSURA_DA_FOLHA, PORTA_H + 2 * cresce)
}

function pintarDobradicas(g: CanvasRenderingContext2D): void {
  for (const f of [0.18, 0.74]) bloco(g, COR.latao, DOBRADICA_X - 2, PORTA_Y + Math.round(PORTA_H * f), 5, 7)
}

/** A cena inteira. No movimento reduzido a porta não gira: aparece aberta, e só a luz acende. */
export function desenhar(g: CanvasRenderingContext2D, e: Readonly<Estado>, op: OpcoesDeDesenho): void {
  desenharFundo(g)
  desenharLuz(g, e.t, op.reduzido)
  pintarCorpo(g)
  const k = abertura(e)
  const giro = op.reduzido && k > 0 ? 1 : easeInOut(entre01(k / PARTE_DA_RODA))
  const porta = op.reduzido && k > 0 ? 1 : easeOut(entre01((k - PARTE_DA_RODA) / (1 - PARTE_DA_RODA)))
  if (porta > 0) pintarDentro(g, easeOut(k))
  if (porta < 0.5) pintarPorta(g, Math.round(PORTA_W * (1 - porta / 0.5)), giro)
  else pintarFolhaAberta(g, Math.round(FOLHA_ABERTA * ((porta - 0.5) / 0.5)))
  pintarDobradicas(g)
}

/**
 * ARTE DOS MÓVEIS DE ESCRITÓRIO QUE GUARDAM (29/12/2026), de frente, na tela lógica de 240x135 e só com retângulo, como o cofre.
 * A GAVETA: o trinco desce e a gaveta de cima corre para quem olha, com as pastas em pé dentro. O ARMÁRIO: as duas folhas de tela
 * correm para as dobradiças e ficam abertas de lado, com a luz saindo das prateleiras.
 */
import { CENTRO_X, CHAO_Y, desenharFundo, desenharLuz } from '../abrir/cenario'
import { bloco, contorno, COR, luz, misturar, pix } from '../abrir/desenho'
import type { OpcoesDeDesenho } from '../abrir/tipos'
import { abertura, type Estado } from '../cofre/sim'

/** O aço pintado de repartição: mais claro e frio que o ferro do cofre. */
const ACO = misturar(COR.ferro, COR.azul, 0.3)
const PES = 3

const easeOut = (u: number): number => 1 - Math.pow(1 - u, 3)
const entre01 = (u: number): number => Math.min(1, Math.max(0, u))

/** O trinco se solta nesta primeira parte; o resto é a gaveta ou a folha andando. */
const PARTE_DO_TRINCO = 0.25

/** Quanto já se soltou e quanto já andou. No movimento reduzido aparece aberto, e só a luz acende. */
function andamento(e: Readonly<Estado>, reduzido: boolean): { trinco: number; anda: number; acende: number } {
  const k = abertura(e)
  if (reduzido) return { trinco: k > 0 ? 1 : 0, anda: k > 0 ? 1 : 0, acende: easeOut(k) }
  return { trinco: entre01(k / PARTE_DO_TRINCO), anda: easeOut(entre01((k - PARTE_DO_TRINCO) / (1 - PARTE_DO_TRINCO))), acende: easeOut(k) }
}

function pintarCorpo(g: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  const h = CHAO_Y - PES - y
  pix(g, COR.sombra, x - 5, CHAO_Y - 1, w + 10, 3)
  for (const px of [x + 4, x + w - 12]) bloco(g, luz(ACO, 0.75), px, CHAO_Y - PES - 1, 8, PES + 1)
  bloco(g, ACO, x, y, w, h)
  pix(g, luz(ACO, 1.18), x + 1, y + 1, w - 2, 2)
  pix(g, luz(ACO, 0.8), x + 1, y + h - 4, w - 2, 3)
  pix(g, luz(ACO, 0.88), x + w - 4, y + 3, 3, h - 7)
}

function pintarBrilho(g: CanvasRenderingContext2D, x: number, y: number, raio: number, acende: number): void {
  if (acende <= 0) return
  const brilho = g.createRadialGradient(x, y, 2, x, y, raio)
  brilho.addColorStop(0, `rgba(242,193,78,${(0.42 * acende).toFixed(3)})`)
  brilho.addColorStop(1, 'rgba(242,193,78,0)')
  g.fillStyle = brilho
  g.fillRect(x - raio, y - raio, raio * 2, raio * 2)
}

// ---- A GAVETA ----
const GAV_W = 66
const GAV_X = CENTRO_X - GAV_W / 2
const GAV_Y = 22
/** A frente de uma gaveta fechada, dentro da moldura. */
const FRENTE_X = GAV_X + 5
const FRENTE_W = GAV_W - 10
const FRENTE_H = 21
const PASSO_DA_GAVETA = 24
const PRIMEIRA_Y = GAV_Y + 5
/** Aberta, a frente cresce para os lados e desce: é o que a põe na frente do resto. */
const CRESCE = 7
const DESCE = 24

/** Por onde a armadilha sai: a boca da gaveta de cima. */
export const BOCA_DA_GAVETA: readonly [number, number] = [CENTRO_X, PRIMEIRA_Y + 12]

function pintarFrente(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, claro: number, trinco: number): void {
  bloco(g, luz(ACO, claro), x, y, w, h)
  pix(g, luz(ACO, claro * 0.86), x + 3, y + h - 4, w - 6, 1)
  // A etiqueta de papel na moldura de latão, o puxador e o trinco.
  bloco(g, COR.latao, CENTRO_X - 9, y + 4, 18, 7)
  pix(g, COR.papel, CENTRO_X - 7, y + 6, 14, 3)
  pix(g, contorno(ACO), CENTRO_X - 8, y + 14, 16, 3)
  pix(g, luz(ACO, 1.5), CENTRO_X - 7, y + 13, 14, 2)
  bloco(g, COR.latao, x + w - 10, y + 5 + Math.round(2 * trinco), 4, 4)
}

/** As pastas em pé, da altura do vão que a gaveta mostra. */
function pintarPastas(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  if (h < 4) return
  const cores = [COR.palha, luz(COR.palha, 0.9), COR.papel, luz(COR.palha, 1.06), COR.terracota]
  let px = x + 3
  for (let i = 0; px + 9 < x + w - 2; i++) {
    const cor = cores[i % cores.length] ?? COR.palha
    const cai = i % 3
    pix(g, contorno(cor), px, y + cai, 9, h - cai)
    pix(g, cor, px + 1, y + cai + 1, 7, h - cai - 1)
    pix(g, luz(cor, 1.12), px + 1 + (i % 2) * 3, y + cai - 2, 4, 3)
    px += 10
  }
}

export function desenharGaveta(g: CanvasRenderingContext2D, e: Readonly<Estado>, op: OpcoesDeDesenho): void {
  desenharFundo(g)
  desenharLuz(g, e.t, op.reduzido)
  const { trinco, anda, acende } = andamento(e, op.reduzido)
  pintarCorpo(g, GAV_X, GAV_Y, GAV_W)
  for (const i of [1, 2]) pintarFrente(g, FRENTE_X, PRIMEIRA_Y + i * PASSO_DA_GAVETA, FRENTE_W, FRENTE_H, 1.06, 0)
  if (anda <= 0) return pintarFrente(g, FRENTE_X, PRIMEIRA_Y, FRENTE_W, FRENTE_H, 1.06, trinco)
  const cresce = Math.round(CRESCE * anda)
  const desce = Math.round(DESCE * anda)
  // O vão de onde ela saiu, a caixa que se vê por cima da frente, e a frente por último.
  pix(g, contorno(ACO), FRENTE_X - 1, PRIMEIRA_Y - 1, FRENTE_W + 2, FRENTE_H + 2)
  pix(g, COR.sombra, FRENTE_X, PRIMEIRA_Y, FRENTE_W, FRENTE_H)
  pix(g, luz(ACO, 0.55), FRENTE_X - cresce + 2, PRIMEIRA_Y + 5, FRENTE_W + 2 * cresce - 4, desce)
  pintarPastas(g, FRENTE_X, PRIMEIRA_Y + 4, FRENTE_W, desce)
  pintarBrilho(g, CENTRO_X, PRIMEIRA_Y + 10, 46, acende)
  pix(g, COR.sombra, FRENTE_X - cresce + 2, PRIMEIRA_Y + desce + FRENTE_H + cresce, FRENTE_W + 2 * cresce - 4, 3)
  pintarFrente(g, FRENTE_X - cresce, PRIMEIRA_Y + desce, FRENTE_W + 2 * cresce, FRENTE_H + cresce, 1.18, trinco)
}

// ---- O ARMÁRIO ----
const ARM_W = 92
const ARM_X = CENTRO_X - ARM_W / 2
const ARM_Y = 20
const VAO_X = ARM_X + 6
const VAO_Y = ARM_Y + 6
const VAO_W = ARM_W - 12
const VAO_H = CHAO_Y - PES - ARM_Y - 13
const FOLHA_W = VAO_W / 2
/** A folha aberta, de lado: quanto ela mostra depois da dobradiça. */
const FOLHA_ABERTA = 22

export const BOCA_DO_ARMARIO: readonly [number, number] = [CENTRO_X, VAO_Y + VAO_H - 14]

function pintarPrateleiras(g: CanvasRenderingContext2D, acende: number): void {
  pix(g, contorno(ACO), VAO_X - 1, VAO_Y - 1, VAO_W + 2, VAO_H + 2)
  pix(g, luz(ACO, 0.42), VAO_X, VAO_Y, VAO_W, VAO_H)
  pix(g, COR.sombra, VAO_X, VAO_Y, VAO_W, 4)
  for (const [f, coisas] of [[0.34, [6, 26, 52]], [0.67, [14, 40, 62]], [1, [8, 34, 58]]] as const) {
    const py = VAO_Y + Math.round(VAO_H * f) - 3
    coisas.forEach((dx, i) => {
      const cor = i === 1 ? COR.papel : COR.palha
      bloco(g, cor, VAO_X + dx, py - 10 - (i % 2) * 3, 14, 10 + (i % 2) * 3)
      pix(g, COR.terracota, VAO_X + dx + 3, py - 7, 8, 2)
    })
    pix(g, luz(ACO, 1.1), VAO_X, py, VAO_W, 1)
    pix(g, luz(ACO, 0.7), VAO_X, py + 1, VAO_W, 2)
  }
  pintarBrilho(g, CENTRO_X, VAO_Y + VAO_H / 2, 56, acende)
}

/** Uma folha de tela, da dobradiça para o meio, com a largura `w`. Pela tela se adivinha o escuro de dentro, e mais nada. */
function pintarFolha(g: CanvasRenderingContext2D, lado: -1 | 1, w: number): void {
  const x = lado < 0 ? VAO_X : VAO_X + VAO_W - w
  bloco(g, luz(ACO, 1.08), x, VAO_Y, w, VAO_H)
  if (w < 12) return
  pix(g, COR.sombra, x + 4, VAO_Y + 4, w - 8, VAO_H - 8)
  for (let ty = VAO_Y + 7; ty < VAO_Y + VAO_H - 5; ty += 5) pix(g, luz(ACO, 0.8), x + 4, ty, w - 8, 1)
  for (let tx = x + 7; tx < x + w - 5; tx += 5) pix(g, luz(ACO, 0.9), tx, VAO_Y + 4, 1, VAO_H - 8)
}

function pintarFolhaDeLado(g: CanvasRenderingContext2D, lado: -1 | 1, w: number): void {
  if (w <= 0) return
  const cresce = Math.round((w / FOLHA_ABERTA) * 3)
  const x = lado < 0 ? ARM_X - w - 1 : ARM_X + ARM_W + 1
  bloco(g, luz(ACO, 0.9), x, VAO_Y - cresce, w, VAO_H + 2 * cresce)
  if (w > 10) pix(g, luz(ACO, 0.62), x + 4, VAO_Y - cresce + 5, w - 8, VAO_H + 2 * cresce - 10)
  bloco(g, luz(ACO, 1.2), lado < 0 ? x - 2 : x + w - 1, VAO_Y - cresce, 3, VAO_H + 2 * cresce)
}

export function desenharArmario(g: CanvasRenderingContext2D, e: Readonly<Estado>, op: OpcoesDeDesenho): void {
  desenharFundo(g)
  desenharLuz(g, e.t, op.reduzido)
  const { trinco, anda, acende } = andamento(e, op.reduzido)
  pintarCorpo(g, ARM_X, ARM_Y, ARM_W)
  if (anda > 0) pintarPrateleiras(g, acende)
  for (const lado of [-1, 1] as const) {
    if (anda < 0.5) pintarFolha(g, lado, Math.round(FOLHA_W * (1 - anda / 0.5)))
    else pintarFolhaDeLado(g, lado, Math.round(FOLHA_ABERTA * ((anda - 0.5) / 0.5)))
  }
  // O trinco de latão onde as folhas se encontram: desce e solta.
  if (anda <= 0) bloco(g, COR.latao, CENTRO_X - 4, VAO_Y + Math.round(VAO_H / 2) - 5 + Math.round(4 * trinco), 8, 9)
}

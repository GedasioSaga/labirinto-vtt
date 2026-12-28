/**
 * BANCO DE ESPERA visto de cima (lote M1 da Cidade viva, 28/12/2026): os assentos da recepção numa barra só. Cada lugar é uma
 * concha estofada com o encosto atrás (em cima); entre eles, os braços de aço; embaixo, os dois pés.
 *
 * Como lê de longe: uma fila de quadrados iguais, da mesma cor, presos um no outro. Estica: entram mais lugares. Material:
 * `estofado`. As outras versões (dois, quatro, com mesinha) moram em `versoes/bancoDeEsperaVersoes.ts`.
 */
import { CROMADO, GRAFITE, naMedida } from './apoioDaDelegacia'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, capsula, type Ponto } from './formas'
import { contato, type Cena } from './motor'

export const ALTURA_DO_ASSENTO = 0.3 * G
const ALTURA_DO_ENCOSTO = 0.56 * G
/** A largura de um lugar com o vão até o outro (px): com ela, 1,6 casa dá três lugares. */
const LUGAR = 0.5 * G
const ENCOSTO = 4.4

/** Uma concha: o assento, a costura e o encosto. */
function porAssento(c: ContextoDoMovel, cena: Cena, [x0, x1]: Ponto, b: number, sem: number): void {
  const assento = caixa(x0, -b + ENCOSTO - 1, x1, b - 1.6, 4)
  const encosto = caixa(x0 + 0.4, -b, x1 - 0.4, -b + ENCOSTO, 1.8)
  cena.sombras.push({ forma: encosto, z: ALTURA_DO_ENCOSTO }, { forma: assento, z: ALTURA_DO_ASSENTO, solta: true })
  cena.partes.push(
    c.peca(assento, c.m.estofado, { bisel: 3, ruga: 0.7, contorno: 0.32, semente: sem }),
    c.peca(caixa(x0 + 3, -b + ENCOSTO + 2.4, x1 - 3, b - 4.4, 2.6), c.m.estofado, { bisel: 1.4, contorno: 0.16, tom: 1.05, semente: sem + 1 }),
    c.peca(encosto, c.m.estofado, { bisel: 1.6, contorno: 0.32, tom: 1.1, semente: sem + 2, projeta: { dist: 2.2, forca: 0.34, suave: 1.2 } }),
  )
}

/** O braço entre dois lugares, com o apoio escuro. */
function porBraco(c: ContextoDoMovel, cena: Cena, x: number, b: number): void {
  const braco = capsula(x, -b + 3.4, x, b - 5, 1.1)
  cena.sombras.push({ forma: braco, z: 0.44 * G, solta: true, forca: 0.16 })
  cena.partes.push(
    c.peca(braco, CROMADO, { tabua: 0, bisel: 0.9, contorno: 0.32, semente: 40 }),
    c.peca(capsula(x, -b + 7, x, b - 7, 1.35), liso(GRAFITE), { tabua: 0, bisel: 0.9, contorno: 0.26, semente: 41 }),
  )
}

/** A fileira. `mesinha` = qual dos lugares vira a mesinha das revistas. */
export const comFileira = (pegada: Ponto, mesinha?: (c: ContextoDoMovel, cena: Cena, meio: number, meia: number, b: number) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, pegada, (daqui, a, b) => {
    const n = Math.max(1, Math.round((2 * a) / LUGAR))
    const passo = (2 * a - 3) / n
    const inicio = -a + 1.5
    const daMesa = mesinha === undefined ? -1 : Math.floor(n / 2)
    // Os dois pés: de cima só a ponta deles sai na frente do assento.
    for (const x of [inicio + passo * 0.5, inicio + passo * (n - 0.5)]) {
      const pe = caixa(x - 1.3, b - 1.6, x + 1.3, b - 0.1, 0.5)
      daqui.sombras.push(contato(pe, 0.34), { forma: pe, z: ALTURA_DO_ASSENTO - 3.4 })
      daqui.partes.push(c.peca(pe, CROMADO, { tabua: 0, bisel: 0.6, contorno: 0.32, semente: 2 }))
    }
    for (let i = 0; i < n; i += 1) {
      const x0 = inicio + i * passo + 0.9
      if (i === daMesa) mesinha?.(c, daqui, x0 + passo / 2 - 0.9, passo / 2 - 0.9, b)
      else porAssento(c, daqui, [x0, x0 + passo - 1.8], b, 10 + i * 3)
    }
    for (let i = 0; i <= n; i += 1) porBraco(c, daqui, Math.max(-a + 1.6, Math.min(a - 1.6, inicio + i * passo)), b)
  })
}

export const montarBancoDeEspera = comFileira([1.6 * G, 0.55 * G])

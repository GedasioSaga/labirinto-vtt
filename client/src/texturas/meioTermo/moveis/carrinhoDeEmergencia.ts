/**
 * CARRINHO DE EMERGÊNCIA visto de cima (lote M5 da Cidade viva, 28/12/2026): o carrinho de gavetas vermelhas de alturas
 * desiguais, com o tampo branco de beira alta, a barra de empurrar do lado e as rodinhas. No tampo, o sinal da gota verde.
 *
 * Como lê de longe: o tampo branco com a frente vermelha riscada. Sem cruz. Material: nenhum. A gaveta aberta e o desfibrilador
 * moram em `versoes/carrinhoDeEmergenciaVersoes.ts`.
 */
import { porTela, type Conteudo } from './apoioDosAparelhos'
import { ESMALTE, naPegada, porGota, porRodizio, VERMELHO_DE_SOCORRO } from './apoioDaCasaEDoHospital'
import { ACO, entre, tinta, type Obra } from './apoioDaLoja'
import { caixa, capsula, elipse, menos } from './formas'

export const ALTO_DO_CARRINHO = 52
/** Onde cada gaveta começa e acaba na frente, de baixo para cima (0 a 1). */
const GAVETAS = [[0.03, 0.34], [0.37, 0.58], [0.61, 0.77], [0.8, 0.96]] as const

const frenteDeGavetas: Conteudo = (u, v, s) => {
  tinta(s, VERMELHO_DE_SOCORRO)
  const gaveta = GAVETAS.find(([de, ate]) => entre(v, de, ate))
  if (gaveta === undefined || !entre(u, 0.03, 0.97)) { s[3] -= 0.26; return }
  const meio = (gaveta[0] + gaveta[1]) / 2
  if (entre(u, 0.36, 0.64) && Math.abs(v - meio) < 0.034) tinta(s, [0xe0, 0xe2, 0xe0])
  else if (entre(u, 0.76, 0.92) && Math.abs(v - meio) < 0.036) tinta(s, [0xe6, 0xe0, 0xc8])
  else if (v > gaveta[1] - 0.03) s[3] += 0.14
}

/** O carrinho com o meio em `o`, na meia pegada `a` por `b`. */
export function porCarrinho(o: Obra, a: number, b: number): void {
  const [x0, x1] = [-a + 1.6, a - 5]
  o.sombra(caixa(x0, -b + 1, x1, b - 1.6, 2), ALTO_DO_CARRINHO)
  for (const [i, [x, y]] of ([[x0 + 4, -b + 4], [x1 - 4, -b + 4], [x0 + 4, b - 3.4], [x1 - 4, b - 3.4]] as const).entries()) porRodizio(o, x, y, 1 + i, 2.6)
  o.bloco(caixa(x0, -b + 1.4, x1, b - 8, 1.4), 5, ALTO_DO_CARRINHO - 3, VERMELHO_DE_SOCORRO, 6)
  const { f, k } = o.pilha()
  porTela(f, { x0, x1, y: b - 1, z0: 5, z1: ALTO_DO_CARRINHO - 3, recuo: 7, espessura: 2.6, moldura: 0.6, corpo: VERMELHO_DE_SOCORRO, mostra: frenteDeGavetas, semente: 10 }, k)
  // A barra de empurrar, do lado direito.
  o.bloco(caixa(x1 + 1.4, -b + 4, x1 + 3.8, b - 9, 1.2), ALTO_DO_CARRINHO - 8, ALTO_DO_CARRINHO - 5, ACO, 14, { camada: 2, contorno: 0.4 })
  for (const y of [-b + 5.4, b - 10.4]) o.bloco(capsula(x1 - 1, y, x1 + 2, y, 0.9), ALTO_DO_CARRINHO - 9, ALTO_DO_CARRINHO - 6, ACO, 15)
  const tampo = caixa(x0 - 0.8, -b + 0.8, x1 + 0.8, b - 7, 2.4)
  o.bloco(tampo, ALTO_DO_CARRINHO - 3, ALTO_DO_CARRINHO, ESMALTE, 16, { camada: 3, contorno: 0.38 })
  o.bloco(menos(tampo, caixa(x0 + 1, -b + 2.6, x1 - 1, b - 8.8, 1.4)), ALTO_DO_CARRINHO, ALTO_DO_CARRINHO + 2.4, ESMALTE, 18, { camada: 3, contorno: 0.34 })
}

/** A caixa de luvas, com a boca de onde sai a próxima. */
export function porCaixaDeLuvas(o: Obra, x: number, y: number, n: number): void {
  o.bloco(caixa(x - 6, y - 3.6, x + 6, y + 3.6, 0.8), ALTO_DO_CARRINHO, ALTO_DO_CARRINHO + 5, [0x7c, 0xa2, 0xb6], n, { camada: 4 })
  o.chapa(elipse(x, y, 3.4, 1.5), ALTO_DO_CARRINHO + 5.2, [0xe2, 0xe4, 0xe0], n + 1, { camada: 4, contorno: 0.4 })
}

export const montarCarrinhoDeEmergencia = naPegada(0.8, 0.55, (o, a, b) => {
  porCarrinho(o, a, b)
  porGota(o, -11, -5, ALTO_DO_CARRINHO + 0.6, 30, 3.6, 4)
  porCaixaDeLuvas(o, 5.6, -5.4, 32)
})

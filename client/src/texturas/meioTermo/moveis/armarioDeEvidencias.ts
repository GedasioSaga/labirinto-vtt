/**
 * ARMÁRIO DE EVIDÊNCIAS visto de cima (lote M1 da Cidade viva, 28/12/2026): a gaiola de aço em que a delegacia tranca o que
 * recolheu. O teto também é de TELA, e é por ele que se veem, de cima, as caixas de papelão etiquetadas e os sacos da prateleira
 * do alto. Na frente, as duas portas de tela com o cadeado no meio, que a 3/4 mostra inteiras.
 *
 * Como lê de longe: uma caixa de tela com caixas dentro. Fechado e aberto são só desenho: guardar itens é do inventário do
 * objeto. Material: `metal`. As outras versões (aberto, lacrado, vazio) moram em `versoes/armarioDeEvidenciasVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ALTURA_DO_ARMARIO, corpoInteiro, CROMADO, GRAFITE, naMedida, PAPELAO, PAPEL_BRANCO, porCaixaDeArquivo, RENTE, SOB_A_COISA } from './apoioDaDelegacia'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { soNaTresQuartos, type PecaDaTela } from './apoioDoBanheiroModerno'
import { porNoLugar } from './apoioDosCaixotes'
import { liso, tingir, traco } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, caixa, elipse, menos, type Ponto } from './formas'
import type { Cena, Textura } from './motor'

export const PEGADA_DO_ARMARIO: Ponto = [1.2 * G, 0.5 * G]
const FUNDO_ESCURO: Rgb = [0x56, 0x59, 0x5b]
const ARAME: Rgb = [0x9c, 0xa2, 0xa4]
export const LATAO: Rgb = [0xb0, 0x94, 0x5e]
/** O passo da tela, em px: aberta o bastante para as caixas lerem por baixo dela. */
const PASSO_DA_TELA = 4.8
const PRATELEIRAS = 3

/** A tela de arame em losango, pintada sem fundo (o vão deixa ver o que está atrás). */
const texTela: Textura = (_u, _v, x, y, _p, s, escala) => {
  const [p, q] = [(x + y) / PASSO_DA_TELA, (x - y) / PASSO_DA_TELA]
  const longe = Math.min(Math.abs(p - Math.round(p)), Math.abs(q - Math.round(q))) * PASSO_DA_TELA * 0.707
  s[5] *= Math.min(1, traco(longe, 0.3, escala) + 0.05)
}

/** O teto: a moldura, o fundo escuro e, com `cheio`, as caixas da prateleira de cima; por cima de tudo, a tela. */
export function porTeto(c: ContextoDoMovel, cena: Cena, [x0, y0, x1, y1]: readonly [number, number, number, number], cheio: boolean): void {
  const corpo = caixa(x0, y0, x1, y1, 1)
  const boca = caixa(x0 + 2.2, y0 + 2.2, x1 - 2.2, y1 - 2.2, 0.4)
  corpoInteiro(cena, corpo, ALTURA_DO_ARMARIO)
  cena.partes.push(c.peca(corpo, c.m.metal, { tabua: 0, bisel: 1, contorno: 0.32, metal: 0.24, semente: 1 }))
  cena.partes.push(c.peca(boca, liso(FUNDO_ESCURO), { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: 2.2, forca: 0.5 }, semente: 2 }))
  if (cheio) {
    const meio = (y0 + y1) / 2
    for (const [i, [x, dy, ang, a, b, cor]] of ([[-20.5, -0.4, 0.05, 8.6, 7, PAPELAO], [-2.4, 0.6, -0.06, 7.4, 6.2, [0xa2, 0x88, 0x68]], [14.4, -0.8, 0.1, 6.4, 6.8, PAPELAO]] as const).entries()) porCaixaDeArquivo(c, cena, { x, y: meio + dy, ang, a, b, cor, sem: 10 + i * 5 })
    // O saco plástico de prova, com a tarja vermelha.
    const saco = porNoLugar(c, cena, { x: 26, y: meio + 0.6, ang: -0.2 })
    saco(caixa(-3.4, -5.6, 3.4, 5.6, 0.8), liso([0xc4, 0xcc, 0xcc]), { tabua: 0, bisel: 0.6, contorno: 0.24, semente: 30, projeta: SOB_A_COISA })
    saco(caixa(-3.2, -5.2, 3.2, -3.8, 0.2), liso([0xb0, 0x5a, 0x50]), { ...RENTE, semente: 31 })
    saco(caixa(-2, -1.2, 2, 2.8, 0.6), liso([0x74, 0x76, 0x78]), { ...RENTE, alfa: 0.7, semente: 32 })
  }
  cena.partes.push(c.peca(boca, liso(ARAME), { ...RENTE, semente: 40, textura: texTela }))
}

/** O que se vê dentro, na 3/4: as prateleiras e, com `cheio`, as caixas em cima delas. */
export function doInterior(a: number, b: number, cheio: boolean): PecaDaTela[] {
  const [topo, chao] = [b - ALTURA_DO_ARMARIO, b]
  const pecas: PecaDaTela[] = [{ forma: caixa(-a + 2, topo + 2, a - 2, chao - 3, 0.4), mat: liso(FUNDO_ESCURO), o: { ...RENTE, contorno: 0.24, semente: 60 } }]
  const cada = (chao - topo - 6) / PRATELEIRAS
  for (let i = 0; i < PRATELEIRAS; i += 1) {
    const y = topo + 3 + (i + 1) * cada
    if (cheio) {
      const larguras = i === 1 ? [16, 11, 14, 11] : [12, 17, 10, 14]
      let x = -a + 4 + i
      for (const [j, larga] of larguras.entries()) {
        const alta = cada * (0.5 + 0.09 * ((i * 2 + j * 3) % 4))
        if (x + larga > a - 3) break
        pecas.push(
          { forma: caixa(x, y - alta - 1, x + larga, y - 0.6, 0.4), mat: liso(j % 2 === 0 ? PAPELAO : [0xa2, 0x88, 0x68]), o: { tabua: 0, bisel: 0.6, contorno: 0.28, tom: 0.88, semente: 62 + j } },
          { forma: caixa(x + larga * 0.24, y - alta * 0.62 - 1, x + larga * 0.76, y - alta * 0.28 - 1, 0.2), mat: liso(PAPEL_BRANCO), o: { ...RENTE, contorno: 0.14, tom: 0.92, semente: 66 + j } },
        )
        x += larga + 1.4
      }
    }
    pecas.push({ forma: caixa(-a + 2, y - 0.8, a - 2, y + 0.8, 0.2), mat: liso([0x8e, 0x93, 0x95]), o: { tabua: 0, bisel: 0.4, contorno: 0.26, semente: 70 + i } })
  }
  return pecas
}

/** Uma porta de tela de frente, de `x0` a `x1`, na 3/4: a moldura, a travessa e o arame. */
export function portaDeFrente(c: ContextoDoMovel, [x0, x1]: Ponto, b: number, sem: number): PecaDaTela[] {
  const [topo, chao] = [b - ALTURA_DO_ARMARIO, b]
  const fora = caixa(x0, topo + 1.2, x1, chao - 2, 0.5)
  const dentro = caixa(x0 + 1.8, topo + 3, x1 - 1.8, chao - 3.8, 0.2)
  const meio = (topo + chao) / 2
  return [
    { forma: dentro, mat: liso(ARAME), o: { ...RENTE, semente: sem, textura: texTela } },
    { forma: menos(fora, dentro), mat: c.m.metal, o: { tabua: 0, bisel: 0.7, contorno: 0.3, tom: 0.86, semente: sem + 1 } },
    { forma: caixa(x0 + 1.4, meio - 0.9, x1 - 1.4, meio + 0.9), mat: c.m.metal, o: { tabua: 0, bisel: 0.6, contorno: 0.26, tom: 0.86, semente: sem + 2 } },
  ]
}

/** O cadeado de latão, de frente. */
function cadeadoDeFrente(x: number, y: number): PecaDaTela[] {
  return [
    { forma: cadeia([[x - 1.2, y + 0.4], [x - 1.2, y - 1.6], [x + 1.2, y - 1.6], [x + 1.2, y + 0.4]], 0.42), mat: CROMADO, o: { tabua: 0, bisel: 0.3, contorno: 0.3, semente: 90 } },
    { forma: caixa(x - 2.1, y, x + 2.1, y + 4, 0.9), mat: liso(LATAO), o: { tabua: 0, bisel: 0.9, contorno: 0.32, semente: 91 } },
    { forma: elipse(x, y + 2.1, 0.5, 0.7), mat: liso([0x5a, 0x4c, 0x36]), o: { ...RENTE, semente: 92 } },
  ]
}

/** O armário fechado, cheio ou vazio; `porCima` = o que mais vai no teto e, na 3/4, na frente. */
export const comArmario = (cheio: boolean, porCima?: (c: ContextoDoMovel, cena: Cena, a: number, b: number) => PecaDaTela[]): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA_DO_ARMARIO, (daqui, a, b) => {
    porTeto(c, daqui, [-a, -b, a, b - 1.4], cheio)
    const L = daqui.partes
    // As portas, de cima, são um fio na frente; no meio, a trava com o cadeado.
    for (const [x0, x1] of [[-a + 0.8, -0.4], [0.4, a - 0.8]] as const) L.push(c.peca(caixa(x0, b - 1.6, x1, b - 0.2, 0.4), c.m.metal, { tabua: 0, bisel: 0.5, contorno: 0.3, semente: 50 }))
    const extra = porCima?.(c, daqui, a, b) ?? []
    if (extra.length === 0) L.push(c.peca(caixa(-2, b - 1, 2, b + 0.8, 0.7), liso(LATAO), { tabua: 0, bisel: 0.7, contorno: 0.32, semente: 52 }))
    soNaTresQuartos(c.peca, daqui, 0, b + 0.9, [
      ...doInterior(a, b - 1.4, cheio),
      ...portaDeFrente(c, [-a + 1.2, -0.3], b - 1.4, 74),
      ...portaDeFrente(c, [0.3, a - 1.2], b - 1.4, 78),
      ...(extra.length === 0 ? cadeadoDeFrente(0, b - ALTURA_DO_ARMARIO * 0.52) : extra),
    ])
  })
}

export const montarArmarioDeEvidencias = comArmario(true)

/** A tarja de lacre: amarela, com as riscas escuras tortas. */
export const texLacre: Textura = (u, _v, _x, _y, _p, s, escala) => {
  const t = (u + _v) / 5
  tingir(s, GRAFITE, traco((t - Math.round(t)) * 5, 0.9, escala) * 0.72)
}

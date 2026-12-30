/**
 * A CONTA EM GRADE DAS NAVES CAÍDAS (30/12/2026). A nave destruída tem o dobro de pedaços da inteira, e quase todos com contorno de muitos
 * cantos, roído ou rasgado: a distância até a beira era refeita, canto por canto, em cada ponto de cada pedaço, e a pintura levava de 3 a 8
 * vezes a da nave avariada. Aqui a distância é feita uma vez a cada `PASSO` px e lida entre os quatro vizinhos; só perto da beira, onde o olho
 * vê o corte, a conta é a inteira. O contorno sai igual, e o miolo de cada pedaço custa quase nada.
 */
import type { DaFatia, Obra } from '../apoioDaLoja'
import type { Forma } from '../formas'
import type { Desenho, naMedida, VersaoDaMaquina } from '../vapor/apoio'

/** De quantos em quantos px do protótipo (56 por casa) a distância é guardada: no miolo, perto da beira e na beira. */
const PASSO = { longe: 5, perto: 1.6, beira: 0.7 }
/** A que distância da beira cada passo mais fino entra: mais que o maior erro da leitura no passo de cima. */
const ENTRA = { perto: 5, beira: 1.2 }
/** O pedaço pequeno (a engrenagem, o caco) é quase todo beira: nele a grade não poupa nada. */
const ESTREITO = 24
/** Além da caixa da forma: a sombra e a borda macia leem um pouco para fora. */
const SOBRA = 8
/** A borda mais macia que isto não tem corte a mostrar: ela lê só um passo. */
const MACIA = 1.2
const PASSO_DA_MACIA = 2

type Caixa = Forma['b']
type Campo = (x: number, y: number) => number

export const crescida = (b: Caixa, sobra: number): Caixa => [b[0] - sobra, b[1] - sobra, b[2] + sobra, b[3] + sobra]

/** Um campo liso guardado de `passo` em `passo` px na caixa: cada nó é feito quando alguém passa por ele (0 = ainda não), e fora dela a conta é direta. */
export function liso([x0, y0, x1, y1]: Caixa, passo: number, conta: Campo): Campo {
  const colunas = Math.ceil((x1 - x0) / passo) + 2
  const linhas = Math.ceil((y1 - y0) / passo) + 2
  const porPx = 1 / passo
  let nos: Float32Array | null = null
  return (x, y) => {
    const gx = (x - x0) * porPx
    const gy = (y - y0) * porPx
    if (!(gx >= 0 && gy >= 0 && gx < colunas - 1 && gy < linhas - 1)) return conta(x, y)
    const v = (nos ??= new Float32Array(colunas * linhas))
    const i = gx | 0
    const j = gy | 0
    const k = j * colunas + i
    let a = v[k]
    if (a === 0) a = v[k] = conta(x0 + i * passo, y0 + j * passo)
    let b = v[k + 1]
    if (b === 0) b = v[k + 1] = conta(x0 + (i + 1) * passo, y0 + j * passo)
    let c = v[k + colunas]
    if (c === 0) c = v[k + colunas] = conta(x0 + i * passo, y0 + (j + 1) * passo)
    let d = v[k + colunas + 1]
    if (d === 0) d = v[k + colunas + 1] = conta(x0 + (i + 1) * passo, y0 + (j + 1) * passo)
    const tx = gx - i
    const cima = a + (b - a) * tx
    return cima + (c + (d - c) * tx - cima) * (gy - j)
  }
}

/** Fora da caixa não há peça: num pedaço girado isso é quase metade dos pontos visitados. A distância é a que falta até ela, no mínimo. */
const alem = ([x0, y0, x1, y1]: Caixa, sobra: number, x: number, y: number): number => sobra + Math.max(x0 - x, x - x1, y0 - y, y - y1)

const estreita = ({ b }: Forma): boolean => Math.min(b[2] - b[0], b[3] - b[1]) < ESTREITO

/** A mesma forma, com a distância lida da grade: larga no miolo e cada vez mais fina até a beira. */
export function emGrade(f: Forma): Forma {
  if (estreita(f)) return f
  const conta: Campo = (x, y) => f.d(x, y)
  const caixa = crescida(f.b, SOBRA)
  const [x0, y0, x1, y1] = caixa
  const longe = liso(caixa, PASSO.longe, conta)
  const perto = liso(caixa, PASSO.perto, conta)
  const beira = liso(caixa, PASSO.beira, conta)
  return {
    b: f.b,
    d(x, y) {
      if (x < x0 || x > x1 || y < y0 || y > y1) return alem(caixa, SOBRA, x, y)
      let d = longe(x, y)
      if (d >= ENTRA.perto || d <= -ENTRA.perto) return d
      d = perto(x, y)
      return d < ENTRA.beira && d > -ENTRA.beira ? beira(x, y) : d
    },
  }
}

/** A forma de borda macia (a sombra, a fuligem) ou a que só guia um pincel: um passo só em todo lugar, até `folga` px além da caixa. */
export function soNaGrade(f: Forma, folga = 0): Forma {
  const caixa = crescida(f.b, SOBRA + folga)
  const [x0, y0, x1, y1] = caixa
  const lida = liso(caixa, PASSO_DA_MACIA, (x, y) => f.d(x, y))
  return { b: f.b, d: (x, y) => (x < x0 || x > x1 || y < y0 || y > y1 ? alem(caixa, SOBRA + folga, x, y) : lida(x, y)) }
}

/** A obra com que as naves caídas se desenham: tudo que é posto nela tem a distância em grade. */
export function obraEmGrade(o: Obra, prontas = new WeakMap<Forma, Forma>()): Obra {
  const pronta = (f: Forma): Forma => {
    let feita = prontas.get(f)
    if (feita === undefined) {
      feita = emGrade(f)
      prontas.set(f, feita)
      prontas.set(feita, feita)
    }
    return feita
  }
  return {
    bloco: (forma, z0, z1, cor, semente, daFatia) => o.bloco(pronta(forma), z0, z1, cor, semente, daFatia),
    chapa: (forma, z, cor, semente, daFatia: DaFatia = {}) => o.chapa((daFatia.suave ?? 0) > MACIA ? soNaGrade(forma, daFatia.suave ?? 0) : pronta(forma), z, cor, semente, daFatia),
    sombra: (forma, alto, forca, solta) => o.sombra(pronta(forma), alto, forca, solta),
    em: (x, y, ang) => obraEmGrade(o.em(x, y, ang), prontas),
    pilha: () => o.pilha(),
  }
}

/** A versão destruída: o desenho na obra em grade, e a fumaça escura que sai do rasgo em (`x`, `y`). */
export function caida(medida: ReturnType<typeof naMedida>, desenho: Desenho, x: number, y: number): VersaoDaMaquina {
  const versao = medida.versao((o, a, b, c) => desenho(obraEmGrade(o), a, b, c), { vapor: { x, y, fumaca: 'escura' } })
  return {
    ...versao,
    inteira(c, cena) {
      versao.inteira(c, cena)
      cena.distanciaCerta = true
      // A sombra no chão é a forma arrastada do pé ao alto, uma conta por parada em cada ponto: ela também é macia, e lê a grade.
      cena.sombras.forEach((s, i) => { if (s.forca !== 0) cena.sombras[i] = { ...s, forma: soNaGrade(s.forma) } })
    },
  }
}

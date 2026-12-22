/**
 * BALCÃO EM L COM BANQUETAS (22/12/2026, família "Balcão e fogo da taverna" do item 16 do goal): o balcão que fecha o
 * canto do bar. O salão fica por fora (embaixo e à direita na pegada de partida) e quem serve, no vazio do L. O
 * `balcaoDeTaverna` é reto, com a chopeira e as banquetas de corpo inteiro na frente.
 *
 * A 25% de zoom sobra um L de madeira clara com uma fila de meias-luas cor de vinho por fora: "balcão, e tem lugar para
 * sentar". A meia-lua é o que diz que o tampo está ACIMA das banquetas: elas somem embaixo dele, com a sombra dele em
 * cima.
 *
 * AS TÁBUAS correm no comprido de cada braço e se encontram na quina em DIAGONAL, como numa moldura: é a emenda que faz o
 * L ser um móvel só, e não dois balcões encostados. Uma peça por tábua, porque a fresta da textura cai onde a semente
 * manda. São três alturas: o degrau escuro de quem serve, o tampo e o beiral boleado, mais claro, do lado do salão.
 *
 * Em cima, poucas coisas, juntas de duas em duas perto de onde alguém senta: três canecas, a garrafa verde, as moedas e a
 * vela. Espalhadas a distâncias iguais, liam como tabuleiro.
 *
 * Nasce com 4 x 2,6 casas e estica nos dois braços: o tampo tem sempre 0,6 casa de fundura, e cada casa a mais ganha uma
 * banqueta. Encolhido, as coisas de cima vão saindo, em vez de empilhar.
 *
 * As outras versões (sem banquetas, de recepção, de oficina, só a quina) estão em `versoes/balcaoEmLVersoes.ts` e usam as
 * peças daqui. Dois lugares de material: `madeira` (o balcão e o aro da banqueta) e `assento` (o estofado).
 */
import { hash, type Rgb } from '../../ruido'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { anel, caixa, capsula, dentroDe, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Textura } from './motor'
import { claridade, liso, luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { clarao, fogoDaVela, toco, type Vela } from './apoioDoFogoEVela'
import { garrafaEmPe, VIDRO_VERDE } from './garrafas'
import { COBRE, moeda, OURO, pilhaDeMoedas } from './moedasEmPilha'
import { anelExato, passo } from './fossoDeArena'
import { canecaDeEstanho, noTampo } from './apoioDoBalcaoEFogo'

/** A fundura do tampo e a altura do balcão: 0,6 casa (px). */
const FUNDURA = 33.6
const ALTURA = 33.6
/** A banqueta: 0,4 casa de largura, com metade embaixo do tampo (px). */
const RAIO_DA_BANQUETA = 11.2
const ALTURA_DA_BANQUETA = 24
/** O escuro levantado: o marrom apagado do vão embaixo do tampo. */
const ESCURO_DO_BALCAO: Rgb = [0x52, 0x40, 0x34]
const LATAO: MaterialDaPeca = { classe: 'metal', rgb: [0xac, 0x8b, 0x4e] }

// ---------- a planta ----------

/** Onde o L fica: as pontas dos dois braços, as duas beiras do salão e a fundura do tampo (px). */
export interface Planta {
  /** A ponta do braço comprido (a esquerda) e a do curto (o alto). */
  readonly x0: number
  readonly y0: number
  /** A beira do salão embaixo do braço curto (a direita) e do comprido (embaixo). */
  readonly xs: number
  readonly ys: number
  readonly f: number
}

/** A menor pegada em que o tampo ainda tem a fundura inteira (px); menor que isso, o balcão encolhe por igual. */
const MENOR_LADO = 62

/** Desenha o balcão na medida de verdade; `sai`: a sobra para as banquetas, do lado do salão (px). */
export function noBalcao(c: ContextoDoMovel, cena: Cena, sai: number, desenhar: (cena: Cena, planta: Planta) => void): void {
  const k = Math.min(1, c.w / MENOR_LADO, c.h / MENOR_LADO)
  const [w, h] = [c.w / k, c.h / k]
  noTamanho(c, cena, [w, h], (alvo) => {
    alvo.corDoPiso = ESCURO_DO_BALCAO
    desenhar(alvo, { x0: -w / 2, y0: -h / 2, xs: w / 2 - sai, ys: h / 2 - sai, f: FUNDURA })
  })
}

export type Braco = 'longo' | 'curto'

/** Do braço para a peça: `ao` px a contar da ponta e `de` px a contar da beira de dentro. */
export function noBraco({ x0, y0, xs, ys, f }: Planta, braco: Braco, ao: number, de: number): Ponto {
  return braco === 'longo' ? [x0 + ao, ys - f + de] : [xs - f + de, y0 + ao]
}

/** O comprimento do braço, da ponta até a beira de fora do outro. */
export function comprido({ x0, y0, xs, ys }: Planta, braco: Braco): number {
  return braco === 'longo' ? xs - x0 : ys - y0
}

/** O trecho livre do braço, da ponta até a quina (px): no balcão curto as coisas saem de cima, em vez de empilhar. */
export const livreNo = (planta: Planta, braco: Braco): number => comprido(planta, braco) - planta.f

/** Um ponto do braço, em fração do trecho livre (0 = junto da ponta, 1 = junto da quina). */
export function aoLongo(planta: Planta, braco: Braco, fracao: number, de: number): Ponto {
  return noBraco(planta, braco, 8 + (livreNo(planta, braco) - 8) * fracao, de)
}

// ---------- o tampo ----------

/**
 * O perfil do balcão, da beira de dentro para o salão (px): o degrau de quem serve, uma tábua mais baixa e escura; as duas
 * tábuas largas do tampo; e o beiral boleado onde se debruça. São as três alturas que fazem balcão: com tudo no mesmo
 * plano e três frestas iguais, ele lia como estrado ou passarela.
 */
const DEGRAU = 7.4
const BEIRAL = 5.8
const TABUA_DE_DENTRO = 11.2
/** O meio do tampo, onde as coisas ficam: a distância da beira de dentro (px). */
export const MEIO_DO_TAMPO = 17.6
/** A cabeceira, a tábua atravessada que fecha a ponta do braço (px). */
const CABECEIRA = 6
/** A fresta entre duas tábuas e a da emenda da quina (px). */
const FRESTA = 0.6
/** O canto de fora do L, gasto de tanto esbarrão (px). */
const CANTO = 4
/** Na quina redonda, o raio da beira de dentro (px); o de fora é este mais a fundura. */
const RAIO_DE_DENTRO = 9
/** As aduelas da quina redonda: quantas, de um braço ao outro. */
const ADUELAS = 4

/** O corpo do balcão fica recuado embaixo do beiral (px): é dele a sombra comprida no chão e, na vista 3/4, a frente. */
const RECUO_DO_CORPO = 3.2

/** Como os dois braços se encontram: cortados na diagonal, ou numa curva de aduelas (e aí as pontas saem retas). */
export type Quina = 'diagonal' | 'redonda'

/** A madeira do tampo: o veio, a mancha de anos de copo e as faixas onde o verniz ficou. */
function texDoTampo(madeira: MaterialDaPeca, sem: number): Textura {
  const veio = texturaDaClasse(madeira.classe)
  return (u, v, x, y, p, s, escala) => {
    veio?.(u, v, x, y, p, s, escala)
    s[3] += ruido(x * 0.028 + sem, y * 0.028) * 0.15 + 0.08 * passo(0.02, 0.3, ruido(u * 0.016 + sem, v * 0.13))
    // Riscos curtos de faca e de caneco arrastado, em qualquer rumo.
    if (Math.abs(ruido(x * 0.24 + y * 0.31 + sem * 3, y * 0.05 - x * 0.03)) < 0.012) s[3] -= 0.08
  }
}

/** Uma faixa do balcão, no comprido: de `q0` a `q1` px da beira de dentro, com o tom, o chanfro e a sombra dela. */
interface Faixa {
  readonly q0: number
  readonly q1: number
  readonly tom: number
  readonly bisel: number
  /** A sombra na faixa vizinha (px): o degrau fica embaixo, e o beiral passa por cima. */
  readonly sobe: number
  /** Balcão comprido não sai de uma tábua só: onde ela é emendada, em fração do braço. */
  readonly emenda?: number
}

function faixas(f: number): readonly Faixa[] {
  const q = DEGRAU + TABUA_DE_DENTRO
  return [
    { q0: 0, q1: DEGRAU, tom: 0.76, bisel: 0.9, sobe: 0, emenda: 0.46 },
    { q0: DEGRAU, q1: q - FRESTA / 2, tom: 0.98, bisel: 1.2, sobe: 1.7, emenda: 0.3 },
    { q0: q + FRESTA / 2, q1: f - BEIRAL, tom: 1.05, bisel: 1, sobe: 0.7, emenda: 0.68 },
    { q0: f - BEIRAL, q1: f, tom: 1.16, bisel: 2.5, sobe: 1.1 },
  ]
}

const PREGO_DO_TAMPO: Rgb = [0x55, 0x48, 0x40]

/** As faixas de um braço e a cabeceira. Na quina redonda ele para onde a curva começa e tem a ponta cortada, sem cabeceira. */
function braco(c: ContextoDoMovel, cena: Cena, planta: Planta, qual: Braco, quina: Quina, sem: number): void {
  const madeira = c.m.madeira
  const eixo = qual === 'longo' ? 0 : QUARTO
  const textura = texDoTampo(madeira, sem)
  const P = c.peca
  const L = cena.partes
  const { f } = planta
  const todo = comprido(planta, qual)
  const redonda = quina === 'redonda'
  const livre = todo - f - (redonda ? RAIO_DE_DENTRO : 0)
  /** O pedaço do braço entre as funduras `q0` e `q1`, da distância `a0` até a emenda da quina (ou até `a1`). */
  const tira = (q0: number, q1: number, a0: number, a1?: number): Forma => {
    const fim = (q: number): number => a1 ?? (redonda ? livre : todo - f + q) - FRESTA / 2
    return poligono([noBraco(planta, qual, a0, q0), noBraco(planta, qual, fim(q0), q0), noBraco(planta, qual, fim(q1), q1), noBraco(planta, qual, a0, q1)])
  }
  const canto = caixa(planta.x0 - 9, planta.y0 - 9, planta.xs, planta.ys, CANTO)
  faixas(f).forEach(({ q0, q1, tom, bisel, sobe, emenda }, i) => {
    const miolo = i === 1 || i === 2
    const inicio = miolo && !redonda ? CABECEIRA + FRESTA : 0
    const em = emenda === undefined || livre < 80 ? undefined : livre * (emenda + 0.12 * (hash(i, 1, sem) - 0.5))
    const trechos = em === undefined ? [tira(q0, q1, inicio)] : [tira(q0, q1, inicio, em - 0.35), tira(q0, q1, em + 0.35)]
    trechos.forEach((forma, j) => {
      L.push(P(i === 3 && !redonda ? dentroDe(forma, canto) : forma, madeira, {
        eixo,
        tabua: 0,
        bisel,
        contorno: 0.13,
        tom: tom + 0.09 * (hash(i * 2 + j, 3, sem) - 0.5),
        textura,
        semente: sem + 1 + i * 2 + j,
        projeta: sobe > 0 ? { dist: sobe, forca: 0.34, suave: 0.8 } : undefined,
      }))
    })
    if (em === undefined || !miolo) return
    for (const lado of [-1, 1]) {
      const [x, y] = noBraco(planta, qual, em + lado * 2.8, (q0 + q1) / 2)
      L.push(P(elipse(x, y, 0.8, 0.8), liso(PREGO_DO_TAMPO), { bisel: 0.5, contorno: 0, semente: sem + 10 + i }))
    }
  })
  if (redonda) return
  L.push(P(tira(DEGRAU, f - BEIRAL, 0, CABECEIRA), madeira, { eixo: eixo + QUARTO, tabua: 0, bisel: 1.4, contorno: 0.15, tom: 1.04, textura, semente: sem + 20, projeta: { dist: 0.9, forca: 0.3, suave: 0.7 } }))
}

/** O quarto de rosca da quina redonda, para baixo e para a direita do meio: a conta exata, barata para a sombra. */
const quartoDeRosca = (cx: number, cy: number, r0: number, r1: number): Forma => dentroDe(anelExato(cx, cy, r0, r1), caixa(cx, cy, cx + r1, cy + r1))

/** Um pedaço de rosca: entre os raios `r0` e `r1`, do rumo `a0` ao `a1` (rad). */
function setor(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): Forma {
  const PASSOS = 5
  const arco = (r: number): Ponto[] => Array.from({ length: PASSOS + 1 }, (_, i): Ponto => {
    const a = a0 + ((a1 - a0) * i) / PASSOS
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  })
  return poligono([...arco(r1), ...arco(r0).reverse()])
}

/** A quina redonda: as aduelas em leque, com o veio acompanhando a curva, e o beiral inteiro em volta. */
function curvaDeAduelas(c: ContextoDoMovel, cena: Cena, { xs, ys, f }: Planta, sem: number): void {
  const madeira = c.m.madeira
  const textura = texDoTampo(madeira, sem)
  const R = f + RAIO_DE_DENTRO
  const [cx, cy] = [xs - R, ys - R]
  faixas(f).forEach(({ q0, q1, tom, bisel, sobe }, i) => {
    const n = i === 1 || i === 2 ? ADUELAS : 2
    const [r0, r1] = [RAIO_DE_DENTRO + q0, RAIO_DE_DENTRO + q1]
    const folga = FRESTA / 2 / r1
    for (let k = 0; k < n; k += 1) {
      const [a0, a1] = [(QUARTO * k) / n, (QUARTO * (k + 1)) / n]
      cena.partes.push(c.peca(setor(cx, cy, r0, r1, a0 + folga, a1 - folga), madeira, {
        eixo: (a0 + a1) / 2 + QUARTO,
        tabua: 0,
        bisel,
        contorno: 0.13,
        // As duas tábuas de uma aduela têm o mesmo tom: é uma cunha só. O beiral da curva olha de frente para a luz: com o
        // tom dos braços, estourava.
        tom: n === ADUELAS ? tom + 0.13 * (hash(k, 4, sem) - 0.5) : Math.min(tom, 1.06),
        textura,
        semente: sem + 1 + i * ADUELAS + k,
        projeta: sobe > 0 ? { dist: sobe, forca: 0.34, suave: 0.8 } : undefined,
      }))
    }
  })
}

/** A cantoneira de latão que protege a quina de fora, com os cravos. */
function cantoneira(c: ContextoDoMovel, cena: Cena, { xs, ys }: Planta, sem: number): void {
  const [perna, grossa] = [14, 3.6]
  const chapa = menos(caixa(xs - perna, ys - perna, xs + 0.1, ys + 0.1, CANTO), caixa(xs - perna - 9, ys - perna - 9, xs - grossa, ys - grossa, 1.4))
  cena.partes.push(c.peca(chapa, LATAO, { tabua: 0, bisel: 1.2, contorno: 0.22, metal: 0.1, semente: sem, projeta: { dist: 0.8, forca: 0.34, suave: 0.6 } }))
  for (const [i, [x, y]] of ([[xs - perna + 2.4, ys - grossa / 2], [xs - grossa / 2, ys - perna + 2.4]] as const).entries()) {
    cena.partes.push(c.peca(elipse(x, y, 0.95, 0.95), LATAO, { tabua: 0, bisel: 0.8, contorno: 0.3, metal: 0.1, tom: 1.1, semente: sem + 1 + i }))
  }
}

/** O tampo inteiro: a sombra no chão, o vão escuro que aparece nas frestas, os dois braços e a quina. */
export function tampoEmL(c: ContextoDoMovel, cena: Cena, planta: Planta, sem: number, quina: Quina = 'diagonal'): void {
  const { x0, y0, xs, ys, f } = planta
  const redonda = quina === 'redonda'
  const R = f + RAIO_DE_DENTRO
  const fim = redonda ? R : 0
  // Um pedaço por vez, e não o L inteiro: a caixa do L é quase toda vazio, e a sombra dela custava o dobro.
  const canto = redonda ? 0.6 : CANTO
  const pedacos = (recuo: number): Forma[] => {
    const retos = [caixa(x0, ys - f, xs - Math.max(fim, recuo), ys - recuo, canto), caixa(xs - f, y0, xs - recuo, ys - Math.max(fim, recuo), canto)]
    return redonda ? [...retos, quartoDeRosca(xs - R, ys - R, RAIO_DE_DENTRO, R - recuo)] : retos
  }
  cena.sombras.push(...pedacos(0).map((forma) => contato(forma, 0.34)), ...pedacos(RECUO_DO_CORPO).map((forma) => ({ forma, z: ALTURA * 1.1, forca: 0.32 })))
  // A sombra que ele faz nas banquetas é mais curta que a de verdade: inteira, ela apagava as meias-luas.
  const fundo = redonda
    ? [caixa(x0 + 0.4, ys - f + 0.6, xs - R + 1, ys - 0.6), caixa(xs - f + 0.6, y0 + 0.4, xs - 0.6, ys - R + 1), quartoDeRosca(xs - R, ys - R, RAIO_DE_DENTRO + 0.6, R - 0.6)]
    : [caixa(xs - f + 0.7, y0 + 0.7, xs - 0.7, ys - f + 3, 1), caixa(x0 + 0.7, ys - f + 0.7, xs - 0.7, ys - 0.7, CANTO)]
  for (const [i, forma] of fundo.entries()) {
    cena.partes.push(c.peca(forma, liso(c.m.madeira.rgb), { tabua: 0, bisel: 0, contorno: 0, tom: 0.5, semente: sem + i, projeta: { dist: 4.6, forca: 0.44, suave: 1.8 } }))
  }
  braco(c, cena, planta, 'longo', quina, sem + 30)
  braco(c, cena, planta, 'curto', quina, sem + 60)
  if (redonda) curvaDeAduelas(c, cena, planta, sem + 90)
  else cantoneira(c, cena, planta, sem + 120)
}

// ---------- as banquetas ----------

/** O estofado do assento: fofo no meio, com a costura perto do aro e o gasto de quem senta. */
function texDoEstofado(c: ContextoDoMovel, [x, y]: Ponto, r: number, tecido: MaterialDaPeca, sem: number): Textura {
  const trama = texturaDaClasse(tecido.classe)
  const luz = luzNaCoisa(c.giro, 0)
  return (u, v, px, py, p, s, escala) => {
    trama?.(u, v, px, py, p, s, escala)
    const dx = (px - x) / r
    const dy = (py - y) / r
    const t = Math.sqrt(dx * dx + dy * dy) || 1e-6
    // Almofada: sobe da costura para o meio, e afunda um nada onde se senta.
    const inc = 1.15 * passo(0.55, 0.96, t) - 0.3 * passo(0.5, 0.1, t)
    s[3] += 0.8 * claridade(luz, (-dx / t) * inc, (-dy / t) * inc) + ruido(px * 0.16 + sem, py * 0.16) * 0.18
    s[3] += 0.07 * passo(0.05, 0.3, ruido(px * 0.24, py * 0.24 + sem))
  }
}

/** Uma banqueta redonda, de aro de madeira e assento estofado. Vai antes do tampo, que a cobre pela metade. */
function banqueta(c: ContextoDoMovel, cena: Cena, meio: Ponto, sem: number): void {
  const [x, y] = meio
  const r = RAIO_DA_BANQUETA
  const forma = elipse(x, y, r, r)
  cena.sombras.push(contato(forma, 0.3), { forma, z: ALTURA_DA_BANQUETA, forca: 0.3 })
  cena.partes.push(c.peca(forma, c.m.madeira, { eixo: hash(1, sem, 961) * 3, tabua: 0, bisel: 1.6, contorno: 0.18, tom: 0.98, semente: sem }))
  const estofo = r * 0.8
  cena.partes.push(c.peca(elipse(x, y, estofo, estofo), c.m.assento, { tabua: 0, bisel: 0, contorno: 0.2, tom: 1.12, textura: texDoEstofado(c, meio, estofo, c.m.assento, sem), semente: sem + 1, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } }))
}

/** As banquetas dos dois braços, uma por casa: nenhuma no mesmo passo da outra, e umas mais enfiadas. */
function banquetasDoBalcao(c: ContextoDoMovel, cena: Cena, planta: Planta, sem: number): void {
  const casa = c.g
  for (const [b, qual] of (['longo', 'curto'] as const).entries()) {
    // Na quina, a banqueta de um braço entraria na do outro: o curto começa depois dela.
    const ate = comprido(planta, qual) - (qual === 'curto' ? planta.f * 0.5 : 6)
    const n = Math.max(1, Math.round(ate / casa))
    for (let i = 0; i < n; i += 1) {
      const ao = ((i + 0.5 + (hash(i, b, sem) - 0.5) * 0.26) / n) * ate
      const enfiada = 0.3 + 2.6 * hash(i, b + 2, sem)
      banqueta(c, cena, noBraco(planta, qual, ao, planta.f - enfiada), sem + 10 + b * 40 + i * 3)
    }
  }
}

// ---------- em cima ----------

/** A marca molhada que uma caneca deixou: um anel falhado, mais escuro que a madeira. */
export function marcaMolhada(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, r: number, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => { s[5] = 0.23 * passo(-0.3, 0.12, ruido(px * 0.2 + sem, py * 0.2)) }
  cena.partes.push(c.peca(anel(x, y, r, r, r * 0.78, r * 0.78), liso([0x40, 0x2a, 0x1c]), { bisel: 0, contorno: 0, suave: 0.7, textura, semente: sem }))
}

/** O raio de uma caneca do balcão (px): 0,22 casa de largura. Na medida da ficha (0,15), ela sumia a 64 px por casa. */
export const RAIO_DA_CANECA = 6.2

/** A vela no pratinho de estanho, com o clarão dela na madeira. */
export function velaNoPrato(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, sem: number): void {
  clarao(c, cena, [x, y], 25, 25, 0.5, sem)
  const prato: MaterialDaPeca = { classe: 'metal', rgb: [0x86, 0x7c, 0x68] }
  cena.partes.push(c.peca(uniao(elipse(x, y, 6.8, 6.8), capsula(x + 5.6, y + 3.4, x + 8.6, y + 5.2, 1.5)), prato, { tabua: 0, bisel: 1.3, contorno: 0.22, metal: 0.14, semente: sem + 1, projeta: { dist: 1.4, forca: 0.4, suave: 1 } }))
  cena.partes.push(c.peca(elipse(x, y, 5, 5), prato, { tabua: 0, bisel: 0, contorno: 0.06, metal: 0, tom: 0.88, recesso: { k: 1, forca: 0.24 }, semente: sem + 2 }))
  const vela: Vela = { x, y, r: 3.3, alta: 8, escorre: 2.3, derretida: 0.4 }
  toco(c, cena, vela, { acesa: true, semSombraNoChao: true }, sem + 3)
  fogoDaVela(c, cena, vela, sem + 12)
}

/** As moedas de troco: uma pilhinha e as soltas perto dela, uma de cobre. */
function troco(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, sem: number): void {
  moeda(c, cena, { x: x + 6.4, y: y - 3.2, sem }, OURO, 1.2)
  moeda(c, cena, { x: x + 8.6, y: y + 1.2, tom: 0.96, sem: sem + 1 }, COBRE, 1.2)
  moeda(c, cena, { x: x - 5.4, y: y + 3.4, tom: 1.02, sem: sem + 2 }, OURO, 1.2)
  moeda(c, cena, { x: x + 4.4, y: y + 4.4, tom: 0.94, sem: sem + 3 }, OURO, 1.2)
  noTampo(c, cena, { x, y, ang: 0 }, (alvo) => pilhaDeMoedas(c, alvo, 0, 0, 4, OURO, sem + 10))
}

export const montarBalcaoEmL: MontarMovel = (c, cena) => noBalcao(c, cena, RAIO_DA_BANQUETA, (alvo, planta) => {
  banquetasDoBalcao(c, alvo, planta, 12000)
  tampoEmL(c, alvo, planta, 12100)
  const em = (qual: Braco, fracao: number, de: number): Ponto => aoLongo(planta, qual, fracao, MEIO_DO_TAMPO + de)
  const caneca = ([x, y]: Ponto, asa: number, dentro: 'espuma' | 'cerveja', sem: number): void => canecaDeEstanho(c, alvo, { x, y, r: RAIO_DA_CANECA, asa, dentro, sem })
  const livre = livreNo(planta, 'longo')
  if (livre > 70) {
    marcaMolhada(c, alvo, em('longo', 0.18, -2.4), 5.8, 12201)
    marcaMolhada(c, alvo, em('longo', 0.54, 3.4), 5.8, 12202)
    marcaMolhada(c, alvo, em('curto', 0.88, -1.6), 5.8, 12203)
    caneca(em('longo', 0.09, 2.4), 2.5, 'espuma', 12230)
  }
  velaNoPrato(c, alvo, em('curto', 0.4, -0.6), 12210)
  const [gx, gy] = em('longo', 0.392, -3.4)
  garrafaEmPe(c, alvo, { x: gx, y: gy, r: 6.2, vidro: VIDRO_VERDE, tampa: 'rolha', sem: 12240 })
  if (livre > 34) caneca([gx + 14, gy + 5.6], 0.5, 'espuma', 12250)
  if (livre > 100) troco(c, alvo, em('longo', 0.75, 1), 12260)
  if (livre > 150) caneca(em('longo', 0.89, -1.4), -0.5, 'cerveja', 12290)
})

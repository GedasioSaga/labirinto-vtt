/**
 * VERSÕES DA ALMOFADA DE CHÃO (22/12/2026): a redonda, franzida, com a borda clara; o PUFE, mais alto e mais redondo, de
 * quatro gomos; a que ficou com um livro em cima; e as três jogadas, uma de cada cor. A quadrada é a `almofadaDeChao.ts`.
 * O id de cada uma é o que o mapa grava. Todas leem o `tecido`; nas três jogadas ele é o da almofada de cima.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import { elipse, type Forma } from '../formas'
import { contato, type Cena } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { porNoLugar } from '../apoioDosCaixotes'
import { ESCURO_DO_PANO, type Altura } from '../apoioDosFardosSacosEVasos'
import { liso, noTamanho, tingir, traco, type Risco } from '../apoioDosLivrosEPapeis'
import { afundado, estofar, frouxa, prega, somar, tonsDoPano, trama } from '../apoioDoCouroEAlmofada'
import { almofadaNoChao, ALTO_DA_ALMOFADA, BOTAO, PEGADA_DA_ALMOFADA } from '../almofadaDeChao'
import { livroFechado } from '../pilhaDeLivros'

const naMedida = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_ALMOFADA, (cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    desenhar(c, cena)
  })
}
const NO_MEIO = { x: 0, y: 0, ang: 0 } as const
const LINHO: Rgb = [0xd4, 0xc7, 0xa5]

/** A redonda: até onde vai, quantas pregas o botão repuxa e quanto ela estufa. */
const REDONDA = { fora: 13, pregas: 9, alto: 6.4 } as const

const redonda = naMedida((c, cena) => {
  const { fora, pregas, alto } = REDONDA
  const cor = c.m.tecido.rgb
  const roda = elipse(0, 0, fora, fora)
  cena.sombras.push(contato(roda, 0.34), { forma: roda, z: ALTO_DA_ALMOFADA, forca: 0.3 })
  // O franzido: sulcos que saem do botão, nenhum do tamanho do outro.
  const sulcos = Array.from({ length: pregas }, (_, i): Altura => {
    const g = ((i + 0.5 * hash(i, 9911, 51)) / pregas) * Math.PI * 2
    const longe = fora * (0.6 + 0.3 * hash(i, 9911, 52))
    return prega([Math.cos(g), Math.sin(g)], [longe * Math.cos(g), longe * Math.sin(g)], 1.1, 1.7)
  })
  const cheia: Altura = (x, y) => {
    const k = Math.min(0.985, Math.hypot(x, y) / (fora - 0.9))
    return alto * Math.sqrt(1 - k * k)
  }
  // A borda: um cordão claro, torcido, costurado na volta. É ele, e não outra faixa, que diz redonda sem virar prato.
  const cordao = misturar(LINHO, cor, 0.22)
  const borda: Risco = (px, py, s, escala) => {
    const d = Math.hypot(px, py) - (fora - 0.85)
    s[3] -= 0.26 * traco(d + 1.3, 0.45, escala)
    const k = traco(d, 0.85, escala)
    if (k <= 0) return
    tingir(s, cordao, 0.94 * k)
    s[3] += k * (0.13 * Math.sin(Math.atan2(py, px) * 44 + d * 2.6) - 0.05)
  }
  estofar(c, porNoLugar(c, cena, NO_MEIO), NO_MEIO, roda, { tons: tonsDoPano(cor), altura: somar(cheia, afundado(0, 0, 3.4, 2.4), frouxa(9912, 0.8), ...sulcos), topo: alto, sem: 9912, base: 0.54, lustre: 0.05, riscos: [trama(9912), borda] }, { contorno: 0.16 })
  porNoLugar(c, cena, NO_MEIO)(elipse(0, 0, 1.25, 1.25), liso(BOTAO), { tabua: 0, bisel: 0.9, contorno: 0.18, semente: 9913, projeta: { dist: 0.5, forca: 0.3, suave: 0.5 } })
})

/** O pufe: o raio, o alto, quanto a volta afunda em cada costura, e a largura e o fundo do vale entre dois gomos (px). */
const PUFE = { r: 13.3, alto: 10, funda: 0.1, vale: 3.1, fundo: 3.6 } as const
const GIRO_DO_PUFE = 0.62

const pufe = naMedida((c, cena) => {
  const { r: raio, alto, funda, vale, fundo } = PUFE
  const tons = tonsDoPano(c.m.tecido.rgb)
  /** Quanto o ponto está longe da costura mais perto (são quatro, em cruz). */
  const daCostura = (x: number, y: number): number => {
    const g = Math.atan2(y, x) - GIRO_DO_PUFE
    return Math.abs(Math.hypot(x, y) * Math.sin(g - Math.round(g / (Math.PI / 2)) * (Math.PI / 2)))
  }
  const beira = (x: number, y: number): number => raio * (1 - funda * Math.pow(0.5 + 0.5 * Math.cos(4 * (Math.atan2(y, x) - GIRO_DO_PUFE)), 2))
  const forma: Forma = { b: [-raio, -raio, raio, raio], d: (x, y) => Math.hypot(x, y) - beira(x, y) }
  cena.sombras.push(contato(forma, 0.36), { forma, z: 13, forca: 0.32 })
  const altura: Altura = (x, y) => {
    const k = Math.min(0.985, Math.hypot(x, y) / beira(x, y))
    const d = daCostura(x, y)
    return alto * Math.sqrt(1 - k * k * k) - fundo * Math.exp((-d * d) / (vale * vale)) - 0.8 * Math.exp((-d * d) / 0.45)
  }
  const costura: Risco = (px, py, s, escala) => {
    s[3] -= 0.24 * traco(daCostura(px, py), 0.42, escala)
  }
  const por = porNoLugar(c, cena, NO_MEIO)
  estofar(c, por, NO_MEIO, forma, { tons, altura: somar(altura, frouxa(9921, 0.9)), topo: alto, sem: 9921, base: 0.52, lustre: 0.06, riscos: [trama(9921), costura] })
  por(elipse(0, 0, 1.9, 1.9), liso(tons.escada[1]), { tabua: 0, bisel: 1.1, contorno: 0.24, semente: 9922, projeta: { dist: 0.7, forca: 0.4, suave: 0.6 } })
})

/** A capa do livro: um vinho de couro gasto, que aparece em cima de qualquer cor de almofada. */
const CAPA_DO_LIVRO: Rgb = [0x7e, 0x50, 0x49]

const comLivro = naMedida((c, cena) => {
  almofadaNoChao(c, cena, { x: 0, y: 0, ang: -0.1, a: 12.7, tons: tonsDoPano(c.m.tecido.rgb), sem: 9931, amassa: afundado(0.6, 0.4, 8, 2.4) })
  livroFechado(c, cena, { x: 0.5, y: 0.2, ang: 0.52, a: 5.2, b: 7, capa: CAPA_DO_LIVRO, topo: 8, degrau: 3, gravado: 'losango', sem: 9939 })
})

/** As duas de baixo têm cor fixa; se a cor escolhida for igual a uma delas, essa vira azul. */
const VIOLETA: Rgb = [0x5f, 0x4c, 0x74]
const OCRE: Rgb = [0xb2, 0x90, 0x4f]
const AZUL: Rgb = [0x43, 0x60, 0x8a]
const outraCor = (cor: Rgb, escolhida: Rgb): Rgb => (Math.abs(cor[0] - escolhida[0]) + Math.abs(cor[1] - escolhida[1]) + Math.abs(cor[2] - escolhida[2]) < 40 ? AZUL : cor)

const tresJogadas = naMedida((c, cena) => {
  const cor = c.m.tecido.rgb
  almofadaNoChao(c, cena, { x: -4.6, y: 4, ang: 0.22, a: 7.7, tons: tonsDoPano(outraCor(VIOLETA, cor)), sem: 9941, botao: BOTAO })
  almofadaNoChao(c, cena, { x: 5, y: 4.4, ang: -0.3, a: 7.4, tons: tonsDoPano(outraCor(OCRE, cor)), sem: 9943, botao: BOTAO, projeta: { dist: 1.8, forca: 0.42, suave: 1.1 } })
  almofadaNoChao(c, cena, { x: 0.4, y: -4.4, ang: 0.62, a: 7.4, tons: tonsDoPano(cor), sem: 9945, botao: BOTAO, projeta: { dist: 2.2, forca: 0.44, suave: 1.2 } })
})

export const versoesDaAlmofadaDeChao: Readonly<Record<string, MontarMovel>> = { redonda, pufe, comLivro, tresJogadas }

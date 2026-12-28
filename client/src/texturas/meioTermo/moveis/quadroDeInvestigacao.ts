/**
 * QUADRO DE INVESTIGAÇÃO (lote M1 da Cidade viva, 28/12/2026): a cortiça do caso, na parede. Desenhado DE FRENTE, como o quadro
 * de chaves e as pinturas: de cima só se veria a beira. As fotos são silhuetas sem rosto, uma casa e um carro; o mapa é um
 * traçado inventado; e o BARBANTE vermelho apagado, de alfinete em alfinete, liga tudo ao suspeito do meio.
 *
 * Como lê de longe: um retângulo pardo com quadradinhos claros e a teia vermelha. Nenhuma letra se lê. A sombra é a da parede,
 * pintada, então a 3/4 sai igual. Esticado, a cortiça cresce e as fotos guardam o tamanho. Material: `moldura`. As outras
 * versões moram em `versoes/quadroDeInvestigacaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naMedida, PAPEL_BRANCO, porAlfinete, porFolha, porFoto, RENTE, SOB_A_FOLHA, sombraNaParede, type MotivoDaFoto } from './apoioDaDelegacia'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { porNoLugar, type Lugar } from './apoioDosCaixotes'
import { liso, noLugar, risco } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, caixa, menos, type Ponto } from './formas'
import { ruido, type Cena, type Textura } from './motor'

export const PEGADA_DO_QUADRO: Ponto = [1.6 * G, 0.9 * G]
const CORTICA: Rgb = [0xb2, 0x8c, 0x66]
const BARBANTE: Rgb = [0xa4, 0x4e, 0x46]
export const ALFINETE_VERMELHO: Rgb = [0xb0, 0x56, 0x4c]
const ALFINETE_AZUL: Rgb = [0x5c, 0x7c, 0x9c]
const BILHETE: Rgb = [0xdc, 0xca, 0x84]
const MOLDURA = 2.6

/** O grão da cortiça: manchas largas e pintas miúdas, sem listra nem quadradinho. */
const texCortica: Textura = (u, v, _x, _y, p, s) => {
  const pinta = ruido(u * 0.95 + p.su * 3, v * 0.95)
  s[3] += ruido(u * 0.2 + p.su, v * 0.2) * 0.14 - Math.max(0, pinta - 0.3) * 0.5 + Math.max(0, -pinta - 0.4) * 0.22
}

/** A cortiça na moldura, com a sombra dela na parede. */
export function porCortica(c: ContextoDoMovel, cena: Cena, a: number, b: number): void {
  const fora = caixa(-a + 1, -b + 1, a - 1.6, b - 2, 0.8)
  const dentro = caixa(-a + 1 + MOLDURA, -b + 1 + MOLDURA, a - 1.6 - MOLDURA, b - 2 - MOLDURA, 0.2)
  sombraNaParede(c, cena, fora, 1.5)
  cena.partes.push(
    c.peca(dentro, liso(CORTICA), { tabua: 0, bisel: 0, contorno: 0.1, recesso: { k: 1.6, forca: 0.4 }, semente: 1, textura: texCortica }),
    c.peca(menos(fora, dentro), c.m.moldura, { tabua: 0, bisel: 0.9, contorno: 0.28, semente: 2 }),
  )
}

export interface FotoPresa extends Lugar {
  readonly motivo: MotivoDaFoto
  readonly grande?: boolean
}

/** O tamanho das fotos: a do suspeito, em pé, e as outras. */
const meiaFoto = (f: FotoPresa): Ponto => (f.grande === true ? [6.4, 7.8] : f.motivo === 'pessoa' || f.motivo === 'pessoaDeLado' ? [4.6, 5.4] : [6.2, 4.8])

/** A foto com o alfinete no alto; devolve onde o barbante se prende. */
export function porFotoPresa(c: ContextoDoMovel, cena: Cena, f: FotoPresa, sem: number): Ponto {
  const [a, b] = meiaFoto(f)
  porFoto(c, cena, { ...f, a, b, sem })
  return [f.x + Math.sin(f.ang) * (b - 0.6), f.y - Math.cos(f.ang) * (b - 0.6)]
}

/** O mapa do bairro: ruas claras, um rio e o círculo no lugar do crime. */
export function porMapa(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const [a, b] = [9.6, 7.4]
  const rua: Rgb = [0xc2, 0xb6, 0x9c]
  const riscos = [
    risco([[-a, -b * 0.3], [-a * 0.3, -b * 0.1], [a * 0.2, -b * 0.5], [a, -b * 0.4]], 0.9, [0x92, 0xae, 0xb8], 0.9),
    risco([[-a * 0.62, -b], [-a * 0.5, b]], 0.5, rua, 0.95), risco([[a * 0.1, -b], [a * 0.18, b]], 0.5, rua, 0.95), risco([[a * 0.66, -b], [a * 0.6, b]], 0.5, rua, 0.95),
    risco([[-a, b * 0.35], [a, b * 0.28]], 0.5, rua, 0.95), risco([[-a, b * 0.75], [a, b * 0.72]], 0.4, rua, 0.95),
    risco(Array.from({ length: 12 }, (_, i): Ponto => [a * 0.38 + Math.cos((i / 12) * Math.PI * 2) * 2.4, b * 0.3 + Math.sin((i / 12) * Math.PI * 2) * 2.2]), 0.42, BARBANTE, 0.95, true),
  ]
  porNoLugar(c, cena, lugar)(caixa(-a, -b, a, b, 0.2), liso([0xd6, 0xd6, 0xc2]), {
    tabua: 0, bisel: 0.2, contorno: 0.2, semente: 60, projeta: SOB_A_FOLHA,
    textura: noLugar(lugar, (px, py, s, escala) => riscos.forEach((pintar) => pintar(px, py, s, escala))),
  })
}

export function porBilhete(c: ContextoDoMovel, cena: Cena, lugar: Lugar, sem: number): void {
  porFolha(c, cena, { ...lugar, a: 3, b: 3, sem, linhas: 3, cor: BILHETE })
}

/** O barbante de um alfinete a outro, com a barriga de quem não esticou bem. */
export function porBarbante(c: ContextoDoMovel, cena: Cena, [x0, y0]: Ponto, [x1, y1]: Ponto, frouxo = 0.5): void {
  const pontos = Array.from({ length: 7 }, (_, i): Ponto => {
    const t = i / 6
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 4 * t * (1 - t) * frouxo]
  })
  cena.partes.push(c.peca(cadeia(pontos, 0.42), liso(BARBANTE), { ...RENTE, contorno: 0.14, semente: 70, projeta: { dist: 1, forca: 0.4, suave: 0.7 } }))
}

export const comQuadro = (desenhar: (c: ContextoDoMovel, cena: Cena, a: number, b: number) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA_DO_QUADRO, (daqui, a, b) => {
    porCortica(c, daqui, a, b)
    desenhar(c, daqui, a, b)
  })
}

export const montarQuadroDeInvestigacao = comQuadro((c, cena, a, b) => {
  porMapa(c, cena, { x: a - 16, y: -b + 13.6, ang: 0.03 })
  porFolha(c, cena, { x: -a + 11, y: b - 13.6, ang: -0.05, a: 5, b: 6.8, sem: 30, linhas: 7 })
  porFolha(c, cena, { x: a - 26, y: b - 12.4, ang: 0.08, a: 5, b: 6, sem: 32, linhas: 6 })
  porBilhete(c, cena, { x: -12.4, y: b - 9.6, ang: -0.1 }, 34)
  porBilhete(c, cena, { x: 12.6, y: -b + 8.6, ang: 0.12 }, 36)
  const suspeito = porFotoPresa(c, cena, { x: 0, y: -0.6, ang: 0.02, motivo: 'pessoa', grande: true }, 10)
  const pontas = [
    porFotoPresa(c, cena, { x: -a + 11, y: -b + 12, ang: 0.06, motivo: 'pessoaDeLado' }, 14),
    porFotoPresa(c, cena, { x: -20, y: -b + 11.6, ang: -0.07, motivo: 'casa' }, 18),
    porFotoPresa(c, cena, { x: a - 11, y: b - 11.6, ang: -0.05, motivo: 'carro' }, 22),
  ]
  const noMapa: Ponto = [a - 12.2, -b + 15.8]
  for (const ponta of [...pontas, noMapa]) porBarbante(c, cena, suspeito, ponta)
  porBarbante(c, cena, pontas[0], [-a + 11, b - 19.6], 0.2)
  for (const [i, [x, y]] of [...pontas, noMapa, [-a + 11, b - 19.6] as Ponto, [a - 26, b - 17.6] as Ponto].entries()) porAlfinete(c, cena, x, y, i % 2 === 0 ? ALFINETE_AZUL : ALFINETE_VERMELHO)
  porAlfinete(c, cena, suspeito[0], suspeito[1], ALFINETE_VERMELHO)
})

/** O papel que cobre: exportado para as versões não repetirem a cor. */
export const PAPEL_DO_QUADRO = PAPEL_BRANCO

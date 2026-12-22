/**
 * AS VERSÕES DA PICARETA E PÁ (22/12/2026, família "Mina" do item 16 do goal). A 1ª versão do painel, a picareta
 * sozinha, é o desenho de `../picaretaEPa.ts`.
 *
 * Cada uma é um arranjo com silhueta própria, para o mestre pôr duas perto sem repetir:
 * - PÁ: deitada ao contrário da picareta, com a lâmina em gota para baixo e a empunhadura vazada em cima;
 * - CRUZADAS EM X: a picareta por cima da pá, as duas pontas para o alto (a marca da mina, no chão da entrada ou na caixa);
 * - MARRETA E PICARETA: quase lado a lado, cada cabeça para um canto, com as pedras que tiraram.
 */
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { contato, type Cena, type MaterialDaPeca } from '../motor'
import { madeiraCrua } from '../apoioDosCaixotes'
import { noTamanho } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO } from '../apoioDasMiudezasDeMesa'
import { marreta, pa, picareta } from '../apoioDaMina'
import { pintarPedacoDeMinerio } from '../pilhaDeMinerio'
import { PEGADA_DA_PICARETA } from '../picaretaEPa'
import type { VersoesDesenhadas } from '.'

/** As ferramentas na medida de partida, com a madeira crua do cabo. */
function comCabo(por: (c: ContextoDoMovel, alvo: Cena, cabo: MaterialDaPeca) => void): MontarMovel {
  return (c, cena) => {
    const cabo = madeiraCrua(c.m.cabo)
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DA_PICARETA, (alvo) => {
      por(c, alvo, cabo)
    })
  }
}

const montarPa = comCabo((c, alvo, cabo) => {
  pa(c, alvo, { x: 0, y: 0, ang: 0.6, k: 1.12 }, cabo, 9210)
})

const montarCruzadas = comCabo((c, alvo, cabo) => {
  pa(c, alvo, { x: -1.6, y: -0.6, ang: -2.5, k: 1.08 }, cabo, 9310)
  picareta(c, alvo, { x: 1.2, y: 0.2, ang: -0.62, k: 1.1 }, cabo, 9320)
})

/** A pedra que a marreta quebrou: o meio (px), o raio e a semente. */
const QUEBRADAS = [[-20.2, 12.8, 2.5, 9430], [-15.6, 15.4, 1.5, 9443], [21.4, -3.6, 1.9, 9456]] as const
const PEDRA_DA_MINA: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: [0x86, 0x80, 0x76] }

const montarMarretaEPicareta = comCabo((c, alvo, cabo) => {
  for (const [x, y, r, sem] of QUEBRADAS) {
    const pedra = pintarPedacoDeMinerio(c.peca, alvo, x, y, r, PEDRA_DA_MINA, 'entulho', sem)
    alvo.sombras.push(contato(pedra, 0.34), { forma: pedra, z: r, forca: 0.3 })
  }
  marreta(c, alvo, { x: 1.4, y: 6.4, ang: 0.13, k: 1.06 }, cabo, 9420)
  picareta(c, alvo, { x: 0.8, y: -4.4, ang: 2.9, k: 1.06 }, cabo, 9410)
})

export const versoesDaPicaretaEPa: VersoesDesenhadas = {
  pa: montarPa,
  cruzadas: montarCruzadas,
  marreta: montarMarretaEPicareta,
}

/**
 * As versões do ARMÁRIO DE COZINHA (28/12/2026, lote M4 da Cidade viva): a 1ª, de madeira, é o desenho de `../armario.ts`. A DE HOJE
 * tem portas claras lisas, tampo de pedra e a cuba de aço com a torneira; aberta, as portas de cima estão escancaradas e a louça
 * aparece. A técnica é a do armário de sempre (a sombra com altura, que a 3/4 levanta), e não a das fatias, porque o perfil é do
 * tipo. A madeira escolhida na ficha tinge as portas; de lado, é o armário de sempre na madeira clara.
 */
import { misturar, type Rgb } from '../../../ruido'
import { ALTURA_DA_BANCADA, ALTURA_DO_ARMARIO_DE_CIMA, DEGRAU, montarArmarioDeLado } from '../armario'
import type { MontarMovel } from '../contexto'
import { caixa, capsula, elipse } from '../formas'
import { contato, ruido, type MaterialDaPeca, type Textura } from '../motor'
import type { VersoesDesenhadas } from '.'

const BRANCO_DA_PORTA: Rgb = [0xe2, 0xde, 0xd2]
const PEDRA: MaterialDaPeca = { classe: 'liso', rgb: [0x9c, 0xa0, 0xa0] }
const INOX: MaterialDaPeca = { classe: 'metal', rgb: [0xb4, 0xb8, 0xba] }
const LOUCAS: readonly Rgb[] = [[0xe6, 0xe2, 0xd6], [0x86, 0xa6, 0xb0], [0xe6, 0xe2, 0xd6], [0xc4, 0x8c, 0x6c]]

/** O salpicado do granito. */
const granito: Textura = (_u, _v, x, y, _p, s) => {
  s[3] += ruido(x * 1.1, y * 1.1) * 0.13 + ruido(x * 0.3, y * 0.3) * 0.04
}

const deHoje = (aberto: boolean): MontarMovel => (c, cena) => {
  const { hw, hh, w, h, peca: P } = c
  // Madeira pintada: na 3/4 a frente mostra as tábuas por baixo da tinta, e não uma chapa lisa.
  const porta: MaterialDaPeca = { ...c.m.madeira, rgb: misturar(c.m.madeira.rgb, BRANCO_DA_PORTA, 0.86) }
  if (c.lado === 'lado') {
    montarArmarioDeLado(c, cena, porta)
    return
  }
  const [zB, zA] = [c.g * ALTURA_DA_BANCADA, c.g * ALTURA_DO_ARMARIO_DE_CIMA]
  const yDegrau = -hh + DEGRAU * h
  cena.sombras.push({ forma: caixa(-hw, -hh, hw, hh, 1), z: zB }, { forma: caixa(-hw, -hh, hw, yDegrau, 1), z: zA }, contato(caixa(-hw, -hh, hw, hh, 1)))
  const L = cena.partes
  // As portas de baixo primeiro, e maiores que o tampo: é da maior peça que a 3/4 tira a cor da frente.
  L.push(P(caixa(-hw, yDegrau - 1, hw, hh, 1), porta, { tabua: 0, bisel: 1.3, semente: 160 }))
  L.push(P(caixa(-hw, yDegrau - 1, hw, hh - 1.6, 0.8), PEDRA, { tabua: 0, bisel: 1.1, contorno: 0.24, semente: 161, textura: granito }))
  // A cuba e a torneira, à direita.
  const [cx, cy] = [0.22 * w, (yDegrau + hh) / 2 - 0.3]
  L.push(P(caixa(cx - 0.2 * w, cy - 0.17 * h, cx + 0.2 * w, cy + 0.17 * h, 2), INOX, { tabua: 0, bisel: 1, contorno: 0.4, semente: 162 }))
  L.push(P(caixa(cx - 0.17 * w, cy - 0.11 * h, cx + 0.17 * w, cy + 0.12 * h, 1.4), INOX, { tabua: 0, bisel: 0, tom: 0.7, contorno: 0.2, semente: 163 }))
  L.push(P(elipse(cx, cy, 1.1, 1.1), INOX, { tabua: 0, bisel: 0, tom: 0.42, contorno: 0 }))
  L.push(P(capsula(cx, yDegrau + 0.6, cx, cy - 0.4, 0.9), INOX, { bisel: 0.9, luz: 0.1, contorno: 0.36, projeta: { dist: 1.2, forca: 0.32 } }))
  L.push(P(caixa(-hw, -hh, hw, yDegrau, 1), porta, { tabua: 0, bisel: 1.4, semente: 164, projeta: { dist: (zA - zB) * 0.3, forca: 0.33, suave: 2.2 } }))
  if (!aberto) {
    L.push(P(caixa(-0.5, -hh + 1, 0.5, yDegrau - 0.6, 0.3), porta, { tabua: 0, bisel: 0, tom: 0.72, contorno: 0 }))
  } else {
    // O vão com a louça empilhada, e as duas portas para a frente.
    L.push(P(caixa(-hw + 2, -hh + 2, hw - 2, yDegrau - 0.4, 0.6), porta, { tabua: 0, bisel: 0, tom: 0.56, contorno: 0.3, semente: 165 }))
    LOUCAS.forEach((rgb, i) => {
      const x = -hw + 2 + ((i + 0.5) * (w - 4)) / LOUCAS.length
      const [y, r] = [(-hh + yDegrau) / 2 + 0.8, Math.min(0.17 * h, 0.09 * w)]
      L.push(P(elipse(x, y, r, r), { classe: 'liso', rgb }, { bisel: 1.2, contorno: 0.36, projeta: { dist: 1.2, forca: 0.36 } }), P(elipse(x, y, r * 0.56, r * 0.56), { classe: 'liso', rgb }, { bisel: 0, tom: 0.86, contorno: 0.16 }))
    })
    for (const lado of [-1, 1]) L.push(P(caixa(Math.min(lado * hw, lado * (hw - 1.8)), yDegrau - 1, Math.max(lado * hw, lado * (hw - 1.8)), hh - 2.4, 0.5), porta, { tabua: 0, bisel: 0.7, contorno: 0.4, projeta: { dist: 2.4, forca: 0.36, suave: 1.4 } }))
  }
  for (const sx of [-1, 1]) {
    const xc = sx * 0.25 * w
    L.push(P(caixa(xc - 0.09 * w, hh - 0.6, xc + 0.09 * w, hh + 0.9, 0.5), c.m.puxadores, { bisel: 0.7, contorno: 0.2, projeta: { dist: 0.8, forca: 0.3 } }))
  }
}

export const versoesDoArmario = { deHoje: deHoje(false), deHojeAberto: deHoje(true) } as const satisfies VersoesDesenhadas

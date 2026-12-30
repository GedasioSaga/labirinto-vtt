import { empacotar, fbm, hash, luz, misturar, mod, passoSuave, rgb, valor, type Rgb } from '../ruido'
import { ateALinha, CASAS, comRelevo, formaDoChao, naVolta } from './_chaosDeMaquina'

/**
 * LAJE DE BASE (30/12/2026, base de transmissão por fora): o pátio de pedra clara, em placas quadradas de duas casas com a junta rasa e reta. Na
 * primeira forma ela é só a laje; nas outras corre uma faixa pintada a cada quatro casas, em azul, vermelho ou amarelo, deitada ou em pé (o chão
 * não gira). A tinta gasta onde se pisa, e a junta passa por baixo dela.
 */

const PEDRAS: readonly Rgb[] = [rgb('#b4b0a4'), rgb('#aeaa9f'), rgb('#b9b5a8'), rgb('#aaa79e'), rgb('#b2ab9c')]
const JUNTA: Rgb = rgb('#7c776c')
const PLACA = 2
const MEIA_JUNTA = 0.028
/** As placas começam uma casa para dentro do ladrilho: a emenda dele cai no meio de uma placa, e não em cima da junta. */
const RECUO = 1
/** A faixa corre no meio de uma placa, a cada quatro casas, com meia casa de largura. */
const PASSO_DA_FAIXA = 4
const MEIA_FAIXA = 0.25

const AZUL = rgb('#5a7694')
const VERMELHO = rgb('#96635a')
const AMARELO = rgb('#b09a5e')

function laje(u: number, v: number, tinta: Rgb | null, emPe: boolean): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [naVolta(u - RECUO / CASAS) * CASAS, naVolta(v - RECUO / CASAS) * CASAS]
  const [i, j] = [Math.floor(x / PLACA), Math.floor(y / PLACA)]
  const n = i + j * 16
  const [dx, dy] = [ateALinha(x, PLACA), ateALinha(y, PLACA)]
  const beira = Math.min(Math.abs(dx), Math.abs(dy))
  let c = luz(PEDRAS[Math.floor(hash(n, 1, 5401) * PEDRAS.length) % PEDRAS.length] ?? PEDRAS[0], (hash(n, 2, 5402) - 0.5) * 0.06 + fbm(uu, vv, 6, 3, 5403) * 0.05 + fbm(uu, vv, 36, 3, 5404) * 0.035 + (valor(uu * 320, vv * 320, 320, 5405) - 0.5) * 0.03)
  if (tinta !== null) {
    const a = ateALinha((emPe ? x : y) - PASSO_DA_FAIXA / 2 + PLACA / 2, PASSO_DA_FAIXA)
    const gasta = 0.55 * passoSuave(0.08, 0.42, fbm(uu, vv, 30, 3, 5406)) + 0.2 * passoSuave(0, 0.5, fbm(uu, vv, 8, 2, 5407))
    c = misturar(c, luz(tinta, fbm(uu, vv, 36, 3, 5404) * 0.05), passoSuave(MEIA_FAIXA + 0.014, MEIA_FAIXA - 0.014, Math.abs(a)) * (0.9 - gasta))
  }
  // O chanfro raso da placa, com a luz de cima à esquerda, e a junta.
  const queda = passoSuave(MEIA_JUNTA + 0.06, MEIA_JUNTA, beira) * 0.5
  c = Math.abs(dx) < Math.abs(dy) ? comRelevo(c, Math.sign(dx) * queda, 0, 0.26) : comRelevo(c, 0, Math.sign(dy) * queda, 0.26)
  // Uma placa em cada seis tem um canto trincado.
  if (hash(n, 5, 5408) > 0.83) {
    const [cx, cy] = [mod(x, PLACA) - 0.1, mod(y, PLACA) - 0.1]
    c = misturar(c, JUNTA, 0.6 * passoSuave(0.024, 0.008, Math.abs(cx + cy * (0.7 + hash(n, 6, 5409) * 0.6) - 0.7 + fbm(uu, vv, 24, 3, 5410) * 0.14)) * passoSuave(1.2, 1, cx + cy))
  }
  return empacotar(misturar(c, JUNTA, passoSuave(MEIA_JUNTA, MEIA_JUNTA * 0.4, beira) * 0.72))
}

const forma = formaDoChao('laje-de-base', 'Laje de base')
export const textura = forma('laje-de-base', 'Lisa', (u, v) => laje(u, v, null, false))
export const comFaixa = [
  forma('laje-de-base-faixa-azul', 'Faixa azul', (u, v) => laje(u, v, AZUL, false)),
  forma('laje-de-base-faixa-azul-em-pe', 'Faixa azul em pé', (u, v) => laje(u, v, AZUL, true)),
  forma('laje-de-base-faixa-vermelha', 'Faixa vermelha', (u, v) => laje(u, v, VERMELHO, false)),
  forma('laje-de-base-faixa-vermelha-em-pe', 'Faixa vermelha em pé', (u, v) => laje(u, v, VERMELHO, true)),
  forma('laje-de-base-faixa-amarela', 'Faixa amarela', (u, v) => laje(u, v, AMARELO, false)),
  forma('laje-de-base-faixa-amarela-em-pe', 'Faixa amarela em pé', (u, v) => laje(u, v, AMARELO, true)),
] as const

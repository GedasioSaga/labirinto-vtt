/**
 * MONITOR CARDÍACO visto de cima (lote M5 da Cidade viva, 28/12/2026): a tela preta no pé de rodinhas, deitada para trás para se
 * ver de cima, com a linha verde do batimento, outras duas linhas mais fracas e os números em blocos à direita.
 *
 * A LINHA que anda é da ficha: `pixi/luzesQueAndam.ts` passa um claro por cima da daqui, nos pontos de
 * `lib/mobilia/luzesDosModernos.ts` (`monitorCardiaco`), tirados de `TELA_DO_MONITOR` e de `batimento`. Mudou um, mude o outro.
 *
 * Material: nenhum. Sem pulso e desligado moram em `versoes/monitorCardiacoVersoes.ts`.
 */
import type { MontarMovel } from './contexto'
import { porTela, VERMELHO_LED, type Conteudo } from './apoioDosAparelhos'
import { BORRACHA, ESMALTE, naPegada, porBaseDeCinco, porTubo } from './apoioDaCasaEDoHospital'
import { ACO, entre, naRepeticao, tinta } from './apoioDaLoja'
import { caixa } from './formas'

/** Onde a tela fica, em px: de `y` (a beira de baixo, em `z0`) ela recua até `z1`. */
export const TELA_DO_MONITOR = { x0: -15.6, x1: 15.6, y: 13.6, z0: 42, z1: 66, recuo: 19, moldura: 1.6 } as const

/** A altura da linha do batimento em `u` (0 a 1 da parte da linha), de 0 a 1 da tela: reta, a ondinha, o pico e o vale. */
export function batimento(u: number): number {
  const t = naRepeticao(u, 0.5) * 2
  if (entre(t, 0.18, 0.32)) return 0.66 + 0.05 * Math.sin(((t - 0.18) / 0.14) * Math.PI)
  if (entre(t, 0.4, 0.48)) return 0.66 + ((t - 0.4) / 0.08) * 0.27
  if (entre(t, 0.48, 0.58)) return 0.93 - ((t - 0.48) / 0.1) * 0.42
  if (entre(t, 0.58, 0.64)) return 0.51 + ((t - 0.58) / 0.06) * 0.15
  return 0.66
}

/** Até onde vai a linha, da esquerda; o resto da tela são os números. */
export const FIM_DA_LINHA = 0.7

export const telaDoMonitor = (linha: (u: number) => number): Conteudo => (u, v, s) => {
  tinta(s, [0x32, 0x3c, 0x42])
  s[4] = 0.75
  if (naRepeticao(u, 0.1) < 0.012 || naRepeticao(v, 0.2) < 0.02) tinta(s, [0x3c, 0x48, 0x4e])
  if (u < FIM_DA_LINHA) {
    const deAqui = u / FIM_DA_LINHA
    // Entre dois pontos a linha sobe quase em pé: a grossura leva isso em conta, senão o pico some.
    const perto = Math.min(Math.abs(v - linha(deAqui)), Math.abs(v - linha(deAqui + 0.012)), Math.abs(v - linha(deAqui - 0.012)))
    if (perto < 0.04) tinta(s, [0x5e, 0xa4, 0x74])
    if (Math.abs(v - 0.34 - 0.05 * Math.sin(u * 40)) < 0.026) tinta(s, [0x9c, 0x8c, 0x56])
    if (Math.abs(v - 0.14 - 0.03 * Math.sin(u * 26)) < 0.024) tinta(s, [0x5c, 0x86, 0xa0])
    return
  }
  const cores = [[0x5c, 0x86, 0xa0], [0x9c, 0x8c, 0x56], [0x6e, 0xb4, 0x82]] as const
  const linhaDoNumero = Math.min(2, Math.floor(v * 3))
  if (entre(naRepeticao(v, 1 / 3) * 3, 0.24, 0.78) && u > 0.75 && u < 0.96 && naRepeticao(u - 0.75, 0.075) < 0.052) tinta(s, cores[linhaDoNumero] ?? cores[0])
}

export const comNaTela = (mostra: Conteudo, alarme = false): MontarMovel => naPegada(0.6, 0.6, (o) => {
  const { x0, x1, y, z0, z1, recuo, moldura } = TELA_DO_MONITOR
  porBaseDeCinco(o, 13.4, z0, 1)
  o.sombra(caixa(x0, -8, x1, y, 2), z0, 0.18, true)
  // A bandeja, a alça de trás e o cabo dos eletrodos com o prendedor.
  o.bloco(caixa(-10, -9, 10, 6, 1.4), z0 - 3, z0, ACO, 14)
  porTubo(o, [[x0 + 1, 2], [-16, 6], [-15.4, 11], [-13, 15.4]], 20, 15, BORRACHA, 1)
  o.bloco(caixa(x0 + 0.6, -14.6, x1 - 0.6, -7, 2), z0 + 4, z1, ESMALTE, 16, { bisel: 1.4 })
  const { f, k } = o.pilha()
  porTela(f, { x0, x1, y, z0, z1, recuo, espessura: 3, moldura, corpo: ESMALTE, mostra, semente: 20 }, k)
  if (alarme) o.chapa(caixa(-3.4, -11.6, 3.4, -9.4, 1), z1 + 0.4, VERMELHO_LED, 24, { camada: 4, pincel: (_x, _y, s) => { s[4] = 0.7 } })
})

export const montarMonitorCardiaco = comNaTela(telaDoMonitor(batimento))

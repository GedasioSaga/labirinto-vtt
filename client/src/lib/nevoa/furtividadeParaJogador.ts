/**
 * A FURTIVIDADE DE UMA JOGADORA, NO FIO (23/12/2026): a tela que o mestre fez (`telasDaFurtividade`) sai daqui sem o
 * guarda que ela não vê. A conta do mestre só olha parede, sala secreta e camada; quem sabe do resto (a ficha secreta, a
 * zona oculta, o raio, o teto) é o recorte dela, e a régua é a dos cones e das marcas (`vidaParaJogador.ts`).
 *
 * - o MEDIDOR e o "te alcançou": só do guarda que ela vê agora;
 * - o "TE VIRAM" e a BORDA: nascem com o guarda à vista dela, e duram o tempo deles depois que ele some;
 * - a PRISÃO vai sempre, sem nome nem lugar: ela sabe que está presa, não por quem.
 *
 * Os `quem` da tela são do mestre e param aqui. Puro: quem chama e guarda o que ela já viu é `net/vidaNoHost.ts`.
 */
import type { FurtividadeNoFio } from '../../regras/vida/furtividade'
import { TE_VIRAM_JUNTOS_MS, type TelaDaFicha } from '../vida/furtividade'

/** Os avisos que já foram à tela dela com o guarda à vista: o "Te viram" (guarda e hora) e a borda (guarda). */
export interface AvisosQueElaViu {
  teViram: ReadonlySet<string>
  borda: ReadonlySet<string>
}

export const NADA_VISTO: AvisosQueElaViu = { teViram: new Set(), borda: new Set() }

export function furtividadeParaJogador(tela: TelaDaFicha, aVista: (guarda: string) => boolean, antes: AvisosQueElaViu): { fu: FurtividadeNoFio; viu: AvisosQueElaViu } {
  const { quem, m, v, b, al, ...dela } = tela
  const fu: FurtividadeNoFio = dela
  const medidor = (m ?? []).filter(([guarda]) => aVista(guarda))
  if (medidor.length > 0) fu.m = medidor
  const alcancou = quem?.alcancou?.find(([guarda]) => aVista(guarda))
  if (alcancou !== undefined) fu.al = alcancou[1]
  const flagras = (quem?.teViram ?? []).filter(([guarda, em]) => antes.teViram.has(`${guarda}@${em}`) || aVista(guarda))
  // Dois flagras no mesmo segundo são um só, também entre os que ela pode ver.
  let visto = flagras[0]
  for (const flagra of flagras) if (visto !== undefined && flagra[1] - visto[1] >= TE_VIRAM_JUNTOS_MS) visto = flagra
  if (visto !== undefined) fu.v = visto[2]
  const acesa = (quem?.borda ?? []).filter(([guarda, perseguindo]) => (perseguindo === 1 ? aVista(guarda) : antes.borda.has(guarda)))
  if (acesa.length > 0) fu.b = 1
  return { fu, viu: { teViram: new Set(flagras.map(([guarda, em]) => `${guarda}@${em}`)), borda: new Set(acesa.map(([guarda]) => guarda)) } }
}

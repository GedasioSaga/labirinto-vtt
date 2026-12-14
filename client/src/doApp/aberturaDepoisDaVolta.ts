import { ultimaVolta, type UltimaVolta } from '../lib/pontos/ponteDosPontos'
import { guardarCopiasDeAntesDaVolta, readPendingRecoveryCopy, type PendingRecoveryCopy } from '../lib/recoveryCopy'

/**
 * A ABERTURA DEPOIS DE UMA VOLTA NO TEMPO. Dois lugares precisam saber como ela
 * terminou (o aviso de `main.tsx` e a cópia de recuperação do menu), e o Rust só conta
 * uma vez: a resposta fica aqui, para os dois.
 */

let volta: Promise<UltimaVolta | null> | null = null
let copiasGuardadas: Promise<void> | null = null

/** Como terminou a volta que esta abertura aplicou; `null` = não houve, ou o Rust não respondeu. Nunca rejeita. */
export function voltaDestaAbertura(): Promise<UltimaVolta | null> {
  volta ??= ultimaVolta().catch(() => null)
  return volta
}

/** Só quando a campanha voltou mesmo: a volta pode ser cancelada ou desfeita, e aí a cópia ainda serve. */
async function guardarSeVoltou(): Promise<void> {
  if ((await voltaDestaAbertura())?.estado === 'voltou') await guardarCopiasDeAntesDaVolta(Date.now())
}

/**
 * A cópia de recuperação que o menu oferece nesta abertura. Depois de uma volta, as de
 * antes saem da oferta primeiro. Lança se não deu para tirá-las: quem chama fica sem
 * oferta, que é melhor do que misturar dois momentos da campanha.
 */
export async function copiaParaOferecer(): Promise<PendingRecoveryCopy | null> {
  copiasGuardadas ??= guardarSeVoltou()
  await copiasGuardadas
  return readPendingRecoveryCopy()
}

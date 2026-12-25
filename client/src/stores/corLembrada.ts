import { aceitaPintura, camposDaPintura, lerPintura, type PinturaDoObjeto } from '../lib/mobilia/pinturaDoObjeto'
import type { Prop, TipoMobilia } from '../types/map'

/**
 * A COR LEMBRADA PARA O PRÓXIMO (25/12/2026): a última cor que o mestre deu a um objeto que pinta. O objeto novo da
 * ferramenta já nasce com ela, para a base inteira sair da mesma cor sem repetir a escolha. Preferência deste computador,
 * como os "Usados há pouco" (`objetosUsados.ts`), não do mapa. Sem armazenamento, vale enquanto o app está aberto.
 */
const CHAVE = 'lb-objeto:cor'

let lembrada: PinturaDoObjeto | null | undefined

function atual(): PinturaDoObjeto | null {
  if (lembrada !== undefined) return lembrada
  try {
    lembrada = lerPintura(JSON.parse(window.localStorage.getItem(CHAVE) ?? 'null'))
  } catch {
    lembrada = null
  }
  return lembrada
}

export function lembrarCorDoObjeto(pintura: PinturaDoObjeto): void {
  lembrada = { corpo: pintura.corpo, faixa: pintura.faixa }
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(lembrada))
  } catch {
    // Sem armazenamento a cor vale só enquanto o app está aberto.
  }
}

/** Os campos de cor do objeto novo deste tipo; vazio = nasce na cor de fábrica. */
export function corDoProximo(tipo: TipoMobilia): Pick<Prop, 'mobiliaCor' | 'mobiliaCorDaLinha'> {
  const pintura = aceitaPintura(tipo) ? atual() : null
  if (pintura === null) return {}
  const { cor, corDaLinha } = camposDaPintura(pintura)
  return { ...(cor === null ? {} : { mobiliaCor: cor }), ...(corDaLinha === null ? {} : { mobiliaCorDaLinha: corDaLinha }) }
}

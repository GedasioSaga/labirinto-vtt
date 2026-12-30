import { aceitaPintura, camposDaPintura, idDaPaleta, lerPintura, type IdDaPaleta, type PinturaDoObjeto } from '../lib/mobilia/pinturaDoObjeto'
import type { Prop, TipoMobilia } from '../types/map'

/**
 * A COR LEMBRADA PARA O PRÓXIMO (25/12/2026): a última cor que o mestre deu a um objeto que pinta. O objeto novo da
 * ferramenta já nasce com ela, para a base inteira sair da mesma cor sem repetir a escolha. Preferência deste computador,
 * como os "Usados há pouco" (`objetosUsados.ts`), não do mapa. Sem armazenamento, vale enquanto o app está aberto.
 * Uma lembrança por família de cores (26/12/2026): a cor do salão não pinta a próxima caixa da Marinha.
 */
const CHAVE = 'lb-objeto:cor'

const lembradas = new Map<IdDaPaleta, PinturaDoObjeto | null>()

/** A da Marinha guarda a chave que já tinha. */
const chaveDe = (paleta: IdDaPaleta): string => (paleta === 'marinha' ? CHAVE : `${CHAVE}:${paleta}`)

function atual(paleta: IdDaPaleta): PinturaDoObjeto | null {
  const guardada = lembradas.get(paleta)
  if (guardada !== undefined) return guardada
  let lida: PinturaDoObjeto | null = null
  try {
    lida = lerPintura(JSON.parse(window.localStorage.getItem(chaveDe(paleta)) ?? 'null'))
  } catch {
    // Sem armazenamento, ou com ele mexido: nasce na cor de fábrica.
  }
  lembradas.set(paleta, lida)
  return lida
}

export function lembrarCorDoObjeto(pintura: PinturaDoObjeto, tipo?: string): void {
  const paleta = idDaPaleta(tipo)
  const lembrada = { corpo: pintura.corpo, faixa: pintura.faixa }
  lembradas.set(paleta, lembrada)
  try {
    window.localStorage.setItem(chaveDe(paleta), JSON.stringify(lembrada))
  } catch {
    // Sem armazenamento a cor vale só enquanto o app está aberto.
  }
}

/** Os campos de cor do objeto novo deste tipo, que nasce na 1ª versão; vazio = nasce na cor de fábrica. */
export function corDoProximo(tipo: TipoMobilia): Pick<Prop, 'mobiliaCor' | 'mobiliaCorDaLinha'> {
  const pintura = aceitaPintura(tipo, undefined) ? atual(idDaPaleta(tipo)) : null
  if (pintura === null) return {}
  const { cor, corDaLinha } = camposDaPintura(pintura, tipo)
  return { ...(cor === null ? {} : { mobiliaCor: cor }), ...(corDaLinha === null ? {} : { mobiliaCorDaLinha: corDaLinha }) }
}

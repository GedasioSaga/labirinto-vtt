import { formatoGravado, FORMATO_CONHECIDO } from '../lib/formatoDosArquivos'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { liberarSoLeitura, marcarSoLeitura } from './soLeituraStore'

/**
 * A MESA ABERTA SÓ PARA LEITURA: a aventura e o mapa do editor gravados por um
 * app mais novo vão para `useSoLeituraStore` (chaves `aventura` e `mapa`) e
 * saem dela quando a mesa troca. Fora de `soLeituraStore.ts` para a store
 * pequena não puxar a aventura e o mapa para quem só marca o acervo.
 */

/** O arquivo da mesa aberta pelo número que veio dele: mais novo marca, o resto libera. */
function conferirNumero(chave: 'aventura' | 'mapa', bruto: unknown): void {
  const formato = formatoGravado(bruto)
  if (formato !== null && formato > FORMATO_CONHECIDO[chave]) marcarSoLeitura(chave, chave, { tipo: 'formato-mais-novo', formato })
  else liberarSoLeitura(chave)
}

/**
 * Liga a store à mesa aberta (a aventura e o mapa do editor). O App chama uma
 * vez, na montagem, como `subscribeToDirtyFlag`. Devolve o cancelamento.
 */
export function ligarSoLeituraDaMesa(): () => void {
  const conferir = (): void => {
    conferirNumero('aventura', useAdventureStore.getState().adventure?.version)
    conferirNumero('mapa', useMapStore.getState().map.versaoDoFormato)
  }
  conferir()
  const cancelamentos = [useAdventureStore.subscribe(conferir), useMapStore.subscribe((state) => state.map.versaoDoFormato, conferir)]
  return () => {
    for (const cancelar of cancelamentos) cancelar()
  }
}

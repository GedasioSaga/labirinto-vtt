import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/*
 * OS TRÊS SONS DO JOGADOR (pedido do dono, 23/12/2026): música ambiente, efeitos sonoros e efeitos de sala, cada um com
 * o volume e o liga/desliga dele, guardados no navegador. Cada "visita" carrega o módulo de novo, como a página faz.
 */

/** Abre a página do jogador: a store nasce do `localStorage` e os canais passam a ser lembrados (`player/boot.tsx`). */
async function visita() {
  vi.resetModules()
  const som = await import('./somStore')
  som.lembrarCanaisDesteAparelho()
  return {
    ...som.useSomStore.getState(),
    /** O que cada fonte ouve: o volume que multiplica o dela, 0 se calada. */
    ouve: () => {
      const volume = (canal: 'musica' | 'efeitos' | 'sala'): number => {
        const preferencia = som.preferenciaDoCanal(canal)
        return som.estaCalado(preferencia) ? 0 : preferencia.volume
      }
      return { musica: volume('musica'), efeitos: volume('efeitos'), sala: volume('sala') }
    },
  }
}

beforeEach(() => localStorage.clear())
afterEach(() => localStorage.clear())

it('baixar só a música não mexe nos efeitos nem na sala, e volta igual depois de recarregar', async () => {
  // Quem já tinha volume guardado, de antes dos três controles, ouve tudo igual.
  localStorage.setItem('lb-som', JSON.stringify({ volume: 0.8, mudo: false }))
  const primeira = await visita()
  expect(primeira.ouve()).toEqual({ musica: 0.8, efeitos: 0.8, sala: 0.8 })

  primeira.setVolumeDoCanal('musica', 0.25)
  expect(primeira.ouve()).toEqual({ musica: 0.2, efeitos: 0.8, sala: 0.8 })
  primeira.alternarCanal('sala')
  expect(primeira.ouve()).toEqual({ musica: 0.2, efeitos: 0.8, sala: 0 })

  const segunda = await visita()
  expect(segunda.ouve()).toEqual({ musica: 0.2, efeitos: 0.8, sala: 0 })
  // O geral segue valendo para os três, e ligar a sala devolve o volume que ela tinha.
  segunda.setVolume(0.4)
  segunda.alternarCanal('sala')
  expect(segunda.ouve()).toEqual({ musica: 0.1, efeitos: 0.4, sala: 0.4 })

  // Guardado pela metade ou torto: o que falta volta ao cheio, sem derrubar o resto.
  localStorage.setItem('lb-som-canais', JSON.stringify({ musica: { volume: 0.5 }, efeitos: 'alto' }))
  expect((await visita()).ouve()).toEqual({ musica: 0.2, efeitos: 0.4, sala: 0.4 })
})

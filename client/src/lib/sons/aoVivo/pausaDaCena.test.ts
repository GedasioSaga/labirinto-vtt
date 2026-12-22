import { expect, it, vi } from 'vitest'
import { criarSomStore } from '../../../stores/somStore'
import { BYTES_POR_SEGUNDO_FALSO, criarAudioFalso, criarElementoDeAudioFalso, type NoFalso } from '../audioFalso.fixture'
import type { FonteDoSom } from '../biblioteca'
import { criarMotorDeSom, type ContextoDeSom } from '../contexto'
import { criarMotorAoVivo } from './motor'
import { comPausaDaCena } from './pausaDaCena'

/**
 * A pílula "Da cena" sobre a música que o mestre clicou de novo para recomeçar. O motor é o de verdade: ao recomeçar,
 * ele encerra a voz antiga e avisa "terminou" no meio do próprio `tocar`, e é isso que a pausa tem de aguentar.
 */

const MUSICA: FonteDoSom = { tipo: 'arquivo', ref: `midia:${'a'.repeat(64)}.mp3`, bytes: 60 * BYTES_POR_SEGUNDO_FALSO }
const UMA_VEZ = { loop: false, volumeDoEfeito: 0.8 }
const assentar = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function montar() {
  const audio = criarAudioFalso({ estado: 'running' })
  const contexto = criarMotorDeSom((): ContextoDeSom<NoFalso> | null => audio.ctx)
  const janela = new EventTarget()
  contexto.destravarNoPrimeiroGesto(janela)
  janela.dispatchEvent(new Event('pointerup'))
  const som = criarSomStore(null)
  const motor = criarMotorAoVivo<NoFalso>({
    carregarBytes: async () => new Uint8Array(60 * BYTES_POR_SEGUNDO_FALSO),
    obterSaida: () => {
      const aoVivo = contexto.obterEntradaAoVivo()
      return aoVivo === null ? null : { ctx: audio.ctx, aoVivo }
    },
    aoDestravar: (ouvinte) => contexto.quandoRodar(ouvinte),
    lerPreferencia: () => som.getState(),
    assinarPreferencia: (ouvinte) => som.subscribe(() => ouvinte()),
    criarElementoDeAudio: () => criarElementoDeAudioFalso(),
    criarUrlDoAudio: () => 'blob:x',
    revogarUrl: () => undefined,
    agora: () => Date.now(),
    orcamentoDoCacheBytes: 150 * 1024 * 1024,
  })
  return { noMotor: vi.spyOn(motor, 'mudarVolume'), daCena: comPausaDaCena(motor) }
}

it('a música recomeçada cala com a pausa; recomeçada na pausa, volta a soar quando a pausa sai', async () => {
  const { noMotor, daCena } = montar()
  daCena.tocar('musica', MUSICA, UMA_VEZ)
  await assentar()
  daCena.tocar('musica', MUSICA, UMA_VEZ)
  await assentar()
  daCena.pausar(true)
  expect(noMotor.mock.calls).toEqual([['musica', 0]])

  daCena.tocar('musica', MUSICA, UMA_VEZ)
  await assentar()
  daCena.pausar(false)
  expect(noMotor).toHaveBeenLastCalledWith('musica', 0.8)
  daCena.desmontar()
})

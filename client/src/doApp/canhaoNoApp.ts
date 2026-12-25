import type { HostSessionOptions } from '../net/hostSession'
import { tremorDaQueda } from '../regras/canhao'
import { useCanhaoStore } from '../stores/canhaoStore'
import { useMapStore } from '../stores/mapStore'

/**
 * A JOGADORA NO CANHÃO, NO APP DO MESTRE (25/12/2026): a sessão já conferiu tudo (`net/sessao/canhaoNaSessao.ts`). Aqui a
 * ficha do objeto fica sabendo com quem está cada canhão, e o tiro dela aparece no mapa do mestre como o dele.
 */
export const canhaoNoApp: Required<Pick<HostSessionOptions, 'canhao'>> = {
  canhao: {
    mestreEstaCom: (peca) => useCanhaoStore.getState().pegado === peca,
    mudouQuemUsa: (quem) => useCanhaoStore.getState().mudouQuemUsa(quem),
    tiroDaJogadora: ({ tiro }) => {
      if (useMapStore.getState().map.id !== tiro.mapId) return
      const { id, modelo, forma, voo, area, quedas, origem } = tiro
      const tremor = tremorDaQueda(tiro.tremor, 0)
      useCanhaoStore.getState().lancar({ id, modelo, forma, voo, area, quedas, origem, inicio: performance.now(), ...(tremor.px > 0 ? { tremor } : {}) })
    },
  },
}

import type { HostSessionOptions } from '../net/hostSession'
import { tiroDe } from '../components/canhao/rotulosDoCanhao'
import { tremorDaQueda } from '../regras/canhao'
import { useCanhaoStore } from '../stores/canhaoStore'
import { useMapStore } from '../stores/mapStore'
import { abrirCartaNaQueda } from './cartasDoCanhao'

/**
 * A JOGADORA NO CANHÃO, NO APP DO MESTRE (25/12/2026): a sessão já conferiu tudo (`net/sessao/canhaoNaSessao.ts`). Aqui a
 * ficha do objeto fica sabendo com quem está cada canhão, o tiro dela aparece no mapa do mestre como o dele, e a carta "Tiro de Bia: vale?" abre na queda.
 */
export const canhaoNoApp: Required<Pick<HostSessionOptions, 'canhao'>> = {
  canhao: {
    mestreEstaCom: (peca) => useCanhaoStore.getState().pegado === peca,
    mudouQuemUsa: (quem) => useCanhaoStore.getState().mudouQuemUsa(quem),
    tiroDaJogadora: ({ tiro, nome, canhao, ultimaQueda, caiu, acao, bala, mapaDaBala }) => {
      abrirCartaNaQueda({ tiro, canhao, titulo: tiroDe(nome), ultimaQueda, caiu, acao, bala, mapaDaBala })
      useCanhaoStore.getState().disparou(tiro.peca, ultimaQueda)
      if (useMapStore.getState().map.id !== tiro.mapId) return
      const { id, modelo, forma, voo, area, quedas, origem, boca, efeitos } = tiro
      const tremor = tremorDaQueda(tiro.tremor, 0)
      useCanhaoStore.getState().lancar({ id, modelo, forma, voo, area, quedas, origem, boca, efeitos, inicio: performance.now(), ...(tremor.px > 0 ? { tremor } : {}) })
    },
  },
}

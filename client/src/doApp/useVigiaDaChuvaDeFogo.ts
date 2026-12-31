import { useEffect } from 'react'
import { acendeDaChuvaDeFogo, intensidadeDaChuvaDeFogo, vetorDoVento } from '../lib/ambiente'
import { ventoNaCena } from '../regras/atmosfera/noClima'
import { salaQueAcende, VOLTA_DO_RELOGIO_DO_AMBIENTE_S } from '../regras/chuvaDeFogo'
import { comAtmosferaDaCampanha } from '../stores/atmosferaDaCampanha'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'

/** De quanto em quanto tempo o vigia olha se uma pedra caiu numa Sala aberta, depois do prazo (ms). */
const OLHAR_A_CADA_MS = 1000
const GRUPO = 'Chuva de fogo'
const CHAVE = 'chuva-de-fogo-acende'

/**
 * "ACENDE O CHÃO" da chuva de fogo (mecânica 7, 15/12/2026). Com a chave
 * ligada, a cada `aCadaS` segundos o vigia espera uma pedra bater numa Sala a
 * céu aberto (`salaQueAcende`) e propõe o fogo na Caixa do mestre. Nada acende
 * sozinho: o "Pôr fogo" chama `porPerigoNaSala` (a zona de perigo, com
 * Desfazer), e só se a cena ainda for a mesma. Uma proposta por vez: a nova
 * troca a de antes (`chave`). O jogador não sabe de nada até o fogo existir.
 */
export function useVigiaDaChuvaDeFogo(): void {
  const aCadaS = useMapStore((s) => acendeDaChuvaDeFogo(s.map))
  useEffect(() => {
    if (aCadaS === null) return
    let proxima = Date.now() + aCadaS * 1000
    const id = window.setInterval(() => {
      const agora = Date.now()
      if (agora < proxima) return
      const { map, pisoAtivo } = useMapStore.getState()
      const sala = salaQueAcende(map, pisoAtivo, (agora / 1000) % VOLTA_DO_RELOGIO_DO_AMBIENTE_S, intensidadeDaChuvaDeFogo(map), vetorDoVento(ventoNaCena(comAtmosferaDaCampanha(map))))
      if (sala === null) return
      proxima = agora + aCadaS * 1000
      const cena = map.id
      useToastStore.getState().push('info', `Chuva de fogo: uma pedra acendeu o chão em ${sala.nome}. Pôr fogo nela?`, null, {
        grupo: GRUPO,
        sempreEmCaixa: true,
        chave: CHAVE,
        actions: [
          {
            label: 'Pôr fogo',
            run: () => {
              const estado = useMapStore.getState()
              if (estado.map.id === cena) estado.porPerigoNaSala(sala.salaId, 'fogo')
            },
          },
        ],
      })
    }, OLHAR_A_CADA_MS)
    return () => window.clearInterval(id)
  }, [aCadaS])
}

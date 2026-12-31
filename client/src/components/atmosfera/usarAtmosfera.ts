import { useState } from 'react'
import { atmosferaQueVale, type AtmosferaQueVale } from '../../regras/atmosfera/vale'
import { comEscolha, outraPronta, type HoraDaEscolha } from '../../regras/atmosfera/mudar'
import { RECEITAS } from '../../regras/atmosfera/receitas'
import { periodoDaCena } from '../../lib/periodo'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { AtmosferaPorHora, EscolhaDaAtmosfera, IdDaAtmosfera } from '../../types/mapa/atmosfera'

/** Em qual gaveta o mestre está mexendo: a desta cena ou a do grupo todo. */
export type LugarDaEscolha = 'cena' | 'grupo'

export interface AtmosferaEmEdicao {
  readonly lugar: LugarDaEscolha
  readonly hora: HoraDaEscolha
  readonly aosPoucosS: number
  readonly porHora: AtmosferaPorHora | undefined
  /** A escolha desta gaveta nesta hora; ausente = nenhuma aqui. */
  readonly escolha: EscolhaDaAtmosfera | undefined
  /** O que a cena mostra agora, venha de onde vier. */
  readonly vale: AtmosferaQueVale | null
  readonly setLugar: (lugar: LugarDaEscolha) => void
  readonly setHora: (hora: HoraDaEscolha) => void
  readonly setAosPoucosS: (segundos: number) => void
  /** O clique numa pronta. */
  readonly escolher: (pronta: IdDaAtmosfera) => void
  /** Põe esta escolha inteira (uma guardada com nome); `null` tira a desta hora. */
  readonly por: (escolha: EscolhaDaAtmosfera | null) => void
  /** Mexe na escolha desta hora. `juntar` = o arrasto da régua vira um passo só no desfazer. */
  readonly mudar: (mudanca: (escolha: EscolhaDaAtmosfera) => EscolhaDaAtmosfera, juntar?: string) => void
}

/** A do grupo fica fora do Ctrl+Z da cena: o aviso traz o desfazer dela. */
function avisarOGrupo(texto: string, antes: AtmosferaPorHora | undefined): void {
  useToastStore.getState().push('info', texto, undefined, { actions: [{ label: 'Desfazer', run: () => useAdventureStore.getState().mudarAtmosferaDoGrupo(() => antes) }] })
}

export function useAtmosferaEmEdicao(): AtmosferaEmEdicao {
  const map = useMapStore((s) => s.map)
  const mudarNaCena = useMapStore((s) => s.mudarAtmosfera)
  const doGrupo = useAdventureStore((s) => s.adventure?.atmosfera)
  const periodo = useAdventureStore((s) => periodoDaCena(map, periodoDaSessao(s)))
  const mudarNoGrupo = useAdventureStore((s) => s.mudarAtmosferaDoGrupo)
  const vale = atmosferaQueVale(map, doGrupo, periodo)
  const [lugar, setLugar] = useState<LugarDaEscolha>(() => vale?.de ?? 'cena')
  const [hora, setHora] = useState<HoraDaEscolha>('sempre')
  const [aosPoucosS, setAosPoucosS] = useState(0)
  const porHora = lugar === 'cena' ? map.atmosfera : doGrupo

  const por = (escolha: EscolhaDaAtmosfera | null): void => {
    const troca = aosPoucosS > 0 ? { desde: Date.now(), duraS: aosPoucosS } : null
    const mudanca = (antes: AtmosferaPorHora | undefined) => comEscolha(antes, hora, escolha, troca)
    if (lugar === 'cena') return mudarNaCena(mudanca)
    mudarNoGrupo(mudanca)
    avisarOGrupo(escolha === null ? 'A atmosfera do grupo saiu.' : `Grupo todo: ${RECEITAS[escolha.pronta].nome}.`, doGrupo)
  }
  return {
    lugar, hora, aosPoucosS, porHora, escolha: porHora?.[hora], vale, setLugar, setHora, setAosPoucosS, por,
    escolher(pronta) {
      const antes = porHora?.[hora]
      if (antes?.pronta === pronta && antes.ajustes === undefined) return
      // "Limpo" sem nada por baixo é a cena sem atmosfera: não precisa ficar no arquivo.
      const sobra = comEscolha(porHora, hora, null)
      const temPorBaixo = sobra !== undefined || (lugar === 'cena' && map.externa === true && doGrupo !== undefined)
      por(pronta === 'limpo' && !temPorBaixo && antes?.jogo === undefined ? null : outraPronta(antes, pronta))
    },
    mudar(mudanca, juntar) {
      const comMudanca = (antes: AtmosferaPorHora | undefined): AtmosferaPorHora | undefined => {
        const escolha = antes?.[hora]
        return escolha === undefined ? antes : comEscolha(antes, hora, mudanca(escolha))
      }
      if (lugar === 'cena') mudarNaCena(comMudanca, juntar === undefined ? undefined : `atmosfera:${juntar}`)
      else mudarNoGrupo(comMudanca)
    },
  }
}

import { useMemo } from 'react'
import type { DataDeHoje } from '../../lib/preparo/faixaDoTempo'
import { SEM_CAMPANHA } from '../../lib/preparo/linhaDoTempo'
import { campanhaDaMesa } from '../../lib/preparo/preludioDaMesa'
import { dataDoDia } from '../../regras/calendario/data'
import type { CalendarioDaCampanha } from '../../regras/calendario/tipos'
import { useAdventureStore } from '../../stores/adventureStore'
import { usePreludio } from '../estado/preludio'
import { useMesaNaJanela } from '../janela/mesaNaJanela'

/**
 * O HOJE DO MAPA NA FAIXA: o dia da agenda do mapa aberto, na data do
 * calendário dele. Só na linha da campanha desse mapa: o hoje de um grupo não
 * diz nada à história de outro. Na janela do Prelúdio ele vem pelo fio; na tela
 * cheia e no painel ao lado do mapa, das lojas do editor. Nada disto sai do PC
 * do mestre.
 */
export interface HojeDoMapa {
  /** O "Dia N" da agenda. */
  readonly dia: number
  readonly calendario: CalendarioDaCampanha | null
  /** `null` = agenda sem calendário: há o dia, e não há data. */
  readonly data: DataDeHoje | null
}

export function useHojeDoMapa(campanha: string): HojeDoMapa | null {
  const naJanela = useMesaNaJanela((estado) => estado.ligada)
  const doFio = useMesaNaJanela((estado) => estado.estado?.hoje)
  const agenda = useAdventureStore((estado) => estado.adventure?.agenda)
  const pastaAberta = useAdventureStore((estado) => estado.pasta?.pastaId ?? null)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const sessaoEmJogo = usePreludio((estado) => (estado.emJogo === null ? null : (estado.verbetes.get(estado.emJogo) ?? null)))

  const dia = naJanela ? doFio?.dia : agenda?.agora.dia
  const calendario = (naJanela ? doFio?.calendario : agenda?.calendario) ?? null
  const pastaId = naJanela ? (doFio?.pastaId ?? null) : pastaAberta
  return useMemo(() => {
    if (dia === undefined) return null
    const daqui = campanhas.length === 0 ? campanha === SEM_CAMPANHA : campanhaDaMesa(pastaId, sessaoEmJogo, campanhas) === campanha
    if (!daqui) return null
    if (calendario === null) return { dia, calendario, data: null }
    const data = dataDoDia(calendario, dia)
    // O calendário conta os meses de 0; os eventos da linha do tempo, de 1.
    return { dia, calendario, data: { ano: data.ano, mes: data.mes + 1, dia: data.dia } }
  }, [dia, calendario, pastaId, campanha, campanhas, sessaoEmJogo])
}

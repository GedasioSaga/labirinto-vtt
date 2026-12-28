/** Armar o próximo clique no mapa para pôr ou mudar um trem de lugar, e o que dizer quando não dá. */
import { trilhoNoPonto } from '../../lib/trilhosNaSelecao'
import { FILA_DE_FABRICA, linhaDaFila } from '../../regras/ferrovia/fila'
import { lugarParaOTrem, type LugarParaOTrem } from '../../regras/ferrovia/porNaLinha'
import { avisoDeFabrica, TETO_DE_TRENS, VELOCIDADE } from '../../regras/ferrovia/trem'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import { mapaComOsTrensDeAgora, useTrensStore } from '../../stores/trensStore'
import type { LinhaComTrem, Trem, Vagao } from '../../types/mapa/trens'

export const DONO_DO_TREM = 'trem-de-carga'

export const novoVagao = (tipo: Vagao['tipo']): Vagao => ({ id: `vagao_${crypto.randomUUID()}`, tipo })

const LINHA_ERRADA: Readonly<Record<LinhaComTrem, string>> = {
  carga: 'O trem de carga só anda numa linha do tipo Trem de carga.',
  metro: 'O metrô só anda numa linha do tipo Metrô.',
}

export function porqueNaoCabe(lugar: Exclude<LugarParaOTrem, { tipo: 'cabe' }>, vagoes: readonly Vagao[]): string {
  if (lugar.tipo === 'curta') return `Este trem precisa de ${lugar.casas} casas de linha. Estique a linha ou tire vagões.`
  return lugar.tipo === 'ocupada' ? 'Já há um trem nesse pedaço da linha.' : LINHA_ERRADA[linhaDaFila(vagoes) ?? 'carga']
}

function armar(aoAchar: (onde: Pick<Trem, 'trilho' | 'pos' | 'sentido'>) => void, vagoes: readonly Vagao[], menos?: string): void {
  useEscolhaNoMapaStore.getState().armar({
    dono: DONO_DO_TREM,
    aoEscolher: (ponto) => {
      const { map, pisoAtivo } = useMapStore.getState()
      const { push } = useToastStore.getState()
      const trilho = trilhoNoPonto(map.trilhos, pisoAtivo, map.grid, ponto)
      // Fora da linha a escolha continua armada: o clique errado não custa outro caminho até aqui.
      if (trilho === null) {
        push('info', 'Clique em cima de uma linha de trem.')
        return
      }
      useEscolhaNoMapaStore.getState().desarmar()
      const lugar = lugarParaOTrem(mapaComOsTrensDeAgora(map), trilho.id, ponto, vagoes, menos)
      if (lugar.tipo === 'cabe') aoAchar(lugar.onde)
      else push('info', porqueNaoCabe(lugar, vagoes))
    },
  })
}

/** O trem de fábrica desta linha, com o aviso a quem está no trilho ligado. */
export function armarNovoTrem(linha: LinhaComTrem): void {
  const vagoes = FILA_DE_FABRICA[linha].map(novoVagao)
  armar((onde) => {
    const id = `trem_${crypto.randomUUID()}`
    if (useMapStore.getState().porTrem({ id, ...onde, vagoes, velocidade: VELOCIDADE.fabrica, aviso: avisoDeFabrica() })) useTrensStore.getState().abrir(id)
    else useToastStore.getState().push('info', `Cabem até ${TETO_DE_TRENS} trens por cena.`)
  }, vagoes)
}

export function armarMudanca(trem: Trem): void {
  armar((onde) => useMapStore.getState().mudarTrem(trem.id, (t) => ({ ...t, ...onde })), trem.vagoes, trem.id)
}

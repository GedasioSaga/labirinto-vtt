/**
 * CRONÔMETRO no app do mestre (plano das mecânicas novas, seção 5):
 *
 * - `AtalhoDoCronometro`: a linha no topo da sala (livro da mesa), com o botão
 *   "Cronômetro" que abre o painel (`components/painelDaSala/Cronometro.tsx`) e
 *   uma pastilha por cronômetro, com o tempo andando;
 * - `VigiaDoCronometro`: sempre montado na tela do editor, sem desenho. Vê o
 *   zero, marca e dispara as ações do mestre (tremer, pausar a cena, trocar o
 *   estado do mundo). A frase vai ao jogador pelo fio, sozinha
 *   (`net/cronometroNoHost.ts`). Contando, regrava a mesa a cada 10 s, para o
 *   app fechado no meio voltar pausado perto de onde parou.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Botao } from '../components/grimorio/Botao'
import { Pop } from '../components/grimorio/Pop'
import { IconeDoLivro } from '../components/livro/icones'
import { PainelDoCronometro, useAgoraDoCronometro } from '../components/painelDaSala/Cronometro'
import { acoesDevidas, estaRodando, formatarTempo, proximoZeroEm, restanteEm, zerouAgora, type Cronometro } from '../lib/cronometro'
import type { EstadoDoMundo } from '../lib/estadoDoMundo'
import type { HostBridge } from '../net/hostBridge'
import { useAdventureStore } from '../stores/adventureStore'
import { useCronometroStore } from '../stores/cronometroStore'

/** Contando, a mesa é regravada com o restante de agora nesse passo. */
const REGRAVAR_A_MESA_MS = 10_000
/** O que o abalo do zero diz (a frase do mestre, se houver, vai no próprio cronômetro). */
const TEXTO_DO_TREMOR = 'Tudo treme!'

export interface VigiaDoCronometroProps {
  hostBridgeRef: RefObject<HostBridge | null>
  /** O mesmo "Pausar cena" da lista Cenas (sincroniza a tela do mestre). */
  pausarCena: (sceneId: string) => void
  /** As fichas na mão dos jogadores: a troca de estado não as arranca do lugar. */
  fichasDosJogadores: () => ReadonlySet<string>
}

function tremer(bridge: HostBridge | null, cronometro: Cronometro): void {
  if (bridge === null) return
  const todos = cronometro.quemVe === 'todas' || cronometro.cena === null
  bridge.abalo({ sceneId: cronometro.cena }, { perto: TEXTO_DO_TREMOR, andar: todos ? TEXTO_DO_TREMOR : '', longe: todos ? TEXTO_DO_TREMOR : '' }, [])
}

/** Sem desenho: o relógio do zero e a regravação da mesa. */
export function VigiaDoCronometro(props: VigiaDoCronometroProps) {
  const ultimas = useRef(props)
  useEffect(() => {
    ultimas.current = props
  })

  useEffect(() => {
    let prazo: number | null = null
    let regravar: number | null = null

    const dispararZeros = () => {
      if (prazo !== null) window.clearTimeout(prazo)
      prazo = null
      const agora = Date.now()
      const { lista, marcarZerados } = useCronometroStore.getState()
      const zerados = lista.filter((cronometro) => zerouAgora(cronometro, agora))
      if (zerados.length > 0) {
        // Marca antes de agir: a mudança da lista chama esta função de novo, e ela não acha mais nenhum.
        marcarZerados(
          zerados.map((cronometro) => cronometro.id),
          agora,
        )
        const { hostBridgeRef, pausarCena, fichasDosJogadores } = ultimas.current
        for (const cronometro of zerados) {
          for (const acao of acoesDevidas(cronometro)) {
            if (acao.tipo === 'tremer') tremer(hostBridgeRef.current, cronometro)
            else if (acao.tipo === 'pausar' && cronometro.cena !== null) pausarCena(cronometro.cena)
            else if (acao.tipo === 'estado') useAdventureStore.getState().trocarEstadoDoMundo(acao.estadoId, acao.valor, fichasDosJogadores())
          }
        }
        return
      }
      const falta = proximoZeroEm(lista, agora)
      if (falta !== null) prazo = window.setTimeout(dispararZeros, falta)
    }

    const acertarRegravacao = () => {
      const contando = useCronometroStore.getState().lista.some(estaRodando)
      if (contando && regravar === null) regravar = window.setInterval(() => useCronometroStore.getState().guardarNaMesa(Date.now()), REGRAVAR_A_MESA_MS)
      if (!contando && regravar !== null) {
        window.clearInterval(regravar)
        regravar = null
      }
    }

    const desassinar = useCronometroStore.subscribe((agora, antes) => {
      if (agora.lista === antes.lista) return
      dispararZeros()
      acertarRegravacao()
    })
    dispararZeros()
    acertarRegravacao()
    return () => {
      desassinar()
      if (prazo !== null) window.clearTimeout(prazo)
      if (regravar !== null) window.clearInterval(regravar)
    }
  }, [])

  return null
}

export interface AtalhoDoCronometroProps {
  cenaAberta: string | null
  estados: readonly EstadoDoMundo[]
}

/** "Cronômetro" no topo da sala: o botão que abre o painel e as pastilhas dos que existem. */
export function AtalhoDoCronometro({ cenaAberta, estados }: AtalhoDoCronometroProps) {
  const [aberto, setAberto] = useState(false)
  const gatilho = useRef<HTMLButtonElement>(null)
  const lista = useCronometroStore((estado) => estado.lista)
  const agora = useAgoraDoCronometro(lista.some(estaRodando))
  return (
    <div className="gr-linha crm-atalho">
      <Botao ref={gatilho} tamanho="p" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((agora) => !agora)}>
        <IconeDoLivro nome="relogio" />
        Cronômetro
      </Botao>
      {lista.map((cronometro) => (
        <span key={cronometro.id} className="crm-pastilha" data-zerado={cronometro.zerado || undefined} aria-hidden="true">
          {cronometro.rotulo.length > 0 ? `${cronometro.rotulo} ` : ''}
          {formatarTempo(restanteEm(cronometro, agora))}
        </span>
      ))}
      <Pop aberto={aberto} gatilho={gatilho} onFechar={() => setAberto(false)} lado="esq" tipo="dialogo" rotulo="Cronômetro" titulo="Cronômetro">
        <PainelDoCronometro cenaAberta={cenaAberta} estados={estados} />
      </Pop>
    </div>
  )
}

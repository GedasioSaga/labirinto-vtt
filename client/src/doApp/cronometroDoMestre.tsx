/**
 * CRONÔMETRO no app do mestre (plano das mecânicas novas, seção 5):
 *
 * - `AtalhoDoCronometro`: a linha no topo da sala (livro da mesa), com o botão
 *   "Cronômetro" que abre o painel (`components/painelDaSala/Cronometro.tsx`) e
 *   uma pastilha por cronômetro, com o tempo andando; a do zerado o dispensa;
 * - `VigiaDoCronometro`: sempre montado na tela do editor, sem desenho. Vê o
 *   zero, marca e dispara as ações do mestre (tremer, pausar a cena, trocar o
 *   estado do mundo). A frase vai ao jogador pelo fio, sozinha
 *   (`net/cronometroNoHost.ts`), e o tremor com frase vai junto dela; o abalo
 *   "Tudo treme!" é só o tremor sem frase. O relógio andando NÃO grava a mesa (conselho,
 *   volta 1: deixaria a aventura por salvar e cancelaria o "Voltar no tempo");
 *   quem grava o restante de agora é o Salvar (`doApp/arquivoDoEditor.tsx`).
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Botao } from '../components/grimorio/Botao'
import { Pop } from '../components/grimorio/Pop'
import { IconeDoLivro } from '../components/livro/icones'
import { PainelDoCronometro, useAgoraDoCronometro } from '../components/painelDaSala/Cronometro'
import { acoesDevidas, comoTremeAoZerar, estaRodando, formatarTempo, proximoZeroEm, restanteEm, vistoPorTodas, zerouAgora, type Cronometro } from '../regras/cronometro'
import type { EstadoDoMundo } from '../lib/estadoDoMundo'
import type { HostBridge } from '../net/hostBridge'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { acionaveisDaCena } from '../regras/automacao/alavancasDoMapa'
import type { AcionavelNoMapa } from '../regras/automacao/toque'
import { acionarDoMestre } from './automacaoNoApp'
import { useCronometroStore } from '../stores/cronometroStore'

/** O que o abalo do zero diz quando não há frase (com a frase, a tela treme junto dela, sem recado). */
const TEXTO_DO_TREMOR = 'Tudo treme!'

export interface VigiaDoCronometroProps {
  /** Do mestre, o vigia só usa o abalo (o tremor sem frase). */
  hostBridgeRef: RefObject<Pick<HostBridge, 'abalo'> | null>
  /** O mesmo "Pausar cena" da lista Cenas (sincroniza a tela do mestre). */
  pausarCena: (sceneId: string) => void
  /** As fichas na mão dos jogadores: a troca de estado não as arranca do lugar. */
  fichasDosJogadores: () => ReadonlySet<string>
}

function tremer(bridge: Pick<HostBridge, 'abalo'> | null, cronometro: Cronometro): void {
  if (bridge === null) return
  const todos = vistoPorTodas(cronometro)
  bridge.abalo({ sceneId: cronometro.cena }, { perto: TEXTO_DO_TREMOR, andar: todos ? TEXTO_DO_TREMOR : '', longe: todos ? TEXTO_DO_TREMOR : '' }, [])
}

/** A cena aberta mora no mapStore, e só a de fundo leva o id: com o id da aberta, a lista não acharia o mapa e nada rodaria. */
function acionarNaCena(acionavel: AcionavelNoMapa, cena: string | null): void {
  const deFundo = cena !== null && cena !== useAdventureStore.getState().activeSceneId
  acionarDoMestre(deFundo ? { acionavel, sceneId: cena } : { acionavel })
}

/** Sem desenho: o relógio do zero. */
export function VigiaDoCronometro(props: VigiaDoCronometroProps) {
  const ultimas = useRef(props)
  useEffect(() => {
    ultimas.current = props
  })

  useEffect(() => {
    let prazo: number | null = null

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
            // Com a frase, o tremor vai no próprio cronômetro (`treme`, cronometroNoHost.ts): um evento só.
            if (acao.tipo === 'tremer' && comoTremeAoZerar(cronometro) === 'recado') tremer(hostBridgeRef.current, cronometro)
            else if (acao.tipo === 'pausar' && cronometro.cena !== null) pausarCena(cronometro.cena)
            else if (acao.tipo === 'acionar' && acao.acionavel !== null) acionarNaCena(acao.acionavel, cronometro.cena)
            else if (acao.tipo === 'estado') useAdventureStore.getState().trocarEstadoDoMundo(acao.estadoId, acao.valor, fichasDosJogadores())
          }
        }
        return
      }
      const falta = proximoZeroEm(lista, agora)
      if (falta !== null) prazo = window.setTimeout(dispararZeros, falta)
    }

    const desassinar = useCronometroStore.subscribe((agora, antes) => {
      if (agora.lista === antes.lista) return
      dispararZeros()
    })
    dispararZeros()
    return () => {
      desassinar()
      if (prazo !== null) window.clearTimeout(prazo)
    }
  }, [])

  return null
}

export interface AtalhoDoCronometroProps {
  cenaAberta: string | null
  estados: readonly EstadoDoMundo[]
}

/**
 * A pastilha de um cronômetro no topo da sala. A do que conta só mostra o tempo; a do zerado é o
 * botão que o dispensa: some daqui e da placa dos jogadores, sem abrir o painel (conselho, volta 4).
 */
function PastilhaDoCronometro({ cronometro, agora }: { cronometro: Cronometro; agora: number }) {
  const tempo = `${cronometro.rotulo.length > 0 ? `${cronometro.rotulo} ` : ''}${formatarTempo(restanteEm(cronometro, agora))}`
  if (!cronometro.zerado) {
    return (
      <span className="crm-pastilha" aria-hidden="true">
        {tempo}
      </span>
    )
  }
  const nome = cronometro.rotulo.length > 0 ? cronometro.rotulo : 'Cronômetro'
  return (
    <button
      type="button"
      className="crm-pastilha"
      data-zerado=""
      aria-label={`Dispensar ${nome}`}
      title="Dispensar: some daqui e da tela dos jogadores"
      onClick={() => useCronometroStore.getState().parar(cronometro.id, Date.now())}
    >
      {tempo}
      <span className="crm-pastilha__fechar" aria-hidden="true">
        ×
      </span>
    </button>
  )
}

/** "Cronômetro" no topo da sala: o botão que abre o painel e as pastilhas dos que existem. */
export function AtalhoDoCronometro({ cenaAberta, estados }: AtalhoDoCronometroProps) {
  const [aberto, setAberto] = useState(false)
  const gatilho = useRef<HTMLButtonElement>(null)
  const lista = useCronometroStore((estado) => estado.lista)
  const agora = useAgoraDoCronometro(lista.some(estaRodando))
  const mapa = useMapStore((estado) => estado.map)
  // Só com o painel aberto, e só quem tem o que acionar.
  const acionaveis = useMemo(() => (aberto ? acionaveisDaCena(mapa).filter(({ automacao }) => (automacao?.efeitos.length ?? 0) > 0) : []), [aberto, mapa])
  return (
    <div className="gr-linha crm-atalho">
      <Botao ref={gatilho} tamanho="p" aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((agora) => !agora)}>
        <IconeDoLivro nome="relogio" />
        Cronômetro
      </Botao>
      {lista.map((cronometro) => (
        <PastilhaDoCronometro key={cronometro.id} cronometro={cronometro} agora={agora} />
      ))}
      <Pop aberto={aberto} gatilho={gatilho} onFechar={() => setAberto(false)} lado="esq" tipo="dialogo" rotulo="Cronômetro" titulo="Cronômetro">
        <PainelDoCronometro cenaAberta={cenaAberta} estados={estados} acionaveis={acionaveis} />
      </Pop>
    </div>
  )
}

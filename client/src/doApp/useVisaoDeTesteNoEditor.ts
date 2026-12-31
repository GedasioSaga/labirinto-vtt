import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { baseDaMidiaConhecida } from '../lib/midiaNoDisco'
import { PILHA_DO_EDITOR } from '../net/avisosDaPonte'
import type { HostBridge } from '../net/hostBridge'
import { abrirCanalDoNavegador } from '../net/visaoDeTeste/canal'
import { criarJanelaDoSistema } from '../net/visaoDeTeste/janela'
import { criarControladorDaVisao } from '../net/visaoDeTeste/visaoDeTeste'
import { horaDoSolDaAventura } from '../regras/calendario/horaDaSessao'
import { passagemDaCena } from '../stores/passagemDaLuz'
import { hostWorldOf, periodoDaSessao, useAdventureStore } from '../stores/adventureStore'
import { alquimiaDoGrupo } from '../stores/alquimiaDoGrupoStore'
import { usePreludioNaMesa } from '../stores/preludioNaMesaStore'
import { useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { useBatalhaStore } from '../stores/batalhaStore'
import { mundoComAsCondicoesCriadas } from '../stores/condicoesPropriasStore'
import { corpoNaTelaQueVale } from '../stores/corpoNaTelaPadraoStore'
import { useCronometroStore } from '../stores/cronometroStore'
import { prepararCasa } from '../stores/cidade/abrirCasa'
import { mundoComAGenteDaVida } from '../stores/vidaStore'
import { mundoComOsRastros } from '../stores/rastrosStore'
import { mundoComAViagem } from '../stores/viagemStore'
import { mundoComOsTrens } from '../stores/trensStore'
import { ligarSalaAoCassino, useCassinoDoMestreStore } from '../stores/cassinoDoMestreStore'
import { ligarSalaALoja, useLojaAoVivoStore } from '../stores/lojaAoVivoStore'
import { JOGOS_DE_MESA_VAZIOS, ligarSalaAoJogoDeMesa, useJogoDeMesaDoMestreStore } from '../stores/jogoDeMesaDoMestreStore'
import { mundoComAsFichasNaMao } from '../stores/mapa/naMaoDoMestre'
import { useMapStore } from '../stores/mapStore'
import { lerDonosDaMesa, lerExploradoDaMesa } from '../stores/mesaDaSalaNoApp'
import { useRpgStore } from '../stores/rpgStore'
import { currentTableId } from './ajudantesDoEditor'
import type { CassinoAoVivo } from '../net/cassinoNoHost'
import type { LojaAoVivo } from '../regras/loja/aoVivo'
import { somDoAvisoNaBiblioteca } from './automacaoNoApp'
import { percebemDaAventura } from './mundoQueMudaNoApp'
import { quemEhJogador } from './placaNoApp'

const NINGUEM_NO_CASSINO: readonly CassinoAoVivo[] = []
const NINGUEM_NA_LOJA: readonly LojaAoVivo[] = []

/**
 * A VISÃO DE JOGADOR no editor: o controlador da janela de teste, o estado
 * dele, os jogos de mesa pela ponte de teste e o aviso às duas pontes que
 * servem telas de jogador (`notificarPontes`). Saiu do App com os hooks na
 * mesma ordem.
 */
export function useVisaoDeTesteNoEditor(hostBridgeRef: RefObject<HostBridge | null>) {
  /**
   * VISÃO DE JOGADOR: o host de teste da janela separada. Ele lê o mesmo mundo
   * vivo que a ponte da sala, por isso recebe os mesmos avisos de mudança
   * (`notificarPontes`), mas não escreve em store nenhuma: o que acontece no
   * teste fica no teste (`net/visaoDeTeste/visaoDeTeste.ts`).
   */
  const [visaoDeTeste] = useState(() =>
    criarControladorDaVisao({
      getMap: () => useMapStore.getState().map,
      getWorld: () => mundoComAsFichasNaMao(mundoComAViagem(mundoComOsTrens(mundoComOsRastros(mundoComAGenteDaVida(mundoComAsCondicoesCriadas(hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map, useRpgStore.getState().biblioteca)))))), null),
      getBatalha: (sceneKey) => useBatalhaStore.getState().ligada(sceneKey) || useBatalhaDBTStore.getState().ligada(sceneKey),
      getPeriodo: () => periodoDaSessao(useAdventureStore.getState()),
      getPassagem: passagemDaCena,
      getHoraDoSol: () => horaDoSolDaAventura(useAdventureStore.getState().adventure),
      getAtmosferaDoGrupo: () => useAdventureStore.getState().adventure?.atmosfera,
      getCorpoNaTela: () => corpoNaTelaQueVale(useAdventureStore.getState().adventure) ?? null,
      getPreludio: () => usePreludioNaMesa.getState().mesa,
      getAlquimiaDoGrupo: alquimiaDoGrupo,
      getDiaDoMapa: () => useAdventureStore.getState().adventure?.agenda?.agora.dia,
      // A LISTA "AO ACIONAR" no teste lê os estados, os relógios e os sons da mesa de verdade; grava só na camada.
      automacao: {
        estados: () => useAdventureStore.getState().adventure?.estados ?? [],
        cronometros: () => useCronometroStore.getState().lista,
        somDoAviso: somDoAvisoNaBiblioteca,
        percebem: percebemDaAventura,
        ehJogador: quemEhJogador,
      },
      prepararCasa,
      avisos: PILHA_DO_EDITOR,
      abrirCanal: () => abrirCanalDoNavegador(),
      criarJanela: criarJanelaDoSistema,
      // MÍDIA DA MESA: a janela de teste busca a imagem do item e o retrato no disco, pela ponte de arquivos.
      baseDaMidia: baseDaMidiaConhecida,
      // A janela de teste entrega como a sala de verdade (depois do comando, com fila e taxa): o que passa nela passa no Rust.
      comoORust: true,
      // A memória do dono, só lida: a ponte da sala (aberta) ou a mesa e o explorado
      // gravados desta aventura (os mesmos do "Retomar a mesa" e da lista de donos).
      ponteDaSala: () => hostBridgeRef.current,
      mesaGuardada: () => lerDonosDaMesa(currentTableId()),
      exploradoGuardado: () => lerExploradoDaMesa(currentTableId()),
    }),
  )
  const estadoDaVisao = useSyncExternalStore(visaoDeTeste.assinar, visaoDeTeste.estado)
  // Fechar o editor fecha o teste junto (ponte, avisos e a janela).
  useEffect(() => () => visaoDeTeste.fechar(), [visaoDeTeste])
  // JOGOS DE MESA (09/12/2026): a ficha da mesa e a janela do mestre jogam pela sala aberta; com a Visão de jogador
  // aberta, pela ponte de TESTE (a regra da pesca): o jogador de teste toca na mesa e desafia o mestre como na LAN.
  useEffect(() => {
    const pontePelaVisao = () => (visaoDeTeste.estado().aberta ? visaoDeTeste.ponte() : hostBridgeRef.current)
    ligarSalaAoJogoDeMesa(pontePelaVisao)
    ligarSalaAoCassino(pontePelaVisao)
    ligarSalaALoja(pontePelaVisao)
    return () => {
      ligarSalaAoJogoDeMesa(null)
      ligarSalaAoCassino(null)
      ligarSalaALoja(null)
    }
  }, [visaoDeTeste])
  const cassinoDoTeste = estadoDaVisao.aberta ? (estadoDaVisao.cassino ?? NINGUEM_NO_CASSINO) : null
  useEffect(() => useCassinoDoMestreStore.getState().trocarDoTeste(cassinoDoTeste), [cassinoDoTeste])
  const lojasDoTeste = estadoDaVisao.aberta ? (estadoDaVisao.lojas ?? NINGUEM_NA_LOJA) : null
  useEffect(() => useLojaAoVivoStore.getState().trocarDoTeste(lojasDoTeste), [lojasDoTeste])
  const jogosDeMesaDoTeste = estadoDaVisao.aberta ? (estadoDaVisao.jogosDeMesa ?? JOGOS_DE_MESA_VAZIOS) : null
  useEffect(() => useJogoDeMesaDoMestreStore.getState().trocarDoTeste(jogosDeMesaDoTeste), [jogosDeMesaDoTeste])
  /** O mundo mudou: avisa as pontes que servem telas de jogador, a da sala e a da Visão de jogador. */
  const notificarPontes = (avisar: (ponte: HostBridge) => void) => {
    const sala = hostBridgeRef.current
    if (sala !== null) avisar(sala)
    const teste = visaoDeTeste.ponte()
    if (teste !== null) avisar(teste)
  }
  return { visaoDeTeste, estadoDaVisao, notificarPontes }
}

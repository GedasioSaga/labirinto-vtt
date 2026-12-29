import { useCallback, useEffect, useRef, useState } from 'react'
import { alargarDoAtributo, type AjudaDoAtributo } from '../../lib/fechaduras/atributo'
import type { Fechadura, JogadaNaFechadura } from '../../lib/fechaduras/tipos'
import { MolduraDaFechadura } from '../../fechaduras/MolduraDaFechadura'
import type { AvisoNaTela, EstadoDaMoldura, FimDaTela } from '../../fechaduras/tipos'
import {
  quemTentaNaPorta,
  tentarComAFicha,
  TEXTO_SEM_FICHA_ENCOSTADA,
  hostPlayerChanges,
  textoDaRecusaDoPuzzle,
  fichaDoBoneco,
} from '../../servicos/fechaduras'
import { fichaNaFechadura } from '../../player/fechadura/FechaduraDoJogador'
import { hostWorldOf, useAdventureStore } from '../../stores/adventureStore'
import { useFechaduraDoMestreStore } from '../../stores/fechaduraDoMestreStore'
import { DOOR_COM_FECHADURA_TEXT, useMapStore } from '../../stores/mapStore'
import { useRpgStore } from '../../stores/rpgStore'
import { useTentativasNasFechadurasStore } from '../../stores/tentativasNasFechadurasStore'
import { useToastStore } from '../../stores/toastStore'

/**
 * O MESTRE JOGA A FECHADURA PELA FICHA ENCOSTADA (decisão do dono, 01/12/2026; `net/fechaduraDoMestre.ts`). Atende o
 * pedido do gesto do mapa: sem ficha encostada, o aviso diz o que fazer; com ela, a MESMA moldura da jogadora e do
 * "Testar a fechadura", com o atributo e a mochila dessa ficha. A tentativa é de verdade: o resultado entra no mapa
 * pelo mesmo caminho das jogadas da LAN (`hostPlayerChanges.applyPuzzle`, fora do Ctrl+Z) e no registro das tentativas.
 */

interface Tentativa {
  wallId: string
  tokenId: string
  nome: string
  fechadura: Fechadura
  semente: number
  estado: EstadoDaMoldura
  aviso: AvisoNaTela | null
  ajuda: AjudaDoAtributo | null
  temAPeca: boolean | null
}

function sementeNova(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/**
 * Os avisos que levam até a fechadura: o "Encoste uma ficha na porta" dos dois cliques sem ficha e o da ficha barrada
 * pela porta (com o "Tentar abrir"). Com a moldura aberta eles já cumpriram o papel: saem da fila, em vez de ficar por
 * cima do minigame até o prazo, e fechar a moldura não os traz de volta (pedido de 02/12/2026).
 */
const AVISOS_QUE_LEVAM_A_FECHADURA: readonly string[] = [TEXTO_SEM_FICHA_ENCOSTADA, DOOR_COM_FECHADURA_TEXT]

function tirarOsAvisosDaFechadura(): void {
  const { toasts, dismiss } = useToastStore.getState()
  for (const aviso of toasts) if (AVISOS_QUE_LEVAM_A_FECHADURA.includes(aviso.text)) dismiss(aviso.id)
}

/** Os personagens e os atributos do sistema da aventura aberta (o mesmo mundo que a ponte do host lê). */
function mundoDoMestre() {
  const mundo = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map, useRpgStore.getState().biblioteca)
  return { personagens: mundo.rpg?.personagens ?? [], atributosDoSistema: mundo.rpg?.sistema?.atributos ?? [] }
}

export function FechaduraDoMestre() {
  const pedido = useFechaduraDoMestreStore((s) => s.pedido)
  const [tentativa, setTentativa] = useState<Tentativa | null>(null)
  /** As fichas da última seleção com ficha: os dois cliques na porta trocam a seleção, mas "vale a selecionada". */
  const ultimasFichas = useRef<string[]>([])
  /** Até quando cada ficha está sem fôlego em cada porta (o Arrombar com cansaço), como o host guarda por jogador. */
  const semFolego = useRef(new Map<string, number>())
  const proximoAviso = useRef(1)

  useEffect(
    () =>
      useMapStore.subscribe((estado, antes) => {
        if (estado.selection === antes.selection) return
        const fichas = estado.selection.filter((item) => item.kind === 'token').map((item) => item.id)
        if (fichas.length > 0) ultimasFichas.current = fichas
      }),
    [],
  )

  const comAFicha = useCallback((wallId: string, tokenId: string) => {
    const map = useMapStore.getState().map
    const { personagens, atributosDoSistema } = mundoDoMestre()
    const token = map.tokens.find((t) => t.id === tokenId)
    const fechadura = map.walls.find((w) => w.id === wallId)?.door?.fechadura
    if (token === undefined || fechadura === undefined) return null
    const daFicha = fichaNaFechadura(fechadura, token, fichaDoBoneco(token, personagens), atributosDoSistema)
    return { map, personagens, atributosDoSistema, token, fechadura, ajuda: daFicha.atributo, temAPeca: daFicha.temAPeca }
  }, [])

  /** Abrir (ou tentar de novo): a recusa que já se sabe (sem Lock pick, travada, sem fôlego) aparece na moldura. */
  const comecar = useCallback(
    (wallId: string, tokenId: string) => {
      const dados = comAFicha(wallId, tokenId)
      if (dados === null) return
      const { resposta } = tentarComAFicha({ ...dados, wallId, tokenId, jogada: null, agora: Date.now(), sorteio: 0.5, semFolegoAte: semFolego.current.get(`${tokenId}|${wallId}`) })
      const estado: EstadoDaMoldura = resposta.ok ? { fase: 'jogando' } : { fase: 'recusado', texto: textoDaRecusaDoPuzzle(resposta.motivo) }
      tirarOsAvisosDaFechadura()
      setTentativa({ wallId, tokenId, nome: dados.token.name, fechadura: dados.fechadura, semente: sementeNova(), estado, aviso: null, ajuda: dados.ajuda, temAPeca: dados.temAPeca })
    },
    [comAFicha],
  )

  useEffect(() => {
    if (pedido === null) return
    useFechaduraDoMestreStore.getState().atendido()
    const quem = quemTentaNaPorta(useMapStore.getState().map, pedido.wallId, pedido.fichas.length > 0 ? pedido.fichas : ultimasFichas.current)
    if (!quem.ok) {
      useToastStore.getState().push('info', quem.texto)
      return
    }
    comecar(pedido.wallId, quem.token.id)
  }, [pedido, comecar])

  const jogar = useCallback(
    (jogada: JogadaNaFechadura) => {
      if (tentativa === null || tentativa.estado.fase !== 'jogando') return
      const dados = comAFicha(tentativa.wallId, tentativa.tokenId)
      if (dados === null) return
      const chave = `${tentativa.tokenId}|${tentativa.wallId}`
      const agora = Date.now()
      const { resposta, tentativa: linha } = tentarComAFicha({ ...dados, wallId: tentativa.wallId, tokenId: tentativa.tokenId, jogada, agora, sorteio: Math.random(), semFolegoAte: semFolego.current.get(chave) })
      if (!resposta.ok) {
        setTentativa({ ...tentativa, estado: { fase: 'recusado', texto: textoDaRecusaDoPuzzle(resposta.motivo) } })
        return
      }
      if (resposta.tipo === 'entrou') return
      // A ficha recusada pelo Lobby (a gazua que saiu da mochila): a porta também não mudou.
      if (resposta.aplicado !== null && hostPlayerChanges.applyPuzzle(resposta.aplicado) === false) {
        setTentativa({ ...tentativa, estado: { fase: 'recusado', texto: 'O Lobby não aceitou guardar isto na ficha, então nada mudou. O motivo está no aviso.' } })
        return
      }
      if (linha !== null) useTentativasNasFechadurasStore.getState().registrar(linha)
      if (resposta.tipo === 'abriu') {
        setTentativa({ ...tentativa, estado: { fase: 'venceu', texto: resposta.texto } })
        return
      }
      if (resposta.semFolegoAte !== undefined) semFolego.current.set(chave, resposta.semFolegoAte)
      // Senha errada: volta ao teclado com o aviso, como na tela da jogadora.
      if (jogada.resultado === 'senha') setTentativa({ ...tentativa, aviso: { id: proximoAviso.current++, texto: resposta.texto } })
      else setTentativa({ ...tentativa, estado: { fase: 'falhou', texto: resposta.texto } })
    },
    [tentativa, comAFicha],
  )

  const alargarUsado = tentativa === null ? 0 : alargarDoAtributo(tentativa.ajuda)
  const aoTerminar = useCallback(
    (fim: FimDaTela) => jogar(fim.tipo === 'falhou' ? { resultado: 'falhou' } : alargarUsado > 0 ? { resultado: 'venceu', alargar: alargarUsado } : { resultado: 'venceu' }),
    [jogar, alargarUsado],
  )
  const aoTentarSenha = useCallback((senha: string) => jogar({ resultado: 'senha', senha }), [jogar])
  const aoTentarDeNovo = useCallback(() => {
    if (tentativa !== null) comecar(tentativa.wallId, tentativa.tokenId)
  }, [tentativa, comecar])
  const aoFechar = useCallback(() => setTentativa(null), [])

  if (tentativa === null) return null
  return (
    <MolduraDaFechadura
      fechadura={tentativa.fechadura}
      semente={tentativa.semente}
      titulo={`Porta trancada · ${tentativa.nome}`}
      estado={tentativa.estado}
      aviso={tentativa.aviso}
      aoTerminar={aoTerminar}
      aoTentarSenha={aoTentarSenha}
      aoTentarDeNovo={aoTentarDeNovo}
      aoFechar={aoFechar}
      atributo={tentativa.ajuda}
      temAPeca={tentativa.temAPeca}
    />
  )
}

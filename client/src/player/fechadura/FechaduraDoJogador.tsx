import { useCallback, useEffect, useMemo, useState } from 'react'
import { ajudaDaFicha, alargarDoAtributo, type AjudaDoAtributo } from '../../lib/fechaduras/atributo'
import { vagaDaPeca } from '../../lib/fechaduras/lockPick'
import type { Fechadura, JogadaNaFechadura } from '../../lib/fechaduras/tipos'
import type { Personagem } from '../../lib/personagem'
import type { AtributoDoSistema } from '../../lib/sistemaDeRpg'
import { MolduraDaFechadura } from '../../fechaduras/MolduraDaFechadura'
import type { AvisoNaTela, EstadoDaMoldura, FimDaTela } from '../../fechaduras/tipos'
import { mochilaQueConta } from '../../net/puzzleNoHost'
import { aindaEncostadas, chaveDaEncostada, comAPortaVista, conviteDeAgora, oQueFalta, portasEncostadas, type OQueFalta, type PortaEncostada } from '../../regras/conviteDaFechadura'
import type { CarriedItem, MapData, Token } from '../../types/map'
import { ConviteDaFechadura } from './ConviteDaFechadura'
import { usePedidoDeFechadura } from './pedidoDeFechadura'
import type { RespostaDaFechaduraNoJogador } from './respostaDaFechadura'

/**
 * "TENTAR ABRIR" (docs/design/fechaduras/PLANO.md, "Quem joga"): com a ficha
 * dele encostada numa porta trancada que tem fechadura (só essa chega com a
 * fechadura, `lib/fogFilter.ts`), a pílula aparece na coluna das ações do
 * lugar, como o "Espiar". Tocar abre a moldura do minigame; o fim vai ao host,
 * que responde abriu, não abriu ou a recusa.
 *
 * A porta que chama ao encostar (28/12/2026) se oferece sozinha: o convite do
 * pé da tela (`ConviteDaFechadura.tsx`), uma vez por encostada. A regra é a de
 * `regras/conviteDaFechadura.ts`, a mesma do app do mestre.
 */

/** As portas com fechadura em que as fichas dele encostam, a mais perto primeiro. */
export function portasDoJogador(map: MapData, ownTokens: readonly string[]): PortaEncostada[] {
  const own = new Set(ownTokens)
  return portasEncostadas(map, map.tokens.filter((t) => own.has(t.id)), false)
}

/** Encostada este tempo, a porta chama: quem só passa por ela não vê o convite piscar. */
const ENCOSTADA_CHAMA_EM_MS = 300
const NENHUMA_VISTA: ReadonlySet<string> = new Set()

/** Sem resposta do host neste tempo, a moldura para de esperar (a rede caiu no meio). */
const ESPERA_DO_HOST_MS = 10_000

interface Tentativa extends PortaEncostada {
  semente: number
  estado: EstadoDaMoldura
  aviso: AvisoNaTela | null
  /** O id da última resposta que já existia ao abrir: as anteriores não valem para esta tentativa. */
  respostaVista: number
  /** O que foi ao host por último: o fim, ou uma tentativa de senha (aí "não abriu" volta ao jogo com o aviso). */
  ultima: 'fim' | 'senha'
  /** A ajuda do atributo tirada ao abrir (e no "Tentar de novo"): a tela joga com ela e o "venceu" a leva ao host. */
  ajuda: AjudaDoAtributo | null
}

interface FechaduraDoJogadorProps {
  map: MapData
  ownTokens: readonly string[]
  resposta: RespostaDaFechaduraNoJogador | undefined
  onJogar: (wallId: string, tokenId: string | undefined, jogada: JogadaNaFechadura | null) => void
  onSair: (wallId: string) => void
  /** A ficha de personagem ligada a uma ficha dele no mapa; `null` = boneco sem ficha. */
  fichaDoToken: (tokenId: string) => Personagem | null
  /** Os atributos do sistema da mesa (o nome do atributo que ajuda acha o valor por aqui); vazio = mesa sem sistema. */
  atributosDoSistema: readonly AtributoDoSistema[]
  /** A porta pode chamar sozinha agora: nada aberto por cima, sem pausa nem batalha, e o andar na tela é o da ficha. */
  podeChamar: boolean
  /** A porta do aviso "Trancada" aberto: ele já traz o "Tentar abrir", e o convite dela não repete. */
  portaDoAviso?: string
}

/**
 * A mochila que conta é a da ficha; sem ficha, a do boneco (a mesma regra do host, `mochilaQueConta`). Mas a ficha chega à
 * jogadora pela LAN SEM a mochila (`paraOFio`): aí vale o boneco, que espelha a da ficha (`lib/mochila/espelho.ts`).
 * `null` = nem um nem outro chegaram.
 */
function mochilaDeQuemTenta(token: Pick<Token, 'mochila'> | undefined, ficha: Pick<Personagem, 'mochila'> | null): CarriedItem[] | null {
  const daFicha = ficha !== null && ficha.mochila !== undefined ? ficha : null
  return token === undefined && daFicha === null ? null : mochilaQueConta(token ?? {}, daFicha)
}

/**
 * O que o convite diz que falta a quem tenta. Ficha que chegou sem a mochila e boneco de mãos vazias não provam que ela não tem o
 * item (campanha em que o boneco ainda não espelha a ficha): o convite diz o que falta e deixa tentar, porque o mestre confere.
 */
function oQueFaltaA(token: Pick<Token, 'mochila'> | undefined, ficha: Pick<Personagem, 'mochila'> | null, fechadura: Fechadura): OQueFalta | null {
  const mochila = mochilaDeQuemTenta(token, ficha)
  const falta = oQueFalta(fechadura, mochila)
  const naoSeSabe = ficha !== null && ficha.mochila === undefined && mochila?.length === 0
  return falta !== null && naoSeSabe ? { ...falta, impede: false } : falta
}

/** O que a ficha que tenta traz à tela: o valor do atributo que ajuda e se tem a peça do Mecanismo. */
export function fichaNaFechadura(
  fechadura: Fechadura,
  token: Pick<Token, 'mochila'> | undefined,
  ficha: Pick<Personagem, 'atributos' | 'modificadoresDosAtributos' | 'mochila'> | null,
  atributosDoSistema: readonly AtributoDoSistema[],
): { atributo: AjudaDoAtributo | null; temAPeca: boolean | null } {
  const atributo = ficha === null ? null : ajudaDaFicha(fechadura, ficha, atributosDoSistema)
  const falta = fechadura.tipo === 'mecanismo' && fechadura.peca !== undefined
  const mochila = mochilaDeQuemTenta(token, ficha)
  // A peça da lista confere pelo item do Acervo; a porta de antes dela, pelo nome (`vagaDaPeca`, a mesma regra do host).
  const temAPeca = !falta || mochila === null ? null : vagaDaPeca(mochila, fechadura) !== undefined
  return { atributo, temAPeca }
}

function sementeNova(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

export function FechaduraDoJogador({ map, ownTokens, resposta, onJogar, onSair, fichaDoToken, atributosDoSistema, podeChamar, portaDoAviso }: FechaduraDoJogadorProps) {
  const [tentativa, setTentativa] = useState<Tentativa | null>(null)
  const encostadas = useMemo(() => portasDoJogador(map, ownTokens), [map, ownTokens])
  const alcance = encostadas[0] ?? null

  /** As portas que já se ofereceram nesta encostada: afastou, saem daqui e chamam de novo na próxima. */
  const [vistas, setVistas] = useState(NENHUMA_VISTA)
  const jaVista = ({ wallId }: PortaEncostada) => setVistas((antes) => comAPortaVista(antes, encostadas, wallId))
  const doAviso = encostadas.find(({ wallId }) => wallId === portaDoAviso)
  const continuam = aindaEncostadas(vistas, encostadas)
  const vistasAgora = doAviso === undefined ? continuam : comAPortaVista(continuam, encostadas, doAviso.wallId)
  if (vistasAgora !== vistas) setVistas(vistasAgora)

  const convite = conviteDeAgora(encostadas, vistasAgora, podeChamar && tentativa === null && doAviso === undefined)
  const chaveDoConvite = convite === null ? null : chaveDaEncostada(convite)
  const [prontoPara, setProntoPara] = useState<string | null>(null)
  useEffect(() => {
    if (chaveDoConvite === null) return
    const relogio = window.setTimeout(() => setProntoPara(chaveDoConvite), ENCOSTADA_CHAMA_EM_MS)
    return () => {
      window.clearTimeout(relogio)
      setProntoPara(null)
    }
  }, [chaveDoConvite])

  const daFicha = tentativa === null ? null : fichaNaFechadura(tentativa.fechadura, map.tokens.find((t) => t.id === tentativa.tokenId), fichaDoToken(tentativa.tokenId), atributosDoSistema)

  // A resposta nova do host para esta porta muda a moldura.
  useEffect(() => {
    if (resposta === undefined) return
    setTentativa((atual) => {
      if (atual === null || resposta.wallId !== atual.wallId || resposta.id <= atual.respostaVista) return atual
      const vista = { ...atual, respostaVista: resposta.id }
      if (resposta.tipo === 'abriu') return { ...vista, estado: { fase: 'venceu', texto: resposta.texto } }
      if (resposta.tipo === 'recusado') return { ...vista, estado: { fase: 'recusado', texto: resposta.texto } }
      if (atual.ultima === 'senha') return { ...vista, estado: { fase: 'jogando' }, aviso: { id: resposta.id, texto: resposta.texto } }
      return { ...vista, estado: { fase: 'falhou', texto: resposta.texto } }
    })
  }, [resposta])

  const conferindo = tentativa?.estado.fase === 'conferindo'
  useEffect(() => {
    if (!conferindo) return
    const relogio = window.setTimeout(() => {
      setTentativa((atual) => (atual === null || atual.estado.fase !== 'conferindo' ? atual : { ...atual, estado: { fase: 'recusado', texto: 'O mestre não respondeu. Feche e tente de novo.' } }))
    }, ESPERA_DO_HOST_MS)
    return () => window.clearTimeout(relogio)
  }, [conferindo])

  const ajudaAgora = (porta: PortaEncostada): AjudaDoAtributo | null =>
    fichaNaFechadura(porta.fechadura, map.tokens.find((t) => t.id === porta.tokenId), fichaDoToken(porta.tokenId), atributosDoSistema).atributo

  const abrir = (porta: PortaEncostada) => {
    jaVista(porta)
    setTentativa({ ...porta, semente: sementeNova(), estado: { fase: 'jogando' }, aviso: null, respostaVista: resposta?.id ?? 0, ultima: 'fim', ajuda: ajudaAgora(porta) })
    onJogar(porta.wallId, porta.tokenId, null)
  }

  // O "Tentar abrir" do aviso "Trancada", que mora noutra parte da página.
  const pedida = usePedidoDeFechadura((s) => s.wallId)
  useEffect(() => {
    if (pedida === null) return
    usePedidoDeFechadura.getState().atendido()
    const porta = encostadas.find(({ wallId }) => wallId === pedida)
    if (porta !== undefined && tentativa === null) abrir(porta)
  })

  const enviar = useCallback(
    (jogada: JogadaNaFechadura) => {
      setTentativa((atual) => (atual === null || atual.estado.fase !== 'jogando' ? atual : { ...atual, estado: { fase: 'conferindo' }, ultima: jogada.resultado === 'senha' ? 'senha' : 'fim' }))
      if (tentativa !== null && tentativa.estado.fase === 'jogando') onJogar(tentativa.wallId, tentativa.tokenId, jogada)
    },
    [tentativa, onJogar],
  )
  const alargarUsado = tentativa === null ? 0 : alargarDoAtributo(tentativa.ajuda)
  const aoTerminar = useCallback(
    (fim: FimDaTela) => enviar(fim.tipo === 'falhou' ? { resultado: 'falhou' } : alargarUsado > 0 ? { resultado: 'venceu', alargar: alargarUsado } : { resultado: 'venceu' }),
    [enviar, alargarUsado],
  )
  const aoTentarSenha = useCallback((senha: string) => enviar({ resultado: 'senha', senha }), [enviar])
  const aoTentarDeNovo = useCallback(() => {
    if (tentativa === null) return
    setTentativa({ ...tentativa, semente: sementeNova(), estado: { fase: 'jogando' }, aviso: null, ajuda: ajudaAgora(tentativa) })
    onJogar(tentativa.wallId, tentativa.tokenId, null)
  }, [tentativa, onJogar])
  const aoFechar = useCallback(() => {
    if (tentativa !== null) onSair(tentativa.wallId)
    setTentativa(null)
  }, [tentativa, onSair])

  return (
    <>
      {convite !== null && prontoPara === chaveDoConvite && (
        <ConviteDaFechadura
          key={chaveDoConvite}
          fechadura={convite.fechadura}
          falta={oQueFaltaA(map.tokens.find((t) => t.id === convite.tokenId), fichaDoToken(convite.tokenId), convite.fechadura)}
          onTentar={() => abrir(convite)}
          onFechar={() => jaVista(convite)}
        />
      )}
      {tentativa === null && convite === null && alcance !== null && (
        <button type="button" className="pp-espiar" aria-label="Tentar abrir" onClick={() => abrir(alcance)}>
          Tentar<span className="pp-rotulo-resto"> abrir</span>
        </button>
      )}
      {tentativa !== null && (
        <MolduraDaFechadura
          fechadura={tentativa.fechadura}
          semente={tentativa.semente}
          titulo="Porta trancada"
          estado={tentativa.estado}
          aviso={tentativa.aviso}
          aoTerminar={aoTerminar}
          aoTentarSenha={aoTentarSenha}
          aoTentarDeNovo={aoTentarDeNovo}
          aoFechar={aoFechar}
          atributo={tentativa.ajuda}
          temAPeca={daFicha?.temAPeca ?? null}
        />
      )}
    </>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { distanceToWall, tokenReachesDoor } from '../../lib/doorReach'
import { ajudaDaFicha, alargarDoAtributo, type AjudaDoAtributo } from '../../lib/fechaduras/atributo'
import { vagaDaPeca } from '../../lib/fechaduras/lockPick'
import type { Fechadura, JogadaNaFechadura } from '../../lib/fechaduras/tipos'
import type { Personagem } from '../../lib/personagem'
import type { AtributoDoSistema } from '../../lib/sistemaDeRpg'
import { MolduraDaFechadura } from '../../fechaduras/MolduraDaFechadura'
import type { AvisoNaTela, EstadoDaMoldura, FimDaTela } from '../../fechaduras/tipos'
import { mochilaQueConta } from '../../net/puzzleNoHost'
import type { MapData, Token } from '../../types/map'
import type { RespostaDaFechaduraNoJogador } from './respostaDaFechadura'

/**
 * "TENTAR ABRIR" (docs/design/fechaduras/PLANO.md, "Quem joga"): com a ficha
 * dele encostada numa porta trancada que tem fechadura (só essa chega com a
 * fechadura, `lib/fogFilter.ts`), a pílula aparece na coluna das ações do
 * lugar, como o "Espiar". Tocar abre a moldura do minigame; o fim vai ao host,
 * que responde abriu, não abriu ou a recusa.
 */

export interface PortaComFechadura {
  wallId: string
  tokenId: string
  fechadura: Fechadura
}

/** A porta fechada com fechadura encostada numa ficha dele (a mesma conta de alcance do host); a mais perto. `null` = nenhuma. */
export function portaComFechaduraAoAlcance(map: MapData, ownTokens: readonly string[]): PortaComFechadura | null {
  const own = new Set(ownTokens)
  const tokens = map.tokens.filter((t) => own.has(t.id))
  let melhor: PortaComFechadura | null = null
  let menor = Number.POSITIVE_INFINITY
  for (const wall of map.walls) {
    const fechadura = wall.door?.fechadura
    if (wall.door === null || wall.door.open || fechadura === undefined) continue
    for (const token of tokens) {
      if (!tokenReachesDoor(token, wall, map.grid)) continue
      const distancia = distanceToWall(token, wall)
      if (distancia < menor) {
        melhor = { wallId: wall.id, tokenId: token.id, fechadura }
        menor = distancia
      }
    }
  }
  return melhor
}

/** Sem resposta do host neste tempo, a moldura para de esperar (a rede caiu no meio). */
const ESPERA_DO_HOST_MS = 10_000

interface Tentativa extends PortaComFechadura {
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
  // A mochila que conta é a da ficha; sem ficha, a do boneco (a mesma regra do host, `mochilaQueConta`). Mas a ficha
  // chega à jogadora pela LAN SEM a mochila (`paraOFio`): aí vale o boneco, que espelha a da ficha (`lib/mochila/espelho.ts`).
  const daFicha = ficha !== null && ficha.mochila !== undefined ? ficha : null
  // A peça da lista confere pelo item do Acervo; a porta de antes dela, pelo nome (`vagaDaPeca`, a mesma regra do host).
  const temAPeca = !falta || (token === undefined && daFicha === null) ? null : vagaDaPeca(mochilaQueConta(token ?? {}, daFicha), fechadura) !== undefined
  return { atributo, temAPeca }
}

function sementeNova(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

export function FechaduraDoJogador({ map, ownTokens, resposta, onJogar, onSair, fichaDoToken, atributosDoSistema }: FechaduraDoJogadorProps) {
  const [tentativa, setTentativa] = useState<Tentativa | null>(null)
  const alcance = portaComFechaduraAoAlcance(map, ownTokens)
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

  const ajudaAgora = (porta: PortaComFechadura): AjudaDoAtributo | null =>
    fichaNaFechadura(porta.fechadura, map.tokens.find((t) => t.id === porta.tokenId), fichaDoToken(porta.tokenId), atributosDoSistema).atributo

  const abrir = (porta: PortaComFechadura) => {
    setTentativa({ ...porta, semente: sementeNova(), estado: { fase: 'jogando' }, aviso: null, respostaVista: resposta?.id ?? 0, ultima: 'fim', ajuda: ajudaAgora(porta) })
    onJogar(porta.wallId, porta.tokenId, null)
  }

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
      {tentativa === null && alcance !== null && (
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

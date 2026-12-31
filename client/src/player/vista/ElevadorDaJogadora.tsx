import { useEffect, useMemo, useState } from 'react'
import { distanciaAoObjeto } from '../../lib/itemNoMapa'
import { nomeDoPiso, pisoDe } from '../../lib/pisos'
import { pontoNaPlataforma } from '../../regras/plataforma'
import { alcancaAPlataforma, andaresQueElaPede } from '../../regras/usoDaPlataforma'
import type { MapData } from '../../types/map'
import type { PlataformaVista } from '../../types/mapa/plataformas'
import { fichaTravada } from '../PlayerEscada'
import type { PlayerConnection } from '../playerConnection'

/**
 * O ELEVADOR NA TELA DA JOGADORA (31/12/2026), na coluna das ações do lugar, só quando o mestre deixa usar: com o vão à frente, "Chamar o
 * elevador"; em cima dele, um botão por andar, como no painel de um elevador; ao lado dele parado, os mesmos andares, para mandá-lo sozinho.
 * O mestre recusa calado (`net/sessao/plataformaNaSessao.ts`): sem resposta no prazo, o botão volta e a frase diz que ele não veio.
 */
interface Props {
  /** O recorte dela: só tem `chama` a que ela pode usar e em que está encostada. */
  readonly map: MapData
  readonly minhasFichas: readonly string[]
  readonly paused: boolean
  readonly connection: Pick<PlayerConnection, 'mandarPlataforma'>
}

/** Quanto o botão espera o elevador se mexer. */
export const ELEVADOR_PENDENTE_MAX_MS = 2500

export interface OfertaDoElevador {
  readonly elevador: PlataformaVista
  readonly piso: number
  /** Ela está em cima: vai junto. */
  readonly dentro: boolean
  /** Do mais alto ao mais baixo. */
  readonly andares: readonly number[]
}

/** O elevador em que uma ficha dela está ou, sem isso, o mais perto dos que ela alcança. */
export function ofertaDoElevador(map: MapData, minhas: readonly string[], paused: boolean): OfertaDoElevador | null {
  const usaveis = (map.plataformasVistas ?? []).filter((p) => p.chama !== undefined)
  if (usaveis.length === 0) return null
  const ofertas = map.tokens
    .filter((t) => minhas.includes(t.id) && !fichaTravada(t, { paused }))
    .flatMap((t) =>
      usaveis.flatMap((elevador) => {
        if (!alcancaAPlataforma(elevador, t, map)) return []
        const andares = andaresQueElaPede(elevador, pisoDe(t)).sort((a, b) => b - a)
        const longe = distanciaAoObjeto({ x: elevador.x + elevador.largura / 2, y: elevador.y + elevador.altura / 2, width: elevador.largura, height: elevador.altura, rotation: 0 }, t)
        return andares.length === 0 ? [] : [{ elevador, piso: pisoDe(t), dentro: pontoNaPlataforma(elevador, t), andares, longe }]
      }),
    )
    .sort((a, b) => Number(b.dentro) - Number(a.dentro) || a.longe - b.longe)
  const [perto] = ofertas
  return perto === undefined ? null : { elevador: perto.elevador, piso: perto.piso, dentro: perto.dentro, andares: perto.andares }
}

/** Verdadeiro enquanto a viagem anda na tela dela: conta de quando ela a recebeu, sem confiar no relógio do mestre. */
function useAndando(viagem: PlataformaVista['viagem']): boolean {
  const inicio = viagem?.inicio
  const ms = viagem?.ms ?? 0
  const [acabou, setAcabou] = useState<number | undefined>(undefined)
  useEffect(() => {
    if (inicio === undefined) return
    const fim = setTimeout(() => setAcabou(inicio), ms)
    return () => clearTimeout(fim)
  }, [inicio, ms])
  return inicio !== undefined && acabou !== inicio
}

/** O elevador de gaiola e a plataforma de tábuas ou de chapa têm nome e gênero próprios. */
const NOMES = {
  gaiola: { nome: 'elevador', o: 'o', O: 'O', nele: 'nele' },
  outra: { nome: 'plataforma', o: 'a', O: 'A', nele: 'nela' },
} as const

export function ElevadorDaJogadora({ map, minhasFichas, paused, connection }: Props) {
  const oferta = useMemo(() => ofertaDoElevador(map, minhasFichas, paused), [map, minhasFichas, paused])
  const andando = useAndando(oferta?.elevador.viagem)
  const [pedido, setPedido] = useState<number | null>(null)
  const [naoVeio, setNaoVeio] = useState(false)
  const chave = oferta === null ? '' : [oferta.elevador.x, oferta.elevador.y, oferta.piso, oferta.dentro, oferta.elevador.estado, oferta.elevador.viagem?.inicio ?? ''].join('|')

  // Ele se mexeu, ou ela saiu de perto: o pedido acabou.
  useEffect(() => {
    setPedido(null)
    setNaoVeio(false)
  }, [chave])

  useEffect(() => {
    if (pedido === null) return
    const prazo = setTimeout(() => {
      setPedido(null)
      setNaoVeio(true)
    }, ELEVADOR_PENDENTE_MAX_MS)
    return () => clearTimeout(prazo)
  }, [pedido])

  if (oferta === null) return null
  const { elevador, piso, dentro, andares } = oferta
  const { nome, o, O, nele } = NOMES[elevador.aparencia === 'gaiola' ? 'gaiola' : 'outra']
  const chamar = elevador.estado === 'vao'
  const pedir = (andar: number): void => {
    if (pedido !== null || andando || !connection.mandarPlataforma(elevador.x, elevador.y, andar)) return
    setNaoVeio(false)
    setPedido(andar)
  }
  const recado = andando
    ? `${O} ${nome} está ${elevador.viagem?.sentido === 'desce' ? 'descendo' : 'subindo'}.`
    : naoVeio
      ? `${O} ${nome} não atendeu. Tente de novo.`
      : !dentro && !chamar
        ? `Entre ${nele} para ir junto.`
        : null

  return (
    <div className="pp-veiculo">
      <span role="status">{recado !== null && <span className="pp-veiculo__rotulo">{recado}</span>}</span>
      {andares.map((andar) => {
        const verbo = chamar ? 'Chamar' : dentro ? (andar > piso ? 'Subir' : 'Descer') : 'Mandar'
        const resto = chamar ? ` ${o} ${nome}` : ` ao ${nomeDoPiso(andar)}`
        const esperando = pedido === andar
        return (
          <button key={andar} type="button" className="pp-escada__button" aria-disabled={pedido !== null || andando} aria-label={esperando ? undefined : `${verbo}${resto}`} onClick={() => pedir(andar)}>
            {/* Com mais de um andar, o nome dele fica também na tela estreita: é ele que diz qual botão é qual. */}
            {esperando ? (chamar ? 'Chamando…' : 'Indo…') : <>{verbo}{andares.length > 1 ? resto : <span className="pp-rotulo-resto">{resto}</span>}</>}
          </button>
        )
      })}
    </div>
  )
}

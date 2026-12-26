import { useEffect, useMemo, useRef } from 'react'
import { ImagemOuIniciais } from '../../components/FichaPecas'
import { distanciaAoObjeto } from '../../lib/itemNoMapa'
import { nomeDoObjeto } from '../../regras/automacao/nomes'
import { alcancaAColheita } from '../../regras/colheita/alcance'
import { fraseDaVolta, fraseDoQueLevou, textoDaRecusa } from '../../regras/colheita/textos'
import type { VistaDaColheita } from '../../regras/colheita/vista'
import { ITEM_DESCONHECIDO } from '../../regras/nomeDoVerbete'
import type { MapData, Prop } from '../../types/map'
import type { ColheitaDaPagina } from '../conexao/colheitaNaConexao'
import type { PlayerConnection } from '../playerConnection'
import { tocarSomDeColher } from './somDaColheita'
import { useRecado } from './useRecado'
import './colheitaDaJogadora.css'

/**
 * O QUE SE COLHE AQUI, NA TELA DA JOGADORA (ideia 5 do dono, 25/12/2026): encostada no objeto, o "Colher"; o toque nele faz
 * o mesmo. O cartão mostra a lista que o mestre mandou, e cada pedido volta pronto: o que entrou na mochila, o que outra
 * levou antes e quando dá de novo. Andou para longe, o cartão fecha.
 */
interface Props {
  /** O mapa do recorte dela; `null` = ela olha outro andar. */
  readonly map: MapData | null
  readonly minhasFichas: readonly string[]
  readonly colheita: ColheitaDaPagina | undefined
  readonly connection: Pick<PlayerConnection, 'abrirColheita' | 'colher' | 'fecharColheita'>
}

/** O objeto em que se colhe encostado numa ficha dela; com dois, o mais perto. */
function objetoEncostado(map: MapData, minhas: readonly string[]): Prop | null {
  const fichas = map.tokens.filter((t) => minhas.includes(t.id))
  const perto = map.props.flatMap((p) => {
    if (p.colheNaTela !== true) return []
    const longe = Math.min(...fichas.filter((t) => alcancaAColheita(p, t, map)).map((t) => distanciaAoObjeto(p, t)))
    return Number.isFinite(longe) ? [{ p, longe }] : []
  })
  return perto.sort((a, b) => a.longe - b.longe)[0]?.p ?? null
}

const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1)

/** O que ela precisa saber antes de pegar, numa linha. */
function avisoDaRegra({ sorteia, vezes, para }: VistaDaColheita): string | null {
  if (sorteia) return 'Sai um destes, sorteado.'
  return para === 'grupo' && vezes !== 'sempre' ? 'É do grupo todo: o que você pegar sai daqui.' : null
}

function CartaoDaColheita({ titulo, vista, aoColher, aoFechar }: { titulo: string; vista: VistaDaColheita; aoColher: (linha?: string) => void; aoFechar: () => void }) {
  const primeiroRef = useRef<HTMLButtonElement>(null)
  const { itens, sorteia } = vista
  const acabou = itens.length === 0
  useEffect(() => {
    primeiroRef.current?.focus({ preventScroll: true })
    // Só ao abrir e quando acaba (o "Colher" deu lugar ao "Fechar"): no meio, o foco é de quem usa.
  }, [acabou])
  const regra = avisoDaRegra(vista)
  return (
    <section
      className="lb-colheita-dela__cartao"
      aria-label={`O que se colhe: ${titulo}`}
      onKeyDown={(evento) => {
        if (evento.key !== 'Escape') return
        evento.stopPropagation()
        aoFechar()
      }}
    >
      <h2>{titulo}</h2>
      {acabou ? (
        <p>{fraseDaVolta(vista)}</p>
      ) : (
        <ul>
          {itens.map(({ id, nome, quantidade, imagem }) => (
            <li key={id}>
              <span className="lb-colheita-dela__vaga" aria-hidden="true">
                {nome === ITEM_DESCONHECIDO ? '?' : <ImagemOuIniciais imagem={imagem} nome={nome} />}
              </span>
              <span className="lb-colheita-dela__nome">
                {nome}
                {quantidade > 1 && <small> ×{quantidade.toLocaleString('pt-BR')}</small>}
              </span>
              {!sorteia && itens.length > 1 && (
                <button type="button" className="lb-colheita-dela__bt" aria-label={`Pegar ${nome}`} onClick={() => aoColher(id)}>
                  Pegar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!acabou && regra !== null && <p>{regra}</p>}
      <div className="lb-colheita-dela__pe">
        <button ref={acabou ? primeiroRef : undefined} type="button" className="lb-colheita-dela__bt" onClick={aoFechar}>
          Fechar
        </button>
        {!acabou && (
          <button ref={primeiroRef} type="button" className="lb-colheita-dela__bt lb-colheita-dela__bt--latao" onClick={() => aoColher()}>
            {itens.length > 1 && !sorteia ? 'Colher tudo' : 'Colher'}
          </button>
        )}
      </div>
    </section>
  )
}

export function ColheitaDaJogadora({ map, minhasFichas, colheita, connection }: Props) {
  const aberta = colheita?.aberta
  const recado = useRecado(colheita?.aviso)
  const encostado = useMemo(() => (map === null ? null : objetoEncostado(map, minhasFichas)), [map, minhasFichas])
  const objeto = aberta === undefined ? undefined : map?.props.find(({ id }) => id === aberta.propId)
  const noAlcance = useMemo(
    () => map !== null && objeto?.colheNaTela === true && map.tokens.some((t) => minhasFichas.includes(t.id) && alcancaAColheita(objeto, t, map)),
    [map, minhasFichas, objeto],
  )

  // Fecha quando ela SAI de perto. Só na mudança: se o mestre deixou abrir, quem manda é a conta dele.
  const estavaNoAlcance = useRef(false)
  useEffect(() => {
    if (aberta !== undefined && estavaNoAlcance.current && !noAlcance) connection.fecharColheita()
    estavaNoAlcance.current = aberta !== undefined && noAlcance
  }, [aberta, noAlcance, connection])

  const levou = recado !== null && 'levou' in recado.recado && recado.recado.levou.length > 0 ? recado.n : 0
  useEffect(() => {
    if (levou > 0) tocarSomDeColher()
  }, [levou])

  return (
    <div className="lb-colheita-dela">
      {aberta !== undefined && objeto !== undefined ? (
        <CartaoDaColheita key={aberta.propId} titulo={maiuscula(nomeDoObjeto(objeto).nome)} vista={aberta.vista} aoColher={(linha) => void connection.colher(linha)} aoFechar={() => connection.fecharColheita()} />
      ) : (
        encostado !== null && (
          <button type="button" className="lb-colheita-dela__bt lb-colheita-dela__bt--latao" title={`Colher: ${nomeDoObjeto(encostado).nome}`} onClick={() => void connection.abrirColheita(encostado.id)}>
            Colher
          </button>
        )
      )}
      <div role="status" className="lb-colheita-dela__recados">
        {recado !== null && <p key={recado.n}>{'recusa' in recado.recado ? textoDaRecusa(recado.recado.recusa) : fraseDoQueLevou(recado.recado.levou, recado.recado.sobrou)}</p>}
      </div>
    </div>
  )
}

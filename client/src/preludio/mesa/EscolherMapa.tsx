import { useEffect, useMemo, useState } from 'react'
import { Dialogo } from '../../components/grimorio/Dialogo'
import { lerIndiceDasPastas } from '../../lib/pastasDeMapas'
import { compararTitulos } from '../../lib/preparo/enciclopedia'
import type { LigaCena } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { useCatalogoDaMesa, type MapaNoCatalogo } from './catalogo'
import { useMesaAgora } from './mesaAgora'
import type { PedidoDeMapa } from './perguntas'
import './escolherMapa.css'

/**
 * "QUAL MAPA?" (24/12/2026): o mapa que falta para o clique acontecer, num
 * clique só. Vêm antes os que a sessão já usa, o que está (ou esteve) aberto e
 * os da pasta da campanha. O mapa abre na cena que a sessão liga a ele, ou na
 * primeira. O que não abre fica na lista, parado, com o motivo.
 */

/** A pasta de cada mapa, com o nome dela; vazio enquanto lê. */
function usePastaDeCadaMapa(): ReadonlyMap<string, { readonly id: string; readonly nome: string }> {
  const [pastas, setPastas] = useState<ReadonlyMap<string, { readonly id: string; readonly nome: string }>>(() => new Map())
  useEffect(() => {
    let vivo = true
    void lerIndiceDasPastas().then(({ indice }) => {
      if (!vivo) return
      const nomes = new Map(indice.pastas.map((pasta) => [pasta.id, pasta.nome]))
      setPastas(new Map(indice.mapas.map(({ chave, pastaId }) => [chave, { id: pastaId, nome: nomes.get(pastaId) ?? '' }])))
    })
    return () => {
      vivo = false
    }
  }, [])
  return pastas
}

/** A cena em que o mapa abre: a que a sessão liga a ele, senão a primeira dele. */
function cenaDeEntrada(mapa: MapaNoCatalogo, daSessao: readonly LigaCena[]): LigaCena {
  const ligada = daSessao.find((cena) => cena.chave === mapa.chave)
  if (ligada !== undefined) return ligada
  const primeira = mapa.cenas === null ? undefined : (mapa.cenas.find((cena) => cena.raiz) ?? mapa.cenas[0])
  return { chave: mapa.chave, sceneId: primeira?.id ?? '' }
}

export function EscolherMapa({ pedido, aoEscolher, aoFechar }: { pedido: PedidoDeMapa; aoEscolher: (alvo: LigaCena) => void; aoFechar: () => void }) {
  const mapas = useCatalogoDaMesa((estado) => estado.mapas)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const sessoesDosMapas = usePreludio((estado) => estado.sessoesDosMapas)
  const pastas = usePastaDeCadaMapa()
  const mesa = useMesaAgora()

  // Um mapa novo pode ter nascido no editor desde a última leitura.
  useEffect(() => {
    useCatalogoDaMesa.setState({ mapas: null })
    useCatalogoDaMesa.getState().lerMapas()
  }, [])

  const sessao = pedido.sessaoId === null ? undefined : verbetes.get(pedido.sessaoId)
  const pastaDaCampanha = campanhas.find((campanha) => sessao?.campanhas.includes(campanha.id) === true && campanha.pastaId !== undefined)?.pastaId
  const naMesa = mesa.t === 'aberto' || mesa.t === 'ultimo' ? mesa.cena.alvo.chave : null
  const cenas = useMemo(() => sessao?.liga?.cenas ?? [], [sessao])

  const lista = useMemo(() => {
    if (mapas?.t !== 'lido') return []
    const ligados = new Set(cenas.map((cena) => cena.chave))
    const peso = ({ chave, abriu }: MapaNoCatalogo) =>
      !abriu ? 4 : ligados.has(chave) ? 0 : chave === naMesa ? 1 : pastaDaCampanha !== undefined && pastas.get(chave)?.id === pastaDaCampanha ? 2 : 3
    return [...mapas.valor.values()]
      .sort((a, b) => peso(a) - peso(b) || compararTitulos(a.nome, b.nome))
      .map((mapa) => {
        const daMapa = sessoesDosMapas.get(mapa.chave)
        const outra = daMapa === undefined || daMapa === sessao?.id ? undefined : verbetes.get(daMapa)
        const pasta = pastas.get(mapa.chave)?.nome ?? ''
        const notas = mapa.abriu
          ? [
              ligados.has(mapa.chave) ? 'Desta sessão' : '',
              mapa.chave !== naMesa ? '' : mesa.t === 'aberto' ? 'Aberto agora' : 'O último aberto',
              pasta === '' ? '' : `Na pasta ${pasta}`,
              outra === undefined ? '' : `Hoje abre com ${outra.titulo || 'uma sessão sem nome'}`,
            ].filter((nota) => nota !== '')
          : ['O arquivo deste mapa está danificado e não abre']
        return { mapa, notas }
      })
  }, [mapas, cenas, naMesa, mesa.t, pastaDaCampanha, pastas, sessoesDosMapas, sessao?.id, verbetes])

  return (
    <Dialogo aberto pequeno titulo={pedido.titulo} descricao={pedido.descricao} onFechar={aoFechar}>
      {mapas === null || mapas.t === 'lendo' ? (
        <p className="pr-quieto" role="status">
          Lendo os mapas…
        </p>
      ) : mapas.t === 'falhou' ? (
        <p className="pr-aviso" role="alert">
          Não deu para ler os mapas: {mapas.motivo}
        </p>
      ) : lista.length === 0 ? (
        <p className="pr-quieto">Nenhum mapa salvo ainda. Crie o primeiro em Novo mapa, no menu do Labirinto.</p>
      ) : (
        <ul className="pr-escolha pr-qual-mapa" aria-label="Mapas" data-gr-foco>
          {lista.map(({ mapa, notas }) => (
            <li key={mapa.chave}>
              <button type="button" className="pr-escolha__item pr-qual-mapa__item" disabled={!mapa.abriu} onClick={() => aoEscolher(cenaDeEntrada(mapa, cenas))}>
                <span className="pr-qual-mapa__nome">{mapa.nome || 'Mapa sem nome'}</span>
                {notas.length > 0 && <span className="pr-escolha__detalhe">{notas.join(' · ')}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialogo>
  )
}

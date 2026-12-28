import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dialogo } from '../../components/grimorio/Dialogo'
import { lerIndiceDasPastas } from '../../lib/pastasDeMapas'
import { compararTitulos } from '../../lib/preparo/enciclopedia'
import { donoDaCena, mesmaMoldura, type QualMoldura } from '../../lib/preparo/mapaDaMoldura'
import { sessaoGuardada } from '../../lib/preparo/sessaoDoMapa'
import type { LigaCena } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { nomesDaMoldura, useQuadros } from '../quadro/estadoDosQuadros'
import { CenaParaAMoldura } from './CenaParaAMoldura'
import { cenaUnica, raizDoMapa, useCatalogoDaMesa, type MapaNoCatalogo } from './catalogo'
import { useMesaAgora } from './mesaAgora'
import type { PedidoDeMapa } from './perguntas'
import './escolherMapa.css'

/**
 * "QUAL MAPA?" (24/12/2026): o mapa que falta para o clique acontecer, num
 * clique só. Vêm antes os que a sessão já usa, o que está (ou esteve) aberto e
 * os da pasta da campanha. O mapa abre na cena que a sessão liga a ele, ou na
 * primeira. O que não abre fica na lista, parado, com o motivo. Para uma moldura
 * do quadro, a linha diz de quem o mapa já é, e a cena é escolhida em seguida.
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

/** "Da moldura Porto": as outras molduras que já usam este mapa. `daMoldura` = para quem é a escolha; sem ela, nada a dizer. */
function useMoldurasDoMapa(daMoldura: QualMoldura | undefined): (chave: string) => string {
  const registros = usePreludio((estado) => estado.mapasDasMolduras)
  const quadros = useQuadros((estado) => estado.lista)
  return useCallback(
    (chave) => {
      if (daMoldura === undefined) return ''
      const nomes = registros.filter((um) => um.chave === chave && !mesmaMoldura(um, daMoldura)).map((um) => nomesDaMoldura(quadros, um).moldura)
      return nomes.length === 0 ? '' : nomes.length === 1 ? `Da moldura ${nomes[0]}` : `Das molduras ${nomes.join(', ')}`
    },
    [daMoldura, registros, quadros],
  )
}

export function EscolherMapa({ pedido, aoEscolher, aoFechar }: { pedido: PedidoDeMapa; aoEscolher: (alvo: LigaCena) => void; aoFechar: () => void }) {
  const mapas = useCatalogoDaMesa((estado) => estado.mapas)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const sessoesDosMapas = usePreludio((estado) => estado.sessoesDosMapas)
  const sessoesDasCenas = usePreludio((estado) => estado.sessoesDasCenas)
  const pastas = usePastaDeCadaMapa()
  const mesa = useMesaAgora()
  const moldurasDo = useMoldurasDoMapa(pedido.daMoldura)
  /** O mapa escolhido para a moldura, à espera da cena. */
  const [paraCena, setParaCena] = useState<MapaNoCatalogo | null>(null)
  const listaDeMapas = useRef<HTMLUListElement>(null)
  const voltando = useRef(false)
  // De volta das cenas, o botão clicado sumiu: o foco vai para a lista, e não para a página de trás.
  useEffect(() => {
    if (paraCena !== null || !voltando.current) return
    voltando.current = false
    listaDeMapas.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }, [paraCena])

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
        const guardada = sessaoGuardada({ sessoesDosMapas, sessoesDasCenas }, { chave: mapa.chave, cena: cenaDeEntrada(mapa, cenas).sceneId, raiz: raizDoMapa(mapa) })
        const outra = guardada === null || guardada === sessao?.id ? undefined : verbetes.get(guardada)
        const pasta = pastas.get(mapa.chave)?.nome ?? ''
        const notas = mapa.abriu
          ? [
              moldurasDo(mapa.chave),
              ligados.has(mapa.chave) ? 'Desta sessão' : '',
              mapa.chave !== naMesa ? '' : mesa.t === 'aberto' ? 'Aberto agora' : 'O último aberto',
              pasta === '' ? '' : `Na pasta ${pasta}`,
              outra === undefined ? '' : `Hoje abre com ${outra.titulo || 'uma sessão sem nome'}`,
            ].filter((nota) => nota !== '')
          : ['O arquivo deste mapa está danificado e não abre']
        return { mapa, notas }
      })
  }, [mapas, cenas, naMesa, mesa.t, pastaDaCampanha, pastas, sessoesDosMapas, sessoesDasCenas, sessao?.id, verbetes, moldurasDo])

  const escolher = (mapa: MapaNoCatalogo) => {
    const { daMoldura } = pedido
    if (daMoldura === undefined) return aoEscolher(cenaDeEntrada(mapa, cenas))
    const unica = cenaUnica(mapa)
    const livre = unica !== null && donoDaCena(usePreludio.getState().mapasDasMolduras, unica.chave, unica.sceneId, raizDoMapa(mapa), daMoldura) === undefined
    if (livre) aoEscolher(unica)
    else setParaCena(mapa)
  }

  if (paraCena !== null && pedido.daMoldura !== undefined) {
    return (
      <Dialogo aberto pequeno titulo={paraCena.nome || 'Mapa sem nome'} descricao={cenaUnica(paraCena) === null ? 'Escolha a cena desta moldura.' : undefined} onFechar={aoFechar}>
        <CenaParaAMoldura
          mapa={paraCena}
          daMoldura={pedido.daMoldura}
          aoEscolher={aoEscolher}
          aoVoltar={() => {
            voltando.current = true
            setParaCena(null)
          }}
        />
      </Dialogo>
    )
  }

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
        <ul ref={listaDeMapas} className="pr-escolha pr-qual-mapa" aria-label="Mapas" data-gr-foco>
          {lista.map(({ mapa, notas }) => (
            <li key={mapa.chave}>
              <button type="button" className="pr-escolha__item pr-qual-mapa__item" disabled={!mapa.abriu} onClick={() => escolher(mapa)}>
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

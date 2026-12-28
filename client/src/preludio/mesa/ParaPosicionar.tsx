import { useEffect, useId, useMemo, useState } from 'react'
import { ROTULO_DO_TIPO } from '../../lib/preparo/enciclopedia'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { estaPosto, jaNoMapa, mapaDaMolduraNaCena, molduraNoQuadro } from '../../lib/preparo/mapaDaMoldura'
import { lerQuadro } from '../../lib/preparo/quadros'
import type { Verbete } from '../../lib/preparo/tipos'
import { soONome } from '../../regras/reveladoNoPino'
import { personagensAtivos, sceneMaps, useAdventureStore } from '../../stores/adventureStore'
import { ehDoVerbete, terminarColocacao, useColocacaoDoPreludio } from '../../stores/colocacaoDoPreludio'
import { useMapStore } from '../../stores/mapStore'
import { usePreludioNaMesa } from '../../stores/preludioNaMesaStore'
import { useToastStore } from '../../stores/toastStore'
import { mudarListaDaMoldura } from '../estado/mapasDasMolduras'
import { usePreludio } from '../estado/preludio'
import { porVerbeteNaMesa } from '../janela/porNaMesa'
import { COMO_DO_TIPO, type ComoVaiAoMapa } from '../janela/protocolo'
import { useOndeNaMemoria } from './catalogo'
import { ligarReveladoNaMesa } from './reveladoNaMesa'
import './paraPosicionar.css'

/**
 * A LISTA "PARA POSICIONAR" (24/12/2026, plano P6): o que veio da moldura com
 * este mapa e ainda não está nele. A moldura ligada a uma cena só mostra a lista
 * nela; "já está nele" conta todas as cenas. Nada se põe sozinho: "Pôr" deixa a coisa na
 * mão do mestre, e o clique dele diz onde, pelo mesmo caminho do "Pôr no mapa"
 * do Prelúdio. O oculto entra sem nome para os jogadores, sem perguntar.
 *
 * O que já foi posto sai da lista porque ESTÁ no mapa (`jaNoMapa`), e não por
 * uma marca: o Ctrl+Z, ou fechar sem salvar, o traz de volta. O boneco que o mestre
 * já tinha no mapa, sem elo com verbete, conta pelo nome.
 */

/** Longe dos números do fio (`fioDaJanela.ts`): o fim de um "Pôr" daqui não pode responder a um pedido da janela do Prelúdio. */
let pedidos = 1_000_000_000

/** Como o oculto entra, por jeito de ir ao mapa. */
const COMO_ENTRA_OCULTO: Readonly<Record<ComoVaiAoMapa, string>> = {
  token: 'Entra sem nome para os jogadores',
  item: 'Entra como item desconhecido',
  lugar: 'Os jogadores só leem depois que você revelar',
}

interface LinhaDaLista {
  readonly id: string
  /** `null` = o verbete foi apagado: só dá para tirar da lista. */
  readonly verbete: Verbete | null
  readonly como: ComoVaiAoMapa | undefined
}

/** A moldura de onde o mapa veio ainda está no quadro? Só diz; a lista continua valendo. */
function useMolduraApagada(quadroId: string | undefined, molduraId: string | undefined): boolean {
  const [apagada, setApagada] = useState(false)
  useEffect(() => {
    if (quadroId === undefined || molduraId === undefined) return
    let vivo = true
    void lerQuadro(quadroId).then((lido) => {
      if (!vivo) return
      const quadro = lido.estado === 'ok' || lido.estado === 'somenteLeitura' ? lido.valor : null
      setApagada(lido.estado === 'novo' || (quadro !== null && !molduraNoQuadro(quadro, molduraId)))
    })
    return () => {
      vivo = false
    }
  }, [quadroId, molduraId])
  return apagada
}

export function ParaPosicionar({ chave }: { chave: string }) {
  const onde = useOndeNaMemoria()
  const registro = usePreludio((estado) => (onde?.chave === chave ? mapaDaMolduraNaCena(estado.mapasDasMolduras, onde) : undefined))
  const verbetes = usePreludio((estado) => estado.verbetes)
  const mesa = usePreludioNaMesa((estado) => estado.mesa)
  const pendente = useColocacaoDoPreludio((estado) => estado.pendente)
  const map = useMapStore((estado) => estado.map)
  const aventura = useAdventureStore((estado) => estado.adventure)
  const cache = useAdventureStore((estado) => estado.cache)
  const pasta = useAdventureStore((estado) => estado.pasta)
  const [aberta, setAberta] = useState(true)
  /** O "Pôr" que está sendo preparado: a ficha, o item ou a imagem vêm do disco. */
  const [preparando, setPreparando] = useState<string | null>(null)
  const titulo = useId()
  const corpo = useId()

  useEffect(() => {
    if (usePreludio.getState().carga.t === 'fechada') void usePreludio.getState().carregar()
    else void usePreludio.getState().relerDoDisco({ o: 'indice' })
    ligarReveladoNaMesa()
  }, [])

  const { tokens, pins, props } = map
  // As lojas entram na conta como dependência: o mapa inteiro muda a cada passo do mestre, e só isto diz o que já foi posto.
  const posto = useMemo(() => {
    const estado = useAdventureStore.getState()
    return jaNoMapa(sceneMaps(estado, useMapStore.getState().map).values(), personagensAtivos(estado))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens, pins, props, aventura, cache, pasta])

  const linhas = useMemo(() => {
    const lista: LinhaDaLista[] = []
    for (const id of registro?.itens ?? []) {
      const verbete = verbetes.get(id)
      if (verbete === undefined || estaNaLixeira(verbete)) lista.push({ id, verbete: null, como: undefined })
      else if (!estaPosto(verbete, posto)) lista.push({ id, verbete, como: COMO_DO_TIPO[verbete.tipo] })
    }
    return lista
  }, [registro, verbetes, posto])
  /** A ficha de jogador entra com o nome de quem joga, mesmo com o verbete oculto. */
  const deJogador = useMemo(
    () => new Set(personagensAtivos(useAdventureStore.getState()).filter((um) => um.tipo === 'jogador').map((um) => um.id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [aventura, pasta],
  )
  const molduraApagada = useMolduraApagada(registro?.quadroId, registro?.molduraId)

  if (registro === undefined || linhas.length === 0) return null

  /** O item e o token já levam o verbete na mão; o "!" do lugar, a fonte. */
  const naMao = pendente === null || !ehDoVerbete(pendente) ? null : pendente.coisa.o === 'item' ? (pendente.coisa.item.doVerbete?.verbeteId ?? null) : pendente.coisa.o === 'token' ? (pendente.coisa.verbeteId ?? null) : (pendente.coisa.fonte?.verbeteId ?? null)

  const por = async (verbete: Verbete, como: ComoVaiAoMapa) => {
    if (preparando !== null) return
    terminarColocacao('cancelado')
    setPreparando(verbete.id)
    pedidos += 1
    // A ficha da pasta deste mapa vem antes: é dela que o token lê a vida e as técnicas.
    const fichas = verbete.liga?.fichas ?? []
    const ficha = fichas.find((uma) => uma.pastaId === pasta?.pastaId) ?? fichas[0] ?? null
    const motivo = await porVerbeteNaMesa(pedidos, { verbeteId: verbete.id, formaId: verbete.formaAtivaId }, como, ficha)
    setPreparando(null)
    if (motivo !== null) useToastStore.getState().push('error', motivo)
  }

  const tirar = async (id: string) => {
    const motivo = await mudarListaDaMoldura(registro, { tirar: id })
    if (motivo !== null) useToastStore.getState().push('error', motivo)
  }

  return (
    <section className="lb-panel lb-posicionar" aria-labelledby={titulo}>
      <h2 className="lb-posicionar__cabeca">
        <button type="button" className="lb-posicionar__abrir" aria-expanded={aberta} aria-controls={corpo} onClick={() => setAberta(!aberta)}>
          <span id={titulo}>Para posicionar</span>
          <span className="lb-posicionar__conta">{linhas.length}</span>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" />
          </svg>
        </button>
      </h2>
      {aberta && (
        <div id={corpo} className="lb-posicionar__corpo">
          <p className="lb-posicionar__nota">
            {molduraApagada ? `Veio da moldura ${registro.moldura}, que não está mais no quadro.` : `Veio da moldura ${registro.moldura}.`} Clique em Pôr e depois no lugar do mapa.
          </p>
          <ul className="lb-posicionar__lista">
            {linhas.map(({ id, verbete, como }) => {
              const nome = verbete === null ? 'Verbete apagado' : verbete.titulo || 'Sem nome'
              const oculto = verbete !== null && como !== undefined && mesa?.quemLe(soONome(id)) !== 'todos' && !(verbete.liga?.fichas ?? []).some((ficha) => deJogador.has(ficha.personagemId))
              return (
                <li key={id} className="lb-posicionar__linha" data-na-mao={naMao === id ? 'sim' : undefined}>
                  <span className="lb-posicionar__nome">
                    {nome}
                    <small>
                      {verbete === null || como === undefined ? 'Não está mais no Prelúdio' : naMao === id ? 'Clique no mapa onde ele fica' : oculto ? `${ROTULO_DO_TIPO[verbete.tipo].um}. ${COMO_ENTRA_OCULTO[como]}` : ROTULO_DO_TIPO[verbete.tipo].um}
                    </small>
                  </span>
                  {verbete !== null && como !== undefined && (
                    <button type="button" className="gr-bt gr-bt--p gr-bt--latao" aria-label={`Pôr ${nome} no mapa`} disabled={preparando !== null || naMao === id} aria-busy={preparando === id} onClick={() => void por(verbete, como)}>
                      Pôr
                    </button>
                  )}
                  <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" aria-label={`Tirar ${nome} da lista`} title="Tirar da lista (o cartão fica no quadro)" onClick={() => void tirar(id)}>
                    ×
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}

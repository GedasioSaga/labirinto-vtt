import { useMemo, useState } from 'react'
import { formaDe, ROTULO_DO_TIPO } from '../../lib/preparo/enciclopedia'
import { comCaixaMudada } from '../../lib/preparo/fluxo'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import type { AlvoNaMesa } from '../../lib/preparo/sessoes'
import type { CaixaDoFluxo, Fluxo, LigaCena, Verbete } from '../../lib/preparo/tipos'
import { Retrato } from '../enciclopedia/Imagens'
import { lugarDoVerbete } from '../enciclopedia/ListaDeVerbetes'
import { retratoDe } from '../enciclopedia/pastas/CartaoDoVerbete'
import { TrazerDaLixeira } from '../enciclopedia/TrazerDaLixeira'
import { usePreludio } from '../estado/preludio'
import { oVerbeteVaiAoMapa, PorOVerbeteNoMapa } from '../janela/PorOVerbeteNoMapa'
import { EscolherVerbete } from '../ligacoes/EscolherVerbete'
import { useEstadoDoLink } from '../mesa/catalogo'
import { EscolherNaMesa } from '../mesa/EscolherNaMesa'
import { ligarCena } from '../mesa/jogarNaMesa'
import { mesmaCena, useMesaAgora } from '../mesa/mesaAgora'
import { abrirNaMesaPeloPreludio } from '../mesa/ponte'
import { useCampanhaDaRevelacao } from '../revelar/Revelar'
import { RevelarDaMencao } from '../sessoes/RevelarHoje'

/**
 * O QUE A CAIXA LIGA: o mapa da cena, quem está no encontro e onde ele se joga,
 * e o verbete que a pista revela. A caixa guarda só o endereço: o mapa, a ficha
 * e o Revelar são os que já existem, abertos daqui.
 */

type Mudar = (fazer: (fluxo: Fluxo) => Fluxo) => void

interface LigacoesDaCaixaProps {
  sessao: Verbete
  caixa: CaixaDoFluxo
  editavel: boolean
  mudar: Mudar
}

export function LigacoesDaCaixa(props: LigacoesDaCaixaProps) {
  const { caixa } = props
  if (caixa.tipo === 'cena') return <MapaDaCaixa {...props} titulo="Mapa" />
  if (caixa.tipo === 'pista') return <OQueRevela {...props} />
  if (caixa.tipo !== 'encontro') return null
  return (
    <>
      <QuemEsta {...props} />
      <MapaDaCaixa {...props} titulo="Onde acontece" />
    </>
  )
}

// ─── O mapa ──────────────────────────────────────────────────────────────────

function MapaDaCaixa({ sessao, caixa, editavel, mudar, titulo }: LigacoesDaCaixaProps & { titulo: string }) {
  const mesa = useMesaAgora()
  const [escolhendo, setEscolhendo] = useState(false)
  const aberto = mesa.t === 'aberto' || mesa.t === 'ultimo' ? mesa.cena : null
  const ligar = (cena: LigaCena) => {
    mudar((atual) => comCaixaMudada(atual, caixa.id, { cena }))
    // O mapa entra também em "Mapas desta sessão": é de lá que o Jogar abre.
    ligarCena(sessao.id, cena)
  }
  return (
    <section className="fx-bloco" aria-labelledby="fx-mapa">
      <h3 id="fx-mapa" className="pr-trilho__titulo">
        {titulo}
      </h3>
      {caixa.cena !== undefined ? (
        <MapaLigado cena={caixa.cena} aberto={mesa.t === 'aberto' && mesmaCena(caixa.cena, mesa.cena.alvo)} editavel={editavel} aoTrocar={() => setEscolhendo(true)} aoTirar={() => mudar((atual) => comCaixaMudada(atual, caixa.id, { cena: undefined }))} />
      ) : (
        <>
          <p className="pr-quieto">{editavel ? 'Ligue um mapa, e daqui ele abre na mesa com um clique.' : 'Nenhum mapa ligado.'}</p>
          {editavel && (
            <div className="fx-acoes">
              {aberto !== null && (
                <button type="button" className="gr-bt gr-bt--p gr-bt--latao" onClick={() => ligar(aberto.alvo)}>
                  Usar {aberto.nome}
                </button>
              )}
              <button type="button" className={`gr-bt gr-bt--p ${aberto === null ? 'gr-bt--latao' : 'gr-bt--fantasma'}`} onClick={() => setEscolhendo(true)}>
                Escolher mapa…
              </button>
            </div>
          )}
        </>
      )}
      {escolhendo && (
        <EscolherNaMesa
          soCena
          aoFechar={() => setEscolhendo(false)}
          aoEscolher={(alvo) => {
            setEscolhendo(false)
            if (alvo.tipo === 'cena') ligar({ chave: alvo.chave, sceneId: alvo.sceneId, ...(alvo.pinoId === undefined ? {} : { pinoId: alvo.pinoId }) })
          }}
        />
      )}
    </section>
  )
}

interface MapaLigadoProps {
  cena: LigaCena
  aberto: boolean
  editavel: boolean
  aoTrocar: () => void
  aoTirar: () => void
}

function MapaLigado({ cena, aberto, editavel, aoTrocar, aoTirar }: MapaLigadoProps) {
  const alvo: AlvoNaMesa = { tipo: 'cena', ...cena }
  const link = useEstadoDoLink(alvo)
  const nome = link.t === 'ok' ? link.nome : link.t === 'lendo' ? 'Lendo o mapa…' : 'Mapa que não existe mais'
  const onde = link.t === 'ok' ? link.onde : link.t === 'quebrado' ? link.aviso : ''
  return (
    <>
      <p className="fx-ligado">
        {nome}
        {onde !== '' && onde !== nome && <small>{onde}</small>}
        {aberto && <small>Aberto na mesa agora</small>}
      </p>
      <div className="fx-acoes">
        <button type="button" className="gr-bt gr-bt--p gr-bt--primario" disabled={link.t === 'quebrado'} onClick={() => void abrirNaMesaPeloPreludio(cena)}>
          {aberto ? 'Ir ao mapa' : 'Abrir na mesa'}
        </button>
        {editavel && (
          <>
            <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoTrocar}>
              Trocar
            </button>
            <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoTirar}>
              Tirar
            </button>
          </>
        )}
      </div>
    </>
  )
}

// ─── Quem está no encontro ───────────────────────────────────────────────────

function QuemEsta({ caixa, editavel, mudar }: LigacoesDaCaixaProps) {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const [escolhendo, setEscolhendo] = useState(false)
  const ids = caixa.verbetes ?? []
  const fora = useMemo(() => new Set(caixa.verbetes ?? []), [caixa.verbetes])
  const mudarIds = (novos: string[]) => mudar((atual) => comCaixaMudada(atual, caixa.id, { verbetes: novos }))
  return (
    <section className="fx-bloco" aria-labelledby="fx-quem">
      <h3 id="fx-quem" className="pr-trilho__titulo">
        Quem está nele
      </h3>
      {ids.length === 0 && <p className="pr-quieto">Ninguém ainda. Quem você puser vai daqui para o mapa, com a ficha que já tem.</p>}
      {ids.length > 0 && (
        <ul className="fx-pessoas">
          {ids.map((id) => {
            const verbete = verbetes.get(id)
            const forma = verbete === undefined ? undefined : formaDe(verbete, null)
            const nome = verbete === undefined ? 'Verbete que não existe mais' : verbete.titulo || 'Sem nome'
            return (
              <li key={id}>
                <div className="fx-pessoas__uma">
                  <Retrato nome={nome} midia={verbete === undefined ? undefined : retratoDe(verbete)} tamanho="p" />
                  <span>{nome}</span>
                  {editavel && (
                    <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label={`Tirar ${nome} do encontro`} title="Tirar do encontro" onClick={() => mudarIds(ids.filter((outro) => outro !== id))}>
                      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                        <path d="M6 6l8 8M14 6l-8 8" />
                      </svg>
                    </button>
                  )}
                </div>
                {verbete !== undefined && estaNaLixeira(verbete) && (
                  <div className="fx-pessoas__na-lixeira">
                    <p className="pr-quieto">Está na Lixeira.</p>
                    <TrazerDaLixeira id={id} nome={nome} />
                  </div>
                )}
                {verbete !== undefined && !estaNaLixeira(verbete) && forma !== undefined && oVerbeteVaiAoMapa(verbete) && (
                  <details className="fx-por-no-mapa">
                    <summary>Pôr no mapa</summary>
                    <PorOVerbeteNoMapa verbete={verbete} forma={forma} />
                  </details>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {editavel && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--latao" onClick={() => setEscolhendo(true)}>
          + Alguém
        </button>
      )}
      <EscolherVerbete
        aberto={escolhendo}
        titulo="Quem está neste encontro?"
        descricao="Personagens, facções e itens do Prelúdio. Dá para pôr mais de um."
        fora={fora}
        aoFechar={() => setEscolhendo(false)}
        aoEscolher={(verbete) => {
          setEscolhendo(false)
          mudarIds([...ids, verbete.id])
        }}
      />
    </section>
  )
}

// ─── O que a pista revela ────────────────────────────────────────────────────

const NINGUEM: ReadonlySet<string> = new Set()

function OQueRevela({ sessao, caixa, editavel, mudar }: LigacoesDaCaixaProps) {
  const id = caixa.verbetes?.[0]
  const verbete = usePreludio((estado) => (id === undefined ? undefined : estado.verbetes.get(id)))
  const { campanhaId } = useCampanhaDaRevelacao(sessao)
  const [escolhendo, setEscolhendo] = useState(false)
  const porVerbete = (verbetes: string[]) => mudar((atual) => comCaixaMudada(atual, caixa.id, { verbetes }))
  const abrir = (qual: Verbete) => {
    const { ir, verbetes } = usePreludio.getState()
    ir(lugarDoVerbete(qual, verbetes))
  }
  return (
    <section className="fx-bloco" aria-labelledby="fx-revela">
      <h3 id="fx-revela" className="pr-trilho__titulo">
        O que ela revela
      </h3>
      {id === undefined ? (
        <p className="pr-quieto">{editavel ? 'Ligue um verbete, e daqui você o revela aos jogadores.' : 'Nenhum verbete ligado.'}</p>
      ) : (
        <RevelarDaMencao sessao={sessao} verbeteId={id} campanhaId={campanhaId} />
      )}
      <div className="fx-acoes">
        {verbete !== undefined && (
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={() => abrir(verbete)}>
            Abrir {ROTULO_DO_TIPO[verbete.tipo].um.toLowerCase()}
          </button>
        )}
        {editavel && (
          <button type="button" className={`gr-bt gr-bt--p ${id === undefined ? 'gr-bt--latao' : 'gr-bt--fantasma'}`} onClick={() => setEscolhendo(true)}>
            {id === undefined ? 'Escolher verbete…' : 'Trocar'}
          </button>
        )}
        {editavel && id !== undefined && (
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={() => porVerbete([])}>
            Tirar
          </button>
        )}
      </div>
      <EscolherVerbete
        aberto={escolhendo}
        titulo="O que esta pista revela?"
        descricao="O verbete continua escondido até você apertar Revelar."
        fora={NINGUEM}
        aoFechar={() => setEscolhendo(false)}
        aoEscolher={(escolhido) => {
          setEscolhendo(false)
          porVerbete([escolhido.id])
        }}
      />
    </section>
  )
}

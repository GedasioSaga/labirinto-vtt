import { memo, useEffect, useId, useMemo, useState } from 'react'
import { TituloDaPagina } from '../../components/livro/FolhaDoLivro'
import { formaDe } from '../../lib/preparo/enciclopedia'
import { fluxoDaSessao } from '../../lib/preparo/fluxo'
import type { OndeNoMapa } from '../../lib/preparo/mapaDaMoldura'
import { comAsMarcadas, sessaoDoMapa } from '../../lib/preparo/sessaoDoMapa'
import { paginasDaSessao, sessoesEmOrdem, type AlvoNaMesa } from '../../lib/preparo/sessoes'
import type { Campanha, LigaCena, Verbete } from '../../lib/preparo/tipos'
import type { AbrirNaMesa } from '../mesa/ponte'
import { useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useToastStore } from '../../stores/toastStore'
import { usePreludio } from '../estado/preludio'
import { CaminhoDoGrupo } from '../fluxo/CaminhoDoGrupo'
import { abrirOPreludio, type FocoNoPreludio } from '../janela/portaDaJanela'
import { abrirFichaNaCena } from '../mesa/irParaAMesa'
import { useCatalogoDaMesa, useEstadoDoLink, useOndeNaMemoria } from '../mesa/catalogo'
import { useRaizDaMidia } from '../midia'
import { useCampanhaDaRevelacao } from '../revelar/Revelar'
import { OQueAconteceu } from '../sessoes/OQueAconteceu'
import { RevelarDaMencao, RevelarHoje } from '../sessoes/RevelarHoje'
import { EscolhaDaSessaoDoMapa } from './EscolhaDaSessaoDoMapa'
import { MoldurasDaSessao } from './MoldurasDaSessao'
import { temTexto, TextoDoRoteiro, type ContextoDoRoteiro } from './TextoDoRoteiro'
import '../preludio.css'
import '../sessoes/sessoes.css'
import './roteiro.css'

/**
 * A PÁGINA ROTEIRO (F4), no Livro do mestre do editor de mapas: a sessão que o
 * mestre escolheu para o mapa aberto (guardada com ele, 24/12), senão a em jogo,
 * senão a mais recente da campanha (a pasta do mapa é a campanha), só para
 * leitura. Em cima, o "Revelar hoje" (Mostrar e Ocultar valem na hora, como no
 * Prelúdio) e "O que aconteceu", a mesma lista da folha da sessão; embaixo, o
 * roteiro com os links: cena e pino levam ao lugar,
 * ficha seleciona o boneco na cena, verbete citado abre o Revelar dele. Depois
 * dele, ou no lugar dele quando nada foi escrito, as molduras do quadro da sessão
 * com os cartões (`MoldurasDaSessao`). Mudar o roteiro é no Prelúdio.
 */

const SUB = 'O roteiro muda no Prelúdio, em Sessões. Daqui você revela e anota.'

interface PaginaRoteiroProps {
  aoAbrirNaMesa: AbrirNaMesa
}

function avisar(texto: string): void {
  useToastStore.getState().push('error', texto)
}

/**
 * ABRIR O PRELÚDIO já na sessão, com o quadro dela, o mapa mental do mestre: em
 * janela própria (P1), ou ao lado do mapa, se foi ali que o mestre o usou por
 * último (P7). Sem sessão, abre onde ele estiver.
 */
function AbrirOPreludio({ foco, aoAbrirNaMesa }: { foco: FocoNoPreludio | null; aoAbrirNaMesa: AbrirNaMesa }) {
  return (
    <button
      type="button"
      className="gr-bt gr-bt--latao gr-bt--p pr-roteiro__abrir"
      title={foco === null ? 'Abre o Prelúdio' : 'Abre esta sessão no Prelúdio, com o quadro dela'}
      onClick={() => abrirOPreludio(foco, { abrirNaMesa: aoAbrirNaMesa, avisar })}
    >
      Abrir o Prelúdio
    </button>
  )
}

/** As cenas que a sessão usa: o clique troca de cena. Só leitura; ligar e tirar é no Prelúdio. */
function CenasNoLivro({ cenas, aoAbrirNaMesa }: { cenas: readonly LigaCena[]; aoAbrirNaMesa: AbrirNaMesa }) {
  const titulo = useId()
  return (
    <section className="pr-roteiro__bloco" aria-labelledby={titulo}>
      <h3 id={titulo} className="pr-trilho__titulo">
        Cenas desta sessão
      </h3>
      <ol className="pr-cenas-da-sessao__lista">
        {cenas.map((cena, indice) => (
          <CenaNoLivro key={`${cena.chave}\n${cena.sceneId}\n${cena.pinoId ?? ''}\n${indice}`} cena={cena} aoAbrirNaMesa={aoAbrirNaMesa} />
        ))}
      </ol>
    </section>
  )
}

function CenaNoLivro({ cena, aoAbrirNaMesa }: { cena: LigaCena; aoAbrirNaMesa: AbrirNaMesa }) {
  const link = useEstadoDoLink({ tipo: 'cena', ...cena })
  const nome = link.t === 'ok' ? link.nome : link.t === 'lendo' ? 'Lendo a cena…' : 'Cena que não existe mais'
  const onde = link.t === 'ok' ? link.onde : link.t === 'quebrado' ? link.aviso : ''
  return (
    <li className="pr-cenas-da-sessao__item">
      <span className="pr-cenas-da-sessao__nome">
        {nome}
        {onde !== '' && onde !== nome && <small>{onde}</small>}
      </span>
      <button type="button" className="gr-bt gr-bt--latao gr-bt--p" aria-label={`Ir a ${nome}`} disabled={link.t !== 'ok'} title={link.t === 'quebrado' ? link.aviso : undefined} onClick={() => void aoAbrirNaMesa(cena)}>
        Ir
      </button>
    </li>
  )
}

/** O fluxo da sessão no jogo: a caixa em que o grupo está e a próxima. Marcar aqui acende o caminho na folha do Prelúdio. */
function FluxoNoLivro({ sessao, campanhaId, aoAbrirNaMesa }: { sessao: Verbete; campanhaId: string | null; aoAbrirNaMesa: AbrirNaMesa }) {
  const titulo = useId()
  return (
    <section className="pr-roteiro__bloco" aria-labelledby={titulo}>
      <div className="fx-no-livro__cabeca">
        <h3 id={titulo} className="pr-trilho__titulo">
          Fluxo
        </h3>
        <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" title="Abre o Prelúdio na folha do fluxo desta sessão" onClick={() => abrirOPreludio({ verbeteId: sessao.id, aba: 'fluxo' }, { abrirNaMesa: aoAbrirNaMesa, avisar })}>
          Ver a folha
        </button>
      </div>
      <CaminhoDoGrupo sessao={sessao} campanhaId={campanhaId} aoAbrirCena={(cena) => void aoAbrirNaMesa(cena)} />
    </section>
  )
}

/** O texto de uma sessão ou página: as seções da forma ativa, com o título de cada uma. */
function SecoesDe({ dono, contexto }: { dono: Verbete; contexto: ContextoDoRoteiro }) {
  const forma = formaDe(dono, null)
  const secoes = (forma?.secoes ?? []).filter((secao) => secao.titulo.trim() !== '' || temTexto(secao.texto))
  return (
    <>
      {secoes.map((secao) => (
        <section key={secao.id} className={secao.segredo ? 'pr-roteiro__secao pr-segredo' : 'pr-roteiro__secao'}>
          {secao.titulo.trim() !== '' && <h4 className="pr-roteiro__secao-nome">{secao.titulo}</h4>}
          <TextoDoRoteiro texto={secao.texto} contexto={contexto} />
        </section>
      ))}
    </>
  )
}

function temRoteiro(dono: Verbete): boolean {
  return (formaDe(dono, null)?.secoes ?? []).some((secao) => temTexto(secao.texto))
}

interface SessaoNoLivroProps {
  sessoes: readonly Verbete[]
  campanhas: readonly Campanha[]
  /** A lista mistura campanhas (o mapa não é da pasta de nenhuma): o nome leva a campanha. */
  comCampanha: boolean
  /** A campanha da pasta do mapa aberto: é nela que o Revelar vale, quando a sessão está nela. */
  campanhaDoMapa: string | null
  /** A sessão marcada com "Jogar esta sessão" no Prelúdio (P2); `null` = nenhuma. */
  emJogo: string | null
  /** O mapa aberto, e a cena que está na tela: a escolha fica guardada com o mapa. `null` = o mapa não tem pasta no disco, e a escolha vale só enquanto está aberto. */
  onde: OndeNoMapa | null
  /** A sessão guardada com este mapa; `null` = nenhuma ainda. */
  gravada: string | null
  /** A página está na tela (o Livro a mantém montada fechada): ao aparecer, o quadro se relê; ao sair, a linha pela metade entra na lista. */
  aVista: boolean
  aoAbrirNaMesa: AbrirNaMesa
}

function SessaoNoLivro({ sessoes, campanhas, comCampanha, campanhaDoMapa, emJogo, onde, gravada, aVista, aoAbrirNaMesa }: SessaoNoLivroProps) {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const raiz = useRaizDaMidia()
  const tituloDoRevelar = useId()
  const tituloDoRoteiro = useId()
  // A que o mestre acabou de escolher aparece na hora; gravada com o mapa, quem manda é o índice.
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const { sessao, porque, sumiu } = sessaoDoMapa({ sessoes, gravada: escolhida ?? gravada, emJogo })
  // Uma campanha só para o "Revelar hoje" e as menções: o Revelar da menção vale onde a lista vale.
  const campanha = useCampanhaDaRevelacao(sessao, campanhaDoMapa)
  const campanhaId = campanha.campanhaId
  const paginas = useMemo(() => (sessao === undefined ? [] : paginasDaSessao(sessao, verbetes)), [sessao, verbetes])
  const podeAnotar = usePreludio((estado) => sessao !== undefined && !estado.travado && !estado.soLeitura.has(sessao.id))
  const contexto = useMemo<ContextoDoRoteiro>(
    () => ({
      raiz,
      tituloDe: (id) => verbetes.get(id)?.titulo,
      aoAbrirLink: (alvo: AlvoNaMesa, nome: string) => {
        if (alvo.tipo === 'ficha') {
          const aviso = abrirFichaNaCena(alvo, nome)
          if (aviso !== null) avisar(aviso)
          return
        }
        void aoAbrirNaMesa(alvo.pinoId === undefined ? { chave: alvo.chave, sceneId: alvo.sceneId } : { chave: alvo.chave, sceneId: alvo.sceneId, pinoId: alvo.pinoId })
      },
      aoAbrirVerbete: (verbeteId) => abrirOPreludio({ verbeteId, aba: null }, { abrirNaMesa: aoAbrirNaMesa, avisar }),
      aoAbrirQuadro: (alvo) => abrirOPreludio(alvo, { abrirNaMesa: aoAbrirNaMesa, avisar }),
      revelarMencao: (verbeteId) => {
        const citado = verbetes.get(verbeteId)
        // Sessão nunca vai ao jogador: a menção a ela abre a sessão no Prelúdio.
        return sessao === undefined || citado === undefined || citado.tipo === 'sessao' ? null : <RevelarDaMencao sessao={sessao} verbeteId={verbeteId} campanhaId={campanhaId} />
      },
    }),
    [raiz, verbetes, aoAbrirNaMesa, sessao, campanhaId],
  )
  if (sessao === undefined) return null
  // Com sessões de várias campanhas na lista, o nome leva a campanha junto ("Sessão 3 (Ilha Velha)").
  const rotuloDe = (uma: Verbete): string => {
    const nome = uma.titulo || 'Sessão sem nome'
    const deQuais = comCampanha ? campanhas.filter((campanha) => uma.campanhas.includes(campanha.id)).map((campanha) => campanha.nome) : []
    return deQuais.length === 0 ? nome : `${nome} (${deQuais.join(', ')})`
  }
  const vazio = !temRoteiro(sessao) && !paginas.some(temRoteiro)

  return (
    <div className="pr-roteiro">
      <EscolhaDaSessaoDoMapa sessoes={sessoes} sessao={sessao} porque={porque} sumiu={sumiu} emJogo={emJogo} chaveDoMapa={onde?.chave ?? null} rotuloDe={rotuloDe} aoEscolher={setEscolhida} />
      <AbrirOPreludio foco={{ verbeteId: sessao.id, aba: 'quadro' }} aoAbrirNaMesa={aoAbrirNaMesa} />

      {fluxoDaSessao(sessao).caixas.length > 0 && <FluxoNoLivro sessao={sessao} campanhaId={campanhaId} aoAbrirNaMesa={aoAbrirNaMesa} />}

      <div className="pr-roteiro__bloco">
        <RevelarHoje key={sessao.id} sessao={sessao} editavel={false} tituloId={tituloDoRevelar} campanha={campanha} />
      </div>
      <div className="pr-roteiro__bloco">
        <OQueAconteceu key={sessao.id} sessao={sessao} editavel={podeAnotar} noLivro aVista={aVista} />
      </div>

      {(sessao.liga?.cenas.length ?? 0) > 0 && <CenasNoLivro cenas={sessao.liga?.cenas ?? []} aoAbrirNaMesa={aoAbrirNaMesa} />}

      {!vazio && (
        <section className="pr-roteiro__bloco" aria-labelledby={tituloDoRoteiro}>
          <h3 id={tituloDoRoteiro} className="pr-trilho__titulo">
            Roteiro
          </h3>
          <div className="pr-roteiro__corpo">
            <SecoesDe dono={sessao} contexto={contexto} />
            {paginas.filter(temRoteiro).map((pagina) => (
              <article key={pagina.id} className="pr-roteiro__pagina" aria-label={pagina.titulo || 'Página sem nome'}>
                <h4 className="pr-roteiro__pagina-nome">{pagina.titulo || 'Página sem nome'}</h4>
                <SecoesDe dono={pagina} contexto={contexto} />
              </article>
            ))}
          </div>
        </section>
      )}
      <MoldurasDaSessao key={`quadro ${sessao.id}`} sessao={sessao} campanhaId={campanhaId} onde={onde} comTexto={!vazio} aVista={aVista} aoAbrirNaMesa={aoAbrirNaMesa} />
    </div>
  )
}

export const PaginaRoteiro = memo(function PaginaRoteiro({ aoAbrirNaMesa }: PaginaRoteiroProps) {
  const carga = usePreludio((estado) => estado.carga)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const emJogo = usePreludio((estado) => estado.emJogo)
  const onde = useOndeNaMemoria()
  const chaveDoMapa = onde?.chave ?? null
  const gravada = usePreludio((estado) => (chaveDoMapa === null ? null : (estado.sessoesDosMapas.get(chaveDoMapa) ?? null)))
  const pastaId = useAdventureStore((estado) => estado.pasta?.pastaId ?? null)
  const aberta = useLivroDoMestreStore((estado) => estado.pagina === 'roteiro' && !estado.recolhido)

  // A lista de mapas, cenas e pinos é relida cada vez que a página aparece (o
  // marcador abre, ou a página sai da lombada): o Livro a mantém montada, e o
  // mestre pode ter apagado e salvo uma cena em outra aba. O mapa aberto nem
  // espera o disco: os links dele leem a memória.
  useEffect(() => {
    if (aberta) useCatalogoDaMesa.getState().esquecer()
  }, [aberta])
  // O Prelúdio abre aqui na primeira vez (e de novo se a tela dele o fechou).
  useEffect(() => {
    if (carga.t === 'fechada') void usePreludio.getState().carregar()
  }, [carga.t])

  const campanha = pastaId === null ? undefined : campanhas.find((uma) => uma.pastaId === pastaId)
  // A guardada com o mapa e a em jogo entram na lista mesmo se forem de outra campanha: o mestre as marcou para esta mesa.
  const sessoes = useMemo(() => comAsMarcadas(sessoesEmOrdem(verbetes.values(), campanha?.id ?? null), verbetes, [gravada, emJogo]), [verbetes, campanha, gravada, emJogo])

  if (carga.t !== 'pronta') {
    return (
      <>
        <TituloDaPagina titulo="Roteiro" sub={SUB} />
        <p className="pr-quieto pr-roteiro__aviso" role={carga.t === 'falhou' ? 'alert' : 'status'}>
          {carga.t === 'falhou' ? carga.aviso : 'Abrindo o Prelúdio…'}
        </p>
      </>
    )
  }

  return (
    <>
      <TituloDaPagina titulo="Roteiro" sub={SUB} />
      {sessoes.length === 0 ? (
        <>
          <p className="pr-quieto pr-roteiro__aviso">{campanha === undefined ? 'Nenhuma sessão no Prelúdio. Crie a primeira em Sessões.' : `Nenhuma sessão de ${campanha.nome} no Prelúdio. Crie a primeira em Sessões.`}</p>
          <div className="pr-roteiro">
            <AbrirOPreludio foco={null} aoAbrirNaMesa={aoAbrirNaMesa} />
          </div>
        </>
      ) : (
        <>
          {campanha === undefined && campanhas.length > 1 && <p className="pr-quieto pr-roteiro__aviso">Este mapa não é da pasta de nenhuma campanha do Prelúdio: aparecem as sessões de todas.</p>}
          <SessaoNoLivro
            key={`${campanha?.id ?? 'todas'}\n${chaveDoMapa ?? ''}`}
            sessoes={sessoes}
            campanhas={campanhas}
            comCampanha={campanha === undefined && campanhas.length > 1}
            campanhaDoMapa={campanha?.id ?? null}
            emJogo={emJogo}
            onde={onde}
            gravada={gravada}
            aVista={aberta}
            aoAbrirNaMesa={aoAbrirNaMesa}
          />
        </>
      )}
    </>
  )
})

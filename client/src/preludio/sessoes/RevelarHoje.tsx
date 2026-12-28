import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { IconeDoLivro } from '../../components/livro/icones'
import { compararTitulos, ROTULO_DO_TIPO, semAcento } from '../../lib/preparo/enciclopedia'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { mudancasDoPublico, oQueChega, oQueFaltaChegar, partesEmTexto } from '../../lib/preparo/mostrarOVerbete'
import { paraNormal, type MudancaDeRevelacao, type ParaQuem } from '../../lib/preparo/revelado'
import { alvosParaRevelar, comParaRevelar, dadosDaSessao, formaParaRevelar, situacaoDoItem, type SituacaoDoItem } from '../../lib/preparo/sessoes'
import type { DadosDaSessao, ParaRevelar, Verbete } from '../../lib/preparo/tipos'
import { TrazerDaLixeira } from '../enciclopedia/TrazerDaLixeira'
import { usePreludio } from '../estado/preludio'
import { useEscolhaNoQuadro } from '../quadro/quadroAtivo'
import { useContasDoJogo, type ContaDoJogo } from '../revelar/contas'
import { aQuem, bloqueioDoVerbete, estadoEmTexto, useCampanhaDaRevelacao, QuandoChega, useRevelacoesDaCampanha, type CampanhaDaRevelacao } from '../revelar/Revelar'
import { CitadosSemNome, useNomesSemLink } from '../revelar/CitadosSemNome'
import { useCartoesDaSessao } from './cartoesDaSessao'
import { LerOCartao } from './LerOCartao'
import { MostrarImagens } from './MostrarImagens'
import { MarcarERevelar, MostrarOVerbete, OpcaoDeMostrar, umClique } from './MostrarOVerbete'
import './sessoes.css'
import './listaDeHoje.css'

/**
 * "REVELAR HOJE" (F4): os verbetes que o mestre pretende mostrar nesta sessão.
 * Cada um se mostra de dois jeitos, só o nome e o retrato ou tudo, e a linha ao
 * lado do botão diz o que vai (`MostrarOVerbete.tsx`); "Ler" abre o texto dele no
 * lugar, e dali se mostra uma parte só (`LerOCartao.tsx`). No Prelúdio a lista se
 * monta, e o cartão escolhido no quadro aparece no topo (`comQuadro`); no Livro do
 * mestre ela é só leitura, com Mostrar e Ocultar, e cada verbete citado no roteiro
 * (`RevelarDaMencao`) ou posto no quadro (`RevelarOsCartoes`) também se mostra.
 */

const SEM_CAMPANHA = 'Marque a campanha desta sessão para revelar: cada campanha tem os jogadores dela.'
/** O pacote do jogador não leva quem está na Lixeira: revelar diria "Revelado a todos" sem nada chegar. */
const NA_LIXEIRA = 'Está na Lixeira e não chega aos jogadores. Para revelar, traga de volta.'
const MAXIMO_DE_ACHADOS = 8
/** Os de fora da campanha têm lugar mesmo com a lista cheia dos dela: sumir sem aviso parecia que o nome não existia. */
const MINIMO_DE_FORA = 4
const MAXIMO_DE_SUGESTOES = 6
const MAXIMO_DE_CARTOES = 12
/** Até aqui a lista aparece aberta; com mais, cada item é uma linha, e um abre por vez. */
const MAXIMO_ABERTOS = 3

const CHECK = (
  <svg className="pr-hoje__check" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </svg>
)

function textoDaSituacao(situacao: SituacaoDoItem, para: ParaQuem | null, contas: readonly ContaDoJogo[]): string {
  if (situacao.t === 'revelado') return estadoEmTexto(situacao.para, contas, false)
  if (situacao.t === 'parte') return `${estadoEmTexto(situacao.para, contas, false)}, em parte`
  if (situacao.t === 'outro') {
    const agora = situacao.para === null ? 'Revelado a jogadores diferentes em cada parte' : estadoEmTexto(situacao.para, contas, false)
    return `${agora}${situacao.emParte ? ', em parte' : ''}`
  }
  return para === null ? 'Oculto' : `Oculto. O que você mostrar chega ${aQuem(para, contas)}`
}

/** O botão do público diferente diz o que muda: "Revelar a todos", "Revelar só a Ana". */
function rotuloDoAjuste(para: ParaQuem, contas: readonly ContaDoJogo[]): string {
  return para === 'todos' ? 'Revelar a todos' : `Revelar só ${aQuem(para, contas)}`
}

const SEM_PUBLICO = 'Escolha para quem revelar.'

function foraDe(campanha: string | undefined): string {
  return `Fora de ${campanha ?? 'esta campanha'}.`
}

// ─── Para quem ───────────────────────────────────────────────────────────────

const OUTRO = 'outro'

function valorDoPara(para: ParaQuem): string {
  if (para === 'todos') return 'todos'
  return para.length === 1 && para[0] !== undefined ? `conta:${para[0]}` : OUTRO
}

function ParaQuemSelect({ item, contas, aoMudar }: { item: ParaRevelar; contas: readonly ContaDoJogo[]; aoMudar: (para: ParaQuem) => void }) {
  const valor = valorDoPara(item.para)
  return (
    <select
      className="pr-hoje__escolha"
      aria-label="Revelar para"
      value={valor}
      onChange={(evento) => {
        const escolhido = evento.target.value
        if (escolhido === 'todos') aoMudar('todos')
        else if (escolhido.startsWith('conta:')) aoMudar([escolhido.slice('conta:'.length)])
      }}
    >
      <option value="todos">para todos</option>
      {contas.map((conta) => (
        <option key={conta.id} value={`conta:${conta.id}`}>
          só para {conta.nome}
        </option>
      ))}
      {valor === OUTRO && <option value={OUTRO}>{estadoEmTexto(item.para, contas, false).replace(/^Revelado a/, 'para')}</option>}
    </select>
  )
}

// ─── Um item ─────────────────────────────────────────────────────────────────

interface ItemProps {
  item: ParaRevelar
  verbete: Verbete | undefined
  campanhaId: string | null
  bloqueio: string | null
  porAlvo: ReturnType<typeof useRevelacoesDaCampanha>['porAlvo']
  contas: readonly ContaDoJogo[]
  /** O resumo do verbete, para o mestre lembrar quem é; vazio = não aparece. */
  resumo?: string
  /** A lista comprida: fechado, o item é uma linha só. Ausente = sempre aberto. */
  dobra?: { readonly aberto: boolean; readonly aoAlternar: () => void }
  editavel: boolean
  aoMudar: (mudar: (item: ParaRevelar) => ParaRevelar) => void
  aoTirar: () => void
  aoAbrir?: (verbete: Verbete) => void
}

function ItemDeRevelar({ item, verbete, campanhaId, bloqueio, porAlvo, contas, resumo = '', dobra, editavel, aoMudar, aoTirar, aoAbrir }: ItemProps) {
  const revelar = usePreludio((estado) => estado.revelar)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const citados = useNomesSemLink(verbete)
  const linha = useRef<HTMLLIElement>(null)
  const [voltou, setVoltou] = useState(false)
  const [lendo, setLendo] = useState(false)
  const leitura = useId()
  // O botão de trazer de volta some com o clique: o foco segue para o Mostrar, que acabou de liberar, ou para o Ocultar.
  useEffect(() => {
    if (!voltou) return
    const mostrar = linha.current?.querySelector<HTMLElement>('.pr-hoje__revelar:not(:disabled)')
    const botao = mostrar ?? linha.current?.querySelector<HTMLElement>('.pr-hoje__ocultar:not(:disabled)')
    botao?.focus()
  }, [voltou])
  // Abrir um fecha o outro, e o que estava aberto em cima, ao encolher, podia levar este para fora da vista.
  useEffect(() => {
    if (dobra?.aberto === true) linha.current?.scrollIntoView({ block: 'nearest' })
  }, [dobra?.aberto])
  if (verbete === undefined) {
    return (
      <li className="pr-hoje__item" data-estado="sumiu">
        <div className="pr-hoje__linha">
          <span className="pr-hoje__nome pr-hoje__nome--sumiu">Este verbete não existe mais</span>
          {editavel && (
            <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoTirar}>
              Tirar
            </button>
          )}
        </div>
      </li>
    )
  }
  const situacao = situacaoDoItem(verbete, item, porAlvo)
  const nome = verbete.titulo || 'Sem nome'
  // O público que o item pede (lista vazia, só num arquivo mexido à mão, não revela a ninguém).
  const publico = paraNormal(item.para)
  // O pacote do jogador só leva o verbete etiquetado na campanha: revelar fora dela não chegaria a ninguém. Ocultar sempre pode.
  const fora = campanhaId !== null && !verbete.campanhas.includes(campanhaId)
  const naLixeira = estaNaLixeira(verbete)
  const parado = bloqueioDoVerbete(verbete) ?? (naLixeira ? NA_LIXEIRA : null)
  const doItem = parado ?? (fora ? foraDe(campanhas.find((campanha) => campanha.id === campanhaId)?.nome) : null)
  const paradoParaRevelar = bloqueio ?? parado ?? (publico === null ? SEM_PUBLICO : null)
  const paradoParaOcultar = bloqueio ?? bloqueioDoVerbete(verbete)
  const gravar = (mudancas: readonly MudancaDeRevelacao[]) => {
    if (campanhaId !== null) void revelar(campanhaId, mudancas)
  }
  // O botão clicado some da tela: o foco fica na linha do item. No botão que apareceu no lugar, um Enter a mais soltaria o resto.
  const mudar = (mudancas: readonly MudancaDeRevelacao[]) => {
    if (campanhaId === null) return
    gravar(mudancas)
    linha.current?.focus()
  }
  const oResto = situacao.t === 'parte' ? situacao.faltam.map((alvo): MudancaDeRevelacao => ({ alvo, para: situacao.para })) : []
  const vaiNoResto = oResto.length === 0 ? [] : oQueFaltaChegar(verbete, porAlvo, oResto)
  // Trocar só o público também manda texto a quem ainda não via: a linha diz o que já foi mostrado e passa a ir a mais gente.
  const vaiAoPublico = situacao.t === 'outro' && publico !== null ? oQueChega(verbete, porAlvo, mudancasDoPublico(verbete, item, porAlvo, publico)) : []
  if (dobra?.aberto === false) {
    const curta = naLixeira ? 'Na Lixeira' : (doItem ?? textoDaSituacao(situacao, null, contas))
    return (
      <li ref={linha} className="pr-hoje__item pr-hoje__item--dobrado" data-estado={situacao.t} tabIndex={-1}>
        <div className="pr-hoje__linha">
          <button type="button" className="pr-hoje__dobra" aria-expanded={false} title={`${nome}: ${curta}`} onClick={dobra.aoAlternar}>
            <IconeDoLivro nome="baixo" />
            <span className="pr-hoje__nome">{nome}</span>
            <span className="pr-hoje__curta">{curta}</span>
          </button>
        </div>
      </li>
    )
  }
  return (
    <li ref={linha} className="pr-hoje__item" data-estado={situacao.t} tabIndex={-1}>
      <div className="pr-hoje__linha">
        {/* No mesmo lugar do botão da linha fechada: o React usa o mesmo elemento, e o foco fica. */}
        {dobra !== undefined && (
          <button type="button" className="pr-hoje__dobra" aria-expanded aria-label={`Fechar ${nome}`} title="Fechar" onClick={dobra.aoAlternar}>
            <IconeDoLivro nome="baixo" />
          </button>
        )}
        {aoAbrir === undefined ? (
          <span className="pr-hoje__nome">{nome}</span>
        ) : (
          <button type="button" className="pr-hoje__nome pr-hoje__nome--link" onClick={() => aoAbrir(verbete)}>
            {nome}
          </button>
        )}
        <div className="pr-hoje__acoes">
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" aria-expanded={lendo} aria-controls={lendo ? leitura : undefined} title={lendo ? undefined : `Ler ${nome} aqui mesmo, só você`} onClick={() => setLendo(!lendo)}>
            {lendo ? 'Fechar' : 'Ler'}
          </button>
          {situacao.t !== 'oculto' && (
            <button
              type="button"
              className="gr-bt gr-bt--p gr-bt--fantasma pr-hoje__ocultar"
              disabled={paradoParaOcultar !== null}
              title={paradoParaOcultar ?? `Ocultar ${nome} de novo`}
              onClick={umClique(() => mudar(alvosParaRevelar(verbete, item).map((alvo) => ({ alvo, para: null }))))}
            >
              Ocultar
            </button>
          )}
          {editavel && (
            <button type="button" className="pr-hoje__tirar" aria-label={`Tirar ${nome} da lista`} title="Tirar da lista (não oculta)" onClick={aoTirar}>
              <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <path d="M6 6l8 8M14 6l-8 8" />
              </svg>
            </button>
          )}
        </div>
      </div>
      {resumo !== '' && !lendo && <p className="pr-hoje__resumo">{resumo}</p>}
      {/* O motivo de não poder revelar fica escrito na linha, não só na dica do botão. */}
      <p className="pr-hoje__estado" data-parado={doItem !== null ? '' : undefined} aria-live="polite">
        {doItem === null && situacao.t === 'revelado' && CHECK}
        {doItem ?? textoDaSituacao(situacao, publico, contas)}
      </p>
      <div className="pr-mostrar">
        {(situacao.t === 'parte' || situacao.t === 'outro') && !fora && (
          <p className="pr-mostrar__veem">
            {situacao.para === null ? 'Juntos, eles veem' : 'Eles veem'}: {partesEmTexto(oQueChega(verbete, porAlvo))}
          </p>
        )}
        {fora && !naLixeira && campanhaId !== null ? (
          <MarcarERevelar verbete={verbete} item={item} campanhaId={campanhaId} porAlvo={porAlvo} para={publico ?? 'todos'} parado={paradoParaRevelar} aoMostrar={() => linha.current?.focus()} />
        ) : (
          <>
            {situacao.t === 'oculto' && <MostrarOVerbete verbete={verbete} item={item} porAlvo={porAlvo} para={publico ?? 'todos'} parado={paradoParaRevelar} aoMostrar={mudar} />}
            {/* O resto vai a quem já vê: o público do que já foi revelado não muda. */}
            {situacao.t === 'parte' && (
              <OpcaoDeMostrar
                rotulo="Revelar o resto"
                vai={vaiNoResto.length === 0 ? 'Vai: nada ainda (o que você escrever depois vai junto)' : `Vai: ${partesEmTexto(vaiNoResto)}`}
                destaque
                parado={paradoParaRevelar}
                dica={`Revela o que falta de ${nome} ${aQuem(situacao.para, contas)}`}
                aoMostrar={() => mudar(oResto)}
              />
            )}
            {/* Público diferente: o botão diz o novo público, e a linha, o que ele passa a ver e quem deixa de ver. O que está oculto continua oculto. */}
            {situacao.t === 'outro' && (
              <OpcaoDeMostrar
                rotulo={publico === null ? 'Revelar' : rotuloDoAjuste(publico, contas)}
                vai={publico === null ? SEM_PUBLICO : `Vai ${aQuem(publico, contas)}: ${partesEmTexto(vaiAoPublico)}${situacao.estreita ? '. Os outros jogadores deixam de ver' : ''}`}
                destaque
                parado={paradoParaRevelar}
                aoMostrar={() => publico !== null && mudar(mudancasDoPublico(verbete, item, porAlvo, publico))}
              />
            )}
          </>
        )}
      </div>
      {lendo && (
        <LerOCartao
          id={leitura}
          verbete={verbete}
          item={{ ...item, para: publico ?? 'todos' }}
          porAlvo={porAlvo}
          contas={contas}
          parado={bloqueio ?? doItem ?? (publico === null ? SEM_PUBLICO : null)}
          outroPublico={situacao.t === 'outro'}
          aoMostrar={gravar}
        />
      )}
      {naLixeira && <TrazerDaLixeira id={verbete.id} nome={nome} aoVoltar={() => setVoltou(true)} />}
      <CitadosSemNome nomes={citados} />
      {editavel && (verbete.formas.length > 1 || contas.length > 0) && (
        <div className="pr-hoje__opcoes">
          {verbete.formas.length > 1 && (
            <select className="pr-hoje__escolha" aria-label={`Forma de ${nome} a revelar`} value={item.formaId ?? ''} onChange={(evento) => aoMudar((atual) => withForma(atual, evento.target.value))}>
              <option value="">forma ativa</option>
              {verbete.formas.map((forma) => (
                <option key={forma.id} value={forma.id}>
                  forma {forma.nome || 'sem nome'}
                </option>
              ))}
            </select>
          )}
          {contas.length > 0 && <ParaQuemSelect item={item} contas={contas} aoMudar={(para) => aoMudar((atual) => ({ ...atual, para: para === 'todos' ? 'todos' : [...para] }))} />}
        </div>
      )}
    </li>
  )
}

function withForma(item: ParaRevelar, formaId: string): ParaRevelar {
  const { formaId: _antes, ...resto } = item
  return formaId === '' ? resto : { ...resto, formaId }
}

// ─── Pôr na lista ────────────────────────────────────────────────────────────

interface PorNaListaProps {
  candidatos: readonly Verbete[]
  campanhaId: string | null
  bloqueio: string | null
  porAlvo: ItemProps['porAlvo']
  aoPor: (verbete: Verbete) => void
}

/**
 * A busca. Quem é de outra campanha vem depois, com o motivo e o "Marcar e
 * revelar": achar o nome e não ver nada parecia que ele não existia. Enter, ou o
 * clique na linha, só põe na lista; revelar é só no botão.
 */
function PorNaLista({ candidatos, campanhaId, bloqueio, porAlvo, aoPor }: PorNaListaProps) {
  const campanhas = usePreludio((estado) => estado.campanhas)
  const [consulta, setConsulta] = useState('')
  const [marcado, setMarcado] = useState(0)
  const lista = useId()
  const termo = semAcento(consulta.trim())
  const { achados, deFora, aMais } = useMemo(() => {
    if (termo === '') return { achados: [], deFora: 0, aMais: 0 }
    const comNota = candidatos
      .map((verbete) => {
        const nomes = [verbete.titulo, ...verbete.apelidos].map(semAcento)
        const nota = nomes.some((nome) => nome.startsWith(termo)) ? 0 : nomes.some((nome) => nome.includes(termo)) ? 1 : -1
        return { verbete, nota, fora: campanhaId !== null && !verbete.campanhas.includes(campanhaId) }
      })
      .filter(({ nota }) => nota >= 0)
      .sort((a, b) => a.nota - b.nota || compararTitulos(a.verbete.titulo, b.verbete.titulo))
    const daCampanha = comNota.filter(({ fora }) => !fora).slice(0, MAXIMO_DE_ACHADOS)
    const osDeFora = comNota.filter(({ fora }) => fora).slice(0, Math.max(MINIMO_DE_FORA, MAXIMO_DE_ACHADOS - daCampanha.length))
    const naLista = [...daCampanha, ...osDeFora]
    return { achados: naLista, deFora: osDeFora.length, aMais: comNota.length - naLista.length }
  }, [candidatos, campanhaId, termo])
  const aberto = achados.length > 0
  const nomeDaCampanha = campanhas.find((campanha) => campanha.id === campanhaId)?.nome
  // A lista rola, e os de fora ficam no fim dela: o recado em cima diz que eles estão lá, e o que não coube.
  const recado = [
    ...(deFora > 0 && deFora < achados.length ? [`${deFora} de fora de ${nomeDaCampanha ?? 'esta campanha'}, no fim da lista.`] : []),
    ...(aMais > 0 ? [`Mais ${aMais}: escreva mais do nome.`] : []),
  ].join(' ')
  const ativo = Math.min(marcado, achados.length - 1)
  // No painel da sessão a lista abre no pé, atrás da borda: o achado marcado vem à vista.
  useEffect(() => {
    if (aberto) document.getElementById(`${lista}-${ativo}`)?.scrollIntoView({ block: 'nearest' })
  }, [aberto, ativo, lista, termo])

  const por = (verbete: Verbete) => {
    aoPor(verbete)
    setConsulta('')
    setMarcado(0)
  }
  const aoTeclar = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key === 'ArrowDown' && aberto) {
      evento.preventDefault()
      setMarcado((ativo + 1) % achados.length)
    } else if (evento.key === 'ArrowUp' && aberto) {
      evento.preventDefault()
      setMarcado((ativo - 1 + achados.length) % achados.length)
    } else if (evento.key === 'Enter' && aberto) {
      evento.preventDefault()
      const escolhido = achados[ativo]
      if (escolhido !== undefined) por(escolhido.verbete)
    } else if (evento.key === 'Escape' && consulta !== '') {
      evento.preventDefault()
      evento.stopPropagation()
      setConsulta('')
    }
  }

  return (
    <div className="pr-hoje__novo">
      <input
        className="pr-campo__entrada"
        role="combobox"
        aria-label="Pôr um verbete na lista"
        aria-expanded={aberto}
        aria-controls={lista}
        aria-autocomplete="list"
        aria-activedescendant={aberto ? `${lista}-${ativo}` : undefined}
        placeholder="Pôr na lista: nome do verbete"
        value={consulta}
        onChange={(evento) => {
          setConsulta(evento.target.value)
          setMarcado(0)
        }}
        onKeyDown={aoTeclar}
      />
      {aberto && (
        <div className="pr-hoje__achados">
          {recado !== '' && (
            <p className="pr-hoje__achados-nota" role="status">
              {recado}
            </p>
          )}
          <ul className="pr-hoje__achados-lista" id={lista} role="listbox" aria-label="Verbetes">
            {achados.map(({ verbete, fora }, indice) => (
              <li
                key={verbete.id}
                id={`${lista}-${indice}`}
                role="option"
                aria-selected={indice === ativo}
                className={fora ? 'pr-hoje__achado pr-hoje__achado--fora' : 'pr-hoje__achado'}
                // O clique não tira o foco do campo: dá para pôr outro em seguida.
                onMouseDown={(evento) => evento.preventDefault()}
                onClick={() => por(verbete)}
              >
                <span className="pr-hoje__achado-nome">
                  <span>{verbete.titulo || 'Sem nome'}</span>
                  <span className="pr-hoje__achado-tipo">{ROTULO_DO_TIPO[verbete.tipo].um}</span>
                </span>
                {fora && campanhaId !== null && (
                  <>
                    <span className="pr-hoje__achado-motivo">{foraDe(nomeDaCampanha)}</span>
                    {/* O clique no botão não é também o da linha. */}
                    <div onClick={(evento) => evento.stopPropagation()}>
                      <MarcarERevelar verbete={verbete} item={{}} campanhaId={campanhaId} porAlvo={porAlvo} para="todos" parado={bloqueio ?? bloqueioDoVerbete(verbete)} foraDoTab aoMostrar={() => por(verbete)} />
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ─── A lista ─────────────────────────────────────────────────────────────────

interface RevelarHojeProps {
  sessao: Verbete
  /** No Livro do mestre a lista não se monta: só Mostrar e Ocultar. */
  editavel: boolean
  /** Na sessão, com o quadro ao lado: o cartão escolhido fica no topo, e os cartões dele entram na lista com um clique. */
  comQuadro?: boolean
  /** Os verbetes mencionados no roteiro: entram na lista com um clique. */
  mencionados?: readonly Verbete[]
  aoAbrir?: (verbete: Verbete) => void
  /** Título da seção (o Livro usa um menor). */
  tituloId: string
  /** A campanha de quem chama (o Livro escolhe a da pasta do mapa e usa a mesma nas menções); sem ela, a da sessão. */
  campanha?: CampanhaDaRevelacao
}

export function RevelarHoje({ sessao, editavel, comQuadro = false, mencionados = [], aoAbrir, tituloId, campanha: deFora }: RevelarHojeProps) {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const mudarVerbete = usePreludio((estado) => estado.mudarVerbete)
  const aviso = usePreludio((estado) => estado.avisoDoRevelado)
  const dispensarAviso = usePreludio((estado) => estado.dispensarAvisoDoRevelado)
  const propria = useCampanhaDaRevelacao(sessao)
  const campanha = deFora ?? propria
  const revelacoes = useRevelacoesDaCampanha(campanha.campanhaId)
  const contas = useContasDoJogo()
  const quadro = useCartoesDaSessao(sessao.id, comQuadro)
  const escolheuImagem = useEscolhaNoQuadro((estado) => estado.escolha.t === 'imagem') && comQuadro && quadro.temQuadro
  const [aberto, setAberto] = useState<string | null>(null)
  const dados = dadosDaSessao(sessao)
  const bloqueio = campanha.campanhaId === null ? SEM_CAMPANHA : revelacoes.bloqueio

  const mudarDados = (mudar: (dados: DadosDaSessao) => DadosDaSessao) => mudarVerbete(sessao.id, (atual) => ({ ...atual, sessao: mudar(dadosDaSessao(atual)) }))
  const naLista = new Set(dados.revelarHoje.map((item) => item.verbeteId))
  // O que está na Lixeira não se escolhe nem se sugere; o que já estava na lista continua nela.
  const candidatos = useMemo(() => [...verbetes.values()].filter((verbete) => verbete.tipo !== 'sessao' && !estaNaLixeira(verbete)), [verbetes])
  const sugestoes = mencionados.filter((verbete) => !naLista.has(verbete.id) && verbete.tipo !== 'sessao' && !estaNaLixeira(verbete)).slice(0, MAXIMO_DE_SUGESTOES)
  const jaSugeridos = new Set(sugestoes.map((verbete) => verbete.id))
  const doQuadro = quadro.verbetes.filter((verbete) => !naLista.has(verbete.id) && !jaSugeridos.has(verbete.id))
  const porNaLista = (verbete: Verbete) => mudarDados((atual) => comParaRevelar(atual, verbete.id))

  return (
    <section className="pr-hoje" aria-labelledby={tituloId}>
      <h3 id={tituloId} className="pr-trilho__titulo">
        Revelar hoje
      </h3>
      {campanha.campanhas.length > 1 && (
        <label className="pr-revelar__campanha">
          <span>na campanha</span>
          <select className="pr-revelar__escolha" value={campanha.campanhaId ?? ''} onChange={(evento) => campanha.escolher(evento.target.value)}>
            {campanha.campanhas.map((uma) => (
              <option key={uma.id} value={uma.id}>
                {uma.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {bloqueio !== null && <p className="pr-quieto">{bloqueio}</p>}
      {bloqueio === null && !escolheuImagem && (comQuadro || dados.revelarHoje.length > 0) && <QuandoChega campanhaId={campanha.campanhaId} className="pr-quieto" />}
      {comQuadro && quadro.temQuadro && (
        <OEscolhido itens={dados.revelarHoje} campanhaId={campanha.campanhaId} bloqueio={bloqueio} porAlvo={revelacoes.porAlvo} contas={contas} aoAbrir={aoAbrir} />
      )}
      {/* A imagem só vai com a mesa aberta, e o cartão espera: a frase dele fica junto da lista, longe da dela. */}
      {bloqueio === null && escolheuImagem && dados.revelarHoje.length > 0 && <QuandoChega campanhaId={campanha.campanhaId} className="pr-quieto" />}
      {dados.revelarHoje.length === 0 ? (
        <p className="pr-quieto">{editavel ? 'Nada na lista ainda. Ponha aqui o que os jogadores podem descobrir hoje: depois é um clique para mostrar, também no mapa.' : 'Nada para revelar nesta sessão.'}</p>
      ) : (
        <ul className="pr-hoje__lista">
          {dados.revelarHoje.map((item, indice) => (
            <ItemDeRevelar
              key={item.verbeteId}
              item={item}
              verbete={verbetes.get(item.verbeteId)}
              campanhaId={campanha.campanhaId}
              bloqueio={bloqueio}
              porAlvo={revelacoes.porAlvo}
              contas={contas}
              dobra={dados.revelarHoje.length > MAXIMO_ABERTOS ? { aberto: aberto === item.verbeteId, aoAlternar: () => setAberto((antes) => (antes === item.verbeteId ? null : item.verbeteId)) } : undefined}
              editavel={editavel}
              aoAbrir={aoAbrir}
              aoMudar={(mudar) => mudarDados((atual) => ({ ...atual, revelarHoje: atual.revelarHoje.map((outro, qual) => (qual === indice ? mudar(outro) : outro)) }))}
              aoTirar={() => mudarDados((atual) => ({ ...atual, revelarHoje: atual.revelarHoje.filter((_, qual) => qual !== indice) }))}
            />
          ))}
        </ul>
      )}
      {editavel && (
        <>
          <PorNaLista
            candidatos={candidatos.filter((verbete) => !naLista.has(verbete.id))}
            campanhaId={campanha.campanhaId}
            bloqueio={bloqueio}
            porAlvo={revelacoes.porAlvo}
            aoPor={porNaLista}
          />
          <Sugestoes rotulo="Mencionados no roteiro" verbetes={sugestoes} aoPor={porNaLista} />
          <Sugestoes rotulo="Cartões do quadro" verbetes={doQuadro.slice(0, MAXIMO_DE_CARTOES)} aMais={Math.max(0, doQuadro.length - MAXIMO_DE_CARTOES)} aoPor={porNaLista} />
        </>
      )}
      {aviso !== null && (
        <p className="pr-aviso pr-revelar__aviso" role="alert">
          <span>{aviso}</span>
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={dispensarAviso}>
            Entendi
          </button>
        </p>
      )}
    </section>
  )
}

function Sugestoes({ rotulo, verbetes, aMais = 0, aoPor }: { rotulo: string; verbetes: readonly Verbete[]; aMais?: number; aoPor: (verbete: Verbete) => void }) {
  if (verbetes.length === 0) return null
  return (
    <div className="pr-hoje__sugestoes" role="group" aria-label={rotulo}>
      <span className="pr-hoje__sugestoes-rotulo">{rotulo}</span>
      {verbetes.map((verbete) => (
        <button key={verbete.id} type="button" className="pr-chip" onClick={() => aoPor(verbete)}>
          + {verbete.titulo || 'Sem nome'}
        </button>
      ))}
      {aMais > 0 && <span className="pr-hoje__sugestoes-mais">mais {aMais} pela busca</span>}
    </div>
  )
}

// ─── O cartão ou a imagem escolhida no quadro ────────────────────────────────

type OEscolhidoProps = Pick<ItemProps, 'campanhaId' | 'bloqueio' | 'porAlvo' | 'contas' | 'aoAbrir'> & { itens: readonly ParaRevelar[] }

/**
 * O topo do painel: escolher outro cartão ou imagem troca o que está aqui, sem fechar. O cartão que já está na lista usa a forma
 * e o público que ela pede; a imagem não entra em lista nenhuma, só se mostra (`MostrarImagens`).
 */
function OEscolhido({ itens, ...resto }: OEscolhidoProps) {
  const escolha = useEscolhaNoQuadro((estado) => estado.escolha)
  const verbete = usePreludio((estado) => (escolha.t === 'cartao' ? estado.verbetes.get(escolha.verbeteId) : undefined))
  if (escolha.t === 'imagem') {
    return (
      <div className="pr-hoje__escolhido pr-hoje__imagem">
        <MostrarImagens key={escolha.formaId} imagens={[{ formaId: escolha.formaId, ...escolha.imagem }]} campanhaId={resto.campanhaId} rotulo="Imagem escolhida no quadro" />
      </div>
    )
  }
  if (verbete === undefined || verbete.tipo === 'sessao') {
    return <p className="pr-quieto">{verbete === undefined ? 'Clique num cartão ou numa imagem do quadro para mostrar só aquilo.' : 'A sessão é só sua: ela não se mostra aos jogadores.'}</p>
  }
  return (
    <ul className="pr-hoje__lista pr-hoje__escolhido" aria-label="Escolhido no quadro">
      <ItemDeRevelar key={verbete.id} {...resto} item={itens.find((item) => item.verbeteId === verbete.id) ?? { verbeteId: verbete.id, para: 'todos' }} verbete={verbete} editavel={false} aoMudar={NADA} aoTirar={NADA} />
    </ul>
  )
}

// ─── Os cartões do quadro ────────────────────────────────────────────────────

const NADA = () => undefined

interface RevelarOsCartoesProps {
  sessao: Verbete
  verbetes: readonly Verbete[]
  /** A mesma campanha do "Revelar hoje" ao lado, que já conta o que impede de revelar e o aviso do disco. */
  campanhaId: string | null
  /** O nome da lista para o leitor de tela. */
  rotulo: string
  aoAbrir: (verbete: Verbete) => void
}

/** Os cartões de um pedaço do quadro, com o resumo e o mesmo Mostrar da lista de hoje; quem está nela usa a forma e o público que ela pede. */
export function RevelarOsCartoes({ sessao, verbetes, campanhaId, rotulo, aoAbrir }: RevelarOsCartoesProps) {
  const revelacoes = useRevelacoesDaCampanha(campanhaId)
  const contas = useContasDoJogo()
  const daLista = dadosDaSessao(sessao).revelarHoje
  return (
    <ul className="pr-hoje__lista" aria-label={rotulo}>
      {verbetes.map((verbete) => {
        const item: ParaRevelar = daLista.find((um) => um.verbeteId === verbete.id) ?? { verbeteId: verbete.id, para: 'todos' }
        return (
          <ItemDeRevelar
            key={verbete.id}
            item={item}
            verbete={verbete}
            campanhaId={campanhaId}
            bloqueio={campanhaId === null ? SEM_CAMPANHA : revelacoes.bloqueio}
            porAlvo={revelacoes.porAlvo}
            contas={contas}
            resumo={formaParaRevelar(verbete, item)?.resumo.trim()}
            editavel={false}
            aoMudar={NADA}
            aoTirar={NADA}
            aoAbrir={aoAbrir}
          />
        )
      })}
    </ul>
  )
}

// ─── Um verbete citado no roteiro ────────────────────────────────────────────

interface RevelarDaMencaoProps {
  sessao: Verbete
  verbeteId: string
  /** A mesma campanha do "Revelar hoje" ao lado. */
  campanhaId: string | null
}

/**
 * O Revelar de um verbete citado no roteiro (o pop da menção no Livro do
 * mestre): o mesmo item do "Revelar hoje". Na lista, vale o "para quem" e a
 * forma dele; fora, a forma ativa, para todos. Não muda a lista da sessão.
 */
export function RevelarDaMencao({ sessao, verbeteId, campanhaId }: RevelarDaMencaoProps) {
  const verbete = usePreludio((estado) => estado.verbetes.get(verbeteId))
  const aviso = usePreludio((estado) => estado.avisoDoRevelado)
  const dispensarAviso = usePreludio((estado) => estado.dispensarAvisoDoRevelado)
  const revelacoes = useRevelacoesDaCampanha(campanhaId)
  const contas = useContasDoJogo()
  const daLista = dadosDaSessao(sessao).revelarHoje.find((item) => item.verbeteId === verbeteId)
  const item: ParaRevelar = daLista ?? { verbeteId, para: 'todos' }
  const bloqueio = campanhaId === null ? SEM_CAMPANHA : revelacoes.bloqueio
  const resumo = verbete === undefined ? '' : (formaParaRevelar(verbete, item)?.resumo.trim() ?? '')
  return (
    <div className="pr-hoje pr-hoje--mencao">
      <ul className="pr-hoje__lista">
        <ItemDeRevelar item={item} verbete={verbete} campanhaId={campanhaId} bloqueio={bloqueio} porAlvo={revelacoes.porAlvo} contas={contas} resumo={resumo} editavel={false} aoMudar={NADA} aoTirar={NADA} />
      </ul>
      {verbete !== undefined && (
        <p className="pr-hoje__origem">
          {ROTULO_DO_TIPO[verbete.tipo].um}
          {daLista !== undefined && ', na lista de hoje'}
        </p>
      )}
      {bloqueio !== null && <p className="pr-quieto">{bloqueio}</p>}
      {aviso !== null && (
        <p className="pr-aviso pr-revelar__aviso" role="alert">
          <span>{aviso}</span>
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={dispensarAviso}>
            Entendi
          </button>
        </p>
      )}
    </div>
  )
}

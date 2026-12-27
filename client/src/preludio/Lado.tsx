import { useEffect, useId, useMemo, useRef, type KeyboardEvent } from 'react'
import { BackIcon } from '../components/icons'
import { ehDaEscrita, naCampanha, ROTULO_DO_TIPO, TIPOS_DA_ENCICLOPEDIA, type NoDaArvore } from '../lib/preparo/enciclopedia'
import { campanhaDaSessaoEm, contarEventos } from '../lib/preparo/linhaDoTempo'
import { estaNaLixeira } from '../lib/preparo/lixeira'
import { cabeNaTeia, ligacoesNaParede } from '../lib/preparo/teia'
import type { TipoDeVerbete } from '../lib/preparo/tipos'
import { Arvore, type ItemDaArvore } from './arvore/Arvore'
import { useCadernos, useNovoCaderno } from './escrita/Escrita'
import { usePreludio } from './estado/preludio'
import { useQuadros } from './quadro/estadoDosQuadros'
import { useNovoQuadro, useQuadrosSoltos } from './quadro/Quadros'
import { useNovaSessao, useOrdemNaLista, useSessoes } from './sessoes/Sessoes'
import { useLigacoes } from './estado/ligacoes'
import { rascunhoSeguraAPagina } from './estado/rascunhos'
import { linhaDoTempoJaVista } from './tempo/LinhaDoTempo'
import { SUBTITULO_DO_PRELUDIO, TITULO_DO_PRELUDIO } from './textos'

/**
 * A BARRA LATERAL DO PRELÚDIO: sair do Prelúdio, o filtro "Campanha" (como no Grimório),
 * a busca, as seções (Início, Sessões, Quadros, Enciclopédia por tipo, Linha
 * do tempo, Escrita em árvore) e, embaixo, se está tudo salvo.
 */

function itensDosCadernos(nos: readonly NoDaArvore[]): ItemDaArvore[] {
  return nos.map((no) => ({ id: no.verbete.id, rotulo: no.verbete.titulo || 'Sem nome', filhos: itensDosCadernos(no.filhos) }))
}

/** Pediu para sair com algo que não gravou. */
export interface SaidaPendente {
  aoSair: () => void
  aoFicar: () => void
}

/** A pergunta antes de sair: "Ficar" é o padrão (o foco cai nele) e Esc desiste, sem tirar o mestre da tela. */
function PerguntaDeSaida({ aoSair, aoFicar }: SaidaPendente) {
  const id = useId()
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key !== 'Escape') return
    evento.preventDefault()
    evento.stopPropagation()
    aoFicar()
  }
  return (
    <div className="pr-salvo__sair" role="group" aria-labelledby={id} onKeyDown={aoTeclar}>
      <p className="pr-salvo__texto" id={id}>
        Sair mesmo assim? O que não salvou fica guardado até você fechar o Labirinto, e o Prelúdio tenta gravar de novo quando você voltar.
      </p>
      <div className="pr-salvo__acoes">
        <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoSair}>
          Sair mesmo assim
        </button>
        <button type="button" className="gr-bt gr-bt--p gr-bt--latao" autoFocus onClick={aoFicar}>
          Ficar
        </button>
      </div>
    </div>
  )
}

function Salvamento({ saida }: { saida?: SaidaPendente }) {
  const salvamento = usePreludio((estado) => estado.salvamento)
  const tentarDeNovo = usePreludio((estado) => estado.tentarDeNovo)
  if (salvamento.t === 'falhou') {
    return (
      <>
        <div className="pr-salvo pr-salvo--falhou" role="alert">
          <p className="pr-salvo__texto">Não salvou: {salvamento.motivo} O texto continua aqui.</p>
          <button type="button" className="gr-bt gr-bt--p gr-bt--perigo" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
        </div>
        {saida !== undefined && <PerguntaDeSaida {...saida} />}
      </>
    )
  }
  return (
    <p className="pr-salvo" role="status" data-estado={salvamento.t}>
      <span className="pr-salvo__ponto" aria-hidden="true" />
      {salvamento.t === 'em-dia' ? 'Tudo salvo neste PC' : 'Salvando…'}
    </p>
  )
}

interface LadoProps {
  /** Ausente enquanto a importação ou a restauração gravam: sair no meio deixaria a tela sem o aviso de como terminou. */
  aoVoltar?: () => void
  aoBuscar: () => void
  /** Presente quando o mestre pediu para sair e algo não gravou: o rodapé pergunta. */
  saida?: SaidaPendente
}

export function Lado({ aoVoltar, aoBuscar, saida }: LadoProps) {
  const lugar = usePreludio((estado) => estado.lugar)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const campanhaId = usePreludio((estado) => estado.campanhaId)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const tempo = usePreludio((estado) => estado.tempo.tempo)
  const pronta = usePreludio((estado) => estado.carga.t === 'pronta')
  const travado = usePreludio((estado) => estado.travado)
  const ir = usePreludio((estado) => estado.ir)
  const escolherCampanha = usePreludio((estado) => estado.escolherCampanha)
  const cadernos = useCadernos()
  const novoCaderno = useNovoCaderno()
  const sessoes = useSessoes()
  const novaSessao = useNovaSessao()
  const listaDosQuadros = useQuadros((estado) => estado.lista)
  const quadros = useQuadrosSoltos()
  const novoQuadro = useNovoQuadro()
  const titulo = useRef<HTMLHeadingElement>(null)
  const voltar = useRef<HTMLButtonElement>(null)
  const listaDasSessoes = useRef<HTMLUListElement>(null)
  const ordem = useOrdemNaLista(sessoes, listaDasSessoes)
  const sessaoAberta = lugar.secao === 'sessoes' ? lugar.sessaoId : null

  useEffect(() => {
    titulo.current?.focus({ preventScroll: true })
  }, [])

  // Todas as sessões, com rolagem própria (pedido de 16/11): a aberta fica à vista; sem nenhuma aberta, a lista mostra o fim (a mais recente, junto do "+ Nova sessão").
  useEffect(() => {
    const lista = listaDasSessoes.current
    if (lista === null) return
    const aberta = sessaoAberta === null ? undefined : [...lista.querySelectorAll<HTMLElement>('[data-sessao-id]')].find((botao) => botao.dataset.sessaoId === sessaoAberta)
    if (aberta !== undefined) aberta.scrollIntoView({ block: 'nearest' })
    else lista.scrollTop = lista.scrollHeight
  }, [sessaoAberta, sessoes.length])

  // Ficar devolve o foco ao "Sair do Prelúdio", de onde a pergunta saiu (senão ele cairia no body).
  const saidaDoRodape: SaidaPendente | undefined =
    saida === undefined
      ? undefined
      : {
          aoSair: saida.aoSair,
          aoFicar: () => {
            saida.aoFicar()
            voltar.current?.focus()
          },
        }

  const contas = useMemo(() => {
    const porTipo = new Map<TipoDeVerbete, number>()
    let todos = 0
    for (const verbete of verbetes.values()) {
      // O que está na Lixeira não conta: as listas também não o mostram.
      if (!TIPOS_DA_ENCICLOPEDIA.includes(verbete.tipo) || estaNaLixeira(verbete) || !naCampanha(verbete, campanhaId)) continue
      if (verbete.tipo === 'pagina' && !ehDaEscrita(verbete, verbetes)) continue
      porTipo.set(verbete.tipo, (porTipo.get(verbete.tipo) ?? 0) + 1)
      todos += 1
    }
    return { porTipo, todos }
  }, [verbetes, campanhaId])
  const itensDaEscrita = useMemo(() => itensDosCadernos(cadernos), [cadernos])
  // A conta da linha do tempo da campanha do filtro (em "Todas", de todas); o selo "Nova" some depois da primeira visita.
  const eventosNaLinha = useMemo(() => (tempo === null ? '' : contarEventos(tempo, campanhaId, campanhaDaSessaoEm(verbetes))), [tempo, campanhaId, verbetes])
  const todasAsLigacoes = useLigacoes((estado) => estado.lista)
  // A mesma conta do alto da Teia: o laço de quem está na Lixeira não está na parede.
  const ligacoes = useMemo(() => {
    const cabe = (id: string) => {
      const verbete = verbetes.get(id)
      return verbete !== undefined && cabeNaTeia(verbete, campanhaId)
    }
    return ligacoesNaParede(todasAsLigacoes, cabe).length
  }, [todasAsLigacoes, verbetes, campanhaId])
  const selarNova = lugar.secao !== 'tempo' && !linhaDoTempoJaVista()

  const filtrar = (campanha: string | null) => {
    // Só na Linha do tempo o filtro troca o que está aberto: o evento por salvar é da outra campanha.
    if (lugar.secao === 'tempo' && rascunhoSeguraAPagina()) return
    escolherCampanha(campanha)
  }
  const naEnciclopedia = (tipo: TipoDeVerbete | 'todos') => lugar.secao === 'enciclopedia' && lugar.tipo === tipo && lugar.verbeteId === null
  const doTipoAberto = (tipo: TipoDeVerbete | 'todos') => lugar.secao === 'enciclopedia' && lugar.tipo === tipo

  return (
    <aside className="pr-lado" aria-label="Navegação do Prelúdio">
      <div className="pr-lado__topo">
        {/* Sai do Prelúdio inteiro; quem volta um passo é o "‹" do topo (17/11): o nome diz a diferença. */}
        {aoVoltar !== undefined && (
          <button ref={voltar} type="button" className="gr-bt gr-bt--p gr-bt--fantasma pr-lado__voltar" title="Volta ao menu do Labirinto" onClick={aoVoltar}>
            <BackIcon />
            Sair do Prelúdio
          </button>
        )}
        <h1 className="pr-lado__titulo" ref={titulo} tabIndex={-1}>
          {TITULO_DO_PRELUDIO}
        </h1>
        <p className="pr-lado__subtitulo">{SUBTITULO_DO_PRELUDIO}</p>
      </div>

      <div className="pr-lado__campanha">
        <label className="pr-campo">
          <span className="pr-campo__rotulo">Campanha</span>
          <select className="pr-campo__entrada" value={campanhaId ?? ''} disabled={campanhas.length === 0} onChange={(evento) => filtrar(evento.target.value === '' ? null : evento.target.value)}>
            <option value="">Todas</option>
            {campanhas.map((campanha) => (
              <option key={campanha.id} value={campanha.id}>
                {campanha.nome}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="gr-bt gr-bt--p gr-bt--fantasma pr-lado__engrenagem"
          aria-current={lugar.secao === 'campanhas' ? 'page' : undefined}
          disabled={!pronta}
          onClick={() => ir({ secao: 'campanhas' })}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <circle cx="10" cy="10" r="2.6" />
            <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
          </svg>
          Campanhas e sistemas
        </button>
      </div>

      <button type="button" className="pr-lado__busca" onClick={aoBuscar} disabled={!pronta}>
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="m13 13 4 4" />
        </svg>
        <span>Buscar no texto</span>
        <span className="pr-lado__atalho" aria-label="atalho Ctrl+K">
          <kbd className="gr-kbd">Ctrl</kbd>
          <kbd className="gr-kbd">K</kbd>
        </span>
      </button>

      <nav className="pr-nav" aria-label="Seções do Prelúdio">
        <button type="button" className="pr-nav__item" aria-current={lugar.secao === 'inicio' ? 'page' : undefined} onClick={() => ir({ secao: 'inicio' })}>
          Início
        </button>
        {/* Antes das sessões: no fim da barra ela ficava fora da tela, e o mestre não a achou (25/12). */}
        <button type="button" className="pr-nav__item" aria-current={lugar.secao === 'tempo' ? 'page' : undefined} disabled={!pronta} onClick={() => ir({ secao: 'tempo' })}>
          <span className="pr-nav__grupo-nome">
            Linha do tempo
            {selarNova && <span className="pr-nav__selo">Nova</span>}
          </span>
          <span className="pr-nav__conta">{eventosNaLinha}</span>
        </button>
        <button type="button" className="pr-nav__item" aria-current={lugar.secao === 'teia' ? 'page' : undefined} disabled={!pronta} title="Quem conhece quem: os personagens, as facções e os lugares ligados" onClick={() => ir({ secao: 'teia' })}>
          Teia
          <span className="pr-nav__conta">{ligacoes === 0 ? '' : ligacoes}</span>
        </button>

        <h2 className="pr-nav__grupo">Sessões</h2>
        <ul className="pr-nav__lista">
          <li>
            <button
              type="button"
              className="pr-nav__item"
              aria-current={lugar.secao === 'sessoes' ? (sessaoAberta === null ? 'page' : 'true') : undefined}
              disabled={!pronta}
              onClick={() => ir({ secao: 'sessoes', sessaoId: null })}
            >
              <span>Todas</span>
              <span className="pr-nav__conta">{sessoes.length}</span>
            </button>
          </li>
        </ul>
        {sessoes.length > 0 && (
          <ul className="pr-nav__lista pr-nav__lista--sessoes" ref={listaDasSessoes} aria-label="Sessões, da primeira à mais recente">
            {sessoes.map((sessao, indice) => (
              <li key={sessao.id} className="pr-nav__linha" {...ordem.daLinha(sessao.id, indice)}>
                <button
                  type="button"
                  className="pr-nav__item"
                  data-sessao-id={sessao.id}
                  aria-current={sessaoAberta === sessao.id ? 'page' : undefined}
                  title={ordem.podeMover ? `${sessao.titulo || 'Sessão sem nome'} (arraste, ou Alt+↑/↓, para mudar a ordem)` : sessao.titulo || 'Sessão sem nome'}
                  onClick={() => ir({ secao: 'sessoes', sessaoId: sessao.id })}
                  onKeyDown={(evento) => ordem.aoTeclar(sessao.id, indice, evento)}
                >
                  <span className="pr-nav__nome">{sessao.titulo || 'Sessão sem nome'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="pr-sr" role="status">
          {ordem.anuncio}
        </p>
        <button type="button" className="pr-nav__novo" disabled={!pronta || travado} onClick={() => void novaSessao()}>
          + Nova sessão
        </button>

        <h2 className="pr-nav__grupo">Quadros</h2>
        <ul className="pr-nav__lista">
          <li>
            <button
              type="button"
              className="pr-nav__item"
              aria-current={lugar.secao === 'quadros' ? (lugar.quadroId === null ? 'page' : 'true') : undefined}
              disabled={!pronta}
              onClick={() => ir({ secao: 'quadros', quadroId: null })}
            >
              <span title="Os que não são de uma sessão. O quadro de cada sessão abre dentro dela.">Soltos</span>
              <span className="pr-nav__conta">{listaDosQuadros.t === 'pronta' ? quadros.length : ''}</span>
            </button>
          </li>
        </ul>
        <button type="button" className="pr-nav__novo" disabled={!pronta || travado || listaDosQuadros.t !== 'pronta'} onClick={() => void novoQuadro()}>
          + Novo quadro
        </button>

        <h2 className="pr-nav__grupo">Enciclopédia</h2>
        <ul className="pr-nav__lista">
          <li>
            <button
              type="button"
              className="pr-nav__item"
              aria-current={naEnciclopedia('todos') ? 'page' : doTipoAberto('todos') ? 'true' : undefined}
              disabled={!pronta}
              onClick={() => ir({ secao: 'enciclopedia', tipo: 'todos', verbeteId: null })}
            >
              <span>Tudo</span>
              <span className="pr-nav__conta">{contas.todos}</span>
            </button>
          </li>
          {TIPOS_DA_ENCICLOPEDIA.map((tipo) => (
            <li key={tipo}>
              <button
                type="button"
                className="pr-nav__item"
                aria-current={naEnciclopedia(tipo) ? 'page' : doTipoAberto(tipo) ? 'true' : undefined}
                disabled={!pronta}
                onClick={() => ir({ secao: 'enciclopedia', tipo, verbeteId: null })}
              >
                <span>{ROTULO_DO_TIPO[tipo].varios}</span>
                <span className="pr-nav__conta">{contas.porTipo.get(tipo) ?? 0}</span>
              </button>
            </li>
          ))}
        </ul>

        <h2 className="pr-nav__grupo">
          <button type="button" className="pr-nav__grupo-bt" aria-current={lugar.secao === 'escrita' && lugar.paginaId === null ? 'page' : undefined} disabled={!pronta} onClick={() => ir({ secao: 'escrita', paginaId: null })}>
            Escrita
          </button>
        </h2>
        {itensDaEscrita.length > 0 && (
          <Arvore itens={itensDaEscrita} rotulo="Cadernos da Escrita" selecionado={lugar.secao === 'escrita' ? lugar.paginaId : null} aoAbrir={(id) => ir({ secao: 'escrita', paginaId: id })} classe="pr-arvore--lado" />
        )}
        <button type="button" className="pr-nav__novo" disabled={!pronta || travado} onClick={() => void novoCaderno()}>
          + Novo caderno
        </button>
      </nav>

      <div className="pr-lado__pe">
        <Salvamento saida={saidaDoRodape} />
      </div>
    </aside>
  )
}

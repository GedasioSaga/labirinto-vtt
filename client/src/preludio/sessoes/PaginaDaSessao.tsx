import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { compararTitulos, formaDe, idNovo, mencoesNoTexto, ordemDe, verbeteNovo } from '../../lib/preparo/enciclopedia'
import { paginasDaSessao } from '../../lib/preparo/sessoes'
import type { Forma, Secao, Verbete } from '../../lib/preparo/tipos'
import { BarraDoTexto } from '../editor/sobDemanda'
import { quadroDaSessao, useQuadros } from '../quadro/estadoDosQuadros'
import { temTexto } from '../roteiro/TextoDoRoteiro'
import { SecaoDoVerbete } from '../enciclopedia/PaginaDoVerbete'
import { lugarDoVerbete } from '../enciclopedia/ListaDeVerbetes'
import { usePreludio, type AbaDaSessao } from '../estado/preludio'
import { rascunhoSeguraAPagina } from '../estado/rascunhos'
import { FluxoDaSessao } from '../fluxo/FluxoDaSessao'
import { AbasDaSessao, ID_DO_PAINEL_DA_SESSAO, idDaAba } from './AbasDaSessao'
import { LadosDaSessao } from './LadosDaSessao'
import { MesaDaSessao } from './MesaDaSessao'
import { OQueAconteceu } from './OQueAconteceu'
import { AbasDasNotas, abrirPaginaComOTituloSelecionado, guardarNotaDaSessao, ID_DO_PAINEL_DAS_NOTAS, idDaNota, NOTA_DA_SESSAO, notaDaSessao, PaginaAoLado } from './PaginaAoLado'
import { QuadroDaSessao } from './QuadroDaSessao'
import './sessoes.css'

/**
 * A SESSÃO ABERTA (plano §1, F4): o roteiro escrito (o texto das seções, com
 * @menção e o link "Ligar à mesa" para cena, pino e ficha), o "O que
 * aconteceu" e, ao lado, o "Revelar hoje" e as páginas desta sessão (as notas
 * que vieram do Grimório moram nelas). A sessão nunca vai ao jogador.
 */

/** Os verbetes mencionados no roteiro (seções e páginas da sessão), na ordem do nome. */
function mencionadosNoRoteiro(sessao: Verbete, paginas: readonly Verbete[], verbetes: ReadonlyMap<string, Verbete>): Verbete[] {
  const ids = new Set<string>()
  for (const dono of [sessao, ...paginas]) for (const forma of dono.formas) for (const secao of forma.secoes) mencoesNoTexto(secao.texto, ids)
  return [...ids]
    .map((id) => verbetes.get(id))
    .filter((verbete): verbete is Verbete => verbete !== undefined && verbete.id !== sessao.id)
    .sort((a, b) => compararTitulos(a.titulo, b.titulo))
}

const TEXTO_VAZIO = { type: 'doc' as const, content: [{ type: 'paragraph' }] }

/** A partir desta largura do palco, o roteiro e o quadro ficam lado a lado (F3c); abaixo, em abas. */
const LARGURA_PARA_LADO_A_LADO = 1000

/** A sessão que acabou de ser criada: ao abrir, o nome vem selecionado para digitar por cima (uma vez). */
let recemCriada: string | null = null

/** Quantos quadros esperar o editor da seção nova (ele baixa na primeira vez). */
const ESPERA_DO_EDITOR_QUADROS = 90

/** Põe o cursor no texto da seção que acabou de nascer: sem ele, a barra de formatação continuava apagada. */
function porOCursorNaSecao(secaoId: string, faltam = ESPERA_DO_EDITOR_QUADROS): void {
  requestAnimationFrame(() => {
    const campo = document.querySelector<HTMLElement>(`[data-secao-id="${CSS.escape(secaoId)}"] .pr-texto__campo`)
    if (campo !== null) campo.focus()
    else if (faltam > 0) porOCursorNaSecao(secaoId, faltam - 1)
  })
}

export function abrirComONomeSelecionado(sessaoId: string): void {
  recemCriada = sessaoId
}

export function PaginaDaSessao({ id, aba: abaPedida, alvo }: { id: string; aba?: AbaDaSessao; alvo?: string }) {
  // A sessão abre no quadro dela, se tem um (enquanto a lista de quadros não chega, conta que tem); sem quadro, no roteiro.
  const temQuadro = useQuadros((estado) => estado.lista.t !== 'pronta' || quadroDaSessao(estado.lista, id) !== undefined)
  const aba = abaPedida ?? (temQuadro && recemCriada !== id ? 'quadro' : 'roteiro')
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const avisoDeLeitura = usePreludio((estado) => estado.soLeitura.get(id))
  const travado = usePreludio((estado) => estado.travado)
  const mudarVerbete = usePreludio((estado) => estado.mudarVerbete)
  const criarVerbete = usePreludio((estado) => estado.criarVerbete)
  const ir = usePreludio((estado) => estado.ir)
  const artigo = useRef<HTMLElement>(null)
  const sessao = verbetes.get(id)
  const forma = sessao === undefined ? undefined : formaDe(sessao, null)
  const paginas = useMemo(() => (sessao === undefined ? [] : paginasDaSessao(sessao, verbetes)), [sessao, verbetes])
  const mencionados = useMemo(() => (sessao === undefined ? [] : mencionadosNoRoteiro(sessao, paginas, verbetes)), [sessao, paginas, verbetes])

  const casca = useRef<HTMLDivElement>(null)
  // Lado a lado ou em abas: decidido pela largura do palco antes da primeira pintura (sem montar o quadro duas vezes).
  const [ladoALado, setLadoALado] = useState<boolean | null>(null)
  const existe = sessao !== undefined && sessao.tipo === 'sessao' && forma !== undefined
  useLayoutEffect(() => {
    const elemento = casca.current
    if (elemento === null) return
    const medir = () => setLadoALado(elemento.getBoundingClientRect().width >= LARGURA_PARA_LADO_A_LADO)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [existe])

  // A nota do lado esquerdo (a folha da sessão ou uma página) mora fora do React (`escolhidas`): trocar redesenha.
  const [vezDaNota, redesenhar] = useReducer((vez: number) => vez + 1, 0)
  const painelDasNotas = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (vezDaNota > 0) painelDasNotas.current?.closest('.pr-lados__rolagem')?.scrollTo({ top: 0 })
  }, [vezDaNota])

  // Sessão recém-criada: o nome já vem selecionado para digitar por cima; as outras abrem no começo.
  // Enquanto a largura não foi medida (`ladoALado === null`) a folha ainda não existe: o efeito espera por ela,
  // senão gastava o `recemCriada` sem achar o nome (a regressão da F4 que a F3c trouxe).
  const roteiroNaTela = aba === 'roteiro' || (ladoALado === true && aba === 'quadro')
  useEffect(() => {
    if (ladoALado === null || !roteiroNaTela) return
    const titulo = artigo.current?.querySelector<HTMLInputElement>('.pr-verbete__titulo')
    const nova = recemCriada === id
    recemCriada = null
    if (titulo != null && nova && !titulo.readOnly) {
      titulo.focus({ preventScroll: true })
      titulo.select()
    } else if (aba === 'roteiro') artigo.current?.focus({ preventScroll: true })
    artigo.current?.closest('.pr-sessao__rolagem, .pr-lados__rolagem')?.scrollTo({ top: 0 })
    // Só ao abrir a sessão (e quando o roteiro aparece): trocar de aba depois não rola o roteiro de volta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, roteiroNaTela, ladoALado])

  if (sessao === undefined || sessao.tipo !== 'sessao' || forma === undefined) {
    return (
      <section className="pr-vazio" aria-live="polite">
        <p className="pr-vazio__texto">Esta sessão não existe mais.</p>
        <button type="button" className="gr-bt gr-bt--latao" onClick={() => ir({ secao: 'sessoes', sessaoId: null })}>
          Ver as sessões
        </button>
      </section>
    )
  }

  const editavel = avisoDeLeitura === undefined && !travado
  // A página criada e nunca escrita não conta: a sessão continua sendo a do quadro.
  const roteiroVazio = ![forma, ...paginas.flatMap((pagina) => pagina.formas)].some((uma) => uma.secoes.some((secao) => temTexto(secao.texto)))
  const mudar = (fazer: (atual: Verbete) => Verbete) => mudarVerbete(sessao.id, fazer)
  const mudarForma = (fazer: (atual: Forma) => Forma) => mudar((atual) => ({ ...atual, formas: atual.formas.map((outra) => (outra.id === forma.id ? fazer(outra) : outra)) }))
  const mudarSecao = (secaoId: string, fazer: (atual: Secao) => Secao) => mudarForma((atual) => ({ ...atual, secoes: atual.secoes.map((secao) => (secao.id === secaoId ? fazer(secao) : secao)) }))
  const novaPagina = async () => {
    if (ladoALado !== true && rascunhoSeguraAPagina()) return
    const ultima = paginas[paginas.length - 1]
    const nova = verbeteNovo('pagina', 'Página sem nome', { campanhas: sessao.campanhas, paiId: sessao.id, ordem: ultima === undefined ? 0 : (ordemDe(ultima) ?? paginas.length) + 1 })
    await criarVerbete(nova)
    // Lado a lado, a página nova abre no próprio lado (o quadro fica); em abas, vai para a página.
    if (ladoALado === true) {
      abrirPaginaComOTituloSelecionado(nova.id)
      escolherNota(nova.id)
    } else ir(lugarDoVerbete(nova, usePreludio.getState().verbetes))
  }
  const escolherNota = (nota: string) => {
    guardarNotaDaSessao(sessao.id, nota)
    redesenhar()
  }
  const abrirPagina = (pagina: Verbete) => (ladoALado === true ? escolherNota(pagina.id) : ir(lugarDoVerbete(pagina, verbetes)))

  // Em abas, a folha é o painel da aba Roteiro; lado a lado, o painel são os dois lados.
  const painel = ladoALado === true ? {} : { id: ID_DO_PAINEL_DA_SESSAO, role: 'tabpanel', 'aria-labelledby': idDaAba('roteiro') }
  const folha = (
    <div className="pr-folha pr-sessao" {...painel}>
      <article ref={artigo} className="pr-verbete" tabIndex={-1} aria-labelledby="pr-sessao-nome">
        {avisoDeLeitura !== undefined && (
          <p className="pr-aviso" role="note">
            {avisoDeLeitura}
          </p>
        )}
        {travado && (
          <p className="pr-aviso" role="status">
            O Prelúdio está gravando uma importação ou uma cópia restaurada. A edição volta quando terminar.
          </p>
        )}
        <header className="pr-verbete__cabeca pr-verbete__cabeca--doc">
          <div className="pr-verbete__nomes">
            <h2 className="pr-sr" id="pr-sessao-nome">
              {sessao.titulo || 'Sessão sem nome'}
            </h2>
            <input
              className="pr-verbete__titulo"
              value={sessao.titulo}
              aria-label="Nome da sessão"
              placeholder="Sessão sem nome"
              readOnly={!editavel}
              onChange={(evento) => {
                const titulo = evento.target.value
                // Forma única com o mesmo nome da sessão acompanha o nome (como no verbete).
                mudar((atual) => ({ ...atual, titulo, formas: atual.formas.length === 1 && atual.formas[0]?.nome === atual.titulo ? atual.formas.map((unica) => ({ ...unica, nome: titulo })) : atual.formas }))
              }}
            />
            <div className="pr-verbete__meta">
              <span className="pr-verbete__tipo">Sessão</span>
              {campanhas.length > 0 && (
                <div className="pr-chips" role="group" aria-label="Campanhas desta sessão">
                  {campanhas.map((campanha) => {
                    const dentro = sessao.campanhas.includes(campanha.id)
                    return (
                      <button
                        key={campanha.id}
                        type="button"
                        className="pr-chip"
                        aria-pressed={dentro}
                        disabled={!editavel}
                        onClick={() => mudar((atual) => ({ ...atual, campanhas: dentro ? atual.campanhas.filter((outra) => outra !== campanha.id) : [...atual.campanhas, campanha.id] }))}
                      >
                        {campanha.nome}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </header>

        <section className="pr-sessao__roteiro" aria-labelledby="pr-roteiro-titulo">
          <h3 id="pr-roteiro-titulo" className="pr-sessao__subtitulo">
            Roteiro
          </h3>
          {/* Sem texto nenhum, os botões da barra não teriam onde agir. */}
          {forma.secoes.length > 0 && (
            <div className="pr-barra-casca">
              <BarraDoTexto />
            </div>
          )}
          <div className="pr-secoes" key={forma.id}>
            {forma.secoes.map((secao, indice) => (
              <SecaoDoVerbete
                key={secao.id}
                secao={secao}
                dono={sessao.titulo || 'sessão sem nome'}
                documento
                primeira={indice === 0}
                editavel={editavel}
                montada
                aoMudar={(fazer) => mudarSecao(secao.id, fazer)}
              />
            ))}
            {forma.secoes.length === 0 && (
              <p className="pr-quieto">{paginas.length === 0 ? 'Nenhum roteiro ainda.' : ladoALado === true ? 'O roteiro que veio do Grimório está nas páginas desta sessão, nas abas acima.' : 'O roteiro que veio do Grimório está nas páginas desta sessão, ao lado.'}</p>
            )}
            {editavel && (
              <button
                type="button"
                className="gr-bt gr-bt--p gr-bt--fantasma pr-secoes__nova"
                onClick={() => {
                  const nova = idNovo('sc')
                  mudarForma((atual) => ({
                    ...atual,
                    secoes: [...atual.secoes, { id: nova, titulo: atual.secoes.length === 0 ? '' : 'Nova seção', texto: TEXTO_VAZIO, segredo: false }],
                  }))
                  porOCursorNaSecao(nova)
                }}
              >
                {forma.secoes.length === 0 ? 'Começar o roteiro' : '+ Nova seção'}
              </button>
            )}
          </div>
        </section>

        <OQueAconteceu key={sessao.id} sessao={sessao} editavel={editavel} />
      </article>

      <aside className="pr-trilho" aria-label={`Ao redor de ${sessao.titulo || 'sessão sem nome'}`}>
        <section className="pr-trilho__bloco" aria-labelledby="pr-paginas-da-sessao">
          <h3 id="pr-paginas-da-sessao" className="pr-trilho__titulo">
            Páginas desta sessão
          </h3>
          {paginas.length === 0 ? (
            <p className="pr-quieto">Nenhuma página. Notas longas, falas e mapas de cabeça cabem em páginas à parte.</p>
          ) : (
            <ul className="pr-ligacoes">
              {paginas.map((pagina) => (
                <li key={pagina.id}>
                  <button type="button" className="pr-ligacoes__item" onClick={() => abrirPagina(pagina)}>
                    {pagina.titulo || 'Sem nome'}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {editavel && (
            <button type="button" className="gr-bt gr-bt--p gr-bt--latao" onClick={() => void novaPagina()}>
              + Página nesta sessão
            </button>
          )}
        </section>
        <p className="pr-quieto pr-trilho__origem">No mapa, o marcador Roteiro do Livro do mestre mostra a sessão guardada com aquele mapa, com os links. O texto não muda por lá, mas dali você revela e anota.</p>
      </aside>
    </div>
  )

  // Lado a lado, as páginas da sessão abrem no próprio lado esquerdo (as abas no alto dele), como as notas do Grimório.
  const nota = notaDaSessao(sessao, forma, paginas)
  const paginaAoLado = nota === NOTA_DA_SESSAO ? undefined : paginas.find((pagina) => pagina.id === nota)
  const notas =
    paginas.length === 0 ? (
      folha
    ) : (
      <div ref={painelDasNotas} id={ID_DO_PAINEL_DAS_NOTAS} role="tabpanel" aria-labelledby={idDaNota(nota)}>
        {paginaAoLado === undefined ? folha : <PaginaAoLado key={paginaAoLado.id} pagina={paginaAoLado} sessaoId={sessao.id} />}
      </div>
    )

  return (
    <div ref={casca} className="pr-sessao-casca">
      <MesaDaSessao sessao={sessao} editavel={editavel} mencionados={mencionados} aoAbrirVerbete={(verbete) => ir(lugarDoVerbete(verbete, verbetes))} abas={ladoALado === true ? <AbasDaSessao sessaoId={sessao.id} aba={aba} largo /> : undefined} />
      {ladoALado === null ? null : aba === 'fluxo' ? (
        <FluxoDaSessao key={sessao.id} sessao={sessao} editavel={editavel} abas={ladoALado ? undefined : <AbasDaSessao sessaoId={sessao.id} aba="fluxo" />} />
      ) : ladoALado ? (
        <LadosDaSessao
          sessaoId={sessao.id}
          aba={abaPedida === 'quadro' ? 'quadro' : 'roteiro'}
          alvo={alvo}
          comecaNoQuadro={roteiroVazio && temQuadro}
          roteiro={notas}
          abasDoRoteiro={paginas.length === 0 ? undefined : <AbasDasNotas paginas={paginas} escolhida={nota} podeCriar={editavel} aoEscolher={escolherNota} aoCriar={() => void novaPagina()} />}
          quadro={(cabeca) => <QuadroDaSessao sessao={sessao} alvo={alvo} cabeca={cabeca} />}
        />
      ) : aba === 'quadro' ? (
        <QuadroDaSessao sessao={sessao} alvo={alvo} />
      ) : (
        <div className="pr-sessao__rolagem">
          <div className="pr-sessao__abas">
            <AbasDaSessao sessaoId={sessao.id} aba="roteiro" />
          </div>
          {folha}
        </div>
      )}
    </div>
  )
}

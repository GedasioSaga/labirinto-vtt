import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Botao } from '../../components/grimorio/Botao'
import { Torrada } from '../../components/grimorio/Torrada'
import { arrumarFluxo, lugarDaSeguinte, vagaPerto } from '../../lib/preparo/arrumarFluxo'
import { alternarPasso, caixaNova, comCaixa, comCaixaMudada, comLugares, comRotulo, comSeta, fluxoDaSessao, noJogo, semCaixa, semSeta, TIPOS_DE_CAIXA, type TipoDeCaixa } from '../../lib/preparo/fluxo'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { CaixaDoFluxo, Verbete } from '../../lib/preparo/tipos'
import { AvisoDaLista, type Aviso } from '../enciclopedia/pastas/partesDaLista'
import { andarNoHistorico, fecharEmenda, fluxoAgora, mudarFluxo, passoAgora, useDesfazerDoFluxo } from '../estado/fluxo'
import { abrirNaMesaPeloPreludio } from '../mesa/ponte'
import type { Vista } from '../parede/controleDaVista'
import { useDesfazerPeloTeclado } from '../parede/useDesfazerPeloTeclado'
import { useCampanhaDaRevelacao } from '../revelar/Revelar'
import { ID_DO_PAINEL_DA_SESSAO, idDaAba } from '../sessoes/AbasDaSessao'
import { useVistaGuardada } from '../vistaGuardada'
import type { ComoAbriu, ComoFechou } from './CaixaNaFolha'
import { CaminhoDoGrupo } from './CaminhoDoGrupo'
import { exemploDeFluxo } from './exemplo'
import { FluxoVazio } from './FluxoVazio'
import { FolhaDoFluxo, type PortaDaFolha } from './FolhaDoFluxo'
import { LadoDoFluxo, MIME_DA_CAIXA } from './LadoDoFluxo'
import { SEM_NOME, useNomesDasCaixas } from './nomesDasCaixas'
import { NoTempo } from './NoTempo'
import { PainelDaCaixa } from './PainelDaCaixa'
import { PainelDaSeta } from './PainelDaSeta'
import './fluxo.css'

/**
 * O FLUXO DA SESSÃO (plano de 25/12/2026, parte 2): o que pode acontecer hoje,
 * em caixas ligadas por setas. É só do mestre: nada daqui vai à mesa nem ao
 * jogador. Mora no verbete da sessão e abre na página dela.
 */

type Escolha = { readonly t: 'nada' } | { readonly t: 'caixa'; readonly id: string } | { readonly t: 'seta'; readonly id: string; /** A caixa a que o foco volta depois de escrever nela. */ readonly voltarA: string | null }

const NADA: Escolha = { t: 'nada' }

/** Onde o mestre deixou a folha de cada sessão, enquanto a janela está aberta. */
const vistas = new Map<string, Vista>()

/** As setas sem caminho livre de que já se falou em cada sessão: o aviso é de quando ela fica assim, e não de cada vez que a folha abre. */
const jaAvisadas = new Map<string, ReadonlySet<string>>()
const OFERTA_MS = 8000

function plural(quantas: number, uma: string, varias: string): string {
  return `${quantas} ${quantas === 1 ? uma : varias}`
}

interface FluxoDaSessaoProps {
  sessao: Verbete
  editavel: boolean
  /** As abas da sessão, no palco estreito (no largo elas estão na faixa de cima). */
  abas?: ReactNode
}

export function FluxoDaSessao({ sessao, editavel, abas }: FluxoDaSessaoProps) {
  const sessaoId = sessao.id
  const fluxo = fluxoDaSessao(sessao)
  const jogo = useMemo(() => noJogo(fluxo), [fluxo])
  const nomes = useNomesDasCaixas(fluxo.caixas)
  const pode = useDesfazerDoFluxo(sessaoId, fluxo)
  const { campanhaId } = useCampanhaDaRevelacao(sessao)
  const porta = useRef<PortaDaFolha>(null)
  const [escolha, setEscolha] = useState<Escolha>(NADA)
  const [editando, setEditando] = useState<{ readonly id: string; readonly como: ComoAbriu } | null>(null)
  const [ligando, setLigando] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const escolhida = escolha.t === 'caixa' ? fluxo.caixas.find((caixa) => caixa.id === escolha.id) : undefined
  const setaAberta = escolha.t === 'seta' ? fluxo.setas.find((seta) => seta.id === escolha.id) : undefined
  const nomeDe = useCallback((id: string) => nomes.get(id)?.nome || SEM_NOME, [nomes])

  const mudar = useCallback((fazer: Parameters<typeof mudarFluxo>[1], junto: string | null = null) => mudarFluxo(sessaoId, fazer, junto), [sessaoId])
  const andar = (para: 'antes' | 'depois') => {
    setEditando(null)
    // O aviso fala da folha de antes: "caixa apagada" não vale mais com a caixa de volta.
    setAviso(null)
    andarNoHistorico(sessaoId, para)
  }
  // Apagada uma caixa sem seta, o foco não fica em caixa nenhuma: a folha não ouvia o Ctrl+Z.
  const raiz = useRef<HTMLDivElement>(null)
  useDesfazerPeloTeclado(raiz, (para) => {
    if (editavel) andar(para)
  })
  /** N, L, P ou um número apertado era a primeira letra de um nome: a folha volta a como estava antes dele. */
  const desistirDosAtalhos = (antes: number) => {
    setLigando(null)
    while (passoAgora(sessaoId) > antes && andarNoHistorico(sessaoId, 'antes')) continue
  }
  const avisar = useCallback((texto: string, desfazer?: () => void) => setAviso({ chave: Date.now(), texto, ...(desfazer === undefined ? {} : { desfazer }) }), [])
  /** O Desfazer do que acabou de mudar. O aviso dura alguns segundos: feito às cegas, levaria a mudança seguinte, e não a de que ele fala. */
  const desfazerIsto = () => {
    const passo = passoAgora(sessaoId)
    return () => {
      const agora = passoAgora(sessaoId)
      if (agora === passo) andar('antes')
      else if (agora > passo) avisar('A folha mudou depois disso. Use o Desfazer, um passo de cada vez.')
    }
  }

  // Depois de o React desenhar: a caixa nova já existe para receber o foco.
  const [paraFocar, setParaFocar] = useState<string | null>(null)
  useEffect(() => {
    if (paraFocar === null) return
    porta.current?.focar(paraFocar)
    setParaFocar(null)
  }, [paraFocar])

  /** A folha como estava quando o nome abriu: é a ela que o Esc volta. */
  const antesDoNome = useRef(0)
  const escolherCaixa = (id: string | null) => setEscolha(id === null ? NADA : { t: 'caixa', id })
  /** `comeco`: a pessoa já começou a digitar, e isso entra no lugar do nome de antes. */
  const abrirNome = (id: string, comeco?: string) => {
    escolherCaixa(id)
    fecharEmenda(sessaoId)
    antesDoNome.current = passoAgora(sessaoId)
    if (comeco !== undefined) escrever(id, comeco)
    setEditando({ id, como: comeco === undefined ? 'marcado' : 'digitado' })
  }
  const porCaixa = (caixa: CaixaDoFluxo, de: string | null) => {
    mudar((atual) => {
      const com = comCaixa(atual, caixa)
      return de === null ? com : comSeta(com, de, caixa.id)
    })
    abrirNome(caixa.id)
  }
  const criarSolta = (tipo: TipoDeCaixa, ponto: Ponto | null) => {
    const { x, y } = ponto ?? vagaPerto(fluxo, porta.current?.meio() ?? { x: 0, y: 0 })
    porCaixa(caixaNova(tipo, x, y), null)
  }
  const criarDepois = (de: string, ponto: Ponto | null) => {
    if (!editavel) return
    const saida = fluxo.caixas.find((caixa) => caixa.id === de)
    if (saida === undefined) return
    const { x, y } = ponto ?? lugarDaSeguinte(fluxo, saida)
    porCaixa(caixaNova('cena', x, y), de)
  }
  const ligar = (de: string, para: string) => {
    setLigando(null)
    if (de === para) return
    const existe = fluxo.setas.find((seta) => seta.de === de && seta.para === para)
    if (existe !== undefined) {
      setEscolha({ t: 'seta', id: existe.id, voltarA: null })
      return
    }
    mudar((atual) => comSeta(atual, de, para))
    const nova = fluxoAgora(sessaoId)?.setas.find((seta) => seta.de === de && seta.para === para)
    if (nova === undefined) avisar('O fim não leva a outra caixa. Troque o tipo dela para seguir daqui.')
    // De uma escolha sai uma resposta: o que o grupo decidiu para chegar ali.
    else if (fluxo.caixas.find((caixa) => caixa.id === de)?.tipo === 'escolha') setEscolha({ t: 'seta', id: nova.id, voltarA: para })
    else escolherCaixa(para)
  }
  const apagar = (id: string) => {
    const nome = nomeDe(id)
    const vizinha = fluxo.setas.find((seta) => seta.para === id)?.de ?? fluxo.setas.find((seta) => seta.de === id)?.para ?? null
    mudar((atual) => semCaixa(atual, id))
    setEscolha(NADA)
    setEditando(null)
    if (vizinha !== null) setParaFocar(vizinha)
    avisar(`${nome}: caixa apagada.`, desfazerIsto())
  }
  const escrever = useCallback((id: string, texto: string) => mudar((atual) => comCaixaMudada(atual, id, { texto }), `nome:${id}`), [mudar])
  /** Esc não muda nada: o nome volta ao que era ao abrir. */
  const desistirDoNome = useCallback(() => {
    if (passoAgora(sessaoId) > antesDoNome.current) andarNoHistorico(sessaoId, 'antes')
  }, [sessaoId])
  const fecharNome = useCallback(
    (id: string, como: ComoFechou) => {
      // Só o dela: a letra que veio atrás do N já abriu o nome de outra.
      setEditando((atual) => (atual?.id === id ? null : atual))
      if (como === 'fora') return
      if (como === 'esc') desistirDoNome()
      // Nasceu de uma escolha: falta dizer o que o grupo decidiu para chegar aqui.
      const agora = fluxoAgora(sessaoId)
      const chegada = agora?.setas.filter((seta) => seta.para === id) ?? []
      const unica = chegada.length === 1 ? chegada[0] : undefined
      const daEscolha = unica !== undefined && unica.rotulo === '' && agora?.caixas.find((caixa) => caixa.id === unica.de)?.tipo === 'escolha'
      if (como === 'enter' && daEscolha) setEscolha({ t: 'seta', id: unica.id, voltarA: id })
      else setParaFocar(id)
    },
    [sessaoId, desistirDoNome],
  )
  const trocarTipo = (id: string, tipo: TipoDeCaixa) => {
    const saem = tipo === 'fim' ? fluxo.setas.filter((seta) => seta.de === id).length : 0
    mudar((atual) => comCaixaMudada(atual, id, { tipo }))
    if (saem > 0) avisar(`O fim não leva a outra caixa: ${saem === 1 ? 'a seta que saía daqui foi tirada' : `as ${saem} setas que saíam daqui foram tiradas`}.`, desfazerIsto())
  }
  const arrumar = () => {
    acabouDeArrumar.current = true
    porta.current?.enquadrar()
    mudar((atual) => comLugares(atual, arrumarFluxo(atual)))
  }
  /** Ficou uma seta atrás de uma caixa: a folha oferece Arrumar ali mesmo. */
  const [oferta, setOferta] = useState<{ readonly chave: number; readonly quantas: number } | null>(null)
  const [avisaDasSetas, setAvisaDasSetas] = useVistaGuardada('fluxo:avisa-das-setas', true, (bruto) => (typeof bruto === 'boolean' ? bruto : null))
  const acabouDeArrumar = useRef(false)
  const aoAssentar = (apertadas: readonly string[]) => {
    const antes = jaAvisadas.get(sessaoId)
    jaAvisadas.set(sessaoId, new Set(apertadas))
    const arrumou = acabouDeArrumar.current
    acabouDeArrumar.current = false
    if (apertadas.length === 0) setOferta(null)
    // Logo depois do Arrumar, oferecer Arrumar de novo não serve para nada.
    else if (editavel && avisaDasSetas && !arrumou && apertadas.some((id) => antes?.has(id) !== true)) setOferta({ chave: Date.now(), quantas: apertadas.length })
  }
  const comecar = () => {
    porta.current?.enquadrar()
    criarSolta('cena', { x: 0, y: 0 })
  }
  const porExemplo = () => {
    porta.current?.enquadrar()
    mudar(exemploDeFluxo)
    avisar('Exemplo posto na folha. Escreva por cima, ou desfaça para começar do zero.', desfazerIsto())
  }

  /** O tipo que se está arrastando do lado para a folha (o navegador só o entrega ao soltar). */
  const [arrastado, setArrastado] = useState<TipoDeCaixa | null>(null)
  const lugarDoArrasto = (evento: DragEvent) => porta.current?.lugarEm(evento.clientX, evento.clientY) ?? null
  const aoPassarCaixa = (evento: DragEvent) => {
    if (arrastado === null || !evento.dataTransfer.types.includes(MIME_DA_CAIXA)) return
    evento.preventDefault()
    evento.dataTransfer.dropEffect = 'copy'
    porta.current?.fantasma(lugarDoArrasto(evento))
  }
  const aoSoltarCaixa = (evento: DragEvent) => {
    porta.current?.fantasma(null)
    const tipo = TIPOS_DE_CAIXA.find((um) => um === evento.dataTransfer.getData(MIME_DA_CAIXA))
    const ponto = lugarDoArrasto(evento)
    if (tipo === undefined || ponto === null) return
    evento.preventDefault()
    criarSolta(tipo, ponto)
  }

  const vazio = fluxo.caixas.length === 0
  return (
    <div ref={raiz} className="fx" id={ID_DO_PAINEL_DA_SESSAO} role="tabpanel" aria-labelledby={idDaAba('fluxo')}>
      {(abas !== undefined || !vazio) && (
        <div className="fx-barra">
          {abas}
          <p className="fx-barra__conta">
            {vazio ? '' : plural(fluxo.caixas.length, 'caixa', 'caixas')}
            {jogo.passos.size > 0 && `, o grupo passou por ${jogo.passos.size}`}
          </p>
          {!vazio && editavel && (
            <div className="fx-barra__acoes" role="group" aria-label="Mudar a folha">
              <button type="button" className="gr-bt gr-bt--p gr-bt--ic" disabled={!pode.antes} aria-label="Desfazer" title="Desfazer (Ctrl+Z)" onClick={() => andar('antes')}>
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <path d="M7 4.5 3.5 8 7 11.5M4 8h7.5a4 4 0 0 1 0 8H8" />
                </svg>
              </button>
              <button type="button" className="gr-bt gr-bt--p gr-bt--ic" disabled={!pode.depois} aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)" onClick={() => andar('depois')}>
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <path d="M13 4.5 16.5 8 13 11.5M16 8H8.5a4 4 0 0 0 0 8H12" />
                </svg>
              </button>
              <button type="button" className="gr-bt gr-bt--p gr-bt--latao" title="Alinha as caixas de cima para baixo, na ordem das setas" onClick={arrumar}>
                Arrumar
              </button>
            </div>
          )}
        </div>
      )}
      {!editavel && (
        <p className="pr-aviso fx-aviso" role="note">
          Este fluxo não pode mudar agora: a sessão está só para leitura.
        </p>
      )}
      <div className={`fx-corpo${vazio ? ' fx-corpo--vazio' : ''}`}>
        <div className="fx-palco" onDragOver={aoPassarCaixa} onDragLeave={() => porta.current?.fantasma(null)} onDrop={aoSoltarCaixa}>
          <FolhaDoFluxo
            porta={porta}
            fluxo={fluxo}
            nomes={nomes}
            jogo={jogo}
            escolhida={escolhida?.id ?? null}
            setaAberta={setaAberta?.id ?? null}
            editando={editando}
            ligando={ligando}
            editavel={editavel}
            vistaInicial={vistas.get(sessaoId) ?? null}
            aoMudarVista={(vista) => vistas.set(sessaoId, vista)}
            aoAssentar={aoAssentar}
            aoEscolher={escolherCaixa}
            aoEscolherSeta={(id) => setEscolha({ t: 'seta', id, voltarA: null })}
            aoEditar={abrirNome}
            passoAgora={() => passoAgora(sessaoId)}
            aoDesistirDosAtalhos={desistirDosAtalhos}
            aoEscrever={escrever}
            aoFecharNome={fecharNome}
            aoMover={(id, ponto, comTecla) => mudar((atual) => comLugares(atual, new Map([[id, ponto]])), comTecla ? `lugar:${id}` : null)}
            aoLigar={ligar}
            aoCriarDepois={criarDepois}
            aoPedirLigacao={setLigando}
            aoMarcar={(id) => mudar((atual) => alternarPasso(atual, id))}
            aoTrocarTipo={trocarTipo}
            aoApagar={apagar}
            aoAndarNoHistorico={andar}
          >
            {vazio && <FluxoVazio editavel={editavel} aoComecar={comecar} aoPorExemplo={porExemplo} />}
            {ligando !== null && (
              <p className="fx-recado" role="status">
                Clique na caixa a que <strong>{nomeDe(ligando)}</strong> leva. No teclado, setas e Enter. Esc desiste.
              </p>
            )}
            {oferta !== null && ligando === null && (
              <div className="fx-oferta" data-por-cima="">
                <Torrada
                  key={oferta.chave}
                  mensagem={oferta.quantas === 1 ? 'Sem espaço, uma seta passa atrás de outra caixa.' : `Sem espaço, ${oferta.quantas} setas passam atrás de outras caixas.`}
                  duracaoMs={OFERTA_MS}
                  acoes={
                    <Botao
                      variante="fantasma"
                      tamanho="p"
                      onClick={() => {
                        setOferta(null)
                        setAvisaDasSetas(false)
                        avisar('Este aviso foi desligado. Para ligar de novo, veja ao lado da folha, com nada escolhido.')
                      }}
                    >
                      Não avisar mais
                    </Botao>
                  }
                  acao={{ rotulo: 'Arrumar', onClick: arrumar }}
                  onFechar={() => setOferta((atual) => (atual?.chave === oferta.chave ? null : atual))}
                />
              </div>
            )}
            {!vazio && (
              <div className="fx-vista" data-por-cima="" role="group" aria-label="Aproximação">
                <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label="Afastar" title="Afastar (−, ou a roda)" onClick={() => porta.current?.aproximar(0.8)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                    <path d="M4.5 10h11" />
                  </svg>
                </button>
                <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" title="Ver a folha toda (0)" onClick={() => porta.current?.verTudo()}>
                  Ver tudo
                </button>
                <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label="Aproximar" title="Aproximar (+, ou a roda)" onClick={() => porta.current?.aproximar(1.25)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                    <path d="M4.5 10h11M10 4.5v11" />
                  </svg>
                </button>
              </div>
            )}
          </FolhaDoFluxo>
        </div>
        {!vazio && (
          <aside className="fx-lado" aria-label="A caixa escolhida, e as caixas para pôr na folha">
            {escolhida !== undefined ? (
              <PainelDaCaixa
                key={escolhida.id}
                sessao={sessao}
                caixa={escolhida}
                fluxo={fluxo}
                nomes={nomes}
                jogo={jogo}
                editavel={editavel}
                mudar={mudar}
                aoFechar={() => setEscolha(NADA)}
                aoRenomear={() => abrirNome(escolhida.id)}
                aoTrocarTipo={(tipo) => trocarTipo(escolhida.id, tipo)}
                aoEscolherSeta={(id) => setEscolha({ t: 'seta', id, voltarA: escolhida.id })}
                aoCriarDepois={() => criarDepois(escolhida.id, null)}
                aoLigar={() => setLigando(escolhida.id)}
                aoApagar={() => apagar(escolhida.id)}
              />
            ) : setaAberta !== undefined ? (
              <PainelDaSeta
                key={setaAberta.id}
                seta={setaAberta}
                de={nomeDe(setaAberta.de)}
                para={nomeDe(setaAberta.para)}
                daEscolha={fluxo.caixas.find((caixa) => caixa.id === setaAberta.de)?.tipo === 'escolha'}
                editavel={editavel}
                aoEscrever={(rotulo) => mudar((atual) => comRotulo(atual, setaAberta.id, rotulo), `rotulo:${setaAberta.id}`)}
                aoFechar={() => {
                  const volta = escolha.t === 'seta' ? escolha.voltarA : null
                  escolherCaixa(volta)
                  if (volta !== null) setParaFocar(volta)
                }}
                aoIr={(ponta) => {
                  escolherCaixa(setaAberta[ponta])
                  setParaFocar(setaAberta[ponta])
                }}
                aoTirar={() => {
                  mudar((atual) => semSeta(atual, setaAberta.id))
                  setEscolha(NADA)
                  avisar('Seta tirada.', desfazerIsto())
                }}
              />
            ) : (
              <LadoDoFluxo editavel={editavel} jogando={jogo.passos.size > 0} avisaDasSetas={avisaDasSetas} aoAvisarDasSetas={setAvisaDasSetas} aoCriar={(tipo) => criarSolta(tipo, null)} aoArrastar={setArrastado}>
                <section className="fx-bloco" aria-labelledby="fx-no-jogo">
                  <h3 id="fx-no-jogo" className="pr-trilho__titulo">
                    Durante o jogo
                  </h3>
                  <CaminhoDoGrupo
                    sessao={sessao}
                    campanhaId={campanhaId}
                    aoAbrirCena={(cena) => void abrirNaMesaPeloPreludio(cena)}
                    aoIrACaixa={(id) => {
                      escolherCaixa(id)
                      setParaFocar(id)
                    }}
                  />
                  <NoTempo sessao={sessao} nomes={nomes} />
                </section>
              </LadoDoFluxo>
            )}
          </aside>
        )}
      </div>
      <AvisoDaLista aviso={aviso} aoFechar={(chave) => setAviso((atual) => (atual?.chave === chave ? null : atual))} />
    </div>
  )
}

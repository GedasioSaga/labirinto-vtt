import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { formaDe } from '../../lib/preparo/enciclopedia'
import { dadosDaSessao } from '../../lib/preparo/sessoes'
import type { Verbete } from '../../lib/preparo/tipos'
import { teclaSemDonoEDaqui } from '../aoLado/teclas'
import { usePreludio } from '../estado/preludio'
import { NaMesa, PorNoMapaDaSecao } from '../janela/NaMesaNoPreludio'
import { oVerbeteVaiAoMapa, PorOVerbeteNoMapa } from '../janela/PorOVerbeteNoMapa'
import { jogarNaMesa } from '../mesa/jogarNaMesa'
import { useMesaAgora } from '../mesa/mesaAgora'
import { quadroDaSessao, useQuadros } from '../quadro/estadoDosQuadros'
import { useEscolhaNoQuadro } from '../quadro/quadroAtivo'
import { CenasDaSessao } from './CenasDaSessao'
import { OQueAconteceu } from './OQueAconteceu'
import { RevelarHoje } from './RevelarHoje'
import './mesaDaSessao.css'

/**
 * A SESSÃO E O MAPA, À MÃO (24/12/2026): a faixa no alto da sessão, sempre à
 * vista (com o roteiro recolhido, na aba Quadro, em qualquer largura). Joga a
 * sessão (abre o mapa), guarda os mapas e as cenas dela e põe no mapa o cartão
 * escolhido no quadro, mostra o que já está nele, revela o de hoje e anota o que
 * aconteceu. Só aqui: antes, tudo isto morava na folha do texto e sumia com ela.
 */

type Painel = 'mapas' | 'por' | 'revelar' | 'anotar'

interface MesaDaSessaoProps {
  sessao: Verbete
  editavel: boolean
  /** Os verbetes que o roteiro cita: entram no Revelar hoje com um clique. */
  mencionados: readonly Verbete[]
  aoAbrirVerbete: (verbete: Verbete) => void
  /** As abas da sessão, no palco largo. */
  abas?: ReactNode
}

export function MesaDaSessao({ sessao, editavel, mencionados, aoAbrirVerbete, abas }: MesaDaSessaoProps) {
  const emJogo = usePreludio((estado) => estado.emJogo)
  const travado = usePreludio((estado) => estado.travado)
  const outra = usePreludio((estado) => (estado.emJogo === null || estado.emJogo === sessao.id ? undefined : estado.verbetes.get(estado.emJogo)?.titulo))
  const mesa = useMesaAgora()
  const [indo, setIndo] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [painel, setPainel] = useState<Painel | null>(null)
  const faixa = useRef<HTMLDivElement>(null)
  const id = useId()
  const ativa = emJogo === sessao.id
  const cenas = sessao.liga?.cenas.length ?? 0
  const paraRevelar = dadosDaSessao(sessao).revelarHoje.length

  const fazer = async (acao: () => Promise<string | null>) => {
    setIndo(true)
    setAviso(null)
    try {
      setAviso(await acao())
    } catch (erro) {
      // O disco pode recusar no meio (antivírus, nuvem): o botão volta, com o motivo.
      setAviso(`Não deu: ${motivoDaFalhaDeDisco(erro)}.`)
    } finally {
      setIndo(false)
    }
  }
  const alternar = (qual: Painel) => setPainel((antes) => (antes === qual ? null : qual))

  // Esc fecha o painel e devolve o foco ao botão dele, mesmo com o foco em nada (o botão clicado saiu da tela).
  useEffect(() => {
    if (painel === null) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape' || evento.defaultPrevented || !(evento.target instanceof Element)) return
      if (faixa.current?.contains(evento.target) !== true && !teclaSemDonoEDaqui(evento.target, faixa.current)) return
      evento.stopPropagation()
      setPainel(null)
      faixa.current?.querySelector<HTMLElement>(`[data-painel="${painel}"]`)?.focus()
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [painel])

  /*
   * O "Revelar hoje" também fecha com o clique fora, mas só dentro do Prelúdio: mexer no mapa ao lado, entre uma
   * revelação e outra, não o fecha, nem escolher outro cartão no quadro, que troca o nome no topo dele. Os outros ficam:
   * no Pôr no mapa a escolha também troca o que ele mostra, e no Anotar o mestre olha o quadro enquanto escreve.
   */
  useEffect(() => {
    if (painel !== 'revelar') return
    const aoPressionar = (evento: PointerEvent) => {
      const alvo = evento.target
      if (alvo instanceof Element && alvo.closest('.pr-quadro') === null && faixa.current?.contains(alvo) === false && faixa.current.closest('.pr-tela')?.contains(alvo) === true) setPainel(null)
    }
    document.addEventListener('pointerdown', aoPressionar)
    return () => document.removeEventListener('pointerdown', aoPressionar)
  }, [painel])

  return (
    <div ref={faixa} className="pr-mesa-da-sessao" role="group" aria-label="Esta sessão no mapa">
      <div className="pr-mesa-da-sessao__linha">
        {abas}
        {ativa && (
          <span className="pr-em-jogo__selo">
            <i aria-hidden="true" />
            Em jogo
          </span>
        )}
        <button type="button" className="gr-bt gr-bt--primario gr-bt--p" disabled={indo || travado} aria-busy={indo} onClick={() => void fazer(() => jogarNaMesa(sessao, mesa))}>
          {indo ? 'Abrindo…' : ativa ? 'Ir ao mapa' : 'Jogar esta sessão'}
        </button>
        {ativa && (
          <button type="button" className="gr-bt gr-bt--fantasma gr-bt--p" disabled={indo || travado} onClick={() => void fazer(() => usePreludio.getState().jogarSessao(null))}>
            Parar de jogar
          </button>
        )}
        <span className={`pr-quieto pr-mesa-da-sessao__nota${travado || outra !== undefined ? ' pr-mesa-da-sessao__nota--importa' : ''}`}>
          {travado
            ? 'O Prelúdio está gravando uma importação ou uma cópia. Jogar volta quando terminar.'
            : outra !== undefined
              ? `Em jogo agora: ${outra || 'Sessão sem nome'}.`
              : !ativa && cenas === 0
                ? 'Pergunta qual mapa e abre.'
                : ''}
        </span>
        <div className="pr-mesa-da-sessao__paineis">
          <button type="button" data-painel="mapas" className="gr-bt gr-bt--latao gr-bt--p" aria-expanded={painel === 'mapas'} aria-controls={id} onClick={() => alternar('mapas')}>
            Mapas desta sessão{cenas === 0 ? '' : ` (${cenas})`}
          </button>
          <button type="button" data-painel="por" className="gr-bt gr-bt--latao gr-bt--p" aria-expanded={painel === 'por'} aria-controls={id} onClick={() => alternar('por')}>
            Pôr no mapa
          </button>
          <button type="button" data-painel="revelar" className="gr-bt gr-bt--latao gr-bt--p" aria-expanded={painel === 'revelar'} aria-controls={id} onClick={() => alternar('revelar')}>
            Revelar hoje{paraRevelar === 0 ? '' : ` (${paraRevelar})`}
          </button>
          <button type="button" data-painel="anotar" className="gr-bt gr-bt--latao gr-bt--p" aria-expanded={painel === 'anotar'} aria-controls={id} title="Anotar o que aconteceu, uma linha por vez" onClick={() => alternar('anotar')}>
            Anotar
          </button>
        </div>
      </div>
      {aviso !== null && (
        <p className="pr-aviso" role="alert">
          {aviso}
        </p>
      )}
      {painel !== null && (
        <div id={id} className="pr-mesa-da-sessao__painel">
          {painel === 'mapas' && <CenasDaSessao sessao={sessao} editavel={editavel} />}
          {painel === 'por' && (
            <>
              <PorOEscolhido sessaoId={sessao.id} />
              <NaMesa />
            </>
          )}
          {painel === 'revelar' && <RevelarHoje sessao={sessao} editavel={editavel} comQuadro mencionados={mencionados} aoAbrir={aoAbrirVerbete} tituloId={`${id}-revelar`} />}
          {painel === 'anotar' && <OQueAconteceu key={sessao.id} sessao={sessao} editavel={editavel} focar />}
        </div>
      )}
    </div>
  )
}

/** O cartão escolhido no quadro, com o jeito dele de ir ao mapa. Sem nada escolhido, diz o que fazer. */
function PorOEscolhido({ sessaoId }: { sessaoId: string }) {
  const escolha = useEscolhaNoQuadro((estado) => estado.escolha)
  const verbete = usePreludio((estado) => (escolha.t === 'cartao' ? estado.verbetes.get(escolha.verbeteId) : undefined))
  const lista = useQuadros((estado) => estado.lista)
  const forma = verbete === undefined ? undefined : formaDe(verbete, null)
  if (verbete === undefined || forma === undefined) {
    return (
      <p className="pr-quieto">
        {lista.t === 'pronta' && quadroDaSessao(lista, sessaoId) === undefined
          ? 'Daqui vão ao mapa os cartões do quadro, e esta sessão ainda não tem quadro. Crie um, ou abra um verbete e use o Pôr no mapa dele.'
          : escolha.t === 'imagem'
            ? 'Imagem solta não vai ao mapa. Com ela escolhida, aperte Espaço: ela vira um verbete, e o cartão dele vai.'
            : 'Clique num cartão do quadro. Personagem vira token, item vira um pino que o jogador pega, e lugar vira um ! com a imagem.'}
      </p>
    )
  }
  const secoes = forma.secoes.filter((secao) => !secao.segredo)
  return (
    <>
      <p className="pr-mesa-da-sessao__escolhido">{verbete.titulo || 'Sem nome'}</p>
      <PorOVerbeteNoMapa key={verbete.id} verbete={verbete} forma={forma} />
      {secoes.length > 0 && (
        <section className="pr-trilho__bloco" aria-label="Só uma parte do texto">
          <h3 className="pr-trilho__titulo">Só uma parte do texto</h3>
          <ul className="pr-mesa-da-sessao__secoes">
            {secoes.map((secao) => (
              <li key={secao.id}>
                <span>{secao.titulo || 'Texto sem título'}</span>
                <PorNoMapaDaSecao verbete={verbete} forma={forma} secao={secao} compacto />
              </li>
            ))}
          </ul>
        </section>
      )}
      {secoes.length === 0 && !oVerbeteVaiAoMapa(verbete) && <p className="pr-quieto">Este cartão ainda não tem texto para pôr no mapa.</p>}
    </>
  )
}

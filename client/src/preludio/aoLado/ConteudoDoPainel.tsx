import { memo, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { TIPOS_DA_ENCICLOPEDIA } from '../../lib/preparo/enciclopedia'
import { comAsMarcadas, sessaoDoMapa } from '../../lib/preparo/sessaoDoMapa'
import { sessoesEmOrdem } from '../../lib/preparo/sessoes'
import { useAdventureStore } from '../../stores/adventureStore'
import { AvisoDasDuasVersoes } from '../AvisoDasDuasVersoes'
import { BuscaGeral } from '../busca/BuscaGeral'
import { precarregarEditor } from '../editor/sobDemanda'
import { lugarDeCima, usePreludio, type AbaDaSessao, type Lugar } from '../estado/preludio'
import { irAoFoco } from '../janela/irNoPreludio'
import { fecharAJanela, mostrarAJanela, useJanelaDoPreludio, type FocoNoPreludio } from '../janela/portaDaJanela'
import { Lado } from '../Lado'
import { useCatalogoDaMesa, useChaveDoMapaNaMemoria } from '../mesa/catalogo'
import { PerguntasDaMesa } from '../mesa/PerguntasDaMesa'
import { definirAberturaNaMesa, type AbrirNaMesa } from '../mesa/ponte'
import { classeDoPalco, Palco } from '../Palco'
import { quadroDaSessao, useQuadros } from '../quadro/estadoDosQuadros'
import { useTrilha } from '../trilha'
import { useVoltarUmPasso } from '../voltar'
import { definirGravacaoDoPainel, usePainelAoLado } from './estado'
import { NoPainel } from './noPainel'
import { lerMemoria, ondeAbrir, SEM_MEMORIA, type MemoriaDoPainel } from './ondeAbrir'
import '../../components/grimorio/grimorio.css'
import '../preludio.css'

/**
 * O CONTEÚDO DO PAINEL AO LADO DO MAPA: em cima, voltar, a trilha, a busca e
 * "Pôr em janela"; embaixo dela, num clique, as vistas que o jogo pede (o
 * Roteiro, o Quadro e o Fluxo da sessão, a Teia e a Linha do tempo); e a página
 * aberta, a mesma da tela cheia. O começo da trilha é a lista de tudo.
 */

const CHAVE_DA_MEMORIA = 'lb-preparo:ao-lado'

function memoriaGuardada(): MemoriaDoPainel {
  try {
    const bruto = window.localStorage.getItem(CHAVE_DA_MEMORIA)
    return bruto === null ? SEM_MEMORIA : lerMemoria(JSON.parse(bruto), TIPOS_DA_ENCICLOPEDIA)
  } catch {
    return SEM_MEMORIA
  }
}

function guardarMemoria(memoria: MemoriaDoPainel): void {
  try {
    window.localStorage.setItem(CHAVE_DA_MEMORIA, JSON.stringify(memoria))
  } catch {
    // Sem armazenamento, o painel volta onde estava só até fechar o programa.
  }
}

/** O lugar ainda existe? Verbete e quadro podem ter ido embora desde a última vez. */
function existe(lugar: Lugar): boolean {
  const { verbetes } = usePreludio.getState()
  switch (lugar.secao) {
    case 'sessoes':
      return lugar.sessaoId === null || verbetes.get(lugar.sessaoId)?.tipo === 'sessao'
    case 'enciclopedia':
      return lugar.verbeteId === null || verbetes.has(lugar.verbeteId)
    case 'escrita':
      return lugar.paginaId === null || verbetes.has(lugar.paginaId)
    case 'quadros': {
      const { lista } = useQuadros.getState()
      return lugar.quadroId === null || lista.t !== 'pronta' || lista.quadros.some((quadro) => quadro.id === lugar.quadroId)
    }
    default:
      return true
  }
}

/** A sessão do mapa aberto, pela mesma regra da página Roteiro do livro. */
function useSessaoDoMapa(): { readonly marcada: string | null; readonly padrao: string | null } {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const emJogo = usePreludio((estado) => estado.emJogo)
  const chave = useChaveDoMapaNaMemoria()
  const gravada = usePreludio((estado) => (chave === null ? null : (estado.sessoesDosMapas.get(chave) ?? null)))
  const pastaId = useAdventureStore((estado) => estado.pasta?.pastaId ?? null)
  return useMemo(() => {
    const campanha = pastaId === null ? undefined : campanhas.find((uma) => uma.pastaId === pastaId)
    const sessoes = comAsMarcadas(sessoesEmOrdem(verbetes.values(), campanha?.id ?? null), verbetes, [gravada, emJogo])
    const { sessao, porque } = sessaoDoMapa({ sessoes, gravada, emJogo })
    const id = sessao?.id ?? null
    return { marcada: porque === 'mais-recente' ? null : id, padrao: id }
  }, [verbetes, campanhas, emJogo, gravada, pastaId])
}

/** A aba que está na tela: sem pedido, a sessão abre no quadro dela, se tem um. */
function abaNaTela(lugar: Lugar, temQuadro: boolean): AbaDaSessao | null {
  if (lugar.secao !== 'sessoes' || lugar.sessaoId === null) return null
  return lugar.aba ?? (temQuadro ? 'quadro' : 'roteiro')
}

const VISTAS_DA_SESSAO: readonly { readonly aba: AbaDaSessao; readonly rotulo: string }[] = [
  { aba: 'roteiro', rotulo: 'Roteiro' },
  { aba: 'quadro', rotulo: 'Quadro' },
  { aba: 'fluxo', rotulo: 'Fluxo' },
]

function Vistas({ sessaoId }: { sessaoId: string | null }) {
  const lugar = usePreludio((estado) => estado.lugar)
  const pronta = usePreludio((estado) => estado.carga.t === 'pronta')
  const nomeDaSessao = usePreludio((estado) => (sessaoId === null ? '' : estado.verbetes.get(sessaoId)?.titulo || 'Sessão sem nome'))
  const temQuadro = useQuadros((estado) => sessaoId !== null && (estado.lista.t !== 'pronta' || quadroDaSessao(estado.lista, sessaoId) !== undefined))
  const ir = usePreludio((estado) => estado.ir)
  const aba = abaNaTela(lugar, temQuadro)
  return (
    <nav className="pr-ao-lado__vistas" aria-label="Vistas do Prelúdio">
      <div className="pr-ao-lado__grupo">
        {VISTAS_DA_SESSAO.map((vista) => (
          <button
            key={vista.aba}
            type="button"
            className="pr-ao-lado__vista"
            aria-current={aba === vista.aba ? 'page' : undefined}
            disabled={!pronta || sessaoId === null}
            title={sessaoId === null ? 'Crie uma sessão no Prelúdio: o roteiro, o quadro e o fluxo são dela' : `${vista.rotulo} de ${nomeDaSessao}`}
            onClick={() => {
              if (sessaoId !== null && aba !== vista.aba) ir({ secao: 'sessoes', sessaoId, aba: vista.aba })
            }}
          >
            {vista.rotulo}
          </button>
        ))}
      </div>
      <div className="pr-ao-lado__grupo">
        <button type="button" className="pr-ao-lado__vista" aria-current={lugar.secao === 'teia' ? 'page' : undefined} disabled={!pronta} onClick={() => ir({ secao: 'teia' })}>
          Teia
        </button>
        <button type="button" className="pr-ao-lado__vista" aria-current={lugar.secao === 'tempo' ? 'page' : undefined} disabled={!pronta} onClick={() => ir({ secao: 'tempo' })}>
          Linha do tempo
        </button>
      </div>
    </nav>
  )
}

/** O que a janela própria sabe abrir: a sessão na aba e o verbete. O resto abre onde a janela estava. */
function focoDoLugar(lugar: Lugar): FocoNoPreludio | null {
  if (lugar.secao === 'sessoes' && lugar.sessaoId !== null) return { verbeteId: lugar.sessaoId, aba: lugar.aba ?? null }
  if (lugar.secao === 'enciclopedia' && lugar.verbeteId !== null) return { verbeteId: lugar.verbeteId, aba: null }
  if (lugar.secao === 'escrita' && lugar.paginaId !== null) return { verbeteId: lugar.paginaId, aba: null }
  return null
}

/** O Prelúdio está na janela própria: um lugar por vez, porque o quadro não junta o que duas telas desenham. */
function EstaNaJanela() {
  const [trazendo, setTrazendo] = useState(false)
  const [falha, setFalha] = useState<string | null>(null)
  const trazer = async () => {
    if (trazendo) return
    setTrazendo(true)
    setFalha(await fecharAJanela())
    setTrazendo(false)
  }
  return (
    <section className="pr-ao-lado__recado">
      <p>O Prelúdio está aberto na janela dele. Ele fica num lugar por vez, para o que você escreve não se perder.</p>
      <div className="pr-ao-lado__acoes">
        <button type="button" className="gr-bt gr-bt--latao" disabled={trazendo} aria-busy={trazendo} onClick={() => void trazer()}>
          {trazendo ? 'Trazendo…' : 'Trazer para cá'}
        </button>
        <button type="button" className="gr-bt gr-bt--fantasma" onClick={() => mostrarAJanela(null)}>
          Mostrar a janela
        </button>
      </div>
      {falha !== null && (
        <p className="pr-aviso" role="alert">
          {falha}
        </p>
      )}
    </section>
  )
}

interface ConteudoDoPainelProps {
  readonly aberto: boolean
  readonly painel: RefObject<HTMLElement | null>
  readonly aoAbrirNaMesa: AbrirNaMesa
}

/** Memorizado: o App desenha a cada passo de um token arrastado, e o Prelúdio não tem nada a ver com isso. */
export const ConteudoDoPainel = memo(function ConteudoDoPainel(props: ConteudoDoPainelProps) {
  const naJanela = useJanelaDoPreludio((janela) => janela.aberta)
  return naJanela ? <EstaNaJanela /> : <PreludioNoPainel {...props} />
})

function PreludioNoPainel({ aberto, painel, aoAbrirNaMesa }: ConteudoDoPainelProps) {
  const carga = usePreludio((estado) => estado.carga)
  const lugar = usePreludio((estado) => estado.lugar)
  const ir = usePreludio((estado) => estado.ir)
  const voltarUmPasso = usePreludio((estado) => estado.voltarUmPasso)
  const podeVoltar = usePreludio((estado) => estado.historico.length > 0 || lugarDeCima(estado.lugar) !== null)
  const salvamento = usePreludio((estado) => estado.salvamento)
  const tentarDeNovo = usePreludio((estado) => estado.tentarDeNovo)
  const quadrosLidos = useQuadros((estado) => estado.lista.t === 'pronta' || estado.lista.t === 'falhou')
  const pedido = usePainelAoLado((estado) => estado.pedido)
  const { marcada, padrao } = useSessaoDoMapa()
  const [memoria, setMemoria] = useState(memoriaGuardada)
  const [buscando, setBuscando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  // A loja é a mesma da página Roteiro do livro: quem chega primeiro lê o disco, e ninguém a fecha no editor.
  useEffect(() => {
    if (carga.t === 'fechada') void usePreludio.getState().carregar()
    if (carga.t === 'pronta') void useQuadros.getState().recarregar()
  }, [carga.t])

  useEffect(() => {
    definirAberturaNaMesa(aoAbrirNaMesa)
    // O editor segura o texto 250 ms e alguns campos só gravam ao perder o foco: tirar o foco leva tudo à loja antes de gravar.
    definirGravacaoDoPainel(async () => {
      const ativo = document.activeElement instanceof HTMLElement && painel.current?.contains(document.activeElement) === true ? document.activeElement : null
      ativo?.blur()
      const gravou = await usePreludio.getState().salvarPendentes()
      if (!gravou) ativo?.focus({ preventScroll: true })
      return gravou
    })
    return () => {
      definirAberturaNaMesa(null)
      definirGravacaoDoPainel(null)
      void usePreludio.getState().salvarPendentes()
    }
  }, [aoAbrirNaMesa, painel])

  // Ao aparecer, a lista de mapas, cenas e fichas é relida (o editor pode ter mudado); ao sair da tela, o que falta vai para o disco.
  useEffect(() => {
    if (aberto) useCatalogoDaMesa.getState().esquecer()
    else {
      setBuscando(false)
      void usePreludio.getState().salvarPendentes()
    }
  }, [aberto])

  // ─── Onde abrir: decidido uma vez a cada abertura ───
  const pronto = carga.t === 'pronta' && quadrosLidos
  const [decidido, setDecidido] = useState(false)
  if (!aberto && decidido) setDecidido(false)
  const pedidoAtendido = useRef(0)
  useEffect(() => {
    if (!aberto || !pronto) return
    const veioPedido = pedido !== null && pedido.vez !== pedidoAtendido.current
    if (veioPedido) {
      pedidoAtendido.current = pedido.vez
      irAoFoco(pedido.foco, setAviso)
    } else if (!decidido) {
      const destino = ondeAbrir({ agora: usePreludio.getState().lugar, memoria, marcada, padrao, existe })
      if (destino !== null) ir(destino)
    }
    if (!decidido) setDecidido(true)
  }, [aberto, pronto, pedido, decidido, memoria, marcada, padrao, ir])

  // Só depois de decidir: o Início em que a loja começa não apaga o lugar guardado.
  useEffect(() => {
    if (!aberto || !pronto || !decidido) return
    setMemoria((antes) => {
      const sessaoId = lugar.secao === 'sessoes' && lugar.sessaoId !== null ? lugar.sessaoId : antes.sessaoId
      if (antes.lugar === lugar && antes.sessaoId === sessaoId && antes.marcada === marcada) return antes
      const nova: MemoriaDoPainel = { lugar, sessaoId, marcada }
      guardarMemoria(nova)
      return nova
    })
  }, [aberto, pronto, decidido, lugar, marcada])

  // O editor de texto baixa com o painel já na tela; o tldraw, só quando um quadro aparece (ele mesmo se pede).
  useEffect(() => {
    if (aberto && lugar.secao !== 'inicio' && lugar.secao !== 'quadros') precarregarEditor()
  }, [aberto, lugar.secao])

  useVoltarUmPasso(buscando, painel)
  const buscar = useCallback(() => {
    if (usePreludio.getState().carga.t === 'pronta') setBuscando(true)
  }, [])
  useEffect(() => {
    const no = painel.current
    if (no === null) return
    const aoTeclar = (evento: KeyboardEvent) => {
      if (!(evento.ctrlKey || evento.metaKey) || evento.altKey || evento.shiftKey || evento.code !== 'KeyK') return
      evento.preventDefault()
      buscar()
    }
    no.addEventListener('keydown', aoTeclar)
    return () => no.removeEventListener('keydown', aoTeclar)
  }, [painel, buscar])

  // O aviso de um link (o verbete não existe mais) vale até o mestre ir a outro lugar.
  useEffect(() => setAviso(null), [lugar])

  // As três vistas da sessão moram na fileira de baixo: na trilha, a sessão aparece uma vez, pelo nome.
  const daSessao = lugar.secao === 'sessoes' && lugar.sessaoId !== null
  const trilha = useTrilha(daSessao ? { secao: 'sessoes', sessaoId: lugar.sessaoId, aba: 'roteiro' } : lugar)
  const atual = trilha[trilha.length - 1]
  const verbetes = usePreludio((estado) => estado.verbetes)
  const sessaoDasVistas = memoria.sessaoId !== null && verbetes.get(memoria.sessaoId)?.tipo === 'sessao' ? memoria.sessaoId : padrao
  const aCaminho = carga.t !== 'falhou' && !decidido && lugar.secao === 'inicio'

  return (
    <div className="pr-tela pr-ao-lado__tela">
      <header className="pr-ao-lado__topo">
        <button type="button" className="pr-topo__voltar" disabled={!podeVoltar} onClick={() => voltarUmPasso()} aria-label="Voltar" aria-keyshortcuts="Alt+ArrowLeft" title="Voltar (Alt+←)">
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M12.5 4.5 7 10l5.5 5.5" />
          </svg>
        </button>
        <nav className="pr-ao-lado__trilha" aria-label="Posição no Prelúdio">
          {trilha.slice(0, -1).map((passo, indice) => (
            <button key={`${indice}-${passo.rotulo}`} type="button" className="pr-topo__passo pr-ao-lado__passo" title={indice === 0 ? 'Tudo do Prelúdio: sessões, quadros, enciclopédia e escrita' : undefined} onClick={() => ir(passo.lugar)}>
              {passo.rotulo}
            </button>
          ))}
          <span className="pr-ao-lado__passo pr-ao-lado__passo--atual" aria-current="page" title={atual.rotulo}>
            {atual.rotulo}
          </span>
        </nav>
        <button type="button" className="pr-topo__voltar" disabled={carga.t !== 'pronta'} aria-label="Buscar no Prelúdio" aria-keyshortcuts="Control+K" title="Buscar no Prelúdio (Ctrl+K)" onClick={buscar}>
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <circle cx="8.5" cy="8.5" r="5" />
            <path d="m12.5 12.5 4 4" />
          </svg>
        </button>
        <button type="button" className="pr-topo__voltar" aria-label="Pôr em janela própria" title="Pôr em janela própria (dá para levar ao segundo monitor)" onClick={() => mostrarAJanela(focoDoLugar(usePreludio.getState().lugar))}>
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M8 4.5H4.5v11h11V12M11 4.5h4.5V9M15 5l-6 6" />
          </svg>
        </button>
      </header>
      <Vistas sessaoId={sessaoDasVistas} />
      <AvisoDasDuasVersoes />
      {salvamento.t === 'falhou' && (
        <div className="pr-ao-lado__falha" role="alert">
          <p>Não salvou: {salvamento.motivo} O texto continua aqui.</p>
          <button type="button" className="gr-bt gr-bt--p gr-bt--perigo" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
        </div>
      )}
      {aviso !== null && (
        <p className="pr-ao-lado__falha" role="status">
          {aviso}
        </p>
      )}
      {lugar.secao !== 'inicio' ? (
        <div className={classeDoPalco(lugar)} aria-busy={carga.t === 'lendo'}>
          <NoPainel value={true}>
            <Palco lugar={lugar} naJanela={false} />
          </NoPainel>
        </div>
      ) : aCaminho ? (
        <p className="pr-ao-lado__recado" role="status">
          Abrindo o Prelúdio…
        </p>
      ) : carga.t === 'falhou' ? (
        <p className="pr-ao-lado__recado" role="alert">
          {carga.aviso}
        </p>
      ) : (
        <Lado aoBuscar={buscar} />
      )}
      {buscando && <BuscaGeral aoFechar={() => setBuscando(false)} />}
      <PerguntasDaMesa />
    </div>
  )
}

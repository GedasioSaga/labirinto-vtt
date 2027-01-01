import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent as TeclaDoReact, type RefObject } from 'react'
import { focoDeixaDesfazerGlobal } from '../../lib/keymap'
import { useAdventureStore } from '../../stores/adventureStore'
import { cidadesDaCampanha, quantosComNome, sessaoDaCampanha } from '../../stores/aventura/seletores'
import { acompanharAPagina, aVezEDaPagina, desfazerNaPagina, podeDesfazerNaPagina, podeRefazerNaPagina, refazerNaPagina, useDesfazerDaPagina } from '../../stores/desfazerDaPagina'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { EVENTOS_NA_CIDADE } from '../../regras/populacao/chaveDosEventos'
import { EPOCAS, type Epoca } from '../../types/mapa/epoca'
import type { Cidade } from '../../types/populacao'
import { Balao } from '../grimorio/Balao'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoNum } from '../grimorio/CampoNum'
import { CampoSeg } from '../grimorio/CampoSeg'
import { CampoSel, CampoTexto } from '../grimorio/CampoTexto'
import { Fichas } from '../grimorio/Ficha'
import { CampoDoNome } from './CampoDoNome'
import { CasasDaCena } from './CasasDaCena'
import { LojasDaCena } from './LojasDaCena'
import { GrupoAvancado, Nota } from '../grimorio/Nota'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { FolhaDoLivro, TituloDaPagina } from '../livro/FolhaDoLivro'
import { IconeDoLivro } from '../livro/icones'
import type { PaginaExtraDoMestre } from '../livro/LivroDoMestre'
import { CensoDaCidade } from './CensoDaCidade'
import { EventosDaCidade } from './EventosDaCidade'
import { GenteSemZona } from './GenteSemZona'
import { ApagarComConfirmacao, ListaDasZonas } from './ListaDasZonas'
import { OndeCadaUmEsta } from './OndeCadaUmEsta'
import {
  AVISO_DO_TETO_DE_CIDADES,
  DICA_DA_SESSAO,
  LIMITES_DOS_MORADORES,
  MORADORES_MAX,
  MORADORES_MIN,
  MORADORES_PADRAO,
  NOME_DA_EPOCA,
  ROTULO_DA_VILA_PEQUENA,
  SEM_CIDADE,
  SUB_DA_PAGINA,
  VILAS_PEQUENAS,
  passoDosMoradores,
  quantos,
} from './rotulosDaPopulacao'
import './populacao.css'

/** O marcador da página no livro, logo depois de DOCS e antes do Roteiro (a lombada do protótipo aprovado). */
export const PAGINA_DA_POPULACAO: PaginaExtraDoMestre = { id: 'populacao', rotulo: 'População', icone: <IconeDoLivro nome="grupo" /> }

const OPCOES_DA_EPOCA = EPOCAS.map((epoca) => ({ valor: epoca, rotulo: NOME_DA_EPOCA[epoca] }))
const SESSAO_MAX = 9999
const NOME_DA_CIDADE_PADRAO = 'Cidade nova'

/** "Vila pequena: 10 · 20 · 30" (parte 6, fatia a): só põem o número no campo; o marcado é o que está nele. */
function AtalhosDaVila({ moradores, onEscolher }: { moradores: number; onEscolher: (n: number) => void }) {
  const rotuloId = useId()
  return (
    <div className="pop-vila" role="group" aria-labelledby={rotuloId}>
      <span className="gr-campo__rot" id={rotuloId}>
        {ROTULO_DA_VILA_PEQUENA}
      </span>
      {VILAS_PEQUENAS.map((n) => (
        <Botao key={n} variante="fantasma" tamanho="p" aria-pressed={moradores === n} aria-label={`${ROTULO_DA_VILA_PEQUENA}: ${n} moradores`} onClick={() => onEscolher(n)}>
          {n}
        </Botao>
      ))}
    </div>
  )
}

/** A cidade nova: nome, época e total. Enter cria; Esc desiste (quando já há cidade para voltar). */
function NovaCidade({ onCriada, onDesistir }: { onCriada: (id: string) => void; onDesistir?: () => void }) {
  const tituloId = useId()
  const campoId = useId()
  const [nome, setNome] = useState('')
  const [epoca, setEpoca] = useState<Epoca>(() => useMapStore.getState().map.epoca ?? 'medieval')
  const [moradores, setMoradores] = useState(MORADORES_PADRAO)
  const [noTeto, setNoTeto] = useState(false)
  useLayoutEffect(() => {
    document.getElementById(campoId)?.focus()
  }, [campoId])
  const criar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    const id = useAdventureStore.getState().criarCidade({ nome: nome.trim() === '' ? NOME_DA_CIDADE_PADRAO : nome, semente: '', epoca, moradores })
    setNoTeto(id === null)
    if (id !== null) onCriada(id)
  }
  const teclar = (evento: TeclaDoReact<HTMLFormElement>) => {
    if (evento.key !== 'Escape' || onDesistir === undefined) return
    evento.stopPropagation()
    onDesistir()
  }
  return (
    <form className="pop-nova pop-nova--cidade" aria-labelledby={tituloId} onSubmit={criar} onKeyDown={teclar}>
      <h3 className="pop-subtitulo" id={tituloId}>
        Cidade nova
      </h3>
      <CampoTexto id={campoId} rotulo="Nome" valor={nome} onChange={setNome} placeholder="Ex.: Vila do Vau" maxLength={60} />
      <CampoSeg rotulo="Época" opcoes={OPCOES_DA_EPOCA} valor={epoca} onChange={setEpoca} />
      <CampoNum rotulo="Moradores" valor={moradores} onChange={setMoradores} min={MORADORES_MIN} max={MORADORES_MAX} passo={passoDosMoradores(moradores)} nome="os moradores" />
      <AtalhosDaVila moradores={moradores} onEscolher={setMoradores} />
      <Acoes>
        <Botao variante="latao" tamanho="p" tipo="submit">
          Criar cidade
        </Botao>
        {onDesistir !== undefined && (
          <Botao variante="fantasma" tamanho="p" onClick={onDesistir}>
            Cancelar
          </Botao>
        )}
      </Acoes>
      {noTeto && (
        <p className="gr-nota" role="status">
          {AVISO_DO_TETO_DE_CIDADES}
        </p>
      )}
    </form>
  )
}

/** Nome, época e total da cidade, e apagar. Mudar o total não mexe nas zonas que já existem (decisão 4). */
function DadosDaCidade({ cidade }: { cidade: Cidade }) {
  const mudar = useAdventureStore.getState().mudarCidade
  const comNome = quantosComNome(cidade)
  return (
    <>
      <CampoDoNome rotulo="Nome" valor={cidade.nome} onChange={(nome) => mudar(cidade.id, { nome }, `cidade:${cidade.id}:nome`)} />
      <CampoSeg rotulo="Época" opcoes={OPCOES_DA_EPOCA} valor={cidade.epoca} onChange={(epoca) => mudar(cidade.id, { epoca })} />
      <Nota>A época muda os nomes e os ofícios de quem ainda não tem nome. Roupa, prédios e objetos seguem a época de cada cena.</Nota>
      <CampoNum
        rotulo="Moradores"
        valor={cidade.moradores}
        onChange={(moradores) => mudar(cidade.id, { moradores }, `cidade:${cidade.id}:moradores`)}
        min={MORADORES_MIN}
        max={MORADORES_MAX}
        passo={passoDosMoradores(cidade.moradores)}
        nome="os moradores"
      />
      <Nota>{LIMITES_DOS_MORADORES}</Nota>
      <ApagarComConfirmacao
        rotulo="Apagar cidade"
        pergunta={`Apagar ${cidade.nome || 'a cidade'}? Leva ${quantos(cidade.zonas.length, 'zona', 'zonas')} e ${quantos(comNome, 'pessoa com nome', 'pessoas com nome')}. Dá para desfazer.`}
        onApagar={() => useAdventureStore.getState().apagarCidade(cidade.id)}
      />
    </>
  )
}

/** Desfazer e Refazer da população: só o que foi feito nesta página, no mapa ou nas cidades. */
function DesfazerDaPopulacao() {
  const podeDesfazer = useDesfazerDaPagina(podeDesfazerNaPagina)
  const podeRefazer = useDesfazerDaPagina(podeRefazerNaPagina)
  return (
    <>
      <Balao texto="Desfazer na população" atalho="Ctrl Z">
        {(gatilho) => (
          <Botao variante="fantasma" tamanho="p" aria-label="Desfazer na população" {...gatilho} disabled={!podeDesfazer} onClick={() => void desfazerNaPagina()}>
            <IconeDoLivro nome="desfazer" />
            Desfazer
          </Botao>
        )}
      </Balao>
      <Balao texto="Refazer na população" atalho="Ctrl Y">
        {(gatilho) => (
          <Botao variante="fantasma" tamanho="p" aria-label="Refazer na população" {...gatilho} disabled={!podeRefazer} onClick={() => void refazerNaPagina()}>
            <IconeDoLivro nome="refazer" />
            Refazer
          </Botao>
        )}
      </Balao>
    </>
  )
}

/** O que a tecla do React e a da janela têm em comum. */
type Tecla = Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'shiftKey' | 'key' | 'target' | 'preventDefault' | 'stopPropagation'>

/**
 * Com o foco nesta página (fora de campo de texto), Ctrl+Z e Ctrl+Y desfazem a última coisa feita. Se ela é daqui, no mapa ou
 * nas cidades (`stores/desfazerDaPagina.ts`), o evento para aqui, antes do atalho da janela
 * (`doApp/useDeslizantesEDesfazer.ts`); se é do mapa, passa, e o atalho a desfaz. No campo de texto, o Ctrl+Z é do campo.
 */
function teclarNaPagina(evento: Tecla): void {
  if (!(evento.ctrlKey || evento.metaKey)) return
  const tecla = evento.key.toLowerCase()
  if (tecla !== 'z' && tecla !== 'y') return
  const alvo = evento.target
  if (!(alvo instanceof HTMLElement)) return
  if (!focoDeixaDesfazerGlobal(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
  const refazer = tecla === 'y' || evento.shiftKey
  if (!aVezEDaPagina(refazer ? 'desfeitos' : 'feitos')) return
  evento.preventDefault()
  evento.stopPropagation()
  if (refazer) refazerNaPagina()
  else desfazerNaPagina()
}

/**
 * Liga a página ao desfazer dela. O botão que some ao ser clicado ("Pôr moradores", "Apagar") leva o foco embora: a tecla
 * seguinte ainda é daqui, se o último clique foi aqui.
 */
function useDesfazerAqui(): RefObject<HTMLDivElement | null> {
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const pagina = raiz.current
    if (pagina === null) return undefined
    const largar = acompanharAPagina(pagina)
    let cliqueAqui = false
    const clicou = (evento: PointerEvent): void => {
      cliqueAqui = evento.target instanceof Node && pagina.contains(evento.target)
    }
    const teclou = (evento: KeyboardEvent): void => {
      if (cliqueAqui && document.activeElement === document.body) teclarNaPagina(evento)
    }
    window.addEventListener('pointerdown', clicou, true)
    window.addEventListener('keydown', teclou, true)
    return () => {
      largar()
      window.removeEventListener('pointerdown', clicou, true)
      window.removeEventListener('keydown', teclou, true)
    }
  }, [])
  return raiz
}

function ConteudoDaPopulacao() {
  const cidades = useAdventureStore(cidadesDaCampanha)
  const sessao = useAdventureStore(sessaoDaCampanha)
  const temHistorico = useDesfazerDaPagina((s) => podeDesfazerNaPagina(s) || podeRefazerNaPagina(s))
  const raiz = useDesfazerAqui()
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)
  // "Abrir na População" (parte 6, fatia c): a cidade da zona pedida vira a escolhida; a lista das zonas a abre.
  const pedida = useLivroDoMestreStore((state) => state.zonaPedida)
  const daPedida = pedida === null ? undefined : cidades.find((c) => c.zonas.some((z) => z.id === pedida))
  if (daPedida !== undefined && (daPedida.id !== escolhida || criando)) {
    setEscolhida(daPedida.id)
    setCriando(false)
  }
  const cidade = cidades.find((c) => c.id === escolhida) ?? cidades[0]
  const criada = (id: string) => {
    setEscolhida(id)
    setCriando(false)
  }
  return (
    <div ref={raiz} className="lb-zona gr-paginas pop" onKeyDown={teclarNaPagina}>
      {(sessao !== null || temHistorico) && (
        <div className="pop-topo">
          {sessao !== null && <p className="pop-sessao">Sessão {sessao}</p>}
          <span className="gr-empurra" />
          <DesfazerDaPopulacao />
        </div>
      )}
      {sessao !== null && (
        <GrupoAvancado rotulo="Corrigir a sessão">
          <CampoNum rotulo="Sessão" valor={sessao} onChange={(n) => useAdventureStore.getState().definirSessao(n)} min={1} max={SESSAO_MAX} nome="a sessão" />
          <Nota>{DICA_DA_SESSAO}</Nota>
        </GrupoAvancado>
      )}
      {cidade === undefined && !criando && (
        <div className="pop-vazia">
          <Nota>{SEM_CIDADE}</Nota>
          <Botao variante="latao" largo onClick={() => setCriando(true)}>
            <IconeDoLivro nome="mais" />
            Nova cidade
          </Botao>
        </div>
      )}
      {criando && <NovaCidade onCriada={criada} onDesistir={() => setCriando(false)} />}
      {cidade !== undefined && !criando && (
        <div className="pop-escolha">
          {cidades.length > 1 && <CampoSel rotulo="Cidade" opcoes={cidades.map((c) => ({ valor: c.id, rotulo: c.nome || NOME_DA_CIDADE_PADRAO }))} valor={cidade.id} onChange={setEscolhida} />}
          <Botao variante="fantasma" tamanho="p" onClick={() => setCriando(true)}>
            <IconeDoLivro nome="mais" />
            Nova cidade
          </Botao>
        </div>
      )}
      {cidade !== undefined && (
        <Fichas>
          <FichaDaPagina id="pop-cidade" titulo={cidade.nome || 'Cidade'} icone="casa" padrao resumo={NOME_DA_EPOCA[cidade.epoca]}>
            <DadosDaCidade key={cidade.id} cidade={cidade} />
          </FichaDaPagina>
          {EVENTOS_NA_CIDADE && <EventosDaCidade cidade={cidade} />}
          <OndeCadaUmEsta cidade={cidade} />
          <FichaDaPagina id="pop-zonas" titulo="Zonas" icone="chao" padrao resumo={quantos(cidade.zonas.length, 'zona', 'zonas')}>
            <ListaDasZonas key={cidade.id} cidade={cidade} />
          </FichaDaPagina>
          <GenteSemZona cidade={cidade} />
          <FichaDaPagina id="pop-censo" titulo="Censo" icone="grupo" padrao lazy resumo={`${quantosComNome(cidade)} com nome`}>
            <CensoDaCidade cidade={cidade} />
          </FichaDaPagina>
        </Fichas>
      )}
      {/* Quem mora onde é do mapa aberto, com ou sem cidade na campanha. */}
      <Fichas>
        <BairrosDestaCena />
        <CasasDaCena />
        <LojasDaCena />
      </Fichas>
    </div>
  )
}

/** O miolo lê a cidade inteira: só entra quando o mestre abre a ficha. */
const BairrosDaCena = lazy(() => import('./BairrosDaCena'))
function BairrosDestaCena() {
  const quantosHa = useMapStore((s) => s.map.cidade?.bairros.length ?? 0)
  if (quantosHa === 0) return null
  return (
    <FichaDaPagina id="pop-bairros" titulo="Bairros desta cena" icone="casa" padrao={false} lazy resumo={quantos(quantosHa, 'bairro', 'bairros')}>
      <Suspense fallback={null}><BairrosDaCena /></Suspense>
    </FichaDaPagina>
  )
}

/**
 * A ABA POPULAÇÃO do livro do mestre (Cidade viva, parte 2, B3; protótipo aprovado em 17/12/2026,
 * `docs/design/imersao/populacao/`): as cidades da campanha, as zonas de cada uma, o censo com quem tem nome e a
 * sessão. É da campanha (`Adventure.populacao`), não do mapa, e nada daqui vai aos jogadores. Fechada, a página não
 * monta o miolo: a aventura que muda não custa nada aqui.
 */
export function PaginaPopulacao() {
  const aberta = useLivroDoMestreStore((state) => state.pagina === 'populacao')
  return (
    <FolhaDoLivro pagina="populacao">
      <TituloDaPagina titulo="População" sub={SUB_DA_PAGINA} />
      {aberta && <ConteudoDaPopulacao />}
    </FolhaDoLivro>
  )
}

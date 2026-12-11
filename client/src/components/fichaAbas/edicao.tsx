/**
 * As abas da ficha em edição (Fase 3: saiu do FichaAbas.tsx): a lista editável de uma aba, o cartão editável e os
 * campos de escolha e de atributos dele.
 */
import { useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cartoesDaAba, NOME_DO_TEXTO_DE_ANTES, novoCartao, type CartaoDaFicha, type Personagem } from '../../lib/personagem'
import { abaTemCatalogo, cartaoDoCatalogo, itensDaAba, type ItemEscolhivel } from '../../lib/livroDeRegras'
import { abaDoSistema, type AbaDoSistema, type CampoDoCartao, type SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { EXTRAS_DA_EVOLUCAO, nomeDaNovaOpcao, sugestaoDeEvolucao, temExtrasDaEvolucao } from '../../lib/batalha/escolhaEEvolucao'
import { CAMPO_DO_ATRIBUTO_DO_ATAQUE, CAMPO_DO_DANO } from '../../lib/batalha/formula'
import { ABA_DAS_ARMAS, ABA_DAS_TECNICAS, CAMPO_DA_CAPACIDADE, CAMPO_DA_CATEGORIA } from '../../lib/batalha/leituraDaFicha'
import { cartaoMontado } from '../../lib/batalha/mecanica/leitura'
import { perdeuARegraAoSerTrazida } from '../../lib/batalha/mecanicasAMao'
import { CampoDeDano } from '../CampoDeDano'
import { avisoDoAtributoDoAtaque, avisoDoQueFicaGuardado, escolhaDoCampo, opcoesDoCampo, rotuloDoVazio, valorDaEscolha } from '../escolhaDeCampo'
import { EscolherDoLivro, type EstadoDaEscolha, type LivroDaFicha } from '../EscolherDoLivro'
import { TrazerDeOutraFicha } from '../TrazerDeOutraFicha'
import { CampoQueColaImagem } from '../CampoQueColaImagem'
import { CampoNumero, ImagemOuIniciais } from '../FichaPecas'
import { MecanicaLida, type QuemEditaAMecanica } from '../batalha/MecanicaDaTecnica'
import { HabilidadeNaFicha } from '../batalha/editor/HabilidadeNaFicha'
import { cartaoNovoNoEditor } from '../batalha/editor/emBranco'
import { camposGeradosDaAba } from '../../lib/batalha/mecanica/textoGerado'
import { AlcanceDoCartaoDeTexto } from '../batalha/alcance/AlcanceDoCartaoDeTexto'
import { FonteDaArmaContexto, SeloDaFonteDaArma } from '../fonteDaArma'
import { PecaDoMestreNaForma } from '../batalha/FormasDoMestre'
import { OcultaNoCartao, SeloDeOculta } from '../batalha/HabilidadeOculta'
import { armaQueNaoAtira, CartaoParaAbrirContexto } from './comum'

interface ListaEditavelProps {
  aba: AbaDoSistema
  sistema: SistemaDeRpg
  /** A ficha em edição: a prévia do Dano lê os atributos dela. */
  personagem: Personagem
  cartoes: CartaoDaFicha[]
  onChange: (cartoes: CartaoDaFicha[]) => void
  escolherImagem: () => Promise<string | null>
  /** Dentro de outro cartão (técnicas da transformação): botões menores, e sem "Escolher do livro". */
  aninhada?: boolean
  /** Dentro de uma arma (as balas): o Dano delas não oferece "Dano da Arma". */
  daArma?: boolean
  livro?: LivroDaFicha
  quemEditaAMecanica: QuemEditaAMecanica
  /** Fatia C7: o app do mestre esconde cartões dos jogadores (o site, não: lá o segredo subiria ao Lobby). */
  podeOcultar: boolean
  /** As fichas da pasta, para o "Trazer de outra ficha" (só na lista de cima das Habilidades). Ausente = sem o botão. */
  outrasFichas?: readonly Personagem[]
}

/** B22: quantos dos que vieram estão ocultos (o jogador vê "???" até o mestre revelar), com subcartões. */
function quantasOcultas(cartoes: readonly CartaoDaFicha[]): number {
  return cartoes.reduce((soma, cartao) => soma + (cartao.oculta === true ? 1 : 0) + quantasOcultas(cartao.subcartoes), 0)
}

/** O aviso que fica na aba depois de trazer: o que veio, de quem, que é cópia e (B22) se veio oculta. */
function avisoDoQueVeio(aba: AbaDoSistema, novos: readonly CartaoDaFicha[], deQuem: string): string {
  const ocultas = quantasOcultas(novos)
  const oculta = ocultas === 0 ? '' : ocultas === 1 && novos.length === 1 ? ' Veio oculta: o jogador vê "???" até você revelar.' : ` ${ocultas} vieram ocultas: o jogador vê "???" até você revelar.`
  if (novos.length === 1) return `${novos[0].nome} veio de ${deQuem}. É uma cópia: mudar aqui não muda a ficha de ${deQuem}.${oculta}`
  return `${novos.length} ${aba.nome.toLocaleLowerCase('pt-BR')} vieram de ${deQuem}. São cópias: mudar aqui não muda a ficha de ${deQuem}.${oculta}`
}

/** B15: o cartão que o Remover acabou de tirar, e onde ele estava, para o Desfazer devolver no mesmo lugar. */
interface CartaoRemovido {
  cartao: CartaoDaFicha
  indice: number
}

/** O nome do cartão para frase e leitor de tela; o sem nome (B14) não vira "Remover " vazio. */
function nomeParaFrase(cartao: CartaoDaFicha): string {
  const nome = cartao.nome.trim()
  return nome === '' ? 'o cartão sem nome' : nome
}

export function ListaEditavel({ aba, sistema, personagem, cartoes, onChange, escolherImagem, aninhada = false, daArma = false, livro, quemEditaAMecanica, podeOcultar, outrasFichas }: ListaEditavelProps) {
  // O cartão que acabou de nascer abre aberto; os outros ficam fechados numa linha cada. B20: todos os que nasceram
  // nesta edição seguem abertos (com um id só, criar o segundo fechava o primeiro no meio do preenchimento).
  // LC-2 (nº 7): o cartão do "Abrir a habilidade" nasce aberto, como o recém-criado, e rola até a vista uma vez.
  const cartaoParaAbrir = useContext(CartaoParaAbrirContexto)
  const indiceParaAbrir = aninhada || cartaoParaAbrir === null ? -1 : cartoes.findIndex((cartao) => cartao.id === cartaoParaAbrir)
  const [recemCriados, setRecemCriados] = useState<ReadonlySet<string>>(() => new Set(indiceParaAbrir < 0 || cartaoParaAbrir === null ? [] : [cartaoParaAbrir]))
  const caixaDosCartoes = useRef<HTMLDivElement>(null)
  const rolouAte = useRef(false)
  useEffect(() => {
    if (rolouAte.current || indiceParaAbrir < 0) return
    rolouAte.current = true
    const doCartao = caixaDosCartoes.current?.children[indiceParaAbrir]
    if (doCartao instanceof HTMLElement) doCartao.scrollIntoView({ block: 'center' })
  }, [indiceParaAbrir])
  const [removido, setRemovido] = useState<CartaoRemovido | null>(null)
  const nasceu = (id: string) => setRecemCriados((antes) => new Set(antes).add(id))
  // A habilidade nova do "+ Habilidade" nasce montada em branco e abre direto no editor (o protótipo aprovado).
  const [noEditor, setNoEditor] = useState<string | null>(null)
  const remover = (indice: number) => {
    const cartao = cartoes[indice]
    if (cartao === undefined) return
    setRemovido({ cartao, indice })
    onChange(cartoes.filter((_, j) => j !== indice))
  }
  const desfazerRemocao = () => {
    if (removido === null) return
    const novos = [...cartoes]
    novos.splice(Math.min(removido.indice, novos.length), 0, removido.cartao)
    onChange(novos)
    setRemovido(null)
  }
  const [escolhendo, setEscolhendo] = useState(false)
  const botaoDoLivro = useRef<HTMLButtonElement>(null)
  // "Trazer de outra ficha": os golpes que outra ficha da pasta já tem (pedido do mestre, 09/11/2026).
  const ofereceTrazer = !aninhada && outrasFichas !== undefined && aba.id === ABA_DAS_TECNICAS
  const [trazendo, setTrazendo] = useState(false)
  const [veio, setVeio] = useState<string | null>(null)
  const botaoDeTrazer = useRef<HTMLButtonElement>(null)
  const fecharTrazer = () => {
    setTrazendo(false)
    botaoDeTrazer.current?.focus()
  }
  const trazer = (novos: CartaoDaFicha[], deQuem: string) => {
    // Entram fechados, uma linha cada: já vêm prontos, e o aviso do que veio fica à vista logo abaixo.
    onChange([...cartoes, ...novos])
    setVeio(avisoDoQueVeio(aba, novos, deQuem))
    fecharTrazer()
  }
  // Os itens do catálogo da aba: no sistema (mestre, ou o livro do jogador que já chegou) ou ainda no mestre.
  const itens = itensDaAba(sistema.catalogos, aba.id)
  const noMestre = livro !== undefined && itens.length === 0 && abaTemCatalogo(livro.resumo, aba.id)
  const ofereceLivro = !aninhada && (itens.length > 0 || noMestre)
  const estadoDaEscolha: EstadoDaEscolha = !noMestre || livro.estado === 'pronto' ? 'pronto' : livro.estado === 'falhou' ? 'falhou' : 'chegando'
  const pedirLivro = () => {
    if (noMestre && (livro.estado === 'ausente' || livro.estado === 'falhou')) livro.pedir()
  }
  const fecharEscolha = () => {
    setEscolhendo(false)
    botaoDoLivro.current?.focus()
  }
  const escolher = (item: ItemEscolhivel) => {
    const cartao = cartaoDoCatalogo(aba, sistema, item)
    nasceu(cartao.id)
    onChange([...cartoes, cartao])
    fecharEscolha()
  }
  const trocar = (id: string, cartao: CartaoDaFicha) => onChange(cartoes.map((atual) => (atual.id === id ? cartao : atual)))
  // Construtor C8: só uma arma é a padrão; marcar uma desmarca as outras.
  const marcarPadrao = (id: string, marcar: boolean) =>
    onChange(
      cartoes.map((atual) => {
        const { armaPadrao: _antes, ...semPadrao } = atual
        return marcar && atual.id === id ? { ...semPadrao, armaPadrao: true } : semPadrao
      }),
    )
  const mover = (indice: number, delta: -1 | 1) => {
    const alvo = indice + delta
    if (alvo < 0 || alvo >= cartoes.length) return
    const novos = [...cartoes]
    novos[indice] = cartoes[alvo]
    novos[alvo] = cartoes[indice]
    onChange(novos)
  }
  const adicionar = () => {
    const vazio = novoCartao(aba.item)
    // Sem quem edite a mecânica (o site do Lobby), a habilidade nova segue no texto, como sempre.
    const cartao = aba.id === ABA_DAS_TECNICAS && quemEditaAMecanica !== 'ninguem' ? cartaoNovoNoEditor(vazio, quemEditaAMecanica, { personagem, sistema }) : vazio
    nasceu(cartao.id)
    if (cartao !== vazio) setNoEditor(cartao.id)
    onChange([...cartoes, cartao])
  }
  return (
    <div ref={caixaDosCartoes} className={`lb-cartoes-edit${aninhada ? ' lb-cartoes-edit--aninhada' : ''}`}>
      {cartoes.length === 0 && <p className="lb-ficha__vazio">{aba.vazio}</p>}
      {cartoes.map((cartao, indice) => (
        <CartaoEditavel
          key={cartao.id}
          cartao={cartao}
          aba={aba}
          sistema={sistema}
          personagem={personagem}
          daArma={daArma}
          aberto={recemCriados.has(cartao.id)}
          abrirNoEditor={noEditor === cartao.id}
          onChange={(novo) => trocar(cartao.id, novo)}
          onMarcarPadrao={!daArma && aba.id === ABA_DAS_ARMAS ? (marcar) => marcarPadrao(cartao.id, marcar) : undefined}
          onRemover={() => remover(indice)}
          onSubir={indice > 0 ? () => mover(indice, -1) : undefined}
          onDescer={indice < cartoes.length - 1 ? () => mover(indice, 1) : undefined}
          escolherImagem={escolherImagem}
          quemEditaAMecanica={quemEditaAMecanica}
          podeOcultar={podeOcultar}
        />
      ))}
      <div className="lb-cartoes-edit__botoes">
        <button type="button" className={`lb-btn${aninhada ? ' lb-btn--compact' : ''} lb-cartoes-edit__mais`} onClick={adicionar}>
          + {aba.item}
        </button>
        {ofereceLivro && (
          <button
            ref={botaoDoLivro}
            type="button"
            className="lb-btn lb-btn--ghost"
            aria-expanded={escolhendo}
            onClick={() => {
              if (escolhendo) {
                setEscolhendo(false)
                return
              }
              // Uma caixa de cada vez embaixo dos botões.
              setTrazendo(false)
              setEscolhendo(true)
              pedirLivro()
            }}
          >
            Escolher do livro
          </button>
        )}
        {ofereceTrazer && (
          <button
            ref={botaoDeTrazer}
            type="button"
            className="lb-btn lb-btn--ghost"
            aria-expanded={trazendo}
            onClick={() => {
              setEscolhendo(false)
              setVeio(null)
              setTrazendo(!trazendo)
            }}
          >
            Trazer de outra ficha
          </button>
        )}
      </div>
      {removido !== null && (
        <p className="lb-field__hint" role="status">
          {removido.cartao.nome.trim() === '' ? 'O cartão sem nome saiu da ficha.' : `${removido.cartao.nome} saiu da ficha.`}{' '}
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={desfazerRemocao}>
            Desfazer
          </button>
        </p>
      )}
      {veio !== null && !trazendo && (
        <p className="lb-trazer__veio" role="status">
          {veio}
        </p>
      )}
      {ofereceTrazer && trazendo && (
        <TrazerDeOutraFicha
          aba={aba}
          sistema={sistema}
          personagem={personagem}
          fichas={outrasFichas}
          nomesNaFicha={new Set(cartoes.map((cartao) => cartao.nome.trim().toLocaleLowerCase('pt-BR')))}
          onTrazer={trazer}
          onFechar={fecharTrazer}
        />
      )}
      {ofereceLivro && escolhendo && (
        <EscolherDoLivro
          aba={aba}
          sistema={sistema}
          itens={itens}
          estado={estadoDaEscolha}
          nomesNaFicha={new Set(cartoes.map((cartao) => cartao.nome.toLocaleLowerCase('pt-BR')))}
          onTentarDeNovo={pedirLivro}
          onEscolher={escolher}
          onFechar={fecharEscolha}
        />
      )}
    </div>
  )
}

/**
 * Tipos de habilidade F4: todas as técnicas da ficha (Habilidades e as de
 * dentro das transformações, ligadas ou não), para o "+ Evolução" sugerir o
 * "Evolui para" pelo nome.
 */
function tecnicasDaFicha(personagem: Personagem, sistema: SistemaDeRpg): CartaoDaFicha[] {
  const tecnicas = [...cartoesDaAba(personagem, ABA_DAS_TECNICAS)]
  for (const aba of sistema.abas) {
    if (aba.subcartoes?.aba !== ABA_DAS_TECNICAS) continue
    for (const cartao of cartoesDaAba(personagem, aba.id)) tecnicas.push(...cartao.subcartoes)
  }
  return tecnicas
}

interface CartaoEditavelProps {
  cartao: CartaoDaFicha
  aba: AbaDoSistema
  sistema: SistemaDeRpg
  personagem: Personagem
  /** Cartão de dentro de uma arma (bala). */
  daArma: boolean
  aberto: boolean
  /** A habilidade que acabou de nascer em branco: o editor abre sozinho. */
  abrirNoEditor: boolean
  onChange: (cartao: CartaoDaFicha) => void
  /** Construtor C8: na arma, marca esta como a padrão (e desmarca as outras). */
  onMarcarPadrao?: (marcar: boolean) => void
  onRemover: () => void
  onSubir: (() => void) | undefined
  onDescer: (() => void) | undefined
  escolherImagem: () => Promise<string | null>
  quemEditaAMecanica: QuemEditaAMecanica
  /** Fatia C7: o app do mestre esconde cartões dos jogadores (o site, não: lá o segredo subiria ao Lobby). */
  podeOcultar: boolean
}

function CartaoEditavel({ cartao, aba, sistema, personagem, daArma, aberto, abrirNoEditor, onChange, onMarcarPadrao, onRemover, onSubir, onDescer, escolherImagem, quemEditaAMecanica, podeOcultar }: CartaoEditavelProps) {
  const ehArma = !daArma && aba.id === ABA_DAS_ARMAS
  const semTiro = ehArma && armaQueNaoAtira(aba, cartao)
  // ARMAS-FONTE-UNICA §6: ligada ao livro, o Salvar da ficha leva a regra ao livro e às outras fichas; livro fechado, a mecânica só se lê.
  const fonteDe = useContext(FonteDaArmaContexto)
  const fonte = ehArma && fonteDe !== null && quemEditaAMecanica === 'mestre' ? fonteDe(cartao.itemId) : null
  const [erroDaImagem, setErroDaImagem] = useState<string | null>(null)
  const sub = aba.subcartoes === undefined ? undefined : abaDoSistema(sistema, aba.subcartoes.aba)
  const capacidadeGuardada = (cartao.campos[CAMPO_DA_CAPACIDADE] ?? '').trim().length > 0
  const guardadoSemTiro = semTiro ? avisoDoQueFicaGuardado(capacidadeGuardada, cartao.subcartoes.length) : null
  const trocarCampo = (campoId: string, valor: string) => onChange({ ...cartao, campos: { ...cartao.campos, [campoId]: valor } })
  const nomeId = useId()
  const semNome = cartao.nome.trim() === ''
  // B15: o cartão com mecânica (ou proposta) pede confirmação antes de sair; o Desfazer da lista devolve qualquer um.
  const [confirmando, setConfirmando] = useState(false)
  const temMecanica = cartao.mecanica !== undefined || cartao.mecanicaProposta !== undefined
  const pedirRemover = () => (temMecanica ? setConfirmando(true) : onRemover())
  // ED5: na técnica montada, os campos que a mecânica escreve (Ação, Tipo, Efeito, Custo, Tempo, Dano) só se leem aqui; quem muda é o editor.
  const montada = aba.id === ABA_DAS_TECNICAS && cartaoMontado(cartao)
  const gerados: ReadonlySet<string> = montada ? new Set(camposGeradosDaAba(sistema)) : new Set()
  const camposDaFrente = aba.campos.filter((campo) => !gerados.has(campo.id))
  const camposGerados = aba.campos.filter((campo) => gerados.has(campo.id))
  // D14 (uma coisa, um lugar): a técnica sem mecânica abre pelo editor novo (o papel e o "Abrir o editor", ou a proposta do
  // dono); o nome e o texto dela mudam lá, não aqui. Sem quem edite a mecânica (o site do Lobby), o cartão segue como sempre.
  const textoNoEditor = aba.id === ABA_DAS_TECNICAS && quemEditaAMecanica !== 'ninguem' && !montada
  // Tipos de habilidade F4: "+ Evolução" e "+ Opção" só nas técnicas; criam os extras com o nome que a batalha lê.
  const ehTecnica = aba.id === ABA_DAS_TECNICAS && aba.extras === true
  const jaEvolui = ehTecnica && temExtrasDaEvolucao(cartao)
  const [avisoDoExtra, setAvisoDoExtra] = useState<string | null>(null)
  const valoresDosExtras = useRef<(HTMLInputElement | null)[]>([])
  const focarNoExtra = useRef<number | null>(null)
  useEffect(() => {
    if (focarNoExtra.current === null) return
    valoresDosExtras.current[focarNoExtra.current]?.focus()
    focarNoExtra.current = null
  })
  const acrescentarEvolucao = () => {
    const sugestao = sugestaoDeEvolucao(cartao, tecnicasDaFicha(personagem, sistema))
    const para = sugestao?.nome.trim() ?? ''
    focarNoExtra.current = cartao.extras.length
    onChange({
      ...cartao,
      extras: [...cartao.extras, { nome: EXTRAS_DA_EVOLUCAO.texto, valor: '' }, { nome: EXTRAS_DA_EVOLUCAO.condicoes, valor: '' }, { nome: EXTRAS_DA_EVOLUCAO.para, valor: para }],
    })
    setAvisoDoExtra(
      para === ''
        ? 'Evolução: o texto do efeito evoluído. "Evolui para": o nome da técnica evoluída; vazio, evoluir troca o efeito por este texto. Vale só na batalha em que evoluir.'
        : `"Evolui para" sugerido pelo nome: ${para}. Na batalha ela fica apagada até alguém Evoluir esta; apague o valor se não for ela.`,
    )
  }
  const acrescentarOpcao = () => {
    const nome = nomeDaNovaOpcao(cartao)
    focarNoExtra.current = cartao.extras.length
    onChange({ ...cartao, extras: [...cartao.extras, { nome, valor: '' }] })
    setAvisoDoExtra(`${nome}: escreva o que ela faz (a opção 1 é o Efeito). Na batalha a mira pede uma ou outra, e o registro diz qual.`)
  }
  const pedirImagem = async () => {
    setErroDaImagem(null)
    try {
      const imagem = await escolherImagem()
      if (imagem !== null) onChange({ ...cartao, imagem })
    } catch (erro) {
      setErroDaImagem(erro instanceof Error ? erro.message : String(erro))
    }
  }

  const campoNaTela = (campo: CampoDoCartao): ReactNode =>
          semTiro && campo.id === CAMPO_DA_CAPACIDADE ? null : opcoesDoCampo(campo, sistema) !== undefined ? (
            <CampoDeEscolha
              key={campo.id}
              campo={campo}
              sistema={sistema}
              valor={cartao.campos[campo.id] ?? ''}
              casarComCategoria={ehArma && campo.id === CAMPO_DA_CATEGORIA}
              vazio={rotuloDoVazio(campo.id, cartao.campos)}
              aviso={campo.id === CAMPO_DA_CATEGORIA ? guardadoSemTiro : campo.id === CAMPO_DO_ATRIBUTO_DO_ATAQUE ? avisoDoAtributoDoAtaque(cartao.campos[campo.id] ?? '', sistema) : null}
              onChange={(valor) => trocarCampo(campo.id, valor)}
            />
          ) : campo.id === CAMPO_DO_DANO ? (
            <CampoDeDano
              key={campo.id}
              rotulo={campo.rotulo}
              campoId={campo.id}
              cartao={cartao}
              personagem={personagem}
              sistema={sistema}
              semDanoDaArma={ehArma || daArma}
              ehArma={ehArma}
              onChange={onChange}
            />
          ) : (
            <label key={campo.id} className="lb-field">
              <span className="lb-label">{campo.rotulo}</span>
              {campo.forma === 'linha' ? (
                <input className="lb-input" value={cartao.campos[campo.id] ?? ''} onChange={(event) => trocarCampo(campo.id, event.target.value)} />
              ) : (
                <textarea className="lb-input lb-textarea" value={cartao.campos[campo.id] ?? ''} onChange={(event) => trocarCampo(campo.id, event.target.value)} />
              )}
            </label>
          )

  const campoDoNome = (
    <div className="lb-field">
      <label className="lb-label" htmlFor={nomeId}>
        Nome
      </label>
      <input
        id={nomeId}
        className="lb-input"
        value={cartao.nome}
        aria-invalid={semNome || undefined}
        aria-describedby={semNome ? `${nomeId}-erro` : undefined}
        onChange={(event) => onChange({ ...cartao, nome: event.target.value })}
      />
      {semNome && (
        <span className="lb-field__error" id={`${nomeId}-erro`}>
          Dê um nome: sem ele a ficha não salva.
        </span>
      )}
    </div>
  )
  // A arma e a técnica de texto guardam o alcance no campo delas; na técnica de texto, ele fica com o resto do texto.
  const alcanceDeTexto = (aba.id === ABA_DAS_TECNICAS || ehArma) && cartao.mecanica === undefined && (
    <AlcanceDoCartaoDeTexto
      cartao={cartao}
      personagem={personagem}
      sistema={sistema}
      naArma={ehArma}
      podeMudar={quemEditaAMecanica !== 'ninguem' && fonte?.tipo !== 'livro' && fonte?.tipo !== 'semLivro'}
      {...(fonte?.tipo === 'livro' || fonte?.tipo === 'semLivro' ? { nota: 'Arma do livro: o alcance muda no livro (Biblioteca, página Itens).' } : {})}
      onChange={onChange}
    />
  )

  return (
    <details className="lb-cartao lb-cartao--edit" open={aberto}>
      <summary className="lb-cartao__resumo">
        <span className="lb-cartao__nome" data-sem-nome={semNome ? '' : undefined}>
          {semNome ? 'Sem nome ainda' : cartao.nome}
        </span>
        <SeloDeOculta cartao={cartao} />
        {fonte !== null && <SeloDaFonteDaArma fonte={fonte} />}
      </summary>
      <div className="lb-cartao__form">
        {!textoNoEditor && campoDoNome}
        {!textoNoEditor && camposDaFrente.map(campoNaTela)}
        {!textoNoEditor && camposGerados.length > 0 && (
          <details className="lb-cartao__grupo lb-cartao__texto-antigo">
            <summary className="lb-label">Texto do cartão (sai da mecânica)</summary>
            <p className="lb-field__hint">Com a mecânica montada, estes campos saem dela: para mudar, abra o editor.</p>
            <dl className="lb-cartao__gerados">
              {camposGerados.map((campo) => (
                <div key={campo.id}>
                  <dt className="lb-label">{campo.rotulo}</dt>
                  <dd>{(cartao.campos[campo.id] ?? '').trim() || '—'}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        {aba.id === ABA_DAS_TECNICAS && quemEditaAMecanica === 'mestre' && perdeuARegraAoSerTrazida(cartao) && (
          <p className="lb-field__hint" role="note">
            Esta técnica perdeu a regra programada ao ser trazida de outra ficha: na batalha ela vale só pelo texto. Traga de novo pelo "Trazer de outra ficha" para a regra voltar.
          </p>
        )}
        {aba.id === ABA_DAS_TECNICAS &&
          (quemEditaAMecanica === 'ninguem' ? (
            <MecanicaLida cartao={cartao} ficha={{ personagem, sistema }} />
          ) : (
            <HabilidadeNaFicha cartao={cartao} ficha={{ personagem, sistema }} quemEdita={quemEditaAMecanica} tecnicas={tecnicasDaFicha(personagem, sistema)} podeOcultar={podeOcultar} onChange={onChange} abrirAoNascer={abrirNoEditor} />
          ))}
        {ehArma && onMarcarPadrao !== undefined && (
          <div className="lb-field">
            <label className="lb-mec__marcar">
              <input type="checkbox" checked={cartao.armaPadrao === true} onChange={(event) => onMarcarPadrao(event.target.checked)} />
              <span>Arma padrão</span>
            </label>
            <span className="lb-field__hint">A técnica com Dano da Arma usa esta. Só uma arma da ficha é a padrão.</span>
          </div>
        )}
        {ehArma && fonte?.tipo === 'livro' && (
          <p className="lb-field__hint" role="note">
            Arma do livro: o que ela faz (mecânica, dano, efeito e balas) vale igual no livro, no Acervo e nas fichas ligadas. Salvar a ficha muda todos.
          </p>
        )}
        {ehArma &&
          (quemEditaAMecanica === 'ninguem' || fonte?.tipo === 'semLivro' ? (
            <>
              <MecanicaLida cartao={cartao} ficha={{ personagem, sistema }} />
              {fonte?.tipo === 'semLivro' && (
                <p className="lb-field__hint" role="note">
                  Arma ligada ao Acervo: o que ela faz vem do livro do sistema. Abra o livro (Biblioteca, página Itens) para mudar; mudar aqui voltaria ao que o livro diz.
                </p>
              )}
            </>
          ) : (
            // ED7: o editor novo, no modo arma (o Efeito em texto segue a mecânica dentro dele, pelo ponto único do texto gerado).
            <HabilidadeNaFicha cartao={cartao} ficha={{ personagem, sistema }} quemEdita={quemEditaAMecanica} tecnicas={tecnicasDaFicha(personagem, sistema)} podeOcultar={false} onChange={onChange} doQue="arma" />
          ))}
        {/* Fase F do alcance: o cartão sem mecânica montada (técnica de texto, arma só com o dano) guarda o alcance no campo dele. */}
        {!textoNoEditor && alcanceDeTexto}
        {aba.modificadores === true && <PecaDoMestreNaForma cartao={cartao} podeMudar={quemEditaAMecanica === 'mestre'} onChange={onChange} />}
        {podeOcultar && <OcultaNoCartao cartao={cartao} onChange={onChange} />}
        {aba.atributos === true && <EscolhaDeAtributos sistema={sistema} escolhidos={cartao.atributos} onChange={(atributos) => onChange({ ...cartao, atributos })} />}
        {aba.imagem === true && (
          <div className="lb-field">
            <span className="lb-label">Imagem</span>
            <CampoQueColaImagem
              className="lb-cartao__imagem-edit"
              rotulo={`Imagem de ${cartao.nome}: clique e cole com Ctrl+V`}
              onImagem={(imagem) => onChange({ ...cartao, imagem })}
              onAviso={setErroDaImagem}
            >
              <div className="lb-cartao__imagem"><ImagemOuIniciais imagem={cartao.imagem} nome={cartao.nome} /></div>
              <button type="button" className="lb-btn lb-btn--compact" onClick={() => void pedirImagem()}>
                {cartao.imagem === null ? 'Escolher imagem…' : 'Trocar imagem…'}
              </button>
              {cartao.imagem !== null && (
                <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => onChange({ ...cartao, imagem: null })}>
                  Tirar
                </button>
              )}
            </CampoQueColaImagem>
            {erroDaImagem !== null && (
              <p className="lb-field__error" role="alert">
                {erroDaImagem}
              </p>
            )}
          </div>
        )}
        {aba.modificadores === true && (
          <fieldset className="lb-cartao__grupo">
            <legend className="lb-label">Modificadores</legend>
            {cartao.modificadores.map((mod, i) => (
              <div key={i} className="lb-cartao__par">
                <select
                  className="lb-input"
                  aria-label={`Atributo do modificador ${i + 1}`}
                  value={mod.atributo}
                  onChange={(event) => onChange({ ...cartao, modificadores: cartao.modificadores.map((atual, j) => (j === i ? { ...atual, atributo: event.target.value } : atual)) })}
                >
                  {opcoesDeAtributo(alvosDeModificador(sistema), mod.atributo).map((atributo) => (
                    <option key={atributo.id} value={atributo.id}>
                      {atributo.nome}
                    </option>
                  ))}
                </select>
                <CampoNumero
                  rotulo={`Pontos do modificador ${i + 1}`}
                  valor={mod.delta}
                  onChange={(delta) => onChange({ ...cartao, modificadores: cartao.modificadores.map((atual, j) => (j === i ? { ...atual, delta } : atual)) })}
                />
                <button
                  type="button"
                  className="lb-btn lb-btn--ghost lb-btn--compact"
                  aria-label={`Tirar o modificador ${i + 1}`}
                  onClick={() => onChange({ ...cartao, modificadores: cartao.modificadores.filter((_, j) => j !== i) })}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="lb-btn lb-btn--compact lb-cartao__acrescentar"
              disabled={sistema.atributos.length === 0}
              onClick={() => onChange({ ...cartao, modificadores: [...cartao.modificadores, { atributo: sistema.atributos[0]?.id ?? '', delta: 0 }] })}
            >
              + Modificador
            </button>
          </fieldset>
        )}
        {aba.extras === true && (
          <fieldset className="lb-cartao__grupo">
            <legend className="lb-label">Campos extras</legend>
            {/* O "Texto de antes" é o guardado do Desmontar: não é campo para ler nem para mexer à mão (a volta deixaria de achá-lo). */}
            {cartao.extras.map((extra, i) => extra.nome === NOME_DO_TEXTO_DE_ANTES ? null : (
              <div key={i} className="lb-cartao__par">
                <input
                  className="lb-input"
                  aria-label={`Nome do campo extra ${i + 1}`}
                  placeholder="Nome"
                  value={extra.nome}
                  onChange={(event) => onChange({ ...cartao, extras: cartao.extras.map((atual, j) => (j === i ? { ...atual, nome: event.target.value } : atual)) })}
                />
                <input
                  ref={(elemento) => {
                    valoresDosExtras.current[i] = elemento
                  }}
                  className="lb-input"
                  aria-label={extra.nome.trim() === '' ? `Valor do campo extra ${i + 1}` : `Valor de ${extra.nome.trim()}`}
                  placeholder="Valor"
                  value={extra.valor}
                  onChange={(event) => onChange({ ...cartao, extras: cartao.extras.map((atual, j) => (j === i ? { ...atual, valor: event.target.value } : atual)) })}
                />
                <button
                  type="button"
                  className="lb-btn lb-btn--ghost lb-btn--compact"
                  aria-label={`Tirar o campo extra ${i + 1}`}
                  onClick={() => onChange({ ...cartao, extras: cartao.extras.filter((_, j) => j !== i) })}
                >
                  ×
                </button>
              </div>
            ))}
            <div className="lb-cartao__acrescentar-linha">
              <button type="button" className="lb-btn lb-btn--compact lb-cartao__acrescentar" onClick={() => onChange({ ...cartao, extras: [...cartao.extras, { nome: '', valor: '' }] })}>
                + Campo
              </button>
              {ehTecnica && (
                <>
                  <button
                    type="button"
                    className="lb-btn lb-btn--ghost lb-btn--compact"
                    disabled={jaEvolui}
                    title={jaEvolui ? 'Já tem os campos da evolução' : 'Cria "Evolução", "Condições da evolução" e "Evolui para"'}
                    onClick={acrescentarEvolucao}
                  >
                    + Evolução
                  </button>
                  <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" title={`Cria "${nomeDaNovaOpcao(cartao)}": um ou outro na batalha`} onClick={acrescentarOpcao}>
                    + Opção
                  </button>
                </>
              )}
            </div>
            {/* B09 (SISTEMA.md §8): na técnica montada a opção e a evolução não mexem nas peças; o aviso não promete o que não faz. */}
            {ehTecnica && cartao.mecanica !== undefined && (
              <p className="lb-field__hint">Na técnica montada, "+ Opção" e "+ Evolução" só mudam o texto do registro: o golpe segue as peças da mecânica.</p>
            )}
            {avisoDoExtra !== null && (
              <p className="lb-field__hint" role="status">
                {avisoDoExtra}
              </p>
            )}
          </fieldset>
        )}
        {sub !== undefined && aba.subcartoes !== undefined && !semTiro && (
          <fieldset className="lb-cartao__grupo">
            <legend className="lb-label">{aba.subcartoes.rotulo}</legend>
            <ListaEditavel
              aba={sub}
              sistema={sistema}
              personagem={personagem}
              cartoes={cartao.subcartoes}
              onChange={(subcartoes) => onChange({ ...cartao, subcartoes })}
              escolherImagem={escolherImagem}
              aninhada
              daArma={ehArma}
              quemEditaAMecanica={quemEditaAMecanica}
              podeOcultar={podeOcultar}
            />
          </fieldset>
        )}
        <div className="lb-cartao__acoes">
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={onSubir === undefined} onClick={onSubir}>
            Subir
          </button>
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={onDescer === undefined} onClick={onDescer}>
            Descer
          </button>
          {!confirmando && (
            <button type="button" className="lb-btn lb-btn--danger lb-btn--compact" aria-label={`Remover ${nomeParaFrase(cartao)}`} onClick={pedirRemover}>
              Remover
            </button>
          )}
        </div>
        {confirmando && (
          <div className="lb-cartao__acoes" role="group" aria-label={`Confirmar remover ${nomeParaFrase(cartao)}`}>
            <span className="lb-field__hint">Remover {semNome ? 'este cartão' : cartao.nome} e a mecânica montada nele?</span>
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
            <button type="button" className="lb-btn lb-btn--danger lb-btn--compact" onClick={onRemover}>
              Remover
            </button>
          </div>
        )}
      </div>
    </details>
  )
}

interface CampoDeEscolhaProps {
  campo: CampoDoCartao
  /** O sistema da ficha: o "Soma no ataque" lista os atributos dele. */
  sistema: SistemaDeRpg
  valor: string
  /** A Categoria da arma: "arma de fogo" casa com De fogo, como a batalha lê. */
  casarComCategoria: boolean
  /** O texto da opção vazia ("—"; no Tipo da habilidade, o que a Ação deduz). */
  vazio: string
  /** Frase embaixo da caixa (o que ficou guardado fora da tela); `null` = nenhuma. */
  aviso: string | null
  onChange: (valor: string) => void
}

/** Campo com lista fechada (`opcoesDoCampo`): caixa de escolha com "—" para vazio, que guarda o texto da opção. */
function CampoDeEscolha({ campo, sistema, valor, casarComCategoria, vazio, aviso, onChange }: CampoDeEscolhaProps) {
  const caixaId = useId()
  const avisoId = useId()
  const escolha = escolhaDoCampo(opcoesDoCampo(campo, sistema) ?? [], valorDaEscolha(campo.id, valor, sistema), casarComCategoria, vazio)
  // Rótulo por `htmlFor`, não envolvendo: o aviso fica fora do nome da caixa e entra só como descrição.
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={caixaId}>
        {campo.rotulo}
      </label>
      <select id={caixaId} className="lb-input" value={escolha.selecionada} aria-describedby={aviso === null ? undefined : avisoId} onChange={(event) => onChange(event.target.value)}>
        {escolha.opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
      {aviso !== null && (
        <p className="lb-field__hint" id={avisoId}>
          {aviso}
        </p>
      )}
    </div>
  )
}

/**
 * O que um modificador de transformação pode mexer: os atributos e o MÁXIMO
 * dos recursos de atual e máximo ("HP máximo +100" na forma híbrida).
 */
function alvosDeModificador(sistema: SistemaDeRpg): { id: string; nome: string }[] {
  return [
    ...sistema.atributos.map((atributo) => ({ id: atributo.id, nome: atributo.nome })),
    ...sistema.recursos.filter((recurso) => recurso.atualEMaximo === true).map((recurso) => ({ id: recurso.id, nome: `${recurso.nome} máximo` })),
  ]
}

/** Os alvos conhecidos e, se for o caso, o do arquivo que o sistema não conhece — o `select` não troca o valor sozinho. */
function opcoesDeAtributo(conhecidos: readonly { id: string; nome: string }[], atual: string): { id: string; nome: string }[] {
  return conhecidos.some((alvo) => alvo.id === atual) ? [...conhecidos] : [...conhecidos, { id: atual, nome: atual }]
}

function EscolhaDeAtributos({ sistema, escolhidos, onChange }: { sistema: SistemaDeRpg; escolhidos: string[]; onChange: (atributos: string[]) => void }) {
  return (
    <fieldset className="lb-cartao__grupo">
      <legend className="lb-label">Atributos</legend>
      <div className="lb-cartao__atributos">
        {sistema.atributos.map((atributo) => {
          const marcado = escolhidos.includes(atributo.id)
          return (
            <button
              key={atributo.id}
              type="button"
              className="lb-ficha__chip lb-ficha__chip--botao"
              aria-pressed={marcado}
              title={atributo.nome}
              onClick={() => onChange(marcado ? escolhidos.filter((id) => id !== atributo.id) : [...escolhidos, atributo.id])}
            >
              {atributo.abreviacao}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

import { lazy, Suspense, useCallback, useContext, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ABA_DOS_ITENS } from '../lib/livros/coisaERegra'
import { InventarioDaFicha } from './InventarioDaFicha'
import { comLimiteDeArmas, EquipamentoDaFicha, type AcoesDoPente } from './EquipamentoDaFicha'
import { itensDaTecnica } from '../lib/itens/itensDaTecnica'
import { camposVisiveis, cartoesDaAba, paragrafosDoCartao, type CartaoDaFicha, type Modificador, type Personagem } from '../lib/personagem'
import { abaDoSistema, type AbaDoSistema, type SistemaDeRpg } from '../lib/sistemaDeRpg'
import type { Ajuste } from '../lib/ajusteDaFicha'
import { CAMPO_DO_DANO } from '../lib/batalha/formula'
import { ABA_DAS_ARMAS, ABA_DAS_BALAS, ABA_DAS_TECNICAS, ehOverload, CAMPO_DA_ACAO, CAMPO_DA_CAPACIDADE, CAMPO_DA_CATEGORIA, CAMPO_DO_CUSTO, CAMPO_DO_EFEITO, CAMPO_DO_TEMPO } from '../lib/batalha/leituraDaFicha'
import { pecasDoCartao } from '../lib/batalha/mecanica/leitura'
import { rotuloDaCategoria } from './escolhaDeCampo'
import type { LivroDaFicha } from './EscolherDoLivro'
import { MecanicaLida, type QuemEditaAMecanica } from './batalha/MecanicaDaTecnica'
import { CAMPOS_GERADOS_DA_FORMA } from '../lib/batalha/mecanica/textoGerado'
import { formaDecididaPeloMestre } from '../lib/batalha/mecanica/formaDoMestre'
import { CAMPO_DO_GRUPO } from '../lib/batalha/transformacao'
import { ABA_DAS_TRANSFORMACOES } from '../lib/livros/catalogo'
import { ImagemDoCartao } from './habilidades/ImagemDoCartao'
import { FonteDaArmaContexto, SeloDaFonteDaArma } from './fonteDaArma'
import type { CarriedItem } from '../types/map'
import { quantidadeDe } from '../lib/items'
import { CartoesOcultos, SeloDeOculta } from './batalha/HabilidadeOculta'
import { ocultasDaAba } from '../lib/habilidadeOculta'
import { MexerNaFicha, type FichaQueSeMexe } from './batalha/acumulador/mexerNaFicha'
import { ListaDeHabilidades } from './habilidades/ListaDeHabilidades'
import { abasDaLista, filtroDaAba, linhasDaLista, ocultasDaLista, quantosNaLista } from './habilidades/listaDaFicha'
import { armaQueNaoAtira, CartaoParaAbrirContexto } from './fichaAbas/comum'
import { ListaEditavel } from './fichaAbas/edicao'
export { CartaoParaAbrirContexto } from './fichaAbas/comum'

/** Fase 3: o Testar pesa o motor da batalha inteiro; só carrega quando alguém abre. */
const PainelDeEnsaio = lazy(() => import('./ensaio/PainelDeEnsaio').then((modulo) => ({ default: modulo.PainelDeEnsaio })))

/**
 * As abas da ficha de personagem (Habilidades, Perícias...): os cartões de
 * cada uma, lidos ou editados. Tudo vem do molde da aba no sistema
 * (`AbaDoSistema`): esta tela não sabe o que é uma "habilidade".
 */

export interface FichaAbasProps {
  personagem: Personagem
  sistema: SistemaDeRpg
  editando: boolean
  onChange: (personagem: Personagem) => void
  escolherImagem: () => Promise<string | null>
  /** O livro que vem à parte (o jogador pede ao mestre); ausente = os catálogos vêm no próprio `sistema`. */
  livro?: LivroDaFicha
  /** Fora da edição: o "Ativar" da transformação liga e desliga na hora. Ausente = só lê. */
  onAjustar?: (ajuste: Ajuste) => void
  /**
   * Transformações, rodada 2 (rede-1): o personagem está na ordem da batalha; a forma liga e desliga só pelo menu da
   * batalha (o host recusa o pedido da ficha), então o cartão sai sem o botão "Ativar" (a ligada diz "Ativa").
   */
  formasPeloMenu?: boolean
  /**
   * Construtor de mecânicas C2 (decisão 1 do mestre): o mestre grava a mecânica
   * da técnica; o dono da ficha monta uma proposta que o mestre aceita. Padrão: mestre.
   */
  quemEditaAMecanica?: QuemEditaAMecanica
  /** Fatia C7: só o mestre revela um cartão oculto, com um clique fora da edição. Ausente = sem o botão. */
  onRevelar?: (cartaoId: string) => void
  /**
   * As fichas da mesma pasta (jogadores e NPCs), para o "Trazer de outra ficha"
   * das Habilidades em edição. Só o app do mestre passa: ele é quem tem todas.
   * Ausente = sem o botão.
   */
  outrasFichas?: readonly Personagem[]
  /**
   * Fase 5: o INVENTÁRIO de quem olha (a mochila com as ações do mestre ou do
   * jogador), mostrado DENTRO da aba Itens. Ausente = a mochila da ficha, só leitura.
   */
  inventario?: ReactNode
  /**
   * A mochila do BONECO quando ele é o dono dela (a aventura ainda não passou a
   * mochila para a ficha: `mochilaMigrada` ausente). A aba conta esta, e a
   * edição não troca o `inventario` pelo rascunho: a cópia da ficha não vale
   * (mostrava "Inventário 0" com as Balas de prata no token), e o "+ Adicionar"
   * e o "Usar" seguem indo ao boneco. Ausente = a ficha é a dona.
   */
  mochilaDoBoneco?: readonly CarriedItem[]
  /**
   * Na edição: o que o Salvar vai deixar na mochila do dono (`mochilaDoSalvar`:
   * a de agora mais as vagas que esta edição pôs). A aba conta esta e a grade a
   * mostra, só para ler, com o aviso de salvar. Ausente = a do rascunho com a
   * ficha dona; com o boneco dono, a grade dele, viva.
   */
  mochilaDaEdicao?: readonly CarriedItem[]
  /**
   * Itens refeitos (E4b): o "Armas por batalha" da aba "Mochila e equipamento", gravado na hora
   * (fora da edição; na edição vai para o rascunho). Só o app do mestre passa. Ausente = só lê.
   */
  onLimiteDeArmas?: (limite: number | null) => void
  /**
   * O pente da arma equipada, no cartão do alto da aba "Mochila e equipamento": o Recarregar fora da
   * batalha (o mestre e o jogador dono) e, do mestre, o ajuste à mão e o "Editar arma". Fora da edição
   * (na edição a mochila é a do rascunho, que o Salvar grava). Ausente = o cartão só lê.
   */
  penteDoEquipado?: AcoesDoPente
}

/** A aba que junta Armas e Itens (E4b): não é do molde do sistema, então tem um id que nenhuma aba dele usa. */
const ABA_DA_MOCHILA = '__mochila-e-equipamento'
const NOME_DA_ABA_DA_MOCHILA = 'Mochila e equipamento'

/**
 * UM INVENTÁRIO SÓ (Fase 5, decisão 2 do mestre de 15/11): a mochila da ficha.
 * Mostra o inventário de quem olha (`inventario`, com as ações do mestre ou do
 * jogador) ou, sem ele, a mochila da ficha só para ler. Os cartões das abas
 * Armas e Itens de antes não aparecem mais: a conversão ao abrir já os levou
 * para a mochila (ITENS REFEITOS E1), e o arquivo os guarda para ela (E7).
 */
function MochilaNaAbaItens({
  personagem,
  inventario,
  editando,
  donoEhOBoneco,
  mochilaDaEdicao,
}: {
  personagem: Personagem
  inventario: ReactNode | undefined
  editando: boolean
  /** O boneco é o dono da mochila: na edição a grade continua o `inventario`, até haver vaga esperando o Salvar. */
  donoEhOBoneco: boolean
  /** Na edição, o que o Salvar vai deixar na mochila do dono; ausente = a do rascunho (ou, com o boneco dono, a dele). */
  mochilaDaEdicao: readonly CarriedItem[] | undefined
}) {
  // Na edição, com a FICHA dona da mochila, a grade é a do RASCUNHO, a mesma que a aba conta (pedido de 16/11/2026).
  // Com o BONECO dono, o rascunho é a cópia da ficha, que não vale: a grade continua a dele, com as ações, até haver
  // vaga esperando o Salvar. A grade da edição é o que o Salvar vai deixar (`mochilaDaEdicao`): o item que chegou com a
  // janela aberta aparece já.
  const daEdicao = editando ? mochilaDaEdicao : undefined
  const rascunhoNaGrade = editando && (daEdicao !== undefined || !donoEhOBoneco)
  const grade = rascunhoNaGrade ? (
    <InventarioDaFicha itens={daEdicao ?? personagem.mochila ?? []} vazio="Nada na mochila. O mestre dá itens pelo Acervo ou pelo livro." />
  ) : (
    (inventario ?? <InventarioDaFicha itens={personagem.mochila ?? []} vazio="Nada na mochila. O mestre dá itens pelo Acervo ou pelo livro." />)
  )
  return (
    <div className="lb-ficha__mochila-na-aba">
      {grade}
      {rascunhoNaGrade && inventario !== undefined && <p className="lb-ficha__vazio">Salve a ficha para usar, editar ou tirar itens da mochila.</p>}
    </div>
  )
}

export function FichaAbas({
  personagem,
  sistema,
  editando,
  onChange,
  escolherImagem,
  livro,
  onAjustar,
  formasPeloMenu,
  quemEditaAMecanica = 'mestre',
  onRevelar,
  outrasFichas,
  inventario,
  mochilaDoBoneco,
  mochilaDaEdicao,
  onLimiteDeArmas,
  penteDoEquipado,
}: FichaAbasProps) {
  const idBase = useId()
  // SISTEMA DE ITENS REFEITO (E4b): com Armas ou Itens no molde, as duas abas saem e entra "Mochila e equipamento", no fim
  // (protótipo aprovado, tela G). As balas moravam no cartão da arma: a aba delas sai junto.
  const comMochila = sistema.abas.some((aba) => aba.id === ABA_DAS_ARMAS || aba.id === ABA_DOS_ITENS)
  const abaDosItens = sistema.abas.find((aba) => aba.id === ABA_DOS_ITENS)
  const abas = sistema.abas.filter((aba) =>
    comMochila ? aba.id !== ABA_DAS_ARMAS && aba.id !== ABA_DOS_ITENS && aba.id !== ABA_DAS_BALAS : aba.id !== ABA_DAS_BALAS || cartoesDaAba(personagem, aba.id).length > 0,
  )
  const botoes = [...abas.map((aba) => ({ id: aba.id, nome: aba.nome })), ...(comMochila ? [{ id: ABA_DA_MOCHILA, nome: NOME_DA_ABA_DA_MOCHILA }] : [])]
  const cartaoParaAbrir = useContext(CartaoParaAbrirContexto)
  const [ativaId, setAtivaId] = useState(() => abas.find((aba) => cartaoParaAbrir !== null && cartoesDaAba(personagem, aba.id).some((cartao) => cartao.id === cartaoParaAbrir))?.id ?? botoes[0]?.id ?? '')
  const refs = useRef(new Map<string, HTMLButtonElement>())
  // ED6: o mestre editando: o "+N <acumulador>" do editor da técnica grava no cartão do acumulador, outro cartão.
  const mestreEditando = editando && quemEditaAMecanica === 'mestre'
  const fichaQueSeMexe = useMemo<FichaQueSeMexe | null>(() => (mestreEditando ? { personagem, mudar: onChange } : null), [mestreEditando, personagem, onChange])
  const naMochila = comMochila && (ativaId === ABA_DA_MOCHILA || abas.length === 0)
  const ativa = abas.find((aba) => aba.id === ativaId) ?? abas[0]
  if (ativa === undefined && !naMochila) return <p className="lb-ficha__vazio">Este sistema não tem abas.</p>
  const idAtivo = naMochila ? ABA_DA_MOCHILA : (ativa?.id ?? '')

  // Setas andam entre as abas, Home/End vão às pontas: o padrão de abas da WAI-ARIA.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const ids = botoes.map((aba) => aba.id)
    const at = ids.indexOf(ativaId)
    const alvo =
      event.key === 'ArrowRight' ? ids[(at + 1) % ids.length] : event.key === 'ArrowLeft' ? ids[(at - 1 + ids.length) % ids.length] : event.key === 'Home' ? ids[0] : event.key === 'End' ? ids[ids.length - 1] : undefined
    if (alvo === undefined) return
    event.preventDefault()
    setAtivaId(alvo)
    refs.current.get(alvo)?.focus()
  }

  // A mochila que a aba conta é a mesma que a grade mostra: a do Salvar na edição, senão a do dono.
  const mochilaContada = editando && mochilaDaEdicao !== undefined ? mochilaDaEdicao : (mochilaDoBoneco ?? personagem.mochila)
  // Na edição, o "Armas por batalha" vai para o rascunho (o Salvar grava); fora dela, quem passou grava na hora.
  const mudarLimite = editando ? (limite: number | null) => onChange(comLimiteDeArmas(personagem, limite)) : onLimiteDeArmas

  return (
    <div className="lb-ficha__abas">
      <div className="lb-ficha__abas-lista" role="tablist" aria-label={`Abas da ficha de ${personagem.nome}`} onKeyDown={onKeyDown}>
        {botoes.map((aba) => {
          // Fatia C7: o "???" que o mestre escondeu conta na aba do jogador, como um cartão.
          // E4b: a aba da mochila conta as vagas da mochila do dono, a mesma que a grade mostra.
          // Rework das habilidades (E7): Habilidades conta a lista única (as formas também); Transformações, o filtro das formas.
          const filtro = filtroDaAba(sistema, aba.id)
          const quantos =
            aba.id === ABA_DA_MOCHILA
              ? // Somando as pilhas, como o "Inventário N" da grade (conserto de 16/11; o E4b contava as vagas).
                (mochilaContada ?? []).reduce((soma, item) => soma + quantidadeDe(item), 0)
              : filtro === null
                ? cartoesDaAba(personagem, aba.id).length + ocultasDaAba(personagem, aba.id)
                : quantosNaLista(personagem, filtro) + ocultasDaLista(personagem, filtro)
          return (
            <button
              key={aba.id}
              ref={(el) => {
                if (el === null) refs.current.delete(aba.id)
                else refs.current.set(aba.id, el)
              }}
              type="button"
              role="tab"
              id={`${idBase}-aba-${aba.id}`}
              className="lb-ficha__aba"
              aria-selected={aba.id === idAtivo}
              aria-controls={`${idBase}-painel`}
              tabIndex={aba.id === idAtivo ? 0 : -1}
              onClick={() => setAtivaId(aba.id)}
            >
              {aba.nome}
              {quantos > 0 && <span className="lb-ficha__aba-conta">{quantos}</span>}
            </button>
          )
        })}
      </div>
      <MexerNaFicha.Provider value={fichaQueSeMexe}>
      <div id={`${idBase}-painel`} className="lb-ficha__painel" role="tabpanel" aria-labelledby={`${idBase}-aba-${idAtivo}`}>
        {naMochila ? (
          <>
            <EquipamentoDaFicha personagem={personagem} itens={mochilaContada ?? []} onLimite={mudarLimite} pente={editando ? undefined : penteDoEquipado} />
            {abaDosItens !== undefined ? (
              <MochilaNaAbaItens
                personagem={personagem}
                inventario={inventario}
                editando={editando}
                donoEhOBoneco={mochilaDoBoneco !== undefined}
                mochilaDaEdicao={mochilaDaEdicao}
              />
            ) : (
              // Sem a aba Itens no molde (só Armas): a mochila do dono, com as ações do mestre fora da edição, como sob o bloco antes.
              ((editando ? undefined : inventario) ?? <InventarioDaFicha itens={mochilaContada ?? []} vazio="Nada na mochila. O mestre dá itens pelo Acervo ou pelo livro." />)
            )}
          </>
        ) : (
          ativa !== undefined && (
            <>
              <CartoesDaAba
                aba={ativa}
                sistema={sistema}
                personagem={personagem}
                editando={editando}
                onChange={onChange}
                escolherImagem={escolherImagem}
                livro={livro}
                onAjustar={onAjustar}
                formasPeloMenu={formasPeloMenu}
                quemEditaAMecanica={quemEditaAMecanica}
                onRevelar={onRevelar}
                outrasFichas={outrasFichas}
              />
            </>
          )
        )}
      </div>
      </MexerNaFicha.Provider>
    </div>
  )
}

/**
 * Os itens que a habilidade gasta ou exige (E4b), com a contagem da mochila da ficha: "Gasta 1 Kit
 * Médico · tem 3". Falta item = a peça fica apagada, como no protótipo. Técnica sem item: nada.
 */
function ItensDaHabilidade({ cartao, personagem }: { cartao: CartaoDaFicha; personagem: Personagem }) {
  const itens = itensDaTecnica(cartao, personagem)
  if (itens.length === 0) return null
  return (
    <ul className="lb-cartao__itens" aria-label="Itens que a habilidade usa">
      {itens.map((item) => {
        const tem = item.tem >= item.n
        return (
          <li key={item.id} className="lb-cartao__item" data-ok={tem ? 'sim' : 'nao'}>
            {item.ou ? 'ou ' : ''}
            {item.gasta ? 'Gasta' : 'Exige'} {item.n} {item.nome}
            <span className="lb-cartao__item-tem">
              {' · '}
              {tem ? `tem ${item.tem}` : item.tem === 0 ? 'falta na mochila' : `tem só ${item.tem}`}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

interface CartoesDaAbaProps {
  aba: AbaDoSistema
  sistema: SistemaDeRpg
  personagem: Personagem
  editando: boolean
  onChange: (personagem: Personagem) => void
  escolherImagem: () => Promise<string | null>
  livro?: LivroDaFicha
  onAjustar?: (ajuste: Ajuste) => void
  formasPeloMenu?: boolean
  quemEditaAMecanica: QuemEditaAMecanica
  onRevelar?: (cartaoId: string) => void
  outrasFichas?: readonly Personagem[]
}

/** Os cartões de uma aba do molde: a lista que edita, ou os cartões lidos com os "???" do mestre. */
function CartoesDaAba({ aba, sistema, personagem, editando, onChange, escolherImagem, livro, onAjustar, formasPeloMenu, quemEditaAMecanica, onRevelar, outrasFichas }: CartoesDaAbaProps) {
  // Rodada 2 (rede-1): na ordem da batalha, o cartão que liga fica sem o botão (a forma vai pelo menu da batalha).
  const ligarPelaFicha = formasPeloMenu === true ? undefined : onAjustar
  // Rework das habilidades (E7): Habilidades e Transformações são UMA lista (Transformações é o filtro das formas).
  const filtro = filtroDaAba(sistema, aba.id)
  const abasJuntas = abasDaLista(sistema)
  if (filtro !== null && abasJuntas !== null) {
    if (editando) {
      return (
        <ListaDeHabilidades
          key={aba.id}
          filtro={filtro}
          personagem={personagem}
          sistema={sistema}
          onChange={onChange}
          quemEdita={quemEditaAMecanica}
          podeOcultar={quemEditaAMecanica === 'mestre' && onRevelar !== undefined}
          outrasFichas={outrasFichas}
          livro={livro}
        />
      )
    }
    const linhas = linhasDaLista(personagem, filtro)
    const ocultasJuntas = ocultasDaLista(personagem, filtro)
    if (linhas.length === 0 && ocultasJuntas === 0) return <p className="lb-ficha__vazio">{aba.vazio}</p>
    return (
      <ul className="lb-ficha__cartoes">
        {linhas.map(({ cartao, abaId }) => {
          const daLinha = abasJuntas.formas !== null && abaId === abasJuntas.formas.id ? abasJuntas.formas : abasJuntas.habilidades
          return (
            <CartaoLido
              key={cartao.id}
              cartao={cartao}
              aba={daLinha}
              sistema={sistema}
              personagem={personagem}
              ativo={personagem.cartoesAtivos.includes(cartao.id)}
              onLigar={ligarPelaFicha === undefined || daLinha.modificadores !== true ? undefined : (ligar) => ligarPelaFicha({ parte: 'cartao', chave: cartao.id, valor: ligar ? 1 : 0 })}
              onRevelar={onRevelar}
            />
          )
        })}
        <CartoesOcultos quantos={ocultasJuntas} />
      </ul>
    )
  }
  const cartoes = cartoesDaAba(personagem, aba.id)
  const ocultas = ocultasDaAba(personagem, aba.id)
  const trocarCartoes = (novos: CartaoDaFicha[]) => onChange({ ...personagem, abas: { ...personagem.abas, [aba.id]: novos } })
  if (editando) {
    return (
      <ListaEditavel
        key={aba.id}
        aba={aba}
        sistema={sistema}
        personagem={personagem}
        cartoes={cartoes}
        onChange={trocarCartoes}
        escolherImagem={escolherImagem}
        livro={livro}
        quemEditaAMecanica={quemEditaAMecanica}
        podeOcultar={quemEditaAMecanica === 'mestre' && onRevelar !== undefined}
        outrasFichas={outrasFichas}
      />
    )
  }
  if (cartoes.length === 0 && ocultas === 0) return <p className="lb-ficha__vazio">{aba.vazio}</p>
  return (
    <ul className="lb-ficha__cartoes">
      {cartoes.map((cartao) => (
        <CartaoLido
          key={cartao.id}
          cartao={cartao}
          aba={aba}
          sistema={sistema}
          personagem={personagem}
          ativo={personagem.cartoesAtivos.includes(cartao.id)}
          onLigar={ligarPelaFicha === undefined || aba.modificadores !== true ? undefined : (ligar) => ligarPelaFicha({ parte: 'cartao', chave: cartao.id, valor: ligar ? 1 : 0 })}
          onRevelar={onRevelar}
        />
      ))}
      <CartoesOcultos quantos={ocultas} />
    </ul>
  )
}

// ───────────────────────────────────────────────────────────────────────────
// Leitura
// ───────────────────────────────────────────────────────────────────────────

function abreviacao(sistema: SistemaDeRpg, atributoId: string): string {
  return sistema.atributos.find((atributo) => atributo.id === atributoId)?.abreviacao ?? atributoId.slice(0, 3).toUpperCase()
}

/** O número do chip: "+5", "-10", ou "×1,2" quando a forma multiplica o atributo (D2: `vezes` em %, com o delta 0). */
function valorDoModificador(mod: Modificador): string {
  if (mod.vezes !== undefined) return `×${(mod.vezes / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
  return `${mod.delta >= 0 ? '+' : ''}${mod.delta}`
}

/** "Rótulo: valor" com o rótulo em destaque, como o dono da mesa lê a técnica no Discord. */
function LinhasDoCartao({ linhas, denso }: { linhas: { rotulo: string; valor: string }[]; denso?: boolean }) {
  if (linhas.length === 0) return null
  return (
    <dl className={`lb-cartao__linhas${denso === true ? ' lb-cartao__linhas--denso' : ''}`}>
      {linhas.map((linha, i) => (
        <div key={`${linha.rotulo}-${i}`} className="lb-cartao__linha">
          <dt>{linha.rotulo.length > 0 ? `${linha.rotulo}:` : '—'}</dt>
          <dd>{linha.valor}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Os campos de texto que a técnica montada troca pelas peças (o Efeito fica: descreve o golpe). */
const CAMPOS_TROCADOS_PELAS_PECAS: ReadonlySet<string> = new Set([CAMPO_DA_ACAO, CAMPO_DO_CUSTO, CAMPO_DO_TEMPO, CAMPO_DO_DANO])

/**
 * D9 (o cartão único, protótipo das transformações, seção 4): a forma montada troca pelas peças os campos que o app
 * escreve nela (`textoDoCartao`), porque o quadro MECÂNICA já diz tudo com o número da ficha. O Grupo fica como linha
 * (o protótipo o mostra; é por ele que a forma se troca com as outras). Descrição e Requisito são do dono e ficam.
 */
const CAMPOS_DA_FORMA_TROCADOS_PELAS_PECAS: ReadonlySet<string> = new Set([CAMPO_DA_ACAO, CAMPO_DO_EFEITO, CAMPO_DO_CUSTO, ...CAMPOS_GERADOS_DA_FORMA.filter((id) => id !== CAMPO_DO_GRUPO)])

interface CartaoLidoProps {
  cartao: CartaoDaFicha
  aba: AbaDoSistema
  sistema: SistemaDeRpg
  /** A ficha: a prévia do número no resumo da mecânica lê os atributos dela. */
  personagem: Personagem
  /** A transformação está ligada: os modificadores dela entram nos totais da ficha. */
  ativo: boolean
  /** Liga ou desliga na hora; ausente = o cartão não liga (aba sem modificadores, ou ficha só de leitura). */
  onLigar?: (ligar: boolean) => void
  /** Fatia C7: o mestre revela o cartão oculto com um clique; ausente = sem o botão. */
  onRevelar?: (cartaoId: string) => void
}

/** Fase 3: o Testar do cartão lido (o boneco numa cópia da ficha; nada muda nela). */
function BotaoDeTestar({ testando, nome, onTrocar }: { testando: boolean; nome: string; onTrocar: () => void }) {
  return (
    <button type="button" className="lb-cartao__ligar" aria-pressed={testando} aria-label={`Testar ${nome} no boneco`} onClick={onTrocar}>
      {testando ? 'Fechar teste' : 'Testar'}
    </button>
  )
}

function CartaoLido({ cartao, aba, sistema, personagem, ativo, onLigar, onRevelar }: CartaoLidoProps) {
  const [testando, setTestando] = useState(false)
  const fecharTeste = useCallback(() => setTestando(false), [])
  const ehArma = aba.id === ABA_DAS_ARMAS
  const semTiro = armaQueNaoAtira(aba, cartao)
  const sub = aba.subcartoes === undefined || semTiro ? undefined : abaDoSistema(sistema, aba.subcartoes.aba)
  const atributos = aba.atributos === true ? cartao.atributos.map((id) => abreviacao(sistema, id)) : []
  // Na arma, a Categoria sobe para o selo ao lado do nome; a Capacidade some quando a arma não atira.
  const categoria = ehArma ? rotuloDaCategoria(cartao.campos) : null
  // Técnica montada (construtor C2): o resumo das peças vale; Ação, Custo, Tempo e Dano em texto sairiam com outro número.
  const montada = aba.id === ABA_DAS_TECNICAS && pecasDoCartao(cartao) !== null
  // Arma montada: o resumo da mecânica (MecanicaLida) diz o que ela faz; o Efeito em texto ao lado poderia dizer outra coisa.
  const armaMontada = ehArma && pecasDoCartao(cartao) !== null
  // D9: a forma também tem o quadro MECÂNICA. A de texto com o "o mestre decide os números" (C6) não tem peças: segue pelos campos.
  const ehDaAbaDasFormas = aba.id === ABA_DAS_TRANSFORMACOES
  const formaMontada = ehDaAbaDasFormas && pecasDoCartao(cartao) !== null
  const abaLida = ehArma
    ? { ...aba, campos: aba.campos.filter((campo) => campo.id !== CAMPO_DA_CATEGORIA && !(semTiro && campo.id === CAMPO_DA_CAPACIDADE) && !(armaMontada && campo.id === CAMPO_DO_EFEITO)) }
    : montada
      ? { ...aba, campos: aba.campos.filter((campo) => !CAMPOS_TROCADOS_PELAS_PECAS.has(campo.id)) }
      : formaMontada
        ? { ...aba, campos: aba.campos.filter((campo) => !CAMPOS_DA_FORMA_TROCADOS_PELAS_PECAS.has(campo.id)) }
        : aba
  const comMecanica = aba.id === ABA_DAS_TECNICAS || ehArma || (ehDaAbaDasFormas && !formaDecididaPeloMestre(cartao))
  const tecnica = aba.id === ABA_DAS_TECNICAS
  // D9: o tipo embaixo do nome nos dois cartões (protótipo): na lista Habilidades a técnica e a forma vêm misturadas.
  const tipoDoCartao = tecnica || ehDaAbaDasFormas ? `${aba.item}${ehDaAbaDasFormas && ehOverload(cartao) ? ', Overload' : ''}` : null
  // ARMAS-FONTE-UNICA §6: a arma ligada ao livro diz de onde vem (só na janela do mestre, que dá o contexto).
  const fonteDe = useContext(FonteDaArmaContexto)
  const fonte = ehArma && fonteDe !== null ? fonteDe(cartao.itemId) : null
  return (
    <li className="lb-cartao" data-ativo={ativo && aba.modificadores === true ? '' : undefined}>
      <div className="lb-cartao__corpo">
        {/* D9: imagem só quando há imagem; sem ela, nada de quadrado com a inicial (o texto usa a largura toda). */}
        {aba.imagem === true && <ImagemDoCartao imagem={cartao.imagem} className="lb-cartao__imagem" />}
        <div className="lb-cartao__texto">
          <div className="lb-cartao__topo">
            {tipoDoCartao === null ? (
              <h4 className="lb-cartao__nome">{cartao.nome}</h4>
            ) : (
              <div className="lb-cartao__titulo">
                <h4 className="lb-cartao__nome">{cartao.nome}</h4>
                <p className="lb-cartao__tipo">{tipoDoCartao}</p>
              </div>
            )}
            {ehArma && cartao.armaPadrao === true && <span className="lb-ficha__chip lb-ficha__chip--padrao">Padrão</span>}
            {categoria !== null && <span className="lb-ficha__chip lb-ficha__chip--categoria">{categoria}</span>}
            {atributos.length > 0 && <span className="lb-ficha__chip lb-ficha__chip--atributos">{atributos.join(' · ')}</span>}
            <SeloDeOculta cartao={cartao} onRevelar={onRevelar} />
            {fonte?.tipo === 'livro' && <SeloDaFonteDaArma fonte={fonte} />}
            {onLigar !== undefined && (
              // Nome fixo e o estado no aria-pressed: o leitor de tela diz "Ativar Forma Híbrida, pressionado".
              <button type="button" className="lb-cartao__ligar" aria-pressed={ativo} aria-label={`Ativar ${cartao.nome}`} onClick={() => onLigar(!ativo)}>
                {ativo ? 'Ativa' : 'Ativar'}
              </button>
            )}
            {onLigar === undefined && ativo && aba.modificadores === true && <span className="lb-cartao__ativa">Ativa</span>}
            {tecnica && <BotaoDeTestar testando={testando} nome={cartao.nome} onTrocar={() => setTestando((antes) => !antes)} />}
          </div>
          {paragrafosDoCartao(abaLida, cartao).map((paragrafo, i) => (
            <p key={i} className="lb-cartao__paragrafo">
              {paragrafo}
            </p>
          ))}
          {aba.modificadores === true && cartao.modificadores.length > 0 && (
            <div className="lb-cartao__mods">
              {cartao.modificadores.map((mod, i) => (
                <span key={`${mod.atributo}-${i}`} className="lb-cartao__mod" data-sinal={(mod.vezes === undefined ? mod.delta >= 0 : mod.vezes >= 100) ? 'mais' : 'menos'}>
                  {abreviacao(sistema, mod.atributo)} {valorDoModificador(mod)}
                </span>
              ))}
            </div>
          )}
          <LinhasDoCartao linhas={camposVisiveis(abaLida, cartao, 'linha')} />
          {tecnica && <ItensDaHabilidade cartao={cartao} personagem={personagem} />}
          {camposVisiveis(abaLida, cartao, 'destaque').map((campo, i) => (
            <p key={`${campo.rotulo}-${i}`} className="lb-cartao__destaque">
              <span className="lb-cartao__destaque-rotulo">{campo.rotulo}: </span>
              {campo.valor}
            </p>
          ))}
          {comMecanica && <MecanicaLida cartao={cartao} ficha={{ personagem, sistema }} />}
          {tecnica && testando && (
            <Suspense fallback={null}>
              <PainelDeEnsaio cartao={cartao} quemUsa={personagem} sistema={sistema} onFechar={fecharTeste} embutido />
            </Suspense>
          )}
        </div>
      </div>
      {sub !== undefined && cartao.subcartoes.length > 0 && (
        <div className="lb-cartao__subs">
          {ehArma && aba.subcartoes !== undefined && <span className="lb-cartao__subs-rotulo">{aba.subcartoes.rotulo}</span>}
          {cartao.subcartoes.map((subcartao) => (
            <div key={subcartao.id} className="lb-cartao__sub">
              <span className="lb-cartao__sub-nome">{subcartao.nome}</span>
              <SeloDeOculta cartao={subcartao} onRevelar={onRevelar} />
              {paragrafosDoCartao(sub, subcartao).map((paragrafo, i) => (
                <span key={i} className="lb-cartao__sub-texto">
                  {' — '}
                  {paragrafo}
                </span>
              ))}
              <LinhasDoCartao linhas={camposVisiveis(sub, subcartao, 'linha')} denso />
              {sub.id === ABA_DAS_TECNICAS && <MecanicaLida cartao={subcartao} ficha={{ personagem, sistema }} />}
            </div>
          ))}
        </div>
      )}
    </li>
  )
}

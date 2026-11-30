import { useState, type CSSProperties, type ReactNode } from 'react'
import { MOTIVO_JA_CONCENTROU, MOTIVO_SEM_INVOCAR_NA_MESA, type AcoesDaVez } from '../../lib/batalha/acoes'
import type { PedidoDeAcao } from '../../lib/batalha/combate'
import type { FormaNoMenu } from '../../lib/batalha/transformacao'
import type { SoSe } from '../../lib/batalha/requisitos/soSe'
import { ImagemOuIniciais } from '../FichaPecas'
import type { RecursoNaCarta } from './dadosDaFaixa'
import { economiaEmTexto, formatarNumero, textoDaCarga, type AlvoNaMira, type GolpeNaTela } from './dadosDoMenu'
import { PainelDaForma, linhaDaFormaDoNpc, nomeDaForma } from './ListaDeFormas'
import { DetalheDoGolpe, MarcaDaEvolucao, MarcaDasOpcoes, type EvoluirNaTela } from './ListaDeTecnicas'
import type { InvocarNoMenu } from './MenuDaVez'
import { MiraDaInvocacao } from './MiraDaInvocacao'
import { MiraDoGolpe, pedidoDoGolpe, type ConsultaDaFicha } from './MiraDoGolpe'
import './batalha.css'
import './combate.css'

/**
 * O PAINEL DA VEZ DO NPC (mestre, aba Batalha; o `.mp-*` do protótipo
 * aprovado): retrato e perfil compacto (HP, SP, carga, a economia da vez), as
 * técnicas e armas com a seta para o detalhe, a técnica e o alvo sugeridos já
 * marcados (`sugestaoParaNpc`), o dano editável com a conta, Surpresa,
 * Perfurante, Concentrar, Executar e Encerrar vez. Nada acontece sem Executar
 * (sem "jogam sozinhos"). F3: a Transformação do NPC (o mesmo painel da forma
 * do jogador, aberto pela seta) e os selos da ficha da vez. Tipos de
 * habilidade F3: os lembretes das passivas do NPC no alto (antes da economia,
 * longe dos botões do pé) e a lista Passivas depois da Transformação. Tipos
 * de habilidade F4: as marcas "Evolui", "Evoluída", "Evoluiu" e "2 opções"
 * nas técnicas, o Evoluir no detalhe (a seta) e os chips da opção na mira.
 * Invocação F3: a técnica de Tipo Invocação abre a mira da invocação (as
 * opções, o custo e o Invocar); nunca é a escolhida de começo.
 */

export interface PainelDaVezDoNpcProps {
  nome: string
  /** L4 (SOS 3): o alvo cumpre o "só se" agora (o retrato do mestre); a mira mostra o x2 só nele. */
  soSeNoAlvo?: (soSe: SoSe, tokenId: string) => boolean
  imagem: string | null
  cor: string | null
  /** "NPC · Marinha". */
  descricao: string
  recursos: readonly RecursoNaCarta[]
  acoes: AcoesDaVez
  carga: number
  motivoDoConcentrar: string | null
  armas: readonly GolpeNaTela[]
  habilidades: readonly GolpeNaTela[]
  /** Fase 8: os itens com efeito da mochila da ficha do NPC (`golpesDeItem`). Ausente ou vazio = sem o grupo Itens. */
  itens?: readonly GolpeNaTela[]
  alvos: readonly AlvoNaMira[]
  /** A sugestão (`sugestaoParaNpc`): a chave do golpe ("tecnica:…", "arma:…") e o alvo. */
  sugestao: { chave: string | null; alvoTokenId: string | null }
  onExecutar: (pedido: PedidoDeAcao) => boolean
  onConcentrar: () => boolean
  /** "Zerar" a concentração (só com carga): volta a 0, a ação gasta não volta. Ausente = sem o botão. */
  onZerarCarga?: () => boolean
  onEncerrar: () => boolean
  onAcoesExtras: () => void
  onDarDano: () => void
  /** S4: as marcas da mira no mapa e o "Escolher no mapa". */
  consulta?: ConsultaDaFicha | null
  alvoDoMapa?: { tokenId: string; seq: number } | null
  mapa?: { ligado: boolean; onTrocar: (ligado: boolean) => void }
  /** F3: as formas da ficha do NPC (`formasNoMenu`). */
  formas?: readonly FormaNoMenu[]
  personagemId?: string | null
  /** F3: os selos da ficha da vez e o "Pôr selo…" (quem monta abre a janela). */
  selos?: ReactNode
  /** Tipos de habilidade F3: a faixa de lembretes das passivas do NPC (`LembretesDaPassiva`). */
  lembretes?: ReactNode
  /** Tipos de habilidade F3: a lista Passivas (`PassivasDaFicha`). */
  passivas?: ReactNode
  /** Tipos de habilidade F4: o Evoluir no detalhe da técnica que ainda evolui (o mestre evolui sempre). Ausente = sem o botão. */
  evoluir?: EvoluirNaTela
  /** Invocação F3: as opções e o Invocar do NPC (a regra é a da store). Ausente = a técnica fica apagada. */
  invocacao?: InvocarNoMenu
  /**
   * Pedido de 09/11/2026 (item 5): as ações do NPC (técnicas, armas, mira, Transformação, Concentrar) estão no menu
   * do centro, o mesmo do jogador (`VezDoNpcNoCentro`); o painel fica com o que é só do mestre. Ausente = tudo aqui.
   */
  acoesNoCentro?: boolean
}

/** A técnica de Tipo Invocação numa mesa sem o Invocar (a Arena). */

const SEM_FORMAS: readonly FormaNoMenu[] = []

export function PainelDaVezDoNpc(props: PainelDaVezDoNpcProps) {
  const { nome, imagem, cor, descricao, recursos, acoes, carga, motivoDoConcentrar, armas, habilidades, alvos, sugestao, onExecutar, onConcentrar, onZerarCarga, onEncerrar, onAcoesExtras, onDarDano, consulta, alvoDoMapa, mapa } =
    props
  const { formas = SEM_FORMAS, personagemId = null, selos, lembretes, passivas, evoluir, invocacao, acoesNoCentro = false } = props
  const [formaAberta, setFormaAberta] = useState<string | null>(null)
  const habilidadesNaTela = invocacao !== undefined ? habilidades : habilidades.map((golpe) => (golpe.invocacao === true ? { ...golpe, motivo: MOTIVO_SEM_INVOCAR_NA_MESA } : golpe))
  const itens = props.itens ?? []
  const golpes = [...habilidadesNaTela, ...itens, ...armas]
  // A invocação não começa escolhida: o de sempre é o golpe (e a sugestão nunca é invocação).
  const primeiraValida = golpes.find((golpe) => golpe.motivo === null && golpe.invocacao !== true)?.chave ?? null
  const [escolhida, setEscolhida] = useState<string | null>(() => (sugestao.chave !== null && golpes.some((golpe) => golpe.chave === sugestao.chave && golpe.motivo === null) ? sugestao.chave : primeiraValida))
  const [aberto, setAberto] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  // Com as ações no centro, o painel não tem golpe escolhido (nem mira).
  const golpe = acoesNoCentro ? null : (golpes.find((candidato) => candidato.chave === escolhida) ?? null)
  const textoCarga = textoDaCarga(carga)
  const estilo = cor === null ? undefined : ({ '--lado': cor } as CSSProperties)

  const executar = (pedido: PedidoDeAcao): boolean => {
    const saiu = onExecutar(pedido)
    setAviso(saiu ? null : 'A regra recusou: confira o motivo na técnica (ação, custo, recarga).')
    return saiu
  }

  const grupo = (titulo: string, lista: readonly GolpeNaTela[]) =>
    lista.length === 0 ? null : (
      <fieldset className="bt-npc__lista">
        <legend>{titulo}</legend>
        {lista.map((item) => {
          const expandido = aberto === item.chave
          return (
            <div key={item.chave}>
              <label className="bt-opcao" data-apagada={item.motivo === null ? 'nao' : 'sim'} title={item.motivo ?? undefined}>
                <input type="radio" name="bt-golpe-do-npc" checked={escolhida === item.chave} disabled={item.motivo !== null} onChange={() => setEscolhida(item.chave)} />
                <span className="bt-opcao__nome">
                  {item.nome}
                  {/* A marca é do golpe que o app sugere, não do custo: ao lado do custo ela lia como "custo sugerido" (passeio do construtor, 09/11). */}
                  {sugestao.chave === item.chave && (
                    <span className="bt-opcao__sug" title="O app sugere este golpe para a vez do NPC">
                      sugestão
                    </span>
                  )}
                  {item.tipoTexto !== undefined && (
                    <span
                      className="bt-etq bt-etq--tipo"
                      data-natureza={item.alvosDeMod === undefined ? undefined : item.selo?.natureza}
                      title={item.tipoInferido === true ? `Tipo: ${item.tipoTexto} (pela Ação)` : `Tipo: ${item.tipoTexto}`}
                    >
                      {item.tipoTexto}
                    </span>
                  )}
                  {item.evolucao !== undefined && <MarcaDaEvolucao evolucao={item.evolucao} />}
                  <MarcaDasOpcoes golpe={item} />
                  <small>{item.motivo ?? [item.categoria, item.capacidade === undefined ? null : `Cap. ${item.capacidade}`, item.acaoTexto, item.dano.valor === null ? (item.dano.semDano ? 'sem dano' : 'dano à mão') : `dano ${formatarNumero(item.dano.valor)}`, item.tempoTexto].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="bt-opcao__lado">{item.custoTexto ?? ''}</span>
                <button
                  type="button"
                  className="bt-seta"
                  aria-expanded={expandido}
                  aria-label={`Detalhe de ${item.nome}`}
                  onClick={(evento) => {
                    evento.preventDefault()
                    setAberto(expandido ? null : item.chave)
                  }}
                >
                  ›
                </button>
              </label>
              {expandido && <DetalheDoGolpe golpe={item} evoluir={evoluir} />}
            </div>
          )
        })}
      </fieldset>
    )

  return (
    <div className="bt-npc" style={estilo}>
      <div className="bt-npc__quem">
        <span className="bt-npc__retrato">
          <ImagemOuIniciais imagem={imagem} nome={nome} />
        </span>
        <div>
          <b className="bt-npc__nome">Vez de {nome}</b>
          <span className="bt-npc__perfil">
            {descricao}
            {recursos.map((recurso) => (
              <span key={recurso.id} data-r={recurso.tom}>
                {' · '}
                {recurso.rotulo} {formatarNumero(recurso.atual)}/{formatarNumero(recurso.maximo)}
              </span>
            ))}
          </span>
        </div>
      </div>
      {lembretes}
      <p className="bt-npc__perfil">
        {economiaEmTexto(acoes)}
        {textoCarga !== null && ` · ${textoCarga}`}
      </p>
      {selos}
      {!acoesNoCentro && formas.length > 0 && (
        <div className="bt-npc__lista bt-npc__formas" role="group" aria-label="Transformação">
          <p className="bt-npc__legenda">Transformação</p>
          {formas.map((forma) => {
            const id = forma.cartao.id
            const aberta = formaAberta === id
            return (
              <div key={id}>
                <div className="bt-opcao bt-opcao--forma" data-ligada={forma.ligada ? 'sim' : 'nao'}>
                  <span className="bt-opcao__nome">
                    {nomeDaForma(forma)}
                    <small>{forma.ligada ? 'Ativa · desfazer é ação livre' : linhaDaFormaDoNpc(forma)}</small>
                  </span>
                  <span className="bt-opcao__lado">{forma.ligada && <span className="bt-opcao__sug bt-opcao__sug--forma">ativa</span>}</span>
                  <button type="button" className="bt-seta" aria-expanded={aberta} aria-label={`${forma.ligada ? 'Desfazer' : 'Ativar'} ${nomeDaForma(forma)}`} onClick={() => setFormaAberta(aberta ? null : id)}>
                    ›
                  </button>
                </div>
                {aberta && (
                  <PainelDaForma
                    forma={forma}
                    acoes={acoes}
                    personagemId={personagemId}
                    onAtivar={(acao, trocarImagem) => {
                      const saiu = onExecutar({ tipo: 'transformar', cartaoId: id, acao, trocarImagem })
                      if (saiu) setFormaAberta(null)
                      return saiu
                    }}
                    onDesfazer={() => {
                      const saiu = onExecutar({ tipo: 'destransformar', cartaoId: id })
                      if (saiu) setFormaAberta(null)
                      return saiu
                    }}
                    onVoltar={() => setFormaAberta(null)}
                    className="bt-forma--npc"
                  />
                )}
              </div>
            )
          })}
        </div>
      )}
      {passivas}
      {acoesNoCentro ? (
        <p className="bt-texto">As ações de {nome} estão no menu sobre o mapa, igual ao do jogador.</p>
      ) : (
        <>
          {grupo('Habilidades', habilidadesNaTela)}
          {itens.length > 0 && grupo('Itens', itens)}
          {grupo('Atacar', armas)}
          {golpes.length === 0 && <p className="bt-texto">Sem técnica nem arma na ficha: dê dano à mão ou encerre a vez.</p>}
        </>
      )}
      {golpe !== null && golpe.invocacao === true && (
        <MiraDaInvocacaoDoNpc
          key={golpe.chave}
          golpe={golpe}
          invocacao={invocacao}
          onInvocou={() => {
            setAviso(null)
            setEscolhida(primeiraValida)
          }}
        />
      )}
      {golpe !== null && golpe.invocacao !== true && (
        <MiraDoGolpe
          key={golpe.chave}
          golpe={golpe}
          {...(props.soSeNoAlvo === undefined ? {} : { soSeNoAlvo: props.soSeNoAlvo })}
          carga={carga}
          alvos={alvos}
          alvoInicial={sugestao.alvoTokenId}
          rotuloDoLancar="Executar"
          semVoltar
          onVoltar={() => {}}
          consulta={consulta}
          alvoDoMapa={alvoDoMapa}
          mapa={mapa}
          onLancar={(escolha) => executar(pedidoDoGolpe(golpe, escolha))}
        />
      )}
      {aviso !== null && (
        <p className="bt-npc__erro" role="alert">
          {aviso}
        </p>
      )}
      <div className="bt-pendente__acoes">
        {!acoesNoCentro && (
          <button
            type="button"
            className="bt-botao"
            disabled={motivoDoConcentrar !== null}
            title={motivoDoConcentrar ?? undefined}
            onClick={() => setAviso(onConcentrar() ? null : 'Não concentrou: a ação já foi gasta.')}
          >
            Concentrar
          </button>
        )}
        {!acoesNoCentro && onZerarCarga !== undefined && carga > 0 && (
          <button type="button" className="bt-botao" title={motivoDoConcentrar === MOTIVO_JA_CONCENTROU ? 'Volta a 0 e desfaz o Concentrar desta vez' : 'Volta a 0; a ação gasta não volta'} onClick={() => setAviso(onZerarCarga() ? null : 'Não zerou: a carga já estava em 0.')}>
            Zerar concentração ({carga})
          </button>
        )}
        <button type="button" className="bt-botao" onClick={onAcoesExtras}>
          Ações extras
        </button>
        <button type="button" className="bt-botao" onClick={onDarDano}>
          Dar dano
        </button>
        <button type="button" className="bt-botao bt-botao--primario" onClick={() => setAviso(onEncerrar() ? null : 'A vez não passou: confira a ordem.')}>
          Encerrar vez
        </button>
      </div>
      {!acoesNoCentro && motivoDoConcentrar !== null && <p className="bt-npc__perfil">Concentrar: {motivoDoConcentrar}</p>}
    </div>
  )
}

/** A mira da invocação no painel do NPC: o mestre pede pelo NPC e depois põe no mapa pela lista Invocações. */
function MiraDaInvocacaoDoNpc({ golpe, invocacao, onInvocou }: { golpe: GolpeNaTela; invocacao: InvocarNoMenu | undefined; onInvocou: () => void }) {
  const { cartaoId } = golpe
  const leitura = invocacao === undefined || cartaoId === null ? null : invocacao.leitura(cartaoId)
  if (invocacao === undefined || cartaoId === null || leitura === null) return <p className="bt-texto">A ficha não diz quem vem: confira as opções da técnica.</p>
  return (
    <MiraDaInvocacao
      golpe={golpe}
      opcoes={leitura.opcoes}
      imagem={leitura.imagem}
      contar={(opcao) => invocacao.contar(cartaoId, opcao)}
      motivo={invocacao.motivo(cartaoId)}
      quemPede="mestre"
      semVoltar
      onVoltar={() => {}}
      onInvocar={(opcao, custo, acao) => {
        const saiu = invocacao.onInvocar(cartaoId, opcao, custo, acao)
        if (saiu) onInvocou()
        return saiu
      }}
    />
  )
}

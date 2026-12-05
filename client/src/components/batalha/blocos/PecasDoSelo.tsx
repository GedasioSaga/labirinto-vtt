import { useId, useMemo, useRef, useState } from 'react'
import { NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX } from '../../../lib/batalha/combate'
import { TESTE_DO_TIPO_DE_PARTIDA, type DuracaoDoSelo, type Efeito, type TesteDoTipo } from '../../../lib/batalha/mecanica/modelo'
import type { PedidoDaCondicaoPosta } from '../../../lib/batalha/mecanica/pecas'
import { fraseDoSeloDoEfeito, type FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import type { CondicaoDoCatalogo } from '../../../lib/condicoes/catalogo'
import { prazoCurto } from '../../../lib/condicoes/frasesDaCondicao'
import { legadoDoSelo, rascunhoDoLegado, seloSoComACondicao, type LegadoDaCondicao } from '../../../lib/condicoes/legado'
import type { AjusteDaCondicao, CondicaoNaHabilidade } from '../../../lib/condicoes/modelo'
import { condicaoDoPedido } from '../../../lib/condicoes/seloResultante'
import { aplicarAjuste, nomeDaVariacao } from '../../../lib/condicoes/variacao'
import { EditorPuroDaCondicao, type CondicaoAbertaNaHabilidade, type EscolhaDaHabilidade, type GravacaoDoEditor } from '../../condicoes/editor/EditorPuroDaCondicao'
import { useCondicaoSoNoComputador } from '../editor/pecas/condicoesNoComputador'
import { condicaoDoSeletor, duracaoDoPrazo, useCatalogoDoSeletor, useHabilidadeNoEditor, virarCondicaoNovaRegistrado, type OpcaoDeCondicao } from '../editor/pecas/condicoesNoSeletor'
import { RegraDeAntes } from '../editor/pecas/RegraDeAntes'
import { CampoDaCd, CategoriaNoBloco } from './BlocoDoTeste'
import { CampoInteiro, Escolha, Marcar, Texto } from './controles'
import { PilhasEForca } from './PilhasEForca'
import { SeletorDeCondicao } from './SeletorDeCondicao'

/**
 * O SELO DA PEÇA (construtor C5; rework das condições, E7, D4 e D6): quem põe escolhe QUAL condição, do
 * catálogo (as 35 de fábrica e, no app, as criadas), em quem cai e por quanto tempo. A regra é da
 * condição: a frase dela aparece logo abaixo. O nome livre (fora do catálogo) continua valendo, sem
 * regra, como antes.
 *
 * Condições personalizáveis (docs/design/condicoes-personalizaveis/PLANO.md E6, D1, D4, D5 e D6): além da condição
 * como ela é, o selo pode pôr
 *  - a VARIAÇÃO dela, só nesta habilidade ("Ajustar só nesta habilidade": o editor puro preenchido, que grava o `ajuste`
 *    com o rótulo = o nome da habilidade), com "Voltar à original" e, só no app, "Virar condição própria";
 *  - uma condição NOVA, criada aqui ("+ Criar condição nova": a `propria`, com o nome do selo);
 *  - "Só o nome (sem a regra de X)" (`semRegra`), e as pilhas e a força (`PilhasEForca`).
 * Quem edita decide o botão do editor: o mestre salva na habilidade; o dono da ficha manda ao mestre, dentro da
 * proposta da técnica (D5). O app do mestre, o jogador da LAN e o site usam este mesmo bloco.
 *
 * Os números próprios de antes (`mods`, `regra`, `porTurno`, `alcance`, `gatilho`) continuam guardados e
 * valendo por cima dos da condição (D4); a tela os mostra em "Regra própria (de antes)", sem campo para
 * mudar, com "Usar só a condição" e "Virar condição nova". Enquanto eles estão, o "Ajustar" e o "Criar" ficam
 * apagados: a variação e a própria dizem tudo o que a condição faz, e os de antes sumiriam calados.
 *
 * O selo é o mesmo nas técnicas, nas armas e nos itens do editor de habilidades.
 */

export type SeloDaPeca = Extract<Efeito, { tipo: 'selo' }>
type ComoDura = 'vezes' | 'proximoGolpe' | 'ateTirar'
type EmQuemDoSelo = 'alvo' | 'quemUsa' | 'atacante'

const COM_A_REGRA_DE_ANTES = 'Primeiro escolha, na Regra própria (de antes), "Usar só a condição" ou "Virar condição nova".'

/** O selo sem o "em quem" (o padrão é o alvo). */
function semEmQuem(selo: SeloDaPeca): SeloDaPeca {
  const { em: _fora, ...resto } = selo
  return resto
}

/** O selo sem a escolha da condição (a variação, a própria, o "só o nome") e sem o pedido (pilhas e força). */
function semAEscolha(selo: SeloDaPeca): SeloDaPeca {
  const { ajuste: _ajuste, propria: _propria, semRegra: _semRegra, pilhas: _pilhas, forca: _forca, ...resto } = selo
  return resto
}

/** O selo sem a regra de antes: a variação e a própria dizem o que a condição faz (o leitor recusa as duas juntas). */
function semARegraDeAntes(selo: SeloDaPeca): SeloDaPeca {
  const { natureza: _natureza, porTurno: _porTurno, mods: _mods, regra: _regra, alcance: _alcance, ...resto } = selo
  return resto
}

/** A natureza do selo pelo tipo da condição (o que o seletor grava ao escolher). */
function naturezaDoTipo(tipo: 'positiva' | 'negativa'): 'buff' | 'debuff' {
  return tipo === 'positiva' ? 'buff' : 'debuff'
}

/** A condição escolhida: o nome, a natureza pelo tipo dela e o prazo dela (D6: o padrão é o prazo da condição). Condição nova = a escolha de antes sai. */
function comACondicao(selo: SeloDaPeca, opcao: OpcaoDeCondicao): SeloDaPeca {
  return { ...semAEscolha(selo), nome: opcao.nome, natureza: naturezaDoTipo(opcao.tipo), duracao: duracaoDoPrazo(opcao.condicao.montada.prazo) }
}

/**
 * A variação ou a própria no selo, no lugar da regra de antes. As pilhas ficam só se a condição que resulta soma
 * pilha; a força fica (vale em toda condição com número).
 */
function comAEscolha(selo: SeloDaPeca, escolha: { ajuste: AjusteDaCondicao } | { propria: CondicaoNaHabilidade }, somaPilha: boolean): SeloDaPeca {
  const base = semARegraDeAntes(semAEscolha(selo))
  const pedido: PedidoDaCondicaoPosta = { ...(selo.pilhas !== undefined && somaPilha ? { pilhas: selo.pilhas } : {}), ...(selo.forca === undefined ? {} : { forca: selo.forca }) }
  if ('ajuste' in escolha) return { ...base, ...pedido, ajuste: escolha.ajuste }
  return { ...base, ...pedido, nome: escolha.propria.nome, propria: escolha.propria }
}

/** "Voltar à original": sem a variação, com a natureza da condição de volta (o mesmo selo que escolher a original dá). */
function semAVariacao(selo: SeloDaPeca, original: CondicaoDoCatalogo | null): SeloDaPeca {
  const { ajuste: _ajuste, ...resto } = selo
  return original === null ? resto : { ...resto, natureza: naturezaDoTipo(original.montada.tipo) }
}

/** O pedido novo (pilhas, força, "só o nome") no selo. "Só o nome" tira também a variação e a própria. */
function seloComOPedido(selo: SeloDaPeca, pedido: PedidoDaCondicaoPosta): SeloDaPeca {
  const { pilhas: _pilhas, forca: _forca, semRegra: _semRegra, ...resto } = selo
  if (pedido.semRegra === true) return { ...semAEscolha(selo), semRegra: true }
  return { ...resto, ...pedido }
}

/** "3 vezes", "até o próximo golpe", "até tirarem": a duração do selo em palavras. */
function duracaoEmPalavras(duracao: DuracaoDoSelo): string {
  if (typeof duracao === 'number') return `${duracao} ${duracao === 1 ? 'vez' : 'vezes'}`
  return duracao === 'proximoGolpe' ? 'até o próximo golpe' : 'até tirarem'
}

interface PecasDoSeloProps {
  selo: SeloDaPeca
  /** O golpe é de ajuda (aliado ou em si): o "em quem cai" diz "em quem recebe". */
  ajuda: boolean
  /** Fase 4: em quem o selo pode cair, pelo "Quando usa" (só na reação = só em quem atacou). */
  emQuemPode: readonly EmQuemDoSelo[]
  /** Por que "em quem usa" não pode agora (já há outro selo nele); `null` = pode. */
  bloqueioEmQuemUsa: string | null
  listaId: string
  /** A ficha de quem usa (as frases da prévia); a regra da condição não depende dela. */
  ficha: FichaDaPrevia
  onChange: (selo: SeloDaPeca) => void
}

const ROTULO_DE_EM_QUEM: Readonly<Record<EmQuemDoSelo, string>> = { alvo: 'No alvo', quemUsa: 'Em quem usa', atacante: 'Em quem atacou (só quando reage)' }

/** O selo sem o teste (`pega`): só o alvo acertado testa, então o selo em quem usa ou em quem atacou não o guarda escondido. */
function semTeste(selo: SeloDaPeca): SeloDaPeca {
  const { pega: _pega, ...sem } = selo
  return sem
}

/**
 * Kit magnético (E3, PLANO.md §5 "PecasDoSelo: teste contra"): o teste do selo (`pega`). O alvo acertado testa o
 * atributo contra a CD (número, fórmula ou valor da ficha) para não pegar a condição; "teste contra deslocamento,
 * desarme ou derrubar" deixa a Resiste de quem testa dar vantagem ou imunidade. Sem teste = pega no acerto.
 */
function TesteDoSelo({ selo, ficha, onChange }: { selo: SeloDaPeca; ficha: FichaDaPrevia; onChange: (selo: SeloDaPeca) => void }) {
  const atributos = ficha.sistema.atributos
  const teste = selo.pega
  const trocarTeste = (novo: TesteDoTipo | undefined) => onChange(novo === undefined ? semTeste(selo) : { ...semTeste(selo), pega: novo })
  const cdDeUmValor = teste === undefined || 'porCarga' in teste.cd ? null : teste.cd
  const atributoDePartida = atributos.some((atributo) => atributo.id === TESTE_DO_TIPO_DE_PARTIDA.atributo) ? TESTE_DO_TIPO_DE_PARTIDA.atributo : (atributos[0]?.id ?? TESTE_DO_TIPO_DE_PARTIDA.atributo)
  return (
    <div className="lb-mec__linha">
      <Marcar
        rotulo="Com teste: o alvo testa para não pegar a condição"
        marcado={teste !== undefined}
        bloqueio={teste === undefined && atributos.length === 0 ? 'O sistema da ficha não tem atributos para testar.' : null}
        onChange={(sim) => trocarTeste(sim ? { atributo: atributoDePartida, cd: TESTE_DO_TIPO_DE_PARTIDA.cd } : undefined)}
      />
      {teste !== undefined && (
        <>
          <Escolha legenda="O alvo testa" opcoes={atributos.map((atributo) => ({ valor: atributo.id, rotulo: atributo.nome }))} valor={teste.atributo} onChange={(atributo) => trocarTeste({ ...teste, atributo })} />
          {cdDeUmValor === null ? (
            <p className="lb-field__hint">A CD deste teste muda com a Concentração: o editor mostra só a CD de um valor.</p>
          ) : (
            <CampoDaCd rotulo="Contra CD" numero={cdDeUmValor} ficha={ficha} onChange={(cd) => trocarTeste({ ...teste, cd })} />
          )}
          <CategoriaNoBloco
            contra={teste.contra}
            onChange={(contra) => {
              const { contra: _antes, ...semCategoria } = teste
              trocarTeste(contra === undefined ? semCategoria : { ...semCategoria, contra })
            }}
          />
        </>
      )}
    </div>
  )
}

export function PecasDoSelo({ selo, ajuda, emQuemPode, bloqueioEmQuemUsa, listaId, ficha, onChange }: PecasDoSeloProps) {
  const idDaCondicao = useId()
  const catalogo = useCatalogoDoSeletor()
  const habilidade = useHabilidadeNoEditor()
  const [aberta, setAberta] = useState<CondicaoAbertaNaHabilidade | null>(null)
  const [erroAoVirar, setErroAoVirar] = useState<string | null>(null)
  const catalogoDoEditor = useMemo(() => catalogo.opcoes.map((opcao) => opcao.condicao), [catalogo])
  const propria = selo.propria
  const naLista = propria === undefined ? catalogo.opcoes.find((opcao) => opcao.nome === selo.nome) : undefined
  // Pelo nome, como a batalha acha (D5: o apelido e o "Atordoado 2" também acham a de fábrica): a original da variação.
  const original = propria !== undefined || selo.nome.trim() === '' ? null : condicaoDoSeletor(catalogo, selo.nome.trim())
  // D1: a condição que o selo põe de fato (a própria, a variação sobre a original, ou ela mesma); `null` = só o nome ou nome livre.
  const resolvida = condicaoDoPedido(selo, catalogo.criadas)
  // D3: a frase e a pílula saem do selo resultante, o mesmo que a batalha põe (com o catálogo do mestre, quando há).
  const descrito = fraseDoSeloDoEfeito(selo, ficha.condicoes === undefined ? { ...ficha, condicoes: catalogo.criadas } : ficha)
  const legado = legadoDoSelo(selo)
  const como: ComoDura = typeof selo.duracao === 'number' ? 'vezes' : selo.duracao
  const em: EmQuemDoSelo = selo.em ?? 'alvo'
  const prazoDela = resolvida === null ? null : duracaoDoPrazo(resolvida.montada.prazo)
  const virar = virarCondicaoNovaRegistrado()
  const comVariacao = selo.ajuste !== undefined || propria !== undefined
  // CONDIÇÕES ESCONDIDAS (04/12/2026): o nome fora do catálogo que está na lista deste computador (não na campanha) vem com o "Trazer".
  const noComputador = useCondicaoSoNoComputador(selo.semRegra !== true && resolvida === null ? selo.nome : '')
  const [erroAoTrazer, setErroAoTrazer] = useState<string | null>(null)
  const usarSoACondicao = useRef<HTMLButtonElement>(null)
  const irARegraDeAntes = () => {
    usarSoACondicao.current?.scrollIntoView({ block: 'center' })
    usarSoACondicao.current?.focus()
  }

  const textoDoGravado = habilidade.quemEdita === 'dono' ? 'Vai ao mestre junto da técnica, quando você salvar a ficha.' : 'Salvo só nesta habilidade.'
  const gravar = (escolha: EscolhaDaHabilidade): GravacaoDoEditor => {
    if (escolha.tipo === 'propria') {
      onChange({ ...comAEscolha(selo, { propria: escolha.propria }, escolha.propria.prazo.deNovo === 'pilha'), duracao: duracaoDoPrazo(escolha.propria.prazo) })
      return { tipo: 'gravou', texto: textoDoGravado }
    }
    if (escolha.ajuste === null || original === null) {
      onChange(semAVariacao(selo, original))
      return { tipo: 'gravou', texto: 'Igual à original: a habilidade usa a condição como ela é.' }
    }
    // O "se ganhar de novo" que vale é o da variação sobre a original de agora (o ajuste guarda só o que mudou).
    onChange(comAEscolha(selo, { ajuste: escolha.ajuste }, aplicarAjuste(original.montada, escolha.ajuste).prazo.deNovo === 'pilha'))
    return { tipo: 'gravou', texto: textoDoGravado }
  }

  // "Virar condição própria" (só no app): a variação vira uma condição do catálogo; o selo passa a pôr essa, sem o ajuste.
  const virarPropria = () => {
    if (virar === null || original === null || resolvida === null) return
    const semNada: LegadoDaCondicao = { pecas: [], confira: [] }
    const nome = nomeDaVariacao(original.nome, habilidade.nome).slice(0, NOME_DO_SELO_MAX).trim()
    const abriu = virar(rascunhoDoLegado(semNada, { ...original, montada: resolvida.montada }, nome, catalogo.ocupados), (nomeNovo) => onChange({ ...semAVariacao(selo, null), nome: nomeNovo }))
    setErroAoVirar(abriu ? null : 'Não abriu o editor: o nome ou a pastilha desta condição não valem. Confira em Livros › Condições.')
  }

  const oQueFaz =
    selo.semRegra === true
      ? `Só o nome: na carta aparece ${selo.nome.trim() === '' ? 'o selo' : selo.nome.trim()}, sem regra nenhuma.`
      : resolvida === null
        ? noComputador !== null
          ? `A condição «${noComputador.condicao.nome}» está neste computador, não nesta campanha.`
          : 'Nome fora do catálogo: o app só mostra o selo na carta (crie a condição em Livros › Condições para ela ter regra).'
        : descrito.oracoes.length === 0
          ? `${descrito.nome}: sem peça, o mestre narra.`
          : `${naLista === undefined && !comVariacao ? `Vale como ${resolvida.montada.nome}: ` : 'O que faz: '}${descrito.oracoes.join('; ')}.`

  return (
    <div className="lb-mec__selo">
      <datalist id={listaId}>
        {catalogo.opcoes.map((opcao) => (
          <option key={opcao.condicao.id} value={opcao.nome} />
        ))}
      </datalist>
      <div className="lb-mec__linha">
        <span className="lb-mec__texto">
          <label className="lb-mec__numero-rotulo" htmlFor={idDaCondicao} id={`${idDaCondicao}-rotulo`}>
            Condição
          </label>
          {/* Pedido de 29/11: a pastilha e o nome, com busca e grupos; grava o mesmo selo que o <select> de antes. */}
          <SeletorDeCondicao
            id={idDaCondicao}
            rotuloId={`${idDaCondicao}-rotulo`}
            catalogo={catalogo}
            escolhida={naLista}
            propria={propria}
            onEscolher={(opcao) => onChange(comACondicao(selo, opcao))}
            onNomeLivre={(nome) => onChange({ ...semAEscolha(selo), nome })}
          />
        </span>
      </div>
      {naLista === undefined && propria === undefined && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <Texto rotulo="Nome do selo" valor={selo.nome} maximo={NOME_DO_SELO_MAX} lista={listaId} placeholder="Ex.: Selo da Lua" onChange={(nome) => onChange({ ...semAEscolha(selo), nome })} />
        </div>
      )}
      <p className="lb-field__hint lb-mec__regra">{oQueFaz}</p>
      {noComputador !== null && (
        <div className="lb-mec__linha lb-mec__linha--recuo">
          <button type="button" className="lb-btn lb-btn--compact" onClick={() => setErroAoTrazer(noComputador.trazer() ? null : 'Não veio: o catálogo desta campanha está cheio, ou a condição já está nele.')}>
            Trazer para esta campanha
          </button>
          {erroAoTrazer !== null && (
            <span className="lb-field__hint" role="alert">
              {erroAoTrazer}
            </span>
          )}
        </div>
      )}
      {comVariacao && resolvida !== null && (
        <section className="lb-cs-antes" aria-label={propria !== undefined ? 'Condição criada nesta habilidade' : 'Condição ajustada só nesta habilidade'}>
          <h4 className="lb-cs-antes__tit">{propria !== undefined ? 'Criada nesta habilidade' : 'Ajustada só nesta habilidade'}</h4>
          <p className="lb-cs-antes__nota" data-pilula-prevista="" title={resolvida.base === undefined || resolvida.variacao === undefined ? undefined : nomeDaVariacao(resolvida.base, resolvida.variacao)}>
            {`Na carta: ${descrito.nome}`}
          </p>
          <div className="lb-cs-antes__acoes">
            <button type="button" className="lb-btn lb-btn--compact" onClick={() => setAberta(propria !== undefined ? { tipo: 'propria', propria } : original === null ? null : { tipo: 'variacao', base: original, ...(selo.ajuste === undefined ? {} : { ajuste: selo.ajuste }) })}>
              {propria !== undefined ? 'Editar a condição' : 'Ajustar'}
            </button>
            {selo.ajuste !== undefined && (
              <button type="button" className="lb-btn lb-btn--compact" onClick={() => onChange(semAVariacao(selo, original))}>
                Voltar à original
              </button>
            )}
            {selo.ajuste !== undefined && virar !== null && original !== null && (
              <button type="button" className="lb-btn lb-btn--compact" onClick={virarPropria}>
                Virar condição própria
              </button>
            )}
          </div>
          {erroAoVirar !== null && (
            <p className="lb-cs-antes__erro" role="alert">
              {erroAoVirar}
            </p>
          )}
        </section>
      )}
      {!comVariacao && selo.semRegra !== true && (
        <div className="lb-mec__linha">
          {original !== null && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={legado !== null} title={legado !== null ? COM_A_REGRA_DE_ANTES : undefined} onClick={() => setAberta({ tipo: 'variacao', base: original })}>
              Ajustar só nesta habilidade
            </button>
          )}
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={legado !== null} title={legado !== null ? COM_A_REGRA_DE_ANTES : undefined} onClick={() => setAberta({ tipo: 'propria' })}>
            + Criar condição nova
          </button>
          {/* LC-2 (nº 6): o caminho por clique até a saída da regra de antes (o title do botão apagado não é clicável). */}
          {legado !== null && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={irARegraDeAntes}>
              Ver a regra de antes
            </button>
          )}
        </div>
      )}
      {!comVariacao && selo.semRegra !== true && legado !== null && <p className="lb-field__hint lb-mec__regra">{COM_A_REGRA_DE_ANTES}</p>}
      <PilhasEForca pedido={selo} condicao={selo.semRegra === true ? (original?.montada ?? null) : (resolvida?.montada ?? null)} soONomePode={!comVariacao} onChange={(pedido) => onChange(seloComOPedido(selo, pedido))} />
      {emQuemPode.length > 1 && (
        <Escolha<EmQuemDoSelo>
          legenda="Em quem cai"
          opcoes={emQuemPode.map((valor) => ({ valor, rotulo: valor === 'alvo' && ajuda ? 'Em quem recebe' : ROTULO_DE_EM_QUEM[valor], bloqueio: valor === 'quemUsa' && em !== 'quemUsa' ? bloqueioEmQuemUsa : null }))}
          valor={em}
          onChange={(novo) => onChange(novo === 'alvo' ? semEmQuem(selo) : { ...semTeste(selo), em: novo })}
        />
      )}
      {em === 'alvo' && <TesteDoSelo selo={selo} ficha={ficha} onChange={onChange} />}
      {legado !== null && (
        <RegraDeAntes
          legado={legado}
          nome={selo.nome}
          catalogo={catalogo}
          onUsarSoACondicao={() => onChange(seloSoComACondicao(selo))}
          onVirou={(nome) => onChange({ ...seloSoComACondicao(selo), nome })}
          refDoUsar={usarSoACondicao}
        />
      )}
      <div className="lb-mec__linha">
        <Escolha
          legenda="Por quanto tempo"
          opcoes={[
            { valor: 'vezes', rotulo: 'Algumas vezes' },
            { valor: 'proximoGolpe', rotulo: 'Até o próximo golpe' },
            { valor: 'ateTirar', rotulo: 'Até tirarem' },
          ]}
          valor={como}
          onChange={(novo) => onChange({ ...selo, duracao: novo === 'vezes' ? (typeof prazoDela === 'number' ? prazoDela : 1) : novo })}
        />
        {typeof selo.duracao === 'number' && <CampoInteiro rotulo="Dura" valor={selo.duracao} minimo={1} maximo={TURNOS_DO_SELO_MAX} depois={selo.duracao === 1 ? 'vez' : 'vezes'} onChange={(duracao) => onChange({ ...selo, duracao })} />}
      </div>
      {resolvida !== null && prazoDela !== null && (
        <p className="lb-field__hint lb-mec__regra lb-cs-prazo">
          <span>{`O prazo de ${descrito.nome}: ${prazoCurto(resolvida.montada.prazo)}.`}</span>
          {prazoDela !== selo.duracao && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => onChange({ ...selo, duracao: prazoDela })}>
              {`Usar o prazo dela (${duracaoEmPalavras(prazoDela)})`}
            </button>
          )}
        </p>
      )}
      <p className="lb-field__hint lb-mec__regra">
        {typeof selo.duracao === 'number'
          ? 'Conta na vez de quem tem o selo: desce 1 no fim de cada vez dele (1 = até o fim da próxima vez dele).'
          : selo.duracao === 'proximoGolpe'
            ? 'Sai quando outro golpe chegar em quem tem o selo.'
            : 'Fica até o mestre tirar na carta.'}
      </p>
      {aberta !== null && (
        <EditorPuroDaCondicao
          modo={{ tipo: habilidade.quemEdita === 'dono' ? 'mestre' : 'habilidade', rotulo: habilidade.nome, condicao: aberta, gravar }}
          catalogo={catalogoDoEditor}
          onFechar={() => setAberta(null)}
        />
      )}
    </div>
  )
}

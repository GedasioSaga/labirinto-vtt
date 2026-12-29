import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { SELOS_NO_GOLPE_MAX } from '../../../lib/batalha/mecanica/modelo'
import type { CondicaoDoCatalogo } from '../../../lib/condicoes/catalogo'
import { condicaoDaFabrica, ehDaFabrica } from '../../../lib/condicoes/fabrica'
import { avisosDe, quemCita, type ContextoDasFrases } from '../../../lib/condicoes/frasesDaCondicao'
import { lerAjusteDaCondicao } from '../../../lib/condicoes/leitura'
import {
  FAMILIAS_DA_CONDICAO,
  PECAS_DA_CONDICAO_MAX,
  PRAZO_PADRAO,
  chaveDaCondicao,
  type AjusteDaCondicao,
  type CondicaoMontada,
  type CondicaoNaHabilidade,
  type FamiliaDaPecaDaCondicao,
  type PecaDaCondicao,
  type PrazoDaCondicao,
} from '../../../lib/condicoes/modelo'
import { gatilhoDeHoje, montarCondicao, regraDeHoje } from '../../../lib/condicoes/montadaDaAntiga'
import type { UsoDaCondicao } from '../../../lib/condicoes/usos'
import { ajusteEntre, aplicarAjuste, lerCondicaoNaHabilidade, nomeDaVariacao } from '../../../lib/condicoes/variacao'
import { CORES_DE_CONDICAO, lerCondicaoPropria, simboloDaCondicaoPropria, type SimboloDeCondicao } from '../../../lib/condicoesProprias'
import { MECANICA_GUARDADA_MAX } from '../../../lib/personagem'
import { movimentoReduzido } from '../../../lib/movimento'
import type { CondicaoPropria } from '../../../types/map'
import { useVariavelCss } from '../../batalha/editor/pecas/controlesDaPeca'
import { PastilhaDeCondicao } from '../../PastilhaDeCondicao'
import { simboloDoCatalogo } from '../PorCondicao'
import { BonecoDaCondicao } from './BonecoDaCondicao'
import { ComecarDe } from './ComecarDe'
import { NomeEPastilha, type IdentidadeDaCondicao } from './NomeEPastilha'
import { OndeAparece } from './OndeAparece'
import { PapelDaCondicao, type AlvoDoPapel } from './PapelDaCondicao'
import { GlifoDaCondicao } from './pecas/glifos'
import { PrazoESaida } from './PrazoESaida'
import { EfeitoNaTelaDaCondicao, comEfeitoNaTela, type AvisoDoEfeitoProps } from './EfeitoNaTelaDaCondicao'
import { entradaDaPecaDaCondicao, REGISTRO_DAS_PECAS_DA_CONDICAO, type MotorDoBoneco } from './registro'
import './pecas/estilo'
import './editor.css'

/**
 * O EDITOR PURO DA CONDIÇÃO (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md E5; o editor
 * único do rework, PLANO.md E6, D13, `telaEditor` do protótipo). Só props: o catálogo em volta, os usos e o gravar
 * chegam de quem o abre, e ele não lê nem grava store nenhuma. A casca do app (`EditorDaCondicao`) liga o modo
 * "Salvar no catálogo" às stores; o editor da técnica (E6) liga "Salvar só nesta habilidade" e "Mandar ao mestre".
 *
 * À esquerda: Começar de (só na nova), Nome e pastilha, O que ela faz (as peças), Prazo, pilhas e saída, e Onde ela
 * aparece. À direita: o cartão (cada linha leva até a seção que a escreve) e o boneco ao vivo. Ctrl+Z desfaz, Ctrl+S
 * salva. Os três modos:
 *  - `catalogo`: a `CondicaoPropria` com as peças, o prazo e as saídas (`paraGravar`); o renomear com uso pergunta
 *    pelos lugares (`GravacaoDoEditor` 'perguntar'), com Desfazer (D5 do rework).
 *  - `habilidade`: "Ajustar só nesta habilidade" entrega o ajuste (só as seções mexidas, `ajusteEntre`; `null` = igual
 *    à original); "+ Criar condição nova" entrega a condição própria da técnica (`CondicaoNaHabilidade`).
 *  - `mestre`: o mesmo da habilidade, mandado ao mestre como pedido junto da técnica (D5).
 * Na habilidade, o tamanho conta: a condição mora no JSON da mecânica (teto de 16 000 letras, até 3 por técnica), e o
 * editor avisa antes de passar (`espaco`).
 */

/** Quantos passos o Ctrl+Z guarda. */
const PILHA_MAX = 50
/** Mudanças seguidas nesta janela (digitar um número) viram um passo só do Ctrl+Z. */
const JUNTAR_MS = 800
const AVISO_MS = 6000
const SAIDA_DO_AVISO_MS = 150
const NOME_DA_NOVA = 'Condição nova'
const DESENHO_DA_NOVA: SimboloDeCondicao = 'chama'
/** As letras que uma condição pode ocupar na técnica sem o host dizer: o teto da mecânica pelas 3 que uma técnica leva. */
export const ESPACO_DA_CONDICAO_NA_HABILIDADE = Math.floor(MECANICA_GUARDADA_MAX / SELOS_NO_GOLPE_MAX)
/** A partir desta fração do espaço, o editor avisa (sem impedir) que a condição está perto do teto. */
const PERTO_DO_TETO = 0.8
const SEM_USOS: UsosNoEditor = { usos: [], fichas: 0 }
const SEM_NOME_DE_CONDICAO = (): string | null => null

// ─── A API ──────────────────────────────────────────────────────────────────

/** Como o editor do catálogo abre: condição nova (do zero), editar uma criada, cópia de uma pronta, ou um rascunho já montado ("Virar condição nova"). */
export type AberturaDoEditor = { tipo: 'nova' } | { tipo: 'editar'; condicao: CondicaoPropria } | { tipo: 'modelo'; base: CondicaoDoCatalogo } | { tipo: 'rascunho'; rascunho: CondicaoPropria }

/** O que a técnica abre: uma condição do catálogo para ajustar (com o ajuste que já tem), ou a própria dela (nova, sem `propria`). */
export type CondicaoAbertaNaHabilidade = { tipo: 'variacao'; base: CondicaoDoCatalogo; ajuste?: AjusteDaCondicao } | { tipo: 'propria'; propria?: CondicaoNaHabilidade }

/** O que o "Salvar só nesta habilidade" e o "Mandar ao mestre" entregam. `ajuste: null` = igual à original (sem variação). */
export type EscolhaDaHabilidade = { tipo: 'ajuste'; ajuste: AjusteDaCondicao | null } | { tipo: 'propria'; propria: CondicaoNaHabilidade }

/** O Desfazer de uma gravação, depois de feito: a condição que volta a ser a salva e a frase do aviso. */
export interface DesfeitoNoEditor {
  salvo: CondicaoPropria
  texto: string
}

/** O renomear com uso (só no catálogo): os lugares que ainda citam o nome de antes e as duas saídas. */
export interface PerguntaDoRenomear {
  texto: string
  lugares: readonly string[]
  /** "Renomear também nos N lugares". */
  tambem: () => Promise<GravacaoDoEditor>
  /** "Só aqui": grava só a condição. */
  soAqui: () => GravacaoDoEditor
}

/** O que quem grava responde: gravou (com a frase e, se houver, o Desfazer), não deu, ou precisa perguntar. */
export type GravacaoDoEditor = { tipo: 'gravou'; texto: string; desfazer?: () => DesfeitoNoEditor } | { tipo: 'falhou'; texto: string } | { tipo: 'perguntar'; pergunta: PerguntaDoRenomear }

export type ModoDoEditorDaCondicao =
  | { tipo: 'catalogo'; abertura: AberturaDoEditor; gravar: (final: CondicaoPropria, salvo: CondicaoPropria | null) => GravacaoDoEditor }
  | {
      tipo: 'habilidade' | 'mestre'
      /** O nome da técnica: o rótulo da variação ("Envenenado (Punho Tóxico)"). */
      rotulo: string
      condicao: CondicaoAbertaNaHabilidade
      gravar: (escolha: EscolhaDaHabilidade) => GravacaoDoEditor
      /** As letras que cabem na técnica; ausente = `ESPACO_DA_CONDICAO_NA_HABILIDADE`. */
      espaco?: number
      /** LC-3c (nº 7c (c)): aberto pelo "Ajustar só neste item" (a peça Condição do item); o Salvar diz "neste item". */
      noItem?: true
    }

/** Os usos da condição salva ("Onde ela aparece") e em quantas fichas ela está posta (o Apagar fica cinza com uso). */
export interface UsosNoEditor {
  usos: readonly UsoDaCondicao[]
  fichas: number
}

/** B36: os selos desta condição que já estão nas batalhas ligadas com a regra de antes da última gravação. */
export interface EmCampoNoEditor {
  quantos: (salva: CondicaoPropria) => number
  /** Eles passam a valer a salva; devolve quantos mudaram. */
  atualizar: (salva: CondicaoPropria) => number
}

export interface EditorPuroDaCondicaoProps {
  modo: ModoDoEditorDaCondicao
  /** O catálogo em volta (as de fábrica e as criadas): o cartão, o nome repetido e as listas das peças. */
  catalogo: readonly CondicaoDoCatalogo[]
  /** O "Começar de", com as de fábrica encobertas; ausente = o catálogo. */
  comSombreadas?: readonly CondicaoDoCatalogo[]
  /** Os usos da salva; ausente = nenhum. */
  usosDe?: (salvo: CondicaoPropria) => UsosNoEditor
  /** O nome de uma condição posta pelo id (o texto dos usos). */
  nomeDaCondicao?: (condId: string) => string | null
  onFechar: () => void
  /** Gravou; `nova` = a condição nasceu agora. */
  onSalvou?: (condicao: CondicaoPropria, nova: boolean) => void
  /** Apagar a criada aberta. Ausente = sem o botão. */
  onApagar?: (condicao: CondicaoPropria) => void
  /** O motor do boneco. */
  motor?: MotorDoBoneco
  /** Uma frase a mais em "Onde ela aparece". */
  nota?: string
  /** Só no catálogo do app: quem já está com a condição na luta. Ausente = sem o aviso. */
  emCampo?: EmCampoNoEditor
  /** Embaixo do "Efeito na tela" escolhido, só no catálogo: o que falta para ele aparecer na aventura. */
  AvisoDoEfeito?: ComponentType<AvisoDoEfeitoProps>
}

// ─── A condição como se grava ───────────────────────────────────────────────

/** Cada campo do prazo comparado: o `Record` sobre `keyof` cobra o campo novo (um prazo só com ele deixaria de ser o padrão). */
const IGUAL_NO_PRAZO: { readonly [C in keyof PrazoDaCondicao]-?: (a: PrazoDaCondicao, b: PrazoDaCondicao) => boolean } = {
  modo: (a, b) => a.modo === b.modo,
  n: (a, b) => a.n === b.n,
  deNovo: (a, b) => a.deNovo === b.deNovo,
  teto: (a, b) => a.teto === b.teto,
  contaNaVez: (a, b) => a.contaNaVez === b.contaNaVez,
  umAlvo: (a, b) => a.umAlvo === b.umAlvo,
  pilhasMultiplicam: (a, b) => JSON.stringify(a.pilhasMultiplicam) === JSON.stringify(b.pilhasMultiplicam),
  tiraComAjuda: (a, b) => a.tiraComAjuda === b.tiraComAjuda,
}

function mesmoPrazo(a: PrazoDaCondicao, b: PrazoDaCondicao): boolean {
  return Object.values(IGUAL_NO_PRAZO).every((igual) => igual(a, b))
}

/** A condição como se grava: as peças, o prazo e as saídas explícitos (o padrão fica ausente), a regra de antes tirada das peças. */
export function paraGravar(condicao: CondicaoPropria): CondicaoPropria {
  const montada = montarCondicao(condicao)
  const { regra: _regra, n: _n, gatilho: _gatilho, pecas: _pecas, prazo: _prazo, saidas: _saidas, confira: _confira, ...identidade } = condicao
  const deHoje = regraDeHoje(montada)
  const gatilho = gatilhoDeHoje(montada)
  return {
    ...identidade,
    ...(deHoje.regra === 'narra' ? {} : { regra: deHoje.regra, n: deHoje.n }),
    ...(gatilho === undefined ? {} : { gatilho }),
    pecas: [...montada.pecas],
    ...(mesmoPrazo(montada.prazo, PRAZO_PADRAO) ? {} : { prazo: montada.prazo }),
    ...(montada.saidas.length === 0 ? {} : { saidas: [...montada.saidas] }),
  }
}

function mesmaCondicao(a: CondicaoPropria, b: CondicaoPropria | null): boolean {
  return b !== null && JSON.stringify(paraGravar(a)) === JSON.stringify(paraGravar(b))
}

/** Um nome livre a partir de `base`: "Congelado (minha)", "Congelado (minha 2)"… */
function nomeLivre(base: string, ocupados: readonly string[]): string {
  const chaves = new Set(ocupados.map(chaveDaCondicao))
  let nome = `${base} (minha)`
  for (let n = 2; chaves.has(chaveDaCondicao(nome)); n += 1) nome = `${base} (minha ${n})`
  return nome
}

/** A pastilha de uma pronta: a de fábrica pelo molde das criadas (`condicaoDaFabrica`), a criada como está. */
function pastilhaDaBase(base: CondicaoDoCatalogo): Pick<CondicaoPropria, 'cor' | 'simbolo' | 'texto' | 'desenho'> {
  const propria = base.pastilha.tipo === 'propria' ? base.pastilha.condicao : condicaoDaFabrica(base.id)
  if (propria === null) return { cor: CORES_DE_CONDICAO[0].valor, simbolo: DESENHO_DA_NOVA }
  return { cor: propria.cor, simbolo: propria.simbolo, ...(propria.texto === undefined ? {} : { texto: propria.texto }), ...(propria.desenho === undefined ? {} : { desenho: propria.desenho }) }
}

/** A regra de uma montada como campos do rascunho: o tipo (só a positiva), as peças, o prazo e as saídas. */
function regraDaMontada(montada: Pick<CondicaoMontada, 'tipo' | 'pecas' | 'prazo' | 'saidas'>): Pick<CondicaoPropria, 'tipo' | 'pecas' | 'prazo' | 'saidas'> {
  const { tipo, pecas, prazo, saidas } = montada
  return { ...(tipo === 'positiva' ? { tipo } : {}), pecas: [...pecas], prazo, saidas: [...saidas] }
}

function idNovo(): string {
  return `cond_${crypto.randomUUID()}`
}

function rascunhoDoCatalogo(abertura: AberturaDoEditor, catalogo: readonly CondicaoDoCatalogo[]): CondicaoPropria {
  const nomes = catalogo.map((condicao) => condicao.nome)
  switch (abertura.tipo) {
    case 'editar':
      return paraGravar(abertura.condicao)
    case 'rascunho':
      return paraGravar(abertura.rascunho)
    case 'modelo':
      return { id: idNovo(), nome: nomeLivre(abertura.base.nome, nomes), ...pastilhaDaBase(abertura.base), ...regraDaMontada(abertura.base.montada) }
    case 'nova': {
      const nome = nomes.some((outro) => chaveDaCondicao(outro) === chaveDaCondicao(NOME_DA_NOVA)) ? nomeLivre(NOME_DA_NOVA, nomes) : NOME_DA_NOVA
      return { id: idNovo(), nome, cor: CORES_DE_CONDICAO[0].valor, simbolo: DESENHO_DA_NOVA, pecas: [] }
    }
  }
}

/** O rascunho da técnica: a base com o ajuste de agora (o id e a pastilha da base), ou a própria dela, ou uma nova. */
function rascunhoDaHabilidade(aberta: CondicaoAbertaNaHabilidade, catalogo: readonly CondicaoDoCatalogo[]): CondicaoPropria {
  if (aberta.tipo === 'variacao') {
    const montada = aberta.ajuste === undefined ? aberta.base.montada : aplicarAjuste(aberta.base.montada, aberta.ajuste)
    return paraGravar({ id: aberta.base.id, nome: aberta.base.nome, ...pastilhaDaBase(aberta.base), ...regraDaMontada(montada) })
  }
  const { propria } = aberta
  if (propria === undefined) return rascunhoDoCatalogo({ tipo: 'nova' }, catalogo)
  return paraGravar({ id: idNovo(), nome: propria.nome, cor: propria.cor, simbolo: propria.simbolo, ...(propria.texto === undefined ? {} : { texto: propria.texto }), ...(propria.desenho === undefined ? {} : { desenho: propria.desenho }), ...regraDaMontada(propria) })
}

function rascunhoInicial(modo: ModoDoEditorDaCondicao, catalogo: readonly CondicaoDoCatalogo[]): CondicaoPropria {
  return modo.tipo === 'catalogo' ? rascunhoDoCatalogo(modo.abertura, catalogo) : rascunhoDaHabilidade(modo.condicao, catalogo)
}

/** O que conta como salvo ao abrir: a criada aberta; na técnica, a condição como ela está nela (a base sem ajuste também). */
function salvoInicial(modo: ModoDoEditorDaCondicao, rascunho: CondicaoPropria): CondicaoPropria | null {
  if (modo.tipo === 'catalogo') return modo.abertura.tipo === 'editar' ? modo.abertura.condicao : null
  return modo.condicao.tipo === 'variacao' || modo.condicao.propria !== undefined ? rascunho : null
}

/**
 * O que a técnica guarda: o ajuste (pelo leitor estrito, o mesmo da mecânica v7), ou a própria. `null` = não passou
 * no leitor (o rótulo vazio ou longo demais, o nome ou a pastilha tortos).
 */
export function escolhaDaHabilidade(aberta: CondicaoAbertaNaHabilidade, rascunho: CondicaoPropria, rotulo: string): EscolhaDaHabilidade | null {
  const montada = montarCondicao(rascunho)
  if (aberta.tipo === 'variacao') {
    const ajuste = ajusteEntre(aberta.base.montada, montada, rotulo.trim())
    if (ajuste === null) return { tipo: 'ajuste', ajuste: null }
    const lido = lerAjusteDaCondicao(ajuste)
    return lido === null ? null : { tipo: 'ajuste', ajuste: lido }
  }
  const { nome, cor, simbolo, texto, desenho } = rascunho
  const propria = lerCondicaoNaHabilidade({ nome, cor, simbolo, ...(texto === undefined ? {} : { texto }), ...(desenho === undefined ? {} : { desenho }), tipo: montada.tipo, pecas: montada.pecas, prazo: montada.prazo, saidas: montada.saidas })
  return propria === null ? null : { tipo: 'propria', propria }
}

/** As letras que a escolha ocupa no JSON da mecânica. */
function tamanhoDaEscolha(escolha: EscolhaDaHabilidade | null): number {
  if (escolha === null) return 0
  return JSON.stringify(escolha.tipo === 'ajuste' ? escolha.ajuste : escolha.propria).length
}

/** A condição com outra identidade: as chaves que a identidade não traz saem (o símbolo digitado apagado, a negativa). */
function comIdentidade(condicao: CondicaoPropria, identidade: IdentidadeDaCondicao): CondicaoPropria {
  const { nome: _nome, cor: _cor, simbolo: _simbolo, texto: _texto, tipo: _tipo, desenho: _desenho, ...resto } = condicao
  return { ...resto, ...identidade }
}

/** O "Ctrl+Z" dentro de um campo de texto é o do próprio campo. */
function digitando(alvo: EventTarget): boolean {
  if (!(alvo instanceof HTMLElement)) return false
  if (alvo.isContentEditable || alvo instanceof HTMLTextAreaElement) return true
  return alvo instanceof HTMLInputElement && !['radio', 'checkbox', 'button', 'submit', 'range', 'color'].includes(alvo.type)
}

function quantos(n: number, um: string, varios: string): string {
  return n === 1 ? `1 ${um}` : `${n} ${varios}`
}

const ROTULO_DO_SALVAR: Readonly<Record<ModoDoEditorDaCondicao['tipo'], string>> = {
  catalogo: 'Salvar no catálogo',
  habilidade: 'Salvar só nesta habilidade',
  mestre: 'Mandar ao mestre',
}
const ROTULO_DO_SALVAR_NO_ITEM = 'Salvar só neste item'

/** A frase do cabeçalho: onde a regra mora e o que vai acontecer ao salvar. */
function trilhaDo(modo: ModoDoEditorDaCondicao, nova: boolean): string {
  if (modo.tipo === 'catalogo') return `${nova ? 'Condição nova. ' : ''}A regra mora aqui; quem põe a condição só escolhe qual e por quantos turnos.`
  const vaiAoMestre = modo.tipo === 'mestre' ? ' Vai ao mestre junto da habilidade e vale quando ele aprovar.' : ''
  if (modo.condicao.tipo === 'variacao') return `Só em ${modo.rotulo}: o que você não mexer segue ${modo.condicao.base.nome}.${vaiAoMestre}`
  return `Condição de ${modo.rotulo}: mora na habilidade, fora do catálogo.${vaiAoMestre}`
}

// ─── As peças da tela ───────────────────────────────────────────────────────

function Secao({ id, titulo, sub, brilho, children }: { id: string; titulo: string; sub?: string; brilho: number; children: ReactNode }) {
  return (
    <section className="lb-cde-secao" id={id} aria-labelledby={`${id}-tit`}>
      <div className="lb-cde-secao__cab">
        <h3 className="lb-cde-secao__tit" id={`${id}-tit`}>
          {titulo}
        </h3>
        {sub !== undefined && <p className="lb-cde-secao__sub">{sub}</p>}
      </div>
      {children}
      {brilho > 0 && <div key={brilho} className="lb-ed__brilho" aria-hidden="true" />}
    </section>
  )
}

/** A moldura da peça (o fio da cor, o medalhão, o nome, a frase, subir, descer e tirar), com o ícone da condição. */
function MolduraDaPeca({ familia, id, nova, brilho, onSubir, onDescer, onTirar, children }: { familia: FamiliaDaPecaDaCondicao; id: string; nova: boolean; brilho: number; onSubir?: () => void; onDescer?: () => void; onTirar: () => void; children: ReactNode }) {
  const entrada = REGISTRO_DAS_PECAS_DA_CONDICAO[familia]
  const tituloId = `${id}-tit`
  const pintar = useVariavelCss('--cor-peca', entrada.cor)
  const botao = (rotulo: string, icone: string, onClick: (() => void) | undefined) => (
    <button type="button" className="lb-ed__bt lb-ed__bt--fantasma lb-ed__bt--p lb-ed__bt--ic" aria-label={rotulo} title={rotulo} disabled={onClick === undefined} onClick={onClick}>
      <GlifoDaCondicao nome={icone} />
    </button>
  )
  return (
    <section ref={pintar} className="lb-pc lb-cde-peca" id={id} data-nova={nova ? '' : undefined} aria-labelledby={tituloId}>
      <div className="lb-pc__cab">
        <span className="lb-pc__med" aria-hidden="true">
          <GlifoDaCondicao nome={entrada.icone} />
        </span>
        <div className="lb-pc__nomes">
          <h4 className="lb-pc__tit" id={tituloId}>
            {entrada.nome}
            {entrada.novo && <span className="lb-cde-novo">novo</span>}
          </h4>
          <p className="lb-pc__faz">{entrada.faz}</p>
        </div>
        <div className="lb-pc__acoes">
          {botao(`Subir ${entrada.nome}`, 'cima', onSubir)}
          {botao(`Descer ${entrada.nome}`, 'baixo', onDescer)}
          {botao(`Tirar ${entrada.nome} (dá para desfazer)`, 'x', onTirar)}
        </div>
      </div>
      <div className="lb-pc__corpo">{children}</div>
      {brilho > 0 && <div key={brilho} className="lb-ed__brilho" aria-hidden="true" />}
    </section>
  )
}

function PorPeca({ cheia, onPor }: { cheia: boolean; onPor: (familia: FamiliaDaPecaDaCondicao) => void }) {
  return (
    <div className="lb-cde-por">
      <p className="lb-cde-rot">{cheia ? `Pôr peça: a condição já tem ${PECAS_DA_CONDICAO_MAX}, o máximo` : 'Pôr peça'}</p>
      <div className="lb-cde-tipos">
        {FAMILIAS_DA_CONDICAO.map((familia) => {
          const entrada = REGISTRO_DAS_PECAS_DA_CONDICAO[familia]
          return (
            <button key={familia} type="button" className="lb-cde-tipo" data-familia={familia} disabled={cheia} onClick={() => onPor(familia)}>
              <span className="lb-pc__med lb-pc__med--p" aria-hidden="true">
                <GlifoDaCondicao nome={entrada.icone} />
              </span>
              <b>
                {entrada.nome}
                {entrada.novo && <span className="lb-cde-novo">novo</span>}
              </b>
              <small>{entrada.faz}</small>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** O renomear com uso: os lugares, "Renomear também", "Só aqui" e "Voltar ao editor". */
function PerguntaDeRenomear({ pergunta, onTambem, onSoAqui, onVoltar }: { pergunta: PerguntaDoRenomear; onTambem: () => void; onSoAqui: () => void; onVoltar: () => void }) {
  return (
    <div className="lb-cde-renomear" role="alertdialog" aria-label="Renomear nos outros lugares">
      <p>{pergunta.texto}</p>
      <ul className="lb-cde-etiquetas">
        {pergunta.lugares.map((lugar, indice) => (
          <li key={indice} className="lb-cde-etiqueta">
            {lugar}
          </li>
        ))}
      </ul>
      <div className="lb-ed__linha-acoes">
        <button type="button" className="lb-ed__bt lb-ed__bt--primario lb-ed__bt--p" onClick={onTambem}>
          Renomear também nos {pergunta.lugares.length} lugares
        </button>
        <button type="button" className="lb-ed__bt lb-ed__bt--fantasma lb-ed__bt--p" onClick={onSoAqui}>
          Só aqui
        </button>
        <button type="button" className="lb-ed__bt lb-ed__bt--fantasma lb-ed__bt--p" onClick={onVoltar}>
          Voltar ao editor
        </button>
      </div>
    </div>
  )
}

interface Aviso {
  texto: string
  desfazer?: () => void
  saindo: boolean
  vez: number
}

function AvisoDoEditor({ aviso, onDesfazer }: { aviso: Aviso | null; onDesfazer: (desfazer: () => void) => void }) {
  const desfazer = aviso?.desfazer
  return (
    <div className="lb-ed__avisos" role="status" aria-live="polite">
      {aviso !== null && (
        <div key={aviso.vez} className="lb-ed__aviso" data-saindo={aviso.saindo ? '' : undefined}>
          <span>{aviso.texto}</span>
          {desfazer !== undefined && (
            <button type="button" className="lb-ed__bt lb-ed__bt--latao lb-ed__bt--p" onClick={() => onDesfazer(desfazer)}>
              Desfazer
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** "Onde ela aparece" na técnica: só nela, e o que segue a original. */
function OndeNaHabilidade({ modo }: { modo: Extract<ModoDoEditorDaCondicao, { tipo: 'habilidade' | 'mestre' }> }) {
  if (modo.condicao.tipo === 'variacao') {
    const { base } = modo.condicao
    return (
      <p className="lb-cde-nota">
        Só em {modo.rotulo}. O que você não mexer segue {base.nome} de agora: se a original mudar nisso, a variação muda junto. Para Contra-condição, "Tira condições" e "se ganhar de
        novo", ela continua sendo {base.nome}.
      </p>
    )
  }
  return <p className="lb-cde-nota">Mora em {modo.rotulo}: não entra no catálogo de condições, e quem tem a habilidade a leva junto (o site e a Arena também).</p>
}

// ─── O editor ───────────────────────────────────────────────────────────────

export function EditorPuroDaCondicao({ modo, catalogo, comSombreadas = catalogo, usosDe, nomeDaCondicao = SEM_NOME_DE_CONDICAO, onFechar, onSalvou, onApagar, motor, nota, emCampo, AvisoDoEfeito }: EditorPuroDaCondicaoProps) {
  const janela = useRef<HTMLDialogElement>(null)
  const tituloId = useId()
  const prefixo = useId().replace(/:/g, '')
  const [rascunho, setRascunho] = useState<CondicaoPropria>(() => rascunhoInicial(modo, catalogo))
  // Como o rascunho abriu: o Fechar da nova só pergunta se algo mudou desde aqui.
  const [inicial] = useState(rascunho)
  const [salvo, setSalvo] = useState<CondicaoPropria | null>(() => salvoInicial(modo, rascunho))
  const [comecouDe, setComecouDe] = useState(modo.tipo === 'catalogo' && modo.abertura.tipo === 'modelo' ? modo.abertura.base.id : '')
  const [pilha, setPilha] = useState<readonly CondicaoPropria[]>([])
  const ultimoPasso = useRef<{ campo: string; quando: number }>({ campo: '', quando: 0 })
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [brilho, setBrilho] = useState<{ alvo: string; vez: number } | null>(null)
  const [pecaNova, setPecaNova] = useState<number | null>(null)
  const [renomear, setRenomear] = useState<{ pergunta: PerguntaDoRenomear; final: CondicaoPropria } | null>(null)
  const [fechando, setFechando] = useState(false)
  // Sobe a cada Atualizar: a conta dos que ainda têm a regra de antes é refeita.
  const [vezDoAtualizar, setVezDoAtualizar] = useState(0)
  const nova = salvo === null
  const naHabilidade = modo.tipo === 'catalogo' ? null : modo
  const variacao = naHabilidade !== null && naHabilidade.condicao.tipo === 'variacao' ? naHabilidade.condicao : null

  const montada = useMemo(() => montarCondicao(rascunho), [rascunho])
  // O cartão, o boneco, os usos e o tamanho seguem um passo atrás da digitação: a tecla não espera por eles.
  const montadaAdiada = useDeferredValue(montada)
  const rascunhoAdiado = useDeferredValue(rascunho)
  const contexto = useMemo<ContextoDasFrases>(() => ({ todas: [...catalogo.filter((condicao) => condicao.id !== rascunho.id).map((condicao) => condicao.montada), montadaAdiada] }), [catalogo, rascunho.id, montadaAdiada])
  const pastilha = simboloDaCondicaoPropria(rascunho)
  const avisos = useMemo(() => avisosDe(montada, contexto), [montada, contexto])
  const espaco = naHabilidade?.espaco ?? ESPACO_DA_CONDICAO_NA_HABILIDADE
  const tamanho = useMemo(() => (naHabilidade === null ? 0 : tamanhoDaEscolha(escolhaDaHabilidade(naHabilidade.condicao, rascunhoAdiado, naHabilidade.rotulo))), [naHabilidade, rascunhoAdiado])
  const problema = avisos.find((item) => item.impedeSalvar)?.texto ?? problemaDaHabilidade(naHabilidade, tamanho, espaco)
  const sujo = !mesmaCondicao(rascunho, salvo)
  const usosDaSalva = useMemo(() => (salvo === null || usosDe === undefined ? SEM_USOS : usosDe(salvo)), [salvo, usosDe])
  const comARegraDeAntes = useMemo(() => (salvo === null || emCampo === undefined ? 0 : emCampo.quantos(salvo)), [salvo, emCampo, vezDoAtualizar])
  const citadaPor = useMemo(() => quemCita(montadaAdiada, contexto).filter((citacao) => ehDaFabrica(citacao.condicao.id)), [montadaAdiada, contexto])
  const pastilhaDe = useCallback((id: string) => {
    const achada = catalogo.find((condicao) => condicao.id === id)
    return achada === undefined ? null : simboloDoCatalogo(achada)
  }, [catalogo])

  useEffect(() => {
    const aberta = janela.current
    if (aberta === null) return
    const quemAbriu = document.activeElement instanceof HTMLElement ? document.activeElement : null
    aberta.showModal()
    return () => {
      aberta.close()
      quemAbriu?.focus()
    }
  }, [])

  useEffect(() => {
    if (aviso === null) return
    const relogio = window.setTimeout(() => setAviso(aviso.saindo ? null : { ...aviso, saindo: true }), aviso.saindo ? SAIDA_DO_AVISO_MS : AVISO_MS)
    return () => window.clearTimeout(relogio)
  }, [aviso])

  const avisar = (texto: string, desfazer?: () => void) => setAviso({ texto, ...(desfazer === undefined ? {} : { desfazer }), saindo: false, vez: performance.now() })

  /** Troca o rascunho e guarda o passo de antes no Ctrl+Z; o mesmo `campo` em sequência rápida vira um passo só. */
  const mudar = (proximo: CondicaoPropria, campo: string | null) => {
    const agora = performance.now()
    const junta = campo !== null && ultimoPasso.current.campo === campo && agora - ultimoPasso.current.quando < JUNTAR_MS
    if (!junta) setPilha((antes) => [...antes.slice(-(PILHA_MAX - 1)), rascunho])
    ultimoPasso.current = { campo: campo ?? '', quando: agora }
    setFechando(false)
    setRascunho(proximo)
  }

  const desfazer = () => {
    const anterior = pilha[pilha.length - 1]
    if (anterior === undefined) {
      avisar('Nada para desfazer.')
      return
    }
    setPilha(pilha.slice(0, -1))
    ultimoPasso.current = { campo: '', quando: 0 }
    setRascunho(anterior)
    avisar('Desfeito.')
  }

  const pecas = montada.pecas
  const comPecas = (lista: readonly PecaDaCondicao[]) => ({ ...rascunho, pecas: [...lista] })
  const mudarPeca = (indice: number, peca: PecaDaCondicao) => mudar(comPecas(pecas.map((atual, i) => (i === indice ? peca : atual))), `peca-${indice}`)
  const moverPeca = (indice: number, passo: -1 | 1) => {
    const lista = [...pecas]
    const [saiu] = lista.splice(indice, 1)
    if (saiu === undefined) return
    lista.splice(indice + passo, 0, saiu)
    setPecaNova(null)
    mudar(comPecas(lista), null)
  }
  const tirarPeca = (indice: number) => {
    const antes = rascunho
    mudar(comPecas(pecas.filter((_, i) => i !== indice)), null)
    setPecaNova(null)
    const nome = REGISTRO_DAS_PECAS_DA_CONDICAO[pecas[indice]?.tipo ?? 'vez'].nome
    avisar(`${nome} saiu.`, () => setRascunho(antes))
  }
  const porPeca = (familia: FamiliaDaPecaDaCondicao) => {
    if (pecas.length >= PECAS_DA_CONDICAO_MAX) return
    mudar(comPecas([...pecas, entradaDaPecaDaCondicao(familia).nova()]), null)
    setPecaNova(pecas.length)
    window.requestAnimationFrame(() => document.getElementById(`${prefixo}-peca-${pecas.length}`)?.scrollIntoView({ block: 'nearest' }))
  }

  const comecarDe = (base: CondicaoDoCatalogo | null) => {
    setComecouDe(base === null ? '' : base.id)
    const { tipo: _tipo, pecas: _pecas, prazo: _prazo, saidas: _saidas, ...resto } = rascunho
    mudar(base === null ? { ...resto, pecas: [] } : { ...resto, ...regraDaMontada(base.montada) }, null)
    if (base !== null) avisar(`As peças, o prazo e as saídas de ${base.nome} entraram. O nome continua o seu.`)
  }

  /** O cartão leva à seção: rola até ela, acende o brilho e põe o foco no primeiro controle. */
  const irPara = (alvo: AlvoDoPapel, porTeclado: boolean) => {
    const id = alvo.tipo === 'peca' ? `${prefixo}-peca-${alvo.indice}` : `${prefixo}-sec-${alvo.secao}`
    const elemento = document.getElementById(id)
    if (elemento === null) return
    const reduzido = porTeclado || movimentoReduzido()
    elemento.scrollIntoView({ block: 'start', behavior: reduzido ? 'auto' : 'smooth' })
    setBrilho((antes) => ({ alvo: id, vez: (antes?.vez ?? 0) + 1 }))
    const primeiro = elemento.querySelector('input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)')
    if (primeiro instanceof HTMLElement) primeiro.focus({ preventScroll: true })
  }
  const brilhoDe = (id: string) => (brilho !== null && brilho.alvo === id ? brilho.vez : 0)

  const depoisDeSalvar = (final: CondicaoPropria, texto: string, desfazerGravacao?: () => DesfeitoNoEditor) => {
    const eraNova = nova
    setSalvo(final)
    setRascunho(final)
    setRenomear(null)
    avisar(
      texto,
      desfazerGravacao === undefined
        ? undefined
        : () => {
            const volta = desfazerGravacao()
            setSalvo(volta.salvo)
            avisar(volta.texto)
          },
    )
    onSalvou?.(final, eraNova)
  }

  /** O que quem grava respondeu: o aviso de que não deu, a pergunta do renomear, ou o salvo. */
  const tratar = (resultado: GravacaoDoEditor, final: CondicaoPropria) => {
    switch (resultado.tipo) {
      case 'falhou':
        avisar(resultado.texto)
        return
      case 'perguntar':
        setRenomear({ pergunta: resultado.pergunta, final })
        return
      case 'gravou':
        depoisDeSalvar(final, resultado.texto, resultado.desfazer)
    }
  }

  const salvar = () => {
    if (problema !== null) {
      avisar(`Ainda não salva: ${problema}`)
      return
    }
    if (modo.tipo === 'catalogo') {
      const final = lerCondicaoPropria(paraGravar(rascunho))
      if (final === null) {
        avisar('Não deu para salvar: confira o nome e a pastilha.')
        return
      }
      tratar(modo.gravar(final, salvo), final)
      return
    }
    // A escolha sai do rascunho de agora (o tamanho do cartão segue um passo atrás): o que se grava é sempre o da tela.
    const escolha = escolhaDaHabilidade(modo.condicao, rascunho, modo.rotulo)
    if (escolha === null) {
      avisar('Não deu para salvar: confira o nome e a pastilha.')
      return
    }
    const problemaDeAgora = problemaDaHabilidade(modo, tamanhoDaEscolha(escolha), espaco)
    if (problemaDeAgora !== null) {
      avisar(`Ainda não salva: ${problemaDeAgora}`)
      return
    }
    tratar(modo.gravar(escolha), paraGravar(rascunho))
  }

  const atualizarEmCampo = () => {
    if (salvo === null || emCampo === undefined) return
    const mudaram = emCampo.atualizar(salvo)
    setVezDoAtualizar((vez) => vez + 1)
    avisar(mudaram === 0 ? 'Ninguém em campo está com a regra de antes.' : `${quantos(mudaram, 'atualizado', 'atualizados')} em campo. Para voltar, desfaça a linha no registro da batalha.`)
  }

  const renomearTambem = async () => {
    if (renomear === null) return
    const { pergunta, final } = renomear
    tratar(await pergunta.tambem(), final)
  }

  const fechar = () => {
    // A nova (ou a cópia do modelo) que ninguém mexeu não perde nada ao fechar: fecha de uma vez.
    const perdeAlgo = salvo === null ? !mesmaCondicao(rascunho, inicial) : sujo
    if (perdeAlgo && !fechando) {
      setFechando(true)
      avisar('Há mudanças não salvas. Fechar de novo descarta.')
      return
    }
    onFechar()
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDialogElement>) => {
    // As teclas do editor não sobem para o menu ou o painel atrás dele.
    evento.stopPropagation()
    const comCtrl = (evento.ctrlKey || evento.metaKey) && !evento.shiftKey && !evento.altKey
    if (comCtrl && evento.key.toLowerCase() === 's') {
      evento.preventDefault()
      salvar()
      return
    }
    if (!comCtrl || evento.key.toLowerCase() !== 'z' || digitando(evento.target)) return
    evento.preventDefault()
    desfazer()
  }

  // O Desfazer do aviso some antes de desfazer: o desfazer pode avisar de novo ("Renomear desfeito"), e esse fica.
  const desfazerDoAviso = (desfazerAgora: () => void) => {
    setAviso(null)
    desfazerAgora()
  }

  const nomeNaTela = rascunho.nome.trim() || 'Sem nome'
  const titulo = variacao === null || naHabilidade === null ? nomeNaTela : nomeDaVariacao(variacao.base.nome, naHabilidade.rotulo)
  const identidade: IdentidadeDaCondicao = {
    nome: rascunho.nome,
    cor: rascunho.cor,
    simbolo: rascunho.simbolo,
    ...(rascunho.texto === undefined ? {} : { texto: rascunho.texto }),
    ...(rascunho.tipo === undefined ? {} : { tipo: rascunho.tipo }),
    ...(rascunho.desenho === undefined ? {} : { desenho: rascunho.desenho }),
  }
  const emUso = usosDaSalva.usos.length + usosDaSalva.fichas
  const secao = (nomeDaSecao: string) => `${prefixo}-sec-${nomeDaSecao}`
  const comComecarDe = nova && !(modo.tipo === 'catalogo' && modo.abertura.tipo === 'rascunho')
  const pertoDoTeto = naHabilidade !== null && tamanho > espaco * PERTO_DO_TETO

  return createPortal(
    <dialog
      ref={janela}
      className="lb-ed lb-cde"
      // O papel explícito: as janelas do app reconhecem uma camada por cima pelo [role="dialog"].
      role="dialog"
      aria-labelledby={tituloId}
      onKeyDown={aoTeclar}
      onCancel={(evento) => {
        evento.preventDefault()
        fechar()
      }}
    >
      <header className="lb-ed__cab">
        <h2 className="lb-ed__tit lb-cde-tit" id={tituloId}>
          <PastilhaDeCondicao symbol={pastilha} tamanho={30} />
          <span>{titulo}</span>
        </h2>
        <span className="lb-ed__trilha">{trilhaDo(modo, nova)}</span>
        <div className="lb-ed__cab-acoes">
          <span className="lb-cde-estado" data-sujo={sujo ? '' : undefined}>
            <i aria-hidden="true" />
            {sujo ? 'Mudanças não salvas' : 'Salvo'}
          </span>
          {onApagar !== undefined && salvo !== null && (
            <button
              type="button"
              className="lb-ed__bt lb-ed__bt--fantasma"
              disabled={emUso > 0}
              title={emUso > 0 ? `Está em uso (${quantos(emUso, 'lugar', 'lugares')}): tire de lá antes.` : 'Tira do catálogo e das fichas do mapa'}
              onClick={() => onApagar(salvo)}
            >
              Apagar
            </button>
          )}
          <button type="button" className="lb-ed__bt lb-ed__bt--fantasma" disabled={pilha.length === 0} aria-keyshortcuts="Control+Z" onClick={desfazer}>
            Desfazer <kbd className="lb-ed__kbd">Ctrl Z</kbd>
          </button>
          <button type="button" className="lb-ed__bt lb-ed__bt--fantasma" onClick={fechar}>
            {fechando ? 'Descartar e fechar' : 'Fechar'}
          </button>
          <button type="button" className="lb-ed__bt lb-ed__bt--primario" aria-keyshortcuts="Control+S" aria-disabled={problema !== null} title={problema === null ? 'Ctrl+S' : `Ainda não salva: ${problema}`} onClick={salvar}>
            {modo.tipo === 'habilidade' && modo.noItem === true ? ROTULO_DO_SALVAR_NO_ITEM : ROTULO_DO_SALVAR[modo.tipo]} <kbd className="lb-ed__kbd">Ctrl S</kbd>
          </button>
        </div>
      </header>

      {renomear !== null && <PerguntaDeRenomear pergunta={renomear.pergunta} onTambem={() => void renomearTambem()} onSoAqui={() => tratar(renomear.pergunta.soAqui(), renomear.final)} onVoltar={() => setRenomear(null)} />}

      <div className="lb-ed__corpo">
        <div className="lb-ed__editor lb-cde-form">
          {rascunho.confira !== undefined && (
            <p className="lb-ed__alerta" role="note">
              Confira: {rascunho.confira}
            </p>
          )}
          {comARegraDeAntes > 0 && (
            <div className="lb-cde-emcampo" role="note">
              <span>{comARegraDeAntes} em campo com a regra de antes. O que você salvou vale para os próximos.</span>
              <button type="button" className="lb-ed__bt" onClick={atualizarEmCampo}>
                {comARegraDeAntes === 1 ? 'Atualizar o que está em campo' : 'Atualizar os que estão em campo'}
              </button>
            </div>
          )}
          {pertoDoTeto && (
            <p className="lb-ed__alerta" role="note">
              {tamanho > espaco ? 'Não cabe na habilidade' : 'Perto do teto da habilidade'}: a condição ocupa {tamanho} de {espaco} letras. Tire peças, saídas ou texto da Nota para caber folgada.
            </p>
          )}
          {comComecarDe && (
            <Secao id={secao('comecar')} titulo="Começar de" sub="Opcional: copia as peças, o prazo e as saídas de uma pronta. O nome continua o seu." brilho={0}>
              <ComecarDe opcoes={comSombreadas} valor={comecouDe} aoEscolher={comecarDe} />
            </Secao>
          )}
          {variacao === null ? (
            <Secao id={secao('identidade')} titulo="Nome e pastilha" sub="A pastilha é o que o mapa, a ficha e a batalha desenham." brilho={brilhoDe(secao('identidade'))}>
              <NomeEPastilha id={rascunho.id} identidade={identidade} aoMudar={(ident) => mudar(comIdentidade(rascunho, ident), 'identidade')} contexto={contexto} focarNome={nova && !(modo.tipo === 'catalogo' && modo.abertura.tipo === 'editar')} />
            </Secao>
          ) : (
            <Secao id={secao('identidade')} titulo="Nome e pastilha" sub={`São os de ${variacao.base.nome}: a variação muda só a regra.`} brilho={brilhoDe(secao('identidade'))}>
              <p className="lb-cde-nota">Na batalha, a pílula diz "{titulo}".</p>
            </Secao>
          )}
          <Secao id={secao('pecas')} titulo="O que ela faz" sub="As mesmas peças do editor de habilidades. Cada uma se lê como uma frase; o cartão à direita junta as frases." brilho={brilhoDe(secao('pecas'))}>
            {pecas.length === 0 ? (
              <p className="lb-ed__vazio">Sem peça, o cartão diz "o mestre narra" e a batalha não aplica nada. Ponha a primeira abaixo.</p>
            ) : (
              <div className="lb-cde-pecas">
                {pecas.map((peca, indice) => {
                  const entrada = entradaDaPecaDaCondicao(peca.tipo)
                  const id = `${prefixo}-peca-${indice}`
                  return (
                    <MolduraDaPeca
                      key={`${indice}-${peca.tipo}`}
                      familia={peca.tipo}
                      id={id}
                      nova={pecaNova === indice}
                      brilho={brilhoDe(id)}
                      onSubir={indice === 0 ? undefined : () => moverPeca(indice, -1)}
                      onDescer={indice === pecas.length - 1 ? undefined : () => moverPeca(indice, 1)}
                      onTirar={() => tirarPeca(indice)}
                    >
                      <entrada.Componente peca={peca} condicao={montada} aoMudar={(mudada: PecaDaCondicao) => mudarPeca(indice, mudada)} contexto={contexto} pastilhaDe={pastilhaDe} />
                    </MolduraDaPeca>
                  )
                })}
              </div>
            )}
            <PorPeca cheia={pecas.length >= PECAS_DA_CONDICAO_MAX} onPor={porPeca} />
          </Secao>
          <Secao id={secao('prazo')} titulo="Prazo, pilhas e saída" sub="Toda condição tem prazo e jeito de sair. Quem põe (a habilidade, o item, o mestre) pode trocar só os turnos." brilho={brilhoDe(secao('prazo'))}>
            <PrazoESaida
              condicao={montada}
              aoMudarPrazo={(prazo) => mudar({ ...rascunho, prazo }, 'prazo')}
              aoMudarSaidas={(saidas) => mudar({ ...rascunho, saidas }, 'saidas')}
              contexto={contexto}
              pastilhaDe={pastilhaDe}
            />
          </Secao>
          {/* O CORPO NA TELA: só na condição salva (a da habilidade não leva o campo). */}
          {naHabilidade === null && (
            <Secao id={secao('efeito')} titulo="Efeito na tela" sub="Opcional: o que a tela de quem joga com a ficha mostra enquanto ela dura." brilho={0}>
              <EfeitoNaTelaDaCondicao valor={rascunho.efeitoNaTela} aoMudar={(efeito) => mudar(comEfeitoNaTela(rascunho, efeito), 'efeitoNaTela')} Aviso={AvisoDoEfeito} />
            </Secao>
          )}
          <Secao id={secao('onde')} titulo="Onde ela aparece" sub={naHabilidade === null ? 'O que você salva aqui já pode ser usado em todos estes lugares.' : 'Na habilidade, e só nela.'} brilho={0}>
            {naHabilidade === null ? <OndeAparece tipo={montada.tipo} usos={usosDaSalva.usos} citadaPor={citadaPor} nomeDaCondicao={nomeDaCondicao} /> : <OndeNaHabilidade modo={naHabilidade} />}
            {nota !== undefined && <p className="lb-cde-nota">{nota}</p>}
          </Secao>
        </div>

        <aside className="lb-ed__ver lb-cde-ver" aria-label="Cartão e teste">
          <p className="lb-cde-ver__rot">
            <span>Como fica no cartão</span>
            <span>clique numa linha para ir até ela</span>
          </p>
          <PapelDaCondicao condicao={montadaAdiada} pastilha={pastilha} contexto={contexto} deFabrica={false} aoIr={irPara} />
          <BonecoDaCondicao condicao={montadaAdiada} pastilha={pastilha} contexto={contexto} motor={motor} onde={`${prefixo}-ed`} />
        </aside>
      </div>

      <AvisoDoEditor aviso={aviso} onDesfazer={desfazerDoAviso} />
    </dialog>,
    document.body,
  )
}

/** O que impede salvar na técnica: o rótulo da variação vazio, ou a condição maior que o espaço. `null` = nada. */
function problemaDaHabilidade(modo: Extract<ModoDoEditorDaCondicao, { tipo: 'habilidade' | 'mestre' }> | null, tamanho: number, espaco: number): string | null {
  if (modo === null) return null
  if (modo.condicao.tipo === 'variacao' && modo.rotulo.trim() === '') return 'dê um nome à habilidade antes: ele é o nome da variação.'
  if (tamanho > espaco) return `não cabe na habilidade (${tamanho} de ${espaco} letras). Tire peças, saídas ou texto da Nota.`
  return null
}

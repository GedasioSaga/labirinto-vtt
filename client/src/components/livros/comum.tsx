import { useEffect, useState } from 'react'
import { copiasForaDosMapas } from '../../lib/fichasNoAcervo'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { lerIndiceDasPastas } from '../../lib/pastasDeMapas'
import { FORCA_PADRAO, type Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { ESCOLHA_DAS_ARMAS } from '../../lib/batalha/leituraDaFicha'
import { useMundoDoLivroStore, type MudancaDoMundo } from '../../stores/mundoDoLivroStore'
import { useToastStore } from '../../stores/toastStore'
import { ImagemOuIniciais } from '../FichaPecas'

/**
 * Peças comuns das páginas do mundo do livro: o retrato redondo, a força
 * escrita como a tela a mostra ("×1,5"), o "visto hoje" e o gravar com aviso
 * e Desfazer. Sem regra de jogo aqui: as regras são de lib/livros/.
 */

/** "×1,5", "×0,75", "×1": a força como o protótipo e o deslizante a escrevem. */
export function formatarForca(forca: number): string {
  return `×${String(Math.round(forca * 100) / 100).replace('.', ',')}`
}

/** O número com o separador de milhar do português ("1.250"). */
export function formatarNumero(valor: number): string {
  return valor.toLocaleString('pt-BR')
}

/** A força mudou do padrão (a tela destaca em latão). */
export function forcaMexida(forca: number): boolean {
  return forca !== FORCA_PADRAO
}

const DIA_MS = 24 * 60 * 60 * 1000

/** "visto hoje", "visto ontem", "visto há 3 dias", "visto em 12/10": o quando da mesa, sem minuto. */
export function fraseDoVisto(vistoEm: number, agora: number): string {
  const hoje = new Date(agora)
  hoje.setHours(0, 0, 0, 0)
  const dia = new Date(vistoEm)
  dia.setHours(0, 0, 0, 0)
  const dias = Math.round((hoje.getTime() - dia.getTime()) / DIA_MS)
  if (dias <= 0) return 'visto hoje'
  if (dias === 1) return 'visto ontem'
  if (dias < 7) return `visto há ${dias} dias`
  return `visto em ${new Date(vistoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`
}

/** "Humano · Navegador": as escolhas de texto da ficha, na ordem do sistema (sem o "Armas por batalha", que é número). */
export function escolhasDaFicha(personagem: Personagem, sistema: SistemaDeRpg | undefined): string {
  if (sistema === undefined) return ''
  return sistema.escolhas
    .filter((escolha) => escolha.id !== ESCOLHA_DAS_ARMAS)
    .map((escolha) => (personagem.escolhas[escolha.id] ?? '').trim())
    .filter((valor) => valor.length > 0)
    .slice(0, 2)
    .join(' · ')
}

/** O primeiro nome ("Recruta" de "Recruta da Marinha"), para "Recruta 3" e "hoje com Bruno". */
export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome
}

/** Pede menos movimento: as saídas animadas viram instantâneas. */
export function movimentoReduzido(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export type TamanhoDoRetrato = 'p' | 'm' | 'g'

/** O retrato redondo com o aro de latão; sem foto, as iniciais (`ImagemOuIniciais`). */
export function Retrato({ imagem, nome, tamanho = 'm' }: { imagem: string | null; nome: string; tamanho?: TamanhoDoRetrato }) {
  return (
    <span className={`mu-retrato mu-retrato--${tamanho}`} aria-hidden="true">
      <ImagemOuIniciais imagem={imagem} nome={nome} />
    </span>
  )
}

/** Vai no meio de "Não deu para guardar: <motivo>.": fora do app, a frase do app em vez do erro cru da ponte. */
function mensagemDoErro(erro: unknown): string {
  return motivoDaFalhaDeDisco(erro)
}

export interface AvisoDaMudanca {
  /** A frase do que aconteceu ("“beto” agora entra como Aira."). */
  texto: string
  /** A mudança que volta atrás; ausente = o aviso só informa. */
  desfazer?: MudancaDoMundo
}

/**
 * Grava pelo funil único do mundo (`useMundoDoLivroStore().mudar`) e conta o
 * que fez num aviso com Desfazer. Falha vira aviso de erro com a razão.
 * Devolve se gravou. `pastaId` grava naquela pasta mesmo com o mundo já
 * fechado (a nota pendente que a página grava ao desmontar, depois do Esc).
 */
export async function gravarNoMundo(mudanca: MudancaDoMundo, aviso?: AvisoDaMudanca, pastaId?: string): Promise<boolean> {
  const toasts = useToastStore.getState()
  try {
    await useMundoDoLivroStore.getState().mudar(mudanca, pastaId)
  } catch (erro) {
    toasts.push('error', `Não deu para guardar: ${mensagemDoErro(erro)}.`)
    return false
  }
  if (aviso === undefined) return true
  const desfazer = aviso.desfazer
  if (desfazer === undefined) {
    toasts.push('info', aviso.texto)
    return true
  }
  avisarComDesfazer(aviso.texto, () => {
    useMundoDoLivroStore
      .getState()
      .mudar(desfazer, pastaId)
      .then(
        () => useToastStore.getState().push('info', 'Desfeito.'),
        (erro: unknown) => useToastStore.getState().push('error', `Não deu para desfazer: ${mensagemDoErro(erro)}.`),
      )
  })
  return true
}

/**
 * Tira um NPC do bestiário com Desfazer. Apagar um modelo solta as variações
 * dele na mesma gravação (`sincronizarVariacoes`: viram NPC único); o Desfazer
 * devolve o modelo E religa as variações que ainda estão soltas. Antes só o
 * modelo voltava, e a família se perdia para sempre.
 */
export function apagarNoMundo(personagens: readonly Personagem[], apagado: Personagem): void {
  const indice = personagens.findIndex((candidato) => candidato.id === apagado.id)
  const familia = new Set(personagens.filter((candidato) => candidato.combate?.modeloId === apagado.id).map((variacao) => variacao.id))
  let texto = `${apagado.nome} saiu do bestiário.`
  if (familia.size === 1) texto = `${apagado.nome} saiu do bestiário. A variação dele virou NPC único.`
  else if (familia.size > 1) texto = `${apagado.nome} saiu do bestiário. As ${familia.size} variações dele viraram NPC único.`
  const religar = (personagem: Personagem): Personagem =>
    familia.has(personagem.id) && personagem.combate !== undefined && personagem.combate.modeloId === undefined
      ? { ...personagem, combate: { ...personagem.combate, modeloId: apagado.id } }
      : personagem
  void gravarNoMundo((lista) => lista.filter((candidato) => candidato.id !== apagado.id), {
    texto,
    desfazer: (lista) => {
      const comOModelo = lista.some((candidato) => candidato.id === apagado.id) ? lista : [...lista.slice(0, indice), apagado, ...lista.slice(indice)]
      return familia.size === 0 ? comOModelo : comOModelo.map(religar)
    },
  })
}

/** Uma ficha que saiu da lista e o lugar em que estava, para o Desfazer a pôr de volta ali. */
interface FichaQueSaiu {
  personagem: Personagem
  indice: number
}

/** Põe de volta as fichas que saíram, no lugar de antes e com o mesmo id; a que já voltou (outro Desfazer) não duplica. */
function devolverNoLugar(lista: Personagem[], voltam: readonly FichaQueSaiu[]): Personagem[] {
  const presentes = new Set(lista.map((personagem) => personagem.id))
  const resultado = [...lista]
  // Em ordem crescente de lugar: cada uma volta ao índice que tinha com as de antes dela já no lugar.
  for (const { personagem, indice } of [...voltam].sort((a, b) => a.indice - b.indice)) {
    if (presentes.has(personagem.id)) continue
    resultado.splice(Math.min(indice, resultado.length), 0, personagem)
  }
  return resultado
}

/**
 * "APAGAR CÓPIAS QUE NÃO ESTÃO EM NENHUM MAPA" do bestiário, já confirmado.
 * A conta (`copiasForaDosMapas`: só cópia numerada, sem token em mapa nenhum)
 * roda de novo sobre a lista do disco, na mesma gravação: a tela pode estar
 * um passo atrás. Grava na pasta em que o mestre pediu, e o Desfazer também,
 * mesmo que outro mundo abra no meio. Devolve quantas saíram (0 = nada mudou,
 * e não há aviso).
 */
export async function apagarCopiasNoMundo(nomeDoModelo: string, ids: readonly string[], usadas: ReadonlySet<string>): Promise<number> {
  const pastaId = useMundoDoLivroStore.getState().aberto?.pastaId
  if (pastaId === undefined) return 0
  let saidas: FichaQueSaiu[] = []
  const gravou = await gravarNoMundo(
    (lista) => {
      const saem = new Set(copiasForaDosMapas(lista, ids, usadas).map((copia) => copia.id))
      saidas = lista.flatMap((personagem, indice) => (saem.has(personagem.id) ? [{ personagem, indice }] : []))
      return saem.size === 0 ? lista : lista.filter((personagem) => !saem.has(personagem.id))
    },
    undefined,
    pastaId,
  )
  const voltam = saidas
  if (!gravou || voltam.length === 0) return 0
  const texto = voltam.length === 1 ? `${nomeDoModelo}: 1 cópia apagada.` : `${nomeDoModelo}: ${voltam.length} cópias apagadas.`
  avisarComDesfazer(texto, () => void gravarNoMundo((lista) => devolverNoLugar(lista, voltam), { texto: 'Desfeito.' }, pastaId))
  return voltam.length
}

/** O aviso com Desfazer do mundo que está na tela agora (id do toast), ou nenhum. */
let avisoDoDesfazer: string | null = null

/**
 * Aviso com Desfazer do mundo do livro: UM por vez, o da última mudança. O
 * novo tira o anterior da tela; com os dois juntos, o primeiro Desfazer da
 * pilha voltava a mudança velha (a variação) e não a que a pessoa acabou de
 * fazer (o Justo).
 */
export function avisarComDesfazer(texto: string, desfazer: () => void): void {
  const toasts = useToastStore.getState()
  if (avisoDoDesfazer !== null) toasts.dismiss(avisoDoDesfazer)
  const id = toasts.push('info', texto, undefined, {
    actions: [
      {
        label: 'Desfazer',
        run: () => {
          if (avisoDoDesfazer === id) avisoDoDesfazer = null
          desfazer()
        },
      },
    ],
  })
  avisoDoDesfazer = id
}

/** Sem a marca "Só no cenário": volta à ordem dos turnos. A chave sai do objeto (nada de `soCenario: undefined` gravado). */
export function semCenario(personagem: Personagem): Personagem {
  if (personagem.soCenario === undefined) return personagem
  const { soCenario: _soCenario, ...resto } = personagem
  return resto
}

/** Troca a ficha de mesmo id na lista (ficha que sumiu no meio: nada muda). */
export function trocarFicha(personagens: Personagem[], id: string, trocar: (personagem: Personagem) => Personagem): Personagem[] {
  return personagens.map((personagem) => (personagem.id === id ? trocar(personagem) : personagem))
}

export interface PastaDoMundo {
  nome: string
  /** Os mapas que usam os personagens da pasta (os que não estão em "Configurar só neste mapa"). */
  mapas: number
}

/** O nome da pasta aberta e quantos mapas a usam, do índice das pastas. `null` enquanto lê (ou sem índice). */
export function usePastaDoMundo(pastaId: string | undefined): PastaDoMundo | null {
  const [pasta, setPasta] = useState<PastaDoMundo | null>(null)
  useEffect(() => {
    if (pastaId === undefined) return
    let vivo = true
    void lerIndiceDasPastas().then(({ indice }) => {
      if (!vivo) return
      const achada = indice.pastas.find((candidata) => candidata.id === pastaId)
      const mapas = indice.mapas.filter((lugar) => lugar.pastaId === pastaId && lugar.proprio !== true).length
      setPasta(achada === undefined ? null : { nome: achada.nome, mapas })
    })
    return () => {
      vivo = false
    }
  }, [pastaId])
  return pasta
}

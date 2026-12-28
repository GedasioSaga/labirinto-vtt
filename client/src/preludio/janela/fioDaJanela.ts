import type { Canal } from '../../net/visaoDeTeste/canal'
import type { Personagem } from '../../lib/personagem'
import type { LigaCena, LigaFicha } from '../../lib/preparo/tipos'
import type { AlvoDaCitacao } from '../editor/citacao'
import type { OndeEsta } from '../estado/lugar'
import type { Abertura, RespostaDoNaoSalvo } from '../mesa/ponte'
import {
  lerRecadoDaMesa,
  motivoParaOFio,
  nomeParaOFio,
  pedidoDoPreludio,
  type AbaDoVerbete,
  type AndamentoDoPor,
  type ComoVaiAoMapa,
  type CorpoDoPedido,
  type EstadoDaMesa,
  type ImagemAMostrar,
  type ItemNaMesa,
  type MudancaNoPreparo,
  type PedidoDeMapa,
  type SecaoParaOMapa,
  type TipoParaOMapa,
  type VerbeteParaOMapa,
} from './protocolo'

/**
 * O FIO, VISTO DA JANELA DO PRELÚDIO. Sem React e sem a loja: quem liga
 * (`JanelaDoPreludio.tsx`) entrega o que fazer com cada recado, e os testes
 * trocam o canal pelo par em memória.
 *
 * - Ao ligar, diz `ola`: a mesa responde com o estado e o foco que esperava.
 * - Um `ping` a cada `PING_MS`; sem `pong` por `VIVA_MS`, a faixa diz que a mesa
 *   não responde (a principal recarregou, ou travou).
 * - O link de cena e pino do roteiro vira `ir-a-mesa`; a mesa confere e responde
 *   como foi (abriu, não deu, ou é preciso decidir o trabalho não salvo).
 * - `salvar-agora` (a principal vai fechar): grava tudo e responde `gravou`.
 */

export const PING_MS = 2000
/** Quanto o "Virar NPC" espera a mesa gravar a ficha na pasta. */
const ESPERA_DA_FICHA_MS = 15000
export const MESA_NAO_GRAVOU_A_FICHA = 'A janela do mapa não respondeu a tempo. A ficha pode não ter sido gravada: confira na pasta.'
/** Criar o mapa pode trazer uma imagem grande para o fundo. */
const ESPERA_DO_MAPA_NOVO_MS = 45_000
export const MESA_NAO_FEZ_O_MAPA = 'A janela do mapa não respondeu a tempo, e o mapa pode não ter nascido. Clique de novo: se ele já existir, não nasce outro.'
/** Ler, cortar e reduzir uma foto grande, e guardar as duas no disco. */
const ESPERA_DA_IMAGEM_MS = 20_000
const MESA_NAO_MOSTROU = 'A janela do mapa não respondeu a tempo. Confira no chat se a imagem saiu.'
const MESA_NAO_TROCOU_O_BONECO = 'A janela do mapa não respondeu a tempo. O boneco pode não ter trocado de imagem: confira no mapa.'
export const VIVA_MS = 6000
/** Quanto o link espera a mesa abrir o mapa: a leitura, a tela do editor e a cena (`irParaAMesa.ts`) cabem aqui. */
const ESPERA_DO_MAPA_MS = 30_000
const MESA_SUMIU = 'A janela do mapa não está respondendo.'
const MESA_NAO_ABRIU_A_TEMPO = 'O mapa não abriu a tempo. Veja a janela do mapa.'

export interface DepsDoFio {
  sessao: string
  canal: Canal
  aoEstado: (estado: EstadoDaMesa) => void
  /** A mesa respondeu há pouco (`true`) ou sumiu (`false`). Só chama quando muda. */
  aoViva: (viva: boolean) => void
  /** O que a mesa recusou ou não conseguiu; `null` limpa. */
  aoAviso: (aviso: string | null) => void
  aoAbrirVerbete: (verbeteId: string, aba: AbaDoVerbete | null, secaoId: string | null) => void
  /** Uma citação de quadro clicada no Livro do mestre. */
  aoAbrirQuadro: (alvo: AlvoDaCitacao) => void
  /** O painel ao lado do mapa passou para esta janela: abre onde ele estava. */
  aoAbrirLugar: (onde: OndeEsta) => void
  /** O andamento de um "Pôr no mapa" (P3). */
  aoPondo: (pedido: number, andamento: AndamentoDoPor, motivo: string | null) => void
  /** Os pinos ligados do mapa aberto (P3). */
  aoNaMesa: (itens: readonly ItemNaMesa[]) => void
  aoMudar: (mudanca: MudancaNoPreparo) => void
  /** Grava o que falta; `null` = tudo no disco. */
  salvarTudo: () => Promise<string | null>
  agora?: () => number
}

export interface FioDoPreludio {
  /** O link do roteiro: a mesa leva o mapa até a cena e o pino, e responde como foi. */
  irAMesa(alvo: LigaCena, naoSalvo?: RespostaDoNaoSalvo): Promise<Abertura>
  /** O link de ficha de um cartão: a mesa escolhe o boneco dela no mapa aberto; o que não deu aparece na faixa da mesa. */
  irAFicha(ficha: LigaFicha, nome: string): void
  /** Esta janela gravou algo em preparo/: a mesa relê. */
  avisarMudanca(mudanca: MudancaNoPreparo): void
  /** Onde esta janela está agora: ao fechar, o painel ao lado do mapa abre aqui. */
  estouEm(onde: OndeEsta): void
  /** "Pôr no mapa" (P3): a mesa espera o clique do mestre. Devolve o número do pedido. */
  porNoMapa(fonte: SecaoParaOMapa, kind: TipoParaOMapa): number
  cancelarPor(pedido: number): void
  /** E3: o verbete inteiro vai ao mapa pelo tipo. Devolve o número do pedido (a resposta vem por `aoPondo`). */
  porVerbete(fonte: VerbeteParaOMapa, como: ComoVaiAoMapa, ficha: LigaFicha | null): number
  /** E3 "Virar NPC": a mesa grava a ficha na pasta. `null` = gravou; senão, o motivo. */
  gravarFicha(pastaId: string, personagem: Personagem): Promise<string | null>
  /** P6 "Fazer um mapa daqui": a mesa cria e salva o mapa. `null` = está no disco; senão, o motivo. */
  fazerMapa(mapa: PedidoDeMapa): Promise<string | null>
  /** "Usar também no boneco": a mesa troca a imagem dos bonecos do verbete na cena. `null` = trocou (ou, com `conferir`, há boneco); senão, o motivo. */
  retratoNoBoneco(fonte: VerbeteParaOMapa, conferir: boolean): Promise<string | null>
  /** "Mostrar esta imagem": a mesa a põe no chat e a abre na tela dos jogadores. `null` = saiu; senão, o motivo. */
  mostrarImagem(imagem: ImagemAMostrar): Promise<string | null>
  /** "Ler agora" (P4): a mesa lê o "!" para todos da cena dele e responde com `resposta` (o aviso, se não deu). */
  lerAgora(alvo: LigaCena): void
  desligar(): void
}

export function ligarFioDoPreludio(deps: DepsDoFio): FioDoPreludio {
  const agora = deps.agora ?? (() => Date.now())
  let ligado = true
  let ultimoPong = Number.NEGATIVE_INFINITY
  let viva = false
  let n = 0
  let pedidos = 0
  /** Os "gravar-ficha", os "fazer-mapa", os "retrato-no-boneco" e os "mostrar-imagem" esperando a `resposta` da mesa, pelo número do pedido. */
  const esperandoGravar = new Map<number, { readonly responder: (motivo: string | null) => void; readonly semResposta: string; readonly semMotivo: string }>()
  /** Os "ir-a-mesa" esperando a mesa abrir o mapa. */
  const esperandoMapa = new Map<number, (abertura: Abertura) => void>()

  const enviar = (corpo: CorpoDoPedido) => {
    if (ligado) deps.canal.enviar(pedidoDoPreludio(deps.sessao, corpo))
  }
  /** Pede algo que a mesa grava e espera a resposta, com prazo. `null` = gravou. */
  const pedirQueGrave = (corpo: (pedido: number) => CorpoDoPedido, prazoMs: number, semResposta: string, semMotivo: string): Promise<string | null> => {
    pedidos += 1
    const pedido = pedidos
    return new Promise((resolver) => {
      const responder = (motivo: string | null) => {
        clearTimeout(prazo)
        esperandoGravar.delete(pedido)
        resolver(motivo)
      }
      const prazo = setTimeout(() => responder(semResposta), prazoMs)
      esperandoGravar.set(pedido, { responder, semResposta, semMotivo })
      enviar(corpo(pedido))
    })
  }
  const conferirVida = () => {
    const agoraViva = agora() - ultimoPong < VIVA_MS
    if (agoraViva === viva) return
    viva = agoraViva
    deps.aoViva(viva)
    if (!viva) for (const responder of [...esperandoMapa.values()]) responder({ t: 'falhou', motivo: MESA_SUMIU })
  }

  const pararDeOuvir = deps.canal.ouvir((dado) => {
    const recado = lerRecadoDaMesa(dado, deps.sessao)
    if (recado === null || !ligado) return
    switch (recado.tipo) {
      case 'estado':
        deps.aoEstado(recado.estado)
        return
      case 'pong':
        ultimoPong = agora()
        conferirVida()
        return
      case 'abrir-verbete':
        deps.aoAbrirVerbete(recado.verbeteId, recado.aba, recado.secaoId)
        return
      case 'abrir-quadro':
        deps.aoAbrirQuadro({ quadroId: recado.quadroId, formaId: recado.formaId })
        return
      case 'abrir-lugar':
        deps.aoAbrirLugar(recado.onde)
        return
      case 'pondo':
        deps.aoPondo(recado.pedido, recado.andamento, recado.motivo)
        return
      case 'na-mesa':
        deps.aoNaMesa(recado.itens)
        return
      case 'resposta': {
        const gravando = esperandoGravar.get(recado.pedido)
        if (gravando !== undefined) {
          gravando.responder(recado.ok ? null : (recado.motivo ?? gravando.semMotivo))
          return
        }
        const motivo = recado.ok ? null : (recado.motivo ?? 'A mesa não abriu este link.')
        const doMapa = esperandoMapa.get(recado.pedido)
        if (doMapa !== undefined) doMapa(motivo === null ? { t: 'abriu' } : { t: 'falhou', motivo })
        else deps.aoAviso(motivo)
        return
      }
      case 'precisa-decidir':
        esperandoMapa.get(recado.pedido)?.({ t: 'decidir', mapa: recado.mapa })
        return
      case 'mudou':
        deps.aoMudar(recado.mudanca)
        return
      case 'salvar-agora': {
        const { pedido } = recado
        void deps.salvarTudo().then(
          (motivo) => enviar({ tipo: 'gravou', pedido, motivo: motivo === null ? null : motivoParaOFio(motivo) }),
          (erro: unknown) => enviar({ tipo: 'gravou', pedido, motivo: motivoParaOFio(erro instanceof Error ? erro.message : String(erro)) }),
        )
        return
      }
    }
  })

  enviar({ tipo: 'ola' })
  const relogio = setInterval(() => {
    n += 1
    enviar({ tipo: 'ping', n })
    conferirVida()
  }, PING_MS)

  return {
    irAMesa(alvo, naoSalvo) {
      pedidos += 1
      const pedido = pedidos
      return new Promise<Abertura>((resolver) => {
        const fim = (abertura: Abertura) => {
          clearTimeout(prazo)
          esperandoMapa.delete(pedido)
          // A faixa da mesa diz o que não deu; abrir (ou perguntar) limpa o aviso velho.
          deps.aoAviso(abertura.t === 'falhou' ? abertura.motivo : null)
          resolver(abertura)
        }
        const prazo = setTimeout(() => fim({ t: 'falhou', motivo: MESA_NAO_ABRIU_A_TEMPO }), ESPERA_DO_MAPA_MS)
        esperandoMapa.set(pedido, fim)
        // A mesa que já respondeu e sumiu não vai abrir nada: diz agora. A que ainda nem respondeu (a janela acabou de nascer) espera.
        if (!viva && ultimoPong !== Number.NEGATIVE_INFINITY) fim({ t: 'falhou', motivo: MESA_SUMIU })
        else enviar({ tipo: 'ir-a-mesa', pedido, alvo, ...(naoSalvo === undefined ? {} : { naoSalvo }) })
      })
    },
    irAFicha(ficha, nome) {
      pedidos += 1
      enviar({ tipo: 'ir-a-ficha', pedido: pedidos, ficha, nome: nomeParaOFio(nome) })
    },
    avisarMudanca(mudanca) {
      enviar({ tipo: 'mudou', mudanca })
    },
    estouEm(onde) {
      enviar({ tipo: 'estou-em', onde })
    },
    porNoMapa(fonte, kind) {
      pedidos += 1
      enviar({ tipo: 'por-no-mapa', pedido: pedidos, fonte, kind })
      return pedidos
    },
    cancelarPor(pedido) {
      enviar({ tipo: 'cancelar-por', pedido })
    },
    porVerbete(fonte, como, ficha) {
      pedidos += 1
      enviar({ tipo: 'por-verbete', pedido: pedidos, fonte, como, ficha })
      return pedidos
    },
    gravarFicha(pastaId, personagem) {
      return pedirQueGrave((pedido) => ({ tipo: 'gravar-ficha', pedido, pastaId, personagem }), ESPERA_DA_FICHA_MS, MESA_NAO_GRAVOU_A_FICHA, 'A mesa não gravou a ficha.')
    },
    fazerMapa(mapa) {
      return pedirQueGrave((pedido) => ({ tipo: 'fazer-mapa', pedido, mapa: { ...mapa, nome: nomeParaOFio(mapa.nome) } }), ESPERA_DO_MAPA_NOVO_MS, MESA_NAO_FEZ_O_MAPA, 'A mesa não criou o mapa.')
    },
    retratoNoBoneco(fonte, conferir) {
      return pedirQueGrave((pedido) => ({ tipo: 'retrato-no-boneco', pedido, fonte, conferir }), ESPERA_DA_FICHA_MS, MESA_NAO_TROCOU_O_BONECO, 'A mesa não trocou a imagem do boneco.')
    },
    mostrarImagem(imagem) {
      return pedirQueGrave((pedido) => ({ tipo: 'mostrar-imagem', pedido, imagem }), ESPERA_DA_IMAGEM_MS, MESA_NAO_MOSTROU, 'A mesa não mostrou a imagem.')
    },
    lerAgora(alvo) {
      pedidos += 1
      enviar({ tipo: 'ler-agora', pedido: pedidos, alvo })
    },
    desligar() {
      ligado = false
      for (const { responder, semResposta } of [...esperandoGravar.values()]) responder(semResposta)
      for (const responder of [...esperandoMapa.values()]) responder({ t: 'falhou', motivo: MESA_SUMIU })
      clearInterval(relogio)
      pararDeOuvir()
    },
  }
}

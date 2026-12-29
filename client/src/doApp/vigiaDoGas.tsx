/**
 * VIGIA DO GÁS PINTADO (`types/mapa/gas.ts`): sempre montado na tela do
 * editor, sem desenho. Quando a ficha de um JOGADOR entra numa casa de gás (o
 * passo dela chega à store do mestre, a fonte da verdade), a Caixa do mestre
 * pergunta, uma vez por entrada: "Bia entrou no gás. [Dano N] [Condição] [Nada]".
 * Ficar dentro não pergunta de novo; sair e voltar pergunta. Nada sai sozinho:
 * o dano e a condição só saem no clique do mestre, cada um com o seu desfazer
 * (o dano pelo "Desfazer" do aviso da vida, a condição pelo Ctrl+Z).
 *
 * A resposta pronta do gás (desligada de fábrica) só troca a ordem: ela vira o
 * primeiro botão, um clique só.
 */
import { useEffect } from 'react'
import type { Token } from '../types/map'
import type { GasPintado } from '../types/mapa/gas'
import { DANO_DO_GAS, entrouNoGas, respostaDoGas, textoDaPergunta } from '../regras/gas'
import { limitarNaFaixa } from '../regras/faixa'
import { passoNoChao } from '../regras/ferrovia/naCena'
import { gasSugado } from '../regras/ralo'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import { porCondicaoNaFicha } from '../lib/prazoDaCondicao'
import { ehFichaDeJogador } from '../components/vida/soltarJeito'
import { useMapStore } from '../stores/mapStore'
import { mudarVidaDosTokens } from '../stores/vidaPeloMenu'
import { useToastStore, type ToastAction } from '../stores/toastStore'

const GRUPO_DO_GAS = 'Gás'
/** O campo da pergunta: outro número de dano, se o mestre quiser (vazio = o do botão). */
const CAMPO_DO_DANO = { rotulo: 'Outro dano (opcional)', maxLength: 3 } as const
const NOME_DE_RESERVA = 'Envenenado'

/** O dano do botão: o número escrito no campo, se for um; senão o da resposta do gás. */
function danoPedido(texto: string | undefined, padrao: number): number {
  const numero = Number((texto ?? '').trim())
  return (texto ?? '').trim() !== '' && Number.isFinite(numero) ? limitarNaFaixa(numero, DANO_DO_GAS) : padrao
}

/** Os botões da pergunta, na ordem: a resposta pronta (ligada) primeiro; "Nada" sempre por último. */
export function acoesDaPergunta(ficha: Pick<Token, 'id'>, gas: Pick<GasPintado, 'resposta'>, cena: string): ToastAction[] {
  const resposta = respostaDoGas(gas.resposta)
  const nomeDaCondicao = condicaoDaFabrica(resposta.condicao)?.nome ?? NOME_DE_RESERVA
  // A resposta só vale com a mesma cena aberta e a ficha ainda nela (o mestre pode ter trocado de cena antes de clicar).
  const valeAgora = (): boolean => {
    const { map } = useMapStore.getState()
    return map.id === cena && map.tokens.some((t) => t.id === ficha.id)
  }
  const dano: ToastAction = {
    label: `Dano ${resposta.dano}`,
    run: (texto) => {
      if (valeAgora()) mudarVidaDosTokens([ficha.id], 'tirar', danoPedido(texto, resposta.dano))
    },
  }
  const condicao: ToastAction = {
    label: nomeDaCondicao,
    run: () => {
      if (valeAgora()) useMapStore.getState().mudarCondicoesDaFicha(ficha.id, (t) => porCondicaoNaFicha(t, nomeDaCondicao, []))
    },
  }
  const nada: ToastAction = { label: 'Nada', run: () => {} }
  if (!resposta.ligada) return [dano, condicao, nada]
  return resposta.tipo === 'dano' ? [dano, condicao, nada] : [condicao, dano, nada]
}

/** A pergunta na Caixa do mestre: uma por ficha e por gás (a entrada nova troca a que ficou sem resposta). */
function perguntar(ficha: Token, gas: GasPintado, cena: string): void {
  useToastStore.getState().push('info', textoDaPergunta(ficha.name), null, {
    grupo: GRUPO_DO_GAS,
    sempreEmCaixa: true,
    chave: `gas:${cena}:${ficha.id}:${gas.id}`,
    // Sem resposta pronta, nenhum botão é o esperado: os três com o mesmo peso.
    botoesIguais: !respostaDoGas(gas.resposta).ligada,
    resposta: CAMPO_DO_DANO,
    actions: acoesDaPergunta(ficha, gas, cena),
  })
}

export function VigiaDoGas() {
  useEffect(
    () =>
      useMapStore.subscribe((estado, antes) => {
        const { map } = estado
        // Outra cena, nada mudou nas fichas ou não há gás: nada a vigiar.
        if (map.id !== antes.map.id || map.tokens === antes.map.tokens || map.gas === undefined) return
        const deAntes = new Map<string, Token>(antes.map.tokens.map((t) => [t.id, t]))
        for (const ficha of map.tokens) {
          const anterior = deAntes.get(ficha.id)
          if (anterior === undefined || (anterior.x === ficha.x && anterior.y === ficha.y && anterior.piso === ficha.piso)) continue
          if (!ehFichaDeJogador(ficha)) continue
          const passo = passoNoChao(antes.map, map, anterior, ficha)
          if (passo === null) continue
          // Quem atravessa também: uma pergunta por gás do caminho. Só o gás que vale: a casa que um ralo
          // suga não pergunta (`regras/ralo.ts`).
          for (const gas of entrouNoGas(passo.de, ficha, gasSugado(map.gas, map.props, map.regions), ficha.piso ?? 0)) perguntar(ficha, gas, map.id)
        }
      }),
    [],
  )
  return null
}

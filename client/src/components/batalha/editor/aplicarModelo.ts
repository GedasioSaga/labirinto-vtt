import { listaComE } from '../../../lib/batalha/mecanica/doResumo/numerosNaFrase'
import { lerMecanica, type MecanicaV1 } from '../../../lib/batalha/mecanica/modelo'
import type { FichaDaPrevia } from '../../../lib/batalha/mecanica/resumo'
import { camposGeradosDoCartao, textoDoCartao } from '../../../lib/batalha/mecanica/textoGerado'
import type { CartaoDaFicha, MecanicaGuardada } from '../../../lib/personagem'
import type { ModeloNoEditor } from './modelosDoEditor'
import { semAHoraDoModeloAnterior } from './requisitosDoCartao'

/**
 * "COMEÇAR DE UM MODELO" aplicado no cartão: a mecânica que entra e o aviso do que mudou de verdade. Puro; quem grava, com o
 * Ctrl+Z, é o editor.
 */

/** A técnica só de texto que o editor converteu ao abrir: o texto de antes e as peças que saíram dele. */
export interface ConversaoDaAbertura {
  texto: CartaoDaFicha
  pecas: MecanicaGuardada | undefined
}

/**
 * A técnica que o modelo lê. Na montada por peças, a Ação, o Custo, o Tempo, o Dano e o Efeito escritos são do app (saíram
 * das peças de agora): lidos como se fossem da pessoa, o modelo novo herdava a ação livre, o SP e o uso do modelo anterior. A
 * só de texto segue inteira: ali os campos são o que a pessoa escreveu. A que o editor acabou de converter ainda é ela: com as
 * peças da conversão intactas (nenhum modelo aplicado, nada mudado à mão, ou tudo desfeito), vale o texto de antes.
 */
function tecnicaQueOModeloLe(cartao: CartaoDaFicha, ficha: FichaDaPrevia, conversao: ConversaoDaAbertura | null): CartaoDaFicha {
  const lida = lerMecanica(cartao.mecanica)
  if (lida.tipo !== 'pecas') return cartao
  if (conversao !== null && !difere(cartao.mecanica, conversao.pecas)) return conversao.texto
  const doApp: ReadonlySet<string> = new Set(camposGeradosDoCartao(lida.mecanica, ficha.sistema))
  const { alcance: _doModeloAnterior, ...resto } = cartao
  return { ...resto, campos: Object.fromEntries(Object.entries(cartao.campos).filter(([campo]) => !doApp.has(campo))) }
}

/** O mesmo valor, em qualquer ordem de chaves (dois modelos montam a mesma peça em ordens diferentes). */
function emOrdem(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(emOrdem)
  if (typeof valor !== 'object' || valor === null) return valor
  return Object.fromEntries(
    Object.entries(valor)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([chave, item]) => [chave, emOrdem(item)]),
  )
}

const difere = (antes: unknown, depois: unknown): boolean => JSON.stringify(emOrdem(antes)) !== JSON.stringify(emOrdem(depois))

function limiteEmPalavras({ limite: { recarga, usosPorBatalha, overload } }: MecanicaV1): string {
  const partes = [
    ...(recarga === undefined ? [] : [`espera ${recarga} ${recarga === 1 ? 'rodada' : 'rodadas'}`]),
    ...(usosPorBatalha === undefined ? [] : [`${usosPorBatalha} ${usosPorBatalha === 1 ? 'uso' : 'usos'} por batalha`]),
    ...(overload === true ? ['Overload, 1 por batalha'] : []),
  ]
  return partes.length === 0 ? 'nenhum' : listaComE(partes)
}

/** As linhas do editor que o modelo mudou, com o valor novo nas três que a pessoa mais confere (Ação, Custo e Limite). */
export function oQueMudou(antes: MecanicaV1 | null, depois: MecanicaV1, ficha: FichaDaPrevia): string[] {
  const textos = textoDoCartao(depois, ficha.sistema)
  const acao = textos.acao.startsWith('Ação ') ? textos.acao.slice('Ação '.length) : textos.acao
  // Sem mecânica antes, "nada" é o ponto de partida: só entra na lista o que o modelo trouxe.
  const linhas: readonly (readonly [nome: string, antes: unknown, depois: unknown])[] = [
    [`Ação (${acao})`, antes?.acao, depois.acao],
    ['Quando usa', antes?.uso ?? 'ativa', depois.uso ?? 'ativa'],
    ['Golpe', antes?.golpe, depois.golpe],
    ['Alcance', antes?.alvo, depois.alvo],
    ['Dano', antes?.dano, depois.dano],
    ['Acerto', antes?.teste, depois.teste],
    ['Defesa', antes?.reacao, depois.reacao],
    ['Mecânicas', antes?.pecas ?? [], depois.pecas ?? []],
    ['Efeitos', antes?.efeitos ?? [], depois.efeitos],
    [`Custo (${textos.custo === '' ? 'nada' : textos.custo})`, [antes?.custos ?? [], antes?.custoEmItem], [depois.custos, depois.custoEmItem]],
    [`Limite (${limiteEmPalavras(depois)})`, antes?.limite ?? {}, depois.limite],
    ['Evolução', antes?.evolucao, depois.evolucao],
    ['Visual', antes?.visual, depois.visual],
  ]
  return linhas.filter(([, valorAntes, valorDepois]) => difere(valorAntes, valorDepois)).map(([nome]) => nome)
}

interface PedidoDoModelo {
  modelo: ModeloNoEditor
  ficha: FichaDaPrevia
  cartao: CartaoDaFicha
  /** O que o editor mostra agora (o rascunho, mesmo com peça pela metade). */
  antes: MecanicaV1 | null
  /** Falso = a arma e o item, que não têm os campos de texto da técnica: o aviso deles manda conferir as linhas. */
  naTecnica: boolean
  /** Ausente = o cartão abriu como estava. */
  conversao?: ConversaoDaAbertura | null
}

export interface ModeloAplicado {
  mecanica: MecanicaV1
  aviso: string
  /** O "Só abre quando" que veio do modelo anterior tem de sair do cartão. */
  aHoraSai: boolean
}

export function aplicarModeloNoCartao({ modelo, ficha, cartao, antes, naTecnica, conversao = null }: PedidoDoModelo): ModeloAplicado {
  // A evolução e o visual escolhidos à mão não são de modelo nenhum: ficam.
  const { evolucao, visual } = antes ?? {}
  // O alcance e o dano da arma são dela, escritos à mão: nenhum modelo os grava, então o cartão vai inteiro.
  const lido = naTecnica ? tecnicaQueOModeloLe(cartao, ficha, conversao) : cartao
  const mecanica: MecanicaV1 = { ...(evolucao === undefined ? {} : { evolucao }), ...(visual === undefined ? {} : { visual }), ...modelo.montar(ficha, lido) }
  const comRequisito = modelo.requisitos !== undefined
  const aHoraSai = !comRequisito && semAHoraDoModeloAnterior(cartao) !== cartao
  const saiu = aHoraSai ? ' O "Só abre quando" do modelo anterior saiu.' : ''
  if (!naTecnica) return { mecanica, aHoraSai, aviso: `Modelo ${modelo.nome}: confira cada linha. Os requisitos ficaram.${saiu}` }
  const mudou = [...oQueMudou(antes, mecanica, ficha), ...(comRequisito ? ['o "Só abre quando" dos Requisitos'] : [])]
  const fez = mudou.length === 0 ? 'a habilidade já estava assim' : `${antes === null ? 'preencheu' : 'trocou'} ${listaComE(mudou)}`
  const ficou = comRequisito ? 'Nome e descrição ficaram.' : 'Nome, descrição e requisitos ficaram.'
  return { mecanica, aHoraSai, aviso: `Modelo ${modelo.nome}: ${fez}. ${ficou}${saiu}` }
}

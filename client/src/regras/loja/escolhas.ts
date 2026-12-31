import type { ChaveDaRegra, RegraEscolhida } from '../../types/mapa/loja'

/** AS REGRAS DA LOJA: cada mecânica tem liga e desliga e, quando cabe, um valor. De fábrica só fica ligado o simples. */

export interface ValorDaRegra {
  nome: string
  min: number
  max: number
  passo: number
  fabrica: number
  sufixo: string
  /** Moeda se escreve, não se arrasta. */
  campo?: 'numero'
}

export interface EscolhaDaLoja {
  chave: ChaveDaRegra
  grupo: string
  nome: string
  nota: string
  fabrica: boolean
  valor?: ValorDaRegra
}

const uma = (chave: ChaveDaRegra, grupo: string, nome: string, nota: string, fabrica: boolean, valor?: ValorDaRegra): EscolhaDaLoja => ({ chave, grupo, nome, nota, fabrica, ...(valor === undefined ? {} : { valor }) })

export const ESCOLHAS: readonly EscolhaDaLoja[] = [
  uma('cena', 'Na tela dela', 'Vitrine como cena', 'Desligada, a loja abre em lista.', true),
  uma('pechincha', 'Pechincha', 'Pechinchar', 'Nunca é obrigatório: dá para pagar a etiqueta.', true, { nome: 'Desconto máximo', min: 5, max: 30, passo: 1, fabrica: 19, sufixo: '%' }),
  uma('paciencia', 'Pechincha', 'Vela da paciência', 'Desligada, a loja escuta quantas ofertas ela quiser.', true, { nome: 'Ofertas até apagar', min: 2, max: 8, passo: 1, fabrica: 5, sufixo: '' }),
  uma('conversa', 'Pechincha', 'Falas dela', 'Elogiar, apontar defeito, levar mais de um e ameaçar ir embora.', true),
  uma('pericia', 'Pechincha', 'Teste de perícia', 'Uma rolagem por conversa, na frente da mesa.', false, { nome: 'Dificuldade', min: 5, max: 25, passo: 1, fabrica: 13, sufixo: '' }),
  uma('balanca', 'Pechincha', 'Balança que pende', 'Mostra se a oferta está longe, antes de ela oferecer.', true),
  uma('vender', 'Vender e trocar', 'Comprar da mochila dela', 'A loja paga uma parte do preço.', true, { nome: 'Paga do preço', min: 5, max: 100, passo: 5, fabrica: 50, sufixo: '%' }),
  uma('compraTudo', 'Vender e trocar', 'Comprar qualquer coisa', 'Desligada, só compra o tipo de coisa que também vende.', false),
  uma('troca', 'Vender e trocar', 'Trocar coisa por coisa', 'O que ela entrega desconta na mesma conta.', false),
  uma('recompra', 'Vender e trocar', 'Pegar de volta', 'O que ela vendeu hoje volta pelo mesmo valor.', false),
  uma('caixa', 'Vender e trocar', 'O caixa da loja acaba', 'Sem moeda no caixa, ela não compra.', false, { nome: 'Caixa cheio', min: 0, max: 999_999, passo: 10, fabrica: 600, sufixo: '', campo: 'numero' }),
  uma('escassez', 'O mundo mexe no preço', 'Falta e sobra', 'Pouco estoque encarece; estoque demais, barateia.', false, { nome: 'Força', min: 5, max: 60, passo: 5, fabrica: 30, sufixo: '%' }),
  uma('eventos', 'O mundo mexe no preço', 'Notícias do dia', 'A estrada fechou, os nobres chegaram.', false),
  uma('renova', 'O mundo mexe no preço', 'Estoque renova por dia', 'A cada dia do calendário volta uma parte do que saiu.', false, { nome: 'Volta por dia', min: 10, max: 100, passo: 10, fabrica: 50, sufixo: '%' }),
  uma('novidade', 'O mundo mexe no preço', 'Novidade', 'A coisa que você marcar como nova sai com desconto.', false, { nome: 'Desconto', min: 0, max: 40, passo: 5, fabrica: 15, sufixo: '%' }),
  uma('balcao', 'Combinados', 'Debaixo do balcão', 'O que está escondido aparece para quem disser a senha.', false),
  uma('amizade', 'Combinados', 'Amizade', 'Quem compra e presenteia paga menos.', false),
  uma('fiado', 'Combinados', 'Fiado', 'Ela leva hoje e paga até o prazo.', false, { nome: 'Limite por ficha', min: 1, max: 999_999, passo: 10, fabrica: 80, sufixo: '', campo: 'numero' }),
  uma('encomenda', 'Combinados', 'Encomenda', 'Ela pede, paga um sinal e volta depois.', false, { nome: 'Dias até chegar', min: 0, max: 60, passo: 1, fabrica: 3, sufixo: '' }),
  uma('fila', 'Várias pessoas', 'Um de cada vez', 'Quem espera olha e escolhe, mas não fecha.', false),
  uma('disputa', 'Várias pessoas', 'Disputa pela última', 'Duas querem a mesma: as duas ficam sabendo.', false),
  uma('leilao', 'Várias pessoas', 'Leilão', 'Você põe uma coisa no martelo, e a mesa inteira dá lances.', false, { nome: 'Segundos sem lance até bater', min: 5, max: 120, passo: 5, fabrica: 20, sufixo: '' }),
  uma('mestreResponde', 'O mestre', 'Eu respondo as ofertas', 'Cada oferta espera você. Desligado, a loja responde sozinha.', false),
  uma('esperaVoce', 'O mestre', 'Cada compra espera você', 'Ela paga e a venda só vale quando você aceitar.', false),
]

export const GRUPOS_DE_ESCOLHAS: readonly string[] = [...new Set(ESCOLHAS.map((e) => e.grupo))]
const PELA_CHAVE = new Map(ESCOLHAS.map((e) => [e.chave, e]))
export const ehChaveDaRegra = (valor: string): valor is ChaveDaRegra => ESCOLHAS.some((e) => e.chave === valor)

/** Todas as regras, cada uma com o valor dela (0 na que não tem). */
export type RegrasDaLoja = Record<ChaveDaRegra, { liga: boolean; valor: number }>
export type RegrasMudadas = Partial<Record<ChaveDaRegra, RegraEscolhida>>

const deFabricaDe = (e: EscolhaDaLoja): { liga: boolean; valor: number } => ({ liga: e.fabrica, valor: e.valor?.fabrica ?? 0 })

export function regrasDeFabrica(): RegrasDaLoja {
  const de = (chave: ChaveDaRegra): { liga: boolean; valor: number } => {
    const escolha = PELA_CHAVE.get(chave)
    return escolha === undefined ? { liga: false, valor: 0 } : deFabricaDe(escolha)
  }
  return {
    cena: de('cena'), pechincha: de('pechincha'), paciencia: de('paciencia'), conversa: de('conversa'), balanca: de('balanca'), vender: de('vender'), compraTudo: de('compraTudo'), troca: de('troca'),
    recompra: de('recompra'), escassez: de('escassez'), eventos: de('eventos'), renova: de('renova'), novidade: de('novidade'), balcao: de('balcao'), fila: de('fila'),
    mestreResponde: de('mestreResponde'), esperaVoce: de('esperaVoce'), caixa: de('caixa'), amizade: de('amizade'), fiado: de('fiado'), encomenda: de('encomenda'), pericia: de('pericia'),
    disputa: de('disputa'), leilao: de('leilao'),
  }
}

/** O valor dentro da faixa da regra; o torto volta ao de fábrica. */
export function valorNaFaixa(chave: ChaveDaRegra, valor: number | undefined): number {
  const faixa = PELA_CHAVE.get(chave)?.valor
  if (faixa === undefined) return 0
  return valor === undefined || !Number.isFinite(valor) ? faixa.fabrica : Math.min(faixa.max, Math.max(faixa.min, Math.round(valor)))
}

export function comAsMudadas(mudadas: RegrasMudadas | undefined): RegrasDaLoja {
  const regras = regrasDeFabrica()
  for (const { chave } of ESCOLHAS) {
    const mudada = mudadas?.[chave]
    if (mudada !== undefined) regras[chave] = { liga: mudada.liga, valor: valorNaFaixa(chave, mudada.valor) }
  }
  return regras
}

/** Só o que difere da fábrica: é o que o arquivo guarda. `undefined` = tudo de fábrica. */
export function soAsMudadas(regras: RegrasDaLoja): RegrasMudadas | undefined {
  const mudadas: RegrasMudadas = {}
  for (const escolha of ESCOLHAS) {
    const { liga, valor } = regras[escolha.chave]
    const fabrica = deFabricaDe(escolha)
    if (liga === fabrica.liga && valor === fabrica.valor) continue
    mudadas[escolha.chave] = { liga, ...(valor === fabrica.valor ? {} : { valor }) }
  }
  return Object.keys(mudadas).length === 0 ? undefined : mudadas
}

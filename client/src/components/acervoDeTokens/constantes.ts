/** Textos, nomes e números do acervo de tokens (Fase 3: saíram do TokenLibraryPanel.tsx, que reexporta os públicos). */
import type { ItemDoAcervoNaTela } from '../../lib/tokenLibrary'
import { nomeDaFicha } from '../../lib/fichasNoAcervo'
import type { LinhaDeFicha } from '../../lib/pastasDeFichas'

/** Uma linha da pasta: token do app ou ficha de NPC, misturados em ordem de nome (decisão 11). */
export type EntradaDaPasta = { tipo: 'token'; item: ItemDoAcervoNaTela } | { tipo: 'ficha'; linha: LinhaDeFicha }

export const PORTUGUES = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })

export function nomeDaEntrada(entrada: EntradaDaPasta): string {
  return entrada.tipo === 'token' ? entrada.item.nome : nomeDaFicha(entrada.linha.personagem)
}

export const NOVA_SUBPASTA = 'Subpasta nova'
/** A ficha arrastada acende a pasta como o token arrastado (`.lb-acervo__pasta[data-alvo='dentro']`). */
export const MARCA_DA_PASTA_DO_ACERVO = { atributo: 'data-alvo', valor: 'dentro' }
export const PISCA_MS = 1200

/** Texto do estado vazio — é o que a pessoa lê antes de salvar o primeiro NPC. */
export const ACERVO_VAZIO = 'Nenhum token no acervo ainda.'

/**
 * Como a estante enche, dito no estado vazio (achado 12 do passeio de
 * 20/09/2026). "Adicionar token" põe a peça no MAPA, sem foto, e o acervo só
 * guarda token COM foto (`guardarNoAcervo` recusa sem ela) — quem adicionava
 * um token esperava vê-lo aqui e só lia "Nenhum token". Cabe numa linha do
 * rail (moldura enxuta, 27/09/2026: o estado vazio é uma faixa de até duas
 * linhas, como o Explorer do VS Code sem pasta). O passo a passo mora na ficha
 * do token, em "Imagem do token": "Escolher imagem..." e "Salvar no acervo",
 * que sem foto responde por que não dá (`SEM_FOTO_PARA_SALVAR`).
 */
export const ACERVO_COMO_ENCHER = 'Salve um token com foto para vê-lo aqui.'

/** Nome do grupo dos tokens que não estão em pasta nenhuma — e do destino que os tira de lá. */
export const SEM_PASTA = 'Sem pasta'

/** Cabe na coluna estreita do rail sem reticências na maioria dos nomes. */
export const NOME_DE_PASTA_MAX = 40

/**
 * Marca o elemento que aceita um token SOLTO em cima: o valor é o `id` da
 * pasta, ou vazio para "Sem pasta".
 */
export const ATRIBUTO_DE_PASTA = 'data-acervo-pasta'

/** Quanto o ponteiro anda (px) antes de o aperto virar arrasto; abaixo disso é clique. */
export const LIMIAR_DO_ARRASTO_PX = 6

/** Nome acessível do "+ Pasta" (era o texto do antigo "+ Nova pasta"). */
export const NOVA_PASTA = 'Nova pasta'

/** O lado seguro das perguntas de apagar: é onde o foco cai quando elas abrem. */
export const MANTER_NO_ACERVO = 'Manter no acervo'
export const MANTER_A_PASTA = 'Manter a pasta'

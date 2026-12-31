/**
 * Os textos da ficha "Ao acionar" e do "Ligar a um evento" (automação dos acionáveis, fatia d1), num lugar só e em
 * linguagem de mesa: o mestre nunca lê tipo, id nem nome técnico (plano §4, "O que NÃO precisa existir").
 */
import type { DeNovoDaLista, QuemAciona } from '../../types/map'
import type { GestoDoAcionavel } from '../../regras/automacao/frases'

export const SECAO = 'Ao acionar'
export const LIGAR = 'Ligar a um evento'
export const LIGAR_MAIS = 'Ligar a mais um evento'
export const CANCELAR = 'Cancelar'
export const NO_TETO = 'Chegou ao teto de 12 eventos nesta peça. Tire um para ligar outro.'
export const NADA_ALI = 'Aí não há nada para ligar. Clique numa comporta, grade, jaula, ralo, porta, água, luz, gás, sala ou na cratera de um vulcão.'
export const NAO_COUBE = 'Não deu para ligar: esta peça já tem 12 eventos.'

/** O aviso sobre o mapa enquanto o clique está armado. */
export function avisoNoMapa(): string {
  return 'Clique no que esta peça mexe'
}

/** A dica embaixo da frase, sem nenhum evento ainda. */
export function dicaSemEvento(gesto: GestoDoAcionavel): string {
  if (gesto === 'pisar') return 'Aponte no mapa o que esta placa mexe: a comporta, uma grade, uma jaula, uma porta, uma água, uma luz, a sala, o gás ou a cratera do vulcão.'
  return gesto === 'girar' ? 'Aponte no mapa o que esta válvula mexe: a comporta, uma grade, uma jaula, uma porta, uma água, uma luz, a sala, o gás ou a cratera do vulcão.' : 'Aponte no mapa o que esta alavanca mexe: a comporta, uma grade, uma jaula, uma porta, uma água, uma luz, a sala, o gás ou a cratera do vulcão.'
}

export const QUEM_ACIONA_ROTULO = 'Quem aciona'
export const ROTULO_DO_QUEM: Readonly<Record<QuemAciona, string>> = {
  sozinho: 'O jogador',
  aprova: 'Eu aprovo',
  mestre: 'Só eu',
}
export const DICA_DO_QUEM: Readonly<Record<QuemAciona, string>> = {
  sozinho: 'O jogador toca e tudo acontece na hora. O aviso traz Desfazer.',
  aprova: 'O jogador toca e você lê o pedido em Pedidos: Deixar ou Recusar.',
  mestre: 'Os jogadores não acionam. Só você.',
}

/** Na placa de pressão ninguém toca com a mão: o pé aciona, e as três escolhas falam dele. */
export const QUEM_ACIONA_NA_PLACA = 'Quando alguém pisa'
export const ROTULO_DO_QUEM_NA_PLACA: Readonly<Record<QuemAciona, string>> = { sozinho: 'Acontece', aprova: 'Eu aprovo', mestre: 'Só afunda' }
export const DICA_DO_QUEM_NA_PLACA: Readonly<Record<QuemAciona, string>> = {
  sozinho: 'Tudo acontece na hora. O aviso traz Desfazer.',
  aprova: 'Você lê o pedido na Caixa: Deixar ou Recusar.',
  mestre: 'A placa afunda e nada mais. Quem aciona é você, em Acionar agora.',
}

export const MAIS_OPCOES = 'Mais opções'
export const SO_DE_PERTO = 'Só de perto'
export const DICA_SO_DE_PERTO = 'Precisa de uma ficha de quem tocou encostada no objeto.'
export const DE_NOVO_ROTULO = 'Puxar de novo'
export const ROTULO_DO_DE_NOVO: Readonly<Record<DeNovoDaLista, string>> = {
  volta: 'Volta tudo',
  repete: 'Faz de novo',
  nada: 'Nada',
}
export const TRAVA_ROTULO = 'Trava'
export const DICA_DA_TRAVA = 'Toques dentro da trava não fazem nada: dois jogadores juntos não puxam duas vezes.'
export const EMPERRADA = 'Emperrada quando'
export const EMPERRA_POR_ESTADO = 'Um estado'
export const EMPERRA_SEM_ITEM = 'Falta um item'
export const ESTADO = 'Estado'
export const VALOR = 'Vale'
export const ITEM = 'Item que falta na mochila'
export const FRASE_DA_EMPERRADA = 'O que o jogador lê'
export const FRASE_AO_JOGADOR = 'Mostrar a frase a quem tocou'
export const DICA_DA_FRASE = 'Desligada, a recusa é a de sempre e não conta que o objeto faz algo.'
export const SEM_ESTADOS = 'Crie antes um estado em Aventura › Estados do mundo.'
export const IR_PARA_AVENTURA = 'Ir para Aventura'

/** O resumo de "Mais opções" fechado: "Só de perto · Puxar de novo: volta tudo · Trava de 2 s". */
export function resumoDasOpcoes(soDePerto: boolean, deNovo: DeNovoDaLista, travaS: number, emperrada: boolean): string {
  const partes = [soDePerto ? 'Só de perto' : 'De qualquer lugar', `De novo: ${ROTULO_DO_DE_NOVO[deNovo].toLowerCase()}`, travaS === 0 ? 'Sem trava' : `Trava de ${travaS} s`]
  if (emperrada) partes.push('Pode emperrar')
  return partes.join(' · ')
}

/** O mesmo resumo na placa: a trava só existe quando cada pisada vale. */
export function resumoDasOpcoesDaPlaca(enquanto: boolean, travaS: number, emperrada: boolean): string {
  const partes = [...(enquanto ? [] : [travaS === 0 ? 'Sem trava' : `Trava de ${travaS} s`]), ...(emperrada ? ['Pode emperrar'] : enquanto ? ['Nunca emperra'] : [])]
  return partes.join(' · ')
}

/** O resumo da seção fechada. */
export function resumoDaSecao(quantos: number): string {
  if (quantos === 0) return 'Nada ligado'
  return quantos === 1 ? '1 evento' : `${quantos} eventos`
}

/** Linha do evento. */
export const LIGADO = 'Ligado'
export const MAIS_DO_EVENTO = 'Mais do evento'
export const DEPOIS_DE = 'Depois de'
export const NA_HORA = 'na hora'
export const SO_SE = 'Só se'
export const SEMPRE = 'Sempre'
export const UMA_VEZ_SO = 'Uma vez só'
export const TIRAR = 'Tirar este evento'
export const MENOS = 'Menos'
export const MAIS = 'Mais'

/** O nome do botão do verbo: "Fechar, clique troca para Abrir". */
export function nomeDoVerbo(verbo: string, proximo: string | null): string {
  return proximo === null ? verbo : `${verbo}, clique troca para ${proximo}`
}

/** O nome do menu junto do alvo: "O que fazer com a Grande Comporta". */
export function nomeDoMenu(alvo: string): string {
  return `O que fazer com ${alvo}`
}

/* ---- fatia d2: acionar agora, copiar e colar, outros eventos, modelos, "Movida por" e a lista do Livro */
export const ACIONAR_AGORA = 'Acionar agora'
export const DICA_DO_ACIONAR = 'Roda a lista agora, como se um jogador tocasse. Ctrl+Z desfaz o que mudou no mapa.'
export const DESFAZ_TUDO = 'Ctrl+Z desfaz.'
export const DESFAZ_SO_O_MAPA = 'Ctrl+Z desfaz o mapa; o estado, o relógio e o que roda depois ficam.'
export const COPIAR = 'Copiar ligação'
export const COLAR = 'Colar ligação'
export const DICA_SEM_COPIA = 'Copie antes a ligação de outra alavanca.'
export const DICA_MESMA = 'Esta é a alavanca copiada: abra outra para colar.'

export function copiada(nome: string): string {
  return `Ligação de ${nome} copiada. Abra outra alavanca e clique em Colar ligação.`
}

export function colada(nome: string, faltam: number): string {
  if (faltam === 0) return `Ligação de ${nome} colada. Ctrl+Z desfaz.`
  const quantos = faltam === 1 ? '1 evento aponta' : `${faltam} eventos apontam`
  return `Ligação de ${nome} colada, mas ${quantos} para algo que não existe nesta cena: aparecem como "que sumiu". Ctrl+Z desfaz.`
}

export const OUTROS_EVENTOS = 'Outros eventos'
export const TITULO_DOS_OUTROS = 'O que não se aponta no mapa'
export const EVENTO_ESTADO = 'Trocar um estado da aventura'
export const EVENTO_RELOGIO = 'Mexer num relógio'
export const EVENTO_AVISAR = 'Avisar os jogadores'
export const DETALHE_AVISAR = 'Nasce desligado: escreva a frase e ligue.'
export const SEM_RELOGIOS = 'Crie antes um relógio no Cronômetro da sala.'
export const IR_PARA_MESA = 'Ir para Mesa'

export const MODELOS = 'Modelos'
export const TITULO_DOS_MODELOS = 'Preenche a lista; você só aponta os alvos'
export const PRONTO = 'Pronto'

export function contaDaVaga(feitos: number, maximo: number): string {
  return `${feitos} de até ${maximo}`
}

/** Os campos da linha dos eventos de fora do mapa. */
export const RELOGIO = 'Relógio'
export const RELOGIO_SUMIU = 'relógio que saiu da mesa'
export const PARA_QUEM = 'Para quem'
export const SO_QUEM_TOCOU = 'Só quem tocou'
export const A_SALA = 'Quem está na sala'
export const SALA = 'Sala'
export const FRASE_DO_AVISO = 'O que eles leem'
export const SOM_DO_AVISO = 'Som'
export const SEM_SOM = 'Sem som'
export const SOM_SUMIU = 'Som que saiu da biblioteca'
export const SOM_DO_AVISO_DICA = 'Toca uma vez, só para quem lê o aviso.'
export const SOM_DO_YOUTUBE_DICA = 'Toca uma vez, só para quem lê o aviso. Vem do YouTube: o aparelho de cada um precisa de internet.'
export const SOM_QUE_SAIU = 'Esse som saiu da biblioteca: o aviso vai sem ele. Escolha outro, ou "Sem som".'
export const SEM_SONS_NA_BIBLIOTECA = 'Ainda não há sons na biblioteca: eles entram pela página Sons do livro da mesa.'
export const IR_PARA_SONS = 'Ir para Sons'
export const OUVIR_O_SOM = 'Ouvir'
export const PARAR_O_SOM = 'Parar'
export const COMPUTADOR_NO_MUDO = 'O som deste computador está no mudo.'
export const AVISO_DESLIGADO = 'Desligado: escreva a frase (ou escolha um som) e marque a caixinha da linha para ligar. Sem frase e sem som, não avisa ninguém.'

/** "Movida por" na ficha do alvo; o gás é "movido". */
export function movidaPor(masculino: boolean): string {
  return masculino ? 'Movido por:' : 'Movida por:'
}

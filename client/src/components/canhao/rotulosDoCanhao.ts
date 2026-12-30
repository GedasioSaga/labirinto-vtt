import type { MotivoDaFichaRecusada, PorqueLargou, RecusaDoCanhao, ResultadoDoTiro } from '../../tipos/rede'
import type { MiraNaTela } from '../../lib/canhao/desenhoDoTiro'
import type { EfeitoDoCanhao } from '../../types/mapa/objetos'
import { TEXTO_DA_FICHA_RECUSADA } from '../../regras/fichaRecusada'

/**
 * Os textos do CANHÃO QUE ATIRA (ideia 18), num lugar só, com as palavras do protótipo aprovado
 * (`docs/design/imersao/canhao/`). A ficha do objeto, a barra do canhão pego e a carta do tiro leem daqui.
 */

export const SECAO_DO_CANHAO = 'Canhão que atira'
export const ESTE_ATIRA = 'Canhão que atira'
export const DICA_DO_CANHAO = 'Pegue o canhão, mire e atire. A bala cai, a tela treme e você decide se o dano vale.'
export const ESPECIALIDADE = 'Especialidade'
export const ALCANCE = 'Alcance'
export const DANO_POR_BALA = 'Dano de cada bala'
export const TREMOR = 'Tremor na queda'
export const NIVEIS_DO_TREMOR = ['Nada', 'Leve', 'Médio', 'Andar inteiro'] as const
export const LADO = 'De que lado'
export const LADO_GRUPO = 'Canhão do grupo'
export const LADO_INIMIGO = 'Canhão inimigo'
export const QUEM_USA = 'Quem usa'
export const QUEM_TODOS = 'O mestre e as jogadoras perto'
export const QUEM_MESTRE = 'Só o mestre'
export const DICA_DO_INIMIGO = 'A jogadora só vê este canhão e o aviso do tiro onde a luz dela alcança.'
export const PEGAR = 'Pegar o canhão'
export const LARGAR = 'Largar'
export const TECLA_LARGAR = 'Esc'
export const VOLTAR_AO_PADRAO = 'Voltar ao padrão'
/** Os canhões de bordo, no cartão do veículo. */
export const CANHOES_DE_BORDO = 'Canhões que atiram'
export const DICA_DOS_CANHOES_DE_BORDO = 'Cada canhão do casco tem a recarga dele e leva uma pessoa. No ar, a altura soma no alcance (3 casas no Baixo, 8 no Alto) e a bala não arromba porta. No Alto ela passa por cima dos muros até perto do alvo; no Baixo o muro a segura, menos o colado na nave.'
export const PEGAR_DO_LADO = { esquerda: 'Pegar à esquerda', direita: 'Pegar à direita' } as const
export const LARGAR_O_CANHAO = 'Largar o canhão'
export const comQuemABordo = (nome: string) => `${nome} está num dos canhões`

export const GUIA_DA_MIRA = 'Pare o mouse, sem apertar. Quando a mira fechar, clique para atirar.'
export const GUIA_DO_JATO = 'O jato segue a mira. Clique para soltar o fogo.'
export const GUIA_DO_TECLADO = 'As setas movem a mira, com Shift andam mais. Espaço atira. Esc larga.'
export const ATIRAR = 'Atirar'

/** A recarga e a munição na barra do canhão pego. */
export const recarregando = (s: number) => `Recarregando: ${s} s`
export const PECA_MAIS_MUNICAO = 'Peça mais ao mestre.'
export const municaoNaBarra = (nome: string, tem: number) => (tem === 0 ? `Sem ${nome} na mochila` : `${nome}: ${tem}`)
/** As opções da ficha, desligadas de fábrica. */
export const RECARGA = 'Demora para recarregar'
export const DICA_DA_RECARGA = 'O tempo é do canhão: quem largar e pegar de novo espera o que falta.'
export const TEMPO_DA_RECARGA = 'Entre um tiro e outro'
export const MUNICAO = 'Gasta munição'
export const DICA_DA_MUNICAO = 'Cada tiro da jogadora tira um item com este nome da mochila dela. O seu tiro não gasta.'
export const ITEM_DA_MUNICAO = 'Item que ele gasta'
export const SEM_NOME_DA_MUNICAO = 'Escreva o nome do item. Sem nome, o tiro não gasta nada.'
/** Os efeitos do tiro: o liga e desliga e a força de cada um. */
export const PARA_NA_PAREDE = 'Para na parede'
export const DICA_DA_PAREDE = 'A bala cai antes da primeira parede ou porta fechada, e o estrago não passa dela. Janela, grade e porta aberta deixam passar. As paredes da torre ou do cômodo em que o canhão está, a até 3 casas dele, deixam o tiro sair.'
export const DICA_DA_PAREDE_NO_ARCO = 'A bala passa por cima da parede e cai do outro lado. O estrago não passa da parede.'
export const ARROMBA_PORTA = 'Arromba porta'
export const DICA_DA_PORTA = 'A porta fechada em que a bala bate abre quebrada. A secreta continua parede até você revelar.'
export const EFEITOS = 'Efeitos do tiro'
export const EFEITO: Readonly<Record<EfeitoDoCanhao, { readonly nome: string; readonly forca: string }>> = {
  som: { nome: 'Som', forca: 'Volume do som' },
  aviso: { nome: 'Aviso de onde vai cair', forca: 'Força do aviso' },
  fumaca: { nome: 'Fumaça', forca: 'Força da fumaça' },
  clarao: { nome: 'Clarão e fogo', forca: 'Força do clarão' },
  coice: { nome: 'Coice da peça e da tela', forca: 'Força do coice' },
  vista: { nome: 'A vista abre ao pegar', forca: 'Quanto a vista abre' },
}
export const DICA_DO_AVISO = 'Só no canhão inimigo. Desligado, a jogadora não vê onde a bala vai cair.'
export const porcento = (forca: number) => `${Math.round(forca * 100)}%`
export const segundos = (s: number) => `${s} s`

/** O que o leitor de tela diz da mira movida pelas setas. */
export function leituraDaMira({ casas: distancia, recusa, origem, ponto, cai }: Pick<MiraNaTela, 'casas' | 'recusa' | 'origem' | 'ponto' | 'cai'>, grid: number): string {
  const mira = recusa === null ? `Mira a ${casas(distancia)}` : `${recusa}. A mira parou a ${casas(distancia)}`
  return cai === ponto ? mira : `${mira}. A parede segura a bala a ${casas(Math.hypot(cai.x - origem.x, cai.y - origem.y) / grid)}`
}

/** Com quem está o canhão, na ficha do mestre. */
export const comQuem = (nome: string) => `${nome} está neste canhão`
export const TIRAR = 'Tirar'
export const TIRAR_DO_CANHAO = (nome: string) => `Tirar ${nome} do canhão`

/** O que a jogadora lê quando o mestre não deixa, ou quando o canhão se solta da mão dela. Nada fala do alvo. */
const RECADOS: Readonly<Record<RecusaDoCanhao | PorqueLargou | MotivoDaFichaRecusada, string>> = {
  indisponivel: 'Este canhão não pode ser usado agora.',
  soMestre: 'Só o mestre usa este canhão.',
  longe: 'Chegue mais perto do canhão.',
  trancado: 'O canhão está trancado. Resolva o puzzle que está nele.',
  emUso: 'Outra pessoa está usando este canhão.',
  pausa: 'O jogo está em pausa.',
  congelada: 'A sua ficha está presa no lugar.',
  longeDemais: 'Longe demais para este canhão.',
  pertoDemais: 'Perto demais para este canhão.',
  naoVira: 'O canhão não vira tanto.',
  recarga: 'O canhão ainda está recarregando.',
  municao: 'Acabou a munição.',
  naoESuaVez: 'Ainda não é a sua vez.',
  foraDaBatalha: 'A sua ficha não está na batalha.',
  semAcao: 'A ação deste turno já foi usada.',
  semAgir: 'A sua ficha não pode agir neste turno.',
  andou: 'Você se afastou e largou o canhão.',
  cena: 'Você saiu de perto do canhão.',
  mestre: 'O mestre tirou você do canhão.',
  mudou: 'Este canhão parou de funcionar.',
  moveu: 'O mestre moveu o canhão.',
  ficha_recusada: TEXTO_DA_FICHA_RECUSADA,
}
export function recadoDoCanhao(porque: RecusaDoCanhao | PorqueLargou | MotivoDaFichaRecusada, faltaS?: number): string {
  return faltaS === undefined ? RECADOS[porque] : `${RECADOS[porque]} Faltam ${Math.ceil(faltaS)} s.`
}

/** O tiro é dela e nenhuma bala caiu à vista: na hora da queda. Igual para qualquer alvo. */
export const CAIU_FORA_DA_VISTA = 'A bala caiu fora da sua vista.'

const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' })
/** O que ela lê do próprio tiro depois da decisão do mestre: só os nomes que ela viu serem pegos. */
export function recadoDoResultado({ decisao, pegos }: ResultadoDoTiro): string {
  if (decisao === 'desfeito') return 'O mestre desfez o seu tiro.'
  const quem = juntar.format(pegos)
  return decisao === 'valeu' ? `O seu tiro pegou ${quem}.` : `O seu tiro pegou ${quem}, mas não valeu.`
}

/** O que a jogadora lê junto da faixa do canhão inimigo, antes da queda (`regras.js:823` do protótipo). */
/** Quem está num canhão larga antes de correr. */
export const ESC_E_CORRA = 'Aperte Esc e corra!'
export const VAI_CAIR_CORRA = 'Vai cair aqui. Corra!'

export const TIRO_DO_MESTRE = 'Seu tiro'
export const TIRO_INIMIGO = 'Tiro do canhão inimigo'
export const tiroDe = (nome: string) => `Tiro de ${nome}`
export const VALE = ': vale?'
export const APLICAR = 'Aplicar'
export const NAO_VALE = 'Não vale'
export const DESFAZER_O_TIRO = 'Desfazer o tiro'
/** Os tiros cuja carta já saiu da tela e que ainda dá para desfazer. */
export const TIROS_DE_ANTES = 'Tiros de antes'
export const DESFAZER = 'Desfazer'
export const ESQUECER = 'Esquecer'
export const DICA_DE_ESQUECER = 'Tira a lista da tela. O dano já aplicado fica.'
export const eMais = (n: number) => `e mais ${n}`
export const desfazerOTiroEm = (alvos: string) => `Desfazer o tiro: ${alvos}`
export const NAO_PEGOU_NINGUEM = 'Não pegou ninguém.'
export const arrombou = (portas: number) => (portas === 1 ? 'Arrombou a porta.' : `Arrombou ${portas} portas.`)
export const SEM_VIDA = 'sem ficha com vida'
/** A bala bateu numa parede antes da mira: o motivo e o botão que resolve, na carta do mestre. */
export const parouNaParede = (n: number) => `A bala parou numa parede, a ${casas(n)} do canhão.`
export const PASSOU_POR_ESCONDIDA = 'A bala passou por uma parede que os jogadores não conhecem.'
export const PASSAR_POR_CIMA = 'Passar por cima das paredes'
export const DICA_DE_PASSAR = 'Vale para os próximos tiros deste canhão.'
export const JA_PASSA_POR_CIMA = 'Os próximos tiros deste canhão passam por cima das paredes.'
export const VOLTAR_A_PARAR = 'Voltar a parar na parede'
/** O tiro foi numa cena que o mestre não está olhando. */
export const tiroNaCena = (cena: string) => `Na cena ${cena}`
export const NAO_VALEU = 'Não valeu.'
export const APLICADO = 'Aplicado.'
export const FECHAR = 'Fechar'

export function resumoDoCanhao(ligado: boolean, nome: string, alcance: number): string {
  return ligado ? `${nome} · ${alcance} casas` : 'Desligado'
}

export function casas(n: number): string {
  const v = Math.round(n * 10) / 10
  return `${String(v).replace('.', ',')} ${v === 1 ? 'casa' : 'casas'}`
}

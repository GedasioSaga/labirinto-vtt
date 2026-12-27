/**
 * Os TEXTOS DE QUEM MORA ONDE (26/12/2026): as fichas "Casas desta cena" e "Lojas desta cena" da aba População e a linha do
 * cartão da sala. Só texto: a conta é de `regras/moradia/`.
 */
import { nomeDoPiso } from '../../lib/pisos'
import type { MoradorPreso } from '../../lib/vida/moradores/estado'
import { MAIOR_COMODO_CASAS } from '../../regras/moradia/espacoDeParedes'
import { nomeDaCama } from '../../regras/moradia/leitos'
import type { LugarDaCena } from '../../regras/moradia/lugares'
import type { CamasDoComodo } from '../../regras/moradia/porQueDorme'
import type { CasaComGente, LojaComDono, Morador, MoradiaDaCena, SemLugar } from '../../regras/moradia/quemMoraOnde'
import { nomeDoUsoGravado } from '../interior/rotulosDaPlanta'
import { NOME_DA_HORA } from '../vida/rotulosDaVida'
import { quantos } from './rotulosDaPopulacao'

export const CASAS_DESTA_CENA = 'Casas desta cena'
export const LOJAS_DESTA_CENA = 'Lojas desta cena'
export const SEM_CASAS = 'Nenhuma cama nesta cena. Ponha uma cama dentro de uma sala, ou de um cômodo fechado por paredes, e a casa aparece aqui.'
export const SEM_LOJAS = 'Nenhuma loja nesta cena. Ponha um balcão dentro de uma sala e ela aparece aqui.'
export const DICA_DAS_CASAS = 'De noite cada morador vai para a cama dele. Os jogadores só veem quem está à vista.'
export const DICA_DO_DORME = 'O número sai das camas de agora: pôs ou tirou uma, ele muda.'
export const ENQUADRAR = 'Enquadrar'
export const MOSTRAR_A_CAMA = 'Mostrar a cama'
export const MOSTRAR_AS_CAMAS = 'Mostrar as camas'
export const TIRAR_OS_MORADORES = 'Tirar os moradores'
export const TIRAR_DA_LISTA = 'Tirar da lista'
export const ABRIR_A_LOJA = 'Abrir a loja'
export const FECHAR_A_LOJA = 'Fechar a loja de vez'
export const HORAS_ABERTA = 'Aberta de'
export const QUEM_ATENDE = 'Quem atende'
export const NINGUEM_MORA = 'ninguém mora'
export const LUGAR_SUMIU = 'O lugar não existe mais: a sala ou as paredes saíram do mapa, com as camas.'
export const LOJA_SEM_LUGAR = 'Nada fecha em volta da loja: a sala saiu do mapa ou uma parede abriu. Feche de novo e ela volta.'
export const LOJA_SEM_BALCAO = 'Sem balcão: ninguém tem onde atender. Ponha um balcão na loja, com espaço atrás dele.'
export const LOJA_SEM_GENTE = 'Sem dono: ninguém livre mora nesta cena.'
export const LOJA_SEM_HORA = 'Sem hora marcada, a loja nunca abre.'
export const NINGUEM_ALI_SO_MORADOR = 'Nenhuma gente de fundo perto daí. Quem mora numa casa desta cena ainda não vira ficha.'
export const NO_LUGAR_DA_GENTE = 'Os moradores tomam o lugar da gente de fundo desta sala.'
export const ABRIR_NA_POPULACAO = 'Abrir na População'

/** "Casa da Rosa"; sem nome, "Casa 3" (ou "Loja 1"), pela ordem da lista. */
export function nomeDoLugar(lugar: LugarDaCena | null, ordem: number, tipo: 'Casa' | 'Loja'): string {
  const nome = lugar?.nome.trim() ?? ''
  return nome === '' ? `${tipo} ${ordem + 1}` : nome
}

/** Os lugares da ficha "Casas desta cena", na ordem dela: é a ordem que numera a casa sem nome. */
export const lugaresComCama = ({ casas, lugares }: Pick<MoradiaDaCena, 'casas' | 'lugares'>): LugarDaCena[] => lugares.filter((l) => l.leitos.length > 0 || casas.some((c) => c.lugar?.id === l.id))
/** O nome de uma casa em qualquer tela: o mesmo da lista. */
export const nomeDaCasa = (lugar: LugarDaCena, moradia: Pick<MoradiaDaCena, 'casas' | 'lugares'>): string => nomeDoLugar(lugar, lugaresComCama(moradia).findIndex((l) => l.id === lugar.id), 'Casa')

/** Os lugares da ficha "Lojas desta cena", na ordem dela. */
export const lugaresDeLoja = ({ lojas, lugares }: Pick<MoradiaDaCena, 'lojas' | 'lugares'>): LugarDaCena[] => lugares.filter((l) => l.balcoes.length > 0 || l.comodoDeLoja || lojas.some((j) => j.lugar?.id === l.id))
/** O nome de uma loja em qualquer tela: o mesmo da lista. */
export const nomeDaLoja = (lugar: LugarDaCena, moradia: Pick<MoradiaDaCena, 'lojas' | 'lugares'>): string => nomeDoLugar(lugar, lugaresDeLoja(moradia).findIndex((l) => l.id === lugar.id), 'Loja')

export const dorme = (n: number): string => (n === 0 ? 'sem cama' : `dorme ${n}`)
export const moradores = (n: number): string => quantos(n, 'morador', 'moradores')
export const porMoradores = (n: number): string => `Pôr ${moradores(n)}`
export const porEmTodas = (casas: number, pessoas: number): string => `Pôr moradores em ${quantos(casas, 'casa', 'casas')} (${pessoas.toLocaleString('pt-BR')})`
export const resumoDasCasas = (casas: number, pessoas: number, semCama: number): string =>
  casas === 0 ? 'ninguém mora' : `${moradores(pessoas)}${semCama === 0 ? '' : `, ${semCama} sem cama`}`
export const resumoDasLojas = (abertas: number): string => (abertas === 0 ? 'nenhuma ligada' : quantos(abertas, 'ligada', 'ligadas'))

/** "quarto: cama de casal (2)", "1º piso, quarto: 2 beliches (4)": por que a casa dorme N, uma linha por cômodo. */
export function linhaDoComodo(c: CamasDoComodo, doisAndares: boolean): string {
  const onde = c.comodo === null ? '' : 'uso' in c.comodo ? nomeDoUsoGravado(c.comodo.uso) : c.comodo.nome
  const lugar = [doisAndares ? nomeDoPiso(c.piso) : '', onde].filter((t) => t !== '').join(', ')
  const camas = c.camas.map((m) => `${m.quantas === 1 ? '' : `${m.quantas} × `}${nomeDaCama(m.tipo)} (${m.vagas})`).join(', ')
  return lugar === '' ? camas : `${lugar}: ${camas}`
}

/** A cama em que dorme uma ficha com rotina não sobra para morador: a tela diz, senão a conta parece errada. */
export const camasDasFichasOcupam = (n: number): string => `${quantos(n, 'vaga é', 'vagas são')} de quem já tem ficha com rotina de dormir aqui.`

/** A segunda linha da casa na lista: "7 moradores · 2 sem cama · 1 não chega". */
export const linhaDaCasa = (pessoas: number, semCama: number, presos: number): string =>
  [moradores(pessoas), ...(semCama === 0 ? [] : [`${semCama} sem cama`]), ...(presos === 0 ? [] : [`${presos} não ${presos === 1 ? 'chega' : 'chegam'}`])].join(' · ')
/** A casa aberta: onde estão os moradores e o que os traz de volta. */
export const casaAberta = (n: number): string =>
  `Uma parede desta casa está aberta, ou a sala dela saiu do mapa. ${n === 1 ? 'O morador está guardado' : `Os ${n} moradores estão guardados`}: feche em volta das camas e ${n === 1 ? 'ele volta para a dele' : 'cada um volta para a sua'}.`
export const casaGrande = (n: number): string =>
  `Este espaço fechado passou de ${MAIOR_COMODO_CASAS} casas da grade, e o app o trata como praça. Divida com uma parede, ou desenhe uma sala, e ${n === 1 ? 'o morador volta' : `os ${n} moradores voltam`}.`
/** A segunda linha dela na lista: "3 moradores guardados · casa aberta". */
const NOME_DO_SEM_LUGAR: Readonly<Record<SemLugar, string>> = { aberta: 'casa aberta', grande: 'casa grande demais', sumiu: 'lugar sumiu' }
export const linhaDoSemLugar = (n: number, porque: SemLugar): string => `${quantos(n, 'morador guardado', 'moradores guardados')} · ${NOME_DO_SEM_LUGAR[porque]}`
export const semCama = (n: number): string => `${quantos(n, 'morador está', 'moradores estão')} sem cama: a casa tem mais gente do que vaga. À noite ${n === 1 ? 'fica' : 'ficam'} de pé em casa.`
export const mudarPara = (n: number, casa: string, livres: number): string => `Mudar ${n} para ${casa} (${quantos(livres, 'vaga livre', 'vagas livres')})`
export const ficamSo = (n: number): string => `Ficam só ${n}`

export const nomeDoMorador = (m: Pick<Morador, 'n'>): string => `Morador ${m.n + 1}`

/** Por que ele não chegou, numa frase. */
export function textoDoPreso(quem: string, preso: MoradorPreso): string {
  const onde = preso.meta === 'cama' ? 'à cama' : 'ao balcão'
  if (preso.portas.length > 0) return `${quem} não chega ${onde}: ${preso.portas.length === 1 ? 'uma porta está trancada' : 'há portas trancadas'} no caminho.`
  if (preso.motivo === 'sem-escada') return `${quem} não chega ${onde}: fica em outro andar e nenhuma escada leva até lá.`
  return `${quem} não chega ${onde}: não há caminho livre. Confira se há porta e se um móvel não fecha a passagem.`
}
export const textoDoDestrancar = (portas: number): string => (portas <= 1 ? 'Destrancar a porta' : `Destrancar as ${portas} portas`)

/** "Dia, Tarde · Rosa Lima atende", ou o que falta para ela abrir. */
export function estadoDaLoja(l: LojaComDono, quem: string | null): string {
  if (l.falta === 'lugar') return 'lugar sumiu'
  if (l.falta === 'balcao') return 'sem balcão'
  if (l.falta === 'gente') return 'sem dono'
  if (l.abre.length === 0) return 'sem hora'
  const horas = l.abre.map((p) => NOME_DA_HORA[p]).join(', ')
  return quem === null ? horas : `${horas} · ${quem} atende`
}
export const moradorDaCasa = (nome: string, casa: string): string => (casa === '' ? nome : `${nome} · ${casa}`)
/** A ficha que nasceu do lojista ("Falo com aquele ali"). */
export const aFichaAtende = (nome: string): string => `${nome} (ficha)`
/** O nome da ficha que ainda não tem nenhum. */
export const ALGUEM = 'Alguém'
export const oAppEscolhe = (quem: string | null): string => (quem === null ? 'Escolha automática' : `Automático: ${quem}`)

/** A linha do cartão da sala: "Esta casa dorme 5 · 4 moradores". */
export function linhaDaSala(dormeN: number, casa: CasaComGente | null): string {
  return `Esta casa ${dorme(dormeN)} · ${casa === null ? NINGUEM_MORA : moradores(casa.moradores)}`
}

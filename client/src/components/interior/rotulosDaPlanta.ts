/**
 * Os TEXTOS DA PLANTA DA CASA (Cidade viva, parte 5, P7a; plano `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §6): o
 * botão da ficha Interior, a escolha da planta, o status e as recusas. Só português simples: nada de "treemap",
 * "grafo" ou "estratégia" na tela (§6, último item).
 */
import type { RecusaDaPlanta } from '../../regras/interior/planta/gerador'
import { quantasMudancas, type MudancasNaPlanta } from '../../regras/interior/planta/oQueOMestreMudou'
import type { EscolhaQueServe, OQueCabe, TamanhoDaCasa } from '../../regras/interior/planta/oQueCabe'
import type { TipoDeCasa, UsoDoComodo } from '../../regras/interior/planta/programa'
import type { PlantaTirada, RecusaDaPlantaNaCasa } from '../../stores/mapa/plantaNaCasa'
import type { TipoParado } from '../../regras/interior/planta/tipoDaCasa'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { FaltouNaPlanta, MotivoDoBotao } from './plantasDaCasa'
import { NOME_DA_EPOCA, NOME_DO_PADRAO } from './rotulosDoInterior'

// Os nomes exatos que a jornada (`e2e/planta-jornada.spec.ts`) clica: não mude sem ela.
export const DIVIDIR = 'Dividir em cômodos'
export const ROTULO_DAS_PLANTAS = 'Plantas'
export const MAIS_PLANTAS = 'Mais plantas'
export const VOLTAR_A_ANTERIOR = 'Voltar à planta anterior'
export const TIRAR = 'Tirar a planta'
export const nomeDaPlanta = (n: number): string => `Planta ${n}`

/** O mesmo botão na casa que já tem planta: abre a escolha com ela marcada (§6, ponto de entrada). */
export const PLANTA_DA_CASA = 'Planta da casa'
export const OUTROS_MOVEIS = 'Outros móveis'
export const VOLTAR_A_VAZIA = 'Voltar à casa vazia'
export const FECHAR = 'Fechar'
export const TENTAR_DE_NOVO = 'Tentar de novo'

/**
 * POR QUE O BOTÃO ESTÁ DESLIGADO: a lista única do plano ("O que o mestre faz", item 1, e o fim de §2.2), na ordem em
 * que a ficha confere. `paredesDeDentro` só aparece com a escolha já aberta e uma parede posta no meio dela: na ficha, a
 * casa com paredes do dono tem "Mobiliar os cômodos" e "Trocar a planta" (27/12/2026).
 */
export const MOTIVO_DO_BOTAO: Readonly<Record<MotivoDoBotao, string>> = {
  subSalas: 'A casa já tem sub-salas: use Mobiliar a casa.',
  naoRetangular: 'Só em casa retangular, por enquanto.',
  semEntrada: 'Ponha a porta da rua com a ferramenta Porta.',
  pequena: 'Casa pequena demais para dividir.',
  paredesDeDentro: 'A casa ganhou paredes suas por dentro. Feche e use Trocar a planta, que pergunta antes de refazer as paredes.',
  paredePresa: 'Uma parede de dentro está presa a um desenho. Solte as paredes do desenho para trocar a planta.',
}

/** A casa dividida segue uma sala só no mapa (o conselho, 24/12/2026): a tela avisa antes de o mestre descobrir em jogo. */
export const VALE_PARA_A_CASA = 'Som, segredo e gente valem para a casa inteira.'
/** "Mobiliar" parado na casa dividida; embaixo, os dois botões que resolvem. */
export const MOBILIAR_PARADO = 'Esta casa está dividida: Mobiliar tiraria os móveis de todos os cômodos. Troque os móveis de cada cômodo ou tire a planta.'
export const DICA_ABERTA = 'Clique numa planta: a casa ganha paredes, portas e móveis. Clicar noutra troca as paredes.'
export const ROTULO_DO_TIPO = 'Tipo de casa'
export const NOME_DO_TIPO: Readonly<Record<TipoDeCasa, string>> = {
  familia: 'Casa de família',
  umComodo: 'Casa pequena',
  mercador: 'Casa do mercador',
  senhor: 'Casa do senhor',
  apartamento: 'Apartamento',
}

/** O que cada tipo põe na casa, embaixo dos botões: só o que toda planta dele tem (o depósito do mercador nem sempre cabe). */
export const O_QUE_TEM: Readonly<Record<TipoDeCasa, string>> = {
  familia: 'Sala, cozinha e quartos, do tamanho da casa.',
  umComodo: 'A menor das casas: uma sala com a mesa e um lugar para dormir.',
  mercador: 'A loja na rua e a família morando na mesma casa.',
  senhor: 'Salão para receber visita, cozinha e quartos.',
  apartamento: 'Um andar de prédio, sem quintal.',
}
const naRiqueza = (quais: readonly PadraoDaZona[]): string => `com a riqueza em ${listaEmFrase(quais.map((p) => NOME_DO_PADRAO[p]), 'ou')}`
/** Por que o botão do tipo está parado: "Casa do mercador: só no Medieval, com a riqueza em Médio ou Rico." */
export function textoDoTipoParado(tipo: TipoDeCasa, parado: TipoParado): string {
  const nome = NOME_DO_TIPO[tipo]
  if (parado.motivo === 'epoca') return `${nome}: só no ${NOME_DA_EPOCA[parado.so]}.`
  if (parado.motivo === 'riqueza') return `${nome}: só ${naRiqueza(parado.so)}.`
  if (parado.motivo === 'epocaERiqueza') return `${nome}: só no ${NOME_DA_EPOCA[parado.so]}, ${naRiqueza(parado.riquezas)}.`
  return `${nome}: só em casa de até ${parado.ate} quadrados.`
}
const SEGUNDO_QUARTO = 'segundo quarto'
const listaDoQueFaltou = (faltaram: readonly FaltouNaPlanta[]): string => {
  const comodos = listaDosComodos(faltaram.filter((f): f is UsoDoComodo => f !== 'segundoQuarto'))
  if (!faltaram.includes('segundoQuarto')) return comodos
  return comodos.length === 0 ? SEGUNDO_QUARTO : `${comodos}, ${SEGUNDO_QUARTO}`
}
/** "Ficou sem: sala de jantar" no cartão da planta. */
export const textoDoQueNaoCoube = (faltaram: readonly FaltouNaPlanta[]): string => `Ficou sem: ${listaDoQueFaltou(faltaram)}`
/** O que falta em todas as plantas, uma vez só, acima dos cartões. */
export const textoDoQueNaoCoubeEmNenhuma = (faltaram: readonly FaltouNaPlanta[]): string => `Em todas estas plantas, a casa ficou sem: ${listaDoQueFaltou(faltaram)}.`
/** O clique numa planta que saiu da tela antes de ela ir ao mapa. */
export const PLANTAS_TROCARAM = 'As plantas mudaram enquanto você clicava. Clique na que quer usar.'

/** As portas de dentro (24/12/2026): a chave da próxima planta e da posta, e o botão da casa que já tem portas abertas. */
export const PORTAS_ABERTAS = 'Sala, cozinha e corredor de porta aberta'
export const DICA_DAS_PORTAS = 'Quarto, banheiro, despensa e o resto nascem de porta fechada. Desligada, todas as portas começam fechadas.'
export const PORTAO_DO_QUINTAL = 'Portão no muro do quintal'
export const DICA_DO_PORTAO = 'Só nas plantas com quintal: a carroça e a lenha entram por fora da casa.'
export const CHAO_POR_COMODO = 'Chão por cômodo'
export const DICA_DO_CHAO = 'Lajota na cozinha e no banheiro; mármore no banheiro da casa rica. O resto fica com o chão da casa.'
export const FECHAR_AS_PORTAS = 'Fechar as portas de dentro'

/** A casa já dividida com parede que não chega na de fora, ou que passa dela (`ParedesQueNaoFecham.tsx`). */
export const FECHAR_AS_PAREDES = 'Fechar as paredes'
export const PAREDES_ABERTAS = 'Alguma parede de dentro não chega na parede de fora: dá para ver e passar pela fresta.'
export const PAREDES_COMPRIDAS = 'Alguma parede de dentro passa da parede de fora.'
export const PAREDES_CURTAS_E_COMPRIDAS = 'Umas paredes de dentro não chegam na parede de fora, e outras passam dela.'
export const paredesNaRua = (n: number): string =>
  n === 1 ? 'Uma parede da planta está do lado de fora da casa: arraste para dentro ou apague.' : `${n} paredes da planta estão do lado de fora da casa: arraste para dentro ou apague.`
/** A porta de fora anda com a parede dela quando a casa muda de tamanho; escolher uma planta de novo desvia da porta. */
export const PAREDE_NA_PORTA = 'Uma parede de dentro termina no meio de uma porta de fora. Arraste a porta para o lado ou escolha uma planta de novo: ela desvia da porta.'
export const PAREDES_FECHADAS = 'As paredes chegam na parede de fora. Os cômodos e os móveis ficaram como estavam.'

/** "Outros móveis" enquanto os cômodos são arrumados. */
export const ARRUMANDO = 'Arrumando…'
/** "Mais plantas" enquanto o conjunto novo não chega. */
export const FAZENDO_PLANTAS = 'Fazendo plantas…'
/** O clique na planta que ainda não tem os móveis prontos: eles saem em fatias, sem travar o mapa. */
export const pondoAPlanta = (n: number): string => `Pondo a planta ${n} no mapa…`
/** O mesmo, no cartão clicado: a linha de baixo da ficha pode estar fora da vista. */
export const PONDO_NO_CARTAO = 'Pondo no mapa…'
export const DESENHANDO = 'Desenhando as plantas desta casa…'
export const SEM_PLANTA = 'Nenhuma planta coube nesta casa. Se ela é pequena, aumente a casa ou escolha outro tipo; se a porta da rua fica perto do canto, leve a porta para mais longe dele.'
const emQuadrados = ({ largura, altura }: TamanhoDaCasa): string => `${largura} x ${altura}`
/** A casa em que o tipo deu nenhuma ou uma planta só: o que cabe nela, com o tamanho mais perto em que ele cabe. */
export function textoDoQueCabe(tipo: TipoDeCasa, plantas: number, { casa, tamanho, serve }: OQueCabe): string {
  const nestaCasa = plantas === 0 ? `Esta casa tem ${emQuadrados(casa)} quadrados.` : `Só uma planta coube nesta casa de ${emQuadrados(casa)} quadrados.`
  const noutra = tamanho === null ? '' : plantas === 0 ? ` ${NOME_DO_TIPO[tipo]} cabe em ${emQuadrados(tamanho)}.` : ` Em ${emQuadrados(tamanho)} cabem mais.`
  return `${nestaCasa}${noutra}${serve === null ? '' : ' Nesta dá para escolher:'}`
}
/** O botão que troca para o que serve nesta casa; a riqueza só entra no nome quando é outra. */
export const verOQueServe = ({ tipo, padrao }: EscolhaQueServe, agora: PadraoDaZona): string => `Ver ${NOME_DO_TIPO[tipo]}${padrao === agora ? '' : ` · ${NOME_DO_PADRAO[padrao]}`}`
/** Ao lado de "Tirar a planta" (volta 3 do conselho). */
export const DICA_DO_TIRAR = 'Tira só o que a planta pôs, guarda o que você mexeu.'
/** "Voltar" desligado: o passo da planta deixou de ser o último do Ctrl+Z (volta 3 do conselho). */
/** "Outros móveis" parado: a tela não achou na casa a planta que ela tem. */
export const PROCURANDO_A_PLANTA = 'Achando a planta desta casa…'
export const OUTROS_MOVEIS_PARADO = 'A casa mudou desde que foi dividida. Escolha uma planta de novo para trocar os móveis.'
export const PAREDE_SUA_FICA = 'A parede que você pôs aqui dentro fica onde está, também na planta nova.'
export const VOLTAR_DESLIGADO = 'Só volta enquanto a planta for a última coisa feita no mapa.'

export const CAMADA_RECUSOU = 'A camada Paredes, Portas ou Objetos está travada ou escondida. Destrave e mostre a camada para dividir.'
export const CAMADA_DOS_MOVEIS_RECUSOU = 'A camada Objetos está travada ou escondida. Destrave e mostre a camada para trocar os móveis.'

export const RECUSA_DA_STORE: Readonly<Record<RecusaDaPlantaNaCasa, string>> = {
  'sem-sala': 'A casa sumiu do mapa.',
  'sem-casa': 'Esta sala não vira casa: desenhe-a com a ferramenta Sala.',
}

/** A recusa do gerador antes de desenhar; `semArrumacao` não está aqui: é o estado vazio, com "Tentar de novo". */
export const RECUSA_DO_GERADOR: Readonly<Record<Exclude<RecusaDaPlanta, 'semArrumacao'>, string>> = {
  naoRetangular: MOTIVO_DO_BOTAO.naoRetangular,
  pequena: MOTIVO_DO_BOTAO.pequena,
  semEntrada: MOTIVO_DO_BOTAO.semEntrada,
}

/** A legenda da miniatura da planta: as marcas e os chãos que ela pinta. */
export const LEGENDA_DA_PAREDE = 'parede'
export const LEGENDA_DA_PORTA_ABERTA = 'porta aberta'
export const LEGENDA_DA_PORTA_FECHADA = 'porta fechada'
export const LEGENDA_DA_SALA = 'sala'
export const LEGENDA_DO_QUARTO = 'quarto e banho'
export const LEGENDA_DO_CORREDOR = 'corredor'

/** O nome de cada cômodo no status, no singular e no plural. */
const NOME_DO_USO: Readonly<Record<UsoDoComodo, readonly [string, string]>> = {
  salaDeEstar: ['sala', 'salas'],
  jantar: ['sala de jantar', 'salas de jantar'],
  cozinha: ['cozinha', 'cozinhas'],
  quarto: ['quarto', 'quartos'],
  banheiro: ['banheiro', 'banheiros'],
  lavabo: ['lavabo', 'lavabos'],
  despensa: ['despensa', 'despensas'],
  porao: ['porão', 'porões'],
  adega: ['adega', 'adegas'],
  deposito: ['depósito', 'depósitos'],
  armazem: ['armazém', 'armazéns'],
  escritorio: ['escritório', 'escritórios'],
  biblioteca: ['biblioteca', 'bibliotecas'],
  capela: ['capela', 'capelas'],
  oficina: ['oficina', 'oficinas'],
  estabulo: ['estábulo', 'estábulos'],
  paiol: ['paiol', 'paióis'],
  quintal: ['quintal', 'quintais'],
  hall: ['entrada', 'entradas'],
  loja: ['loja', 'lojas'],
  corredor: ['corredor', 'corredores'],
}

/** A circulação não entra na lista do status: "sala, cozinha, 3 quartos", sem o corredor. */
const DA_CIRCULACAO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['corredor', 'hall'])

/** O nome do uso gravado na planta (`Region.planta.comodos`), que pode ser de uma versão mais nova: aí, nada. */
export function nomeDoUsoGravado(uso: string): string {
  const nomes: Readonly<Record<string, readonly [string, string] | undefined>> = NOME_DO_USO
  return nomes[uso]?.[0] ?? ''
}

/** "sala, cozinha, 3 quartos, banheiro": cada uso uma vez, na ordem da planta, com a conta. `comAEntrada` = o hall também conta. */
export function listaDosComodos(usos: readonly UsoDoComodo[], comAEntrada = false): string {
  const ordem: UsoDoComodo[] = []
  const quantos = new Map<UsoDoComodo, number>()
  for (const uso of usos) {
    if (DA_CIRCULACAO.has(uso) && !(comAEntrada && uso === 'hall')) continue
    if (!quantos.has(uso)) ordem.push(uso)
    quantos.set(uso, (quantos.get(uso) ?? 0) + 1)
  }
  return ordem
    .map((uso) => {
      const n = quantos.get(uso) ?? 1
      const [um, varios] = NOME_DO_USO[uso]
      return n === 1 ? um : `${n} ${varios}`
    })
    .join(', ')
}

/** O status da planta posta: "Pronto: Casa de família · Planta 2 (sala, cozinha, 3 quartos, banheiro)". */
export function textoDaPlantaPosta(tipo: TipoDeCasa, numero: number, usos: readonly UsoDoComodo[]): string {
  const lista = listaDosComodos(usos)
  return `Pronto: ${NOME_DO_TIPO[tipo]} · ${nomeDaPlanta(numero)}${lista.length === 0 ? '' : ` (${lista})`}`
}

/** A planta posta numa escolha anterior (outro conjunto, outra época ou riqueza): sem o número. */
export function textoDaPlantaDeAntes(tipo: TipoDeCasa, usos: readonly UsoDoComodo[]): string {
  const lista = listaDosComodos(usos)
  return `Pronto: ${NOME_DO_TIPO[tipo]}${lista.length === 0 ? '' : ` (${lista})`}`
}

export const ACABAMENTO_NO_PROXIMO = 'O mapa já mudou depois da planta: a escolha vale na próxima planta ou em "Outros móveis".'
export const OUTROS_MOVEIS_POSTOS = 'Outros móveis postos; as paredes ficaram.'

const paredes = (n: number): string => (n === 1 ? '1 parede' : `${n} paredes`)
const moveis = (n: number): string => (n === 1 ? '1 móvel' : `${n} móveis`)

/** "2 paredes, 1 porta secreta e 3 móveis". */
export function listaEmFrase(partes: readonly string[], juncao: 'e' | 'ou' = 'e'): string {
  return partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} ${juncao} ${partes[partes.length - 1]}`
}

/** A pergunta antes de trocar a planta em que o mestre já mexeu. */
export const TROCAR_DE_PLANTA = 'Trocar de planta?'
export const TROCAR = 'Trocar'
export const CANCELAR = 'Cancelar'
/** "4 paredes, 1 porta trancada e 2 portas": também na pergunta de "Trocar a planta" (`rotulosDosComodos.ts`). */
export function listaDasMudancas(m: MudancasNaPlanta): string {
  const portas = (quantas: number, qual: string, quais: string): string[] => (quantas === 0 ? [] : [quantas === 1 ? `1 porta${qual}` : `${quantas} portas${quais}`])
  const partes = [
    ...(m.paredes === 0 ? [] : [paredes(m.paredes)]),
    ...portas(m.portasSecretas, ' secreta', ' secretas'),
    ...portas(m.portasTrancadas, ' trancada', ' trancadas'),
    ...portas(m.portas, '', ''),
    ...(m.moveis === 0 ? [] : [moveis(m.moveis)]),
  ]
  return listaEmFrase(partes)
}
export function textoDoQueSePerde(m: MudancasNaPlanta): string {
  const n = quantasMudancas(m)
  return `Você mudou ${n === 1 ? '1 coisa' : `${n} coisas`}: ${listaDasMudancas(m)}. Trocar de planta desfaz isso. O que você pôs por conta própria fica.`
}

/** O aviso do "Tirar a planta": o que saiu e o que ficou. Nada a tirar = a casa não tinha planta. */
export function textoDoTirar({ paredesTiradas, paredesQueFicaram, moveisTirados, moveisQueFicaram }: Pick<PlantaTirada, 'paredesTiradas' | 'paredesQueFicaram' | 'moveisTirados' | 'moveisQueFicaram'>): string {
  const n = { paredes: paredesQueFicaram.length, moveis: moveisQueFicaram.length }
  if (paredesTiradas.length + n.paredes + moveisTirados.length + n.moveis === 0) return 'Esta casa não tem planta para tirar.'
  const quais = listaEmFrase([...(n.paredes === 0 ? [] : [paredes(n.paredes)]), ...(n.moveis === 0 ? [] : [moveis(n.moveis)])])
  const ficaram = quais === '' ? '' : ` ${n.paredes + n.moveis === 1 ? 'Ficou' : 'Ficaram'} ${quais} que você mudou.`
  return `Planta tirada: ${paredes(paredesTiradas.length)} e ${moveis(moveisTirados.length)}.${ficaram}`
}

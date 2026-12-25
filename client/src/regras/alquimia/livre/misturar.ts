import { NOMES_QUE_TIRA_MAX, type Efeito, type MecanicaV2 } from '../../../lib/batalha/mecanica/modelo'
import { pecasGuardadas } from '../../../lib/itens/leitura'
import type { AlcanceNoItem, ItemDoCatalogo } from '../../../lib/itens/modelo'
import type { LuzDoItem } from '../../../types/map'
import { AGUA, type FormaDoFrasco, type IngredienteNaMesa, type TipoDaMistura } from '../bancadaLivre'
import { corDosIngredientes, misturarCores } from '../cor'
import type { AjustesDaMistura } from '../grupo'
import { CATEGORIA_DA_ALQUIMIA } from '../itens'
import { descreverEfeito, enfraquecer, receitaDe, type QualidadeDoFrasco } from '../preparo'
import { RECEITAS, type ReceitaDaAlquimia } from '../tabela'
import { estaLigado, numeroDe } from './ajustes'
import { ordemDe, porDentroDe, saoOpostas, seEstranham, type FaceClara, type PlantaPorDentro } from './porDentro'

/**
 * A MISTURA LIVRE (docs/design/alquimia/DESENHO.md, "As regras de combinar"): de uma a três coisas na mesa, cada uma com o gesto
 * escolhido, ao frasco que sai. As mesmas seis regras valem para qualquer par e qualquer trio, sem lista de receitas. Quem chama é
 * só o mestre: **a página do jogador nunca importa daqui**. Puro: sem sorteio, sem relógio.
 */

export interface ResultadoDaMistura {
  /** A página do caderno: o que funcionou, sem a água nem a Flor Branca. */
  pagina: string
  nome: string
  tipo: TipoDaMistura
  forma: FormaDoFrasco
  cor: string
  /** O começo do id do frasco, com as plantas dele (`nuvem.ts` as lê). A digital do conteúdo entra em `frascoDaMistura`. */
  itemId: string
  faz: string
  /** `null` = o frasco não se usa: ilumina, ou é só o que se vê. */
  mecanica: MecanicaV2 | null
  luz?: LuzDoItem
  /** O que funcionou na mesa, com o gesto certo: é o que o caderno anota. */
  receita: IngredienteNaMesa[]
  forte: boolean
}

export type FalhaDaMistura = 'fumaca' | 'gosma' | 'cheiro'

const FALHAS: Readonly<Record<FalhaDaMistura, { nome: string; forma: FormaDoFrasco; tom: string; faz: string; uso: string }>> = {
  fumaca: { nome: 'Fumaça Presa', forma: 'Fumaça', tom: '#8d8f96', faz: 'Opostas não dividem o mesmo frasco: uma apagou a outra.', uso: 'Aberta, enche um canto de fumaça grossa por um instante: o mestre decide o que ela esconde.' },
  gosma: { nome: 'Gosma Teimosa', forma: 'Gosma', tom: '#7d9a4a', faz: 'O gesto não era o da planta: ela empelotou em vez de se abrir.', uso: 'Gruda em tudo o que encosta: o mestre decide o que ela segura.' },
  cheiro: { nome: 'Cheiro Terrível', forma: 'Cheiro', tom: '#a5893f', faz: 'A mão pesou e a mistura passou do ponto.', uso: 'Aberto, ninguém aguenta ficar perto por um minuto: o mestre decide quem sai de lá.' },
}
export const FALHAS_DA_MISTURA = Object.keys(FALHAS) as FalhaDaMistura[]

/** Os dezesseis tons de frasco que a cor da mistura pode pedir por canal: poucos desenhos diferentes para guardar na campanha. */
const DEGRAU_DA_COR = 16
const LUZ_ENGARRAFADA: Omit<LuzDoItem, 'alcanceEmCasas'> = { cor: '#fff3d6', forca: 0.7 }
const CD_DO_REFORCO = 2
/** Quem inala não escapa; com a Flor Branca, a paralisia dura mais e ganha este teste. */
const CD_DO_QUE_NAO_TINHA = 14

const EM_QUEM_BEBE = { custos: [], limite: {}, alvo: { quem: 'aliados', forma: { tipo: 'um' }, alcance: 1 }, teste: { tipo: 'naoErra' } } as const satisfies Partial<MecanicaV2>

/** O mestre desligou tudo o que ele fazia. */
const NADA_A_VISTA: Efeito = { tipo: 'aMao', texto: 'Nada acontece à vista: o mestre decide.' }

const redondo = (n: number): number => Math.max(5, Math.round(n / 5) * 5)
const escrito = (partes: readonly string[]): string => (partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`)
const naOrdem = (ids: readonly string[]): string[] => [...ids].sort((a, b) => ordemDe(a) - ordemDe(b))

export function corDegrau(cor: string): string {
  const canais = [0, 1, 2].map((i) => Math.min(255, Math.round(parseInt(cor.slice(1 + i * 2, 3 + i * 2), 16) / DEGRAU_DA_COR) * DEGRAU_DA_COR))
  return `#${canais.map((canal) => canal.toString(16).padStart(2, '0')).join('')}`
}

/** O que saiu da mão pesada ou das regras 1 e 2: também é um frasco, com desenho e uso de improviso. */
export function falhaDaMistura(qual: FalhaDaMistura, mesa: readonly IngredienteNaMesa[], ajustes?: AjustesDaMistura): ResultadoDaMistura {
  const { nome, forma, tom, faz, uso } = FALHAS[qual]
  const manias = maniasDe(mesa.map(({ id }) => id).slice(0, 1), ajustes)
  return {
    pagina: `f:${qual}`, nome, tipo: 'ruim', forma, itemId: `alq_m_${qual}`, faz: `${faz} ${uso}`, forte: false, receita: [...mesa],
    cor: corDegrau(misturarCores(tom, corDosIngredientes(mesa.map(({ id }) => id)), 0.35)),
    mecanica: { versao: 2, acao: 'simples', ...EM_QUEM_BEBE, efeitos: [{ tipo: 'aMao', texto: uso }, ...manias] },
  }
}

const maniasDe = (ids: readonly string[], ajustes: AjustesDaMistura | undefined): Extract<Efeito, { tipo: 'aMao' }>[] =>
  ids.flatMap((id) => {
    const planta = porDentroDe(id)
    return planta === null || !estaLigado(ajustes, `${id}.mania`) ? [] : [{ tipo: 'aMao' as const, texto: planta.mania }]
  })

/** O estado da mistura depois das regras 1 e 2: quem age, quem só deixa a mania, e o que manda na força. */
interface NaPanela {
  agem: PlantaPorDentro[]
  torpor: PlantaPorDentro[]
  manias: string[]
  agua: boolean
  forte: boolean
  /** Sobrou de um par de opostas. */
  resto: boolean
  ajustes: AjustesDaMistura | undefined
}

const daAgua = ({ agua, ajustes }: Pick<NaPanela, 'agua' | 'ajustes'>): number => (agua ? 1 : numeroDe(ajustes, 'regra.semAgua') / 100)

/** Regras 4 e 6: quanto do número de cada planta chega ao frasco. */
function forcaDe({ agem, agua, forte, resto, ajustes }: NaPanela): number {
  const vale = (chave: string): number => numeroDe(ajustes, `regra.${chave}`) / 100
  const familias = new Set(agem.map(({ familia }) => familia)).size
  const partilha = agem.length >= 3 ? vale('tres') : agem.length === 1 ? 1 : familias === 1 ? vale('familia') : vale('duas')
  return partilha * daAgua({ agua, ajustes }) * (forte ? vale('branca') : 1) * (resto ? vale('resto') : 1)
}

/** Um turno a menos quando divide o frasco, um a mais com a Flor Branca. */
function turnosDe(base: number, { agem, torpor, forte, resto }: NaPanela): number {
  return Math.max(1, base - (agem.length > 1 ? 1 : 0) - (resto ? 1 : 0) + (forte ? 1 : 0) + (torpor.length > 1 && agem !== torpor ? 1 : 0))
}

function facesClaras(panela: NaPanela): Efeito[] {
  const { agem, forte, ajustes } = panela
  const forca = forcaDe(panela)
  const ligadas = agem.flatMap((planta): (FaceClara & { id: string })[] => (planta.clara !== null && estaLigado(ajustes, `${planta.id}.clara`) ? [{ ...planta.clara, id: planta.id }] : []))
  const soma = (recurso: 'hp' | 'sp'): number => ligadas.reduce((total, face) => (face[recurso] === undefined ? total : total + numeroDe(ajustes, `${face.id}.${recurso}`) * forca), 0)
  const cura = (recurso: 'hp' | 'sp'): Efeito[] => (soma(recurso) > 0 ? [{ tipo: 'cura', recurso, quanto: { fixo: redondo(soma(recurso)) }, emQuem: 'alvo' }] : [])
  const nomes = revezadas(ligadas.map(({ tira }) => tira ?? []))
  const limpam = ligadas.filter(({ tira }) => tira !== undefined).length
  const tira: Efeito[] = nomes.length === 0 ? [] : forte && limpam > 1 ? [{ tipo: 'tirarSelos', quais: 'negativos' }] : [{ tipo: 'tirarSelos', quais: { nomes } }]
  // A limpeza de uma planta só não tem número para a Flor Branca aumentar: ela fecha a ferida também.
  const fecha: Efeito[] = forte && limpam === 1 && soma('hp') === 0 ? [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: redondo(numeroDe(ajustes, 'regra.fecha') * daAgua(panela)) }, emQuem: 'alvo' }] : []
  return [
    ...cura('hp'), ...fecha, ...cura('sp'), ...tira,
    ...ligadas.flatMap(({ id, da }): Efeito[] => (da === undefined ? [] : [{ tipo: 'selo', nome: da.nome, duracao: turnosDe(numeroDe(ajustes, `${id}.turnos`), panela), natureza: 'buff' }])),
    ...ligadas.flatMap(({ texto }): Efeito[] => (texto === undefined ? [] : [{ tipo: 'aMao', texto: forte ? texto.forte : texto.normal }])),
  ]
}

/**
 * O que a receita do dono faz, com os números e as chaves do mestre: das faces das plantas, fica só o que ela promete. O Lírio Amarelo
 * também cura um pouco, e o Antídoto do dono não: essa cura só entra quando o mestre muda o número dela.
 */
function comoNaReceita({ mecanica }: ReceitaDaAlquimia, panela: NaPanela): Efeito[] {
  const tirados = new Set(mecanica.efeitos.flatMap((efeito) => (efeito.tipo === 'tirarSelos' && typeof efeito.quais === 'object' ? efeito.quais.nomes : [])))
  const cura = mecanica.efeitos.some(({ tipo }) => tipo === 'cura') || panela.agem.some(({ id }) => panela.ajustes?.numeros?.[`${id}.hp`] !== undefined)
  return facesClaras(panela).flatMap((efeito): Efeito[] => {
    if (efeito.tipo === 'cura') return cura ? [efeito] : []
    if (efeito.tipo !== 'tirarSelos' || typeof efeito.quais !== 'object') return [efeito]
    const nomes = efeito.quais.nomes.filter((nome) => tirados.has(nome))
    return nomes.length === 0 ? [] : [{ ...efeito, quais: { nomes } }]
  })
}

/** Cabem quatro condições num frasco: uma de cada planta por vez, na ordem delas. */
function revezadas(listas: readonly (readonly string[])[]): string[] {
  const maior = Math.max(0, ...listas.map((lista) => lista.length))
  return [...new Set(Array.from({ length: maior }, (_, i) => listas.flatMap((lista) => lista.slice(i, i + 1))).flat())].slice(0, NOMES_QUE_TIRA_MAX)
}

/** Regra 3: a condição de cada face escura, um teste só (o da primeira), e o gás quando ferveu com água. */
function mecanicaQueDerruba(panela: NaPanela, manias: readonly Efeito[]): MecanicaV2 {
  const { agem, agua, forte, ajustes } = panela
  const ligadas = agem.filter(({ id, escura }) => escura !== null && estaLigado(ajustes, `${id}.escura`))
  const condicoes = ligadas.flatMap(({ id, escura }): Efeito[] => (escura === null ? [] : [{ tipo: 'selo', nome: escura.nome, duracao: turnosDe(numeroDe(ajustes, `${id}.derruba`), panela), natureza: 'debuff' }]))
  const comTeste = ligadas.map(({ id, escura }) => ({ cd: numeroDe(ajustes, `${id}.cd`), atributo: escura?.atributo ?? 'resistencia' })).sort((a, b) => b.cd - a.cd)[0]
  const cd = comTeste === undefined ? 0 : comTeste.cd > 0 ? comTeste.cd + (forte ? CD_DO_REFORCO : 0) : forte ? CD_DO_QUE_NAO_TINHA : 0
  return {
    versao: 2, acao: 'simples', custos: [], limite: {},
    alvo: agua
      ? { quem: 'todos', forma: { tipo: 'raio', casas: numeroDe(ajustes, 'regra.gas'), centro: 'ponto' }, alcance: numeroDe(ajustes, 'regra.alcance') }
      : { quem: 'inimigos', forma: { tipo: 'um' }, alcance: numeroDe(ajustes, 'regra.alcance') },
    teste: cd === 0 ? { tipo: 'naoErra' } : { tipo: 'resistencia', alvo: { atributo: comTeste.atributo }, cd: { fixo: cd }, sePassar: 'nada' },
    efeitos: [...(condicoes.length > 0 ? condicoes : [NADA_A_VISTA]), ...manias],
  }
}

const casas = (n: number): string => (n === 1 ? '1 casa' : `${n} casas`)

/** Até onde o frasco vai, para o "Usa-se" do cartão: o que se bebe é de quem usa ou de um aliado; o gás e o óleo se jogam. */
function alcanceDoUso({ alvo }: MecanicaV2): AlcanceNoItem {
  const ate = alvo.alcance ?? 1
  if (alvo.quem === 'aliados') return { tipo: 'si' }
  return alvo.forma.tipo === 'raio' ? { tipo: 'ponto', ate, raio: alvo.forma.casas } : { tipo: 'alvo', ate }
}

const NOME_DO_ATRIBUTO = { resistencia: 'Resistência', intuicao: 'Intuição', percepcao: 'Percepção', determinacao: 'Determinação' } as const

/** A frase do frasco, sempre lida das peças, com o que é do mestre decidir e com onde vale. */
function fraseDe(mecanica: MecanicaV2): string {
  const { alvo, teste, efeitos } = mecanica
  const temEfeito = efeitos.some(({ tipo }) => tipo !== 'aMao')
  const textos = efeitos.flatMap((efeito) => (efeito.tipo === 'aMao' ? [efeito.texto] : []))
  const onde = alvo.forma.tipo === 'raio' ? [`Joga-se a até ${casas(alvo.alcance ?? 1)}: o gás pega todos a ${casas(alvo.forma.casas)} de onde cai.`] : alvo.quem === 'inimigos' ? [`Joga-se em um alvo a até ${casas(alvo.alcance ?? 1)}.`] : []
  const atributo = teste.tipo === 'resistencia' && 'atributo' in teste.alvo ? NOME_DO_ATRIBUTO[teste.alvo.atributo as keyof typeof NOME_DO_ATRIBUTO] : undefined
  const fuga = atributo !== undefined && teste.tipo === 'resistencia' && 'fixo' in teste.cd ? [`Escapa com ${atributo} ${teste.cd.fixo}.`] : []
  return [...(temEfeito ? [descreverEfeito(mecanica)] : []), ...onde, ...fuga, ...textos, ...(soNaBatalha(mecanica) ? ['Só na batalha.'] : [])].join(' ')
}

/** O "Usar" da mochila fora da batalha não põe condição nem joga em inimigo (`lib/mochila/usarItemFora.ts`). */
export const soNaBatalha = (mecanica: MecanicaV2): boolean => mecanica.alvo.quem !== 'aliados' || mecanica.efeitos.some(({ tipo }) => tipo === 'selo')

const FORMA_DA_FAMILIA = { vida: 'Poção', vigor: 'Tônico', mente: 'Tônico', limpeza: 'Antídoto', torpor: 'Óleo', reforco: 'Tônico' } as const satisfies Record<PlantaPorDentro['familia'], FormaDoFrasco>

function nomeClaro(agem: readonly PlantaPorDentro[]): string {
  const [primeira, ...outras] = agem
  if (outras.length === 0) return primeira.nome
  const [substantivo, genero] = primeira.substantivo
  return `${substantivo} ${escrito(outras.map(({ adjetivo }) => adjetivo[genero === 'm' ? 0 : 1]))}`
}

/** A mistura feita com a mão boa. A qualidade entra depois, no frasco (`frascoDaMistura`). */
export function misturar(mesa: readonly IngredienteNaMesa[], ajustes?: AjustesDaMistura): ResultadoDaMistura {
  const agua = mesa.some(({ id }) => id === AGUA)
  const postas = naOrdem(mesa.filter(({ id }) => id !== AGUA).map(({ id }) => id))
  const gestoDe = new Map(mesa.map(({ id, gesto }) => [id, gesto]))
  // Regra 1: o gesto errado só solta a mania.
  const certas = postas.filter((id) => porDentroDe(id)?.gesto === gestoDe.get(id) || !estaLigado(ajustes, 'regra.gesto'))
  if (certas.length === 0) return falhaDaMistura('gosma', mesa, ajustes)
  // Regra 2: quem tem a oposta no frasco some.
  const anuladas = estaLigado(ajustes, 'regra.opostas') ? certas.filter((id) => certas.some((outra) => saoOpostas(id, outra))) : []
  const vivas = certas.filter((id) => !anuladas.includes(id)).map(porDentroDe).filter((planta) => planta !== null)
  const forte = vivas.some(({ familia }) => familia === 'reforco')
  const semReforco = vivas.filter(({ familia }) => familia !== 'reforco')
  if (vivas.length === 0 || (semReforco.length === 0 && anuladas.length > 0)) return falhaDaMistura('fumaca', mesa, ajustes)

  const erradas = postas.filter((id) => !certas.includes(id))
  const receita = mesa.filter(({ id }) => id === AGUA || vivas.some((planta) => planta.id === id)).map((posta) => ({ ...posta }))
  const cor = corDegrau(corDosIngredientes(mesa.map(({ id }) => id)))
  const torpor = semReforco.filter(({ familia }) => familia === 'torpor')
  const vitimas = semReforco.filter(({ familia }) => familia !== 'torpor')
  const resto = anuladas.length > 0
  const sufixo = `${agua ? '' : '_crua'}${forte ? '_forte' : ''}${resto ? '_resto' : ''}`
  const comum = { cor, receita, forte: forte && semReforco.length > 0 }
  const daRegra = (id: string): string[] => [...anuladas.slice(0, 1), ...erradas, ...(id === '' ? [] : [id])]

  if (semReforco.length === 0) {
    const alcanceEmCasas = Math.max(1, Math.round(numeroDe(ajustes, 'regra.luz') * daAgua({ agua, ajustes })))
    return { ...comum, pagina: 'b', nome: 'Luz Engarrafada', tipo: 'util', forma: 'Luz engarrafada', itemId: `alq_m_luz${agua ? '' : '_crua'}`, faz: `Ilumina ${casas(alcanceEmCasas)} em volta, na mochila ou no chão. Não se bebe.`, mecanica: null, luz: { ...LUZ_ENGARRAFADA, alcanceEmCasas } }
  }

  if (torpor.length > 0) {
    const agem = vitimas.length > 0 ? vitimas : torpor
    const panela: NaPanela = { agem, torpor: agem === torpor ? agem : torpor, manias: daRegra(''), agua, forte, resto, ajustes }
    const manias = maniasDe(panela.manias, ajustes)
    const mecanica = mecanicaQueDerruba(panela, manias)
    const ids = agem.map(({ id }) => id)
    const forma: FormaDoFrasco = agua ? 'Bomba de gás' : agem[0].gesto === 'moer' ? 'Pó em saquinho' : 'Óleo'
    const jeito = { 'Bomba de gás': 'Gás', 'Pó em saquinho': 'Pó', Óleo: 'Óleo' }[forma]
    return {
      ...comum, pagina: `e:${ids.join('.')}`, nome: nomeComMarcas(`${jeito} ${escrito(agem.map(({ derruba }) => derruba))}`, forte, resto), forma, mecanica,
      tipo: manias.length > 0 ? 'estranho' : 'util', faz: fraseDe(mecanica), itemId: `alq_m_e_${ids.join('_')}${sufixo}`,
    }
  }

  const itemId = `alq_m_c_${semReforco.map(({ id }) => id).join('_')}${sufixo}`
  // As duas poções com nome do dono. Sem mudança do mestre no que é delas, saem como sempre foram, na mesma pilha da mochila.
  const doDono = resto || erradas.length > 0 || forte ? null : receitaDe([...semReforco.map(({ id }) => id), ...(agua ? [AGUA] : [])])
  if (doDono !== null) {
    const efeitos = comoNaReceita(doDono, { agem: semReforco, torpor, manias: [], agua, forte, resto, ajustes })
    const igual = JSON.stringify(efeitos) === JSON.stringify(doDono.mecanica.efeitos)
    const mecanica = igual ? doDono.mecanica : { ...doDono.mecanica, efeitos: efeitos.length > 0 ? efeitos : [NADA_A_VISTA] }
    return { ...comum, pagina: paginaClara(semReforco), nome: doDono.nome, tipo: 'util', forma: doDono.forma, itemId: igual ? doDono.itemId : itemId, faz: fraseDe(mecanica), mecanica }
  }

  const [primeira] = semReforco
  // Regra 5: a mania é da primeira que fica de frente para quem deu o nome (ou para outra do trio).
  const deFrente = estaLigado(ajustes, 'regra.estranham') ? semReforco.find((planta, i) => semReforco.slice(0, i).some((outra) => seEstranham(planta.familia, outra.familia))) : undefined
  const panela: NaPanela = { agem: semReforco, torpor, manias: daRegra(deFrente?.id ?? ''), agua, forte, resto, ajustes }
  const manias = maniasDe(panela.manias, ajustes)
  const efeitos = facesClaras(panela)
  const soNumero = efeitos.some(({ tipo }) => tipo === 'cura') && !efeitos.some(({ tipo }) => tipo === 'tirarSelos')
  const mecanica: MecanicaV2 = {
    // Sem água o número diminui; a limpeza, que não tem número, demora: a pasta custa a descer.
    versao: 2, acao: agua || soNumero ? 'simples' : 'completa', ...EM_QUEM_BEBE,
    efeitos: [...(efeitos.length > 0 ? efeitos : [NADA_A_VISTA]), ...manias],
  }
  return {
    ...comum, pagina: paginaClara(semReforco), nome: nomeComMarcas(nomeClaro(semReforco), forte, resto), tipo: manias.length > 0 ? 'estranho' : 'util', forma: FORMA_DA_FAMILIA[primeira.familia],
    itemId, faz: fraseDe(mecanica), mecanica,
  }
}

const paginaClara = (agem: readonly PlantaPorDentro[]): string => `c:${agem.map(({ id }) => id).join('.')}`
const nomeComMarcas = (nome: string, forte: boolean, resto: boolean): string => `${nome}${forte ? ' (forte)' : ''}${resto ? ' com fumaça' : ''}`

const nomeDaFraca = (nome: string): string => RECEITAS.find((receita) => receita.nome === nome)?.nomeDaFraca ?? `${nome} fraca`

/** FNV-1a de 32 bits, em hexadecimal: o mesmo frasco dá sempre a mesma digital, em qualquer máquina. */
function digitalDe(frasco: Omit<ItemDoCatalogo, 'id'>): string {
  const { imagem: _imagem, ...conteudo } = frasco
  let digital = 0x811c9dc5
  for (const letra of JSON.stringify(conteudo)) digital = Math.imul(digital ^ (letra.codePointAt(0) ?? 0), 0x01000193)
  return (digital >>> 0).toString(16).padStart(8, '0')
}

/**
 * O frasco como item do Acervo. `fraca` = a mão falhou: metade do número. O id leva a digital de tudo o que muda para quem usa (nome,
 * efeito, números, alcance, qualidade): na mochila só empilha o que é igual de verdade, e o frasco já feito guarda os números dele
 * quando o mestre muda a regra.
 */
export function frascoDaMistura(resultado: ResultadoDaMistura, qualidade: Exclude<QualidadeDoFrasco, 'borra'>, imagem: string | null): ItemDoCatalogo {
  const { mecanica, luz } = resultado
  const fraca = qualidade === 'fraca' && mecanica !== null && resultado.tipo !== 'ruim'
  const daMao = mecanica === null ? null : fraca ? enfraquecer(mecanica) : mecanica
  const pecas = daMao === null ? undefined : pecasGuardadas(daMao)
  const comId = (frasco: Omit<ItemDoCatalogo, 'id'>): ItemDoCatalogo => ({ ...frasco, id: `${resultado.itemId}${fraca ? '_fraca' : ''}_${digitalDe(frasco)}` })
  const base = { imagem, categoria: CATEGORIA_DA_ALQUIMIA, preco: null, empilhavel: true, nome: fraca ? nomeDaFraca(resultado.nome) : resultado.nome, descricao: fazDoFrasco(resultado, qualidade) } as const
  if (daMao === null || pecas === undefined) return comId({ ...base, tipo: 'outros', ...(luz === undefined ? {} : { luz }) })
  return comId({
    ...base, tipo: 'consumivel', uso: { acao: daMao.acao === 'completa' ? 'Ação Completa' : 'Ação Simples', alcance: alcanceDoUso(daMao), onde: { batalha: true, fora: !soNaBatalha(daMao) } },
    efeito: { mecanica: pecas, gasta: 'um', onde: soNaBatalha(daMao) ? 'soNaBatalha' : 'sempre' }, aoUsar: pecas,
  })
}

/** O que está escrito no frasco: o número da mão que o fez. */
export function fazDoFrasco(resultado: ResultadoDaMistura, qualidade: Exclude<QualidadeDoFrasco, 'borra'>): string {
  const { mecanica, tipo } = resultado
  return qualidade !== 'fraca' || mecanica === null || tipo === 'ruim' ? resultado.faz : fraseDe(enfraquecer(mecanica))
}

/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: as FRASES (fatia d1, 19/12/2026; plano
 * `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §4). O mestre nunca lê tipo, id nem valor técnico: lê
 * "Ao puxar: fechar a Grande Comporta. Puxar de novo: abre." Aqui moram:
 * - `partesDoEfeito` e `fraseDoEfeito`: um efeito vira verbo + o resto ("fechar" + "a Grande Comporta");
 * - `fraseDaLista`: a lista inteira, a ida e o que o "puxar de novo" faz;
 * - `propostasDoAlvo`: o que uma coisa clicada no mapa pode fazer, a mais provável primeiro, pelo estado de agora;
 * - `verboSeguinte`: o verbo que o botão da linha põe no lugar (Fechar ↔ Abrir), com 1 clique.
 * Pura: o nome de cada alvo chega pronto (`NomeNaFrase`, de `nomes.ts`); sem React, Pixi, rede nem store.
 */
import type { AutomacaoDoAcionavel, DeNovoDaLista, EfeitoDaAutomacao } from '../../types/map'
import type { VerbosNaFrase } from '../abreEFecha/textos'
import { CADA_S_DA_ESTEIRA, RODADAS_DA_ESTEIRA, SEGUNDOS_DO_RELOGIO, SONS_DO_PINO, VERBOS_DA_COMPORTA, VERBOS_DA_ENCHENTE, VERBOS_DA_LUZ, VERBOS_DA_PASSAGEM, VERBOS_DA_PORTA, VERBOS_DO_GAS, VERBOS_DO_NIVEL, VERBOS_DO_PERIGO, VERBOS_DO_RALO, VERBOS_DO_VULCAO, VERBOS_DO_RELOGIO } from './limites'
import { comoVolta } from './plano'

/** Como a frase diz uma coisa: o artigo e o nome ("a" + "Grande Comporta", "o" + "Canal do coletor"). */
export interface NomeNaFrase {
  artigo: 'o' | 'a'
  nome: string
  /** O nome humano do valor, quando ele não se lê sozinho (a versão "Aberta" no lugar do id `aberta`). */
  valor?: string
  /** Os verbos da peça que não "abre" nem "fecha": a ponte se baixa, a cancela se ergue (`regras/abreEFecha/textos.ts`). */
  verbos?: VerbosNaFrase
}

/** O gesto de quem aciona, que abre a frase: "Ao puxar", "Ao girar", "Ao acionar", "Ao pisar". */
export type GestoDoAcionavel = 'puxar' | 'girar' | 'acionar' | 'pisar'

/** O efeito em duas partes: o verbo (que vira o botão que alterna) e o resto da frase. */
export interface PartesDaFrase {
  verbo: string
  resto: string
}

/** O alvo que o mestre apontou no mapa, com o estado de agora (o que decide a frase mais provável). */
export type AlvoDoClique =
  | { tipo: 'comporta'; id: string; fechada: boolean }
  | { tipo: 'porta'; id: string; aberta: boolean; trancada: boolean }
  | { tipo: 'agua'; id: string; alta: boolean; enche: boolean }
  | { tipo: 'luz'; id: string; apagada: boolean }
  | { tipo: 'sala'; id: string; perigo: 'vapor' | 'fumaca' | null; esteira: boolean }
  | { tipo: 'gas'; id: string }
  | { tipo: 'ralo'; id: string; sugando: boolean }
  | { tipo: 'passagem'; id: string; fechada: boolean }
  | { tipo: 'vulcao'; id: string }

/** O nome de quem sumiu do mapa: a frase continua legível e sem id. */
const SUMIDO: Readonly<Record<EfeitoDaAutomacao['tipo'], NomeNaFrase>> = {
  estado: { artigo: 'o', nome: 'estado que sumiu' },
  nivel: { artigo: 'a', nome: 'água que sumiu' },
  enchente: { artigo: 'a', nome: 'água que sumiu' },
  comporta: { artigo: 'a', nome: 'comporta que sumiu' },
  porta: { artigo: 'a', nome: 'porta que sumiu' },
  luz: { artigo: 'a', nome: 'luz que sumiu' },
  perigo: { artigo: 'a', nome: 'sala que sumiu' },
  gas: { artigo: 'o', nome: 'gás que sumiu' },
  esteira: { artigo: 'a', nome: 'sala que sumiu' },
  relogio: { artigo: 'o', nome: 'relógio que sumiu' },
  avisar: { artigo: 'a', nome: 'sala que sumiu' },
  versao: { artigo: 'o', nome: 'objeto que sumiu' },
  ralo: { artigo: 'o', nome: 'ralo que sumiu' },
  vulcao: { artigo: 'o', nome: 'vulcão que sumiu' },
  passagem: { artigo: 'a', nome: 'grade que sumiu' },
  revelar: { artigo: 'a', nome: 'área que sumiu' },
  mostrar: { artigo: 'o', nome: 'pino' },
  som: { artigo: 'o', nome: 'pino' },
  darItem: { artigo: 'o', nome: 'pino' },
  guardar: { artigo: 'o', nome: 'pino' },
  aparecer: { artigo: 'o', nome: 'pino' },
  batalha: { artigo: 'o', nome: 'pino' },
  avisarMestre: { artigo: 'o', nome: 'pino' },
  levar: { artigo: 'o', nome: 'pino' },
}

const com = (n: NomeNaFrase): string => `${n.artigo} ${n.nome}`
const de = (n: NomeNaFrase): string => `${n.artigo === 'a' ? 'da' : 'do'} ${n.nome}`
const em = (n: NomeNaFrase): string => `${n.artigo === 'a' ? 'na' : 'no'} ${n.nome}`
const para = (n: NomeNaFrase): string => `${n.artigo === 'a' ? 'à' : 'ao'} ${n.nome}`
const NOME_DO_PERIGO = { vapor: 'vapor', fumaca: 'fumaça' } as const
const O_PERIGO = { vapor: 'o vapor', fumaca: 'a fumaça' } as const

/** "1 min", "30 s", "1 min 30 s": o tempo como o relógio da mesa o diz. */
export function tempoNaFrase(segundos: number): string {
  const s = Math.abs(Math.round(segundos))
  if (s < 60) return `${s} s`
  const minutos = Math.floor(s / 60)
  return s % 60 === 0 ? `${minutos} min` : `${minutos} min ${s % 60} s`
}

/** O efeito em verbo + resto, no infinitivo e em minúscula ("fechar" + "a Grande Comporta"). `nome` nulo = o alvo sumiu. */
export function partesDoEfeito(efeito: EfeitoDaAutomacao, nome: NomeNaFrase | null): PartesDaFrase {
  const n = nome ?? SUMIDO[efeito.tipo]
  switch (efeito.tipo) {
    case 'passagem':
      return { verbo: n.verbos?.[efeito.valor] ?? efeito.valor, resto: com(n) }
    case 'comporta':
    case 'porta':
    case 'luz':
    case 'gas':
      return { verbo: efeito.valor, resto: com(n) }
    case 'nivel':
      if (efeito.valor === 'inverter') return { verbo: 'trocar', resto: `o nível ${de(n)}` }
      return { verbo: efeito.valor === 'baixa' ? 'baixar' : 'subir', resto: com(n) }
    case 'enchente':
      if (efeito.valor === 'pausar') return { verbo: 'pausar', resto: `a cheia ${de(n)}` }
      if (efeito.valor === 'esvaziar') return { verbo: 'esvaziar', resto: com(n) }
      return { verbo: 'encher', resto: efeito.ate === undefined || efeito.ate >= 100 ? com(n) : `${com(n)} até ${efeito.ate}%` }
    case 'perigo':
      return efeito.valor === 'por' ? { verbo: 'pôr', resto: `${NOME_DO_PERIGO[efeito.perigo]} ${em(n)}` } : { verbo: 'tirar', resto: `${O_PERIGO[efeito.perigo]} ${de(n)}` }
    case 'esteira':
      return { verbo: 'avançar', resto: efeito.rodadas > 1 ? `a esteira ${de(n)} ${efeito.rodadas} vezes, uma a cada ${efeito.cadaS} s` : `a esteira ${de(n)}` }
    case 'relogio': {
      if (efeito.valor === 'comecar') return { verbo: 'começar', resto: com(n) }
      if (efeito.valor === 'pausar') return { verbo: 'pausar', resto: com(n) }
      const segundos = efeito.segundos ?? 0
      return segundos < 0 ? { verbo: 'tirar', resto: `${tempoNaFrase(segundos)} ${de(n)}` } : { verbo: 'somar', resto: `${tempoNaFrase(segundos)} ${para(n)}` }
    }
    case 'estado':
      return { verbo: 'pôr', resto: `${n.nome} em ${n.valor ?? efeito.valor}` }
    case 'avisar':
      return { verbo: 'avisar', resto: quemEOQueAvisa(efeito, n, '') }
    case 'versao':
      return { verbo: 'trocar', resto: `${com(n)} para ${n.valor ?? efeito.valor}` }
    case 'ralo':
      // "sugar o gás com o ralo de masmorra", "parar o ralo de masmorra": o verbo é o botão que alterna.
      return efeito.valor === 'sugar' ? { verbo: 'sugar', resto: `o gás com ${com(n)}` } : { verbo: 'parar', resto: com(n) }
    case 'vulcao':
      return efeito.valor === 'soltar' ? { verbo: 'soltar', resto: `uma erupção ${de(n)}` } : { verbo: 'adormecer', resto: com(n) }
    // Os do pino (`regras/pinos/frases.ts` os diz com mais detalhe na ficha dele).
    case 'mostrar':
      return { verbo: efeito.valor === 'partes' ? 'contar' : 'mostrar', resto: { cartao: 'o cartão', partes: 'o texto por partes', foto: 'a foto na tela toda' }[efeito.valor] }
    case 'som':
      return { verbo: 'tocar', resto: SONS_DO_PINO[efeito.valor] ?? 'um som' }
    case 'darItem':
      return { verbo: 'dar', resto: efeito.valor.trim() === '' ? 'um item' : `“${efeito.valor.trim()}”` }
    case 'guardar':
      return { verbo: 'guardar', resto: 'no diário' }
    case 'aparecer':
      return { verbo: 'fazer', resto: 'este pino aparecer' }
    case 'batalha':
      return { verbo: 'começar', resto: 'uma batalha' }
    case 'avisarMestre':
      return { verbo: 'avisar', resto: 'só a mim' }
    case 'revelar':
      return { verbo: 'revelar', resto: com(n) }
    case 'levar':
      return { verbo: 'levar', resto: 'para outra cena' }
  }
}

/** "quem tocou: “Range.”". O atraso entra antes da fala ("quem tocou depois de 5 s: “Range.”"), que fecha a frase. */
function quemEOQueAvisa(efeito: Extract<EfeitoDaAutomacao, { tipo: 'avisar' }>, n: NomeNaFrase, atraso: string): string {
  const fala = efeito.frase.trim() === '' ? '(sem frase)' : `“${efeito.frase.trim()}”`
  return `${efeito.valor === 'quemTocou' ? 'quem tocou' : com(n)}${atraso}: ${fala}`
}

/** "fechar a Grande Comporta". */
export function fraseDoEfeito(efeito: EfeitoDaAutomacao, nome: NomeNaFrase | null): string {
  const { verbo, resto } = partesDoEfeito(efeito, nome)
  return `${verbo} ${resto}`
}

/** O efeito na frase da lista, com o atraso quando tem: "baixar o Canal do coletor depois de 5 s". */
function efeitoNaLista(efeito: EfeitoDaAutomacao, nome: NomeNaFrase | null): string {
  const atraso = (efeito.atrasoS ?? 0) > 0 ? ` depois de ${tempoNaFrase(efeito.atrasoS ?? 0)}` : ''
  if (atraso === '') return fraseDoEfeito(efeito, nome)
  if (efeito.tipo === 'avisar') return `avisar ${quemEOQueAvisa(efeito, nome ?? SUMIDO.avisar, atraso)}`
  return `${fraseDoEfeito(efeito, nome)}${atraso}`
}

/** O ponto final, menos quando a frase já fecha numa fala com ponto ("…: “A roda range.”"): nunca ".”.". */
export function comPontoFinal(texto: string): string {
  return /[.!?…][”"»']?$/.test(texto) ? texto : `${texto}.`
}

/** A primeira letra em maiúscula (o item do menu: "Fechar a Grande Comporta"). */
export function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** "a, b e c". */
export function juntarNaFrase(partes: readonly string[]): string {
  if (partes.length <= 1) return partes[0] ?? ''
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`
}

/** O que a volta faz com o efeito, curto e na 3ª pessoa ("abre", "volta a contar"); `null` = não volta. */
export function verboDaVolta(efeito: EfeitoDaAutomacao, nome: NomeNaFrase | null): string | null {
  if (comoVolta(efeito) === null || efeito.umaVezSo === true) return null
  switch (efeito.tipo) {
    case 'passagem':
      return efeito.valor === 'fechar' ? (nome?.verbos?.abre ?? 'abre') : (nome?.verbos?.fecha ?? 'fecha')
    case 'comporta':
      return efeito.valor === 'fechar' ? 'abre' : 'fecha'
    case 'porta':
      return { abrir: 'fecha', fechar: 'abre', trancar: 'destranca', destrancar: 'tranca' }[efeito.valor]
    case 'nivel':
      return { baixa: 'sobe', alta: 'baixa', inverter: 'volta ao nível de antes' }[efeito.valor]
    case 'enchente':
      return efeito.valor === 'comecar' ? 'para de encher' : 'volta a encher'
    case 'luz':
      return efeito.valor === 'acender' ? 'apaga' : 'acende'
    case 'perigo':
      return efeito.valor === 'por' ? `tira ${O_PERIGO[efeito.perigo]}` : `volta ${O_PERIGO[efeito.perigo]}`
    case 'gas':
      return efeito.valor === 'ligar' ? 'desliga' : 'liga'
    case 'relogio':
      if (efeito.valor === 'pausar') return 'volta a contar'
      if (efeito.valor === 'comecar') return 'pausa'
      return (efeito.segundos ?? 0) < 0 ? 'devolve o tempo' : 'desconta o tempo'
    case 'estado':
      return 'volta ao que era'
    case 'versao':
      return 'volta à versão de antes'
    case 'ralo':
      return efeito.valor === 'sugar' ? 'para de sugar' : 'volta a sugar'
    case 'vulcao':
      return 'volta a ser como estava'
    case 'revelar':
      return 'esconde de novo'
    default:
      return null
  }
}

type NomeDe = (efeito: EfeitoDaAutomacao) => NomeNaFrase | null

const verbosDaVolta = (ligados: readonly EfeitoDaAutomacao[], nomeDe: NomeDe): string[] => [...new Set(ligados.flatMap((efeito) => verboDaVolta(efeito, nomeDe(efeito)) ?? []))]

function fraseDoDeNovo(deNovo: DeNovoDaLista, verbos: readonly string[]): string {
  if (deNovo === 'nada') return 'nada'
  if (deNovo === 'repete') return 'faz tudo de novo'
  // Sem nada que volte, puxar de novo refaz a ida (`planoDoToque`).
  return verbos.length === 0 ? 'faz tudo de novo' : juntarNaFrase(verbos)
}

/**
 * A FRASE DA LISTA, como a ficha a mostra: "Ao puxar: fechar a Grande Comporta. Puxar de novo: abre." Só os efeitos
 * ligados entram; `nomeDe` dá o nome de cada alvo (nulo = sumiu). `enquanto` = a placa que volta quando o peso sai: "Quando o peso sai: fecha."
 */
export function fraseDaLista(automacao: AutomacaoDoAcionavel | undefined, nomeDe: NomeDe, gesto: GestoDoAcionavel = 'puxar', enquanto = false): string {
  const efeitos = automacao?.efeitos ?? []
  const ligados = efeitos.filter((efeito) => efeito.ligado)
  if (efeitos.length === 0) return `Ao ${gesto}: nada ainda.`
  if (ligados.length === 0) return `Ao ${gesto}: nada (os eventos estão desligados).`
  const ida = juntarNaFrase(ligados.map((efeito) => efeitoNaLista(efeito, nomeDe(efeito))))
  const volta = verbosDaVolta(ligados, nomeDe)
  if (enquanto) return `Ao ${gesto}: ${comPontoFinal(ida)} Quando o peso sai: ${comPontoFinal(juntarNaFrase(volta) || 'nada muda')}`
  return `Ao ${gesto}: ${comPontoFinal(ida)} ${comMaiuscula(gesto)} de novo: ${comPontoFinal(fraseDoDeNovo(automacao?.deNovo ?? 'volta', volta))}`
}

const base = (id: string) => ({ ligado: true, alvo: id }) as const

/**
 * O QUE O ALVO CLICADO PODE FAZER, a mais provável primeiro (plano §4, passo 4): a comporta aberta oferece fechar, a
 * água Alta oferece baixar, a luz apagada oferece acender. Os números vêm com o padrão da faixa (`limites.ts`).
 */
export function propostasDoAlvo(alvo: AlvoDoClique): EfeitoDaAutomacao[] {
  const b = base(alvo.id)
  switch (alvo.tipo) {
    case 'comporta':
      return (alvo.fechada ? (['abrir', 'fechar'] as const) : (['fechar', 'abrir'] as const)).map((valor) => ({ ...b, tipo: 'comporta', valor }))
    case 'porta': {
      const ordem = alvo.trancada ? (['destrancar', 'abrir'] as const) : alvo.aberta ? (['fechar', 'trancar'] as const) : (['abrir', 'trancar'] as const)
      return ordem.map((valor) => ({ ...b, tipo: 'porta', valor }))
    }
    case 'agua': {
      const niveis = (alvo.alta ? (['baixa', 'alta'] as const) : (['alta', 'baixa'] as const)).map((valor): EfeitoDaAutomacao => ({ ...b, tipo: 'nivel', valor }))
      const cheia = alvo.enche ? VERBOS_DA_ENCHENTE.map((valor): EfeitoDaAutomacao => ({ ...b, tipo: 'enchente', valor })) : []
      return [...niveis, ...cheia]
    }
    case 'luz':
      return (alvo.apagada ? (['acender', 'apagar'] as const) : (['apagar', 'acender'] as const)).map((valor) => ({ ...b, tipo: 'luz', valor }))
    case 'sala': {
      const perigos: EfeitoDaAutomacao[] =
        alvo.perigo === null
          ? [
              { ...b, tipo: 'perigo', valor: 'por', perigo: 'vapor' },
              { ...b, tipo: 'perigo', valor: 'por', perigo: 'fumaca' },
            ]
          : [
              { ...b, tipo: 'perigo', valor: 'tirar', perigo: alvo.perigo },
              { ...b, tipo: 'perigo', valor: 'por', perigo: alvo.perigo === 'vapor' ? 'fumaca' : 'vapor' },
            ]
      const esteira: EfeitoDaAutomacao[] = alvo.esteira ? [{ ...b, tipo: 'esteira', valor: 'avancar', rodadas: RODADAS_DA_ESTEIRA.padrao, cadaS: CADA_S_DA_ESTEIRA.padrao }] : []
      return [...perigos, ...esteira]
    }
    case 'gas':
      return (['desligar', 'ligar'] as const).map((valor) => ({ ...b, tipo: 'gas', valor }))
    case 'ralo':
      // Como a comporta: o que muda o estado de agora vem primeiro (o ralo que já suga oferece Parar).
      return (alvo.sugando ? (['parar', 'sugar'] as const) : (['sugar', 'parar'] as const)).map((valor) => ({ ...b, tipo: 'ralo', valor }))
    case 'vulcao':
      // Mesmo acordado, soltar é o que mais se pede: ele estoura na hora.
      return (['soltar', 'adormecer'] as const).map((valor) => ({ ...b, tipo: 'vulcao', valor }))
    case 'passagem':
      return (alvo.fechada ? (['abrir', 'fechar'] as const) : (['fechar', 'abrir'] as const)).map((valor) => ({ ...b, tipo: 'passagem', valor }))
  }
}

function proximo<T>(lista: readonly T[], atual: T): T {
  const i = lista.indexOf(atual)
  return lista[(i + 1) % lista.length] ?? atual
}

/**
 * O VERBO QUE ALTERNA (plano §4, "Mudar com 1 clique"): Fechar ↔ Abrir, Baixar ↔ Subir, Pôr ↔ Tirar. Devolve o efeito
 * com o próximo verbo, ou `null` quando o tipo não tem verbo que troque (estado, aviso, esteira, versão).
 */
export function verboSeguinte(efeito: EfeitoDaAutomacao): EfeitoDaAutomacao | null {
  switch (efeito.tipo) {
    case 'comporta':
      return { ...efeito, valor: proximo(VERBOS_DA_COMPORTA, efeito.valor) }
    case 'porta':
      return { ...efeito, valor: proximo(VERBOS_DA_PORTA, efeito.valor) }
    case 'nivel':
      return { ...efeito, valor: proximo(VERBOS_DO_NIVEL, efeito.valor) }
    case 'enchente':
      return { ...efeito, valor: proximo(VERBOS_DA_ENCHENTE, efeito.valor) }
    case 'luz':
      return { ...efeito, valor: proximo(VERBOS_DA_LUZ, efeito.valor) }
    case 'perigo':
      return { ...efeito, valor: proximo(VERBOS_DO_PERIGO, efeito.valor) }
    case 'gas':
      return { ...efeito, valor: proximo(VERBOS_DO_GAS, efeito.valor) }
    case 'ralo':
      return { ...efeito, valor: proximo(VERBOS_DO_RALO, efeito.valor) }
    case 'vulcao':
      return { ...efeito, valor: proximo(VERBOS_DO_VULCAO, efeito.valor) }
    case 'passagem':
      return { ...efeito, valor: proximo(VERBOS_DA_PASSAGEM, efeito.valor) }
    case 'relogio': {
      const valor = proximo(VERBOS_DO_RELOGIO, efeito.valor)
      // O somar que nasce do botão leva o tempo padrão (1 min), nunca "somar 0 s".
      return valor === 'somar' && efeito.segundos === undefined ? { ...efeito, valor, segundos: SEGUNDOS_DO_RELOGIO.padrao } : { ...efeito, valor }
    }
    default:
      return null
  }
}

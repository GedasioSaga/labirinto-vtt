/**
 * Os GESTOS do jogador-leitor (plano 10 do esgoto, seção 7): a sintaxe de texto que o agente-jogador digita e o
 * cabeçalho COMO JOGAR. Função pura; o arreio (`arreio.ts`) é quem leva cada gesto ao mestre pelas regras do app.
 * Nada aqui sabe do mapa: os alvos são os apelidos que a própria vista dá (p1 porta, n1 pino, o1 objeto, m1 mochila).
 */

export type Direcao = 'norte' | 'sul' | 'leste' | 'oeste' | 'nordeste' | 'noroeste' | 'sudeste' | 'sudoeste'

/** Quanto cada direção anda, em casas (x para leste, y para o sul, como no mapa). */
export const PASSO_DA_DIRECAO: Record<Direcao, readonly [number, number]> = {
  norte: [0, -1],
  sul: [0, 1],
  leste: [1, 0],
  oeste: [-1, 0],
  nordeste: [1, -1],
  noroeste: [-1, -1],
  sudeste: [1, 1],
  sudoeste: [-1, 1],
}

export type Gesto =
  | { tipo: 'olhar' }
  | { tipo: 'mochila' }
  | { tipo: 'ajuda' }
  | { tipo: 'fim' }
  | { tipo: 'andar'; direcao: Direcao; casas: number }
  | { tipo: 'andarAte'; alvo: string }
  | { tipo: 'abrir'; alvo: string }
  | { tipo: 'usarChave'; alvo: string }
  | { tipo: 'forcar'; alvo: string }
  | { tipo: 'ler'; alvo: string }
  | { tipo: 'pegar'; alvo: string }
  | { tipo: 'puxar'; alvo: string }
  | { tipo: 'girar'; alvo: string }
  | { tipo: 'examinar'; alvo: string }
  | { tipo: 'encaixar'; peca: string; encaixe: number }
  | { tipo: 'tirar'; encaixe: number }
  | { tipo: 'girarAnel'; anel: number; passo: 1 | -1 }
  | { tipo: 'apertar'; botao: number }
  | { tipo: 'digitar'; numeros: number[] }
  | { tipo: 'tentar' }
  | { tipo: 'sair' }
  | { tipo: 'invalido'; texto: string }

/** O maior trecho de um "andar" só: passa disso, o agente divide (a régua do plano conta casa a casa). */
export const CASAS_POR_GESTO = 40

const APELIDO = /^[pnom]\d{1,4}$/
const DIRECOES = new Set<string>(Object.keys(PASSO_DA_DIRECAO))
const ehDirecao = (texto: string): texto is Direcao => DIRECOES.has(texto)

/** Inteiro positivo de até `teto`, ou null. */
function inteiro(texto: string | undefined, teto: number): number | null {
  if (texto === undefined || !/^\d{1,4}$/.test(texto)) return null
  const n = Number(texto)
  return n >= 1 && n <= teto ? n : null
}

/** Sem acento e minúsculo: "Até", "ate" e "ATÉ" valem igual. */
const simples = (texto: string): string => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Um alvo por apelido: o verbo e o apelido (p1, n2, o3). */
const COM_ALVO: Record<string, 'abrir' | 'ler' | 'pegar' | 'puxar' | 'girar' | 'examinar' | 'forcar'> = {
  abrir: 'abrir',
  fechar: 'abrir',
  ler: 'ler',
  pegar: 'pegar',
  puxar: 'puxar',
  girar: 'girar',
  tocar: 'girar',
  examinar: 'examinar',
  forcar: 'forcar',
}

export function lerGesto(bruto: string): Gesto {
  const texto = bruto.trim().replace(/\s+/g, ' ')
  const p = simples(texto).split(' ')
  const invalido: Gesto = { tipo: 'invalido', texto }
  const [verbo, a, b, c] = p
  if (p.length === 1 && (verbo === 'olhar' || verbo === 'mochila' || verbo === 'ajuda' || verbo === 'fim' || verbo === 'tentar' || verbo === 'sair')) return { tipo: verbo }
  if (verbo === 'andar' && a === 'ate' && b !== undefined && APELIDO.test(b) && p.length === 3) return { tipo: 'andarAte', alvo: b }
  if (verbo === 'andar' && a !== undefined && ehDirecao(a) && p.length <= 3) {
    const casas = b === undefined ? 1 : inteiro(b, CASAS_POR_GESTO)
    return casas === null ? invalido : { tipo: 'andar', direcao: a, casas }
  }
  if (verbo === 'usar' && a === 'chave' && b !== undefined && APELIDO.test(b) && p.length === 3) return { tipo: 'usarChave', alvo: b }
  if (verbo === 'girar' && a === 'anel' && p.length >= 3 && p.length <= 4) {
    const anel = inteiro(b, 12)
    if (anel === null || (c !== undefined && c !== '+' && c !== '-')) return invalido
    return { tipo: 'girarAnel', anel, passo: c === '-' ? -1 : 1 }
  }
  if (verbo === 'encaixar' && a !== undefined && /^m\d{1,3}$/.test(a) && b === 'em' && p.length === 4) {
    const encaixe = inteiro(c, 60)
    return encaixe === null ? invalido : { tipo: 'encaixar', peca: a, encaixe }
  }
  if (verbo === 'tirar' && p.length === 2) {
    const encaixe = inteiro(a, 60)
    return encaixe === null ? invalido : { tipo: 'tirar', encaixe }
  }
  if (verbo === 'apertar' && p.length === 2) {
    const botao = inteiro(a, 60)
    return botao === null ? invalido : { tipo: 'apertar', botao }
  }
  if (verbo === 'digitar' && p.length >= 2 && p.length <= 9 && p.slice(1).every((n) => /^\d$/.test(n))) return { tipo: 'digitar', numeros: p.slice(1).map(Number) }
  const comAlvo = COM_ALVO[verbo]
  if (comAlvo !== undefined && a !== undefined && APELIDO.test(a) && p.length === 2) return { tipo: comAlvo, alvo: a }
  return invalido
}

/** O cabeçalho que o agente-jogador lê primeiro: os gestos e a sintaxe. Nada do mapa, nada da solução. */
export const COMO_JOGAR = [
  'COMO JOGAR (um gesto por vez; a resposta mostra só o que a sua ficha recebe do mestre)',
  '  Apelidos: p1, p2... portas; n1, n2... pinos (placas, alavancas, escadas, selos); o1, o2... objetos; m1, m2... a sua mochila.',
  '  olhar                     mostra de novo o que você vê',
  '  mochila                   lista o que você carrega',
  '  andar <direção> [N]       norte, sul, leste, oeste, nordeste, noroeste, sudeste, sudoeste; N casas (1 a 40), para onde não der',
  '  andar até <apelido>       anda até encostar no que você vê (o caminho passa só por onde você já viu)',
  '  abrir <porta>             abre (ou fecha) a porta; "fechar <porta>" é o mesmo toque',
  '  usar chave <porta>        usa a chave da mochila na porta trancada',
  '  forçar <porta>            pede ao mestre para forçar a porta (o mestre decide)',
  '  ler <pino>                lê a placa ou o rótulo e anota no caderno',
  '  pegar <pino|objeto>       pega o item',
  '  puxar <pino>              puxa a alavanca ou a válvula do pino',
  '  girar <objeto>            gira ou aciona o objeto (válvula, manivela, roda); "tocar <objeto>" é o mesmo',
  '  examinar <pino>           abre o puzzle do selo; enquanto aberto valem os gestos abaixo',
  '  encaixar <mN> em <n>      põe a peça da mochila no encaixe n',
  '  tirar <n>                 tira a peça do encaixe n',
  '  girar anel <n> [+|-]      gira o anel n (+ horário, - anti-horário)',
  '  apertar <n>               aperta o botão ou a alavanca n do painel',
  '  digitar <a> <b> ...       põe os números nas rodas e confere',
  '  tentar                    confere a combinação de agora',
  '  sair                      fecha o puzzle',
  '  fim                       termina a sessão',
].join('\n')

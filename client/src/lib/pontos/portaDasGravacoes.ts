/**
 * A PORTA DAS GRAVAÇÕES DA CAMPANHA (0.6.40, "Voltar no tempo"). Muita coisa grava
 * sozinha: a batalha e as tentativas (1 s depois), os sons e as regras do campo
 * (400 ms), a cópia de recuperação (10 s), as fichas. Entre o "guardado antes de
 * voltar" e o reinício nenhuma delas pode mudar o disco, porque a mudança ficaria
 * fora do guardado.
 *
 * Em vez de parar cada uma, e de religar cada uma se a volta for cancelada, todas
 * passam por aqui. Com a porta fechada a gravação ESPERA, sem falhar e sem aviso:
 * ou o app reinicia, ou a porta abre e ela acontece.
 *
 * Quem grava a campanha por fora de `writeTextFileSafely` chama `gravarPelaPorta`.
 * Sem imports: entra em qualquer janela. A porta é de cada janela, e só a principal
 * a fecha (a do Prelúdio grava o dela antes, em `preludioDeixaFechar`).
 */

/** Maior que qualquer espera de quem grava a campanha sozinho: o que estava a caminho chega ao disco antes de a porta fechar. */
const CALMA_MS = 1200
/** Passou disto e ainda há gravação no meio: o disco travou, e não dá para garantir o guardado. */
const ESPERA_MAXIMA_MS = 15_000

let noMeio = 0
let comecadas = 0
/** As que chegaram com a porta fechada e ainda esperam. */
let esperando = 0
/** `null` = aberta. Fechada, é a promessa que resolve quando abrir. */
let fechada: Promise<void> | null = null

export interface OpcoesDaGravacao {
  /** É da sessão aberta, não da campanha (a cópia de recuperação): espera como as outras, mas não conta como mudança. */
  daSessao?: boolean
}

/** Aberta, `gravar` começa na hora, sem passar a vez: quem chama não percebe a porta. */
export async function gravarPelaPorta<T>(gravar: () => Promise<T>, { daSessao = false }: OpcoesDaGravacao = {}): Promise<T> {
  while (fechada !== null) {
    const conta = daSessao ? 0 : 1
    esperando += conta
    await fechada
    esperando -= conta
  }
  comecadas += 1
  noMeio += 1
  try {
    return await gravar()
  } finally {
    noMeio -= 1
  }
}

/** Alguém quis gravar com a porta fechada: reiniciar agora perderia essa mudança. */
export function haGravacaoEsperando(): boolean {
  return esperando > 0
}

function dormir(ms: number): Promise<void> {
  return new Promise((acordar) => setTimeout(acordar, ms))
}

/**
 * Espera a calma (nenhuma gravação no meio, e nenhuma nova por `CALMA_MS`) e fecha.
 * Devolve quem abre. Lança, com a porta aberta, se a calma não vem.
 */
export async function fecharAsGravacoes(): Promise<() => void> {
  const prazo = Date.now() + ESPERA_MAXIMA_MS
  let vistas: number
  do {
    if (Date.now() >= prazo) throw new Error('O Labirinto ainda está gravando a campanha. Espere um pouco e tente de novo.')
    vistas = comecadas
    await dormir(CALMA_MS)
  } while (noMeio > 0 || comecadas !== vistas)
  let abrir = (): void => undefined
  fechada = new Promise((resolver) => {
    abrir = () => {
      fechada = null
      resolver()
    }
  })
  return abrir
}

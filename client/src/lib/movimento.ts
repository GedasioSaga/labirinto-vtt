/**
 * AS ANIMAÇÕES DESTE COMPUTADOR (pedido do dono de 01/10/2026: "não tô vendo
 * nenhuma animação, será que é configuração do meu computador?"). O programa
 * obedecia ao "Efeitos de animação" do Windows sem dizer nada; agora a pessoa
 * escolhe: seguir o sistema, sempre ligadas ou reduzidas.
 *
 * É o ÚNICO lugar que pergunta ao navegador pelo "menos movimento" (a guarda do
 * código reprova quem perguntar por fora). O CSS obedece por `movimentoNoCss.ts`.
 *
 * Não importa nada: o site do Lobby, o Pixi e a página do jogador usam o mesmo.
 * A escolha fica só neste navegador; não vai para o mapa nem para o mestre.
 */

export type EscolhaDeMovimento = 'sistema' | 'ligadas' | 'reduzidas'

const CHAVE_DA_ESCOLHA = 'labirinto.animacoes'
const CHAVE_DO_AVISO = 'labirinto.animacoes.aviso'
/** A última escolha que chegou pelo link do Lobby (`receberAnimacoesDoLink`). */
const CHAVE_DO_LOBBY = 'labirinto.animacoes.lobby'
const CAMPO_DO_LINK = 'animacoes'
const CONSULTA = '(prefers-reduced-motion: reduce)'

/** A escolha lida ou feita nesta abertura; `null` = ainda não lida. Vale mesmo com o armazenamento bloqueado. */
let naMemoria: EscolhaDeMovimento | null = null
const ouvintes = new Set<() => void>()

/** Navegador com o armazenamento bloqueado lança até para ler. */
export function lerGuardado(chave: string): string | null {
  try {
    return window.localStorage.getItem(chave)
  } catch {
    return null
  }
}

export function guardar(chave: string, valor: string | null): void {
  try {
    if (valor === null) window.localStorage.removeItem(chave)
    else window.localStorage.setItem(chave, valor)
  } catch {
    // Sem armazenamento a escolha vale só nesta abertura.
  }
}

function escolhaGuardada(): EscolhaDeMovimento {
  const guardada = lerGuardado(CHAVE_DA_ESCOLHA)
  return guardada === 'ligadas' || guardada === 'reduzidas' ? guardada : 'sistema'
}

function trocar(nova: EscolhaDeMovimento): void {
  if (nova === naMemoria) return
  naMemoria = nova
  for (const avisar of [...ouvintes]) avisar()
}

/** Outra janela do app, ou outra aba, mudou a escolha. `key` nula = o armazenamento inteiro foi limpo. */
function aoMudarNoutraJanela(evento: StorageEvent): void {
  if (evento.key === null || evento.key === CHAVE_DA_ESCOLHA) trocar(escolhaGuardada())
}

export function escolhaDeMovimento(): EscolhaDeMovimento {
  if (naMemoria !== null) return naMemoria
  if (typeof window === 'undefined') return 'sistema'
  // Lida uma vez só (o mapa pergunta a cada quadro); a partir daqui, quem muda noutra janela avisa.
  window.addEventListener('storage', aoMudarNoutraJanela)
  naMemoria = escolhaGuardada()
  return naMemoria
}

export function definirMovimento(nova: EscolhaDeMovimento): void {
  escolhaDeMovimento()
  guardar(CHAVE_DA_ESCOLHA, nova === 'sistema' ? null : nova)
  trocar(nova)
}

/** Sem `matchMedia` (jsdom, WebView antiga) não há o que perguntar. */
function consultaDoSistema(): MediaQueryList | null {
  return typeof window === 'undefined' ? null : (window.matchMedia?.(CONSULTA) ?? null)
}

/** O que o Windows (ou o celular) pede AGORA, sem olhar a escolha. */
export function sistemaReduz(): boolean {
  return consultaDoSistema()?.matches === true
}

/** As animações ficam reduzidas nesta tela? A pessoa pode mudar com tudo aberto: pergunte na hora de animar. */
export function movimentoReduzido(): boolean {
  const escolha = escolhaDeMovimento()
  return escolha === 'sistema' ? sistemaReduz() : escolha === 'reduzidas'
}

/** Avisa quando a escolha muda (aqui ou noutra janela) ou quando o sistema muda. Devolve o cancelar. */
export function ouvirMovimento(avisar: () => void): () => void {
  escolhaDeMovimento()
  const ouvinte = (): void => avisar()
  const consulta = consultaDoSistema()
  ouvintes.add(ouvinte)
  consulta?.addEventListener?.('change', ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
    consulta?.removeEventListener?.('change', ouvinte)
  }
}

/** Como chamar o sistema da pessoa na tela: dizer "Windows" num celular seria mentira. */
export function nomeDoSistema(): 'Windows' | 'aparelho' {
  return typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows') ? 'Windows' : 'aparelho'
}

/** O que o sistema está dizendo agora e o que isso muda aqui, numa frase. */
export function fraseDoSistema(escolha: EscolhaDeMovimento, reduz: boolean, nome: string): string {
  const sistema = `O seu ${nome} está com as animações ${reduz ? 'desligadas' : 'ligadas'}`
  switch (escolha) {
    case 'sistema':
      return reduz ? `${sistema}, então aqui elas ficam reduzidas.` : `${sistema}, e aqui também.`
    case 'ligadas':
      return reduz ? `${sistema}, mas aqui elas ficam ligadas.` : `${sistema}, e aqui elas continuam ligadas mesmo que isso mude.`
    case 'reduzidas':
      return reduz ? `${sistema}, e aqui elas continuam reduzidas mesmo que isso mude.` : `${sistema}, mas aqui elas ficam reduzidas.`
  }
}

/** O aviso "o seu Windows está com as animações desligadas" já apareceu neste computador? Bloqueado = não se sabe: aparece. */
export function avisoDeMovimentoVisto(): boolean {
  return lerGuardado(CHAVE_DO_AVISO) !== null
}

export function marcarAvisoDeMovimentoVisto(): void {
  guardar(CHAVE_DO_AVISO, '1')
}

/**
 * O LINK DO LOBBY LEVA A ESCOLHA. O que o navegador guarda é por endereço, e o link público da mesa ganha um nome novo a
 * cada abertura: quem joga de longe acharia tudo parado, e o aviso de novo, toda semana. O site do Lobby tem endereço fixo;
 * o botão "Entrar na mesa agora" põe a escolha de lá no fim do `#entrar=`, que não sai do navegador. Vazio = no Lobby ela
 * nunca escolheu nem viu o aviso.
 */
export function animacoesNoLink(): string {
  const escolha = escolhaDeMovimento()
  return escolha !== 'sistema' || avisoDeMovimentoVisto() ? `&${CAMPO_DO_LINK}=${escolha}` : ''
}

/**
 * A página da mesa recebe o que veio no link. Na rede local o endereço é sempre o mesmo e guarda o que ela mudou no Painel:
 * o link só manda de novo quando a escolha de lá mudou desde a última vez.
 */
export function receberAnimacoesDoLink(fragmento: string): void {
  const veio = new URLSearchParams(fragmento.replace(/^#/, '')).get(CAMPO_DO_LINK)
  if (veio !== 'sistema' && veio !== 'ligadas' && veio !== 'reduzidas') return
  marcarAvisoDeMovimentoVisto()
  if (veio === (lerGuardado(CHAVE_DO_LOBBY) ?? 'sistema')) return
  guardar(CHAVE_DO_LOBBY, veio)
  definirMovimento(veio)
}

/** A página está no link público da mesa, que muda de nome a cada abertura: o que se guarda aqui some com ele. */
export function enderecoSoDestaMesa(): boolean {
  return typeof location !== 'undefined' && location.hostname.endsWith('.trycloudflare.com')
}

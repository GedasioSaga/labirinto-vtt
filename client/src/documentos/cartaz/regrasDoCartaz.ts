/**
 * O CARTAZ DE PROCURADO, a parte pura (pedido do dono de 14/12/2026: "fácil de
 * fazer, só colocar o valor, a imagem e mudar a cor"; plano
 * `docs/planos/mecanicas-novas/PLANO.md` §4). Os padrões, as cores prontas e
 * as contas do desenho. Sem React, sem rede: o editor do mestre, o resolver e
 * o desenho (`Cartaz.tsx`) leem daqui.
 *
 * Desenho próprio, de cartaz antigo qualquer: nenhum texto, marca ou moeda de
 * obra existente. Os textos padrão são os de qualquer cartaz de procurado.
 */
import { DIGITOS_DO_VALOR_MAX, type CartazDoDocumento, type Documento } from '../tipos'

export const TITULO_PADRAO_DO_CARTAZ = 'PROCURADO'
export const RODAPE_PADRAO_DO_CARTAZ = 'VIVO OU MORTO'
/** O título do documento (a lista da biblioteca, o "Ler …" do papel no mapa) enquanto o cartaz não tem nome. */
export const TITULO_DO_CARTAZ_SEM_NOME = 'Cartaz de procurado'

/** As 6 cores prontas do papel, contidas como pede o Meio-Termo (`docs/design/ESTILO-DO-RPG.md`): nenhuma neon. */
export const CORES_DO_CARTAZ: readonly { valor: string; nome: string }[] = [
  { valor: '#e6d6ab', nome: 'Areia' },
  { valor: '#d9bc7c', nome: 'Palha' },
  { valor: '#c29f74', nome: 'Pardo' },
  { valor: '#d2cdc0', nome: 'Cinza de jornal' },
  { valor: '#d9b4a2', nome: 'Rosado' },
  { valor: '#bcc39f', nome: 'Sálvia' },
]

/** A tinta padrão: o tom escuro da própria cor do papel (o contorno do Meio-Termo, nunca preto puro). */
const ESCURO_DA_TINTA = 0.27

/** O cartaz novo: sem valor, na primeira cor, com o título e o rodapé de sempre e sem moeda. */
export function cartazPadrao(): CartazDoDocumento {
  return {
    valor: '',
    cor: CORES_DO_CARTAZ[0]?.valor ?? '#e6d6ab',
    nome: '',
    titulo: { ligado: true, texto: '' },
    rodape: { ligado: true, texto: '' },
    moeda: { ligado: false, texto: '' },
    tinta: null,
  }
}

/** O que o mestre digitou no campo do valor: só os dígitos, sem zero à esquerda, até o teto. Vazio continua vazio. */
export function valorDigitado(texto: string): string {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  return digitos.slice(0, DIGITOS_DO_VALOR_MAX)
}

/** "1500000" → "1.500.000" (o ponto de milhar daqui). Vazio = vazio. */
export function valorComPontos(valor: string): string {
  return valor.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/**
 * A cor `#rrggbb` escurecida canal a canal (a mesma conta do `tom` de
 * `desenhoDoPapel.ts`, repetida aqui de propósito: aquele módulo puxa o
 * resolver, e este é lido pelo leitor leve, que vai até o Worker do Lobby).
 */
function escurecida(hex: string, fator: number): string {
  const n = Number.parseInt(hex.slice(1), 16) || 0
  const canais = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * fator))
  return `#${canais.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** A tinta do desenho: a que o mestre escolheu ou o tom escuro do papel. */
export function tintaDoCartaz(cartaz: Pick<CartazDoDocumento, 'cor' | 'tinta'>): string {
  return cartaz.tinta ?? escurecida(cartaz.cor, ESCURO_DA_TINTA)
}

/** O texto que aparece no lugar: o do mestre ou o padrão. `null` = desligado. */
export function textoVisivel(texto: CartazDoDocumento['titulo'], padrao: string): string | null {
  if (!texto.ligado) return null
  const escrito = texto.texto.trim()
  return escrito === '' ? padrao : escrito
}

/** A moeda depois do valor: ligada e com texto. */
export function moedaVisivel(cartaz: Pick<CartazDoDocumento, 'moeda'>): string | null {
  const escrita = cartaz.moeda.texto.trim()
  return cartaz.moeda.ligado && escrita !== '' ? escrita : null
}

/** O título do documento segue o nome do cartaz: "Procurado: Ruivo das Docas", ou o padrão sem nome. */
export function tituloDoCartaz(cartaz: Pick<CartazDoDocumento, 'nome'>): string {
  const nome = cartaz.nome.trim()
  return nome === '' ? TITULO_DO_CARTAZ_SEM_NOME : `Procurado: ${nome}`
}

/** "Novo cartaz": o documento novo da biblioteca virado cartaz (o papel, o título e o cartaz padrão). */
export function comoCartazNovo(documento: Documento): Documento {
  const cartaz = cartazPadrao()
  return { ...documento, papel: 'cartaz', titulo: tituloDoCartaz(cartaz), cartaz }
}

/**
 * O tamanho da letra de uma linha do cartaz, em % da largura dele (`cqi`): o
 * texto longo encolhe para caber. `orcamento` = a largura útil dividida pela
 * largura média de uma letra daquela fonte, em `em`.
 */
export function letraQueCabe(texto: string, maximo: number, orcamento: number, minimo = 0): number {
  return Math.max(minimo, Math.min(maximo, orcamento / Math.max(1, [...texto].length)))
}

/** O tamanho de cada linha do cartaz (a fonte de cartaz do título, a condensada do valor). */
export const LETRA_DO_CARTAZ = {
  titulo: (texto: string) => letraQueCabe(texto, 12, 100),
  rodape: (texto: string) => letraQueCabe(texto, 5.6, 62),
  nome: (texto: string) => letraQueCabe(texto, 8, 170, 5),
  valor: (texto: string) => letraQueCabe(texto, 13, 135),
} as const

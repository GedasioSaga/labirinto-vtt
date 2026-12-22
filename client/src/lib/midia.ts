import { isTokenPhotoData } from './tokenPhoto'

/**
 * MÍDIA DA MESA (entrega 4 dos sistemas de RPG) — a imagem que viaja por
 * REFERÊNCIA, e não embutida em cada mensagem: a do item do acervo e o retrato
 * (e a imagem de cartão) da ficha de personagem. Regras puras; o disco do
 * mestre fica em `lib/midiaNoDisco.ts`.
 *
 * O mestre grava cada imagem UMA vez em `<appData>/midia/<sha256>.<ext>`: o
 * nome é o hash do conteúdo (`idDosBytes`). No dado (ficha, mochila, acervo)
 * a imagem é a referência `midia:<id>`; o jogador a carrega por URL da sala
 * (`/media/<id>`, servida pelo Rust em `desktop/src-tauri/src/net/media.rs`),
 * o mestre pela ponte de arquivos do Tauri. A imagem embutida de antes
 * (`data:image/...`) continua valendo onde já valia: quem lê aceita as duas.
 *
 * A música importada do minigame usa a mesma pasta e a mesma rota, com
 * contrato próprio (`idDoAudio`, `ehRefDeAudio`, `MIDIA_AUDIO_MAX_BYTES`).
 */

/** Como a referência começa no dado gravado e nas mensagens. */
const PREFIXO_DA_REF = 'midia:'
/** `<64 hex minúsculos>.<ext>` — a MESMA forma que o Rust aceita (`tipo_do_id`). */
const FORMA_DO_ID = /^[0-9a-f]{64}\.(webp|png|jpg|gif)$/

/** Teto de uma imagem gravada: o mesmo do Rust (`MIDIA_MAX_BYTES`). */
export const MIDIA_MAX_BYTES = 2 * 1024 * 1024

/** Os formatos da foto do token (`tokenPhoto.ts`), pela extensão do id. */
export type TipoDeMidia = 'webp' | 'png' | 'jpg' | 'gif'

/** Onde o jogador busca a imagem: a rota da sala que serviu a página dele. */
export const URL_DA_MIDIA_NA_SALA = '/media/'

export function ehIdDeMidia(value: unknown): value is string {
  return typeof value === 'string' && FORMA_DO_ID.test(value)
}

/** `midia:<id>` com id na forma exata — nada de caminho, URL ou texto solto. */
export function ehRefDeMidia(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(PREFIXO_DA_REF) && ehIdDeMidia(value.slice(PREFIXO_DA_REF.length))
}

export function refDoId(id: string): string {
  return `${PREFIXO_DA_REF}${id}`
}

/** O id de uma referência válida; `null` para o resto. */
export function idDaRef(ref: unknown): string | null {
  return ehRefDeMidia(ref) ? ref.slice(PREFIXO_DA_REF.length) : null
}

/** A imagem que a ficha e a mochila aceitam: a referência, ou a embutida de antes. */
export function ehImagemDaMesa(value: unknown): value is string {
  return ehRefDeMidia(value) || isTokenPhotoData(value)
}

/** O tipo pela ASSINATURA dos bytes, não pelo nome — a mesma regra do Rust. */
export function tipoDosBytes(bytes: Uint8Array): TipoDeMidia | null {
  const comeca = (assinatura: readonly number[], desde = 0): boolean => assinatura.every((byte, i) => bytes[desde + i] === byte)
  if (comeca([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png'
  if (comeca([0xff, 0xd8, 0xff])) return 'jpg'
  if (comeca([0x47, 0x49, 0x46, 0x38])) return 'gif'
  // RIFF....WEBP
  if (comeca([0x52, 0x49, 0x46, 0x46]) && comeca([0x57, 0x45, 0x42, 0x50], 8)) return 'webp'
  return null
}

/** SHA-256 em hex minúsculo, como o Rust confere (`hash_hex`). */
export async function hashHex(bytes: Uint8Array): Promise<string> {
  // Cópia num ArrayBuffer próprio: `digest` não aceita a vista sobre um buffer compartilhado.
  const digest = await crypto.subtle.digest('SHA-256', bytes.slice().buffer)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** O id do conteúdo; `null` quando os bytes não são de imagem aceita. */
export async function idDosBytes(bytes: Uint8Array): Promise<string | null> {
  const tipo = tipoDosBytes(bytes)
  return tipo === null ? null : `${await hashHex(bytes)}.${tipo}`
}

/*
 * ÁUDIO DA MESA — a música importada do minigame de dança, servida pela MESMA
 * rota (`/media/<id>`) e gravada na MESMA pasta, mas com contrato separado do
 * da imagem: `idDosBytes`, `ehIdDeMidia` e `ehRefDeMidia` continuam só de
 * imagem, para que a ficha e a mochila nunca aceitem um mp3 no lugar do
 * retrato. O Rust confere o par (extensão do id, assinatura dos bytes) e o
 * teto de cada tipo (`TipoDeMidia::teto`).
 */

/** Teto de um áudio gravado: o mesmo do Rust (`MIDIA_AUDIO_MAX_BYTES`). */
export const MIDIA_AUDIO_MAX_BYTES = 15 * 1024 * 1024

export type TipoDeAudio = 'mp3' | 'ogg' | 'wav' | 'm4a'

/** `<64 hex minúsculos>.<mp3|ogg|wav|m4a>` — a forma de áudio que o Rust aceita. */
const FORMA_DO_ID_DE_AUDIO = /^[0-9a-f]{64}\.(mp3|ogg|wav|m4a)$/

/** As marcas (`major_brand` do `ftyp`) aceitas como m4a: 'M4A ', 'M4B ', 'mp42' e 'isom', em ASCII. */
const MARCAS_DE_M4A: readonly (readonly number[])[] = [
  [0x4d, 0x34, 0x41, 0x20],
  [0x4d, 0x34, 0x42, 0x20],
  [0x6d, 0x70, 0x34, 0x32],
  [0x69, 0x73, 0x6f, 0x6d],
]

/** Os 3 bits altos do 2º byte de um quadro MPEG (com o `FF` antes, 11 bits de sincronia). */
const BITS_ALTOS_DA_SINCRONIA = 0b1110_0000

export function ehIdDeAudio(value: unknown): value is string {
  return typeof value === 'string' && FORMA_DO_ID_DE_AUDIO.test(value)
}

/** `midia:<id>` com id de áudio na forma exata. */
export function ehRefDeAudio(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(PREFIXO_DA_REF) && ehIdDeAudio(value.slice(PREFIXO_DA_REF.length))
}

/** O id de uma referência de áudio válida; `null` para o resto (inclusive a de imagem). */
export function idDaRefDeAudio(ref: unknown): string | null {
  return ehRefDeAudio(ref) ? ref.slice(PREFIXO_DA_REF.length) : null
}

/** `<64 hex minúsculos>.<mp4|webm>`: o vídeo como peça do mapa (22/12/2026, item 29, `lib/videoDoObjeto.ts`). */
const FORMA_DO_ID_DE_VIDEO = /^[0-9a-f]{64}\.(mp4|webm)$/

/** O id de um vídeo, sem o prefixo: o que a cutscene manda (`net/protocolo/cutsceneEBatalha.ts` reexporta). */
export function ehIdDeVideo(value: unknown): value is string {
  return typeof value === 'string' && FORMA_DO_ID_DE_VIDEO.test(value)
}

/** `midia:<id>` com id de vídeo na forma exata. */
export function ehRefDeVideo(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(PREFIXO_DA_REF) && ehIdDeVideo(value.slice(PREFIXO_DA_REF.length))
}

/** O id de uma referência de vídeo válida; `null` para o resto (inclusive a de imagem). */
export function idDaRefDeVideo(ref: unknown): string | null {
  return ehRefDeVideo(ref) ? ref.slice(PREFIXO_DA_REF.length) : null
}

/** O tipo do áudio pela ASSINATURA dos bytes — a regra do Rust (`tipo_dos_bytes`), mais estrita no m4a (só marca de áudio). */
export function tipoDoAudio(bytes: Uint8Array): TipoDeAudio | null {
  const comeca = (assinatura: readonly number[], desde = 0): boolean => assinatura.every((byte, i) => bytes[desde + i] === byte)
  // RIFF....WAVE (o WebP também é RIFF, mas com WEBP no byte 8)
  if (comeca([0x52, 0x49, 0x46, 0x46]) && comeca([0x57, 0x41, 0x56, 0x45], 8)) return 'wav'
  // OggS
  if (comeca([0x4f, 0x67, 0x67, 0x53])) return 'ogg'
  // ....ftyp + marca: a primeira caixa do MP4, com o tamanho dela nos 4 bytes antes. Só marca de áudio:
  // vídeo MP4, HEIC e AVIF também começam com ftyp. O Rust (`tipo_dos_bytes`) ainda aceita qualquer marca.
  if (comeca([0x66, 0x74, 0x79, 0x70], 4)) return MARCAS_DE_M4A.some((marca) => comeca(marca, 8)) ? 'm4a' : null
  // ID3, ou quadro MPEG direto. O JPEG (`FF D8`) começa com FF mas não tem os 3 bits altos.
  if (comeca([0x49, 0x44, 0x33])) return 'mp3'
  const segundo = bytes[1]
  if (bytes[0] === 0xff && segundo !== undefined && (segundo & BITS_ALTOS_DA_SINCRONIA) === BITS_ALTOS_DA_SINCRONIA) return 'mp3'
  return null
}

/** O id do áudio; `null` quando os bytes não são de áudio aceito (imagem inclusive). */
export async function idDoAudio(bytes: Uint8Array): Promise<string | null> {
  const tipo = tipoDoAudio(bytes)
  return tipo === null ? null : `${await hashHex(bytes)}.${tipo}`
}

/** Os bytes de uma imagem embutida (`data:image/...;base64,...`); `null` para o resto. */
export function bytesDaDataUrl(dataUrl: unknown): Uint8Array | null {
  if (!isTokenPhotoData(dataUrl)) return null
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  try {
    const binario = atob(base64)
    return Uint8Array.from(binario, (letra) => letra.charCodeAt(0))
  } catch {
    return null
  }
}

/** De uma imagem da mesa (referência ou embutida) para o `src` do `<img>`; `null` = sem imagem. */
export type ResolverDeImagem = (valor: string | null | undefined) => string | null

/**
 * O resolvedor de quem busca a mídia em `base` + id: o jogador na sala
 * (`URL_DA_MIDIA_NA_SALA`), o mestre e a janela de teste pela ponte de
 * arquivos (`baseDaMidiaNoMestre`). A embutida passa como veio; o vídeo do
 * mapa (22/12/2026, item 29) sai da mesma pasta; o resto (caminho de disco,
 * URL de fora) não vira `src`.
 */
export function resolverComBase(base: string): ResolverDeImagem {
  return (valor) => {
    if (isTokenPhotoData(valor)) return valor
    const id = idDaRef(valor) ?? idDaRefDeVideo(valor)
    return id === null ? null : `${base}${id}`
  }
}

/** Antes de saber de onde vem a mídia (o mestre ainda perguntando ao Tauri): só a embutida aparece. */
export const resolverSoEmbutida: ResolverDeImagem = (valor) => (isTokenPhotoData(valor) ? valor : null)

/**
 * A base que a janela de teste aceita do mestre: só a da ponte de arquivos do
 * Tauri (`convertFileSrc`), nunca uma URL de fora — a janela de teste não
 * carrega nada que não seja do computador do mestre.
 */
const BASES_LOCAIS = ['http://asset.localhost/', 'https://asset.localhost/', 'asset://localhost/'] as const
const BASE_MAX = 2048

export function ehBaseDeMidiaLocal(value: unknown): value is string {
  return typeof value === 'string' && value.length <= BASE_MAX && BASES_LOCAIS.some((inicio) => value.startsWith(inicio)) && !/[\s"'<>\\]/.test(value)
}

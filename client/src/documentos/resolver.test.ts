import { describe, expect, it } from 'vitest'
import { lerDocumento } from './leitor'
import { documentoNoFio } from './resolver'
import type { FotoDoDocumento } from './tipos'

const IMAGEM = `midia:${'b'.repeat(64)}.webp`

describe('documentoNoFio: a foto ao lado', () => {
  it('a foto vai no fio do jogador, campo a campo e sem chave a mais', () => {
    const documento = lerDocumento({ id: 'doc_fio', extras: { foto: { imagem: IMAGEM, cor: 'cores', lado: 'esquerda', legenda: 'Helena, 1923' } } })
    if (documento === null) throw new Error('o documento do teste deveria ler')
    // Uma chave que o objeto do mestre carregue a mais não pode atravessar.
    const fotoComSegredo: FotoDoDocumento & { segredo: string } = { imagem: IMAGEM, cor: 'cores', lado: 'esquerda', legenda: 'Helena, 1923', segredo: 'só do mestre' }
    const noFio = documentoNoFio({ ...documento, extras: { ...documento.extras, foto: fotoComSegredo } }, new Set())
    expect(noFio.extras.foto).toEqual({ imagem: IMAGEM, cor: 'cores', lado: 'esquerda', legenda: 'Helena, 1923' })
  })
})

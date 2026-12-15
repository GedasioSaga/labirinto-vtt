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

describe('documentoNoFio: o cartaz de procurado', () => {
  const CARTAZ = {
    valor: '1500000',
    cor: '#dcc07e',
    nome: 'Ruivo das Docas',
    titulo: { ligado: true, texto: '' },
    rodape: { ligado: false, texto: '' },
    moeda: { ligado: true, texto: 'moedas de ouro' },
    tinta: '#3a2a18',
  }

  it('o jogador recebe só os campos do cartaz e o retrato; nada a mais do mestre atravessa', () => {
    const documento = lerDocumento({ id: 'doc_cartaz', papel: 'cartaz', imagemDoPapel: IMAGEM, dicaDe: 'modelo_secreto', cartaz: CARTAZ })
    if (documento === null || documento.cartaz === undefined) throw new Error('o cartaz do teste deveria ler')
    const comSegredo = { ...documento.cartaz, segredo: 'só do mestre', titulo: { ...documento.cartaz.titulo, nota: 'só do mestre' } }
    const noFio = documentoNoFio({ ...documento, cartaz: comSegredo }, new Set())
    expect(noFio.cartaz).toEqual(CARTAZ)
    expect(noFio.imagemDoPapel).toBe(IMAGEM)
    const texto = JSON.stringify(noFio)
    expect(texto).not.toContain('só do mestre')
    expect(texto).not.toContain('modelo_secreto')
  })

  it('o cartaz guardado de um documento que voltou a ser carta não vai, nem o retrato', () => {
    const documento = lerDocumento({ id: 'doc_voltou', papel: 'carta', imagemDoPapel: IMAGEM, cartaz: CARTAZ })
    if (documento === null) throw new Error('o documento do teste deveria ler')
    expect(documento.cartaz).toEqual(CARTAZ)
    const noFio = documentoNoFio(documento, new Set())
    expect(noFio).not.toHaveProperty('cartaz')
    expect(noFio.imagemDoPapel).toBeNull()
  })
})

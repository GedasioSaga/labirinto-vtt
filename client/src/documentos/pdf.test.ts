/** O PDF nos documentos (22/12/2026, item 42): a leitura e a guarda do índice. */
import { expect, it } from 'vitest'
import { bibliotecaDoTexto, documentoNovo, serializarBiblioteca } from './biblioteca'
import type { Documento } from './tipos'

const PDF = { arquivo: `${'e'.repeat(64)}.pdf`, nome: 'Porto.pdf', paginas: 12, marcadores: { '3': 'Mapa do porto' } }

it('com um PDF o índice sai na versão 4 e volta igual; o PDF torto sai e o documento fica; sem PDF o índice é o de antes', () => {
  const comum = documentoNovo(1_700_000_000_000, 'doc_comum')
  const comPdf: Documento = { ...comum, id: 'doc_pdf', pdf: PDF }
  const lida = bibliotecaDoTexto(serializarBiblioteca([comum, comPdf]))
  expect(lida).toEqual({ documentos: [comum, comPdf], versao: 4 })
  expect(bibliotecaDoTexto(serializarBiblioteca([comum]))?.versao).toBe(1)
  // Caminho do computador nunca entra, e a página que o PDF não tem não ganha nome.
  const tortos = [{ ...PDF, arquivo: 'c:/livros/porto.pdf' }, { ...PDF, paginas: 0 }, { ...PDF, marcadores: { '13': 'Fora', '03': 'Zero à esquerda' } }]
  const texto = JSON.stringify({ versao: 4, documentos: tortos.map((pdf, i) => ({ ...comum, id: `doc_${i}`, pdf })) })
  expect(bibliotecaDoTexto(texto)?.documentos.map((d) => d.pdf)).toEqual([undefined, undefined, { arquivo: PDF.arquivo, nome: PDF.nome, paginas: 12 }])
})

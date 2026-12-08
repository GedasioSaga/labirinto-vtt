import { useId, useRef, useState, type ChangeEvent } from 'react'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { CampoTexto } from '../grimorio/CampoTexto'
import { Nota } from '../grimorio/Nota'
import { useImagemDaMesa } from '../ImagemDaMesa'
import { FotoAoLado } from '../../documentos/FotoAoLado'
import { LEGENDA_DA_FOTO_MAX, type CorDaFoto, type FotoDoDocumento, type LadoDaFoto } from '../../documentos/tipos'
import { fotoDoArquivo } from './imagemDoDocumento'
import type { PropsDosExtras } from './SecaoDosExtras'

/**
 * "FOTO AO LADO (opcional)" na ficha do documento, logo depois de Papel
 * (protótipo aprovado `docs/design/documentos-foto/prototipo.html`,
 * `secaoDaFoto`). Tudo muda na hora, sem Salvar, como o resto da ficha: tirar
 * age na hora (a imagem continua na mídia, escolher de novo é rápido), e
 * trocar a imagem guarda a cor, o lado e a legenda.
 */

const CORES: readonly OpcaoDoSeg<CorDaFoto>[] = [
  { valor: 'pb', rotulo: 'Preto e branco' },
  { valor: 'cores', rotulo: 'Cores' },
]
const LADOS: readonly OpcaoDoSeg<LadoDaFoto>[] = [
  { valor: 'esquerda', rotulo: 'Esquerda' },
  { valor: 'direita', rotulo: 'Direita' },
]
/** A primeira foto nasce em preto e branco, à direita e sem legenda. */
function fotoNova(imagem: string): FotoDoDocumento {
  return { imagem, cor: 'pb', lado: 'direita', legenda: '' }
}

/** A foto com a borda picotada, no traço dos ícones do livro (o vazio da seção). */
function IconeDaFoto() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 4.5h14v15H5z" strokeDasharray="1.6 1.4" />
      <path d="M7.5 7h9v8h-9z" />
      <path d="M7.5 13.5l2.6-2.6 2 2 1.6-1.6 2.8 2.7" />
      <path d="M8.5 17.6h5" />
    </svg>
  )
}

export function SecaoDaFoto({ docId, extras, mudar, onErro }: PropsDosExtras & { docId: string }) {
  const resolver = useImagemDaMesa()
  const idDoTitulo = useId()
  const entrada = useRef<HTMLInputElement>(null)
  const [preparando, setPreparando] = useState(false)
  const { foto } = extras

  const mudarFoto = (mudanca: (atual: FotoDoDocumento) => FotoDoDocumento) => mudar((atual) => (atual.foto === null ? atual : { ...atual, foto: mudanca(atual.foto) }))
  const escolher = () => {
    if (entrada.current !== null) entrada.current.click()
  }
  const aoEscolher = (evento: ChangeEvent<HTMLInputElement>) => {
    const arquivo = evento.currentTarget.files?.[0]
    // Esvazia o campo: escolher o mesmo arquivo de novo também avisa.
    evento.currentTarget.value = ''
    if (arquivo === undefined) return
    setPreparando(true)
    fotoDoArquivo(arquivo)
      .then((imagem) => mudar((atual) => ({ ...atual, foto: atual.foto === null ? fotoNova(imagem) : { ...atual.foto, imagem } })))
      .catch(onErro)
      .finally(() => setPreparando(false))
  }

  return (
    <section className="doc-secao" aria-labelledby={idDoTitulo}>
      <h3 className="mg-secao" id={idDoTitulo}>
        Foto ao lado <small>opcional</small>
      </h3>
      <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden aria-label="Arquivo da foto" onChange={aoEscolher} />
      {foto === null ? (
        <>
          <div className="doc-foto-vazia">
            <IconeDaFoto />
            <Nota>Uma fotografia antiga, presa ao papel por um clipe. Quem lê vê a foto em todas as páginas.</Nota>
          </div>
          <Acoes>
            <Botao variante="latao" tamanho="p" disabled={preparando} onClick={escolher}>
              {preparando ? 'Preparando a foto…' : 'Escolher a foto'}
            </Botao>
          </Acoes>
        </>
      ) : (
        <>
          <div className="doc-foto-mini">
            <FotoAoLado foto={foto} docId={docId} resolver={resolver} mini />
            <Acoes>
              <Botao variante="latao" tamanho="p" disabled={preparando} onClick={escolher}>
                {preparando ? 'Preparando…' : 'Trocar a foto'}
              </Botao>
              <Botao variante="fantasma" tamanho="p" onClick={() => mudar((atual) => ({ ...atual, foto: null }))}>
                Tirar a foto
              </Botao>
            </Acoes>
          </div>
          <CampoSeg rotulo="Cor da foto" opcoes={CORES} valor={foto.cor} onChange={(cor) => mudarFoto((atual) => ({ ...atual, cor }))} />
          <CampoSeg rotulo="Lado do papel" opcoes={LADOS} valor={foto.lado} onChange={(lado) => mudarFoto((atual) => ({ ...atual, lado }))} />
          <CampoTexto
            rotulo="Legenda à mão (vazio: sem legenda)"
            valor={foto.legenda}
            maxLength={LEGENDA_DA_FOTO_MAX}
            placeholder="Ex.: Helena, verão de 1923"
            onChange={(legenda) => mudarFoto((atual) => ({ ...atual, legenda }))}
          />
          <Nota>Em tela estreita a foto sobe para cima do papel, no mesmo canto.</Nota>
        </>
      )}
    </section>
  )
}

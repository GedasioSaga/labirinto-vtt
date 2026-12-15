import { useId, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react'
import { Botao } from '../grimorio/Botao'
import { CampoCor } from '../grimorio/CampoCor'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { CampoTexto } from '../grimorio/CampoTexto'
import { useImagemDaMesa } from '../ImagemDaMesa'
import { ATRIBUTO_COLA_IMAGEM } from '../PinImageDrop'
import { NOMES_DAS_MANCHAS } from '../../documentos/desenhoDoPapel'
import { Papel } from '../../documentos/Papel'
import { documentoNoFio } from '../../documentos/resolver'
import { CORES_DO_CARTAZ, RODAPE_PADRAO_DO_CARTAZ, TITULO_PADRAO_DO_CARTAZ, valorComPontos, valorDigitado } from '../../documentos/cartaz/regrasDoCartaz'
import { MANCHAS_DO_PAPEL, MOEDA_DO_CARTAZ_MAX, NOME_DO_CARTAZ_MAX, TEXTO_DO_CARTAZ_MAX, type CartazDoDocumento, type DesgasteDoPapel, type Documento, type TextoDoCartaz } from '../../documentos/tipos'
import { fotoDoArquivo } from './imagemDoDocumento'

/**
 * O CARTAZ DE PROCURADO na ficha do documento (pedido do dono de 14/12/2026:
 * "fácil de fazer, só colocar o valor, a imagem e mudar a cor"; plano
 * `docs/planos/mecanicas-novas/PLANO.md` §4). A 1ª tela tem só a imagem
 * (escolhe, arrasta ou cola), o valor e a cor, o nome opcional e a prévia ao
 * vivo. O resto liga e desliga em "Mais opções". Tudo muda na hora, sem
 * Salvar, como o resto da ficha.
 */

/** As tintas prontas: o "Cor padrão" volta à tinta que sai do papel (`null`). Nenhuma é preto puro. */
const TINTAS_DO_CARTAZ: readonly { valor: string; nome: string }[] = [
  { valor: '#3b2a1a', nome: 'Sépia escura' },
  { valor: '#26211f', nome: 'Quase preta' },
  { valor: '#6e2a20', nome: 'Vermelho velho' },
  { valor: '#283349', nome: 'Azul de tinta' },
]
const OPCOES_DAS_MANCHAS: OpcaoDoSeg<string>[] = MANCHAS_DO_PAPEL.map((nivel) => ({ valor: String(nivel), rotulo: NOMES_DAS_MANCHAS[nivel] }))
/** A moeda nasce vazia (nenhuma): o campo só sugere. */
const EXEMPLO_DE_MOEDA = 'Ex.: moedas de ouro'
const TIPOS_DE_IMAGEM = /^image\/(png|jpeg|webp|gif)$/

/** A primeira imagem de uma lista de arquivos (o arrastar, o colar). */
function imagemDaLista(arquivos: FileList | null): File | null {
  for (const arquivo of arquivos ?? []) if (TIPOS_DE_IMAGEM.test(arquivo.type)) return arquivo
  return null
}

/** O valor com o ponto de milhar enquanto ele digita, e o cursor fica depois do mesmo dígito. */
function CampoDoValor({ valor, onChange }: { valor: string; onChange: (valor: string) => void }) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null)
  const digitosAntesDoCursor = useRef<number | null>(null)
  const mostrado = valorComPontos(valor)
  useLayoutEffect(() => {
    const entrada = campo.current
    const antes = digitosAntesDoCursor.current
    if (entrada === null || antes === null || document.activeElement !== entrada) return
    digitosAntesDoCursor.current = null
    let posicao = 0
    for (let vistos = 0; posicao < mostrado.length && vistos < antes; posicao += 1) if (mostrado[posicao] !== '.') vistos += 1
    entrada.setSelectionRange(posicao, posicao)
  }, [mostrado])
  return (
    <div className="gr-campo">
      <label className="gr-campo__rot" htmlFor={id}>
        Valor
      </label>
      <input
        id={id}
        ref={campo}
        className="gr-entrada doc-cartaz__valor"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="Ex.: 1.500.000"
        value={mostrado}
        onChange={(evento) => {
          const entrada = evento.currentTarget
          const ate = entrada.selectionStart ?? entrada.value.length
          digitosAntesDoCursor.current = entrada.value.slice(0, ate).replace(/\D/g, '').length
          onChange(valorDigitado(entrada.value))
        }}
      />
    </div>
  )
}

/** Um texto do cartaz que liga e desliga ("Título", "Rodapé", "Moeda"): a chave e, ligado, o campo. */
function TextoQueLiga({ rotulo, texto, padrao, max, onChange }: { rotulo: string; texto: TextoDoCartaz; padrao: string; max: number; onChange: (texto: TextoDoCartaz) => void }) {
  return (
    <>
      <CampoLiga rotulo={rotulo} ligado={texto.ligado} onChange={(ligado) => onChange({ ...texto, ligado })} />
      {texto.ligado && <CampoTexto rotulo={`Texto: ${rotulo.toLocaleLowerCase('pt-BR')}`} valor={texto.texto} maxLength={max} placeholder={padrao} onChange={(novo) => onChange({ ...texto, texto: novo })} />}
    </>
  )
}

interface PropsDoCartaz {
  documento: Documento
  cartaz: CartazDoDocumento
  mudarCartaz: (mudanca: (cartaz: CartazDoDocumento) => CartazDoDocumento) => void
  mudarImagem: (imagem: string) => void
  mudarDesgaste: (mudanca: Partial<DesgasteDoPapel>) => void
  onErro: (erro: unknown) => void
}

export function SecaoDoCartaz({ documento, cartaz, mudarCartaz, mudarImagem, mudarDesgaste, onErro }: PropsDoCartaz) {
  const resolver = useImagemDaMesa()
  const idDoTitulo = useId()
  const entrada = useRef<HTMLInputElement>(null)
  const [preparando, setPreparando] = useState(false)
  const [arrastando, setArrastando] = useState(false)
  const { desgaste } = documento.extras
  const corPronta = CORES_DO_CARTAZ.some((cor) => cor.valor === cartaz.cor)

  const usarArquivo = (arquivo: File | null) => {
    if (arquivo === null) return
    setPreparando(true)
    fotoDoArquivo(arquivo)
      .then(mudarImagem)
      .catch(onErro)
      .finally(() => setPreparando(false))
  }
  const aoSoltar = (evento: DragEvent<HTMLDivElement>) => {
    evento.preventDefault()
    setArrastando(false)
    usarArquivo(imagemDaLista(evento.dataTransfer.files))
  }
  const aoArrastarPorCima = (evento: DragEvent<HTMLDivElement>) => {
    if (!evento.dataTransfer.types.includes('Files')) return
    evento.preventDefault()
    evento.dataTransfer.dropEffect = 'copy'
    setArrastando(true)
  }
  // Só a imagem colada é do cartaz: o texto colado num campo segue para o campo.
  const aoColar = (evento: ClipboardEvent<HTMLDivElement>) => {
    const imagem = imagemDaLista(evento.clipboardData.files)
    if (imagem === null) return
    evento.preventDefault()
    usarArquivo(imagem)
  }

  return (
    <section
      className="doc-secao doc-cartaz"
      aria-labelledby={idDoTitulo}
      // Atalhos do mapa (`alvoDoAtalho` em pixi/canvas/teclado.ts): o Ctrl+V aqui é da imagem, não dos itens do mapa.
      {...{ [ATRIBUTO_COLA_IMAGEM]: '' }}
      onPaste={aoColar}
    >
      <h3 className="mg-secao" id={idDoTitulo}>
        Cartaz <small>imagem, valor e cor</small>
      </h3>
      {/* A prévia fica ACIMA dos campos e pequena: o mestre vê o valor mudar enquanto digita, sem rolar (voltas 1 e 2 do conselho). */}
      <div className="doc-previa doc-cartaz__previa" role="group" aria-label="Prévia do cartaz">
        <Papel documento={documentoNoFio(documento, new Set())} pagina={0} resolver={resolver} tamanho="previa" />
      </div>
      {/* As cores logo abaixo da prévia (volta 2 do conselho): trocar a cor e ver o papel mudar, sem rolar. */}
      <CampoCor
        rotulo="Cor do papel"
        opcoes={CORES_DO_CARTAZ}
        valor={cartaz.cor}
        onChange={(cor) => mudarCartaz((atual) => ({ ...atual, cor }))}
        extra={
          // A cor livre: a amostra mostra a cor de agora, e o "Outra" ao lado a separa das 6 prontas.
          <label className="doc-cartaz__outra">
            <input
              type="color"
              className="doc-cartaz__outra-cor"
              aria-label="Outra cor do papel"
              data-marcada={corPronta ? undefined : ''}
              value={cartaz.cor}
              onChange={(evento) => {
                const cor = evento.currentTarget.value
                mudarCartaz((atual) => ({ ...atual, cor }))
              }}
            />
            <span aria-hidden="true">Outra</span>
          </label>
        }
      />
      <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden aria-label="Arquivo da imagem do cartaz" onChange={(evento) => {
        const arquivo = imagemDaLista(evento.currentTarget.files)
        // Esvazia o campo: escolher o mesmo arquivo de novo também avisa.
        evento.currentTarget.value = ''
        usarArquivo(arquivo)
      }} />
      <div
        className={`doc-cartaz__imagem${arrastando ? ' doc-cartaz__imagem--arrastando' : ''}`}
        onDragOver={aoArrastarPorCima}
        onDragLeave={() => setArrastando(false)}
        onDrop={aoSoltar}
      >
        <Botao variante="latao" tamanho="p" disabled={preparando} onClick={() => entrada.current?.click()}>
          {preparando ? 'Preparando a imagem…' : documento.imagemDoPapel === null ? 'Escolher a imagem' : 'Trocar a imagem'}
        </Botao>
        <span className="doc-cartaz__dica">ou arraste aqui, ou cole com Ctrl+V</span>
      </div>
      <CampoDoValor valor={cartaz.valor} onChange={(valor) => mudarCartaz((atual) => ({ ...atual, valor }))} />
      <CampoTexto rotulo="Nome (opcional)" valor={cartaz.nome} maxLength={NOME_DO_CARTAZ_MAX} placeholder="Ex.: Ruivo das Docas" onChange={(nome) => mudarCartaz((atual) => ({ ...atual, nome }))} />

      <details className="doc-cartaz__mais">
        <summary>Mais opções</summary>
        <div className="doc-cartaz__opcoes">
          <TextoQueLiga rotulo="Título" texto={cartaz.titulo} padrao={TITULO_PADRAO_DO_CARTAZ} max={TEXTO_DO_CARTAZ_MAX} onChange={(titulo) => mudarCartaz((atual) => ({ ...atual, titulo }))} />
          <TextoQueLiga rotulo="Rodapé" texto={cartaz.rodape} padrao={RODAPE_PADRAO_DO_CARTAZ} max={TEXTO_DO_CARTAZ_MAX} onChange={(rodape) => mudarCartaz((atual) => ({ ...atual, rodape }))} />
          <TextoQueLiga rotulo="Moeda" texto={cartaz.moeda} padrao={EXEMPLO_DE_MOEDA} max={MOEDA_DO_CARTAZ_MAX} onChange={(moeda) => mudarCartaz((atual) => ({ ...atual, moeda }))} />
          <CampoCor
            rotulo={`Tinta: ${cartaz.tinta === null ? 'o tom escuro do papel' : (TINTAS_DO_CARTAZ.find((tinta) => tinta.valor === cartaz.tinta)?.nome ?? 'própria').toLocaleLowerCase('pt-BR')}`}
            opcoes={TINTAS_DO_CARTAZ}
            valor={cartaz.tinta ?? ''}
            onChange={(tinta) => mudarCartaz((atual) => ({ ...atual, tinta }))}
            onPadrao={() => mudarCartaz((atual) => ({ ...atual, tinta: null }))}
          />
          <h4 className="doc-cartaz__sub">Desgaste do papel</h4>
          <CampoSeg
            rotulo="Manchas"
            opcoes={OPCOES_DAS_MANCHAS}
            valor={String(desgaste.manchas)}
            onChange={(valor) => {
              const manchas = MANCHAS_DO_PAPEL.find((nivel) => String(nivel) === valor)
              if (manchas !== undefined) mudarDesgaste({ manchas })
            }}
          />
          <CampoLiga rotulo="Borda queimada" ligado={desgaste.bordaQueimada} onChange={(bordaQueimada) => mudarDesgaste({ bordaQueimada })} />
          <CampoLiga rotulo="Dobras" ligado={desgaste.dobras} onChange={(dobras) => mudarDesgaste({ dobras })} />
          <CampoLiga rotulo="Rasgos" ajuda="Um canto e um lado rasgados" ligado={desgaste.rasgos} onChange={(rasgos) => mudarDesgaste({ rasgos })} />
        </div>
      </details>
    </section>
  )
}

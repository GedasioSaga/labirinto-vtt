import { useRef, useState } from 'react'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { EscolhaDoAcervo } from '../livro/conteudo/EscolhaDoAcervo'
import '../livro/conteudoDoObjeto.css'

/**
 * A CHAVE TIRADA DO ACERVO (ideia 8, 27/12/2026), ao lado do campo "Abre com o item": a mesma escolha do baú, num clique. Só preenche
 * o NOME: é ele que a tranca confere na mochila (`lib/doorKey.ts`), e assim a chave dada antes também abre.
 */
export function ChaveDoAcervo({ chave, aoEscolher }: { chave: string; aoEscolher: (nome: string) => void }) {
  const naTranca = useAcervoDeItensStore((s) => s.itens.find(({ nome }) => nome === chave)?.id)
  const [escolhendo, setEscolhendo] = useState(false)
  const [anuncio, setAnuncio] = useState('')
  const botao = useRef<HTMLButtonElement>(null)
  const busca = useRef<HTMLInputElement>(null)
  const fechar = () => {
    setEscolhendo(false)
    botao.current?.focus()
  }
  return (
    <div className="lb-conteudo">
      <div className="lb-conteudo__acoes">
        <button ref={botao} type="button" className="lb-conteudo__bt" aria-haspopup="dialog" aria-expanded={escolhendo} onClick={() => setEscolhendo(!escolhendo)}>
          Escolher do acervo
        </button>
      </div>
      {escolhendo && (
        <EscolhaDoAcervo
          quantos={new Map<string, number>(naTranca === undefined ? [] : [[naTranca, 1]])}
          cheioDeTipos={false}
          tiposMax={1}
          noObjeto="na tranca"
          poe="usa como chave"
          desenho="nada"
          ultimoPosto={null}
          buscaRef={busca}
          aoPor={(item) => {
            aoEscolher(item.nome)
            setAnuncio(`A tranca abre com ${item.nome}.`)
            fechar()
          }}
          aoFechar={fechar}
          anunciar={setAnuncio}
        />
      )}
      <p className="gr-sr" role="status">
        {anuncio}
      </p>
    </div>
  )
}

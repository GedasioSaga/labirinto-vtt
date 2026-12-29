import { useId } from 'react'
import { comChaveNoConteudo } from '../../../lib/conteudoDoObjeto'
import type { ConteudoDoObjeto } from '../../../types/map'
import { ChaveDoAcervo } from '../../abreEFecha/ChaveDoAcervo'

/**
 * "ABRE COM O ITEM" na ficha do que se abre (29/12/2026), junto da senha: o jogador só abre com o item na mochila. É o nome que a
 * tranca confere, como na porta. O mestre abre sempre, e quem tenta sem ela lê só "Está trancado."
 */
export function ChaveDoObjetoFicha({ conteudo, mudar }: { conteudo: ConteudoDoObjeto; mudar: (novo: ConteudoDoObjeto) => void }) {
  const id = useId()
  const chave = conteudo.abreCom ?? ''
  const usar = (nome: string) => {
    const novo = comChaveNoConteudo(conteudo, nome)
    if (novo.abreCom !== conteudo.abreCom) mudar(novo)
  }
  return (
    <section className="lb-conteudo__secao" aria-labelledby={`${id}-titulo`} data-flip="chave">
      <div className="lb-conteudo__secao-cab">
        <span id={`${id}-titulo`}>Chave</span>
      </div>
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${id}-nome`}>
          Abre com o item
        </label>
        <input
          id={`${id}-nome`}
          className="lb-input"
          type="text"
          maxLength={120}
          placeholder="Sem chave"
          defaultValue={chave}
          key={chave}
          aria-describedby={`${id}-dica`}
          onBlur={(evento) => usar(evento.target.value)}
          onKeyDown={(evento) => evento.key === 'Enter' && evento.currentTarget.blur()}
        />
        <p className="lb-field__hint" id={`${id}-dica`}>
          {chave === '' ? 'Vazio, abre sem chave.' : 'O nome igual ao da mochila. Quem tenta sem ela lê só “Está trancado.”'}
        </p>
        <ChaveDoAcervo chave={chave} aoEscolher={usar} />
      </div>
    </section>
  )
}

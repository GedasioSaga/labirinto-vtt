import { NOME_DO_TIPO } from '../../regras/lugares/nomes'
import { useFerramentaDosLugares } from '../../stores/ferramentaDosLugares'
import { porACena } from '../../stores/lugares/fazerOLugar'
import { meioDaTela } from '../../stores/lugares/naTela'
import { TIPOS_DE_CENA, type TipoDeCena } from '../../types/mapa/lugares'
import { HORAS } from '../lugares/EscolhasDaIndustria'
import { O_QUE_TRAZ } from '../lugares/temas'
import './ceu.css'

/** Uma cena pronta: dois botões, um por hora. Um Ctrl+Z tira tudo. */
function CenaPronta({ tipo }: { readonly tipo: TipoDeCena }) {
  const id = `lb-cena-${tipo}`
  return (
    <div className="lb-field">
      <span className="lb-label" id={id}>{NOME_DO_TIPO[tipo]} {tipo === 'bairroDoGerador' ? 'pronto' : 'pronta'}</span>
      <div className="ceu-exemplo" role="group" aria-labelledby={id}>
        {HORAS.map(({ id: hora, nome }) => (
          <button key={hora} type="button" className="lb-btn lb-btn--block" onClick={() => void porACena(tipo, hora, meioDaTela())}>{nome}</button>
        ))}
      </div>
      <p className="lb-field__hint">{O_QUE_TRAZ[tipo]} Entra no terreno livre mais perto do meio da tela, e Ctrl+Z tira tudo.</p>
    </div>
  )
}

/** As cenas prontas da ferramenta Chão: a base no céu, a base de transmissão, a quadra dieselpunk e o bairro do gerador. São os mesmos lugares do tema Cenas de "Lugares prontos". */
export function CenasProntas() {
  const recado = useFerramentaDosLugares((s) => s.recado)
  return (
    <>
      {TIPOS_DE_CENA.map((tipo) => <CenaPronta key={tipo} tipo={tipo} />)}
      <p className="lb-field__hint">Depois de postas, elas ficam em Lugares prontos, na ferramenta Objeto.</p>
      <p className="lb-field__hint" role="status">{recado}</p>
    </>
  )
}

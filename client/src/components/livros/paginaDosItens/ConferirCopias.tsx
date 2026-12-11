import { useMemo, useState } from 'react'
import type { EntradaDaBiblioteca } from '../../../lib/livros/paginasDaBiblioteca'
import { ensaiarCopias, type EscolhaDaCopia } from '../../../lib/mochila/efeitoNasCopias'
import type { Personagem } from '../../../lib/personagem'
import { decidirCopias } from '../../../stores/itensNaFonte'
import { mensagemDoErro } from './darETirar'

/**
 * F6 (itens numa fonte só, ARMAS-FONTE-UNICA §9): a cópia que já segue o Acervo
 * segue sozinha (ao salvar a coisa e ao abrir a pasta). Aqui só o conflito, que
 * nunca é decidido sem o mestre: a vaga dada antes de o item ter este efeito, ou
 * a que tem um efeito que o item não tem mais. A lista vem antes de gravar.
 */
export function ConferirCopias({ acervo, personagens }: { acervo: Extract<EntradaDaBiblioteca, { acervo: unknown }>['acervo']; personagens: readonly Personagem[] }) {
  const [conferindo, setConferindo] = useState(false)
  const [feito, setFeito] = useState<string | null>(null)
  const conflitos = useMemo(() => ensaiarCopias(personagens, [acervo]).filter((copia) => copia.caso !== 'segue'), [personagens, acervo])
  if (conflitos.length === 0) return feito === null ? null : <p className="mu-item__efeito" role="status">{feito}</p>
  const porFicha = new Map<string, number>()
  for (const copia of conflitos) porFicha.set(copia.personagemNome, (porFicha.get(copia.personagemNome) ?? 0) + 1)
  const quem = [...porFicha].map(([nome, vagas]) => (vagas > 1 ? `${nome} (${vagas} vagas)` : nome)).join(', ')
  const frase = acervo.efeito === undefined ? `Têm um efeito que este item não tem mais: ${quem}.` : `Dadas antes de o item ter este efeito: ${quem}.`
  const decidir = async (escolha: EscolhaDaCopia) => {
    setConferindo(false)
    try {
      const vagas = await decidirCopias(acervo, escolha)
      if (escolha === 'acervo') setFeito(`${vagas} ${vagas === 1 ? 'cópia segue' : 'cópias seguem'} o Acervo.`)
      else setFeito(`${vagas} ${vagas === 1 ? 'vaga separada: não é mais cópia' : 'vagas separadas: não são mais cópias'} deste item.`)
    } catch (erro) {
      setFeito(`Não deu para gravar: ${mensagemDoErro(erro)}`)
    }
  }
  if (!conferindo) {
    return (
      <button type="button" className="mu-bt mu-bt--p mu-bt--fantasma" onClick={() => setConferindo(true)}>
        Conferir as cópias diferentes ({conflitos.length})
      </button>
    )
  }
  return (
    <div className="mu-item__copias" role="group" aria-label="Conferir as cópias diferentes do Acervo">
      <p className="mu-item__efeito">{frase}</p>
      <span className="mu-item__acoes">
        <button type="button" className="mu-bt mu-bt--p mu-bt--fantasma" onClick={() => setConferindo(false)}>
          Depois
        </button>
        <button type="button" className="mu-bt mu-bt--p mu-bt--fantasma" title="A vaga fica como está e deixa de ser cópia deste item" onClick={() => void decidir('separar')}>
          Separar
        </button>
        <button type="button" className="mu-bt mu-bt--p" onClick={() => void decidir('acervo')}>
          Seguir o Acervo
        </button>
      </span>
    </div>
  )
}

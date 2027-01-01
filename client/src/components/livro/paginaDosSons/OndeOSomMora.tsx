import { useState } from 'react'
import { NOME_DE_SOM_MAX, parteDe, PARTES_DOS_SONS, type BibliotecaDeSons, type ParteDosSons } from '../../../lib/sons/biblioteca'
import { useBibliotecaDeSonsStore } from '../../../stores/bibliotecaDeSonsStore'
import { Botao } from '../../grimorio/Botao'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { CampoSel } from '../../grimorio/CampoTexto'
import { impedimentoDaLoja } from './bibliotecaNaPagina'
import { IconeNota, IconeOnda } from './iconesDosSons'

/* Onde um som mora: a parte (Música ou Efeito sonoro) e a categoria. No lápis e no formulário do YouTube. */

const SEM_PASTA = 'sem'
const NOVA_PASTA = 'nova'

/** O tipo de UM som. */
const TIPO_DO_SOM: Record<ParteDosSons, string> = { musicas: 'Música', efeitos: 'Efeito sonoro' }

export function EscolhaDoTipo({ parte, onEscolher }: { parte: ParteDosSons; onEscolher: (parte: ParteDosSons) => void }) {
  return (
    <CampoSeg
      rotulo="Tipo"
      opcoes={PARTES_DOS_SONS.map((qual) => ({ valor: qual, rotulo: TIPO_DO_SOM[qual], icone: qual === 'musicas' ? <IconeNota /> : <IconeOnda /> }))}
      valor={parte}
      onChange={onEscolher}
    />
  )
}

/**
 * Só as categorias da parte do som: a de outra parte não serve (o som e a categoria moram juntos). Quem usa dá a parte como `key`:
 * trocou de parte, o nome da categoria nova pela metade some. `onImpedido` = a loja não aceita mudança agora, na frase dela. `onEscrever` = o nome
 * da categoria nova enquanto ela não foi criada, para quem guarda o som criar a categoria junto.
 */
export function EscolhaDaCategoria({
  biblioteca,
  parte,
  pastaId,
  onEscolher,
  onImpedido,
  onEscrever,
}: {
  biblioteca: BibliotecaDeSons
  parte: ParteDosSons
  pastaId: string | null
  onEscolher: (pastaId: string | null) => void
  onImpedido: (motivo: string) => void
  onEscrever?: (nome: string) => void
}) {
  const [nova, guardarNova] = useState<string | null>(null)
  const setNova = (nome: string | null) => {
    guardarNova(nome)
    onEscrever?.(nome ?? '')
  }
  const [erro, setErro] = useState<string | null>(null)
  const pastas = biblioteca.pastas.filter((pasta) => parteDe(pasta) === parte).sort((a, b) => a.ordem - b.ordem)
  const opcoes = [{ valor: SEM_PASTA, rotulo: 'Sem categoria' }, ...pastas.map((pasta) => ({ valor: pasta.id, rotulo: pasta.nome })), { valor: NOVA_PASTA, rotulo: 'Nova categoria…' }]

  const escolher = (valor: string) => {
    setErro(null)
    if (valor === NOVA_PASTA) {
      setNova('')
      return
    }
    setNova(null)
    onEscolher(valor === SEM_PASTA ? null : valor)
  }

  const criar = () => {
    const pasta = useBibliotecaDeSonsStore.getState().criarPasta(nova ?? '', parte)
    if (pasta === null) {
      const impedimento = impedimentoDaLoja()
      if (impedimento !== null) onImpedido(impedimento)
      else setErro(`Use um nome de 1 a ${NOME_DE_SOM_MAX} caracteres (no máximo 50 categorias nas duas partes).`)
      return
    }
    setErro(null)
    setNova(null)
    onEscolher(pasta.id)
  }

  return (
    <>
      <CampoSel rotulo="Categoria" opcoes={opcoes} valor={nova !== null ? NOVA_PASTA : (pastaId ?? SEM_PASTA)} onChange={escolher} />
      {nova !== null && (
        <div className="lb-sons-editor__nova-pasta">
          <input
            className="gr-entrada"
            type="text"
            autoComplete="off"
            aria-label="Nome da nova categoria"
            maxLength={NOME_DE_SOM_MAX}
            value={nova}
            onChange={(evento) => setNova(evento.currentTarget.value)}
            onKeyDown={(evento) => {
              if (evento.key !== 'Enter') return
              evento.preventDefault()
              criar()
            }}
          />
          <Botao tamanho="p" onClick={criar}>
            Criar categoria
          </Botao>
        </div>
      )}
      {erro !== null && (
        <p className="lb-sons__nota lb-sons__nota--erro" role="alert">
          {erro}
        </p>
      )}
    </>
  )
}

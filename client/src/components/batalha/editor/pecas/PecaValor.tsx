import { chaveDoValor, NOME_CURTO_MAX, NOMES_QUE_NAO_SAO_VALOR, VALOR_DA_FICHA_MAX, VALORES_MAX, type ValorDaPeca } from '../../../../lib/batalha/mecanica/pecas'
import { valoresDaFicha } from '../../../../lib/batalha/valoresDaFicha'
import { Frase, Mais, Nota, Numero, Texto, TextoCurto, Tirar } from './controlesDaPeca'
import type { PropsDaPeca } from './registro'

/** Os nomes do "Mais um valor" (só letras: o leitor recusa número no nome), o primeiro livre. */
const NOMES_NOVOS = ['Valor', 'Bônus', 'Nível', 'Grau', 'Poder', 'Reserva']

/** O nome que o leitor aceita: só letras e espaços, fora das palavras que a fórmula já lê. */
function motivoDoNome(nome: string): string | null {
  const limpo = nome.trim()
  if (limpo === '') return 'Dê um nome ao valor.'
  if (!/^[\p{L} ]+$/u.test(limpo)) return `"${limpo}": só letras e espaços (a fórmula lê palavras).`
  if (NOMES_QUE_NAO_SAO_VALOR.includes(chaveDoValor(limpo))) return `"${limpo}" a fórmula já lê: escolha outro nome.`
  return null
}

/**
 * VALORES DA FICHA (kit magnético, docs/design/kit-magnetico/PLANO.md D8): números com nome ("Campo 2",
 * "Proficiência em Fruta 1") que toda técnica da ficha lê na hora, pelo nome: na CD, no dano e na cura
 * ("10 + Proficiência em Fruta + mod(Espírito)"), e no alcance e no tamanho da área ("do valor Campo").
 * Mudar o número aqui muda todas, sem editar nenhuma.
 */
export function PecaValor({ peca, aoMudar, arredores }: PropsDaPeca<'valor'>) {
  const trocar = (indice: number, valor: ValorDaPeca): void => aoMudar({ ...peca, valores: peca.valores.map((atual, outro) => (outro === indice ? valor : atual)) })
  // O primeiro nome da ficha vence (`valoresDaFicha`): o editor avisa o que já existe noutra técnica.
  const daFicha = arredores === undefined ? [] : valoresDaFicha(arredores.personagem)
  const meus = new Set(peca.valores.map((valor) => chaveDoValor(valor.nome)))
  const repetidos = peca.valores.filter((valor, indice) => peca.valores.findIndex((outro) => chaveDoValor(outro.nome) === chaveDoValor(valor.nome)) !== indice)
  const deOutra = daFicha.filter((valor) => meus.has(chaveDoValor(valor.nome)) && !peca.valores.some((meu) => meu.nome.trim() === valor.nome && meu.n === valor.n))
  return (
    <>
      {peca.valores.map((valor, indice) => {
        const motivo = motivoDoNome(valor.nome)
        return (
          <Frase key={indice}>
            <TextoCurto rotulo={`Nome do valor ${indice + 1}`} valor={valor.nome} maximo={NOME_CURTO_MAX} placeholder="Campo" onChange={(nome) => trocar(indice, { ...valor, nome })} />
            <Texto>vale</Texto>
            <Numero rotulo={`Número de ${valor.nome.trim() || `valor ${indice + 1}`}`} valor={valor.n} minimo={0} maximo={VALOR_DA_FICHA_MAX} onChange={(n) => trocar(indice, { ...valor, n })} />
            {peca.valores.length > 1 && <Tirar rotulo={`Tirar ${valor.nome.trim() || `valor ${indice + 1}`}`} onClick={() => aoMudar({ ...peca, valores: peca.valores.filter((_, outro) => outro !== indice) })} />}
            {motivo !== null && <Nota>{motivo}</Nota>}
          </Frase>
        )
      })}
      {peca.valores.length < VALORES_MAX && (
        <Mais fantasma onClick={() => aoMudar({ ...peca, valores: [...peca.valores, { nome: NOMES_NOVOS.find((nome) => !meus.has(chaveDoValor(nome))) ?? 'Outro', n: 1 }] })}>
          Mais um valor
        </Mais>
      )}
      {repetidos.length > 0 && <Nota>Dois valores com o mesmo nome: a técnica não salva assim.</Nota>}
      {deOutra.length > 0 && <Nota>Já existe noutra técnica da ficha: {deOutra.map((valor) => `${valor.nome} ${valor.n}`).join(', ')}. Vale o primeiro.</Nota>}
      <Nota>As técnicas leem pelo nome, na hora: "10 + {peca.valores[0]?.nome.trim() || 'Campo'}" na CD, e "do valor" no alcance e na área.</Nota>
    </>
  )
}

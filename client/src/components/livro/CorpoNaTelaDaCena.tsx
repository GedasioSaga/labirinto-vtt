import { useId } from 'react'
import { corpoParaOFio, type CorpoNaTela } from '../../regras/corpoNaTela'
import { useAdventureStore } from '../../stores/adventureStore'
import { corpoNaTelaQueVale, useCorpoPorPadrao } from '../../stores/corpoNaTelaPadraoStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { CorpoNaTelaSection, efeitosLigados } from '../CorpoNaTelaSection'
import { Botao } from '../grimorio/Botao'
import { classes } from '../grimorio/comum'
import { Nota } from '../grimorio/Nota'
import { Toggle } from '../Toggle'
import { FichaDaPagina } from './FichaDaPagina'

const SECAO = 'corpo-na-tela'

const TEXTOS = {
  titulo: 'O corpo na tela',
  nadaLigado: 'Nada ligado',
  padrao: 'Ligar por padrão',
  semEfeito: 'Ligue um efeito aqui em cima para poder guardar.',
  oferta: 'Guarda estas escolhas neste computador e usa em toda aventura que ainda não escolheu as dela, nova ou antiga.',
  guardado: 'Toda aventura que ainda não escolheu as dela usa estas escolhas, neste computador.',
  guardarEstas: 'Guardar estas',
  mudou: 'Ficou na página Cena: O corpo na tela.',
  abrir: 'Abrir',
} as const

const LISTA = new Intl.ListFormat('pt-BR')

/** "Vida baixa e Bêbado"; nada aceso = "Nada ligado". */
function resumoDoCorpo(corpo: CorpoNaTela | null | undefined): string {
  const nomes = efeitosLigados(corpo ?? undefined)
  return nomes.length === 0 ? TEXTOS.nadaLigado : LISTA.format(nomes)
}

/** Por que o padrão guardado não é o que se vê aqui; com os mesmos nomes acesos, a diferença está nas forças. */
function padraoDiferente(padrao: CorpoNaTela, corpo: CorpoNaTela | undefined): string {
  const qual = resumoDoCorpo(padrao)
  return `${qual === resumoDoCorpo(corpo) ? 'O padrão guardado tem outros números' : `O padrão guardado é outro: ${qual}`}. Esta aventura fica com as escolhas dela.`
}

/** As mesmas escolhas na tela da jogadora: a força de um efeito desligado não conta. */
function mesmasEscolhas(a: CorpoNaTela | null | undefined, b: CorpoNaTela | null | undefined): boolean {
  return JSON.stringify(corpoParaOFio(a)) === JSON.stringify(corpoParaOFio(b))
}

/**
 * O CORPO NA TELA na página Cena (24/12/2026; antes, na página Grupo): vida baixa, veneno e bêbado, da aventura toda, e a
 * chave que faz delas o padrão deste computador (`stores/corpoNaTelaPadraoStore.ts`).
 */
export function CorpoNaTelaDaCena() {
  const dicaId = useId()
  const padrao = useCorpoPorPadrao((s) => s.padrao)
  const corpo = useAdventureStore((s) => corpoNaTelaQueVale(s.adventure, padrao))
  const { guardar, esquecer } = useCorpoPorPadrao.getState()
  const temEfeito = corpoParaOFio(corpo) !== null
  const outrasEscolhas = padrao !== null && !mesmasEscolhas(padrao, corpo)
  const semPadrao = temEfeito ? TEXTOS.oferta : TEXTOS.semEfeito
  const dica = padrao === null ? semPadrao : outrasEscolhas ? padraoDiferente(padrao, corpo) : TEXTOS.guardado
  return (
    <FichaDaPagina id={SECAO} titulo={TEXTOS.titulo} icone="pulso" padrao={false} lazy resumo={resumoDoCorpo(corpo)}>
      <CorpoNaTelaSection corpo={corpo} onChange={(novo) => useAdventureStore.getState().setCorpoNaTela(novo)} />
      <div className="lb-field lb-corpo__padrao">
        <Toggle
          label={TEXTOS.padrao}
          checked={padrao !== null}
          disabled={padrao === null && !temEfeito}
          describedBy={dicaId}
          onChange={(liga) => (liga && corpo !== undefined ? guardar(corpo) : esquecer())}
        />
        <p id={dicaId} className={classes('lb-field__hint', outrasEscolhas && 'lb-field__hint--fixa')}>
          {dica}
        </p>
        {outrasEscolhas && temEfeito && corpo !== undefined && (
          <Botao tamanho="p" onClick={() => guardar(corpo)}>
            {TEXTOS.guardarEstas}
          </Botao>
        )}
      </div>
    </FichaDaPagina>
  )
}

/** Quem procura no lugar antigo (página Grupo): a frase que leva à ficha, já aberta e com o foco nela. */
export function OndeFicouOCorpoNaTela() {
  const ir = (peloPonteiro: boolean) => {
    useLivroDoMestreStore.getState().abrirPagina('cena', peloPonteiro)
    requestAnimationFrame(() => {
      const cabecalho = document.querySelector<HTMLElement>(`.gr-folha[data-pagina="cena"] [data-secao="${SECAO}"] .gr-ficha__cab`)
      if (cabecalho?.getAttribute('aria-expanded') === 'false') cabecalho.click()
      cabecalho?.focus()
    })
  }
  return <Nota ir={{ rotulo: TEXTOS.abrir, onClick: (evento) => ir(evento.detail > 0) }}>{TEXTOS.mudou}</Nota>
}

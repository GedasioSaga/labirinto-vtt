# client/src/preludio: o Prelúdio (preparação da sessão)

Tela cheia dentro do app (`TelaDoPreludio.tsx`) ou janela própria (`janela/`). É do mestre: nada daqui vai à mesa por conta própria. As regras sem tela e os arquivos ficam em `lib/preparo/` (`disco.ts`, `tipos.ts`); o que a jogadora recebe sai só de `lib/preparo/pacoteDoJogador.ts` e `mesa/`.

## O que mora aqui
- `estado/preludio.ts`: a loja (verbetes, campanhas, o `Lugar` aberto, o salvar automático). Está perto do teto de 1.000 linhas: assunto novo nasce em arquivo próprio (`estado/ligacoes.ts`, `estado/teia.ts`).
- `enciclopedia/`, `escrita/`, `sessoes/`, `quadro/` (tldraw), `tempo/` (linha do tempo), `teia/`, `revelar/`, `mesa/`, `janela/`.
- Página nova do Prelúdio: um `Lugar` em `estado/preludio.ts` (`mesmoLugar`, `lugarDeCima`, `verbeteDoLugar`), o nome dele em `rotuloDe` e a tela em `TelaDoPreludio.tsx`, o item em `Lado.tsx`. A lista de sessões cresce: o que é para ser achado fica acima dela.

## As ligações (25/12/2026)
- Uma lista só, `preparo/ligacoes.json`, para o verbete, o quadro e a Teia. Na memória: `useLigacoes`. Toda mudança passa por `mudarLigacoes` (`estado/mudarLigacoes.ts`): relê o disco, muda, grava na hora e avisa a outra janela.
- A pergunta "como um se liga ao outro" é uma só: `ligacoes/PerguntaDaLigacao.tsx` (flutua sobre o quadro e a Teia; `encaixada` no verbete e no painel do fio).
- `segredo` = só do mestre. Mesmo a ligação revelada não vai à mesa nesta etapa: `montarPreludioDaMesa` não passa `ligacoes` (provas em `lib/preparo/teia.test.ts` e `mesa/nemONomeChega.test.ts`).

## A linha do tempo
- Em "Todas" abre a campanha que tem conteúdo (`campanhaParaAbrir`). O primeiro evento cria a era "Era atual". O verbete chega nela pelo bloco "Na linha do tempo" (`tempo/pedidoNaLinha.ts`: o pedido vale uma abertura).

## A Teia (`teia/`)
- Quem está na parede: quem tem ligação ou lugar guardado (`lib/preparo/teia.ts`, `montarTeia`). O lugar de cada rosto é de `lib/preparo/posicoesDaTeia.ts` (sem sorteio; quem já tem lugar não sai) e fica em `preparo/teia.json`, no campo `posicoes`; as do Grimório (`porEscopo`) são o ponto de partida e a reimportação não toca nas nossas.
- `Parede.tsx` cuida dos gestos e do teclado; `controleDaParede.ts` mexe no DOM a cada quadro. Posição, vista e curva dos fios NÃO passam pelo React: com 200 rostos, custaria o quadro.
- Com um rosto escolhido os lugares são emprestados (os ligados vêm para perto): arrastar anda a parede e não muda o lugar de ninguém.
- Cor e traço de cada tipo: `estiloDoTipo`, só pelo nome do tipo. Tracejado é só da secreta.
- "Como a jogadora vê" monta o pacote dela com `montarPacoteDoJogador`, para o mestre conferir. Não é uma página dela.

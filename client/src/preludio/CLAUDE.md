# client/src/preludio: o Prelúdio (preparação da sessão)

Tela cheia dentro do app (`TelaDoPreludio.tsx`), painel ao lado do mapa (`aoLado/`) ou janela própria (`janela/`). É do mestre: nada daqui vai à mesa por conta própria. As regras sem tela e os arquivos ficam em `lib/preparo/` (`disco.ts`, `tipos.ts`); o que a jogadora recebe sai só de `lib/preparo/pacoteDoJogador.ts` e `mesa/`.

## O que mora aqui
- `estado/preludio.ts`: a loja (verbetes, campanhas, o `Lugar` aberto, o salvar automático). Está perto do teto de 1.000 linhas: assunto novo nasce em arquivo próprio (`estado/ligacoes.ts`, `estado/teia.ts`).
- Duas janelas mudam o mesmo verbete ao mesmo tempo (a do Prelúdio e o Livro do mestre). Verbete e linha do tempo gravam por `estado/gravarJunto.ts`: relê o disco sob a trava, junta campo por campo (`lib/preparo/juntarMudancas.ts`) e só então grava. Nunca grave por cima o objeto inteiro da memória. O mesmo campo mudado nas duas fica com quem grava por último; o mesmo parágrafo de um texto fica com as DUAS versões (`lib/preparo/juntarTextos.ts`), com aviso (`AvisoDasDuasVersoes.tsx`): texto escrito nunca some calado.
- O editor de texto acompanha a memória (`editor/textoQueVeioDeFora.ts`): o que chega de outra tela entra no texto que está à vista. Editor novo com estado próprio precisa fazer o mesmo, senão a tecla seguinte grava o velho por cima.
- `enciclopedia/`, `escrita/`, `sessoes/`, `quadro/` (tldraw), `tempo/` (linha do tempo), `teia/`, `fluxo/`, `parede/` (vista e gestos que a Teia e o Fluxo dividem), `revelar/`, `mesa/`, `janela/`, `aoLado/`.
- Página nova do Prelúdio: um `Lugar` em `estado/preludio.ts` (`mesmoLugar`, `lugarDeCima`, `verbeteDoLugar`), o nome dele em `rotuloDe` (`trilha.ts`), a tela em `Palco.tsx` (que a tela cheia, a janela e o painel dividem), a leitura em `estado/lugar.ts` (sem ela não compila, e a página não iria de uma tela para a outra) e o item em `Lado.tsx`. A lista de sessões cresce: o que é para ser achado fica acima dela.

## As ligações (25/12/2026)
- Uma lista só, `preparo/ligacoes.json`, para o verbete, o quadro e a Teia. Na memória: `useLigacoes`. Toda mudança passa por `mudarLigacoes` (`estado/mudarLigacoes.ts`): relê o disco, muda, grava na hora e avisa a outra janela.
- A pergunta "como um se liga ao outro" é uma só: `ligacoes/PerguntaDaLigacao.tsx` (flutua sobre o quadro e a Teia; `encaixada` no verbete e no painel do fio).
- `segredo` = só do mestre. Mesmo a ligação revelada não vai à mesa nesta etapa: `montarPreludioDaMesa` não passa `ligacoes` (provas em `lib/preparo/teia.test.ts` e `mesa/nemONomeChega.test.ts`).

## A linha do tempo
- Em "Todas" abre a campanha que tem conteúdo (`campanhaParaAbrir`). O primeiro evento cria a era "Era atual". O verbete chega nela pelo bloco "Na linha do tempo" (`tempo/pedidoNaLinha.ts`: o pedido vale uma abertura).

## A Teia (`teia/`)
- Quem está na parede: quem tem ligação ou lugar guardado (`lib/preparo/teia.ts`, `montarTeia`). O lugar de cada rosto é de `lib/preparo/posicoesDaTeia.ts` (sem sorteio; quem já tem lugar não sai) e fica em `preparo/teia.json`, no campo `posicoes`; as do Grimório (`porEscopo`) são o ponto de partida e a reimportação não toca nas nossas.
- `Parede.tsx` cuida dos gestos e do teclado; `controleDaParede.ts` mexe no DOM a cada quadro. Posição, vista e curva dos fios NÃO passam pelo React: com 200 rostos, custaria o quadro.
- Arrastar um rosto vale sempre e guarda o lugar (26/12/2026). Clicar só acende as ligações: ninguém sai do lugar e a vista não anda. O empréstimo é o botão "Juntar em volta" (`juntos` em `Teia.tsx`, sem gravar); quem for arrastado nesse meio tempo fica onde se soltou.
- Shift leva os ligados junto; Shift no vazio é o laço, e no rosto marca mais um. No teclado as setas movem, e Ctrl com seta anda para outro rosto.
- Toda mudança de lugar passa por `moverNaTeia` (`estado/mudarLugares.ts`): um passo por gesto no desfazer, grava e avisa a outra janela. Desfazer aqui não leva quem a outra janela moveu depois.
- Largar não esconde ninguém: `lib/preparo/semCobrir.ts` acha o ponto livre mais perto. O retrato é uma `<img>`, e sem o `onDragStart` da parede o navegador o levaria embora e cancelaria o arrasto.
- Cor e traço de cada tipo: `estiloDoTipo`, só pelo nome do tipo. Tracejado é só da secreta.
- "Como a jogadora vê" monta o pacote dela com `montarPacoteDoJogador`, para o mestre conferir. Não é uma página dela.

## O Fluxo da sessão (`fluxo/`, 25/12/2026)
- É a aba `fluxo` da sessão, tela própria (o porquê está no plano de 25/12). Mora no verbete dela, em `sessao.fluxo` (`caixas`, `setas`, `caminho`): vai à lixeira, à cópia e à outra janela com a sessão. É só do mestre: nada dele vai à mesa (iscas em `mesa/nemONomeChega.test.ts`).
- A regra é pura: `lib/preparo/fluxo.ts` (mudar, e `noJogo`: agora, a seguir, apagadas), `arrumarFluxo.ts` (o Arrumar e o lugar da próxima) e `setaDoFluxo.ts` (a curva). Toda mudança passa por `mudarFluxo` (`estado/fluxo.ts`), que guarda o desfazer; `junto` emenda as letras de um nome. O desfazer é desta janela, e o que chega da outra ("Foi por aqui" no Livro) entra em cada passo guardado em vez de apagá-los (`reassentar`): desfazer aqui nunca desfaz o de lá.
- A caixa guarda só endereço: `cena` (Cena e Encontro) e `verbetes` (Pista: um; Encontro: quem está nele). Abrir o mapa, revelar e pôr no mapa são os botões de sempre. O nome se escreve na própria caixa; vazio, ela mostra o nome vivo do que está ligado.
- `controleDaFolha.ts` mexe no DOM a cada quadro, como na Teia; o React só desenha quando algo muda. Cada seta se redesenha uma vez por quadro (`depoisDeMover`); com uma caixa só na mão, também as que ela tampa ou deixa de tampar (`quemMudaCom`). O "Ver tudo" conta as caixas, as curvas e o que está escrito nelas (`vistaDeTudo`).
- A seta nunca passa por trás de outra caixa, e o que está escrito nela fica à vista: `desenharSeta` tenta caminhos do mais simples ao mais comprido e fica com o primeiro livre. Caminho novo entra em `caminhos`, com a prova em `setaDoFluxo.test.ts`. Com as caixas amontoadas pode não haver caminho livre: a seta sai `apertada`, a folha oferece "Arrumar" num aviso que some sozinho e se desliga ao lado dela, e nem assim o que está escrito cobre uma caixa.
- Quem prende o ponteiro é a caixa, e não a folha: com a folha, o duplo clique não chegava à caixa. Letra solta é atalho ou começo de nome? Quem decide é `digitarONome.ts`: a tecla sozinha é atalho e vale na hora; outra letra logo atrás dela (400 ms) mostra que era nome, e o atalho se desfaz. Os pares que nenhum nome começa (`DOIS_ATALHOS`: P e P, 4 e N) continuam dois atalhos.
- Verbete na Lixeira não chega aos jogadores: a caixa avisa, o Revelar fica parado com o motivo e `TrazerDaLixeira` o traz de volta ali mesmo.
- `CaminhoDoGrupo.tsx` (agora e a seguir) é um só, ao lado da folha e no Roteiro do Livro. O que foi jogado vai à linha do tempo por `estado/acontecidosDoFluxo.ts`, com o id `ev-<caixa>`: levar de novo não repete.

## O quadro (`quadro/`, 27/12/2026)
- Abre em partes (`montagemEmPartes.ts`): a tela, as barras do tldraw, depois as formas em levas. Nada que meça ou desenhe forma pode rodar para o quadro inteiro numa tarefa só: a moldura mede o nome quando entra (`molduraDoQuadro.ts`).
- Abrir não grava. O que o quadro ajusta sozinho (a altura do cartão pela imagem) entra por `store.mergeRemoteChanges`, que não agenda gravação nem deixa passo no desfazer.

## Ao lado do mapa (`aoLado/`, 26/12/2026)
- Aparece com o Prelúdio ligado (`preparoLigado`), sem chave própria desde 27/12/2026. Quem nunca abriu o painel continua com os links do mapa na janela própria (`prefereAoLado`).
- Formulário com Salvar próprio chama `useRascunhoAberto` (`estado/rascunhos.ts`), senão a troca de casa ou de página perde o que se digitou. Com rascunho aberto, `ir` e `voltarUmPasso` ficam onde estão (o motivo é o `AvisoDoRascunho.tsx`), "Pôr em janela", "Trazer para cá" e voltar ao menu esperam e dizem por quê, o X da janela avisa uma vez, e fechar o programa pergunta. O que cria algo e vai a ele pergunta `rascunhoSeguraAPagina` antes de criar. O aviso é frase fixa, sem título nem trecho do texto.
- O mesmo Prelúdio, com a mesma loja e as mesmas páginas, num painel do editor: Shift+R ou o botão no alto do mapa. No pacote principal ficam só `PreludioAoLado.tsx` (casca, botão, borda), `estado.ts` e as contas; `ConteudoDoPainel.tsx` baixa na primeira abertura e o tldraw só quando um quadro aparece. Nada em `aoLado/` fora do conteúdo importa página do Prelúdio.
- Fechado, o painel fica montado e escondido (`inert`, com a largura que tinha): é assim que câmera, rolagem e desfazer voltam. Onde abrir é a regra pura `ondeAbrir.ts`: onde estava, o lugar guardado neste computador, ou a sessão do mapa quando ela mudou.
- Um Prelúdio por vez: o quadro não junta o que duas telas desenham. Quem abre a janela passa por `darLugarAJanela` (tira o foco, grava, desmonta) e `mesaDoPreludio.abrir` espera o resto ir ao disco; com a janela aberta, o painel oferece "Trazer para cá", e só abre depois de reler o que ela gravou (`aJanelaSaiu`; prova em `janela/trocarDeLugar.test.ts`). Link do mapa usa `abrirOPreludio`, que vai para onde o mestre usou por último.
- Trocar de tela não troca de lugar, e a regra é uma só nos dois sentidos: a que sai diz `ondeEstou` (o `Lugar` inteiro e o filtro "Campanha"), a que entra faz `irAoLugar` (`janela/irNoPreludio.ts`), e `estado/lugar.ts` confere o que passa pelo fio. Nada de um caso por página. A janela conta onde está a cada mudança (`estou-em`); quando ela fecha, por "Trazer para cá" ou pelo X, `receberDaJanela` entrega o lugar ao painel. Prova, um caso por lugar: `janela/mesmoLugar.test.tsx`. Não viajam a câmera do quadro e do Fluxo, a rolagem nem o que estava escolhido dentro da página.
- Teclas: a que nasce no painel para no `document` (`teclas.ts`), senão o Delete do Fluxo apagaria a peça do mapa. Página do Prelúdio que ouve tecla solta ouve no `document` (nunca na `window`) e pergunta `teclaSemDonoEDaqui`; o Ctrl+Z da página inteira é `parede/useDesfazerPeloTeclado.ts`. Quem diz "Esc cancela" na tela usa `components/useEscDesiste.ts`, que vale com o foco em qualquer lugar.
- Os livros saem da frente quando o mapa ficaria com menos de 640 px (`medidas.ts`, `useLivrosDoPainel.ts`) e voltam ao fechar; a vista anda junto (`useMapaNoMeio.ts`). O que flutua no mapa anda por `--lb-coldir-espaco` (`aoLado.css`).
- As `@media` de tela estreita olham a janela, e não o painel: página nova precisa da versão de uma coluna em `aoLado.css`.

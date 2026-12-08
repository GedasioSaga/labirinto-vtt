# Documento com foto ao lado

Protótipo de 07/12/2026 para o pedido do dono: "nos documentos eu gostaria que desse a opção de adicionar tipo uma imagem ao lado no estilo fotografia [...] em preto e branco e em cores". A referência é uma pilha de fotos antigas, com borda branca larga, beira picotada em ondinhas, papel creme gasto e fotos tortas.

- Protótipo: `prototipo.html` (avulso, sem rede, sem armazenamento; as fotos de exemplo são SVG). Abra pelo navegador e use as três abas: Leitura do jogador, Ficha do mestre e Tela estreita.
- Provas de layout em `provas/`:
  - `1280-leitura-pb-e-cores.png`: os três papéis (Com alfinete, Carta, Pergaminho), em preto e branco e em cores;
  - `1280-ficha-do-mestre.png`: a seção nova no editor;
  - `720-leitura-aberta.png`: a leitura aberta numa janela de 720 px, com a foto em cima do papel.

## Decisões

| Ponto | Escolha | Por quê |
| --- | --- | --- |
| Quantas fotos | Uma por documento, igual em todas as páginas | O pedido fala de "uma imagem ao lado"; a foto é do documento, não da página |
| Como fica presa | Clipe de metal no canto de cima, perto do papel | Cantoneira é coisa de álbum; clipe é o que prende uma foto a um cartaz, carta ou relatório |
| Visual | Borda creme larga, beira picotada, manchas leves, um canto vincado, sombra | É o que a referência mostra |
| Cor | Preto e branco (padrão) ou Cores | O dono pediu os dois. O P&B leva um toque de sépia; o Cores fica dessaturado e quente, para parecer foto revelada e não print de tela |
| Lado | Esquerda ou direita, padrão direita | Na direita a foto não atrapalha o começo da leitura; na esquerda serve a dossiê e ficha de procurado |
| Legenda | Opcional, à mão, na borda de baixo, até 48 letras, no máximo 2 linhas | É o que se escreve atrás ou embaixo de uma foto velha. Vazia = sem legenda |
| Giro | Pequeno, sorteado pelo id do documento | Cada documento tem o seu giro e ele não muda entre aberturas nem entre mestre e jogador |
| Tamanho | 232 px de largura; a imagem fica entre 120 e 280 px de altura, recortada com `object-fit: cover` | Foto vertical ou horizontal cabe sem esticar o papel |
| Tela estreita | Abaixo de cerca de 820 px livres na área de leitura, a foto sobe para cima do papel, no mesmo canto, menor (196 px), com o clipe na borda de baixo | Embaixo, num papel comprido, a foto só aparece no fim e a pista passa batido. Em cima, ela só encosta na margem do papel, antes do título |
| Prévia do mestre | Mesmo arranjo da tela estreita | A coluna do livro é estreita |
| Movimento | Nenhum novo | A foto chega junto com o papel, que já tem a sua entrada. Por isso `animate` e `review-animations` não rodaram |
| Tirar a foto | Age na hora, sem pergunta | Como o resto da ficha, que grava sem Salvar. A foto continua na pasta de mídia, então escolher de novo é rápido |
| Trocar a foto | Mantém cor, lado e legenda | Quem troca a imagem quase sempre quer manter o resto |

## O que a construção precisa mudar no app

1. **`client/src/documentos/tipos.ts`**
   - `CORES_DA_FOTO = ['pb', 'cores'] as const`, `LADOS_DA_FOTO = ['esquerda', 'direita'] as const` e `LEGENDA_DA_FOTO_MAX = 48`;
   - `interface FotoDoDocumento { imagem: string; cor: CorDaFoto; lado: LadoDaFoto; legenda: string }`, em que `imagem` guarda `midia:<id>` como as outras imagens;
   - `ExtrasDoDocumento.foto: FotoDoDocumento | null`, com `foto: null` em `extrasPadrao()`.
2. **`client/src/documentos/leitor.ts`, em `lerExtras`**: ler `foto`. Se a imagem não for uma referência válida (`imagemLida`), a foto vira `null`. Cor ou lado desconhecido volta ao padrão. A legenda é cortada em 48 letras.
3. **`client/src/documentos/resolver.ts`, em `extrasNoFio` (por volta da linha 123)**: incluir `foto` por lista branca (imagem resolvida para a URL da sala, mais `cor`, `lado` e `legenda`). Foto cuja imagem não resolve não vai ao jogador. O protocolo herda o campo sozinho por `lerExtrasDoFio` (`client/src/net/protocoloDoDocumento.ts`), então `protocol.ts` não muda.
4. **`client/src/documentos/Papel.tsx` e `Papel.css`**
   - A foto entra como irmã do `article.papel`, dentro de `.folha`, e não dentro do papel: o `clip-path` do papel recortado cortaria a foto.
   - `.folha--recortada` aplica `drop-shadow` à folha inteira, então o papel precisa de um wrapper próprio para a sombra; senão a foto ganha sombra dupla.
   - A beira picotada é uma `mask` CSS (retângulo interno mais fileiras de meias-elipses com `radial-gradient(closest-side ...)` e `round`). A sombra da foto é um `filter: drop-shadow` no wrapper sem máscara. Copie do protótipo o bloco `.foto` inteiro (`__corpo`, `__papel`, `__imagem`, `__tom`, `__grao`, `__fibra`, `__manchas`, `__legenda`, `__clipe`), o filtro de cada cor e o `CLIPE_SVG`.
   - O empilhamento estreito é uma container query (`container: leitura / inline-size`), que no app vai em `.pp-leitura` (`client/src/player/PlayerDocumentos.css`), com a regra `@container leitura (max-width: 819px)`.
   - No `tamanho="previa"` a foto fica sempre empilhada.
   - Imagem que falha ao carregar (`onError`) esconde a foto inteira, e não deixa uma moldura vazia.
   - `ETAPAS_DO_AQUECIMENTO` (o `<Papel>` em `Papel.tsx:499`) ganha uma etapa com foto, para a máscara e o filtro compilarem antes da primeira abertura.
5. **Editor, `client/src/components/documentos/FichaDoDocumento.tsx`**: uma seção nova, "Foto ao lado (opcional)", logo depois de Papel. Ela tem:
   - estado vazio com uma frase e "Escolher a foto";
   - com foto: miniatura, "Trocar a foto" e "Tirar a foto";
   - "Cor da foto" e "Lado do papel" com `CampoSeg`;
   - "Legenda à mão" com `CampoTexto` e `maxLength` 48.

   Os padrões já existem em `SecaoDosExtras.tsx`. Para escolher a imagem, use `escolherImagemDoDocumento()`.
6. **Teto de tamanho e frases**: `escolherImagemDoDocumento` passa por `escolherImagemDoItem`, que tem teto de 2 MB e frases que falam "do item" (`client/src/lib/imagemDoItem.ts:17-23`). Foto de celular passa de 2 MB com facilidade. Proposta: teto de 12 MB na entrada (a imagem é reduzida a WebP de até 1200 px de qualquer jeito) e frases próprias, as mesmas do protótipo:
   - "Essa imagem não é PNG, JPG, WebP nem GIF."
   - "Essa foto passa de 12 MB. Escolha uma menor."
   - "Não deu para abrir essa imagem. Escolha outra."
7. **`client/src/components/documentos/exemplosDoDocumento.ts`, em `comExemplo` (por volta da linha 145)**: hoje monta os extras do zero; precisa preservar `documento.extras.foto`, senão aplicar um exemplo apaga a foto.
8. **Versão do documento**: `VERSAO_DO_DOCUMENTO` de 1 para 2, sem migração (documento sem `foto` lê como `null`). Risco: um app antigo que abrir e gravar um documento novo descarta `extras.foto` em silêncio. Sugestão: o app antigo não grava por cima de documento de versão maior que a sua, ou pelo menos avisa.
9. **Site (`client/src/lobby-site/telas/PainelDocumentos.tsx`)**: nada muda. O site só lista título e papel e não recebe o conteúdo.

## Dado entre telas

- A foto aparece na leitura do jogador (todas as páginas) e na prévia da ficha do mestre.
- Ela não aparece no pino do mapa, na lista de documentos da ficha nem no site. Nenhum desses mostra conteúdo hoje.

## Ponto para o dono

O papel "Imagem própria" e a imagem de uma página já existem e são outra coisa: trocam o fundo do papel, ou põem uma imagem dentro do texto. A foto ao lado é um objeto preso por fora do papel. Vale mostrar os dois juntos ao dono para ele confirmar que não quer um no lugar do outro.

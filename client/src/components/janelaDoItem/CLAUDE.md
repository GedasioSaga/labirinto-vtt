# janelaDoItem

Os pedaços da janela do item do Acervo (`components/ItemDoCatalogoDialog.tsx`), tirados dela na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). A janela continua dona do estado (o rascunho, o salvar, o dar); aqui moram só peças que recebem o que precisam por props.

- `ajudantes.ts`: contas puras (preço digitado, luz, peças, etiquetas, a chave do alvo) e as listas fixas da tela.
- `campos.tsx`: a seção, o seletor, a escolha do tipo, o ataque, a recarga e o painel "Confira".
- `LuzDoItemCampos.tsx`: o bloco "Luz" (o item que ilumina).
- `pecasDoBloco.tsx`: o "Ao acertar" e o "Ao usar", com as peças de atributo e a peça Condição.
- `ganchos.ts`: as munições do Acervo, o sistema das fichas e os nomes das condições.
- `caracterizacao.test.tsx`: o HTML da janela por tipo, gravado antes de partir. Mudou o snapshot = mudou a tela.

Os textos e os números da tela não mudam aqui sem mudar na janela: são os mesmos de antes, só em outro arquivo.

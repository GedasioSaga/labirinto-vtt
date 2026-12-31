//! O ESCOPO: o que entra num ponto e o que fica de fora.
//!
//! A lista mora em `escopo.json`, ao lado deste arquivo. O Rust a embute na
//! compilação, e o teste da campanha, em TypeScript, lê o MESMO arquivo: caminho que
//! a campanha grave e que nenhuma regra conheça deixa aquele teste vermelho.
//!
//! O FORMATO, para quem for ler de outra linguagem:
//! - `entra` e `fora` são listas de `{ padroes: string[], motivo: string }`;
//! - um padrão é um caminho relativo a `<appData>`, com `/`, e casa com o caminho
//!   INTEIRO, diferenciando maiúscula de minúscula;
//! - `*` vale por qualquer trecho de um nome só (nunca atravessa `/`);
//! - `**` ocupa um pedaço inteiro do caminho e vale por zero ou mais pastas:
//!   `maps/**/*.json` casa com `maps/a.json` e com `maps/x/scenes/y/map.json`, e
//!   `nuvem/**` casa com tudo o que está dentro de `nuvem/`;
//! - a classe de um caminho: casou com algum padrão de `fora` = FORA; senão, casou com
//!   algum de `entra` = ENTRA; senão = SEM REGRA. O app trata "sem regra" como fora, e
//!   o teste da campanha trata como erro: alguém precisa decidir;
//! - `lixeira` diz o que pode ser posto na lixeira em vez de apagado:
//!   `{ padroes, tipo: "pasta" | "arquivo", motivo }`.
//!
//! Toda regra leva o motivo numa linha. O `motivo` é para gente: nenhum código o lê.
//! O primeiro pedaço de um padrão de `entra` nunca tem `*`: é dele que sai a lista das
//! pastas percorridas.

use std::collections::{BTreeMap, BTreeSet};
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::LazyLock;
use std::time::UNIX_EPOCH;

use serde::{Deserialize, Serialize};

use super::ErroPontos;
use crate::preludio::plano;

const TEXTO: &str = include_str!("escopo.json");
const QUALQUER_PASTA: &str = "**";

/// `None` só com o `escopo.json` torto, o que o teste `o_arquivo_do_escopo_abre` barra.
/// Se acontecesse, o app abriria sem os pontos, com um erro dito, em vez de não abrir.
static ESCOPO: LazyLock<Option<Escopo>> = LazyLock::new(|| Escopo::do_texto(TEXTO));

pub(super) fn escopo() -> Result<&'static Escopo, ErroPontos> {
    match &*ESCOPO {
        Some(escopo) => Ok(escopo),
        None => Err(ErroPontos::novo("escopo", "A lista do que entra num ponto não abriu. Reinstale o Labirinto.")),
    }
}

#[derive(Deserialize)]
struct Regra<'a> {
    #[serde(borrow)]
    padroes: Vec<&'a str>,
}

#[derive(Deserialize)]
struct RegraDaLixeira<'a> {
    #[serde(borrow)]
    padroes: Vec<&'a str>,
    tipo: Tipo,
}

#[derive(Deserialize)]
struct NoArquivo<'a> {
    #[serde(borrow)]
    entra: Vec<Regra<'a>>,
    #[serde(borrow)]
    fora: Vec<Regra<'a>>,
    #[serde(borrow)]
    lixeira: Vec<RegraDaLixeira<'a>>,
}

/// O que se põe na lixeira de uma vez.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum Tipo {
    Pasta,
    Arquivo,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Classe {
    Entra,
    Fora,
    SemRegra,
}

/// Um padrão já partido nas barras.
type Padrao = Vec<&'static str>;

pub(super) struct Escopo {
    entra: Vec<Padrao>,
    fora: Vec<Padrao>,
    lixeira: Vec<(Padrao, Tipo)>,
    /// As pastas de `<appData>` que podem ter algo que entra.
    raizes: BTreeSet<&'static str>,
    /// Os arquivos que entram e moram direto em `<appData>`.
    soltos: BTreeSet<&'static str>,
}

/// O que diz se um arquivo mudou sem precisar lê-lo.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(super) struct Marca {
    pub tamanho: u64,
    /// A hora da última gravação, em nanossegundos desde 1970. `None` = o sistema não
    /// disse, e o arquivo é sempre relido.
    pub mexido: Option<u64>,
}

impl Marca {
    fn de(info: &std::fs::Metadata) -> Self {
        let mexido = info
            .modified()
            .ok()
            .and_then(|quando| quando.duration_since(UNIX_EPOCH).ok())
            .and_then(|desde| u64::try_from(desde.as_nanos()).ok());
        Self { tamanho: info.len(), mexido }
    }
}

/// O que `<appData>` tem agora que entra num ponto.
#[derive(Debug, Default)]
pub(super) struct Lista {
    pub arquivos: BTreeMap<String, Marca>,
    /// Junções e links: nunca seguidos.
    atalhos: usize,
    /// Nomes que não voltariam inteiros.
    tortos: usize,
}

impl Lista {
    /// O que ficou de fora sem estar na lista do escopo. Só a contagem: nome de arquivo
    /// não vai para aviso.
    pub(super) fn avisos(&self) -> Vec<String> {
        let mut avisos = Vec::new();
        if self.atalhos > 0 {
            avisos.push(format!("Atalhos de pasta ou de arquivo que ficaram fora do ponto: {}.", self.atalhos));
        }
        if self.tortos > 0 {
            avisos.push(format!("Arquivos ou pastas com nome que não voltaria inteiro, fora do ponto: {}.", self.tortos));
        }
        avisos
    }
}

impl Escopo {
    fn do_texto(texto: &'static str) -> Option<Self> {
        let lido: NoArquivo<'static> = serde_json::from_str(texto).ok()?;
        let partidos = |regras: Vec<Regra<'static>>| -> Vec<Padrao> {
            regras.iter().flat_map(|regra| regra.padroes.iter().copied()).map(partir).collect()
        };
        let entra = partidos(lido.entra);
        let fora = partidos(lido.fora);
        let lixeira = lido
            .lixeira
            .iter()
            .flat_map(|regra| regra.padroes.iter().copied().map(move |padrao| (partir(padrao), regra.tipo)))
            .collect();
        let mut raizes = BTreeSet::new();
        let mut soltos = BTreeSet::new();
        for padrao in &entra {
            match padrao.as_slice() {
                [] => {}
                [nome] => {
                    soltos.insert(*nome);
                }
                [raiz, ..] => {
                    raizes.insert(*raiz);
                }
            }
        }
        Some(Self { entra, fora, lixeira, raizes, soltos })
    }

    pub(super) fn classificar(&self, caminho: &str) -> Classe {
        let partes: Vec<&str> = caminho.split('/').collect();
        let algum = |padroes: &[Padrao]| padroes.iter().any(|padrao| casa(padrao, &partes));
        if algum(&self.fora) {
            Classe::Fora
        } else if algum(&self.entra) {
            Classe::Entra
        } else {
            Classe::SemRegra
        }
    }

    pub(super) fn entra(&self, caminho: &str) -> bool {
        self.classificar(caminho) == Classe::Entra
    }

    /// Como este caminho vai para a lixeira. `None` = não vai. O que entra num ponto não
    /// vai como arquivo solto: a lista do acervo não se apaga por aqui.
    pub(super) fn tipo_na_lixeira(&self, caminho: &str) -> Option<Tipo> {
        let partes: Vec<&str> = caminho.split('/').collect();
        let tipo = self.lixeira.iter().find(|(padrao, _)| casa(padrao, &partes)).map(|(_, tipo)| *tipo)?;
        (tipo == Tipo::Pasta || !self.entra(caminho)).then_some(tipo)
    }

    /// Percorre as raízes do escopo. Junção e link simbólico não são seguidos: o que
    /// está do outro lado pode nem ser do app. Arquivo que some no meio só não entra na
    /// lista: quem chama lista duas vezes e compara.
    pub(super) fn listar(&self, dados: &Path) -> std::io::Result<Lista> {
        let mut lista = Lista::default();
        // Pasta, caminho dela e a fundura do que está dentro dela.
        let mut pendentes: Vec<(PathBuf, String, usize)> = Vec::new();
        for raiz in &self.raizes {
            let pasta = dados.join(raiz);
            match std::fs::symlink_metadata(&pasta) {
                Ok(info) if info.file_type().is_symlink() => lista.atalhos += 1,
                Ok(info) if info.is_dir() => pendentes.push((pasta, (*raiz).to_owned(), 2)),
                Ok(_) => {}
                Err(erro) if erro.kind() == ErrorKind::NotFound => {}
                Err(erro) => return Err(erro),
            }
        }
        for solto in &self.soltos {
            self.anotar(&dados.join(solto), (*solto).to_owned(), &mut lista)?;
        }
        while let Some((pasta, prefixo, fundura)) = pendentes.pop() {
            for entrada in std::fs::read_dir(&pasta)? {
                let entrada = entrada?;
                let Some(nome) = entrada.file_name().to_str().map(str::to_owned) else {
                    lista.tortos += 1;
                    continue;
                };
                let caminho = format!("{prefixo}/{nome}");
                let tipo = entrada.file_type()?;
                if tipo.is_symlink() {
                    lista.atalhos += 1;
                } else if !tipo.is_dir() {
                    self.anotar(&entrada.path(), caminho, &mut lista)?;
                } else if fundura < plano::FUNDURA_MAX && plano::segmento_seguro(&nome) {
                    pendentes.push((entrada.path(), caminho, fundura + 1));
                } else {
                    lista.tortos += 1;
                }
            }
        }
        Ok(lista)
    }

    /// Põe o arquivo na lista, se ele entra num ponto. A marca vem de abrir o arquivo, e
    /// não da listagem da pasta, que o NTFS atualiza com atraso.
    fn anotar(&self, no_disco: &Path, caminho: String, lista: &mut Lista) -> std::io::Result<()> {
        if !self.entra(&caminho) {
            return Ok(());
        }
        if !plano::caminho_seguro(&caminho) {
            lista.tortos += 1;
            return Ok(());
        }
        match std::fs::symlink_metadata(no_disco) {
            Ok(info) if info.file_type().is_symlink() => lista.atalhos += 1,
            Ok(info) if info.is_file() => {
                lista.arquivos.insert(caminho, Marca::de(&info));
            }
            Ok(_) => {}
            Err(erro) if erro.kind() == ErrorKind::NotFound => {}
            Err(erro) => return Err(erro),
        }
        Ok(())
    }
}

fn partir(padrao: &'static str) -> Padrao {
    padrao.split('/').collect()
}

fn casa(padrao: &[&str], partes: &[&str]) -> bool {
    match padrao.split_first() {
        None => partes.is_empty(),
        Some((&QUALQUER_PASTA, resto)) => (0..=partes.len()).any(|pulados| casa(resto, &partes[pulados..])),
        Some((molde, resto)) => partes
            .split_first()
            .is_some_and(|(nome, depois)| casa_o_nome(molde, nome) && casa(resto, depois)),
    }
}

/// `itens.json` casa só com ele mesmo; em `*.antes-*`, cada `*` vale por qualquer trecho.
fn casa_o_nome(molde: &str, nome: &str) -> bool {
    let mut trechos = molde.split('*');
    let comeco = trechos.next().unwrap_or_default();
    let Some(mut resto) = nome.strip_prefix(comeco) else {
        return false;
    };
    let mut trechos: Vec<&str> = trechos.collect();
    let Some(fim) = trechos.pop() else {
        return resto.is_empty();
    };
    for meio in trechos {
        let Some((_, depois)) = resto.split_once(meio) else {
            return false;
        };
        resto = depois;
    }
    resto.ends_with(fim)
}

// ---------------------------------------------------------------------------
// Testes (dados inventados)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use super::super::apoio::{Pasta, Resultado};
    use super::*;

    /// Os tipos de arquivo que a pasta de dados real tem (13/12/2026), com ids inventados.
    const ENTRAM: &[&str] = &[
        "maps/map_teste-1/map.json",
        "maps/map_teste-1/adventure.json",
        "maps/map_teste-1/sons.json",
        "maps/map_teste-1/batalha-em-andamento.json",
        "maps/map_teste-1/tentativas-nas-fechaduras.json",
        "maps/map_teste-1/scenes/scene_teste-2/map.json",
        "pastas/indice.json",
        "pastas/pasta_teste-1/rpg.json",
        "pastas/pasta_teste-1/condicoes.json",
        "pastas/pasta_teste-1/etiquetas.json",
        "pastas/pasta_teste-1/migracao-da-mochila.json",
        "pastas/pasta_teste-1/migracao-da-mochila-2.json",
        "itens/itens.json",
        "tokens/acervo.json",
        "documentos/documentos.json",
        "conjuntos/conjuntos.json",
        "lojas/modelos.json",
        "livros/sistema-teste/catalogo.json",
        "sons/sons.json",
        "sons/migracao.json",
        "sistemas/sistema-teste.json",
        "puzzles/puzzles.json",
        "batalha/regras-do-campo.json",
        "cutscenes.json",
    ];
    const FICAM_DE_FORA: &[&str] = &[
        "alcances-propostos.json",
        "requisitos-propostos.json",
        "cutscenes.json.invalido",
        "batalha/regras-do-campo.invalido-1765.json",
        "sons/sons.invalido-1765.json",
        "pastas/abc/migracao-da-mochila.json.danificado-1765",
        "animacoes/atual/indice.json",
        "animacoes/atual/indice.json.sig",
        "animacoes/atual/porta-teste.js",
        "minigames/jogo-teste/atual/jogo-teste.indice.json",
        "minigames/jogo-teste/atual/jogo-teste.v1.index.wasm.gz",
        "chat/aventura-teste/global.jsonl",
        "erros/erros.log",
        "erros/erros-anterior.log",
        "erros/quedas.log",
        "contas/contas.json",
        "contas/contas.json.anterior",
        "nuvem/campanhas.json",
        "nuvem/campanha-teste/base.json",
        "nuvem/campanha-teste/estado.json",
        "nuvem/campanha-teste/fila.jsonl",
        "nuvem/campanha-teste/mudadas-no-disco.json",
        "preparo/preparo.json",
        "preparo/importacoes/imp-1/original/pasta/outra/arquivo.json",
        "preludio-copia/ultima.json",
        "recuperacao/copia-de-recuperacao.json",
        "pontos/volta.json",
        "pontos/manifestos/2026-12-14T01-30-05-123Z.json",
        "livros/ia.json",
        "livros/jogadores-vistos.json",
        "livros/jogadores-vistos.json.antes-limpeza-26-11",
        "livros/sistema-teste/catalogo.json.antes-das-armas",
        "itens/itens.json.anterior",
        "itens/itens.json.antes-dos-efeitos",
        "documentos/documentos.json.anterior",
        "conjuntos/conjuntos.json.anterior",
        "lojas/modelos.json.anterior",
        "pastas/indice.json.anterior",
        "pastas/pasta_teste-1/rpg.json.anterior",
        "pastas/pasta_teste-1/rpg.json.antes-do-conserto-20261108-2",
        "pastas/pasta_teste-1/rpg.json.tmp",
        "pastas/pasta_teste-1/midia/imagem.webp",
        "maps/map_teste-1/fundo.jpg",
        "maps/map_teste-1/fundo.gif",
        "maps/map_teste-1/midia/retrato.png",
        "maps/map_teste-1/midia/som.mp3",
        "maps/map_teste-1/map.midia/retrato.webp",
        "maps/map_local/fundo.png",
        "midia/video.mp4",
        "midia/imagem.png",
        "tokens/token_teste_original.png",
        "tokens/acervo.json.anterior",
        "sons/midia/som.ogg",
    ];

    #[test]
    fn o_arquivo_do_escopo_abre_e_toda_regra_tem_motivo() -> Resultado {
        let escopo = escopo()?;
        assert!(escopo.raizes.contains("maps") && escopo.raizes.contains("pastas"));
        assert_eq!(escopo.soltos.iter().copied().collect::<Vec<_>>(), ["cutscenes.json"]);
        for padrao in &escopo.entra {
            assert!(padrao.first().is_some_and(|raiz| !raiz.contains('*')), "a raiz não pode ter curinga: {padrao:?}");
        }
        let bruto: serde_json::Value = serde_json::from_str(TEXTO)?;
        assert_eq!(bruto["formato"], 1);
        for lista in ["entra", "fora", "lixeira"] {
            let regras = bruto[lista].as_array().ok_or("a lista não é uma lista")?;
            assert!(!regras.is_empty());
            for regra in regras {
                let motivo = regra["motivo"].as_str().unwrap_or_default();
                assert!(!motivo.is_empty() && !motivo.contains('\n'), "regra sem motivo em {lista}: {regra}");
            }
        }
        Ok(())
    }

    #[test]
    fn cada_arquivo_da_pasta_de_dados_tem_classe_e_so_uma() -> Resultado {
        let escopo = escopo()?;
        for caminho in ENTRAM {
            assert_eq!(escopo.classificar(caminho), Classe::Entra, "{caminho}");
        }
        for caminho in FICAM_DE_FORA {
            assert_eq!(escopo.classificar(caminho), Classe::Fora, "{caminho}");
            // Nenhum padrão dos dois lados ao mesmo tempo: a ordem das listas não decide nada.
            let partes: Vec<&str> = caminho.split('/').collect();
            assert!(!escopo.entra.iter().any(|padrao| casa(padrao, &partes)), "{caminho} está nas duas listas");
        }
        Ok(())
    }

    #[test]
    fn arquivo_novo_sem_regra_e_dito_sem_regra() -> Resultado {
        let escopo = escopo()?;
        for caminho in ["pasta-nova/novo.json", "novo.json", "tokens/outro.json", "livros/outro.json", "maps/map_teste-1/diario.txt"] {
            assert_eq!(escopo.classificar(caminho), Classe::SemRegra, "{caminho}");
        }
        Ok(())
    }

    #[test]
    fn so_o_que_o_app_apaga_vai_para_a_lixeira() -> Resultado {
        let escopo = escopo()?;
        assert_eq!(escopo.tipo_na_lixeira("maps/map_teste-1"), Some(Tipo::Pasta));
        assert_eq!(escopo.tipo_na_lixeira("tokens/token_teste_original.png"), Some(Tipo::Arquivo));
        assert_eq!(escopo.tipo_na_lixeira("midia/video.mp4"), Some(Tipo::Arquivo));
        for caminho in ["maps", "tokens", "tokens/acervo.json", "contas/contas.json", "maps/map_teste-1/map.json", "pontos", "cutscenes.json", ""] {
            assert_eq!(escopo.tipo_na_lixeira(caminho), None, "{caminho}");
        }
        Ok(())
    }

    #[test]
    fn a_lista_traz_so_o_que_entra() -> Resultado {
        let pasta = Pasta::nova("escopo-lista")?;
        for caminho in ENTRAM.iter().chain(FICAM_DE_FORA) {
            pasta.gravar(caminho, "{}")?;
        }
        let lista = escopo()?.listar(pasta.dados())?;
        let mut esperados: Vec<&str> = ENTRAM.to_vec();
        esperados.sort_unstable();
        assert_eq!(lista.arquivos.keys().map(String::as_str).collect::<Vec<_>>(), esperados);
        assert!(lista.avisos().is_empty());

        let vazia = Pasta::nova("escopo-vazio")?;
        assert!(escopo()?.listar(vazia.dados())?.arquivos.is_empty(), "pasta de dados vazia não é erro");
        Ok(())
    }

    /// Junção não pede administrador (link simbólico pede), e é o que um mestre faria
    /// para levar os mapas a outro disco.
    #[cfg(windows)]
    #[test]
    fn juncao_nao_e_seguida() -> Resultado {
        let fora = Pasta::nova("escopo-do-outro-lado")?;
        fora.gravar("map.json", "{}")?;
        let pasta = Pasta::nova("escopo-juncao")?;
        pasta.gravar("maps/map_teste-1/map.json", "{}")?;
        pasta.juncao("maps/map_teste-2", fora.dados())?;
        let lista = escopo()?.listar(pasta.dados())?;
        assert_eq!(lista.arquivos.keys().collect::<Vec<_>>(), ["maps/map_teste-1/map.json"]);
        assert_eq!(lista.avisos().len(), 1);
        Ok(())
    }
}

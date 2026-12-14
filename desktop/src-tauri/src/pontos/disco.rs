//! O DISCO DOS PONTOS: gravar sem deixar arquivo pela metade, trocar com paciência (o
//! antivírus e o indexador seguram arquivos por instantes) e nunca seguir atalho.

use std::ffi::OsStr;
use std::fs::File;
use std::io::{ErrorKind, Write as _};
use std::path::{Path, PathBuf};
use std::time::Duration;

use sha2::{Digest as _, Sha256};

pub(super) use crate::preludio::copia::{agora_ms, como_u64, hash_do_arquivo, no_disco, renomear};
use crate::preludio::plano;

const SUFIXO_TEMPORARIO: &str = ".tmp";
/// As mesmas esperas do `renomear` da cópia do Prelúdio.
const ESPERAS_MS: [u64; 3] = [50, 150, 400];

pub(super) fn hash_de(conteudo: &[u8]) -> String {
    plano::hex(&Sha256::digest(conteudo))
}

/// Repete o que falhou, menos quando o arquivo não existe (esperar não o cria).
pub(super) fn com_paciencia<T>(mut fazer: impl FnMut() -> std::io::Result<T>) -> std::io::Result<T> {
    for espera in ESPERAS_MS {
        match fazer() {
            Err(erro) if erro.kind() != ErrorKind::NotFound => std::thread::sleep(Duration::from_millis(espera)),
            resultado => return resultado,
        }
    }
    fazer()
}

/// Grava e só volta com o conteúdo no disco (`sync_all`), não no cache do Windows.
pub(super) fn gravar_ate_o_disco(caminho: &Path, conteudo: &[u8]) -> std::io::Result<()> {
    let mut arquivo = File::create(caminho)?;
    arquivo.write_all(conteudo)?;
    arquivo.sync_all()
}

/// Grava ao lado, com `.tmp`, e troca por rename: quem lê vê o de antes ou o de agora.
pub(super) fn gravar_com_troca(destino: &Path, conteudo: &[u8]) -> std::io::Result<()> {
    let mut nome = destino.as_os_str().to_owned();
    nome.push(SUFIXO_TEMPORARIO);
    let temporario = PathBuf::from(nome);
    let gravado = gravar_ate_o_disco(&temporario, conteudo).and_then(|()| renomear(&temporario, destino));
    if gravado.is_err() {
        let _ = std::fs::remove_file(&temporario);
    }
    gravado
}

pub(super) fn eh_temporario(nome: &str) -> bool {
    nome.ends_with(SUFIXO_TEMPORARIO)
}

/// Apaga o arquivo. O que já não existe não é erro.
pub(super) fn apagar_arquivo(caminho: &Path) -> std::io::Result<()> {
    match com_paciencia(|| std::fs::remove_file(caminho)) {
        Err(erro) if erro.kind() == ErrorKind::NotFound => Ok(()),
        resultado => resultado,
    }
}

/// Apaga a pasta com tudo dentro (um atalho lá dentro sai sem o alvo ser tocado). A que
/// já não existe não é erro.
pub(super) fn apagar_pasta(pasta: &Path) -> std::io::Result<()> {
    match com_paciencia(|| std::fs::remove_dir_all(pasta)) {
        Err(erro) if erro.kind() == ErrorKind::NotFound => Ok(()),
        resultado => resultado,
    }
}

/// Tira as pastas vazias de `de` para cima, sem chegar em `ate`. Para na primeira que
/// tem alguma coisa: `remove_dir` só apaga pasta vazia. A que já não existe é pulada.
pub(super) fn tirar_pastas_vazias(de: &Path, ate: &Path) {
    for pasta in de.ancestors().take_while(|pasta| *pasta != ate && pasta.starts_with(ate)) {
        match std::fs::remove_dir(pasta) {
            Ok(()) => {}
            Err(erro) if erro.kind() == ErrorKind::NotFound => {}
            Err(_) => return,
        }
    }
}

pub(super) fn criar_a_mae(destino: &Path) -> std::io::Result<()> {
    destino.parent().map_or(Ok(()), std::fs::create_dir_all)
}

/// Existe alguma coisa neste caminho? Na dúvida (o disco não respondeu), sim: quem
/// pergunta é quem vai pôr algo ali.
pub(super) fn ocupado(caminho: &Path) -> bool {
    !matches!(std::fs::symlink_metadata(caminho), Err(erro) if erro.kind() == ErrorKind::NotFound)
}

/// Nenhum pedaço de `caminho`, abaixo de `<appData>`, é junção ou link simbólico: gravar
/// ou apagar ali não sai da pasta do app. O pedaço que ainda não existe não é atalho.
pub(super) fn sem_atalho(dados: &Path, caminho: &str) -> bool {
    let mut aqui = dados.to_path_buf();
    for parte in caminho.split('/') {
        aqui.push(parte);
        match std::fs::symlink_metadata(&aqui) {
            Ok(info) if info.file_type().is_symlink() => return false,
            Ok(_) => {}
            Err(erro) => return erro.kind() == ErrorKind::NotFound,
        }
    }
    true
}

/// O hash do arquivo, ou `None` se ele não existe.
pub(super) fn hash_se_existe(caminho: &Path) -> std::io::Result<Option<String>> {
    match com_paciencia(|| hash_do_arquivo(caminho)) {
        Ok(hash) => Ok(Some(hash)),
        Err(erro) if erro.kind() == ErrorKind::NotFound => Ok(None),
        Err(erro) => Err(erro),
    }
}

/// O arquivo está solto para ser trocado? No Windows, pede o mesmo acesso que o rename
/// por cima vai pedir (`DELETE`): outro programa com ele preso aparece AQUI, antes de a
/// troca começar. O que não existe está solto.
pub(super) fn esta_solto(caminho: &Path) -> std::io::Result<()> {
    match com_paciencia(|| abrir_para_trocar(caminho)) {
        Err(erro) if erro.kind() == ErrorKind::NotFound => Ok(()),
        resultado => resultado,
    }
}

#[cfg(windows)]
fn abrir_para_trocar(caminho: &Path) -> std::io::Result<()> {
    use std::os::windows::fs::OpenOptionsExt as _;

    /// `DELETE` do `winnt.h`.
    const ACESSO_PARA_TROCAR: u32 = 0x0001_0000;
    std::fs::OpenOptions::new().access_mode(ACESSO_PARA_TROCAR).open(caminho).map(drop)
}

#[cfg(not(windows))]
fn abrir_para_trocar(_caminho: &Path) -> std::io::Result<()> {
    Ok(())
}

/// A soma dos arquivos da pasta, sem seguir atalho. Melhor esforço: serve para a tela e
/// para o teto, e o que não deu para ler conta zero.
pub(super) fn tamanho_da_pasta(pasta: &Path) -> u64 {
    let mut total = 0_u64;
    let mut pendentes = vec![pasta.to_path_buf()];
    while let Some(aqui) = pendentes.pop() {
        let Ok(entradas) = std::fs::read_dir(&aqui) else {
            continue;
        };
        for entrada in entradas.flatten() {
            match entrada.metadata() {
                Ok(info) if info.file_type().is_symlink() => {}
                Ok(info) if info.is_dir() => pendentes.push(entrada.path()),
                // Saturar é a resposta certa para uma soma que só vai para a tela e para o teto.
                Ok(info) => total = total.saturating_add(info.len()),
                Err(_) => {}
            }
        }
    }
    total
}

/// Os nomes do que há direto na pasta. A que não existe está vazia.
pub(super) fn nomes_em(pasta: &Path) -> std::io::Result<Vec<String>> {
    let entradas = match std::fs::read_dir(pasta) {
        Ok(entradas) => entradas,
        Err(erro) if erro.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
        Err(erro) => return Err(erro),
    };
    let mut nomes = Vec::new();
    for entrada in entradas {
        // Nome que não é texto não é de nada que os pontos gravem.
        if let Some(nome) = entrada?.file_name().to_str() {
            nomes.push(nome.to_owned());
        }
    }
    Ok(nomes)
}

/// `<nome>.json` → `<nome>`.
pub(super) fn sem_json(nome: &str) -> Option<&str> {
    let caminho = Path::new(nome);
    (caminho.extension() == Some(OsStr::new("json"))).then(|| caminho.file_stem().and_then(OsStr::to_str)).flatten()
}

// ---------------------------------------------------------------------------
// Testes
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use super::super::apoio::{Pasta, Resultado};
    use super::*;

    #[test]
    fn gravar_com_troca_nao_deixa_rascunho_e_falha_sem_tocar_no_de_antes() -> Resultado {
        let pasta = Pasta::nova("disco-troca")?;
        pasta.gravar("a.json", "antes")?;
        gravar_com_troca(&pasta.dados().join("a.json"), b"depois")?;
        assert_eq!(pasta.ler("a.json").as_deref(), Some("depois"));
        assert_eq!(nomes_em(pasta.dados())?, ["a.json"]);

        // O destino é uma pasta com conteúdo: o rename não passa por cima, e o `.tmp` sai.
        pasta.gravar("ocupado/dentro.json", "x")?;
        assert!(gravar_com_troca(&pasta.dados().join("ocupado"), b"x").is_err());
        assert_eq!(pasta.ler("ocupado/dentro.json").as_deref(), Some("x"));
        assert!(pasta.ler("ocupado.tmp").is_none());
        Ok(())
    }

    #[test]
    fn tirar_pastas_vazias_para_na_que_tem_algo() -> Resultado {
        let pasta = Pasta::nova("disco-vazias")?;
        pasta.gravar("maps/a/map.json", "{}")?;
        std::fs::create_dir_all(pasta.dados().join("maps/b/scenes/c"))?;
        tirar_pastas_vazias(&pasta.dados().join("maps/b/scenes/c"), pasta.dados());
        assert!(!pasta.dados().join("maps/b").exists());
        assert!(pasta.dados().join("maps/a").exists());
        // Fora de `ate`, nem tenta.
        tirar_pastas_vazias(pasta.dados(), &pasta.dados().join("maps"));
        assert!(pasta.dados().exists());
        Ok(())
    }

    #[test]
    fn sem_json_so_tira_a_extensao_json() {
        assert_eq!(sem_json("a.json"), Some("a"));
        assert_eq!(sem_json("a.json.tmp"), None);
        assert_eq!(sem_json("a"), None);
        assert_eq!(sem_json(".json"), None);
    }

    #[cfg(windows)]
    #[test]
    fn juncao_no_caminho_e_vista() -> Resultado {
        let fora = Pasta::nova("disco-do-outro-lado")?;
        let pasta = Pasta::nova("disco-juncao")?;
        pasta.gravar("maps/a/map.json", "{}")?;
        pasta.juncao("maps/b", fora.dados())?;
        assert!(sem_atalho(pasta.dados(), "maps/a/map.json"));
        assert!(sem_atalho(pasta.dados(), "maps/nao-existe/ainda/map.json"));
        assert!(!sem_atalho(pasta.dados(), "maps/b/map.json"));
        assert!(!sem_atalho(pasta.dados(), "maps/b"));
        Ok(())
    }
}

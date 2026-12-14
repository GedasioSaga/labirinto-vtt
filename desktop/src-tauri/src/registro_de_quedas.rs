//! QUEDAS EM ARQUIVO: o que derruba o lado Rust vira uma linha em
//! `<appData>/erros/quedas.log`, com data, hora, versão e lugar do código.
//!
//! No release o app não tem console e compila com `panic = "abort"`: uma queda em
//! qualquer tarefa fechava a janela sem deixar rastro. O gancho roda ANTES do abort.
//!
//! O arquivo é só do Rust. Os erros das janelas vão para `erros.log`, que a `main` grava
//! (`client/src/lib/registroDeErros.ts`), com os mesmos campos na mesma ordem. Ele não gira:
//! no app instalado cada queda fecha o programa, então cada abertura põe poucas linhas.

use std::fs::OpenOptions;
use std::io::Write;
use std::net::{IpAddr, SocketAddr};
use std::panic::PanicHookInfo;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Context, Manager, Runtime};

use crate::preludio::copia::agora_ms;
use crate::preludio::plano;

const PASTA: &str = "erros";
const ARQUIVO: &str = "quedas.log";
const MENSAGEM_MAX: usize = 300;
/// Brasília, UTC-3 e sem horário de verão: fixo, como em `pontos/poda.rs`, porque a std
/// não sabe o fuso do computador.
const BRASILIA_ATRAS_DE_UTC_MS: u64 = 3 * 3_600_000;
/// Do caminho do código ficam os últimos pedaços: o de uma dependência começa na pasta
/// do usuário de quem compilou.
const PEDACOS_DO_LUGAR: usize = 4;
/// O que um nome de arquivo do Windows não pode ter: é onde um caminho acaba, já que
/// nome de pasta tem espaço.
const FORA_DE_CAMINHO: [char; 9] = [':', '"', '<', '>', '|', '*', '?', '\n', '\r'];

type Gancho = Box<dyn Fn(&PanicHookInfo<'_>) + Send + Sync + 'static>;

/// Liga o gancho. É a primeira coisa do `run`, antes de o Tauri montar qualquer parte.
pub fn ligar<R: Runtime>(contexto: &Context<R>) {
    // `%APPDATA%\<identificador>` é o `app_data_dir` do Tauri no Windows; ainda não há app a quem perguntar.
    let Some(raiz) = std::env::var_os("APPDATA") else { return };
    let dados = PathBuf::from(raiz).join(&contexto.config().identifier);
    let versao = contexto.package_info().version.to_string();
    std::panic::set_hook(gancho(dados, versao, std::panic::take_hook()));
}

/// A sala que parou de atender com erro: os jogadores caem e o app segue aberto.
pub fn anotar_sala<R: Runtime>(app: &AppHandle<R>, erro: &std::io::Error) {
    if let Ok(dados) = app.path().app_data_dir() {
        gravar(&dados, &app.package_info().version.to_string(), "sala", &erro.to_string(), "-");
    }
}

fn gancho(dados: PathBuf, versao: String, antigo: Gancho) -> Gancho {
    Box::new(move |queda| {
        let lugar = queda
            .location()
            .map_or_else(|| "-".to_owned(), |lugar| format!("{}:{}:{}", fim_do_caminho(lugar.file()), lugar.line(), lugar.column()));
        gravar(&dados, &versao, "queda", queda.payload_as_str().unwrap_or("-"), &lugar);
        antigo(queda);
    })
}

/// Uma linha no fim do arquivo, numa gravação só. Sem disco não há onde registrar, e
/// falhar aqui dentro seria uma queda no meio da queda: o resultado é descartado.
fn gravar(dados: &Path, versao: &str, tipo: &str, mensagem: &str, lugar: &str) {
    let linha = format!("{} | {versao} | rust | {tipo} | {} | {lugar}\n", data_e_hora(agora_ms()), limpar(mensagem));
    let pasta = dados.join(PASTA);
    let _ = std::fs::create_dir_all(&pasta)
        .and_then(|()| OpenOptions::new().create(true).append(true).open(pasta.join(ARQUIVO)))
        .and_then(|mut arquivo| arquivo.write_all(linha.as_bytes()));
}

/// `2026-12-13 22:30:05`, na hora de Brasília.
fn data_e_hora(quando_ms: u64) -> String {
    let carimbo = plano::carimbo(quando_ms.saturating_sub(BRASILIA_ATRAS_DE_UTC_MS));
    let (data, hora) = carimbo.trim_end_matches('Z').split_once('T').unwrap_or((&carimbo, ""));
    format!("{data} {}", hora.replace('-', ":"))
}

fn fim_do_caminho(caminho: &str) -> String {
    let pedacos: Vec<&str> = caminho.split(['/', '\\']).collect();
    pedacos[pedacos.len().saturating_sub(PEDACOS_DO_LUGAR)..].join("/")
}

/// Sem caminho, endereço, IP nem e-mail, numa linha só e com teto.
fn limpar(texto: &str) -> String {
    let mut sem_caminhos = String::new();
    let mut resto = texto;
    while let Some(inicio) = inicio_de_caminho(resto) {
        sem_caminhos.push_str(&resto[..inicio]);
        sem_caminhos.push_str("[caminho]");
        // Os 2 primeiros bytes são `C:` ou as duas barras da rede.
        let corpo = &resto[inicio + 2..];
        let fim = corpo.find(FORA_DE_CAMINHO).unwrap_or(corpo.len());
        // O `std::io::Error` põe o código do Windows depois do caminho: ele é o motivo, e fica.
        let fim = corpo[..fim].find(" (os error").unwrap_or(fim);
        resto = &corpo[fim..];
    }
    sem_caminhos.push_str(resto);
    let palavras: Vec<&str> = sem_caminhos.split_whitespace().map(limpar_palavra).collect();
    palavras.join(" ").replace('|', "/").chars().take(MENSAGEM_MAX).collect()
}

/// Onde começa `C:\`, `C:/` ou `\\servidor`.
fn inicio_de_caminho(texto: &str) -> Option<usize> {
    let bytes = texto.as_bytes();
    bytes.windows(3).enumerate().position(|(i, trio)| {
        let solto = i == 0 || !bytes[i - 1].is_ascii_alphanumeric();
        let no_disco = solto && trio[0].is_ascii_alphabetic() && trio[1] == b':' && matches!(trio[2], b'\\' | b'/');
        no_disco || (trio[0] == b'\\' && trio[1] == b'\\')
    })
}

fn limpar_palavra(palavra: &str) -> &str {
    let miolo = palavra.trim_matches(|letra: char| !letra.is_ascii_alphanumeric());
    if palavra.contains("://") {
        "[endereço]"
    } else if palavra.contains('@') {
        "[e-mail]"
    } else if miolo.parse::<IpAddr>().is_ok() || miolo.parse::<SocketAddr>().is_ok() {
        "[ip]"
    } else {
        palavra
    }
}

// ---------------------------------------------------------------------------
// Testes (dados inventados)
// ---------------------------------------------------------------------------

#[cfg(test)]
mod testes {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    use super::*;

    type Resultado = Result<(), Box<dyn std::error::Error>>;

    #[test]
    fn um_panic_numa_thread_escreve_a_linha_e_chama_o_gancho_de_antes() -> Resultado {
        const MENSAGEM: &str = "a peça de teste quebrou";
        let dados = std::env::temp_dir().join(format!("labirinto-quedas-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dados);

        // O gancho é do processo inteiro: o de antes volta no fim, e a queda de outro teste
        // que caia neste meio tempo passa direto por ele.
        let antigo: Arc<Gancho> = Arc::new(std::panic::take_hook());
        let chamadas = Arc::new(AtomicUsize::new(0));
        let (de_antes, contador) = (Arc::clone(&antigo), Arc::clone(&chamadas));
        let repassar: Gancho = Box::new(move |queda| {
            contador.fetch_add(1, Ordering::SeqCst);
            de_antes(queda);
        });
        std::panic::set_hook(gancho(dados.clone(), "9.9.9".to_owned(), repassar));
        let caiu = std::thread::spawn(|| panic!("{MENSAGEM}")).join().is_err();
        drop(std::panic::take_hook());
        std::panic::set_hook(Box::new(move |queda| antigo(queda)));

        assert!(caiu);
        assert!(chamadas.load(Ordering::SeqCst) >= 1, "o gancho de antes continua valendo");
        let texto = std::fs::read_to_string(dados.join(PASTA).join(ARQUIVO));
        let _ = std::fs::remove_dir_all(&dados);
        let texto = texto?;
        let linha = texto.lines().find(|linha| linha.contains(MENSAGEM)).ok_or("a queda não virou linha")?;
        println!("linha gravada: {linha}");
        let campos: Vec<&str> = linha.split(" | ").collect();
        assert_eq!(campos.len(), 6, "{linha}");
        assert_eq!(campos[0].len(), "2026-12-14 01:30:05".len(), "{linha}");
        assert_eq!(campos[1..5], ["9.9.9", "rust", "queda", MENSAGEM], "{linha}");
        assert!(campos[5].starts_with("src/registro_de_quedas.rs:"), "{linha}");
        Ok(())
    }

    #[test]
    fn a_hora_e_a_de_brasilia() {
        // 14/12/2026 01:30:05 em UTC.
        assert_eq!(data_e_hora(1_797_211_805_123), "2026-12-13 22:30:05");
    }

    #[test]
    fn caminho_ip_e_email_nao_vao_para_o_arquivo() {
        for (suja, limpa) in [
            (r"não abriu C:\Users\Fulano De Tal\maps\a b.json (os error 5)", "não abriu [caminho] (os error 5)"),
            (r#"Os { path: "C:\\Users\\fulano.silva\\x.json", code: 5 }"#, r#"Os { path: "[caminho]", code: 5 }"#),
            ("sem resposta de 192.168.0.12:7777, conta fulano@example.com\nfim", "sem resposta de [ip] conta [e-mail] fim"),
        ] {
            assert_eq!(limpar(suja), limpa);
        }
        assert_eq!(limpar(&"ç".repeat(400)).chars().count(), 300);
    }
}

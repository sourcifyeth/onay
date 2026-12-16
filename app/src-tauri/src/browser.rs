//! Opens a link in the default browser of the desktop. The webview has no
//! window for a link, so it asks the app. Only the few sites the webview
//! links to are allowed.

use std::process::Command;

use tauri::Url;

// LINK_PREFIXES in src/context/explorers.ts holds the same sites, apart
// from 4byte, onay.sh, and the sites where the user gets a key for the
// settings. A test in profile-card.test.ts compares them.
const ALLOWED: &[&str] = &[
    "https://github.com/",
    "https://4byte.sourcify.dev/",
    "https://onay.sh/",
    "https://drpc.org/",
    "https://dashboard.alchemy.com/",
    "https://developer.metamask.io/",
    "https://dashboard.quicknode.com/",
    "https://dev.blockscout.com/",
    "https://repo.sourcify.dev/",
    "https://etherscan.io/",
    "https://sepolia.etherscan.io/",
    "https://hoodi.etherscan.io/",
    "https://arbiscan.io/",
    "https://optimistic.etherscan.io/",
    "https://basescan.org/",
    "https://lineascan.build/",
    "https://eth.blockscout.com/",
    "https://eth-sepolia.blockscout.com/",
    "https://eth-hoodi.blockscout.com/",
    "https://arbitrum.blockscout.com/",
    "https://explorer.optimism.io/",
    "https://base.blockscout.com/",
    "https://explorer.linea.build/",
];

// The search links of the contract profile: the start and the end
// around one address. A free query can redirect, as "!ducky" or "btnI"
// do, so only these shapes open. The same list as SEARCH_SHAPES in
// src/context/explorers.ts.
const SEARCHES: &[(&str, &str)] = &[
    ("https://www.google.com/search?q=%22", "%22"),
    ("https://duckduckgo.com/?q=%22", "%22"),
    ("https://github.com/search?q=", "&type=code"),
    ("https://x.com/search?q=", "&f=live"),
];

fn is_address(text: &str) -> bool {
    text.len() == 42
        && text.starts_with("0x")
        && text.bytes().skip(2).all(|c| c.is_ascii_hexdigit())
}

/// Some(verdict) for a URL on the page of a search engine, None for
/// any other URL.
fn search(url: &str) -> Option<bool> {
    let page = url.split(['?', '#']).next().unwrap_or(url);
    SEARCHES
        .iter()
        .find(|(start, _)| start.split('?').next() == Some(page))
        .map(|(start, end)| {
            url.strip_prefix(start)
                .and_then(|rest| rest.strip_suffix(end))
                .is_some_and(is_address)
        })
}

/// True if the URL starts with an allowed site and has only the
/// characters a URL is made of. The path of a link can come from the
/// registry index, which is third-party data.
pub fn allowed(url: &str) -> bool {
    search(url).unwrap_or_else(|| ALLOWED.iter().any(|site| url.starts_with(site)))
        && url
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-._~:/?#[]@!$&'()*+,;=%".contains(&c))
}

/// True if the URL is a page of another site. A page of the app has the
/// scheme of Tauri, or the host of the webview or of the dev server.
pub fn outside(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
        && !matches!(
            url.host_str(),
            Some("localhost" | "127.0.0.1" | "tauri.localhost")
        )
}

/// The command of the desktop that opens a URL in the default browser.
/// None of them goes through a shell, so the URL is one argument and
/// never a command.
fn opener(url: &str) -> Command {
    let mut command = if cfg!(target_os = "macos") {
        Command::new("open")
    } else if cfg!(target_os = "windows") {
        let mut command = Command::new("rundll32");
        command.arg("url.dll,FileProtocolHandler");
        command
    } else {
        Command::new("xdg-open")
    };
    command.arg(url);
    command
}

#[tauri::command]
pub fn open_url(url: String) -> Result<(), String> {
    if !allowed(&url) {
        return Err(format!("not an allowed link: {url}"));
    }
    let mut child = opener(&url)
        .spawn()
        .map_err(|err| format!("cannot open the browser: {err}"))?;
    // Reap the opener when it exits. The browser runs on its own.
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_page_of_another_site_is_outside() {
        let outside_of = |url: &str| outside(&Url::parse(url).unwrap());
        assert!(outside_of("https://github.com/sourcifyeth/onay"));
        assert!(outside_of("http://example.com/"));
        assert!(outside_of("https://localhost.evil.com/"));
        // The webview on macOS and Linux, on Windows, and the dev server.
        assert!(!outside_of("tauri://localhost/index.html"));
        assert!(!outside_of("http://tauri.localhost/"));
        assert!(!outside_of("https://tauri.localhost/"));
        assert!(!outside_of("http://localhost:1420/"));
        assert!(!outside_of("http://127.0.0.1:1420/"));
        assert!(!outside_of("about:blank"));
    }

    #[test]
    fn allows_the_linked_sites_only() {
        assert!(allowed(
            "https://github.com/ethereum/clear-signing-erc7730-registry"
        ));
        assert!(allowed("https://4byte.sourcify.dev/?q=0xa9059cbb"));
        assert!(allowed("https://onay.sh/"));
        assert!(!allowed("https://onay.sh.evil.com/"));
        assert!(allowed("https://drpc.org/"));
        assert!(allowed("https://dashboard.alchemy.com/"));
        assert!(allowed("https://developer.metamask.io/"));
        assert!(allowed("https://dashboard.quicknode.com/"));
        assert!(allowed("https://dev.blockscout.com/"));
        assert!(!allowed("https://drpc.org.evil.com/"));
        assert!(!allowed("https://eth.drpc.org/"));
        assert!(!allowed("https://github.evil.com/"));
        assert!(!allowed("http://github.com/"));
        assert!(!allowed("https://example.com/https://github.com/"));
        assert!(!allowed("file:///etc/passwd"));
    }

    #[test]
    fn allows_the_explorers_and_the_sourcify_repository() {
        let address = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
        let hosts = [
            "https://etherscan.io",
            "https://sepolia.etherscan.io",
            "https://hoodi.etherscan.io",
            "https://arbiscan.io",
            "https://optimistic.etherscan.io",
            "https://basescan.org",
            "https://lineascan.build",
        ];
        for host in hosts {
            let url = format!("{host}/address/{address}#code");
            assert!(allowed(&url), "{url}");
        }
        let hosts = [
            "https://eth.blockscout.com",
            "https://eth-sepolia.blockscout.com",
            "https://eth-hoodi.blockscout.com",
            "https://arbitrum.blockscout.com",
            "https://explorer.optimism.io",
            "https://base.blockscout.com",
            "https://explorer.linea.build",
        ];
        for host in hosts {
            let url = format!("{host}/address/{address}?tab=contract");
            assert!(allowed(&url), "{url}");
        }
        assert!(allowed(&format!("https://repo.sourcify.dev/1/{address}")));
        assert!(allowed("https://etherscan.io/apis"));
        assert!(!allowed("https://etherscan.io.evil.com/"));
        assert!(!allowed("https://eth.blockscout.com.evil.com/"));
        assert!(!allowed("https://api.etherscan.io/v2/api"));
        assert!(!allowed("https://evil.com/https://etherscan.io/"));
    }

    #[test]
    fn allows_the_search_links_and_the_list_repositories() {
        let address = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
        let quoted = format!("%22{address}%22");
        assert!(allowed(&format!(
            "https://www.google.com/search?q={quoted}"
        )));
        assert!(allowed(&format!("https://duckduckgo.com/?q={quoted}")));
        assert!(allowed(&format!(
            "https://github.com/search?q={address}&type=code"
        )));
        assert!(allowed(&format!("https://x.com/search?q={address}&f=live")));
        for repository in [
            "https://github.com/safe-global/safe-deployments",
            "https://github.com/Uniswap/contracts",
            "https://github.com/ethereumphone/pq1",
            "https://github.com/0xB10C/ofac-sanctioned-digital-currency-addresses",
            "https://github.com/scamsniffer/scam-database",
            "https://github.com/ethereum/clear-signing-erc7730-registry/tree/master/registry/uniswap",
        ] {
            assert!(allowed(repository), "{repository}");
        }
        assert!(!allowed("https://www.google.com/"));
        assert!(!allowed("https://www.google.com/url?q=https://evil.com/"));
        assert!(!allowed("https://duckduckgo.com/l/?uddg=https://evil.com/"));
        assert!(!allowed("https://x.com/evil"));
        assert!(!allowed("https://x.com.evil.com/search?q=1"));
        assert!(!allowed("https://tokens.uniswap.org/"));
    }

    #[test]
    fn allows_a_search_link_only_in_its_one_shape() {
        let address = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
        let quoted = format!("%22{address}%22");
        for url in [
            format!("https://www.google.com/search?q={quoted}&btnI=1"),
            format!("https://www.google.com/search?btnI=1&q={quoted}"),
            "https://www.google.com/search?q=evil.com&btnI=I".to_string(),
            format!("https://duckduckgo.com/?q=!ducky+{quoted}"),
            format!("https://duckduckgo.com/?q=%5C{quoted}"),
            "https://duckduckgo.com/?q=%5Csite:evil.com".to_string(),
            format!("https://duckduckgo.com/?q={quoted}&kp=1"),
            format!("https://duckduckgo.com/?q={address}"),
            format!("https://github.com/search?q={address}&type=code&x=1"),
            format!("https://github.com/search?type=code&q={address}"),
            "https://github.com/search?q=evil&type=code".to_string(),
            format!("https://x.com/search?q={address}&f=live&x=1"),
            format!("https://x.com/search?q={address}0&f=live"),
            format!("https://x.com/search#q={address}&f=live"),
            format!("https://www.google.com/search?q=%22{}%22", &address[..41]),
        ] {
            assert!(!allowed(&url), "{url}");
        }
        assert!(allowed(
            "https://github.com/search?q=0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48&type=code"
        ));
    }

    #[test]
    fn rejects_what_a_url_is_not_made_of() {
        assert!(!allowed("https://github.com/a b"));
        assert!(!allowed("https://github.com/a\nb"));
        assert!(!allowed("https://github.com/a\u{0}b"));
        assert!(!allowed("https://github.com/a|b"));
        assert!(!allowed("https://github.com/a^b"));
        assert!(!allowed("https://github.com/a\"b"));
        assert!(!allowed("https://github.com/a<b>"));
        assert!(!allowed("https://github.com/ü"));
        assert!(allowed(
            "https://github.com/x/blob/master/registry/a/calldata-b.json"
        ));
        assert!(allowed("https://4byte.sourcify.dev/?q=0xa9059cbb&x=1"));
    }

    #[test]
    fn opener_never_uses_a_shell_and_passes_the_url_as_one_argument() {
        let url = "https://github.com/registry/x&calc.exe&.json";
        let command = opener(url);
        let program = command.get_program().to_string_lossy();
        assert!(!program.contains("cmd"), "{program}");
        assert!(!program.contains("sh"), "{program}");
        assert_eq!(command.get_args().last().unwrap(), url);
    }
}

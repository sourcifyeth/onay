//! Registers the relay with Chromium-based browsers. Each browser reads a
//! JSON file from a fixed per-user directory and starts the binary named
//! in it. Only the extension IDs listed in the file may connect.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use onay_ipc::{EXTENSION_ID, HOST_NAME};
use serde::Serialize;

/// Browser configuration directories, relative to the user's home. A
/// browser that has none is not installed and is skipped.
#[cfg(target_os = "linux")]
const BROWSER_DIRS: &[&str] = &[
    ".config/google-chrome",
    ".config/google-chrome-beta",
    ".config/google-chrome-unstable",
    ".config/chromium",
    ".config/BraveSoftware/Brave-Browser",
    ".config/BraveSoftware/Brave-Browser-Beta",
    ".config/BraveSoftware/Brave-Browser-Nightly",
    ".config/microsoft-edge",
    ".config/microsoft-edge-beta",
    ".config/microsoft-edge-dev",
    ".config/vivaldi",
    ".config/vivaldi-snapshot",
];
/// On macOS, Brave reads the directory of Chrome, and makes it when it is
/// missing. The peer check in `peer.rs` refuses Chromium, but it gets a
/// manifest too, so that it gets the reason and not "host not found".
#[cfg(target_os = "macos")]
const BROWSER_DIRS: &[&str] = &[
    "Library/Application Support/Google/Chrome",
    "Library/Application Support/Google/Chrome Beta",
    "Library/Application Support/Google/Chrome Dev",
    "Library/Application Support/Google/Chrome Canary",
    "Library/Application Support/Chromium",
    "Library/Application Support/Microsoft Edge",
    "Library/Application Support/Microsoft Edge Beta",
    "Library/Application Support/Microsoft Edge Dev",
    "Library/Application Support/Microsoft Edge Canary",
    "Library/Application Support/Vivaldi",
    "Library/Application Support/Arc/User Data",
];
#[cfg(not(any(target_os = "linux", target_os = "macos")))]
compile_error!("Onay supports Linux and macOS only");

#[derive(Serialize)]
struct HostManifest<'a> {
    name: &'a str,
    description: &'a str,
    path: &'a Path,
    #[serde(rename = "type")]
    kind: &'a str,
    allowed_origins: [String; 1],
}

/// One manifest file and whether writing it worked.
#[derive(Clone, Serialize)]
pub struct Installed {
    pub path: PathBuf,
    pub error: Option<String>,
}

/// Writes the manifest into every installed browser's directory.
pub fn install(relay: &Path) -> Vec<Installed> {
    match std::env::home_dir() {
        Some(home) => install_into(&home, relay, &[]),
        None => vec![Installed {
            path: PathBuf::new(),
            error: Some("home directory unknown".into()),
        }],
    }
}

/// Writes the manifest for each browser that has a directory now and no
/// manifest path in `known`. A browser gets its directory at its first
/// start, which can be after the start of the app.
pub fn install_new(relay: &Path, known: &[PathBuf]) -> Vec<Installed> {
    std::env::home_dir()
        .map(|home| install_into(&home, relay, known))
        .unwrap_or_default()
}

fn install_into(home: &Path, relay: &Path, known: &[PathBuf]) -> Vec<Installed> {
    let manifest = HostManifest {
        name: HOST_NAME,
        description: "Onay native messaging relay",
        path: relay,
        kind: "stdio",
        allowed_origins: [format!("chrome-extension://{EXTENSION_ID}/")],
    };
    let json = serde_json::to_vec_pretty(&manifest).expect("manifest serializes");
    BROWSER_DIRS
        .iter()
        .map(|dir| home.join(dir))
        .filter(|dir| dir.is_dir())
        .map(|dir| {
            dir.join("NativeMessagingHosts")
                .join(format!("{HOST_NAME}.json"))
        })
        .filter(|path| !known.contains(path))
        .map(|path| {
            let error = write(&path, &json).err().map(|e| e.to_string());
            Installed { path, error }
        })
        .collect()
}

fn write(path: &Path, json: &[u8]) -> io::Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(path, json)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_home(name: &str) -> PathBuf {
        let home =
            std::env::temp_dir().join(format!("onay-manifest-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&home);
        home
    }

    #[test]
    fn writes_one_manifest_per_installed_browser() {
        let home = temp_home("installed");
        fs::create_dir_all(home.join(BROWSER_DIRS[1])).unwrap();

        let installed = install_into(&home, Path::new("/opt/onay/onay-relay"), &[]);
        assert_eq!(installed.len(), 1);
        assert!(installed[0].error.is_none());
        assert!(installed[0].path.starts_with(home.join(BROWSER_DIRS[1])));

        let json: serde_json::Value =
            serde_json::from_slice(&fs::read(&installed[0].path).unwrap()).unwrap();
        assert_eq!(json["name"], HOST_NAME);
        assert_eq!(json["type"], "stdio");
        assert_eq!(json["path"], "/opt/onay/onay-relay");
        assert_eq!(
            json["allowed_origins"][0],
            format!("chrome-extension://{EXTENSION_ID}/")
        );
        let _ = fs::remove_dir_all(&home);
    }

    #[test]
    fn writes_only_for_a_browser_that_is_not_known() {
        let home = temp_home("new");
        let relay = Path::new("/opt/onay/onay-relay");
        fs::create_dir_all(home.join(BROWSER_DIRS[0])).unwrap();
        let first = install_into(&home, relay, &[]);
        assert_eq!(first.len(), 1);
        let mut known = vec![first[0].path.clone()];

        // Nothing changed. A write would bring the file back.
        fs::remove_file(&known[0]).unwrap();
        assert!(install_into(&home, relay, &known).is_empty());
        assert!(!known[0].exists());

        // A second browser starts for the first time.
        fs::create_dir_all(home.join(BROWSER_DIRS[1])).unwrap();
        let second = install_into(&home, relay, &known);
        assert_eq!(second.len(), 1);
        assert!(second[0].error.is_none());
        assert!(second[0].path.starts_with(home.join(BROWSER_DIRS[1])));
        assert!(second[0].path.is_file());
        assert!(!known[0].exists());

        known.push(second[0].path.clone());
        assert!(install_into(&home, relay, &known).is_empty());
        let _ = fs::remove_dir_all(&home);
    }

    #[test]
    fn failed_write_is_reported() {
        let home = temp_home("failed");
        let dir = home.join(BROWSER_DIRS[0]);
        fs::create_dir_all(&dir).unwrap();
        // A file is in the place of the directory.
        fs::write(dir.join("NativeMessagingHosts"), b"").unwrap();

        let installed = install_into(&home, Path::new("/opt/onay/onay-relay"), &[]);
        assert_eq!(installed.len(), 1);
        assert!(installed[0].error.is_some());
        let _ = fs::remove_dir_all(&home);
    }
}

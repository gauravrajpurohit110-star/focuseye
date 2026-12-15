#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/gauravrajpurohit110-star/focuseye"
ZIP_URL="${REPO_URL}/releases/latest/download/FOCUSEYE-v2.0.0.zip"
OS="$(uname -s)"

if [[ "$OS" == "Darwin" ]]; then
  INSTALL_DIR="$HOME/Library/Application Support/FOCUSEYE"
else
  INSTALL_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/focuseye"
fi

TMP_ZIP="$(mktemp -t focuseye.XXXXXX.zip)"
trap 'rm -f "$TMP_ZIP"' EXIT

echo "=== FOCUSEYE Installer ($OS) ==="
rm -rf "$INSTALL_DIR"
mkdir -p "$INSTALL_DIR"

echo "Downloading FOCUSEYE from GitHub Releases..."
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$ZIP_URL" -o "$TMP_ZIP"
elif command -v wget >/dev/null 2>&1; then
  wget -qO "$TMP_ZIP" "$ZIP_URL"
else
  echo "Error: curl or wget is required." >&2
  exit 1
fi

echo "Extracting to $INSTALL_DIR..."
if command -v unzip >/dev/null 2>&1; then
  unzip -oq "$TMP_ZIP" -d "$INSTALL_DIR"
elif command -v python3 >/dev/null 2>&1; then
  python3 -m zipfile -e "$TMP_ZIP" "$INSTALL_DIR"
else
  echo "Error: unzip or python3 is required to extract." >&2
  exit 1
fi

# Copy path to clipboard if possible
if [[ "$OS" == "Darwin" ]] && command -v pbcopy >/dev/null 2>&1; then
  printf "%s" "$INSTALL_DIR" | pbcopy
  echo "Path copied to clipboard (pbcopy)."
elif command -v wl-copy >/dev/null 2>&1; then
  printf "%s" "$INSTALL_DIR" | wl-copy
elif command -v xclip >/dev/null 2>&1; then
  printf "%s" "$INSTALL_DIR" | xclip -selection clipboard
elif command -v xsel >/dev/null 2>&1; then
  printf "%s" "$INSTALL_DIR" | xsel --clipboard --input
fi

echo ""
echo "FOCUSEYE installed at:"
echo "  $INSTALL_DIR"
echo ""
echo "Now load it in your browser (Chrome / Brave / Edge / Chromium):"
echo "  1. Open chrome://extensions (or brave://extensions / edge://extensions)"
echo "  2. Turn ON 'Developer mode' (top-right)"
echo "  3. Click 'Load unpacked' and select: $INSTALL_DIR"

if [[ "$OS" == "Darwin" ]]; then
  if [[ -d "/Applications/Brave Browser.app" ]]; then
    open -a "Brave Browser" "brave://extensions" || true
  elif [[ -d "/Applications/Google Chrome.app" ]]; then
    open -a "Google Chrome" "chrome://extensions" || true
  fi
fi

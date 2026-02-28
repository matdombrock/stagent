#!/bin/sh

set -e

function install() {
  # Ensure the shebang is present in stagent.ts
  if ! head -n 1 $1.ts | grep -q '^#!.*bun'; then
    echo 'Adding shebang to $1.ts'
    (echo '#!/usr/bin/env bun'; cat stage.ts) > $1.ts.tmp && mv $1.ts.tmp $1.ts
  fi
  
  # Make stage.ts executable
  chmod +x $1.ts
  
  # Ensure ~/.local/bin exists
  mkdir -p ~/.local/bin
  
  # Symlink stage.ts as "stage" in ~/.local/bin
  ln -sf "$PWD/$1.ts" ~/.local/bin/$1
  
  echo "Installed '$1' to ~/.local/bin/$1"
}

install "stagent"
install "stagent-server"

echo "Make sure ~/.local/bin is in your PATH."

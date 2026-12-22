#!/bin/sh
# Cópia diária do banco e das fotos; guarda 14 dias. O ".backup" do SQLite é seguro com o site no ar.
set -eu
DADOS=/opt/pandora/dados
DESTINO=/opt/pandora/backup
DIA=$(date +%F)
mkdir -p "$DESTINO"
sqlite3 "$DADOS/pandora.db" ".backup '$DESTINO/pandora-$DIA.db'"
mkdir -p "$DADOS/fotos"
tar -czf "$DESTINO/fotos-$DIA.tar.gz" -C "$DADOS" fotos
find "$DESTINO" -type f \( -name 'pandora-*.db' -o -name 'fotos-*.tar.gz' \) -mtime +14 -delete

#!/bin/sh
# Copia o banco gerado no build para o volume compartilhado com as APIs.
# Só copia quando o arquivo mudou; a cópia é atômica (arquivo temporário + mv).
set -eu

ORIGEM=/opt/banco/calculadora-pro.db
DESTINO_DIR=/dados
DESTINO="$DESTINO_DIR/calculadora-pro.db"

if [ -f "$DESTINO" ] && cmp -s "$ORIGEM" "$DESTINO"; then
    echo "[db-init] Banco já está atualizado no volume."
    exit 0
fi

echo "[db-init] Copiando banco para o volume..."
cp "$ORIGEM" "$DESTINO.tmp"
chmod 444 "$DESTINO.tmp"
mv -f "$DESTINO.tmp" "$DESTINO"
echo "[db-init] Banco pronto: $(ls -lh "$DESTINO" | awk '{print $5}')"

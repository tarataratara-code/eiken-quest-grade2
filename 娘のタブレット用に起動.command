#!/bin/zsh

cd "$(dirname "$0")" || exit 1

PORT=4176
while lsof -nP -iTCP:${PORT} -sTCP:LISTEN >/dev/null 2>&1; do
  PORT=$((PORT + 1))
done

IP=$(ifconfig | awk '/inet / && $2 !~ /^127\./ { print $2; exit }')

clear
echo "🐶 Dog Café Quest — Eiken Grade 2 Prep"
echo
echo "このMacでは:"
echo "  http://127.0.0.1:${PORT}/"
echo
if [ -n "$IP" ]; then
  echo "娘さんのタブレット/別PCでは、同じWi-Fiにつないでから:"
  echo "  http://${IP}:${PORT}/"
else
  echo "Wi-FiのIPアドレスを自動取得できませんでした。"
  echo "システム設定 > Wi-Fi > 詳細 で、このMacのIPアドレスを確認してください。"
fi
echo
echo "使い終わったら、このターミナルで Control + C を押すか、ウィンドウを閉じてください。"
echo

open "http://127.0.0.1:${PORT}/" >/dev/null 2>&1
python3 server.py --host 0.0.0.0 --port "$PORT"

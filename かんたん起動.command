#!/bin/zsh

cd "$(dirname "$0")" || exit 1

mkdir -p data

PID_FILE="data/server.pid"
PORT_FILE="data/server-port.txt"
LOG_FILE="data/server.log"

if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" >/dev/null 2>&1; then
  PORT=$(cat "$PORT_FILE" 2>/dev/null)
  [ -z "$PORT" ] && PORT=4176
else
  PORT=4176
  while lsof -nP -iTCP:${PORT} -sTCP:LISTEN >/dev/null 2>&1; do
    PORT=$((PORT + 1))
  done
  nohup python3 server.py --host 0.0.0.0 --port "$PORT" > "$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"
  echo "$PORT" > "$PORT_FILE"
  sleep 1
fi

IP=$(ipconfig getifaddr en0 2>/dev/null)
[ -z "$IP" ] && IP=$(ipconfig getifaddr en1 2>/dev/null)
[ -z "$IP" ] && IP=$(ifconfig | awk '/inet / && $2 !~ /^127\./ { print $2; exit }')

open "http://127.0.0.1:${PORT}/" >/dev/null 2>&1

clear
echo "🐶 Dog Café Quest を起動しました"
echo
echo "このMac:"
echo "  http://127.0.0.1:${PORT}/"
echo
if [ -n "$IP" ]; then
  echo "娘さんのタブレット/別PC:"
  echo "  http://${IP}:${PORT}/"
else
  echo "タブレット用IPを自動取得できませんでした。"
  echo "Macとタブレットを同じWi-Fiにつないでから、もう一度起動してください。"
fi
echo
echo "この画面は閉じて大丈夫です。"
echo "止めたい時は「サーバー停止.command」をダブルクリックしてください。"
echo
read -k 1 "?閉じるには何かキーを押してください..."

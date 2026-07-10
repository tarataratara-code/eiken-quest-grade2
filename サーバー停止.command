#!/bin/zsh

cd "$(dirname "$0")" || exit 1

PID_FILE="data/server.pid"

if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" >/dev/null 2>&1; then
  kill "$(cat "$PID_FILE")"
  rm -f "$PID_FILE"
  echo "Dog Café Quest の共有サーバーを停止しました。"
else
  echo "起動中の共有サーバーは見つかりませんでした。"
fi

echo
read -k 1 "?閉じるには何かキーを押してください..."

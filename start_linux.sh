#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "🎄 Xmas Tree Party — Arch Linux / Linux Launcher"

if ! command -v node >/dev/null 2>&1; then
  echo "❌ Node.js chưa được cài đặt."
  echo "   Trên Arch Linux, hãy chạy: sudo pacman -S nodejs npm"
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "❌ npm chưa được cài đặt."
  echo "   Trên Arch Linux, hãy chạy: sudo pacman -S npm"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "📦 Đang cài đặt thư viện (npm install)..."
  npm install
fi

# Print detected LAN IP before starting server
LAN_IP=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}' || true)
if [ -n "${LAN_IP}" ]; then
  echo "🌐 Địa chỉ LAN dự kiến: http://${LAN_IP}:3000"
fi

echo "🚀 Đang khởi động server..."
exec node server.js

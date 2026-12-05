#!/usr/bin/env bash
# Hook PostToolUse: tiap Claude selesai ngedit file kode, cek lint (file itu), typecheck, dan test terkait.
# Exit 2 = hasilnya dikirim balik ke Claude biar langsung dibenerin.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

file=$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write(j.tool_input?.file_path??"")}catch{}})')
case "$file" in
  *.ts|*.tsx|*.mjs|*.json|*.sql) ;;
  *) exit 0 ;;
esac
[ -d node_modules ] || exit 0

out=$(
  {
    case "$file" in *.ts|*.tsx|*.mjs) pnpm -s exec eslint --no-warn-ignored "$file" || exit 1 ;; esac
    pnpm -s typecheck || exit 1
    pnpm -s exec vitest related --run --project unit --passWithNoTests "$file" || exit 1
  } 2>&1
)
status=$?
if [ $status -ne 0 ]; then
  printf 'Cek otomatis gagal setelah edit %s:\n%s\n' "$file" "$(printf '%s' "$out" | tail -40)" >&2
  exit 2
fi
exit 0

# AGENTS.md

## Windows 批处理文件编码规则

- 生成或修改 `.cmd` / `.bat` 文件时，必须使用无 BOM UTF-8 写入。
- 不要使用 `Set-Content -Encoding UTF8` 写入 `.cmd` / `.bat`。
- 推荐写法：
  `[System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))`
- 原因：Windows PowerShell 5.1 可能写入 UTF-8 BOM，导致批处理开头乱码，例如 `锘緻echo off`。

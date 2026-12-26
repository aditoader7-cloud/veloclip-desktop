# VeloClip local server for Windows (zero install needed).
# Serves ..\web on http://localhost:8080 with COOP/COEP headers for multi-threaded Whisper WASM.
param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\web')).Path
$mime = @{
  '.html'        = 'text/html; charset=utf-8'
  '.js'          = 'text/javascript; charset=utf-8'
  '.mjs'         = 'text/javascript; charset=utf-8'
  '.wasm'        = 'application/wasm'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.png'         = 'image/png'
  '.svg'         = 'image/svg+xml'
  '.woff2'       = 'font/woff2'
  '.txt'         = 'text/plain; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "VeloClip rulează la http://localhost:$Port  (închide această fereastră pentru oprire)"
if (-not $NoBrowser) {
  Start-Process "http://localhost:$Port/index.html"
}
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
      $reqPath = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      if ($reqPath.EndsWith('/')) { $reqPath += 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $reqPath.TrimStart('/')))
      $ctx.Response.Headers.Add('Cross-Origin-Opener-Policy', 'same-origin')
      $ctx.Response.Headers.Add('Cross-Origin-Embedder-Policy', 'require-corp')
      $ctx.Response.Headers.Add('Cross-Origin-Resource-Policy', 'same-origin')
      $ctx.Response.Headers.Add('Cache-Control', 'no-cache')
      if (-not $file.StartsWith($root) -or -not (Test-Path $file -PathType Leaf)) {
        $ctx.Response.StatusCode = 404
        $ctx.Response.Close()
        continue
      }
      $ext = [IO.Path]::GetExtension($file).ToLower()
      $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
      $bytes = [IO.File]::ReadAllBytes($file)
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } catch { } finally { $ctx.Response.Close() }
  }
} finally {
  $listener.Stop()
}

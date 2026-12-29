# Launches TOEFL Writing Coach from the desktop shortcut.
# - If the local server is already running on port 3001, just opens the browser.
# - Otherwise starts it in a minimized console window (production build when present,
#   dev server otherwise), waits until it is ready, then opens the browser.
# Close the minimized "TOEFL Writing Coach server" window to stop the server.

$ErrorActionPreference = 'Stop'

$ProjectDir = Split-Path -Parent $PSScriptRoot
$Port = 3001
$BaseUrl = "http://localhost:$Port"
$Npm = 'C:\Program Files\nodejs\npm.cmd'

function Test-CoachServer {
  # A TCP connect check is fast, never hits a proxy, and is true once Next.js is listening.
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $async = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
    return ($async.AsyncWaitHandle.WaitOne(750) -and $client.Connected)
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

if (-not (Test-CoachServer)) {
  if (-not (Test-Path -LiteralPath $Npm)) { $Npm = 'npm.cmd' }

  if (Test-Path -LiteralPath (Join-Path $ProjectDir '.next\BUILD_ID')) {
    $npmArgs = "run start -- -p $Port"
    $windowTitle = 'TOEFL Writing Coach server - close this window to stop'
  } else {
    $npmArgs = "run dev -- -p $Port"
    $windowTitle = 'TOEFL Writing Coach dev server - close this window to stop'
  }

  # Run in its own minimized console so the server keeps running after this script exits.
  $cmdLine = "title $windowTitle & `"$Npm`" $npmArgs"
  Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', $cmdLine -WorkingDirectory $ProjectDir -WindowStyle Minimized

  $deadline = (Get-Date).AddSeconds(45)
  while (-not (Test-CoachServer) -and (Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 500
  }
}

if (Test-CoachServer) {
  Start-Process $BaseUrl
  exit 0
}

Add-Type -AssemblyName PresentationFramework
[void][System.Windows.MessageBox]::Show(
  "TOEFL Writing Coach could not start its local server.`n`nCheck the minimized 'TOEFL Writing Coach server' window for an error, or run 'npm run dev' in:`n$ProjectDir",
  'TOEFL Writing Coach',
  'OK',
  'Warning'
)
exit 1

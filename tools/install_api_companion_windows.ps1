param([string]$ExtensionId = '', [switch]$Uninstall)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms

function Show-Info([string]$Message, [string]$Title = 'Prompt Wizard API companion') {
  [void][System.Windows.Forms.MessageBox]::Show($Message, $Title)
}
try {
  $companionHome = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'PromptWizardCompanion'))
  $companionBin = [IO.Path]::GetFullPath((Join-Path $companionHome 'bin'))
  if (-not $companionBin.StartsWith($companionHome + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Unexpected installation location.' }
  $companionExe = Join-Path $companionBin 'PromptWizardCompanion.exe'
  $registration = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\org.promptwizard.companion'

  if ($Uninstall) {
    if (Test-Path -LiteralPath $companionExe) {
      & $companionExe --forget-all
      if ($LASTEXITCODE -ne 0) { throw 'Removal cancelled or saved keys could not be removed. The companion remains installed.' }
    }
    if (Test-Path -LiteralPath $registration) { Remove-Item -LiteralPath $registration }
    # Only known installation files are removed. Other local data is not recursively deleted.
    foreach ($knownFile in @('PromptWizardCompanion.exe', 'org.promptwizard.companion.json')) {
      $removeTarget = [IO.Path]::GetFullPath((Join-Path $companionBin $knownFile))
      if (-not $removeTarget.StartsWith($companionBin + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Unexpected removal location.' }
      if (Test-Path -LiteralPath $removeTarget) { Remove-Item -LiteralPath $removeTarget }
    }
    Show-Info 'The API companion and its saved keys were removed. Offline review still works. Your provider account remains unchanged.'
    exit 0
  }

  if (-not $ExtensionId) {
    $form = New-Object System.Windows.Forms.Form
    $form.Text = 'Connect Prompt Wizard to Chrome'; $form.Width = 560; $form.Height = 260
    $form.StartPosition = 'CenterScreen'; $form.FormBorderStyle = 'FixedDialog'; $form.MaximizeBox = $false; $form.MinimizeBox = $false
    $instructions = New-Object System.Windows.Forms.Label
    $instructions.Text = "Paste the extension ID shown in Prompt Wizard's API setup.`r`nYou can also find it at chrome://extensions under Prompt Wizard.`r`n`r`nThis installs a local companion for that extension only. No key is requested here."
    $instructions.SetBounds(20, 18, 505, 95)
    $entry = New-Object System.Windows.Forms.TextBox; $entry.SetBounds(20, 120, 505, 26); $entry.MaxLength = 32
    $install = New-Object System.Windows.Forms.Button; $install.Text = 'Install companion'; $install.SetBounds(355, 165, 170, 32); $install.DialogResult = 'OK'
    $cancel = New-Object System.Windows.Forms.Button; $cancel.Text = 'Cancel'; $cancel.SetBounds(245, 165, 95, 32); $cancel.DialogResult = 'Cancel'
    $form.Controls.AddRange(@($instructions, $entry, $install, $cancel)); $form.AcceptButton = $install; $form.CancelButton = $cancel
    if ($form.ShowDialog() -ne 'OK') { $form.Dispose(); exit 2 }
    $ExtensionId = $entry.Text.Trim(); $form.Dispose()
  }
  if ($ExtensionId -cnotmatch '^[a-p]{32}$') { throw 'The extension ID must contain exactly 32 lowercase letters from a through p. Copy it from the API setup screen and try again.' }
  $workspaceRoot = Split-Path -Parent $PSScriptRoot
  $source = Join-Path $workspaceRoot 'companion\windows\PromptWizardCompanion.cs'
  if (-not (Test-Path -LiteralPath $source)) { throw 'Companion source is missing. Extract the entire Windows download before installing.' }
  $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  if (-not (Test-Path -LiteralPath $compiler)) { $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
  if (-not (Test-Path -LiteralPath $compiler)) { throw 'The Windows .NET Framework compiler is unavailable. This companion needs .NET Framework 4.x. Offline review remains available.' }
  New-Item -ItemType Directory -Force -Path $companionBin | Out-Null
  $stagedExe = Join-Path $companionBin ('PromptWizardCompanion-' + [Guid]::NewGuid().ToString('N') + '.exe')
  try {
    & $compiler /nologo /codepage:65001 /target:exe "/out:$stagedExe" /reference:System.Web.Extensions.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll $source | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Windows could not build the companion. No API key was requested.' }
    & $stagedExe --self-test | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'The companion check failed. Installation stopped.' }
    Move-Item -LiteralPath $stagedExe -Destination $companionExe -Force
  } finally { if (Test-Path -LiteralPath $stagedExe) { Remove-Item -LiteralPath $stagedExe } }
  $manifestPath = Join-Path $companionBin 'org.promptwizard.companion.json'
  $manifest = [ordered]@{ name = 'org.promptwizard.companion'; description = 'Prompt Wizard personal-key companion'; path = $companionExe; type = 'stdio'; allowed_origins = @("chrome-extension://$ExtensionId/") }
  [IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding($false)))
  New-Item -Path $registration -Force | Out-Null
  Set-Item -LiteralPath $registration -Value $manifestPath
  Show-Info 'Installed for your Windows account. Return to Prompt Wizard, choose Check connection setup, then Add a connection. The companion will open its own protected-key setup window. No server or terminal needs to stay open.'
  exit 0
} catch {
  # Only installation messages are shown; this process never reads API keys.
  Show-Info $_.Exception.Message 'API companion setup did not finish'
  exit 1
}

# Download optional model files using Windows PowerShell 5.1 and Windows curl.
# The CMD launchers change execution policy for this process only, never the computer.
[CmdletBinding()]
param(
    [ValidateSet('classifier', 'writing')]
    [string]$Model = 'classifier',
    [string]$ProjectRoot = '',
    # Local test fixtures may supply an HTTP loopback URL. Normal installs use HTTPS.
    [string]$SourceBaseUri = ''
)

$ErrorActionPreference = 'Stop'

function Assert-LocalPath([string]$File, [string]$Root) {
    $full = [IO.Path]::GetFullPath($File)
    $prefix = [IO.Path]::GetFullPath($Root).TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
    if (-not $full.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'The model destination must stay inside this project.'
    }
    $current = $full
    while ($current.Length -ge $prefix.Length) {
        $item = Get-Item -LiteralPath $current -Force -ErrorAction SilentlyContinue
        if ($item) {
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                throw 'A model destination is a linked file or folder. Use a regular local project folder.'
            }
        }
        $parent = Split-Path -Parent $current
        if (-not $parent -or $parent -eq $current) { break }
        $current = $parent
    }
}

function Get-LocalSha256([string]$File) {
    $stream = [IO.File]::OpenRead($File)
    $algorithm = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
    finally { $algorithm.Dispose(); $stream.Dispose() }
}

function Assert-DownloadedFile([string]$File, [string]$Name) {
    if (-not (Test-Path -LiteralPath $File -PathType Leaf) -or (Get-Item -LiteralPath $File).Length -eq 0) {
        throw "The download for $Name was empty."
    }
    if ($Name.EndsWith('.json', [StringComparison]::OrdinalIgnoreCase)) {
        try {
            # Unlike ConvertFrom-Json in PS 5.1, this preserves case-sensitive tokenizer vocab keys.
            $parsed = $script:jsonReader.DeserializeObject([IO.File]::ReadAllText($File))
            if ($parsed -isnot [Collections.IDictionary]) { throw 'Expected a JSON object.' }
        } catch { throw "The download for $Name was not a valid JSON object. Please try again." }
    }
    if ($Name.EndsWith('.onnx', [StringComparison]::OrdinalIgnoreCase) -and $script:expectedWeightHash) {
        if ((Get-LocalSha256 $File) -ne $script:expectedWeightHash) {
            throw "The model checksum did not match the pinned download for $Name. Nothing was installed from that download."
        }
    }
}

try {
    if (-not $ProjectRoot) { $ProjectRoot = Split-Path -Parent $PSScriptRoot }
    $project = [IO.Path]::GetFullPath($ProjectRoot)
    $extension = Join-Path $project 'extension'
    if (-not (Test-Path -LiteralPath (Join-Path $extension 'manifest.json') -PathType Leaf)) {
        throw 'The extension folder was not found. Extract the whole package first and keep the installer beside extension.'
    }
    foreach ($asset in @('transformers.min.js', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm')) {
        $runtimeFile = Join-Path (Join-Path $extension 'vendor') $asset
        if (-not (Test-Path -LiteralPath $runtimeFile -PathType Leaf) -or (Get-Item -LiteralPath $runtimeFile).Length -eq 0) {
            throw 'The bundled model runtime is missing. Download and extract the complete Windows package; this installer only adds model files.'
        }
    }
    $curl = Get-Command curl.exe -CommandType Application -ErrorAction SilentlyContinue
    if (-not $curl) { throw 'Windows curl.exe was not found. This helper needs a supported Windows 10 or Windows 11 installation.' }
    Add-Type -AssemblyName System.Web.Extensions
    $script:jsonReader = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $script:jsonReader.MaxJsonLength = [int]::MaxValue
    $script:jsonReader.RecursionLimit = 1024

    if ($Model -eq 'writing') {
        $folder = 'Qwen2.5-0.5B-Instruct'
        $upstream = 'https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/resolve/516c8d04add8a80c5228f32102b57953b8d421a9'
        $weightHash = '41834041ab1b29eff9fc592f1a29a1844133aea35832ea9fa91682be13016100'
        $files = @('config.json', 'generation_config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx')
        Write-Host 'Prompt Wizard - optional writing model (about 0.5 GB)'
    } else {
        $folder = 'all-MiniLM-L6-v2'
        $upstream = 'https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9'
        $weightHash = 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1'
        $files = @('config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx')
        Write-Host 'Prompt Wizard - optional task classifier (about 23 MB)'
    }
    $base = if ($SourceBaseUri) { $SourceBaseUri.TrimEnd('/') } else { $upstream }
    $uri = [Uri]$base
    if (-not $uri.IsAbsoluteUri -or ($uri.Scheme -ne 'https' -and -not ($uri.Scheme -eq 'http' -and $uri.IsLoopback))) {
        throw 'Downloads require HTTPS, or an HTTP loopback address for local tests.'
    }
    # Tiny loopback fixtures exercise downloads without using the real model weights.
    $script:expectedWeightHash = if ($SourceBaseUri -and $uri.IsLoopback) { $null } else { $weightHash }
    Write-Host 'Internet is needed for this download. No Node, Python, account or administrator access is needed.'
    Write-Host 'After installation, the model runs locally. Your prompts are not part of this download.'
    $modelRoot = Join-Path (Join-Path $extension 'models') $folder
    Assert-LocalPath $modelRoot $project
    [IO.Directory]::CreateDirectory((Join-Path $modelRoot 'onnx')) | Out-Null
    $receiptPath = Join-Path $modelRoot '.installation-receipt.json'
    $receipt = $null
    if (Test-Path -LiteralPath $receiptPath -PathType Leaf) {
        Assert-LocalPath $receiptPath $project
        try { $receipt = $script:jsonReader.DeserializeObject([IO.File]::ReadAllText($receiptPath)) } catch { $receipt = $null }
    }
    $installed = @()
    foreach ($file in $files) {
        $target = Join-Path $modelRoot $file
        $partial = "$target.partial"
        Assert-LocalPath $target $project
        Assert-LocalPath $partial $project
        $known = $null
        if ($receipt -and $receipt.model -eq $folder -and $receipt.source -eq $base) {
            $known = @($receipt.files | Where-Object { $_.path -eq $file }) | Select-Object -First 1
        }
        $complete = $false
        if ($known -and (Test-Path -LiteralPath $target -PathType Leaf)) {
            try {
                Assert-DownloadedFile $target $file
                $complete = (Get-Item -LiteralPath $target).Length -eq $known.bytes -and (Get-LocalSha256 $target) -eq $known.sha256
            } catch { $complete = $false }
        }
        if ($complete) { Write-Host "Checked existing $file" }
        else {
            Write-Host "Downloading $file ..."
            if (Test-Path -LiteralPath $partial) { Remove-Item -LiteralPath $partial -Force }
            try {
                & $curl.Path --fail --location --retry 2 --retry-delay 1 --connect-timeout 30 --proto '=http,https' --proto-redir '=https' --output $partial --url "$base/$file"
                if ($LASTEXITCODE -ne 0) { throw "Download did not finish for $file. Check your connection and run this installer again." }
                Assert-DownloadedFile $partial $file
                Move-Item -LiteralPath $partial -Destination $target -Force
            } catch {
                if (Test-Path -LiteralPath $partial -PathType Leaf) { Remove-Item -LiteralPath $partial -Force }
                throw
            }
        }
        $installed += @{ path = $file; bytes = (Get-Item -LiteralPath $target).Length; sha256 = (Get-LocalSha256 $target) }
    }
    $newReceipt = [ordered]@{ formatVersion = 1; model = $folder; source = $base; expectedWeightSha256 = $script:expectedWeightHash; installedAt = [DateTime]::UtcNow.ToString('o'); note = 'Normal downloads use a pinned repository revision and published ONNX checksum. Local hashes detect later file changes; these checks do not prove model output quality.'; files = $installed }
    $receiptPartial = "$receiptPath.partial"
    Assert-LocalPath $receiptPartial $project
    [IO.File]::WriteAllText($receiptPartial, $script:jsonReader.Serialize($newReceipt), (New-Object Text.UTF8Encoding($false)))
    Move-Item -LiteralPath $receiptPartial -Destination $receiptPath -Force
    Write-Host ''
    Write-Host 'Download complete. To use Prompt Wizard:'
    Write-Host '1. Open chrome://extensions in Chrome.'
    Write-Host '2. If already installed from this folder, click Reload. Otherwise enable Developer mode,'
    Write-Host "   click Load unpacked and select: $extension"
    Write-Host '3. Open a fresh Prompt Wizard tab.'
    if ($Model -eq 'writing') { Write-Host '4. Review a draft, build its preview, then open Suggest better wording.' }
    else { Write-Host '4. Tick Also suggest the task with the local model, then click Review.' }
    Write-Host 'The files were downloaded and locally checked. Model output quality is still experimental.'
    exit 0
} catch {
    Write-Host ''
    Write-Host "Installation could not finish: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Your draft is unchanged. Fix the problem above and run this installer again.'
    exit 1
}

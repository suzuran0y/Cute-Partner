$ErrorActionPreference = 'Stop'
$desktop = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$components = Join-Path $desktop '.runtime/components'
$voiceRoot = Join-Path $components 'voice-cosyvoice3'
$pointer = Get-Content -LiteralPath (Join-Path $voiceRoot 'active.json') -Raw | ConvertFrom-Json
if ($pointer.directory -notmatch '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$') { throw 'Invalid CosyVoice3 installation.' }
$python = Join-Path $voiceRoot "$($pointer.directory)/venv/Scripts/python.exe"
if (-not (Test-Path -LiteralPath $python -PathType Leaf)) { throw 'Install the compatible CosyVoice3 component first.' }
$root = Join-Path $components 'singing-separation'
$weights = Join-Path $root 'weights'
New-Item -ItemType Directory -Path $weights -Force | Out-Null
& $python -m pip --disable-pip-version-check install --no-deps --target (Join-Path $root 'packages') demucs==4.0.1 dora-search==0.1.12 julius==0.2.7 lameenc==1.8.1 openunmix==1.3.0 retrying==1.3.4 treetable==0.2.5 submitit==1.5.2
if ($LASTEXITCODE -ne 0) { throw 'Demucs dependency installation failed.' }
$filename = '955717e8-8726e21a.th'
$expected = '8726E21A993978C7BA086D3872E7608D7D5BFCA646CA4ACA459FFDA844FAA8B4'
$model = Join-Path $weights $filename
if ((Test-Path -LiteralPath $model) -and (Get-FileHash -LiteralPath $model).Hash -eq $expected) { Write-Output 'Demucs is ready.'; return }
$partial = Join-Path $weights ([guid]::NewGuid().ToString() + '.partial')
& curl.exe --fail --location --silent --show-error --max-time 600 --output $partial "https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/$filename"
if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $partial).Hash -ne $expected) { throw 'Demucs checkpoint checksum validation failed.' }
Move-Item -LiteralPath $partial -Destination $model -Force
Write-Output 'Demucs is ready.'

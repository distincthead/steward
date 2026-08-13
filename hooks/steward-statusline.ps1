$ClaudeDir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME ".claude" }
$Flag = Join-Path $ClaudeDir ".steward-active"
if (-not (Test-Path $Flag)) { exit 0 }

try {
    $Mode = (Get-Content $Flag -ErrorAction Stop | Select-Object -First 1).Trim()
} catch {
    exit 0
}
if ([string]::IsNullOrEmpty($Mode)) { exit 0 }
if ($Mode -eq "off") { exit 0 }

$Esc = [char]27
$Color = if ($Mode -eq "build") { "173" } else { "108" }
if ($Mode -eq "normal") {
    [Console]::Write("${Esc}[38;5;${Color}m[STEWARD]${Esc}[0m")
} else {
    $Suffix = $Mode.ToUpperInvariant()
    [Console]::Write("${Esc}[38;5;${Color}m[STEWARD:$Suffix]${Esc}[0m")
}

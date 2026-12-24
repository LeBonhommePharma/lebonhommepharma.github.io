# BonhommeHUD for World of Warcraft: Forever. Installs it, or updates it when it is there already.
#
#   irm https://thebonhomme.com/bhud/win | iex
#
# It writes in one place, the game's own folder: the add-on goes into Interface\AddOns, and the copy it replaces
# is moved to BonhommeHUD-backups, never deleted. Saved settings (the WTF folder) and other add-ons are not touched.
#
# Two things can be said before the line, in the same window:
#   $env:BHUD_UNDO = 1             put back what was there before the last run
#   $env:BHUD_GAME = 'THE FOLDER'  where World of Warcraft is, when it is not found by itself
#
# Written for Windows PowerShell 5.1, the one in every Windows 10 and 11. Everything is inside one block that is
# read whole before it runs, so a download cut off on the way runs nothing and nothing is left in the window.
& {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'      # 5.1 downloads many times slower while it draws its bar
  Set-StrictMode -Off
  try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072 } catch { }

  $from = 'https://thebonhomme.com/bhud'
  if ($env:BHUD_FROM) { $from = $env:BHUD_FROM }
  $name = 'BonhommeHUD'
  $pick = "Run this first, then the same line again:  `$env:BHUD_GAME = 'THE FOLDER'"
  $work = $null; $stage = $null; $game = $null; $keep = $null; $moved = $null; $addon = $null

  function Stop-Here($why) { throw "BHUD:$why" }

  function Test-Game($dir) {
    (Test-Path -LiteralPath $dir -PathType Container) -and
      ((Test-Path -LiteralPath (Join-Path $dir 'Interface')) -or (Test-Path -LiteralPath (Join-Path $dir 'WTF')) -or
        @(Get-ChildItem -LiteralPath $dir -Filter '*.exe' -ErrorAction SilentlyContinue).Count -gt 0)
  }

  function Find-Game($given) {
    if ($given) {
      $d = $given.Trim().Trim('"').TrimEnd('\', '/')
      $d = $d -replace '[\\/]_forever_([\\/].*)?$', ''      # _forever_ itself, or a folder inside it, will do
      $d = Join-Path $d '_forever_'
      if (Test-Game $d) { return (Convert-Path -LiteralPath $d) }
      Stop-Here "there is no World of Warcraft: Forever in $given. It is the folder that holds _forever_."
    }
    $try = @()
    # where the game's own installer wrote down its folder: the value names one version of the game, Forever is beside it
    foreach ($k in 'HKLM:\SOFTWARE\WOW6432Node\Blizzard Entertainment\World of Warcraft', 'HKLM:\SOFTWARE\Blizzard Entertainment\World of Warcraft') {
      $p = $null
      try { $p = (Get-ItemProperty -Path $k -ErrorAction Stop).InstallPath } catch { }
      if ($p) { $p = $p.TrimEnd('\', '/'); $try += $p; $try += (Split-Path -Parent $p) }
    }
    foreach ($drive in @(Get-PSDrive -PSProvider FileSystem)) {
      foreach ($sub in 'Program Files (x86)', 'Program Files', 'Games', '') {
        $root = $drive.Root
        if ($sub) { $root = Join-Path $root $sub }
        $try += (Join-Path $root 'World of Warcraft')
      }
    }
    $found = @()
    foreach ($t in $try) {
      if (-not $t) { continue }
      $d = Join-Path $t '_forever_'
      try { if ((Test-Game $d) -and ($found -notcontains $d)) { $found += $d } } catch { }      # an empty DVD drive, say
    }
    if ($found.Count -gt 1) { Stop-Here "Forever is in two places: $($found -join ' and '). $pick" }
    if ($found.Count -eq 0) { Stop-Here "World of Warcraft: Forever was not found. In Battle.net, the gear beside Play shows its folder. $pick" }
    $found[0]
  }

  function Assert-Closed($game) {
    # the game is any program that runs out of its folder; where Windows won't say from where, one named like its programs
    $programs = @(Get-ChildItem -LiteralPath $game -Filter '*.exe' -ErrorAction SilentlyContinue | ForEach-Object { $_.BaseName })
    $inside = $game.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
    foreach ($p in @(Get-Process)) {
      $path = $null
      try { $path = $p.Path } catch { }
      if ($path) { $open = $path.StartsWith($inside, [StringComparison]::OrdinalIgnoreCase) } else { $open = $programs -contains $p.ProcessName }
      if ($open) { Stop-Here 'World of Warcraft is open. Quit it, then run the same line again.' }
    }
  }

  function Get-Have($dir) {
    $toc = Join-Path $dir "$name.toc"
    if (Test-Path -LiteralPath $toc) {
      foreach ($l in @(Get-Content -LiteralPath $toc)) { if ($l -match '^## Version: *([0-9][0-9.]*)') { return $Matches[1] } }
    }
  }

  # .NET itself, not Get-FileHash and Expand-Archive: in 5.1 those two are script files, which a new Windows may refuse to load
  function Get-Sum($path) {
    $in = [IO.File]::OpenRead($path)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { [BitConverter]::ToString($sha.ComputeHash($in)).Replace('-', '') } finally { $in.Dispose(); $sha.Dispose() }
  }

  function Get-Prints($dir) {      # every file's name and content, as one text
    $root = (Get-Item -LiteralPath $dir -Force).FullName.TrimEnd('\', '/')
    (@(Get-ChildItem -LiteralPath $root -Recurse -Force | Where-Object { -not $_.PSIsContainer } | ForEach-Object {
          $_.FullName.Substring($root.Length + 1).Replace('\', '/') + ' ' + (Get-Sum $_.FullName) }) | Sort-Object) -join "`n"
  }

  function Get-File($what, $to) { Invoke-WebRequest -UseBasicParsing -Uri "$from/$what" -OutFile $to }

  # one change of name, whole or not at all. Move-Item is not that: where Windows refuses to move the folder, it moves the files
  # one by one, stops at the one it can't, and leaves the add-on in two halves
  function Move-Folder($old, $new) { [IO.Directory]::Move($old, $new) }

  function Move-Old($addon, $keep) {      # Windows will not move a folder while a program has it, or a file in it, open
    try { Move-Folder $addon (Join-Path $keep $name) }
    catch { Stop-Here "could not move the copy you had: another program is using its folder. Close that program, then run the same line again. Nothing was changed." }
    Join-Path $keep $name
  }

  function New-Keep($game) {      # a new folder for what this run replaces, named so that the newest sorts last
    $t = Get-Date -Format 'yyyyMMdd-HHmmss'
    $n = 0
    while (Test-Path -LiteralPath (Join-Path $game "$name-backups/$t-$n")) { $n++ }
    try { (New-Item -ItemType Directory -Force -Path (Join-Path $game "$name-backups/$t-$n")).FullName }
    catch { Stop-Here "can't write in $game. Nothing was changed." }
  }

  try {
    $game = Find-Game $env:BHUD_GAME
    $addons = Join-Path (Join-Path $game 'Interface') 'AddOns'
    $addon = Join-Path $addons $name
    Write-Host "World of Warcraft: Forever is in $game"
    Assert-Closed $game
    if ((Test-Path -LiteralPath $addon) -and ((Get-Item -LiteralPath $addon -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
      Stop-Here "$addon is a link to another folder, so it is left alone."
    }
    $have = Get-Have $addon

    if ($env:BHUD_UNDO) {
      $last = $null      # a folder that holds neither a copy nor the note was left by a run cut short before it changed anything
      if (Test-Path -LiteralPath (Join-Path $game "$name-backups")) {
        $last = @(Get-ChildItem -LiteralPath (Join-Path $game "$name-backups") | Where-Object { $_.PSIsContainer -and $_.Name -match '^[0-9]' -and
            ((Test-Path -LiteralPath (Join-Path $_.FullName $name)) -or (Test-Path -LiteralPath (Join-Path $_.FullName 'was-not-installed'))) } | Sort-Object Name)[-1]
      }
      if (-not $last) { Stop-Here "there is nothing to undo: no earlier run left a copy in $(Join-Path $game "$name-backups")." }
      $before = Join-Path $last.FullName $name
      $was = Get-Have $before
      $keep = New-Keep $game
      if (Test-Path -LiteralPath $addon) { $moved = Move-Old $addon $keep }
      if (Test-Path -LiteralPath $before) {
        Move-Folder $before $addon
        if (-not $moved) { Set-Content -LiteralPath (Join-Path $keep 'was-not-installed') -Value '' }
        $moved = $null
        $end = "DONE: $name $was is back, in place of $(if ($have) { $have } else { 'none' }). Open the game."
      } else {
        $moved = $null
        $end = "DONE: $name $have is out, as before the first install. Open the game."
      }
      Remove-Item -LiteralPath $last.FullName -Recurse -Force
      Write-Host ''; Write-Host $end
      return
    }

    $work = Join-Path ([IO.Path]::GetTempPath()) ('bhud-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    $answer = Join-Path $work 'latest.txt'
    try { Get-File 'latest.txt' $answer } catch { Stop-Here "could not reach $from. Nothing was changed." }
    $new = $null; $sum = $null
    foreach ($l in @(Get-Content -LiteralPath $answer)) {
      if ($l -match '^version=([0-9][0-9.]*)$') { $new = $Matches[1] }
      if ($l -match '^sha256=([0-9a-f]{64})$') { $sum = $Matches[1] }
    }
    if (-not ($new -and $sum)) { Stop-Here "what $from answered is not a $name release. Nothing was changed." }

    if ($have) {
      $a = @($have.Split('.') | ForEach-Object { [int64]$_ }); $b = @($new.Split('.') | ForEach-Object { [int64]$_ })
      for ($i = 0; $i -lt [Math]::Max($a.Count, $b.Count); $i++) {
        $x = 0; $y = 0
        if ($i -lt $a.Count) { $x = $a[$i] }
        if ($i -lt $b.Count) { $y = $b[$i] }
        if ($x -gt $y) { Write-Host ''; Write-Host "DONE: you have $name $have, newer than the $new on offer. Nothing was changed."; return }
        if ($x -lt $y) { break }
      }
    }

    $file = "$name-$new.zip"
    $zip = Join-Path $work $file
    try { Get-File $file $zip } catch { Stop-Here "$file did not come through. Nothing was changed." }
    if ((Get-Sum $zip) -ne $sum) { Stop-Here "$file arrived damaged. Nothing was changed. Run the line again." }
    $open = Join-Path $work 'new'
    try {
      Add-Type -AssemblyName System.IO.Compression.FileSystem
      [IO.Compression.ZipFile]::ExtractToDirectory($zip, $open)
    } catch { Stop-Here "$file could not be opened. Nothing was changed." }
    $fresh = Join-Path $open $name
    if (@(Get-ChildItem -LiteralPath $open -Force).Count -ne 1 -or (Get-Have $fresh) -ne $new) { Stop-Here "$file does not hold $name $new. Nothing was changed." }
    $prints = Get-Prints $fresh

    if ((Test-Path -LiteralPath $addon) -and (Get-Prints $addon) -eq $prints) {
      Write-Host ''; Write-Host "DONE: $name $new is already in place, the newest there is."
      return
    }

    # the new copy is made beside the old one and compared, so that the change itself is only a change of names
    try {
      New-Item -ItemType Directory -Force -Path $addons, (Join-Path $game "$name-backups") | Out-Null
      $stage = Join-Path $game "$name-backups/.new-$PID"
      Copy-Item -LiteralPath $fresh -Destination $stage -Recurse
      $same = (Get-Prints $stage) -eq $prints
    } catch { $same = $false }
    if (-not $same) { Stop-Here "could not write the new copy in $game (is the disk full, or the folder protected?). Nothing was changed." }
    Assert-Closed $game
    $keep = New-Keep $game
    if (Test-Path -LiteralPath $addon) { $moved = Move-Old $addon $keep }
    Move-Folder $stage $addon
    if (-not $moved) { Set-Content -LiteralPath (Join-Path $keep 'was-not-installed') -Value '' }
    $moved = $null; $stage = $null

    Write-Host ''
    if (-not $have) {
      Write-Host "DONE: $name $new is installed. Open the game."
      Write-Host 'At its first login it changes some game settings (nameplates, targeting, combat text).'
      Write-Host 'In the game, /bhud help lists what it does, and /bhud revert typed twice puts those settings back.'
    } elseif ($have -eq $new) {
      Write-Host "DONE: $name $new was not whole and is again. Open the game."
    } else {
      Write-Host "DONE: $name went from $have to $new. Open the game."
    }
    Write-Host 'To go back:  $env:BHUD_UNDO = 1  and the same line again.'
  } catch {
    $why = $_.Exception.Message
    if ($why.StartsWith('BHUD:')) { $why = $why.Substring(5) }
    Write-Host ''; Write-Host "STOP: $why"
  } finally {      # every way out passes here: an update cut off halfway gets the old copy back
    if ($moved -and $addon -and -not (Test-Path -LiteralPath $addon) -and (Test-Path -LiteralPath $moved)) {
      try { Move-Folder $moved $addon; Write-Host 'The copy you had is back in place.' }
      catch { Write-Host "The copy you had is safe in $moved. Move that folder to $addon by hand." }
    }
    foreach ($left in $stage, $work) { if ($left -and (Test-Path -LiteralPath $left)) { Remove-Item -LiteralPath $left -Recurse -Force } }
    $made = @($keep)
    if ($game) { $made += (Join-Path $game "$name-backups") }
    foreach ($m in $made) {      # these two go only when they hold nothing
      if ($m -and (Test-Path -LiteralPath $m) -and -not @(Get-ChildItem -LiteralPath $m -Force).Count) { Remove-Item -LiteralPath $m }
    }
    Remove-Item Env:BHUD_UNDO -ErrorAction SilentlyContinue
  }
}

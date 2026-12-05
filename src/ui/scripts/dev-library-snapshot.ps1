# Dev preview with your own games.
#
# Reads the same local sources as the Library module (docs/PLAN.md 5.1): Steam's files, Epic's manifests and the
# registry entries of GOG, Ubisoft, Rockstar, EA, Battle.net, plus Xbox game folders. Writes src/ui/dev-data/library.json,
# which `npm run dev` then shows instead of the made-up games. Reads only; changes nothing on the PC.
# The file stays on this PC (dev-data/ is git-ignored). Run it again after installing or removing games.
#
#   powershell -ExecutionPolicy Bypass -File src/ui/scripts/dev-library-snapshot.ps1
#   powershell -ExecutionPolicy Bypass -File src/ui/scripts/dev-library-snapshot.ps1 -NoArtwork
#
# Like the app, games outside Steam get artwork without any key: their title is looked up on Wikidata (open data),
# and when Wikidata knows the game's Steam app id, Steam's published images are used. Only game titles are sent.
# Games that are not found get the default card. -NoArtwork skips the lookup (no internet needed).
#
# This mirrors the C# connectors for previewing only; the app itself never uses this script.

param([switch]$NoArtwork)

$ErrorActionPreference = 'Stop'
$games = New-Object System.Collections.Generic.List[object]
$platforms = [ordered]@{}
$folders = New-Object System.Collections.Generic.List[string]
$steamIdOf = @{}   # game id -> Steam app id found through Wikidata, used for the genre lookup at the end
$nextId = [long]1099511627776   # other platforms get ids above every Steam app id, like GameIds in Core

function Normalize([string]$path) {
    try { return ([IO.Path]::GetFullPath($path.Replace('/', '\'))).TrimEnd('\') + '\' } catch { return $path }
}

function Add-Game($platform, $title, $folder, [bool]$installed, $appId = $null, $playtime = $null) {
    if ($folder -and $platform -ne 'manual') {
        $norm = Normalize $folder
        foreach ($known in $folders) { if ($known.StartsWith($norm, 'OrdinalIgnoreCase') -or $norm.StartsWith($known, 'OrdinalIgnoreCase')) { return } }
        $folders.Add($norm)
    }
    if ($appId) { $id = [long]$appId } else { $script:nextId += 1; $id = $script:nextId }
    $art = if ($appId) { "https://cdn.cloudflare.steamstatic.com/steam/apps/$appId" } else { $null }
    $games.Add([ordered]@{
        id = $id; title = $title; platform = $platform; installed = $installed
        playtimeMinutes = $playtime; lastPlayedAt = $null
        accentColor = "hsl($(($id % 1000003) * 137 % 360) 85% 62%)"
        coverUrl = if ($art) { "$art/library_600x900.jpg" } else { $null }
        heroUrl = if ($art) { "$art/library_hero.jpg" } else { $null }
        logoUrl = if ($art) { "$art/logo.png" } else { $null }
        favorite = $false; hidden = $false; genres = @(); collections = @()
    })
}

function Values($path) { Get-ItemProperty -Path $path -ErrorAction SilentlyContinue }
function SubKeys($path) { Get-ChildItem -Path $path -ErrorAction SilentlyContinue }

function Pick-Exe([string]$folder, [string]$preferred) {
    if (-not $folder -or -not (Test-Path -LiteralPath $folder)) { return $null }
    $skip = 'unins|uninstall|setup|install|crash|report|redist|dxsetup|helper|updater|patcher|cleanup|easyanticheat|battleye'
    $exes = Get-ChildItem -LiteralPath $folder -Filter *.exe -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch $skip }
    if ($preferred) { $hit = $exes | Where-Object { $_.Name -like $preferred } | Select-Object -First 1; if ($hit) { return $hit.FullName } }
    ($exes | Sort-Object Length -Descending | Select-Object -First 1).FullName
}

# --- Steam -------------------------------------------------------------------------------------------
$steamPath = (Values 'HKCU:\Software\Valve\Steam').SteamPath
$steamCount = 0
if ($steamPath -and (Test-Path -LiteralPath $steamPath)) {
    $libs = @($steamPath)
    $vdf = Join-Path $steamPath 'steamapps\libraryfolders.vdf'
    if (Test-Path -LiteralPath $vdf) {
        [regex]::Matches((Get-Content -LiteralPath $vdf -Raw), '"path"\s+"([^"]+)"') | ForEach-Object { $libs += $_.Groups[1].Value.Replace('\\', '\') }
    }
    $seen = @{}
    foreach ($lib in ($libs | Select-Object -Unique)) {
        $apps = Join-Path $lib 'steamapps'
        if (-not (Test-Path -LiteralPath $apps)) { continue }
        foreach ($acf in Get-ChildItem -LiteralPath $apps -Filter 'appmanifest_*.acf') {
            $text = Get-Content -LiteralPath $acf.FullName -Raw
            $get = { param($k) $m = [regex]::Match($text, "`"$k`"\s+`"([^`"]*)`""); if ($m.Success) { $m.Groups[1].Value } }
            $appId = & $get 'appid'; $name = & $get 'name'; $dir = & $get 'installdir'; $flags = [int](& $get 'StateFlags')
            if (-not $appId -or -not $name -or $seen[$appId] -or @('228980', '431960') -contains $appId) { continue }
            $seen[$appId] = $true
            $installed = ($flags -band 4) -ne 0
            Add-Game 'steam' $name $(if ($installed) { Join-Path $apps "common\$dir" } else { $null }) $installed $appId
            $steamCount++
        }
    }
}
$platforms['steam'] = @{ detected = [bool]$steamPath; canListOwned = $true }

# --- Epic --------------------------------------------------------------------------------------------
$epicDir = Join-Path $env:ProgramData 'Epic\EpicGamesLauncher\Data\Manifests'
if (Test-Path -LiteralPath $epicDir) {
    foreach ($item in Get-ChildItem -LiteralPath $epicDir -Filter *.item) {
        try { $m = Get-Content -LiteralPath $item.FullName -Raw | ConvertFrom-Json } catch { continue }
        if ($m.bIsIncompleteInstall -or -not $m.DisplayName -or -not $m.InstallLocation) { continue }
        if ($m.MainGameAppName -and $m.MainGameAppName -ne $m.AppName) { continue }
        if (@($m.AppCategories) | Where-Object { @('engines', 'plugins', 'addons', 'digitalextras') -contains $_ }) { continue }
        Add-Game 'epic' $m.DisplayName $m.InstallLocation $true
    }
}
$platforms['epic'] = @{ detected = (Test-Path -LiteralPath $epicDir) }

# --- GOG ---------------------------------------------------------------------------------------------
$gogKey = 'HKLM:\SOFTWARE\WOW6432Node\GOG.com\Games'
foreach ($k in SubKeys $gogKey) {
    $v = Values $k.PSPath
    if ($v.dependsOn -or -not $v.gameName -or -not $v.exe -or -not (Test-Path -LiteralPath $v.exe)) { continue }
    Add-Game 'gog' $v.gameName $v.path $true
}
$platforms['gog'] = @{ detected = [bool](SubKeys $gogKey) }

# --- Ubisoft -----------------------------------------------------------------------------------------
$ubiKey = 'HKLM:\SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs'
foreach ($k in SubKeys $ubiKey) {
    $dir = (Values $k.PSPath).InstallDir
    if (-not $dir -or -not (Test-Path -LiteralPath $dir)) { continue }
    $title = (Values "HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Uplay Install $($k.PSChildName)").DisplayName
    if (-not $title) { $title = Split-Path (Normalize $dir).TrimEnd('\') -Leaf }
    Add-Game 'ubisoft' $title $dir $true
}
$platforms['ubisoft'] = @{ detected = [bool](SubKeys $ubiKey) -or [bool](Values 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Uplay') }

# --- Xbox --------------------------------------------------------------------------------------------
$xboxFound = $false
foreach ($drive in [IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Fixed' -and $_.IsReady }) {
    $root = Join-Path $drive.RootDirectory.FullName 'XboxGames'
    if (-not (Test-Path -LiteralPath $root)) { continue }
    $xboxFound = $true
    foreach ($g in Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue) {
        if (Test-Path -LiteralPath (Join-Path $g.FullName 'Content\appxmanifest.xml')) { Add-Game 'xbox' $g.Name $g.FullName $true }
    }
}
$platforms['xbox'] = @{ detected = $xboxFound }

# --- Battle.net and EA (Windows' list of installed programs, by publisher) ----------------------------
$uninstall = @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall') |
    ForEach-Object { SubKeys $_ } | ForEach-Object { Values $_.PSPath }
foreach ($p in @(
        @{ id = 'battlenet'; publisher = 'Blizzard Entertainment'; clients = @('Battle.net'); preferred = '* Launcher.exe' },
        @{ id = 'ea'; publisher = 'Electronic Arts'; clients = @('EA app', 'EA Desktop', 'Origin'); preferred = $null })) {
    $entries = $uninstall | Where-Object { $_.Publisher -like "*$($p.publisher)*" }
    foreach ($e in $entries) {
        if ($p.clients -contains $e.DisplayName -or -not $e.DisplayName -or -not $e.InstallLocation) { continue }
        $folder = $e.InstallLocation.Trim('"')
        if (Pick-Exe $folder $p.preferred) { Add-Game $p.id $e.DisplayName $folder $true }
    }
    $platforms[$p.id] = @{ detected = [bool]($entries | Where-Object { $p.clients -contains $_.DisplayName }) }
}

# --- Rockstar ----------------------------------------------------------------------------------------
$rsKey = 'HKLM:\SOFTWARE\WOW6432Node\Rockstar Games'
foreach ($k in SubKeys $rsKey) {
    if ($k.PSChildName -eq 'Launcher' -or $k.PSChildName -like '*Social Club*') { continue }
    $folder = (Values $k.PSPath).InstallFolder
    if (Pick-Exe $folder 'Play*.exe') { Add-Game 'rockstar' $k.PSChildName $folder $true }
}
$platforms['rockstar'] = @{ detected = [bool](SubKeys $rsKey) }
$platforms['manual'] = @{ detected = $true; canListOwned = $false }

# --- Artwork: Wikidata -> Steam app id -> images the Steam store names --------------------------------
$simplify = { param($t) (($t.ToLowerInvariant().ToCharArray() | Where-Object { [char]::IsLetterOrDigit($_) }) -join '') }
function Search-Titles([string]$title) {
    $list = New-Object System.Collections.Generic.List[string]
    $add = { param($t) $t = ($t -replace '\s+', ' ').Trim(' ', '-', ':', [char]0x2013, ','); if ($t -and -not ($list -contains $t)) { $list.Add($t) } }
    & $add $title
    $clean = $title -replace '[\u2122\u00AE\u00A9]', ''
    & $add $clean
    foreach ($w in 'game of the year edition', 'game of the year', 'goty edition', 'goty', 'definitive edition', 'complete edition',
        'enhanced edition', 'deluxe edition', 'gold edition', 'ultimate edition', 'standard edition', 'remastered edition',
        "director's cut", 'anniversary edition') {
        $clean = [regex]::Replace($clean, '[\s\-\u2013:(]*\b' + [regex]::Escape($w) + '\b\)?', ' ', 'IgnoreCase')
    }
    & $add $clean
    $dash = $clean.IndexOf(' - ')
    if ($dash -gt 0) { & $add $clean.Substring(0, $dash) }
    $list
}
if (-not $NoArtwork) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ua = 'GamingOS/0.1 (+https://github.com/xlukox/gaming-os) dev-snapshot'
    $api = 'https://www.wikidata.org/w/api.php'
    $found = 0
    foreach ($g in $games | Where-Object { -not $_.coverUrl }) {
        $appId = $null
        foreach ($search in Search-Titles $g.title) {
            try { $r = Invoke-RestMethod -UserAgent $ua -Uri "$api`?action=wbsearchentities&search=$([Uri]::EscapeDataString($search))&language=en&uselang=en&type=item&limit=7&format=json" } catch { break }
            $want = & $simplify $search
            $ids = @($r.search | Where-Object {
                    ((& $simplify $_.label) -eq $want -or (& $simplify $_.match.text) -eq $want) -and
                    -not ($_.description -match 'expansion|dlc|downloadable content|soundtrack|add-on|season pass') } | ForEach-Object { $_.id })
            if (-not $ids) { continue }
            try { $e = Invoke-RestMethod -UserAgent $ua -Uri "$api`?action=wbgetentities&ids=$($ids -join '|')&props=claims&format=json" } catch { break }
            foreach ($id in $ids) {
                $claim = @($e.entities.$id.claims.P1733 | Where-Object { $_.rank -ne 'deprecated' })[0]
                if ($claim) { $appId = $claim.mainsnak.datavalue.value; break }
            }
            if ($appId) { break }
        }
        if ($appId) {
            $steamIdOf[$g.id] = [long]$appId
            # Steam's store service names the images of every store game, also new ones whose addresses carry a hash.
            $query = [Uri]::EscapeDataString("{""ids"":[{""appid"":$appId}],""context"":{""language"":""english"",""country_code"":""US""},""data_request"":{""include_assets"":true}}")
            try { $assets = (Invoke-RestMethod -UserAgent $ua -Uri "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=$query").response.store_items[0].assets } catch { $assets = $null }
            if (-not $assets -or -not $assets.asset_url_format) { "  $($g.title): Steam app $appId has no store images"; continue }
            $image = { param($file) if ($file) { 'https://shared.steamstatic.com/store_item_assets/' + $assets.asset_url_format.Replace('${FILENAME}', $file) } }
            $g.coverUrl = & $image $(if ($assets.library_capsule_2x) { $assets.library_capsule_2x } else { $assets.library_capsule })
            $g.heroUrl = & $image $assets.library_hero
            # The logo is only at the old fixed address, which newer games do not have.
            $logo = "https://cdn.cloudflare.steamstatic.com/steam/apps/$appId/logo.png"
            try { Invoke-WebRequest -UseBasicParsing -Method Head -UserAgent $ua -Uri $logo | Out-Null; $g.logoUrl = $logo } catch { }
            "  $($g.title): Steam app $appId"
            if ($g.coverUrl) { $found++ }
        }
    }
    "Artwork via Wikidata and the Steam store: $found games"

    # --- Genres from Steam's public store answer (same mapping as GameGenres.cs) -----------------------
    # Steam genre id -> our genre, most specific first. Shooter, MOBA, fighting, survival, horror and puzzle are Steam tags, not genres.
    # A list of pairs, not a dictionary: PowerShell reads a number in a dictionary's [] as a position, not a key.
    $genreOf = @(@(3, 'rpg'), @(2, 'strategy'), @(9, 'racing'), @(18, 'sports'), @(28, 'simulation'), @(25, 'adventure'), @(1, 'action'), @(4, 'casual'), @(23, 'indie'))
    $withGenre = 0
    foreach ($g in $games) {
        $appId = if ($g.platform -eq 'steam') { $g.id } else { $steamIdOf[$g.id] }
        if (-not $appId) { continue }
        try { $r = Invoke-RestMethod -UserAgent $ua -Uri "https://store.steampowered.com/api/appdetails?appids=$appId&filters=genres,categories&l=english" } catch { continue }
        $ids = @($r."$appId".data.genres | ForEach-Object { [int]$_.id })
        $cats = @($r."$appId".data.categories | ForEach-Object { [int]$_.id })
        $found = @()
        if ($ids -contains 3 -and ($ids -contains 29 -or $cats -contains 20)) { $found += 'mmorpg' }
        foreach ($pair in $genreOf) { if ($ids -contains $pair[0]) { $found += $pair[1] } }
        if (@(9, 38, 39, 48 | Where-Object { $cats -contains $_ }).Count -gt 0) { $found = @($found | Select-Object -First 2) + 'coop' + @($found | Select-Object -Skip 2) }
        $g.genres = @($found | Select-Object -First 5)
        if ($g.genres.Count -gt 0) { $withGenre++ }
        Start-Sleep -Milliseconds 300
    }
    "Genres via the Steam store: $withGenre games"
}

# --- Write -------------------------------------------------------------------------------------------
$sorted = @($games | Sort-Object { $_.title })
$status = foreach ($name in $platforms.Keys) {
    [ordered]@{
        platform = $name; detected = [bool]$platforms[$name].detected; canListOwned = ($name -eq 'steam'); linked = $false
        gameCount = @($sorted | Where-Object { $_.platform -eq $name }).Count
    }
}
$outDir = Join-Path $PSScriptRoot '..\dev-data'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$json = [ordered]@{ createdAt = (Get-Date).ToUniversalTime().ToString('o'); games = $sorted; platforms = @($status) } | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText((Join-Path $outDir 'library.json'), $json, (New-Object Text.UTF8Encoding $false))
"Found $($sorted.Count) games:"
$sorted | Group-Object { $_.platform } | ForEach-Object { "  $($_.Name): $($_.Count)" }

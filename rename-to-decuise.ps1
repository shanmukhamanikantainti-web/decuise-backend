<#
.SYNOPSIS
Renames all 21 OSS repository subfolders inside food-delivery-oss-stack to match
the Decuise brand, then renames the root folder to decuise-platform.
Preserves all .git folders and repository contents.
#>

$ErrorActionPreference = 'Stop'

$cwd = (Get-Location).Path
$oldRootName = 'food-delivery-oss-stack'
$newRootName = 'decuise-platform'
$oldRootPath = Join-Path $cwd $oldRootName
$newRootPath = Join-Path $cwd $newRootName

# Determine which root folder currently holds the category subdirectories
if (Test-Path $oldRootPath) {
    $activeRoot = $oldRootPath
    $activeRootLabel = $oldRootName
} elseif (Test-Path $newRootPath) {
    $activeRoot = $newRootPath
    $activeRootLabel = $newRootName
} else {
    Write-Error "Neither '$oldRootName' nor '$newRootName' exists in '$cwd'."
    exit 1
}

$renames = @(
    # 1-executive-strategy
    @{ Cat = '1-executive-strategy'; Old = 'leantime';    New = 'decuise-okr' },
    @{ Cat = '1-executive-strategy'; Old = 'openproject'; New = 'decuise-portfolio' },
    @{ Cat = '1-executive-strategy'; Old = 'outline';     New = 'decuise-wiki' },
    @{ Cat = '1-executive-strategy'; Old = 'superset';    New = 'decuise-bi' },
    @{ Cat = '1-executive-strategy'; Old = 'metabase';    New = 'decuise-analytics' },

    # 2-product-engineering
    @{ Cat = '2-product-engineering'; Old = 'plane';       New = 'decuise-sprints' },
    @{ Cat = '2-product-engineering'; Old = 'bookstack';   New = 'decuise-docs' },
    @{ Cat = '2-product-engineering'; Old = 'gitlab-foss'; New = 'decuise-git' },
    @{ Cat = '2-product-engineering'; Old = 'gitea';       New = 'decuise-git-lite' },

    # 3-operations-realtime
    @{ Cat = '3-operations-realtime'; Old = 'vikunja';    New = 'decuise-city-ops' },
    @{ Cat = '3-operations-realtime'; Old = 'nocodb';     New = 'decuise-partners-db' },
    @{ Cat = '3-operations-realtime'; Old = 'zammad';     New = 'decuise-support' },
    @{ Cat = '3-operations-realtime'; Old = 'peppermint'; New = 'decuise-it-desk' },
    @{ Cat = '3-operations-realtime'; Old = 'prometheus'; New = 'decuise-monitor' },
    @{ Cat = '3-operations-realtime'; Old = 'n8n';        New = 'decuise-flow' },

    # 4-core-delivery-backend
    @{ Cat = '4-core-delivery-backend'; Old = 'kitchenasty';      New = 'decuise-core-api' },
    @{ Cat = '4-core-delivery-backend'; Old = 'food-delivery';    New = 'decuise-engine' },
    @{ Cat = '4-core-delivery-backend'; Old = 'courier-dispatch'; New = 'decuise-dispatch' },

    # 5-client-apps-and-routing
    @{ Cat = '5-client-apps-and-routing'; Old = 'food-delivery-multivendor'; New = 'decuise-apps' },
    @{ Cat = '5-client-apps-and-routing'; Old = 'coopcycle-web';             New = 'decuise-logistics-ref' },
    @{ Cat = '5-client-apps-and-routing'; Old = 'osrm-backend';              New = 'decuise-routing' }
)

$summary = @()

foreach ($item in $renames) {
    $catDir  = Join-Path $activeRoot $item.Cat
    $oldPath = Join-Path $catDir $item.Old
    $newPath = Join-Path $catDir $item.New
    $oldRel  = "$activeRootLabel/$($item.Cat)/$($item.Old)"
    $newRel  = "$newRootName/$($item.Cat)/$($item.New)"

    $oldExists = Test-Path $oldPath
    $newExists = Test-Path $newPath

    if ($newExists) {
        $status = 'Skipped'
    } elseif (-not $oldExists) {
        $status = 'Not Found'
    } else {
        try {
            Rename-Item -Path $oldPath -NewName $item.New -ErrorAction Stop
            $status = 'Renamed'
        } catch {
            $status = "Failed ($($_.Exception.Message))"
        }
    }

    $summary += [PSCustomObject]@{
        OldPath = $oldRel
        NewPath = $newRel
        Status  = $status
    }
}

# Final step: rename root folder food-delivery-oss-stack -> decuise-platform
if (Test-Path $newRootPath) {
    $rootStatus = 'Skipped'
} elseif (-not (Test-Path $oldRootPath)) {
    $rootStatus = 'Not Found'
} else {
    try {
        Rename-Item -Path $oldRootPath -NewName $newRootName -ErrorAction Stop
        $rootStatus = 'Renamed'
    } catch {
        $rootStatus = "Failed ($($_.Exception.Message))"
    }
}

$summary += [PSCustomObject]@{
    OldPath = $oldRootName
    NewPath = $newRootName
    Status  = $rootStatus
}

Write-Host "`n==================== RENAME SUMMARY ====================" -ForegroundColor Cyan
$summary | Format-Table -AutoSize OldPath, NewPath, Status | Out-String -Width 4096 | Write-Host

$renamedCount = ($summary | Where-Object { $_.Status -eq 'Renamed' }).Count
$skippedCount = ($summary | Where-Object { $_.Status -eq 'Skipped' }).Count
$missingCount = ($summary | Where-Object { $_.Status -eq 'Not Found' }).Count
$failedCount  = ($summary | Where-Object { $_.Status -like 'Failed*' }).Count

Write-Host "Total: $($summary.Count) | Renamed: $renamedCount | Skipped: $skippedCount | Not Found: $missingCount | Failed: $failedCount" -ForegroundColor Yellow

if ($failedCount -gt 0) {
    exit 1
}

param(
    [Parameter(Mandatory)]
    [ValidatePattern('\Av(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}\z')]
    [string]$Tag,

    [Parameter(Mandatory)]
    [ValidatePattern('\A[0-9a-f]{40}\z')]
    [string]$Commit,

    [Parameter(Mandatory)]
    [string]$AssetPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Invoke-GitHub([string[]]$Arguments) {
    $result = & gh @Arguments
    if ($LASTEXITCODE -ne 0) { throw "GitHub CLI failed: $($Arguments -join ' ')" }
    $result
}

$asset = Get-Item -LiteralPath $AssetPath
if ($asset.PSIsContainer -or $asset.Length -eq 0) { throw "Installer '$AssetPath' is empty or is not a file." }

$repo = $env:GITHUB_REPOSITORY
$tagRef = "refs/tags/$Tag"
$matchingRefs = Invoke-GitHub @('api', "repos/$repo/git/matching-refs/tags/$Tag",
    '--paginate', '--jq', ".[] | select(.ref == `"$tagRef`") | .ref")
if ($tagRef -cnotin $matchingRefs) {
    if ($env:GITHUB_EVENT_NAME -ne 'workflow_dispatch') { throw "Tag $Tag no longer exists." }
    Invoke-GitHub @('api', '-X', 'POST', "repos/$repo/git/refs", '-f', "ref=$tagRef", '-f', "sha=$Commit") | Out-Null
}

# The commits endpoint resolves annotated as well as lightweight tags.
$tagCommit = Invoke-GitHub @('api', "repos/$repo/commits/tags/$Tag", '--jq', '.sha')
if ($tagCommit -cne $Commit) { throw "Tag $Tag points to $tagCommit, but the installer was built from $Commit." }

function Get-ReleaseForTag {
    # GitHub can list a draft under a temporary tag. The CLI also looks up its pending tag.
    $PSNativeCommandUseErrorActionPreference = $false
    $result = & gh release view $Tag --repo $repo --json 'isDraft,assets,url' 2>&1
    $exitCode = $LASTEXITCODE
    $response = ($result | ForEach-Object { [string]$_ }) -join [Environment]::NewLine
    if ($exitCode -eq 0) { return $response | ConvertFrom-Json }
    if ($response.Trim() -cmatch '\A(?:gh:\s*)?release not found\z') { return }
    throw "Could not look up release $Tag (exit code $exitCode): $response"
}

$release = Get-ReleaseForTag
if ($null -eq $release) {
    # With an asset, the CLI uploads using the newly created draft's URL before publishing it.
    Invoke-GitHub @('release', 'create', $Tag, $asset.FullName, '--repo', $repo, '--verify-tag',
        '--title', $Tag, '--generate-notes') | Out-Null
} else {
    $existingAsset = $release.assets | Where-Object name -CEQ $asset.Name
    if ($null -eq $existingAsset -or $existingAsset.state -ne 'uploaded' -or $existingAsset.size -le 0) {
        $upload = @('release', 'upload', $Tag, $asset.FullName, '--repo', $repo)
        if ($null -ne $existingAsset -and $release.isDraft) { $upload += '--clobber' }
        Invoke-GitHub $upload | Out-Null
    }
    if ($release.isDraft) {
        Invoke-GitHub @('release', 'edit', $Tag, '--repo', $repo, '--verify-tag', '--draft=false') | Out-Null
    }
}

$releaseUrl = "$env:GITHUB_SERVER_URL/$repo/releases/tag/$Tag"
"[$Tag]($releaseUrl)" >> $env:GITHUB_STEP_SUMMARY
Write-Host "Published $releaseUrl"

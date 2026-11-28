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
    $matchingReleases = @(Invoke-GitHub @('api', "repos/$repo/releases?per_page=100", '--paginate',
        '--jq', ".[] | select(.tag_name == `"$Tag`")"))
    if ($matchingReleases.Count -gt 1) { throw "More than one release uses $Tag." }
    if ($matchingReleases.Count -eq 1) { $matchingReleases[0] | ConvertFrom-Json }
}

$release = Get-ReleaseForTag
if ($null -eq $release) {
    Invoke-GitHub @('release', 'create', $Tag, '--repo', $repo, '--verify-tag', '--draft', '--title', $Tag, '--generate-notes') | Out-Null
    $release = Get-ReleaseForTag
    if ($null -eq $release) { throw "Draft for $Tag was not found after creation." }
}

$existingAsset = $release.assets | Where-Object name -CEQ $asset.Name
if ($null -eq $existingAsset -or $existingAsset.state -ne 'uploaded') {
    $upload = @('release', 'upload', $Tag, $asset.FullName, '--repo', $repo)
    if ($null -ne $existingAsset -and $release.draft) { $upload += '--clobber' }
    Invoke-GitHub $upload | Out-Null
}

$release = Get-ReleaseForTag
$uploadedAsset = $release.assets | Where-Object { $_.name -ceq $asset.Name -and $_.state -eq 'uploaded' -and $_.size -gt 0 }
if ($null -eq $uploadedAsset) { throw "Installer upload did not complete for $Tag." }
if ($release.draft) {
    Invoke-GitHub @('release', 'edit', $Tag, '--repo', $repo, '--verify-tag', '--draft=false') | Out-Null
}

$release = Get-ReleaseForTag
if ($release.draft) { throw "Release $Tag is still a draft." }
"[$Tag]($($release.html_url))" >> $env:GITHUB_STEP_SUMMARY
Write-Host "Published $($release.html_url)"

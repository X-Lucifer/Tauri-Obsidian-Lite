param(
    [Parameter(Mandatory)]
    [string]$BaseVersion
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$versionPattern = '(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}'
$maximumMajorMinor = 255
$maximumPatch = 65535

function ConvertTo-ReleaseVersion([string]$Value) {
    if ($Value -cnotmatch "\A$versionPattern\z") { return }
    $version = [version]$Value
    if ($version.Major -le $maximumMajorMinor -and $version.Minor -le $maximumMajorMinor -and
        $version.Build -le $maximumPatch) {
        $version
    }
}

$base = ConvertTo-ReleaseVersion $BaseVersion
if ($null -eq $base) { throw "Invalid base version '$BaseVersion' for Windows packaging." }

$commit = git rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Cannot resolve the checked-out commit.' }

if ($env:GITHUB_EVENT_NAME -eq 'push') {
    if ($env:GITHUB_REF_TYPE -ne 'tag' -or -not $env:GITHUB_REF_NAME) { throw 'A vX.Y.Z tag is required.' }
    $tag = $env:GITHUB_REF_NAME
} elseif ($env:GITHUB_EVENT_NAME -eq 'workflow_dispatch') {
    $tag = $env:REQUESTED_RELEASE_TAG
} else {
    throw "Unsupported release event '$env:GITHUB_EVENT_NAME'."
}

if ($tag) {
    $version = if ($tag -cmatch '\Av') { ConvertTo-ReleaseVersion $tag.Substring(1) }
    if ($null -eq $version) { throw "Invalid Windows release tag '$tag'. Use vX.Y.Z with major and minor up to $maximumMajorMinor and patch up to $maximumPatch." }

    if ($env:GITHUB_EVENT_NAME -eq 'workflow_dispatch') {
        $existingTag = git tag --list $tag
        if ($LASTEXITCODE -ne 0) { throw "Cannot check whether $tag already exists." }
        if ($existingTag) {
            $tagCommit = git rev-parse --verify "refs/tags/${tag}^{commit}"
            if ($LASTEXITCODE -ne 0 -or $tagCommit -cne $commit) {
                throw "Tag $tag already points to a different commit."
            }
        }
    }
} else {
    $tags = git tag --list 'v*' --sort=-version:refname
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read release tags.' }

    $highest = $base
    foreach ($candidate in $tags) {
        $previous = ConvertTo-ReleaseVersion $candidate.Substring(1)
        if ($null -ne $previous -and $previous -gt $highest) { $highest = $previous }
    }

    # A full rerun can see the tag that its previous attempt already created.
    # Reuse only a tag on this commit so an automatic dispatch never moves a tag.
    $tagsAtCommit = git tag --points-at $commit --list 'v*' --sort=-version:refname
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read tags for the checked-out commit.' }
    $version = $null
    foreach ($candidate in $tagsAtCommit) {
        $previous = ConvertTo-ReleaseVersion $candidate.Substring(1)
        if ($null -ne $previous -and $previous -ge $base -and ($null -eq $version -or $previous -gt $version)) {
            $version = $previous
        }
    }

    if ($null -eq $version) {
        if ($highest.Build -eq $maximumPatch) {
            throw 'The patch component is full. Push a vX.Y.Z tag with a higher minor or major version.'
        }
        $version = [version]::new($highest.Major, $highest.Minor, $highest.Build + 1)
    }
    $tag = "v$version"
}

"BUILD_VERSION=$version" >> $env:GITHUB_ENV
@("version=$version", "tag=$tag", "commit=$commit") >> $env:GITHUB_OUTPUT
Write-Host "Release $tag from $commit."

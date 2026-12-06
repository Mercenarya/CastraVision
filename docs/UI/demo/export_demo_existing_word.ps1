$ErrorActionPreference = 'Stop'
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$path = Join-Path $PSScriptRoot 'Kich-ban-demo-bo-sung-Employee-Leader.docx'
$pdf = Join-Path $PSScriptRoot 'Kich-ban-demo-bo-sung-Employee-Leader.pdf'
$doc = $null
try {
    Write-Output 'Opening the generated copy for layout verification.'
    $doc = $word.Documents.Open($path, $false, $true)
    $doc.ExportAsFixedFormat($pdf, 17)
    Write-Output 'PDF exported successfully.'
} finally {
    if ($null -ne $doc) { $doc.Close(0) }
}

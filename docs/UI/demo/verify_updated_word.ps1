$ErrorActionPreference = 'Stop'
Write-Output 'Connecting to the running Word instance.'
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
Write-Output 'Connected to Word.'
$path = Join-Path $PSScriptRoot 'Kich-ban-demo-GreenStep-Eco-cap-nhat.docx'
$pdf = Join-Path $PSScriptRoot 'Kich-ban-demo-GreenStep-Eco-cap-nhat.pdf'
$doc = $null
try {
    Write-Output 'Opening updated copy read-only.'
    $doc = $word.Documents.Open($path, $false, $true, $false)
    Write-Output 'Updated copy opened.'
    $doc.ExportAsFixedFormat($pdf, 17)
    Write-Output 'Rendered updated copy successfully.'
} finally {
    if ($null -ne $doc) { $doc.Close(0) }
}

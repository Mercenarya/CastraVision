$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$docPath = Join-Path $taskRoot 'Kich-ban-demo-GreenStep-Eco-cap-nhat.docx'
$pdfPath = Join-Path $taskRoot 'Kich-ban-demo-GreenStep-Eco-cap-nhat.pdf'
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$doc = $null
try {
    $doc = $word.Documents.Open($docPath, $false, $true)
    $doc.Repaginate()
    $pageCount = $doc.ComputeStatistics(2)
    $doc.ExportAsFixedFormat($pdfPath, 17)
    Write-Output "Rendered Word document: $pageCount pages"
} finally {
    if ($null -ne $doc) { $doc.Close(0) }
    $word.Quit()
}

const { execSync } = require('child_process');
const fs = require('fs');

const psCmd = `
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead('stayhub-phase2a-corrected-review.zip')
Write-Host "Total ZIP Entries: " $zip.Entries.Count
$sqlCount = ($zip.Entries | Where-Object { $_.FullName -like '*.sql' }).Count
Write-Host "SQL Migrations Count: " $sqlCount
$testCount = ($zip.Entries | Where-Object { $_.FullName -like '*.test.ts' }).Count
Write-Host "Test Suites Count: " $testCount
$kmsCount = ($zip.Entries | Where-Object { $_.FullName -like 'src/lib/security/kms/*' }).Count
Write-Host "KMS Subsystem Count: " $kmsCount
$envCount = ($zip.Entries | Where-Object { $_.Name -like '.env*' }).Count
Write-Host "Prohibited .env Count: " $envCount
$zip.Dispose()
`;

execSync(`powershell -NoProfile -Command "${psCmd}"`, { stdio: 'inherit' });
console.log('Phase 2A Corrected ZIP verification completed.');

param(
  [Parameter(Mandatory=$true)][string]$Token
)

$GitHubUser = "CreatorXss"
$RepoName = "ld-couple-greeting"
$RemoteUrl = "https://github.com/$GitHubUser/$RepoName.git"

Write-Host "===== 1. 本地目录 ====="
cd d:/VSCode_Pro/Antigrativity/ld-couple-greeting

Write-Host "===== 2. 初始化 Git 并提交 ====="
git init
git checkout -B main
git add .
git commit -m "Deploy couple greeting app" --allow-empty

Write-Host "===== 3. 链接远程仓库 ====="
$authUrl = "https://$Token@github.com/$GitHubUser/$RepoName.git"

# Create repo through API first
$createUrl = "https://api.github.com/user/repos"
$body = @{ name = $RepoName; private = $false } | ConvertTo-Json
$header = @{ Authorization = "token $Token"; "User-Agent" = "CreatorXss-deploy-script" }
try {
  Invoke-RestMethod -Method POST -Uri $createUrl -Body $body -Headers $header -ContentType "application/json" -ErrorAction Stop | Out-Null
  Write-Host "仓库创建成功"
} catch {
  Write-Warning "仓库已存在或创建失败（继续尝试推送），详情：$($_.Exception.Message)"
}

git remote remove origin 2>$null
git remote add origin $authUrl
git push -u origin main -f

Write-Host "===== 4. 启用 GitHub Pages ====="
$pagesEnd = "https://api.github.com/repos/$GitHubUser/$RepoName/pages"
$pagesBody = @{ source = @{ branch = "main"; path = "/" } } | ConvertTo-Json
Invoke-RestMethod -Method PUT -Uri $pagesEnd -Headers $header -Body $pagesBody -ContentType "application/json"

Start-Sleep -Seconds 5
$info = Invoke-RestMethod -Uri $pagesEnd -Headers $header -ErrorAction SilentlyContinue
if ($info.html_url) {
  Write-Host "✅ 部署完成，访问链接：" $info.html_url
} else {
  Write-Host "部署完成，访问链接可能是：https://$GitHubUser.github.io/$RepoName/"
}
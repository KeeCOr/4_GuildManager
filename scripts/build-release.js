import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'fs'
import { join, resolve } from 'path'
import { execSync } from 'child_process'

const root = resolve(import.meta.dirname, '..')
const pkgPath = join(root, 'package.json')

const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
const [major, minor, patch] = pkg.version.split('.').map(Number)
pkg.version = `${major}.${minor}.${patch + 1}`
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8')
console.log(`버전 업: v${[major, minor, patch].join('.')} → v${pkg.version}`)

// Keep the browser title and lockfile metadata aligned before building the release.
const indexPath = join(root, 'index.html')
writeFileSync(indexPath, readFileSync(indexPath, 'utf8').replace(/Manager v\d+\.\d+\.\d+/, `Manager v${pkg.version}`), 'utf8')
for (const lockPath of [join(root, 'package-lock.json'), join(root, 'electron', 'package-lock.json')]) {
  if (!existsSync(lockPath)) continue
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'))
  lock.version = pkg.version
  if (lock.packages?.['']) lock.packages[''].version = pkg.version
  writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n')
}


// 구 HTML 릴리스 파일 전부 삭제
const releaseDir = join(root, 'release')
if (existsSync(releaseDir)) {
  for (const f of readdirSync(releaseDir)) {
    if (f.endsWith('.html')) rmSync(join(releaseDir, f))
  }
}

execSync('npm run build', { cwd: root, stdio: 'inherit' })
execSync('node scripts/inline-build.js', { cwd: root, stdio: 'inherit' })

// Electron 빌드 (node_modules 설치된 경우에만)
const electronDir = join(root, 'electron')
const electronModules = join(electronDir, 'node_modules')

if (existsSync(electronModules)) {
  console.log('\nElectron 빌드 시작...')

  // electron/package.json 버전 동기화
  const ePkgPath = join(electronDir, 'package.json')
  const ePkg = JSON.parse(readFileSync(ePkgPath, 'utf-8'))
  ePkg.version = pkg.version
  writeFileSync(ePkgPath, JSON.stringify(ePkg, null, 2) + '\n')

  // dist/ → electron/dist/ 복사
  const distSrc = join(root, 'dist')
  const distDst = join(electronDir, 'dist')
  execSync(`xcopy /E /I /Y "${distSrc}" "${distDst}"`, { stdio: 'pipe', shell: true })

  // Packaging entry point owns verification, replacement and staging cleanup.
  execSync('npm run dist', { cwd: electronDir, stdio: 'inherit' })
  console.log('Final executable: D:/CodexOutputs/GuildManager/GuildManager.exe')
} else {
  console.log('\n💡 .exe 빌드하려면 electron/ 폴더에서 npm install 실행 후 재빌드하세요.')
}

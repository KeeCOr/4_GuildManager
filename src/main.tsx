import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import './presentation/characterMotion.css'
import './presentation/combatOutcome.css'
import { startCharacterMotion } from './presentation/characterMotionBootstrap'
import { startRoomRoaming } from './presentation/roomRoaming'
import { loadInitialSaveSlots } from './utils/saveStorage'

async function start() {
  const root = document.getElementById('root')!
  let storage: Storage | undefined
  try { storage = window.localStorage } catch { /* Save action reports inaccessible storage. */ }
  let initialSaveSlots
  try {
    initialSaveSlots = await loadInitialSaveSlots(window.gmDesktopSaves, storage)
  } catch {
    const error = document.createElement('section')
    error.setAttribute('role', 'alert')
    error.style.cssText = 'padding:32px;max-width:560px;margin:auto;color:#f5ead9'
    const message = document.createElement('p')
    message.textContent = '저장 파일을 읽지 못했습니다. 기존 저장을 보호하기 위해 게임 시작을 중단했습니다.'
    const retry = document.createElement('button')
    retry.textContent = '다시 시도'
    retry.onclick = () => window.location.reload()
    error.append(message, retry)
    root.replaceChildren(error)
    return
  }
  startCharacterMotion(root)
  startRoomRoaming(root)
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App initialSaveSlots={initialSaveSlots} />
    </React.StrictMode>
  )
}
void start()

import { getSprite } from '../assets/Character/sprites'
import { installCharacterMotion } from './characterMotion'
import { CHARACTER_FRAMES } from '../assets/Character/animation/frames'

/** Vite's single-file build inlines sprites, so recognise the actual imported
 * URLs as well as readable development filenames. Decorative frames stay still. */
export function startCharacterMotion(root: HTMLElement): () => void {
  const sources = new Set<string>()
  const roles = new Map<string, string>()
  const animations = new Map<string, readonly string[]>()
  for (const race of ['인간', '엘프', '드워프', '수인']) {
    for (const gender of ['남', '여']) {
      for (const role of ['전사', '궁수', '도적', '마법사', '성직자']) {
        const source = getSprite(race, gender, role)
        if (source) {
          sources.add(source); roles.set(source, role)
          const frames = CHARACTER_FRAMES[`${race}_${gender}_${role}`]
          if (frames) {
            animations.set(source, frames)
            for (const frame of frames) { const image = new Image(); image.src = frame }
          }
        }
      }
    }
  }
  return installCharacterMotion(root, sources, roles, animations)
}

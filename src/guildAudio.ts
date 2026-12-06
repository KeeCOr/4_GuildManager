import { createResourceAudio } from './resourceAudio.mjs'
export const guildAudio = createResourceAudio({
 dispatch:new URL('./assets/sfx/guild-dispatch.wav',import.meta.url).href,
 success:new URL('./assets/sfx/guild-success.wav',import.meta.url).href,
 failure:new URL('./assets/sfx/guild-failure.wav',import.meta.url).href
})

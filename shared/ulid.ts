const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

let lastTime = -1
let lastRandom: number[] = []

/**
 * Generates a ULID: 48-bit timestamp plus 80 random bits, in Crockford base32.
 * Monotonic within the same millisecond, so ids sort by creation order. Works
 * in the browser and in Node, so the app can create items while offline.
 */
export function ulid(now: number = Date.now()): string {
  if (now <= lastTime) {
    incrementRandom()
  }
  else {
    lastTime = now
    lastRandom = [...globalThis.crypto.getRandomValues(new Uint8Array(16))].map(byte => byte % 32)
  }

  let time = ''
  let remaining = lastTime
  for (let i = 0; i < 10; i++) {
    time = ALPHABET[remaining % 32] + time
    remaining = Math.floor(remaining / 32)
  }
  return time + lastRandom.map(index => ALPHABET[index]).join('')
}

function incrementRandom() {
  for (let i = lastRandom.length - 1; i >= 0; i--) {
    if (lastRandom[i]! < 31) {
      lastRandom[i]!++
      return
    }
    lastRandom[i] = 0
  }
}

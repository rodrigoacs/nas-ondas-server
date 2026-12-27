import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const PREFIX = 'scrypt$'

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  return `${PREFIX}${salt}$${scryptSync(password, salt, 64).toString('hex')}`
}

export function isHashed(stored) {
  return stored.startsWith(PREFIX)
}

export function verifyPassword(password, stored) {
  if (!isHashed(stored)) return password === stored
  const [, salt, hash] = stored.split('$')
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(hash, 'hex'))
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, isHashed, verifyPassword } from './password.js'

test('hash confere só com a senha certa e muda a cada geração', () => {
  const hash = hashPassword('segredo')
  assert.ok(isHashed(hash))
  assert.ok(verifyPassword('segredo', hash))
  assert.ok(!verifyPassword('errada', hash))
  assert.notEqual(hash, hashPassword('segredo'))
})

test('senha antiga em texto puro ainda entra, para ser convertida no login', () => {
  assert.ok(!isHashed('segredo'))
  assert.ok(verifyPassword('segredo', 'segredo'))
  assert.ok(!verifyPassword('errada', 'segredo'))
})

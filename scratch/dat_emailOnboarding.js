import { normalizedEmail, validation } from '../services/membershipContract.js'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function createEmailOnboarding({ auth, origin }) {
  return {
    async sendLink(email, { invitationId = null } = {}) {
      if (invitationId && !uuid.test(invitationId)) throw validation('Lß╗¥i mß╗¥i kh├┤ng hß╗úp lß╗ç.')
      const callback = new URL('/auth/complete', origin)
      if (invitationId) callback.searchParams.set('invitationId', invitationId)
      const { data, error } = await auth.signInWithOtp({ email: normalizedEmail(email), options: { emailRedirectTo: callback.href, shouldCreateUser: true } })
      if (error) throw Object.assign(new Error(error.status === 429 ? '─É├ú ─æß║ít giß╗¢i hß║ín gß╗¡i email. Vui l├▓ng ─æß╗úi rß╗ôi thß╗¡ lß║íi.' : 'Ch╞░a gß╗¡i ─æ╞░ß╗úc email x├íc thß╗▒c. Kiß╗âm tra ─æß╗ïa chß╗ë hoß║╖c thß╗¡ lß║íi sau.'), { code: error.code, status: error.status })
      return data
    },
    async setPassword(password, confirmation) {
      if (password !== confirmation) throw validation('Mß║¡t khß║⌐u x├íc nhß║¡n kh├┤ng khß╗¢p.')
      if (typeof password !== 'string' || password.length < 12) throw validation('Mß║¡t khß║⌐u cß║ºn ├¡t nhß║Ñt 12 k├╜ tß╗▒.')
      const { data, error } = await auth.updateUser({ password })
      if (error) throw Object.assign(new Error('Kh├┤ng thß╗â ─æß║╖t mß║¡t khß║⌐u. Kiß╗âm tra y├¬u cß║ºu mß║¡t khß║⌐u hoß║╖c x├íc thß╗▒c lß║íi email.'), { code: error.code, status: error.status })
      return data
    },
  }
}

export function getOnboardingStep({ passwordSetupRequired, memberships, platformRole = null }) {
  if (passwordSetupRequired) return 'password'
  return platformRole || memberships.length ? 'workspace' : 'company'
}

export async function consumeAuthCallback(auth, address) {
  const url = new URL(address)
  const fragment = new URLSearchParams(url.hash.slice(1))
  const invitationId = url.searchParams.get('invitationId')
  const platformInvitationId = url.searchParams.get('platformInvitationId')
  const clean = new URL('/auth/complete', url.origin)
  if (invitationId && uuid.test(invitationId)) clean.searchParams.set('invitationId', invitationId)
  if (platformInvitationId && uuid.test(platformInvitationId)) clean.searchParams.set('platformInvitationId', platformInvitationId)
  const errorCode = fragment.get('error_code') || url.searchParams.get('error_code') || (fragment.has('error') || url.searchParams.has('error') ? 'invalid_link' : null)
  if (errorCode) return { cleanPath: clean.pathname + clean.search, session: null, errorCode }
  // The singleton SDK consumes implicit/PKCE callbacks during initialize; do not exchange twice.
  const { data, error } = await auth.getSession()
  return { cleanPath: clean.pathname + clean.search, session: data?.session || null, errorCode: error?.code || (!data?.session ? 'invalid_link' : null) }
}

import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcryptjs'
import * as crypto from 'crypto'

const prisma = new PrismaClient()

function encryptSipPassword(plaintext: string, jwtSecret: string): string {
  const key = crypto.createHash('sha256').update(jwtSecret).digest()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 }) as crypto.CipherGCM
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return Buffer.concat([iv, authTag, encrypted]).toString('base64')
}

const SIP_SERVER   = 'edge3-tlssbc2va.prod.vonedge.com'
const SIP_USERNAME = 'VHNVhdzLwFuSAhkJoCsA'
const SIP_PASSWORD = 'Brokenlove121@'
const SIP_PORT     = 5061
const SIP_TRANSPORT = 'TLS'

// Plan definitions — mirrors PLAN_DETAILS in billing.service.ts
const PLANS = {
  ADMIN: {
    name: 'Admin',
    plan: 'ENTERPRISE' as const,
    maxConcurrentCalls: 250,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: -1,
  },
  TRIAL: {
    name: 'Free Trial',
    plan: 'TRIAL' as const,
    maxConcurrentCalls: 2,
    maxCampaigns: 1,
    maxContacts: 10,
    maxAudioFiles: 5,
    maxSipAccounts: 1,
  },
  STARTER: {
    name: 'Starter',
    plan: 'STARTER' as const,
    maxConcurrentCalls: 10,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: 100,
    maxSipAccounts: 5,
  },
  GROWTH: {
    name: 'Growth',
    plan: 'GROWTH' as const,
    maxConcurrentCalls: 30,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: 15,
  },
  SCALE: {
    name: 'Scale',
    plan: 'SCALE' as const,
    maxConcurrentCalls: 75,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: -1,
  },
  ENTERPRISE: {
    name: 'Enterprise',
    plan: 'ENTERPRISE' as const,
    maxConcurrentCalls: 250,
    maxCampaigns: -1,
    maxContacts: -1,
    maxAudioFiles: -1,
    maxSipAccounts: -1,
  },
}

async function createAccount(
  email: string,
  password: string,
  firstName: string,
  lastName: string,
  orgName: string,
  orgSlug: string,
  planKey: keyof typeof PLANS,
  jwtSecret: string,
  addSip = false,
) {
  const plan = PLANS[planKey]

  // Org
  const org = await prisma.organization.upsert({
    where: { slug: orgSlug },
    update: { plan: plan.plan },
    create: { name: orgName, slug: orgSlug, plan: plan.plan },
  })

  // Subscription
  await prisma.subscription.upsert({
    where: { organizationId: org.id },
    update: {
      plan: plan.plan,
      status: 'ACTIVE',
      maxConcurrentCalls: plan.maxConcurrentCalls,
      maxCampaigns: plan.maxCampaigns,
      maxContacts: plan.maxContacts,
      maxAudioFiles: plan.maxAudioFiles,
      maxSipAccounts: plan.maxSipAccounts,
    },
    create: {
      organizationId: org.id,
      plan: plan.plan,
      status: 'ACTIVE',
      maxConcurrentCalls: plan.maxConcurrentCalls,
      maxCampaigns: plan.maxCampaigns,
      maxContacts: plan.maxContacts,
      maxAudioFiles: plan.maxAudioFiles,
      maxSipAccounts: plan.maxSipAccounts,
      trialEndsAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
  })

  // User
  const passwordHash = await bcrypt.hash(password, 12)
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: {
      email,
      passwordHash,
      firstName,
      lastName,
      emailVerified: true,
      status: 'ACTIVE',
      organizationId: org.id,
    },
  })

  // SIP account (Vonage Edge) if requested
  if (addSip) {
    const vonagePwHash = encryptSipPassword(SIP_PASSWORD, jwtSecret)
    const existing = await prisma.sipAccount.findFirst({
      where: { userId: user.id, username: SIP_USERNAME },
    })
    const maxConcurrent = Math.min(
      50,
      plan.maxConcurrentCalls > 0 ? plan.maxConcurrentCalls : 50,
    )
    if (existing) {
      await prisma.sipAccount.update({
        where: { id: existing.id },
        data: { passwordHash: vonagePwHash, maxConcurrentCalls: maxConcurrent },
      })
    } else {
      await prisma.sipAccount.create({
        data: {
          userId: user.id,
          name: 'Vonage Edge TLS',
          sipServer: SIP_SERVER,
          sipPort: SIP_PORT,
          username: SIP_USERNAME,
          passwordHash: vonagePwHash,
          transport: SIP_TRANSPORT as any,
          proxy: `${SIP_SERVER}:${SIP_PORT};transport=tls`,
          outboundProxy: `${SIP_SERVER}:${SIP_PORT};transport=tls`,
          fromDomain: SIP_SERVER,
          callerIdName: orgName,
          callerIdNumber: SIP_USERNAME,
          maxConcurrentCalls: maxConcurrent,
          callsPerSecond: 2.0,
          status: 'UNREGISTERED',
          active: true,
        },
      })
    }
  }

  return { user, org, plan }
}

async function main() {
  const jwtSecret = process.env.JWT_SECRET || 'callspsy_jwt_dev_secret_32_chars_min_ok'

  console.log('╔══════════════════════════════════════════════════╗')
  console.log('║      CallsPsy — Full Account Seed               ║')
  console.log('╚══════════════════════════════════════════════════╝')
  console.log('')

  // ── 1. ADMIN / Super-user (Enterprise, all limits off) ────────────────────
  const admin = await createAccount(
    'admin@callspsy.com', 'Admin1234!',
    'Admin', 'User',
    'CallsPsy Admin', 'callspsy-admin',
    'ADMIN', jwtSecret, true,
  )
  console.log(`✅ ADMIN        admin@callspsy.com        / Admin1234!     (Enterprise — 250 concurrent, unlimited everything)`)

  // ── 2. Free Trial ─────────────────────────────────────────────────────────
  const trial = await createAccount(
    'trial@callspsy.com', 'Trial1234!',
    'Trial', 'User',
    'Trial Test Org', 'callspsy-trial',
    'TRIAL', jwtSecret, true,
  )
  console.log(`✅ TRIAL        trial@callspsy.com        / Trial1234!     (2 concurrent, 1 SIP, 10 contacts, 1 campaign)`)

  // ── 3. Starter ────────────────────────────────────────────────────────────
  const starter = await createAccount(
    'starter@callspsy.com', 'Starter1234!',
    'Starter', 'User',
    'Starter Test Org', 'callspsy-starter',
    'STARTER', jwtSecret, true,
  )
  console.log(`✅ STARTER      starter@callspsy.com      / Starter1234!   (10 concurrent, 5 SIP, unlimited)`)

  // ── 4. Growth ─────────────────────────────────────────────────────────────
  const growth = await createAccount(
    'growth@callspsy.com', 'Growth1234!',
    'Growth', 'User',
    'Growth Test Org', 'callspsy-growth',
    'GROWTH', jwtSecret, true,
  )
  console.log(`✅ GROWTH       growth@callspsy.com       / Growth1234!    (30 concurrent, 15 SIP, unlimited)`)

  // ── 5. Scale ──────────────────────────────────────────────────────────────
  const scale = await createAccount(
    'scale@callspsy.com', 'Scale1234!',
    'Scale', 'User',
    'Scale Test Org', 'callspsy-scale',
    'SCALE', jwtSecret, true,
  )
  console.log(`✅ SCALE        scale@callspsy.com        / Scale1234!     (75 concurrent, unlimited SIP, unlimited)`)

  // ── 6. Enterprise ─────────────────────────────────────────────────────────
  const enterprise = await createAccount(
    'enterprise@callspsy.com', 'Enterprise1234!',
    'Enterprise', 'User',
    'Enterprise Test Org', 'callspsy-enterprise',
    'ENTERPRISE', jwtSecret, true,
  )
  console.log(`✅ ENTERPRISE   enterprise@callspsy.com   / Enterprise1234! (250 concurrent, unlimited everything)`)

  console.log('')
  console.log('─────────────────────────────────────────────────────')
  console.log('  All accounts have Vonage Edge SIP account pre-loaded')
  console.log(`  SIP Server:    ${SIP_SERVER}:${SIP_PORT} (TLS)`)
  console.log(`  SIP Username:  ${SIP_USERNAME}`)
  console.log('─────────────────────────────────────────────────────')
  console.log(`  Frontend:  http://localhost:3000`)
  console.log(`  Backend:   http://localhost:3001`)
  console.log(`  API Docs:  http://localhost:3001/api/docs`)
  console.log('═════════════════════════════════════════════════════')
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())

# @callspsy/shared

Shared TypeScript types and interfaces used across the CallsPsy monorepo (backend and frontend).

## Contents

`src/types.ts` exports the canonical data models:

- `User` — user profile with subscription info
- `Organization` — multi-user organization
- `SipAccount` — SIP credential record with status
- `Campaign` — campaign definition + progress stats
- `ContactList` — contact list metadata
- `Contact` — individual contact with phone and custom fields
- `AudioFile` — uploaded audio file metadata
- `CallLog` — per-call result record (AMD, duration, disposition)
- `Webhook` — webhook endpoint configuration
- `Subscription` — billing subscription state
- `BillingPlan` — plan definition with limits and features
- WebSocket event payloads (`CallEvent`, `CampaignProgressEvent`, etc.)

## Usage

```typescript
import type { Campaign, SipAccount, BillingPlan } from '@callspsy/shared'
```

This package is referenced via the npm workspaces setup in the root `package.json`.

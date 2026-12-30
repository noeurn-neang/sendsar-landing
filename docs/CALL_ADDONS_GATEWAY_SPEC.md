# Self-Serve Call Add-ons — `gateway-go` Implementation Spec

This document defines the exact database schema, Console API contract, and quota/call enforcement changes required in `gateway-go` to complete end-to-end self-serve **Voice Call** and **Video Call** add-on subscriptions with `sendsar-landing`.

The `sendsar-landing` side is already wired to this contract.

---

## 1. Supported Purchase Flows

1. **Plan + Add-on Bundle (`purchaseKind = "plan"`):**
   - Tenant upgrades/changes plan (e.g. `free -> pro` or `pro -> scale`) with optional `addons: ["voice", "video"]`.
   - On completion: update `tenants.plan` (+ `paid_through`) **and** activate every add-on in `addons[]`.
2. **Add-on-Only Subscription (`purchaseKind = "addon"`):**
   - Existing paid tenant (`pro` or `scale`) purchases newly selected add-on(s) (e.g. `addons: ["video"]`) without re-paying the base plan.
   - On completion: **do not overwrite/shorten** `tenants.plan` (or its base `paid_through`); activate/extend only the add-ons in `addons[]`.

---

## 2. Database Migration (`000011_tenant_addons.sql`)

```sql
-- 1) Record selected add-ons and purchase kind on each billing payment.
ALTER TABLE billing_payments
  ADD COLUMN IF NOT EXISTS addons text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS purchase_kind text NOT NULL DEFAULT 'plan';

ALTER TABLE billing_payments
  DROP CONSTRAINT IF EXISTS billing_payments_purchase_kind_check;

ALTER TABLE billing_payments
  ADD CONSTRAINT billing_payments_purchase_kind_check
  CHECK (purchase_kind IN ('plan', 'addon'));

-- 2) Track active add-ons per tenant with independent paid_through timestamps.
CREATE TABLE IF NOT EXISTS tenant_addons (
  tenant_id     uuid        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  addon_key     text        NOT NULL,
  status        text        NOT NULL DEFAULT 'active',
  paid_through  timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, addon_key),
  CONSTRAINT tenant_addons_status_check CHECK (status IN ('active', 'canceled', 'expired'))
);

CREATE INDEX IF NOT EXISTS idx_tenant_addons_tenant_active
  ON tenant_addons (tenant_id)
  WHERE status = 'active';
```

> **Note:** Adjust `tenant_id` column type (`uuid` vs `text`) to match your existing `tenants.id` column in `000010_billing_payments.sql`.

---

## 3. Console API Contract (`/v1/console/*`)

### 3.1 `GET /v1/console/tenants/:tenantId/brief?accountId=...`

Return active (non-expired) add-on keys alongside `name`, `slug`, and `plan`:

```json
{
  "name": "Acme Corp",
  "slug": "acme",
  "plan": "pro",
  "addons": ["voice", "video"]
}
```

SQL query for active add-ons:
```sql
SELECT addon_key
FROM tenant_addons
WHERE tenant_id = $1
  AND status = 'active'
  AND paid_through > now()
ORDER BY addon_key ASC;
```

Always return `addons` as a JSON array (`[]` when none).

---

### 3.2 `POST /v1/console/tenants/:tenantId/billing/payments`

#### Request Body (sent by `sendsar-landing/src/lib/control-plane/billing.ts`)
```json
{
  "accountId": "acc_123",
  "plan": "pro",
  "period": "annual",
  "addons": ["voice", "video"],
  "purchaseKind": "plan",
  "amountUsd": 892.4,
  "currency": "USD",
  "clientId": "aba_client_123",
  "deviceId": "dev_abc",
  "abaToken": "tok_xyz",
  "expiresIn": 180
}
```

#### Validation Rules
- `purchaseKind`: default to `"plan"` if omitted; reject values other than `"plan"` or `"addon"` with `400`.
- `addons`: default to `[]` if omitted; normalize (trim, lowercase, dedupe, sort). Reject unknown keys (only allow keys valid in your pricing config, e.g. `"voice"`, `"video"`) with `400`.
- If `purchaseKind == "addon"`:
  - Require `len(addons) > 0` (else `400`).
  - Require `tenant.plan == plan` and `tenant.plan != "free"` (else `400`).
- Persist `addons` and `purchase_kind` in `billing_payments`.

#### Response (`200 OK`)
Include `addons` and `purchaseKind` on the returned `BillingPaymentRow`:
```json
{
  "id": "pay_123",
  "tenantId": "ten_123",
  "accountId": "acc_123",
  "plan": "pro",
  "period": "annual",
  "addons": ["voice", "video"],
  "purchaseKind": "plan",
  "amountUsd": 892.4,
  "currency": "USD",
  "status": "pending",
  "clientId": "aba_client_123",
  "deviceId": "dev_abc",
  "abaToken": "tok_xyz",
  "expiresAt": "2026-12-30T08:00:00Z",
  "createdAt": "2026-12-30T07:57:00Z"
}
```

Also return `addons` and `purchaseKind` from `GET /v1/console/tenants/:tenantId/billing/payments/:paymentId`.

---

### 3.3 `POST /v1/console/tenants/:tenantId/billing/payments/:paymentId/complete`

#### Request Body (unchanged)
```json
{
  "accountId": "acc_123",
  "transactionRef": "txn_999"
}
```

#### Transactional Behavior (single DB transaction, idempotent)
1. Lock the `billing_payments` row (`SELECT ... FOR UPDATE`).
2. If `payment.status == 'paid'`, return the current `{ payment, plan, addons, purchaseKind }` immediately (idempotent).
3. Compute duration from `payment.period`:
   - `"annual"` → `now() + interval '1 year'`
   - `"monthly"` → `now() + interval '1 month'`
4. Update `billing_payments`: `status = 'paid'`, `aba_transaction_ref = $transactionRef`, `paid_through = $paidThrough`.
5. If `payment.purchase_kind == 'plan'`:
   - Update `tenants SET plan = payment.plan, paid_through = $paidThrough, updated_at = now() WHERE id = payment.tenant_id`.
6. For each `addon_key` in `payment.addons`:
   - Upsert `tenant_addons`:
     ```sql
     INSERT INTO tenant_addons (tenant_id, addon_key, status, paid_through, created_at, updated_at)
     VALUES ($1, $2, 'active', $3, now(), now())
     ON CONFLICT (tenant_id, addon_key)
     DO UPDATE SET
       status = 'active',
       paid_through = GREATEST(tenant_addons.paid_through, EXCLUDED.paid_through),
       updated_at = now();
     ```
7. Invalidate any Redis tenant/quota cache for `tenant_id`.
8. Query the tenant's current `plan` and active `addons[]`, and return:
   ```json
   {
     "payment": { "...": "...", "status": "paid", "addons": ["voice", "video"], "purchaseKind": "plan" },
     "plan": "pro",
     "addons": ["voice", "video"],
     "purchaseKind": "plan"
   }
   ```

---

## 4. Call & Quota Enforcement in `gateway-go`

1. **Read pricing & add-on minutes from the same R2 JSON (`PRICING_JSON_URL`):**
   - Each add-on offer in R2 includes `includedMinutesPerMonth`:
     - `voice`: Pro `+5,000`, Scale `+20,000`
     - `video`: Pro `+2,000`, Scale `+10,000`
   - Effective monthly allowance for a tenant:
     - `voiceLimit = plan.calls.includedVoiceCallMinutesPerMonth + (hasActiveAddon("voice") ? voiceOffer.includedMinutesPerMonth : 0)`
     - `videoLimit = plan.calls.includedVideoCallMinutesPerMonth + (hasActiveAddon("video") ? videoOffer.includedMinutesPerMonth : 0)`
2. **Feature gating when minting call / LiveKit room tokens:**
   - **Video calls:** allow only when `videoLimit > 0` (i.e. `video` add-on is active in `tenant_addons` with `paid_through > now()`, or plan has included video minutes). Return `403` with a clear error code (e.g. `video_addon_required`) otherwise.
   - **Voice calls:** allow when `voiceLimit > 0`; on Free (hard cap), reject once monthly usage `>= voiceLimit`; on paid plans, meter overages beyond `voiceLimit`.
   - **Max participants / room:** enforce `plan.calls.maxParticipantsPerRoom` (`10` on Pro, `50` on Scale).

---

## 5. Verification Checklist for `gateway-go`

- [ ] Migration `000011_tenant_addons.sql` applies cleanly and rolls back cleanly.
- [ ] `POST /billing/payments` rejects `purchaseKind="addon"` when `addons` is empty or `tenant.plan == "free"`.
- [ ] `POST /billing/payments/:id/complete` with `purchaseKind="plan"` + `addons=["voice","video"]` updates `tenants.plan` AND inserts both `tenant_addons` rows atomically.
- [ ] `POST /billing/payments/:id/complete` with `purchaseKind="addon"` + `addons=["video"]` preserves `tenants.plan` and activates `video` in `tenant_addons`.
- [ ] Calling `/complete` twice is idempotent and does not double-extend `paid_through`.
- [ ] `GET /tenants/:id/brief` returns active non-expired `addons[]` and omits expired ones.
- [ ] LiveKit token minting rejects video call rooms when `video` add-on is not active, and succeeds once activated.

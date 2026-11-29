
## Usage analytics and FitEat Admin (`apps/web/e2e/admin.cjs`, `./e2e/run.sh admin`)

| ID | Case | Expected |
| --- | --- | --- |
| ADM-01 | Use screens, describe a meal (with a phone number), message the coach, tap ½ | Recorded as events; the phone number is stored as `[phone]` |
| ADM-02 | Profile → Help improve FitEat | On by default; turning it off deletes past events and stops recording; stays off after reload |
| ADM-03 | Download my data | Includes `usageEvents` |
| ADM-04 | Open admin without a session; sign in with a non-admin account | Redirected to sign in; refused |
| ADM-05 | Admin sign-in | Overview with active users and charts (with a table view) |
| ADM-06 | Features, Funnel & retention | Meal estimate, coach, log meal, portion button and screens listed; funnel and cohorts shown |
| ADM-07 | What people type | Typed text visible and redacted; coach messages listed; opted-out users hidden |
| ADM-08 | User page and Users list | Activity and text timeline; no emails anywhere; opted-out users flagged |
| ADM-09 | Audit log | Sign-ins, failed sign-ins, text and user views recorded |
| ADM-10 | Phone width; sign out | No sideways scroll; signed out |
| ADM-U | Unit (`apps/admin`) | Tokens: tampered, expired, de-listed or wrong-secret rejected; closed when unconfigured; lock-out after 5 failures; redaction keeps food numbers |

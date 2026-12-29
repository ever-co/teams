---
'@ever-teams/atoms': patch
---

`TeamsProfileForm` asks for the current password when the API refuses a change of address without it (`CURRENT_PASSWORD_REQUIRED`, `CURRENT_PASSWORD_INVALID`): the form keeps what was typed, shows the field under the email and sends the same save again with it. Where the API does not ask, the form is unchanged. A form of your own gets the same with `useProfileForm({ asksCurrentPassword: true })`, which returns the field's state in `currentPassword`; without the option the refusal stays in `errors`, as before.

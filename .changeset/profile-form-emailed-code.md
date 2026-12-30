---
'@ever-teams/atoms': patch
'@ever-teams/toolkit-types': patch
---

`TeamsProfileForm` also takes the sign-in code emailed to the current address in place of the current password, where the API says it accepts one (`currentEmailCode` in `IUserUpdateInput`). An account without a password is asked for the code only. Where the API does not say so, the form is unchanged. A form of your own gets the same with `useProfileForm({ asksCurrentPassword: true, asksEmailCode: true })`.

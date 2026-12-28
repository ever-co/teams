---
'@ever-teams/atoms': patch
'@ever-teams/toolkit-types': patch
---

`TeamsPasswordUpdateForm` sends the current password the person typed with the new one (`currentPassword` in `IUserUpdateInput`), so the form keeps working where the API asks for it (`ACCOUNT_CHANGE_REQUIRES_PASSWORD`). An API without that option ignores the field.



## Reassign Customer Profiles from Deleted Users to New Users

### Summary

Three old user accounts were deleted, but their customer profiles remain in the database under the old `created_by` user IDs. New accounts with the same CRM names have been created. This plan reassigns all customer data to the new user accounts.

### Mapping (confirmed via leads database cross-reference)

```text
CRM Name                 Old User ID                              New User ID                              Customers  Remarks
EGLP-azzasoliman         60c3bbfd-6715-4525-85c5-6ee24c55b00a     6866d5e2-11f1-42fe-9e64-dd84c3b73113     17         0
EGLP-eslammohamed        b298e21b-1f64-4922-aca9-641572bde8bc     5da89627-d126-4c37-a707-99ab81cde842     42         40
EGLP-emanelgamal         c2a3d064-3a63-4e44-991e-a5c3cbc82049     d118d23d-76f4-4557-8f36-a130b33574e4     277        632
```

### What Will Be Updated

1. **`customers.created_by`** -- Reassign all 336 customer profiles to the new user IDs so they appear under "My Customers" for the correct agents.

2. **`customer_remarks.agent_id`** -- Reassign all 672 remarks to the new user IDs so remark history is preserved and visible.

3. **`follow_up_schedules.agent_id`** (if any exist) -- Reassign any follow-up schedules tied to the old user IDs.

### Technical Details

A single database migration will execute three UPDATE statements:

- `UPDATE customers SET created_by = <new_id> WHERE created_by = <old_id>` for each of the 3 users
- `UPDATE customer_remarks SET agent_id = <new_id> WHERE agent_id = <old_id>` for each of the 3 users
- `UPDATE follow_up_schedules SET agent_id = <new_id> WHERE agent_id = <old_id>` for each of the 3 users

No schema changes are needed -- this is purely a data reassignment operation.


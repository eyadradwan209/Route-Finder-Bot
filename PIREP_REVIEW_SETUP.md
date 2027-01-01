# Dashboard access and PIREP review setup

The public page at `/` describes the application. Staff sign in at `/admin` using `ADMIN_ACCESS_TOKEN`. Set that variable to a unique, randomly generated value of at least 32 characters; a long predictable phrase is not sufficient. Set it for Preview before testing and separately for Production before publishing. Keep the token private and share it only with authorized staff. The application fails closed if it is absent or too short.

The scheduler uses a different random secret, `CRON_SECRET`, also at least 32 characters. Before production deployment, update the existing cron-job.org job for `/api/post-routes` to include the header `Authorization: Bearer <CRON_SECRET>`, while keeping POST, UTC, 19:00 and its existing body. The scheduler credential only works on this endpoint; its request body is ignored. Verify the scheduled job after rollout. Deploying before coordinating this change would stop daily posts. Configure request throttling at the hosting layer before public rollout.

The existing `ATLAS_API_KEY` must be available in the deployment environment. Infinite Flight cross-checking requires an approved v3 confidential client with server-to-server access; store the client ID and secret as `IF_CLIENT_ID` and `IF_CLIENT_SECRET`. Configure variables in Preview and Production as appropriate; never put them in source control.

The review page retrieves up to 50 recent Atlas reports. Staff must enter the pilot's confirmed Infinite Flight user UUID for each check; Atlas-to-IF identity linking has not been established. Checks compare route and UTC flight-start date against the first page of the pilot's online logbook. A matching record is a possible match, not proof; a missing result is inconclusive. Verify the pilot identity, aircraft and duration manually before deciding anything in Atlas. No verification results or Infinite Flight logbook data are stored.

The Atlas response shape, pending report visibility, authentication, scheduler configuration and end-to-end integration must be verified with authorized test data before production deployment.

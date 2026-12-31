# PIREP review setup

The review page is available at `/pireps` after deployment. It stays locked until `PIREP_REVIEW_PASSWORD` is set to a unique, randomly generated secret of at least 32 characters in the Vercel project. Share this password only with staff who may view PIREPs; configure access controls and request throttling at the hosting layer before exposing the page publicly.

The existing `ATLAS_API_KEY` must be available in the deployment environment. The Infinite Flight connection requires an approved v3 confidential client with server-to-server access. Store its client ID and secret as `IF_CLIENT_ID` and `IF_CLIENT_SECRET`. Set variables separately for Preview and Production as appropriate. Never put the credentials in browser code or source control.

The page retrieves up to 50 recent Atlas reports. A staff member must enter the pilot's confirmed Infinite Flight user UUID for each check; Atlas-to-IF identity linking has not been established. Checks compare the route and UTC flight-start date against the first page of that pilot's online logbook. A matching record is a possible match, not proof, and a missing result is inconclusive. Check the actual pilot identity, aircraft and duration manually before deciding anything in Atlas. No verification results or Infinite Flight logbook data are stored.

The Atlas response shape, pending report visibility, and the end-to-end integration must be verified with real authorized test data before production deployment.

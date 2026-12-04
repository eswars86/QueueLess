# QueueLess Client

React + Vite frontend for the Smart Digital Queue Management System.

## Run locally

1. Start MongoDB/backend from `smart-queue-backend`:

   ```sh
   npm install
   npm run dev
   ```

2. In a separate terminal, start the client:

   ```sh
   cd client
   npm install
   npm run dev
   ```

Local development uses `VITE_API_URL=http://localhost:5000` from `.env`; production builds use `https://queueless-backend-bb76.onrender.com` by default. A Vercel `VITE_API_URL` override is honored unless it points to localhost, which production builds reject. Set the Vercel project Root Directory to `client`, and set the Render `CLIENT_URL` environment variable to the exact deployed Vercel origin. The backend must have valid MongoDB and JWT configuration in its own environment.

## Live customer queue

Customer registration/login, active service-center discovery, and queue booking use the backend API. After signing in, select a live service center, then enter customer details and a visit reason. The backend does not currently store city metadata, so the client does not invent or filter by a city.

Generated ticket references are saved so the customer can revisit the ticket and subscribe to Socket.IO updates. Ticket status, queue position, and wait estimates are fetched from the backend. A stale saved token is cleared and the customer is redirected to book a fresh token if the backend reports that it no longer exists. Failed backend requests show an error and a retry action rather than sample data.

## Live staff counter

Staff/admin users sign in with a real backend account at `/admin/login`. The Admin counter uses the server-issued JWT for protected requests and reads queue state and token history from MongoDB. Staff can only manage their assigned service center; admins can manage all centers. Public registration creates customer accounts only; administrators provision staff using the protected backend process.

The customer view joins the selected/active center's Socket.IO room; the staff counter joins the selected center's room. They emit `join_center` with `{ serviceCenterId }` and listen for `queue:updated`, `token:called`, and `queue:error`. See the root `API_HANDOFF.md` for endpoint and payload details.

# Visitinglink • Full CRM • 16 December 2026

This single project starts the full CRM at /crm. The original dashboard, appointment board, Sales, team picker, tasks, billing, packages and Start Work are in app/crm.html. Its SHA-256 matches the 14:24:54 IST source commit d01d9c6c3bc89230c771de3fbc7f3a96ea07cbb0. Shared payment and customer screens are in app/mobile.js, app/mobile.css and app/shared.js. build.mjs assembles these files before Next starts. Do not open crm.html directly or upload the HTML by itself.

## Run locally

Use Node 24. Run npm ci and npm run dev. Open http://localhost:3000/crm#leads. With the included blank .env, local development uses temporary memory for shared projects. The original CRM stores leads, team, catalog and staff edit keys in the current browser. The original sample records are present in a fresh browser. Use fictional data for testing. For a clean production build run npm test and npm run build.

## Persistent project storage and deployment

Copy .env.example to .env.local for local secrets. Set all seven variables privately in Vercel Project Settings for production. Import the folder containing package.json as a Next.js project. ADMIN_USERNAME and ADMIN_PASSWORD protect the staff routes with HTTP Basic authentication. Use HTTPS and a unique strong password. Set MONGODB_URI and MONGODB_DB for portal_store and gateway_links. Keep the MongoDB connection string and all Razorpay secrets on the server.

This is the original browser-based CRM with its shared project, assignment and thread APIs adapted to MongoDB. It does not provide separate secure employee accounts. Do not give the shared staff password to customers. Protect member and customer links like passwords. Old hosted data, browser state and private keys are not bundled. Moving origin requires separate migration. Back up both browser storage and MongoDB. Avoid simultaneous edits to the same project. Team sharing requires access to the staff routes. Check role isolation before using real team or client data.

## Payments

Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a distinct RAZORPAY_WEBHOOK_SECRET. Configure payment_link.paid on the merchant dashboard at your HTTPS origin plus /api/razorpay using that webhook secret. Test with sandbox keys and an isolated database before going live. Never use NEXT_PUBLIC_ for these values.

Open Sales, Start Work and save. Send the customer link. Razorpay creates a fixed INR link using the current server-side instalment. The customer can check payment status or wait for the signed webhook. A matching receipt goes to Sales for final approval. Do not change pricing while a payment link is active. Reconcile interrupted reservations against the Razorpay reference before retrying.

The original image public/visitinglink-qr.webp is a static UPI QR. The payer enters the amount manually. I’ve paid via QR sends a notice only. Verify the actual credit in the business account before confirming in Start Work. Cancel other active payment links when switching methods. Never collect the same instalment twice.

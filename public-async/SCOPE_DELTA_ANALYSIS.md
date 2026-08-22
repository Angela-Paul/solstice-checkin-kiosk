# Scope Delta Analysis — Solstice Events Co. Check-In Kiosk

## Context

The original specification required the check-in kiosk to call the venue's badge-printer vendor synchronously through a REST API, wait for the printing process to finish, and only then display "Checked In." Mid-sprint, the vendor announced that this synchronous API would be deprecated within 48 hours, with no deadline extension and no option to continue using the old method. I had to redesign the application around an asynchronous message queue and webhook model while preserving the original business goal of accurate attendee check-ins.

## What Was Dropped

The following parts of the original implementation were removed or replaced:

- The direct, blocking call to the badge-printer vendor's synchronous REST API (`printBadgeSync` in `server.js`).
- The single-request, single-response workflow where printing completed before the user received confirmation.
- The original front-end's simple two-state interface ("Checked In" or "Already Checked In"), since it had no concept of work still being in progress.

## What Was Modified

**Duplicate-scan protection**

Originally, duplicate protection only checked whether an attendee had already been checked in. Under the asynchronous model, I expanded this into a two-state system: `pending` and `checked_in`. This prevents duplicate scans both after a successful check-in and while a badge is still being printed.

**Response behavior**

The endpoint's success response changed from `200 OK` to `202 Accepted`, reflecting that the request had been accepted for processing but had not yet completed.

**Front-end behavior**

The interface no longer displays an immediate final result. Instead, it now shows a "Pending" status immediately after scanning, then automatically updates once printing has been confirmed through the new workflow.

## What Was Added

To support the new architecture, I introduced several new components:

- An in-memory message queue to hold badge-print jobs.
- A background worker that processes queued jobs and simulates the vendor's printing delay.
- A webhook endpoint (`/webhook/print-complete`) that receives confirmation when printing has finished, reusing the webhook verification concepts learned in Assignment 1.
- A status endpoint (`/status/:attendeeId`) that allows the interface to check an attendee's current status.
- A dedicated Pending state in the user interface, making it clear that printing is still in progress.

## Trade-offs and Reasoning

**Latency vs. accuracy**

The asynchronous workflow introduces a short delay before an attendee is fully confirmed as checked in. However, this approach is more accurate because the system only displays "Checked In" after printing has genuinely completed.

**Added complexity for correctness**

Introducing a queue, background worker, webhook callback, and status endpoint added more moving parts to the application. However, these additions were necessary to support the vendor's new API model while preventing duplicate scans during pending print jobs.

**Preserving the original implementation**

Rather than deleting the original `server.js`, I kept it alongside `server-async.js`. Keeping both versions made it easy to compare the original implementation with the pivoted implementation and provided runnable evidence of the architectural changes.

## Verification

I manually tested both versions of the application.

**Before the pivot (Synchronous)**
- Three attendees successfully checked in.
- A repeated scan of the same attendee was correctly rejected without triggering another print.

**After the pivot (Asynchronous)**
- Three attendees successfully completed the full queue → worker → webhook → status update workflow.
- A repeated scan while an attendee's badge was still Pending was correctly rejected.
- The interface successfully transitioned from Pending to Checked In after webhook confirmation, demonstrating that the new asynchronous workflow functioned correctly.

## Reflection

This pivot required me to rethink both the application architecture and the user experience under a fixed deadline. Instead of simply replacing one API call with another, I redesigned the workflow to support asynchronous processing while preserving reliable attendee check-ins. The experience helped me understand how architectural changes can affect user experience, system behavior, and error handling, and reinforced the importance of adapting software design without losing the original business objective.
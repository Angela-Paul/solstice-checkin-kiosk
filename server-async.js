const express = require('express');
const crypto = require('crypto');
const app = express();

app.use(express.json());
app.use(express.static('public-async'));

// Attendee status tracker: 'pending' or 'checked_in'
const attendeeStatus = new Map();

// Simulated message queue - holds pending print jobs
const printQueue = [];

// Publishes a print job onto the queue (instead of calling the printer directly)
function publishPrintJob(attendeeId) {
  const jobId = crypto.randomUUID();
  printQueue.push({ jobId, attendeeId });
  console.log(`Published print job ${jobId} for ${attendeeId} to queue`);
  return jobId;
}
// Simulates the vendor's system processing the queue in the background
function startQueueWorker() {
  setInterval(() => {
    if (printQueue.length === 0) return;

    const job = printQueue.shift(); // take the next job off the queue

    // simulate the actual printing taking time (like the real vendor would)
    setTimeout(() => {
      console.log(`Print job ${job.jobId} completed for ${job.attendeeId}`);
      sendWebhookCallback(job);
    }, 2000); // 2 second delay per print job
  }, 500); // checks the queue every half second
}
const WEBHOOK_URL = 'http://localhost:3000/webhook/print-complete';

// Simulates the vendor calling OUR webhook once their print job finishes
function sendWebhookCallback(job) {
  fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId: job.jobId, attendeeId: job.attendeeId, status: 'success' })
  }).catch(err => console.error('Webhook callback failed:', err));
}

// Our own webhook endpoint - receives the vendor's completion callback
app.post('/webhook/print-complete', (req, res) => {
  const { attendeeId, status } = req.body;

  if (status === 'success') {
    attendeeStatus.set(attendeeId, 'checked_in');
    console.log(`Webhook confirmed: ${attendeeId} is now Checked In`);
  }

  res.status(200).json({ received: true });
});
app.post('/checkin', (req, res) => {
  const { attendeeId } = req.body;

  if (!attendeeId) {
    return res.status(400).json({ error: 'attendeeId is required' });
  }

  const currentStatus = attendeeStatus.get(attendeeId);

  // Duplicate-scan protection: block if already checked in OR already pending
  if (currentStatus === 'checked_in') {
    return res.status(409).json({
      status: 'already_checked_in',
      message: `Attendee ${attendeeId} is already checked in. No badge reprinted.`
    });
  }

  if (currentStatus === 'pending') {
    return res.status(409).json({
      status: 'already_pending',
      message: `Attendee ${attendeeId}'s badge is already printing. Please wait.`
    });
  }

  // New attendee - publish the print job and respond immediately
  attendeeStatus.set(attendeeId, 'pending');
  const jobId = publishPrintJob(attendeeId);

  return res.status(202).json({
    status: 'pending',
    attendeeId,
    jobId,
    message: 'Badge is printing. Check status shortly.'
  });
});

app.get('/status/:attendeeId', (req, res) => {
  const { attendeeId } = req.params;
  const status = attendeeStatus.get(attendeeId) || 'not_found';
  res.status(200).json({ attendeeId, status });
});

app.listen(3000, () => {
  console.log('Solstice check-in kiosk (ASYNC/pivoted version) listening on port 3000');
  startQueueWorker();
});
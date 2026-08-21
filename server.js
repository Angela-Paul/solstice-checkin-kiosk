const express = require('express');
const app = express();

app.use(express.json());
app.use(express.static('public'));

// In-memory "database" of checked-in attendees
const checkedInAttendees = new Set();

// Simulates calling the badge-printer vendor's synchronous REST API
function printBadgeSync(attendeeId) {
  return new Promise((resolve) => {
    // simulate network/print delay
    setTimeout(() => {
      resolve({ success: true, attendeeId });
    }, 1000); // 1 second delay, like a real print job would take
  });
}

app.post('/checkin', async (req, res) => {
  const { attendeeId } = req.body;

  if (!attendeeId) {
    return res.status(400).json({ error: 'attendeeId is required' });
  }

  // Duplicate-scan protection: reject if already checked in
  if (checkedInAttendees.has(attendeeId)) {
    return res.status(409).json({
      status: 'already_checked_in',
      message: `Attendee ${attendeeId} is already checked in. No badge reprinted.`
    });
  }

  try {
    // Synchronous call to the badge printer - app waits here
    const printResult = await printBadgeSync(attendeeId);

    if (printResult.success) {
      checkedInAttendees.add(attendeeId);
      return res.status(200).json({
        status: 'Checked In',
        attendeeId
      });
    } else {
      return res.status(502).json({ error: 'Badge printing failed' });
    }
  } catch (err) {
    return res.status(500).json({ error: 'Unexpected error during check-in' });
  }
});

app.listen(3000, () => console.log('Solstice check-in kiosk (sync version) listening on port 3000'));
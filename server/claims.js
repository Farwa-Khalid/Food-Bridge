const express = require('express');
const { dbAll, dbGet, dbRun } = require('./db');
const { authenticateToken } = require('./auth');

const router = express.Router();

// Claim a Listing (Recipient only)
router.post('/', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'recipient') {
            return res.status(403).json({ error: 'Access denied. Only recipients can claim food.' });
        }

        const { listing_id, scheduled_pickup_time } = req.body;

        if (!listing_id || !scheduled_pickup_time) {
            return res.status(400).json({ error: 'Listing ID and scheduled pickup time are required.' });
        }

        // Check if listing is available
        const listing = await dbGet('SELECT * FROM listings WHERE id = ?', [listing_id]);
        if (!listing) {
            return res.status(404).json({ error: 'Listing not found.' });
        }

        if (listing.status !== 'available') {
            return res.status(400).json({ error: 'Listing is no longer available.' });
        }

        const recipientId = req.user.id;
        const recipientName = req.user.organization_name;

        // Create claim record
        const claimResult = await dbRun(
            `INSERT INTO claims (listing_id, recipient_id, scheduled_pickup_time, status)
       VALUES (?, ?, ?, 'pending')`,
            [listing_id, recipientId, scheduled_pickup_time]
        );

        // Update listing status
        await dbRun("UPDATE listings SET status = 'claimed' WHERE id = ?", [listing_id]);

        // Notify Donor
        const donorId = listing.donor_id;
        const donorMessage = `Your listing for "${listing.food_type}" was claimed by ${recipientName}. Scheduled pickup: ${new Date(scheduled_pickup_time).toLocaleString()}.`;
        await dbRun(
            `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
            [donorId, donorMessage, listing_id]
        );

        // Notify Recipient
        const recipientMessage = `You claimed "${listing.food_type}". Scheduled pickup time is set for ${new Date(scheduled_pickup_time).toLocaleString()}.`;
        await dbRun(
            `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
            [recipientId, recipientMessage, listing_id]
        );

        res.status(201).json({
            message: 'Listing claimed successfully.',
            claim: {
                id: claimResult.id,
                listing_id,
                recipient_id: recipientId,
                scheduled_pickup_time,
                status: 'pending'
            }
        });

    } catch (error) {
        console.error('Error claiming listing:', error);
        res.status(500).json({ error: 'Internal server error while claiming listing.' });
    }
});

// Get claims history (Role aware)
router.get('/', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const role = req.user.role;

        let query = '';
        const params = [userId];

        if (role === 'recipient') {
            query = `
        SELECT c.*, l.food_type, l.quantity, l.quantity_unit, l.predicted_expiry_at, 
               u.organization_name as donor_name, u.address as donor_address, u.latitude as donor_latitude, u.longitude as donor_longitude
        FROM claims c
        JOIN listings l ON c.listing_id = l.id
        JOIN users u ON l.donor_id = u.id
        WHERE c.recipient_id = ?
        ORDER BY c.claimed_at DESC
      `;
        } else { // donor
            query = `
        SELECT c.*, l.food_type, l.quantity, l.quantity_unit, l.predicted_expiry_at,
               u.organization_name as recipient_name, u.address as recipient_address
        FROM claims c
        JOIN listings l ON c.listing_id = l.id
        JOIN users u ON c.recipient_id = u.id
        WHERE l.donor_id = ?
        ORDER BY c.claimed_at DESC
      `;
        }

        const claims = await dbAll(query, params);
        res.json(claims);

    } catch (error) {
        console.error('Error getting claims:', error);
        res.status(500).json({ error: 'Internal server error while fetching claims.' });
    }
});

// Update claim status (confirm / complete / cancel)
router.patch('/:id', authenticateToken, async (req, res) => {
    try {
        const claimId = req.params.id;
        const { status } = req.body; // 'confirmed', 'completed', 'cancelled'

        if (!status || !['confirmed', 'completed', 'cancelled'].includes(status)) {
            return res.status(400).json({ error: 'Invalid or missing status.' });
        }

        // Load claim details
        const claim = await dbGet(
            `SELECT c.*, l.donor_id, l.food_type, l.quantity, l.quantity_unit,
              r.organization_name as recipient_name, d.organization_name as donor_name
       FROM claims c
       JOIN listings l ON c.listing_id = l.id
       JOIN users r ON c.recipient_id = r.id
       JOIN users d ON l.donor_id = d.id
       WHERE c.id = ?`,
            [claimId]
        );

        if (!claim) {
            return res.status(404).json({ error: 'Claim details not found.' });
        }

        const userId = req.user.id;

        // Auth check: either donor or recipient involved can modify status
        if (claim.recipient_id !== userId && claim.donor_id !== userId) {
            return res.status(403).json({ error: 'Access denied. You are not a party to this claim.' });
        }

        // Update claim status
        await dbRun('UPDATE claims SET status = ? WHERE id = ?', [status, claimId]);

        // Handle cascade effects on Listing
        if (status === 'completed') {
            // Complete listing
            await dbRun("UPDATE listings SET status = 'completed' WHERE id = ?", [claim.listing_id]);

            // Notify donor
            await dbRun(
                `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
                [claim.donor_id, `Donation Completed: ${claim.recipient_name} picked up the "${claim.food_type}". Thank you!`, claim.listing_id]
            );
            // Notify recipient
            await dbRun(
                `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
                [claim.recipient_id, `Claim Completed: You successfully picked up "${claim.food_type}" from ${claim.donor_name}.`, claim.listing_id]
            );
        } else if (status === 'cancelled') {
            // Revert listing status back to available
            await dbRun("UPDATE listings SET status = 'available' WHERE id = ?", [claim.listing_id]);

            // Notify party
            const notifierId = userId === claim.donor_id ? claim.recipient_id : claim.donor_id;
            const cancelName = userId === claim.donor_id ? claim.donor_name : claim.recipient_name;
            const cancelMsg = `Claim Cancelled: ${cancelName} cancelled the claim for "${claim.food_type}". The food is available again.`;

            await dbRun(
                `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
                [notifierId, cancelMsg, claim.listing_id]
            );

            // Also notify self
            await dbRun(
                `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
                [userId, `You cancelled the claim for "${claim.food_type}".`, claim.listing_id]
            );
        } else if (status === 'confirmed') {
            // Notify recipient
            await dbRun(
                `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
                [claim.recipient_id, `Claim Confirmed: ${claim.donor_name} confirmed your pickup slot.`, claim.listing_id]
            );
        }

        res.json({
            message: `Claim status updated to ${status}.`,
            claim: {
                id: claimId,
                listing_id: claim.listing_id,
                status
            }
        });

    } catch (error) {
        console.error('Error updating claim:', error);
        res.status(500).json({ error: 'Internal server error while updating claim.' });
    }
});

module.exports = router;

const express = require('express');
const { dbAll, dbGet, dbRun } = require('./db');
const { authenticateToken } = require('./auth');
const { calculateExpiry, calculateUrgency } = require('./expiry');

const router = express.Router();

// Helper to calculate distance in km between two lat/long points using Haversine formula
const getDistance = (lat1, lon1, lat2, lon2) => {
    if (lat1 === null || lon1 === null || lat2 === null || lon2 === null) return null;
    if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return null;

    const R = 6371; // Radius of the Earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// Create a new food listing (Donor only)
router.post('/', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'donor') {
            return res.status(403).json({ error: 'Access denied. Only donors can create listings.' });
        }

        const { food_type, description, quantity, quantity_unit } = req.body;

        if (!food_type || !quantity || !quantity_unit) {
            return res.status(400).json({ error: 'Food type, quantity, and quantity unit are required.' });
        }

        const donorId = req.user.id;

        // Calculate expiry and urgency
        const now = new Date();
        const predictedExpiryAt = calculateExpiry(food_type, now);
        const urgencyLevel = calculateUrgency(predictedExpiryAt, now);

        // Save listing
        const result = await dbRun(
            `INSERT INTO listings (donor_id, food_type, description, quantity, quantity_unit, predicted_expiry_at, urgency_level, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'available')`,
            [donorId, food_type, description, parseFloat(quantity), quantity_unit, predictedExpiryAt.toISOString(), urgencyLevel]
        );

        const insertedListing = {
            id: result.id,
            donor_id: donorId,
            food_type,
            description,
            quantity,
            quantity_unit,
            predicted_expiry_at: predictedExpiryAt.toISOString(),
            urgency_level: urgencyLevel,
            status: 'available',
            created_at: now.toISOString()
        };

        // Notify nearby recipients
        const donor = await dbGet('SELECT organization_name, latitude, longitude FROM users WHERE id = ?', [donorId]);
        const recipients = await dbAll('SELECT id, latitude, longitude FROM users WHERE role = "recipient"');

        const notificationPromises = recipients.map(async (recipient) => {
            let isNear = true;
            let distText = '';

            if (donor.latitude && donor.longitude && recipient.latitude && recipient.longitude) {
                const dist = getDistance(donor.latitude, donor.longitude, recipient.latitude, recipient.longitude);
                if (dist !== null) {
                    isNear = dist <= 25; // 25 km threshold
                    distText = ` (${dist.toFixed(1)} km away)`;
                }
            }

            if (isNear) {
                const message = `New surplus food listing: ${quantity} ${quantity_unit} of ${food_type} posted by ${donor.organization_name}${distText}.`;
                await dbRun(
                    `INSERT INTO notifications (user_id, message, related_listing_id, read) VALUES (?, ?, ?, 0)`,
                    [recipient.id, message, result.id]
                );
            }
        });

        await Promise.all(notificationPromises);

        res.status(201).json({
            message: 'Listing created successfully',
            listing: insertedListing
        });

    } catch (error) {
        console.error('Error creating listing:', error);
        res.status(500).json({ error: 'Internal server error while creating listing.' });
    }
});

// Edit or Update listing status
router.patch('/:id', authenticateToken, async (req, res) => {
    try {
        const listingId = req.params.id;
        const { status, food_type, description, quantity, quantity_unit } = req.body;

        const listing = await dbGet('SELECT * FROM listings WHERE id = ?', [listingId]);
        if (!listing) {
            return res.status(404).json({ error: 'Listing not found.' });
        }

        // Authorization: only the donor who created it can modify it (unless system statuses change)
        if (listing.donor_id !== req.user.id && req.user.role !== 'recipient') {
            return res.status(403).json({ error: 'Access denied. You do not own this listing.' });
        }

        const updates = [];
        const params = [];

        if (status) {
            if (!['available', 'claimed', 'completed', 'expired'].includes(status)) {
                return res.status(400).json({ error: 'Invalid status value.' });
            }
            updates.push('status = ?');
            params.push(status);
        }

        if (food_type) {
            updates.push('food_type = ?');
            params.push(food_type);

            // Re-calculate expiry if type changes
            const predictedExpiryAt = calculateExpiry(food_type, new Date(listing.created_at));
            updates.push('predicted_expiry_at = ?');
            params.push(predictedExpiryAt.toISOString());
        }

        if (description !== undefined) {
            updates.push('description = ?');
            params.push(description);
        }

        if (quantity) {
            updates.push('quantity = ?');
            params.push(parseFloat(quantity));
        }

        if (quantity_unit) {
            updates.push('quantity_unit = ?');
            params.push(quantity_unit);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update.' });
        }

        params.push(listingId);
        await dbRun(`UPDATE listings SET ${updates.join(', ')} WHERE id = ?`, params);

        const updatedListing = await dbGet('SELECT * FROM listings WHERE id = ?', [listingId]);
        res.json({
            message: 'Listing updated successfully',
            listing: updatedListing
        });

    } catch (error) {
        console.error('Error updating listing:', error);
        res.status(500).json({ error: 'Internal server error while updating listing.' });
    }
});

// Browse and filter listings (with proximity and urgency sorting)
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { food_type, max_distance, donor_id } = req.query;
        const userLat = req.user.latitude;
        const userLng = req.user.longitude;
        const now = new Date();

        let query = `
      SELECT l.*, u.organization_name as donor_name, u.address as donor_address, u.latitude as donor_latitude, u.longitude as donor_longitude
      FROM listings l
      JOIN users u ON l.donor_id = u.id
      WHERE 1=1
    `;
        const params = [];

        // Filter by donor ID (e.g. for donor's own history)
        if (donor_id) {
            query += ` AND l.donor_id = ?`;
            params.push(donor_id);
        } else {
            // General browse: show only available listings by default
            query += ` AND l.status = 'available'`;
        }

        // Filter by food type
        if (food_type) {
            query += ` AND LOWER(l.food_type) = ?`;
            params.push(food_type.toLowerCase());
        }

        let listings = await dbAll(query, params);

        // Filter out expired listings and calculate distance/urgency dynamically
        const processedListings = [];
        const updatePromises = [];

        for (let listing of listings) {
            const expiryTime = new Date(listing.predicted_expiry_at);
            const isExpired = expiryTime <= now;

            if (isExpired && listing.status === 'available') {
                // Update in DB silently
                updatePromises.push(
                    dbRun("UPDATE listings SET status = 'expired', urgency_level = 'urgent' WHERE id = ?", [listing.id])
                );
                // Skip it for active browse
                if (!donor_id) continue;
                listing.status = 'expired';
                listing.urgency_level = 'urgent';
            } else {
                // Recalculate urgency dynamically
                listing.urgency_level = calculateUrgency(listing.predicted_expiry_at, now);
            }

            // Calculate distance
            let distance = null;
            if (
                userLat !== null && userLng !== null &&
                listing.donor_latitude !== null && listing.donor_longitude !== null
            ) {
                distance = getDistance(userLat, userLng, listing.donor_latitude, listing.donor_longitude);
            }
            listing.distance = distance;

            // Filter by max distance if requested
            if (max_distance && distance !== null) {
                const radius = parseFloat(max_distance);
                if (distance > radius) continue;
            }

            processedListings.push(listing);
        }

        await Promise.all(updatePromises);

        // Sorting logic if not a specific donor query:
        // Urgency first (urgent > soon > safe), then by distance
        if (!donor_id) {
            const urgencyRank = { urgent: 0, soon: 1, safe: 2 };
            processedListings.sort((a, b) => {
                const rankA = urgencyRank[a.urgency_level] ?? 2;
                const rankB = urgencyRank[b.urgency_level] ?? 2;
                if (rankA !== rankB) {
                    return rankA - rankB;
                }
                if (a.distance !== null && b.distance !== null) {
                    return a.distance - b.distance;
                }
                if (a.distance !== null) return -1;
                if (b.distance !== null) return 1;
                return new Date(a.predicted_expiry_at) - new Date(b.predicted_expiry_at);
            });
        } else {
            // Sort donor's listings by creation date descending
            processedListings.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        }

        res.json(processedListings);

    } catch (error) {
        console.error('Error fetching listings:', error);
        res.status(500).json({ error: 'Internal server error while fetching listings.' });
    }
});

module.exports = router;

const express = require('express');
const { dbGet } = require('./db');
const { authenticateToken } = require('./auth');

const router = express.Router();

// GET public stats (no login required, used in Landing Page)
router.get('/public', async (req, res) => {
    try {
        // Total kg of food completed/saved
        const weightResult = await dbGet(
            `SELECT IFNULL(SUM(quantity), 0) as total_kg 
       FROM listings 
       WHERE status = 'completed'`
        );

        // Number of pickups completed
        const mealsResult = await dbGet(
            `SELECT COUNT(*) as completed_count 
       FROM claims 
       WHERE status = 'completed'`
        );

        const totalKg = weightResult.total_kg;
        // Standard conversion: 1 kg of food rescued = 2 meals provided
        const mealsSaved = Math.round(totalKg * 2);

        res.json({
            total_kg_saved: totalKg,
            total_meals_provided: mealsSaved,
            completed_pickups: mealsResult.completed_count
        });

    } catch (error) {
        console.error('Error fetching public stats:', error);
        res.status(500).json({ error: 'Internal server error while fetching public stats.' });
    }
});

// GET dashboard stats (authenticated, role-aware)
router.get('/dashboard', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const role = req.user.role;

        if (role === 'donor') {
            // 1. Total kg donated (completed listings)
            const weightResult = await dbGet(
                `SELECT IFNULL(SUM(quantity), 0) as total_kg 
         FROM listings 
         WHERE donor_id = ? AND status = 'completed'`,
                [userId]
            );

            // 2. Total listings posted
            const listingsCount = await dbGet(
                `SELECT COUNT(*) as total_count FROM listings WHERE donor_id = ?`,
                [userId]
            );

            // 3. Active Listings
            const activeCount = await dbGet(
                `SELECT COUNT(*) as active_count FROM listings WHERE donor_id = ? AND status = 'available'`,
                [userId]
            );

            // 4. Claimed Listings (pending pickups)
            const claimedCount = await dbGet(
                `SELECT COUNT(*) as claimed_count FROM listings WHERE donor_id = ? AND status = 'claimed'`,
                [userId]
            );

            // 5. Completion rate: completed / total non-active/non-claimed? Or completed / total. Let's make it completed over all finished/closed listings (completed + expired).
            const completedCount = await dbGet(
                `SELECT COUNT(*) as completed_count FROM listings WHERE donor_id = ? AND status = 'completed'`,
                [userId]
            );
            const expiredCount = await dbGet(
                `SELECT COUNT(*) as expired_count FROM listings WHERE donor_id = ? AND status = 'expired'`,
                [userId]
            );

            const totalClosed = completedCount.completed_count + expiredCount.expired_count;
            const completionRate = totalClosed > 0
                ? Math.round((completedCount.completed_count / totalClosed) * 100)
                : 100; // Default to 100 if no listings finished

            res.json({
                total_kg_donated: weightResult.total_kg,
                total_listings_posted: listingsCount.total_count,
                active_listings: activeCount.active_count,
                claimed_listings: claimedCount.claimed_count,
                completion_rate: completionRate
            });

        } else if (role === 'recipient') {
            // 1. Total kg received
            const weightResult = await dbGet(
                `SELECT IFNULL(SUM(l.quantity), 0) as total_kg 
         FROM claims c
         JOIN listings l ON c.listing_id = l.id
         WHERE c.recipient_id = ? AND c.status = 'completed'`,
                [userId]
            );

            // 2. Pickups completed
            const completedCount = await dbGet(
                `SELECT COUNT(*) as completed_count 
         FROM claims 
         WHERE recipient_id = ? AND status = 'completed'`,
                [userId]
            );

            // 3. Active claims (pending/confirmed)
            const activeClaimsCount = await dbGet(
                `SELECT COUNT(*) as active_count 
         FROM claims 
         WHERE recipient_id = ? AND status IN ('pending', 'confirmed')`,
                [userId]
            );

            res.json({
                total_kg_received: weightResult.total_kg,
                total_pickups_completed: completedCount.completed_count,
                active_claims: activeClaimsCount.active_count
            });

        } else {
            res.status(400).json({ error: 'Invalid user role.' });
        }

    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ error: 'Internal server error while fetching dashboard stats.' });
    }
});

module.exports = router;

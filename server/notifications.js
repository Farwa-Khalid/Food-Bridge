const express = require('express');
const { dbAll, dbRun } = require('./db');
const { authenticateToken } = require('./auth');

const router = express.Router();

// Get Notifications for User
router.get('/', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const notifications = await dbAll(
            `SELECT * FROM notifications 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT 50`,
            [userId]
        );
        res.json(notifications);
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).json({ error: 'Internal server error while fetching notifications.' });
    }
});

// Mark Notification as Read
router.patch('/:id/read', authenticateToken, async (req, res) => {
    try {
        const notificationId = req.params.id;
        const userId = req.user.id;

        const result = await dbRun(
            `UPDATE notifications 
       SET read = 1 
       WHERE id = ? AND user_id = ?`,
            [notificationId, userId]
        );

        if (result.changes === 0) {
            return res.status(404).json({ error: 'Notification not found or access denied.' });
        }

        res.json({ message: 'Notification marked as read.' });
    } catch (error) {
        console.error('Error updating notification:', error);
        res.status(500).json({ error: 'Internal server error while updating notification.' });
    }
});

module.exports = router;

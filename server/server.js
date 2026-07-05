require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./db');

const authModule = require('./auth');
const listingsRouter = require('./listings');
const claimsRouter = require('./claims');
const notificationsRouter = require('./notifications');
const statsRouter = require('./stats');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: '*', // For development, allow all origins
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Request logger for debugging
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// Mount Routes
app.use('/api/auth', authModule.router);
app.use('/api/listings', listingsRouter);
app.use('/api/claims', claimsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/stats', statsRouter);

// Basic Health Check
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'FoodBridge Backend is running.' });
});

// Initialize database and start server
const startServer = async () => {
    try {
        console.log('Initializing SQLite database schema...');
        await initDatabase();

        app.listen(PORT, () => {
            console.log(`FoodBridge server is listening on port ${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();

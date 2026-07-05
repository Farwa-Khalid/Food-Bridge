const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { dbGet, dbRun } = require('./db');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'foodbridge_super_secret_key_12345';

// Signup Endpoint
router.post('/signup', async (req, res) => {
    try {
        const { email, password, role, organization_name, address, latitude, longitude } = req.body;

        // Validation
        if (!email || !password || !role || !organization_name) {
            return res.status(400).json({ error: 'Email, password, role, and organization name are required.' });
        }

        if (role !== 'donor' && role !== 'recipient') {
            return res.status(400).json({ error: 'Role must be either donor or recipient.' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        }

        // Check if user already exists
        const existingUser = await dbGet('SELECT id FROM users WHERE email = ?', [email]);
        if (existingUser) {
            return res.status(400).json({ error: 'An account with this email already exists.' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        // Parse lat/long
        const lat = latitude ? parseFloat(latitude) : null;
        const lng = longitude ? parseFloat(longitude) : null;

        // Insert user
        const result = await dbRun(
            `INSERT INTO users (email, password_hash, role, organization_name, address, latitude, longitude) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [email, passwordHash, role, organization_name, address, lat, lng]
        );

        // Create session token
        const token = jwt.sign(
            {
                id: result.id,
                email,
                role,
                organization_name,
                latitude: lat,
                longitude: lng
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(201).json({
            message: 'Registration successful',
            token,
            user: {
                id: result.id,
                email,
                role,
                organization_name,
                address,
                latitude: lat,
                longitude: lng
            }
        });

    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Internal server error during registration.' });
    }
});

// Login Endpoint
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        // Find user
        const user = await dbGet('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        // Create session token
        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role,
                organization_name: user.organization_name,
                latitude: user.latitude,
                longitude: user.longitude
            },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                organization_name: user.organization_name,
                address: user.address,
                latitude: user.latitude,
                longitude: user.longitude
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error during login.' });
    }
});

// Authenticate JWT Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access denied. Token missing.' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Access denied. Invalid or expired token.' });
        }
        req.user = user;
        next();
    });
};

module.exports = {
    router,
    authenticateToken
};

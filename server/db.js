const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'foodbridge.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to SQLite database at:', dbPath);
        db.run('PRAGMA foreign_keys = ON;', (err) => {
            if (err) console.error('Failed to enable foreign keys:', err.message);
        });
    }
});

// Helper function to run query as promise
const dbRun = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) reject(err);
            else resolve({ id: this.lastID, changes: this.changes });
        });
    });
};

// Helper function to get single row as promise
const dbGet = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
};

// Helper function to get all rows as promise
const dbAll = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

// Initialize Database Tables
const initDatabase = async () => {
    try {
        // 1. Users Table
        await dbRun(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT CHECK(role IN ('donor', 'recipient')) NOT NULL,
        organization_name TEXT NOT NULL,
        address TEXT,
        latitude REAL,
        longitude REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

        // 2. Listings Table
        await dbRun(`
      CREATE TABLE IF NOT EXISTS listings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        donor_id INTEGER NOT NULL,
        food_type TEXT NOT NULL,
        description TEXT,
        quantity REAL NOT NULL,
        quantity_unit TEXT NOT NULL,
        predicted_expiry_at DATETIME NOT NULL,
        urgency_level TEXT CHECK(urgency_level IN ('safe', 'soon', 'urgent')) NOT NULL,
        status TEXT CHECK(status IN ('available', 'claimed', 'completed', 'expired')) DEFAULT 'available',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (donor_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

        // 3. Claims Table
        await dbRun(`
      CREATE TABLE IF NOT EXISTS claims (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        listing_id INTEGER NOT NULL,
        recipient_id INTEGER NOT NULL,
        claimed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        scheduled_pickup_time DATETIME NOT NULL,
        status TEXT CHECK(status IN ('pending', 'confirmed', 'completed', 'cancelled')) DEFAULT 'pending',
        FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
        FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

        // 4. Notifications Table
        await dbRun(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        message TEXT NOT NULL,
        related_listing_id INTEGER,
        read INTEGER DEFAULT 0 CHECK(read IN (0, 1)),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (related_listing_id) REFERENCES listings(id) ON DELETE SET NULL
      )
    `);

        // Creating Indexes
        await dbRun(`CREATE INDEX IF NOT EXISTS idx_listings_donor ON listings(donor_id)`);
        await dbRun(`CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status)`);
        await dbRun(`CREATE INDEX IF NOT EXISTS idx_listings_expiry ON listings(predicted_expiry_at)`);
        await dbRun(`CREATE INDEX IF NOT EXISTS idx_claims_recipient ON claims(recipient_id)`);
        await dbRun(`CREATE INDEX IF NOT EXISTS idx_claims_listing ON claims(listing_id)`);
        await dbRun(`CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)`);

        console.log('Database schema initialized successfully.');
    } catch (error) {
        console.error('Error initializing database schema:', error);
        process.exit(1);
    }
};

module.exports = {
    db,
    dbRun,
    dbGet,
    dbAll,
    initDatabase
};

// Food expiration configuration in hours
const EXPIRY_CONFIG = {
    'cooked': 4,       // Cooked/prepared food (rice, curry, hot meals) -> 4 hours
    'prepared': 4,     // Synonym for prepared
    'baked': 24,       // Baked goods (bread, pastries) -> 24 hours
    'dairy': 36,       // Dairy/refrigerated items -> 36 hours
    'packaged': 168,   // Canned/packaged/dry goods -> 7 days (168 hours)
    'canned': 168,     // Canned
    'dry': 168,        // Dry
    'other': 24        // Default duration
};

/**
 * Calculates predicted expiry time based on food type.
 * @param {string} foodType - The category of food
 * @param {Date} [baseDate] - Optional start date (defaults to current time)
 * @returns {Date} The calculated expiry Date object
 */
const calculateExpiry = (foodType, baseDate = new Date()) => {
    const typeKey = String(foodType).toLowerCase().trim();
    let hours = EXPIRY_CONFIG[typeKey];

    if (hours === undefined) {
        // Try to match partial keys
        const matchedKey = Object.keys(EXPIRY_CONFIG).find(key => typeKey.includes(key));
        hours = matchedKey ? EXPIRY_CONFIG[matchedKey] : EXPIRY_CONFIG.other;
    }

    const expiryDate = new Date(baseDate.getTime() + hours * 60 * 60 * 1000);
    return expiryDate;
};

/**
 * Determines urgency level based on the time remaining until expiry.
 * @param {string|Date} expiryDate - Expiration timestamp or Date object
 * @param {Date} [now] - Current benchmark date (defaults to now)
 * @returns {'safe'|'soon'|'urgent'} Urgency level
 */
const calculateUrgency = (expiryDate, now = new Date()) => {
    const expiry = new Date(expiryDate);
    const diffMs = expiry.getTime() - now.getTime();

    if (diffMs <= 0) {
        return 'urgent'; // Expired or expiring immediately
    }

    const diffHours = diffMs / (1000 * 60 * 60);

    if (diffHours < 2) {
        return 'urgent';
    } else if (diffHours <= 12) {
        return 'soon';
    } else {
        return 'safe';
    }
};

module.exports = {
    EXPIRY_CONFIG,
    calculateExpiry,
    calculateUrgency
};

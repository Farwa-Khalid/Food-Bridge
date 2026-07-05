const assert = require('assert');

const BASE_URL = 'http://localhost:5000/api';

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
    console.log('--- STARTING PROGRAMMATIC E2E VERIFICATION TEST ---');

    try {
        // 1. Sign Up Donor
        console.log('1. Signing up donor...');
        const donorEmail = `donor_${Date.now()}@test.com`;
        const donorRes = await fetch(`${BASE_URL}/auth/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: donorEmail,
                password: 'password123',
                role: 'donor',
                organization_name: 'E2E Bakery',
                address: '100 Baking Lane',
                latitude: 40.7128,
                longitude: -74.0060
            })
        });

        assert.strictEqual(donorRes.status, 201, 'Donor signup should succeed with 201'); // Node response code for creation is 201
        const donorData = await donorRes.json();
        console.log('✓ Donor signup verified. Org:', donorData.user.organization_name);
        const donorToken = donorData.token;

        // 2. Post Listing (Donor)
        console.log('2. Posting food listing as Donor...');
        const listingRes = await fetch(`${BASE_URL}/listings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${donorToken}`
            },
            body: JSON.stringify({
                food_type: 'baked',
                quantity: 15,
                quantity_unit: 'kg',
                description: 'Fresh Sourdough Bread Loaves'
            })
        });

        assert.strictEqual(listingRes.status, 201, 'Listing creation should succeed with 201');
        const listingData = await listingRes.json();
        console.log('✓ Listing created. ID:', listingData.listing.id, 'Expiry:', listingData.listing.predicted_expiry_at);
        const listingId = listingData.listing.id;

        // 3. Sign Up Recipient
        console.log('3. Signing up recipient...');
        const recipientEmail = `recipient_${Date.now()}@test.com`;
        const recipientRes = await fetch(`${BASE_URL}/auth/signup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: recipientEmail,
                password: 'password123',
                role: 'recipient',
                organization_name: 'E2E Shelter',
                address: '110 NGO Road',
                latitude: 40.7180, // Nearby (~0.6 km away)
                longitude: -74.0080
            })
        });

        assert.strictEqual(recipientRes.status, 201, 'Recipient signup should succeed');
        const recipientData = await recipientRes.json();
        console.log('✓ Recipient signup verified. Org:', recipientData.user.organization_name);
        const recipientToken = recipientData.token;

        // 4. Retrieve Available Listings (Recipient)
        console.log('4. Browsing available listings as Recipient...');
        const browseRes = await fetch(`${BASE_URL}/listings`, {
            headers: { 'Authorization': `Bearer ${recipientToken}` }
        });

        assert.strictEqual(browseRes.status, 200, 'Listing query should succeed');
        const browseData = await browseRes.json();
        const foundListing = browseData.find(l => l.id === listingId);
        assert.ok(foundListing, 'Created listing should be visible in browse feed');
        console.log('✓ Browse feed tested. Proximity calculated:', foundListing.distance.toFixed(2), 'km');

        // 5. Claim Listing (Recipient)
        console.log('5. Claiming listing as Recipient...');
        const pickupTime = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
        const claimRes = await fetch(`${BASE_URL}/claims`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${recipientToken}`
            },
            body: JSON.stringify({
                listing_id: listingId,
                scheduled_pickup_time: pickupTime.toISOString()
            })
        });

        assert.strictEqual(claimRes.status, 201, 'Claim creation should succeed');
        const claimData = await claimRes.json();
        console.log('✓ Listing claimed. Claim ID:', claimData.claim.id);
        const claimId = claimData.claim.id;

        // 6. Confirm Claim (Donor)
        console.log('6. Confirming pickup slot as Donor...');
        const confirmRes = await fetch(`${BASE_URL}/claims/${claimId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${donorToken}`
            },
            body: JSON.stringify({ status: 'confirmed' })
        });
        assert.strictEqual(confirmRes.status, 200, 'Confirm claim should succeed');
        console.log('✓ Claim marked confirmed');

        // 7. Complete Pickup (Donor)
        console.log('7. Finalizing pickup (Marking completed)...');
        const completeRes = await fetch(`${BASE_URL}/claims/${claimId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${donorToken}`
            },
            body: JSON.stringify({ status: 'completed' })
        });
        assert.strictEqual(completeRes.status, 200, 'Complete claim should succeed');
        console.log('✓ Claim and Listing marked completed');

        // 8. Public Stats Check
        console.log('8. Verifying landing page public counters update...');
        const statsRes = await fetch(`${BASE_URL}/stats/public`);
        const statsData = await statsRes.json();
        console.log('Public Stats counters:', statsData);
        assert.ok(statsData.total_kg_saved >= 15, 'Total weight saved should account for our completed 15 kg donation');
        assert.ok(statsData.total_meals_provided >= 30, 'Total meals saved should be updated appropriately');
        console.log('✓ Landing page counts validated!');

        console.log('\n=======================================');
        console.log('  ALL PROGRAMMATIC API TESTS PASSED!   ');
        console.log('=======================================');
        process.exit(0);

    } catch (err) {
        console.error('\n❌ E2E VERIFICATION TEST FAILED:');
        console.error(err);
        process.exit(1);
    }
}

runTests();

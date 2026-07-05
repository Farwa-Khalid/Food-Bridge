import React, { useState, useEffect } from 'react';
import { Search, MapPin, Award, CheckCircle2, Clock, Calendar, Check, AlertTriangle, Loader2 } from 'lucide-react';

const ExpiryBadge = ({ expiryString }) => {
    const [timeLeft, setTimeLeft] = useState('');
    const [colorClass, setColorClass] = useState('bg-green-150 text-primary');

    useEffect(() => {
        const calculateTime = () => {
            const expiry = new Date(expiryString);
            const diffMs = expiry - new Date();

            if (diffMs <= 0) {
                setTimeLeft('Expired');
                setColorClass('bg-red-100 text-danger border-red-200');
                return;
            }

            const diffHrs = diffMs / (1000 * 60 * 60);
            const hrs = Math.floor(diffHrs);
            const mins = Math.floor((diffMs / (1000 * 60)) % 60);
            const secs = Math.floor((diffMs / 1000) % 60);

            let timeText = '';
            if (hrs > 0) timeText += `${hrs}h `;
            timeText += `${mins}m ${secs}s`;
            setTimeLeft(timeText);

            if (diffHrs < 2) {
                setColorClass('bg-red-100 text-danger border-red-200 pulse-slow');
            } else if (diffHrs <= 12) {
                setColorClass('bg-amber-100 text-secondary border border-amber-200');
            } else {
                setColorClass('bg-green-100 text-primary border border-green-200');
            }
        };

        calculateTime();
        const interval = setInterval(calculateTime, 1000);
        return () => clearInterval(interval);
    }, [expiryString]);

    return (
        <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${colorClass}`}>
            {timeLeft === 'Expired' ? 'Expired' : `${timeLeft} left`}
        </span>
    );
};

export default function RecipientDashboard({ token, user, refreshNotifications, refreshPublicStats }) {
    // Stats
    const [stats, setStats] = useState({
        total_kg_received: 0,
        total_pickups_completed: 0,
        active_claims: 0
    });

    // Filters
    const [filterType, setFilterType] = useState('');
    const [filterDistance, setFilterDistance] = useState('25'); // default 25km

    // Listings & Claims
    const [availableListings, setAvailableListings] = useState([]);
    const [myClaims, setMyClaims] = useState([]);

    // States
    const [loadingStats, setLoadingStats] = useState(true);
    const [loadingListings, setLoadingListings] = useState(true);
    const [claimingListing, setClaimingListing] = useState(null); // listing object to claim
    const [pickupTime, setPickupTime] = useState('');
    const [submittingClaim, setSubmittingClaim] = useState(false);
    const [actionErr, setActionErr] = useState('');
    const [actionSuccess, setActionSuccess] = useState('');
    const [updatingClaim, setUpdatingClaim] = useState(null);

    useEffect(() => {
        fetchStats();
        fetchAvailableListings();
        fetchMyClaims();
    }, [filterType, filterDistance]);

    const fetchStats = async () => {
        try {
            const res = await fetch('/api/stats/dashboard', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setStats(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingStats(false);
        }
    };

    const fetchAvailableListings = async () => {
        setLoadingListings(true);
        try {
            let url = `/api/listings?max_distance=${filterDistance}`;
            if (filterType) url += `&food_type=${filterType}`;

            const res = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setAvailableListings(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingListings(false);
        }
    };

    const fetchMyClaims = async () => {
        try {
            const res = await fetch('/api/claims', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setMyClaims(data);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleOpenClaimDrawer = (listing) => {
        setClaimingListing(listing);
        setActionErr('');

        // Set default pickup time to 1 hour from now or halfway to expiry
        const now = new Date();
        const expiry = new Date(listing.predicted_expiry_at);
        const midTime = new Date(now.getTime() + Math.min(60 * 60 * 1000, (expiry - now) / 2));

        // Format to yyyy-MM-ddThh:mm for datetime-local input
        const offset = midTime.getTimezoneOffset();
        const localMidTime = new Date(midTime.getTime() - offset * 60 * 1000);
        setPickupTime(localMidTime.toISOString().slice(0, 16));
    };

    const handleConfirmClaim = async (e) => {
        e.preventDefault();
        setActionErr('');
        setActionSuccess('');

        if (!claimingListing) return;

        const scheduledDate = new Date(pickupTime);
        const expiryDate = new Date(claimingListing.predicted_expiry_at);

        if (scheduledDate <= new Date()) {
            setActionErr('Pickup time must be in the future.');
            return;
        }
        if (scheduledDate > expiryDate) {
            setActionErr('Pickup time cannot be past the food expiration time.');
            return;
        }

        setSubmittingClaim(true);

        try {
            const res = await fetch('/api/claims', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    listing_id: claimingListing.id,
                    scheduled_pickup_time: scheduledDate.toISOString()
                })
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Failed to claim listing.');

            setActionSuccess('Claim request verified! Check scheduled pickup details.');
            setClaimingListing(null);

            // Refresh listings, claims, stats
            fetchStats();
            fetchAvailableListings();
            fetchMyClaims();
            refreshNotifications();

            setTimeout(() => setActionSuccess(''), 3500);

        } catch (err) {
            setActionErr(err.message);
        } finally {
            setSubmittingClaim(false);
        }
    };

    const handleUpdateClaimStatus = async (claimId, newStatus) => {
        setActionErr('');
        setActionSuccess('');
        setUpdatingClaim(claimId);

        try {
            const res = await fetch(`/api/claims/${claimId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ status: newStatus })
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Failed to update claim status.');

            setActionSuccess(`Meal status updated to ${newStatus}!`);

            fetchStats();
            fetchAvailableListings();
            fetchMyClaims();
            refreshNotifications();
            refreshPublicStats();

            setTimeout(() => setActionSuccess(''), 3000);

        } catch (err) {
            setActionErr(err.message);
        } finally {
            setUpdatingClaim(null);
        }
    };

    return (
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col gap-8">

            {/* Top Welcome Title */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white border border-gray-100 shadow-sm p-6 rounded-2xl">
                <div>
                    <h2 className="font-heading font-bold text-2xl text-charcoal">Hello, {user.organization_name}!</h2>
                    <p className="text-slate text-sm font-medium">Browse and claim nearby surplus food. Sorted dynamically by decay urgency.</p>
                </div>
                <div className="text-xs bg-emerald-50 border border-emerald-200 text-teal-600 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                    <Award className="w-4 h-4 fill-emerald-100" />
                    Verified Non-Profit Recipient
                </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                    <span className="text-slate text-xs font-semibold uppercase block tracking-wider">Total Rescued</span>
                    <p className="text-3xl font-heading font-black text-primary mt-1">
                        {loadingStats ? '...' : `${stats.total_kg_received} kg`}
                    </p>
                    <span className="text-[10px] text-slate-light block mt-1">total weight received</span>
                </div>

                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                    <span className="text-slate text-xs font-semibold uppercase block tracking-wider">Completed Pickups</span>
                    <p className="text-3xl font-heading font-black text-success mt-1">
                        {loadingStats ? '...' : stats.total_pickups_completed}
                    </p>
                    <span className="text-[10px] text-slate-light block mt-1">rescues finalized</span>
                </div>

                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                    <span className="text-slate text-xs font-semibold uppercase block tracking-wider">Active Claims</span>
                    <p className="text-3xl font-heading font-black text-blue-500 mt-1">
                        {loadingStats ? '...' : stats.active_claims}
                    </p>
                    <span className="text-[10px] text-slate-light block mt-1">pickups pending completion</span>
                </div>
            </div>

            <div className="grid md:grid-cols-3 gap-8">

                {/* Listings Search & Browse Column */}
                <div className="md:col-span-2 flex flex-col gap-6">

                    {/* Filters Bar */}
                    <div className="bg-white border border-gray-100 shadow-sm p-4 rounded-xl flex flex-wrap gap-4 items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Search className="w-4 h-4 text-slate" />
                            <span className="font-semibold text-sm text-charcoal">Filters:</span>
                        </div>

                        <div className="flex flex-wrap gap-3 items-center">
                            {/* Category selector */}
                            <select
                                value={filterType}
                                onChange={(e) => setFilterType(e.target.value)}
                                className="px-3 py-1.5 bg-gray-50 border border-gray-200 focus:border-primary rounded-lg text-xs font-semibold text-charcoal focus:outline-none"
                            >
                                <option value="">All Categories</option>
                                <option value="cooked">Cooked Food</option>
                                <option value="baked">Baked Goods</option>
                                <option value="dairy">Dairy</option>
                                <option value="packaged">Packaged/Dry Goods</option>
                            </select>

                            {/* Distance selector */}
                            <select
                                value={filterDistance}
                                onChange={(e) => setFilterDistance(e.target.value)}
                                className="px-3 py-1.5 bg-gray-50 border border-gray-200 focus:border-primary rounded-lg text-xs font-semibold text-charcoal focus:outline-none"
                            >
                                <option value="5">Within 5 km</option>
                                <option value="10">Within 10 km</option>
                                <option value="25">Within 25 km</option>
                                <option value="50">Within 50 km</option>
                            </select>
                        </div>
                    </div>

                    {actionSuccess && (
                        <div className="p-3 bg-teal-50 text-success rounded-lg border border-teal-100 text-xs font-semibold">
                            {actionSuccess}
                        </div>
                    )}

                    {/* Listings Feed Cards */}
                    <div className="flex flex-col gap-4">
                        <h3 className="font-heading font-bold text-lg text-charcoal pl-1">Available Nearby Rescues</h3>

                        {loadingListings ? (
                            <div className="space-y-4">
                                <div className="h-28 skeleton rounded-2xl" />
                                <div className="h-28 skeleton rounded-2xl" />
                            </div>
                        ) : availableListings.length === 0 ? (
                            <div className="bg-white border text-center py-12 text-slate text-sm rounded-2xl">
                                No active surplus food found matching filters. Adjust distance or check back later!
                            </div>
                        ) : (
                            <div className="grid sm:grid-cols-2 gap-4">
                                {availableListings.map((listing) => (
                                    <div
                                        key={listing.id}
                                        className="bg-white border border-gray-150/70 hover:border-green-200/60 p-5 rounded-2xl shadow-xs hover:shadow-md hover:scale-[1.015] transition-all flex flex-col justify-between gap-4 group"
                                    >
                                        <div>
                                            <div className="flex justify-between items-start mb-2.5">
                                                <ExpiryBadge expiryString={listing.predicted_expiry_at} />
                                                <span className="text-[10px] text-slate font-bold uppercase tracking-wider bg-gray-50 border px-1.5 py-0.5 rounded-md">
                                                    {listing.food_type}
                                                </span>
                                            </div>

                                            <h4 className="font-heading font-bold text-charcoal capitalize">
                                                {listing.quantity} {listing.quantity_unit} of Surplus
                                            </h4>
                                            <p className="text-xs text-slate-dark mt-1 block">
                                                Posted by: <span className="font-semibold">{listing.donor_name}</span>
                                            </p>
                                            <p className="text-xs text-slate mt-2 line-clamp-2 leading-relaxed">
                                                {listing.description || 'No allergen/details notes provided.'}
                                            </p>
                                        </div>

                                        <div className="border-t border-gray-50 pt-3 flex justify-between items-center mt-2">
                                            <div className="flex items-center gap-1 text-[11px] text-slate-dark font-medium">
                                                <MapPin className="w-3.5 h-3.5 text-primary" />
                                                <span>
                                                    {listing.distance !== null
                                                        ? `${listing.distance.toFixed(1)} km away`
                                                        : 'distance unknown'}
                                                </span>
                                            </div>
                                            <button
                                                onClick={() => handleOpenClaimDrawer(listing)}
                                                className="px-3.5 py-1.5 bg-primary hover:bg-primary-light text-white text-xs font-semibold rounded-lg shadow-sm transition-all focus:outline-none"
                                            >
                                                Claim Food
                                            </button>
                                        </div>

                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                </div>

                {/* Claim Schedulers and History Column */}
                <div className="flex flex-col gap-6">

                    {/* Claim Drawer/Card Scheduler */}
                    {claimingListing && (
                        <div className="bg-white border-2 border-primary/20 shadow-md p-6 rounded-2xl flex flex-col gap-4 animate-fade-in">
                            <div className="flex justify-between items-start border-b pb-3 border-gray-100">
                                <div>
                                    <h3 className="font-heading font-semibold text-sm text-charcoal">Schedule Pickup</h3>
                                    <span className="text-xs font-bold text-primary capitalize">{claimingListing.donor_name}</span>
                                </div>
                                <button
                                    onClick={() => setClaimingListing(null)}
                                    className="text-slate-light hover:text-charcoal font-bold text-sm focus:outline-none"
                                >
                                    ✕
                                </button>
                            </div>

                            {actionErr && (
                                <div className="p-2.5 bg-rose-50 text-danger text-xs font-semibold rounded-lg">
                                    {actionErr}
                                </div>
                            )}

                            <form onSubmit={handleConfirmClaim} className="flex flex-col gap-4">
                                <div className="bg-gray-50 p-3 rounded-lg text-xs flex flex-col gap-1 text-slate-dark">
                                    <div>Food: <span className="font-semibold text-charcoal">{claimingListing.quantity} {claimingListing.quantity_unit} of {claimingListing.food_type}</span></div>
                                    <div>Expiry: <span className="text-danger font-semibold">{new Date(claimingListing.predicted_expiry_at).toLocaleString()}</span></div>
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="pickupTime" className="text-xs font-bold text-slate uppercase tracking-wider flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5 text-secondary" />
                                        Coordinate Pickup Time
                                    </label>
                                    <input
                                        id="pickupTime"
                                        type="datetime-local"
                                        value={pickupTime}
                                        onChange={(e) => setPickupTime(e.target.value)}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm focus:outline-none"
                                        required
                                    />
                                    <span className="text-[10px] text-slate-light">
                                        Ensure coordination slot is before food expires!
                                    </span>
                                </div>

                                <button
                                    type="submit"
                                    disabled={submittingClaim}
                                    className="w-full py-2.5 bg-secondary hover:bg-secondary-light text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 focus:outline-none"
                                >
                                    {submittingClaim ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <>
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            Confirm Book Claim
                                        </>
                                    )}
                                </button>
                            </form>
                        </div>
                    )}

                    {/* Active pick-ups list */}
                    <section className="bg-white border border-gray-100 shadow-sm p-6 rounded-2xl flex flex-col gap-4">
                        <h3 className="font-heading font-bold text-lg text-charcoal border-b pb-3 border-gray-50">My Pickup Schedule</h3>

                        {myClaims.filter(c => c.status !== 'completed' && c.status !== 'cancelled').length === 0 ? (
                            <div className="text-center py-6 text-slate text-sm">
                                No active bookings. Claim an item from nearby feed.
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3 max-h-72 overflow-y-auto pr-1">
                                {myClaims
                                    .filter(c => c.status !== 'completed' && c.status !== 'cancelled')
                                    .map((claim) => (
                                        <div
                                            key={claim.id}
                                            className="p-3.5 bg-gray-50 border border-gray-100 rounded-xl flex flex-col gap-2"
                                        >
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <span className="text-xs font-bold text-charcoal">{claim.food_type} ({claim.quantity} {claim.quantity_unit})</span>
                                                    <span className="text-[10px] text-slate-dark block">From: {claim.donor_name}</span>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded-md font-bold text-[8px] uppercase tracking-wider ${claim.status === 'confirmed' ? 'bg-green-50 text-primary border border-green-100' : 'bg-amber-50 text-secondary border border-amber-100'}`}>
                                                    {claim.status}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1 text-[10px] text-slate-dark mt-0.5">
                                                <Clock className="w-3 h-3 text-secondary" />
                                                <span>Pickup Slot: {new Date(claim.scheduled_pickup_time).toLocaleString()}</span>
                                            </div>

                                            <div className="flex items-center gap-1.5 mt-1 pt-1.5 border-t border-gray-100">
                                                {claim.status === 'confirmed' && (
                                                    <button
                                                        onClick={() => handleUpdateClaimStatus(claim.id, 'completed')}
                                                        disabled={updatingClaim !== null}
                                                        className="flex-1 py-1 px-2 bg-primary hover:bg-primary-light text-white text-[10px] font-bold rounded flex items-center justify-center gap-1 shadow-xs transition-colors focus:outline-none"
                                                    >
                                                        <Check className="w-3 h-3" />
                                                        Confirm Picked Up
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleUpdateClaimStatus(claim.id, 'cancelled')}
                                                    disabled={updatingClaim !== null}
                                                    className="flex-1 py-1 px-2 bg-rose-50 hover:bg-rose-100 text-danger text-[10px] font-bold rounded transition-colors focus:outline-none"
                                                >
                                                    Cancel Pickup
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </section>

                    {/* Claims History */}
                    <section className="bg-white border border-gray-100 shadow-sm p-6 rounded-2xl flex flex-col gap-4">
                        <h3 className="font-heading font-bold text-lg text-charcoal border-b pb-3 border-gray-50">Rescued History Log</h3>

                        {myClaims.filter(c => c.status === 'completed' || c.status === 'cancelled').length === 0 ? (
                            <div className="text-center py-6 text-slate text-sm">
                                No past deliveries logged.
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
                                {myClaims
                                    .filter(c => c.status === 'completed' || c.status === 'cancelled')
                                    .map((claim) => (
                                        <div
                                            key={claim.id}
                                            className="p-3 bg-gray-50 border border-gray-100 rounded-lg flex justify-between items-center text-xs"
                                        >
                                            <div className="flex flex-col gap-0.5">
                                                <span className="font-semibold text-charcoal">{claim.food_type} ({claim.quantity} {claim.quantity_unit})</span>
                                                <span className="text-[10px] text-slate-dark">Rescued from {claim.donor_name}</span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] text-slate-light">{new Date(claim.claimed_at).toLocaleDateString()}</span>
                                                <span className={`px-2 py-0.5 rounded-md font-bold text-[9px] uppercase ${claim.status === 'completed' ? 'bg-teal-50 text-success border border-teal-100' : 'bg-gray-150 text-slate border border-gray-200'}`}>
                                                    {claim.status === 'completed' ? 'Received ✓' : 'Cancelled ✗'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </section>

                </div>

            </div>

        </div>
    );
}

import React, { useState, useEffect } from 'react';
import { Plus, Check, Loader2, Award, ClipboardList, CheckCircle, Clock } from 'lucide-react';

const ExpiryTimer = ({ expiryString }) => {
    const [timeLeft, setTimeLeft] = useState('');
    const [colorClass, setColorClass] = useState('bg-green-100 text-primary border border-green-200');

    useEffect(() => {
        const calculateTime = () => {
            const expiry = new Date(expiryString);
            const diffMs = expiry - new Date();

            if (diffMs <= 0) {
                setTimeLeft('Expired');
                setColorClass('bg-red-100 text-danger border border-red-200');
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
                setColorClass('bg-red-100 text-danger border border-red-200 pulse-slow');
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
        <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${colorClass}`}>
            {timeLeft === 'Expired' ? '⚠️ Expired' : `⏳ ${timeLeft}`}
        </span>
    );
};

export default function DonorDashboard({ token, user, refreshNotifications, refreshPublicStats }) {
    // Stats
    const [stats, setStats] = useState({
        total_kg_donated: 0,
        total_listings_posted: 0,
        active_listings: 0,
        claimed_listings: 0,
        completion_rate: 100
    });

    // Forms
    const [foodType, setFoodType] = useState('cooked');
    const [quantity, setQuantity] = useState('');
    const [quantityUnit, setQuantityUnit] = useState('kg');
    const [description, setDescription] = useState('');

    // Lists
    const [myListings, setMyListings] = useState([]);
    const [myClaims, setMyClaims] = useState([]);

    // States
    const [loadingStats, setLoadingStats] = useState(true);
    const [loadingListings, setLoadingListings] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [updatingClaim, setUpdatingClaim] = useState(null);
    const [actionSuccess, setActionSuccess] = useState('');
    const [actionErr, setActionErr] = useState('');

    useEffect(() => {
        fetchStats();
        fetchMyListings();
        fetchMyClaims();
    }, []);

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

    const fetchMyListings = async () => {
        try {
            const res = await fetch(`/api/listings?donor_id=${user.id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setMyListings(data);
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

    const handlePostListing = async (e) => {
        e.preventDefault();
        setActionErr('');
        setActionSuccess('');

        if (!quantity || parseFloat(quantity) <= 0) {
            setActionErr('Please enter a valid quantity.');
            return;
        }

        setSubmitting(true);

        try {
            const res = await fetch('/api/listings', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    food_type: foodType,
                    quantity: parseFloat(quantity),
                    quantity_unit: quantityUnit,
                    description
                })
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Failed to post listing.');

            setActionSuccess('Surplus listing published successfully!');
            setQuantity('');
            setDescription('');

            // Refresh lists
            fetchStats();
            fetchMyListings();
            refreshNotifications();

            setTimeout(() => setActionSuccess(''), 3000);

        } catch (err) {
            setActionErr(err.message);
        } finally {
            setSubmitting(false);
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

            if (!res.ok) throw new Error(data.error || 'Failed to update claim.');

            setActionSuccess(`Claim updated to ${newStatus}!`);

            // Refresh statistics and data feeds
            fetchStats();
            fetchMyListings();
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

            {/* Welcome Title */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white border border-gray-100 shadow-sm p-6 rounded-2xl">
                <div>
                    <h2 className="font-heading font-bold text-2xl text-charcoal">Hello, {user.organization_name}!</h2>
                    <p className="text-slate text-sm">Post new food surplus listings or update collections from recipient non-profits.</p>
                </div>
                <div className="text-xs bg-green-50 border border-green-200 text-primary font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                    <Award className="w-4 h-4 fill-green-200" />
                    Qualified Partner Donor
                </div>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                    <span className="text-slate text-xs font-semibold uppercase block tracking-wider">Total Donated</span>
                    <p className="text-3xl font-heading font-black text-primary mt-1">
                        {loadingStats ? '...' : `${stats.total_kg_donated} ${quantityUnit}`}
                    </p>
                    <span className="text-[10px] text-slate-light block mt-1">resumed food weight</span>
                </div>

                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                    <span className="text-slate text-xs font-semibold uppercase block tracking-wider">Active Listings</span>
                    <p className="text-3xl font-heading font-black text-amber-500 mt-1">
                        {loadingStats ? '...' : stats.active_listings}
                    </p>
                    <span className="text-[10px] text-slate-light block mt-1">currently available</span>
                </div>

                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                    <span className="text-slate text-xs font-semibold uppercase block tracking-wider">Pending Pickups</span>
                    <p className="text-3xl font-heading font-black text-blue-500 mt-1">
                        {loadingStats ? '...' : stats.claimed_listings}
                    </p>
                    <span className="text-[10px] text-slate-light block mt-1">claimed by NGOs</span>
                </div>

                <div className="bg-white border border-gray-100 p-5 rounded-2xl shadow-xs">
                    <span className="text-slate text-xs font-semibold uppercase block tracking-wider">Completion Rate</span>
                    <p className="text-3xl font-heading font-black text-success mt-1">
                        {loadingStats ? '...' : `${stats.completion_rate}%`}
                    </p>
                    <span className="text-[10px] text-slate-light block mt-1">claimed-to-delivery conversions</span>
                </div>
            </div>

            <div className="grid md:grid-cols-3 gap-8">

                {/* Post new food item form */}
                <section className="bg-white border border-gray-100 shadow-sm p-6 rounded-2xl flex flex-col gap-5 h-auto inline-block self-start">
                    <div className="border-b pb-3 border-gray-50 flex items-center gap-2">
                        <ClipboardList className="w-5 h-5 text-primary" />
                        <h3 className="font-heading font-bold text-lg text-charcoal">Post New Listing</h3>
                    </div>

                    {actionErr && (
                        <div className="p-3 bg-red-50 text-danger rounded-lg border border-red-100 text-xs font-semibold">
                            {actionErr}
                        </div>
                    )}
                    {actionSuccess && (
                        <div className="p-3 bg-teal-50 text-success rounded-lg border border-teal-100 text-xs font-semibold">
                            {actionSuccess}
                        </div>
                    )}

                    <form onSubmit={handlePostListing} className="flex flex-col gap-4">

                        <div className="flex flex-col gap-1">
                            <label htmlFor="foodType" className="text-xs font-bold text-slate uppercase tracking-wider">Food Category</label>
                            <select
                                id="foodType"
                                value={foodType}
                                onChange={(e) => setFoodType(e.target.value)}
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm focus:outline-none"
                            >
                                <option value="cooked">Cooked/Prepared Meals (Rice/Curry/Hot)</option>
                                <option value="baked">Baked Goods (Bread/Pastries)</option>
                                <option value="dairy">Dairy & Refrigerated Items</option>
                                <option value="packaged">Canned/Packaged/Dry Items</option>
                            </select>
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-xs font-bold text-slate uppercase tracking-wider">Rescued Quantity</label>
                            <div className="flex gap-2">
                                <input
                                    type="number"
                                    step="0.1"
                                    value={quantity}
                                    onChange={(e) => setQuantity(e.target.value)}
                                    placeholder="e.g. 5.5"
                                    className="flex-1 px-3 py-2 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm focus:outline-none"
                                    required
                                />
                                <select
                                    value={quantityUnit}
                                    onChange={(e) => setQuantityUnit(e.target.value)}
                                    className="px-3 py-2 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm focus:outline-none"
                                >
                                    <option value="kg">kg</option>
                                    <option value="meals">meals</option>
                                    <option value="pieces">pieces</option>
                                    <option value="boxes">boxes</option>
                                </select>
                            </div>
                            <span className="text-[10px] text-slate-light leading-relaxed">
                                Expiry predicted window matches category configuration presets.
                            </span>
                        </div>

                        <div className="flex flex-col gap-1">
                            <label htmlFor="description" className="text-xs font-bold text-slate uppercase tracking-wider">Item Details / Notes</label>
                            <textarea
                                id="description"
                                rows="3"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Include allergens, storage suggestions, item content details..."
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm focus:outline-none"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-3 bg-primary hover:bg-primary-light text-white font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5 focus:outline-none"
                        >
                            {submitting ? (
                                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                            ) : (
                                <>
                                    <Plus className="w-4 h-4" />
                                    Post Listing
                                </>
                            )}
                        </button>
                    </form>
                </section>

                {/* Listings & Claims tables */}
                <div className="md:col-span-2 flex flex-col gap-6">

                    {/* Active Listings Grid */}
                    <section className="bg-white border border-gray-100 shadow-sm p-6 rounded-2xl flex flex-col gap-4">
                        <div className="border-b pb-3 border-gray-50 flex items-center justify-between">
                            <h3 className="font-heading font-bold text-lg text-charcoal">My Active Postings</h3>
                            <span className="text-[10px] bg-gray-100 text-charcoal font-semibold px-2 py-0.5 rounded-full">
                                {myListings.filter(l => l.status === 'available' || l.status === 'claimed').length} postings
                            </span>
                        </div>

                        {loadingListings ? (
                            <div className="space-y-3">
                                <div className="h-16 skeleton rounded-xl" />
                                <div className="h-16 skeleton rounded-xl" />
                            </div>
                        ) : myListings.length === 0 ? (
                            <div className="text-center py-8 text-slate text-sm">
                                No food postings currently. Post your surplus using the form.
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3.5 max-h-[350px] overflow-y-auto pr-1">
                                {myListings.map((listing) => (
                                    <div
                                        key={listing.id}
                                        className="border border-gray-100 p-4 rounded-xl hover:shadow-xs transition-shadow flex justify-between items-center bg-gray-55/30"
                                    >
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-heading font-bold text-sm text-charcoal capitalize">
                                                    {listing.food_type} Food
                                                </span>
                                                <span className="text-xs bg-gray-50 text-slate px-2 py-0.5 rounded-md font-medium border border-gray-100">
                                                    {listing.quantity} {listing.quantity_unit}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate line-clamp-1 max-w-[280px]">{listing.description || 'No description provided.'}</p>
                                        </div>

                                        <div className="flex flex-col items-end gap-1.5">
                                            <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-md ${listing.status === 'available' ? 'bg-green-50 text-primary border border-green-100' : 'bg-blue-50 text-blue-500 border border-blue-100'}`}>
                                                {listing.status}
                                            </span>
                                            {listing.status === 'available' && (
                                                <ExpiryTimer expiryString={listing.predicted_expiry_at} />
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Active Claim Requests */}
                    <section className="bg-white border border-gray-100 shadow-sm p-6 rounded-2xl flex flex-col gap-4">
                        <div className="border-b pb-3 border-gray-50 flex items-center justify-between">
                            <h3 className="font-heading font-bold text-lg text-charcoal">Recipients Pickup Feed</h3>
                            <span className="text-[10px] bg-gray-100 text-charcoal font-semibold px-2 py-0.5 rounded-full font-medium">
                                {myClaims.filter(c => c.status !== 'completed' && c.status !== 'cancelled').length} scheduled
                            </span>
                        </div>

                        {myClaims.filter(c => c.status !== 'completed' && c.status !== 'cancelled').length === 0 ? (
                            <div className="text-center py-8 text-slate text-sm">
                                No active claims awaiting pickup coordinates.
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3.5 max-h-[300px] overflow-y-auto pr-1">
                                {myClaims
                                    .filter(c => c.status !== 'completed' && c.status !== 'cancelled')
                                    .map((claim) => (
                                        <div
                                            key={claim.id}
                                            className="border border-amber-100/50 bg-amber-50/15 p-4 rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4 transition-all"
                                        >
                                            <div className="flex flex-col gap-1.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-heading font-bold text-sm text-charcoal">
                                                        Rescued: {claim.food_type}
                                                    </span>
                                                    <span className="text-xs bg-white text-slate px-1.5 py-0.5 rounded-md font-medium border border-gray-100">
                                                        {claim.quantity} {claim.quantity_unit}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-charcoal">
                                                    Claimed by: <span className="font-semibold">{claim.recipient_name}</span>
                                                </p>
                                                <div className="flex items-center gap-1 text-[11px] text-slate-dark">
                                                    <Clock className="w-3.5 h-3.5 text-secondary" />
                                                    <span>Pickup: {new Date(claim.scheduled_pickup_time).toLocaleString()}</span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {claim.status === 'pending' && (
                                                    <button
                                                        onClick={() => handleUpdateClaimStatus(claim.id, 'confirmed')}
                                                        disabled={updatingClaim !== null}
                                                        className="px-3 py-1.5 bg-secondary hover:bg-secondary-light text-white text-xs font-semibold rounded-lg shadow-sm transition-colors focus:outline-none"
                                                    >
                                                        Confirm Pickup Slot
                                                    </button>
                                                )}
                                                {(claim.status === 'confirmed' || claim.status === 'pending') && (
                                                    <button
                                                        onClick={() => handleUpdateClaimStatus(claim.id, 'completed')}
                                                        disabled={updatingClaim !== null}
                                                        className="px-3 py-1.5 bg-primary hover:bg-primary-light text-white text-xs font-semibold rounded-lg shadow-sm transition-colors flex items-center gap-1 focus:outline-none"
                                                    >
                                                        <Check className="w-3.5 h-3.5" />
                                                        Picked Up
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleUpdateClaimStatus(claim.id, 'cancelled')}
                                                    disabled={updatingClaim !== null}
                                                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-danger text-xs font-semibold rounded-lg transition-colors focus:outline-none"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </section>

                    {/* Past History */}
                    <section className="bg-white border border-gray-100 shadow-sm p-6 rounded-2xl flex flex-col gap-4">
                        <h3 className="font-heading font-bold text-lg text-charcoal border-b pb-3 border-gray-50">Rescued History Log</h3>

                        {myClaims.filter(c => c.status === 'completed' || c.status === 'cancelled').length === 0 ? (
                            <div className="text-center py-6 text-slate text-sm">
                                No past completions logged yet.
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
                                {myClaims
                                    .filter(c => c.status === 'completed' || c.status === 'cancelled')
                                    .map((claim) => (
                                        <div
                                            key={claim.id}
                                            className="p-3 bg-gray-50 border border-gray-100 rounded-lg flex justify-between items-center text-xs"
                                        >
                                            <div className="flex flex-col gap-0.5">
                                                <span className="font-semibold text-charcoal">{claim.food_type} ({claim.quantity} {claim.quantity_unit})</span>
                                                <span className="text-slate-light text-[10px]">Claimed by {claim.recipient_name}</span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] text-slate-dark">
                                                    {new Date(claim.claimed_at).toLocaleDateString()}
                                                </span>
                                                <span className={`px-2 py-0.5 rounded-md font-bold text-[9px] uppercase ${claim.status === 'completed' ? 'bg-teal-50 text-success border border-teal-100' : 'bg-gray-100 text-slate border border-gray-200'}`}>
                                                    {claim.status === 'completed' ? 'Delivered ✓' : 'Cancelled ✗'}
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

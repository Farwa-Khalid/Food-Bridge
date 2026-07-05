import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Mail, Lock, Building, MapPin, Eye, EyeOff, Loader2, ArrowRight } from 'lucide-react';

export default function LoginSignup({ mode, setMode, onLoginSuccess }) {
    const isLogin = mode === 'login';

    // Form Fields
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('donor'); // 'donor', 'recipient'
    const [orgName, setOrgName] = useState('');
    const [address, setAddress] = useState('');
    const [coords, setCoords] = useState({ latitude: null, longitude: null });

    // States
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [geoLoading, setGeoLoading] = useState(false);
    const [errMsg, setErrMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Check for preset roles from landing CTAs
    useEffect(() => {
        const preset = localStorage.getItem('presetRole');
        if (preset && (preset === 'donor' || preset === 'recipient')) {
            setRole(preset);
            localStorage.removeItem('presetRole');
        }
    }, []);

    const detectLocation = () => {
        if (!navigator.geolocation) {
            setErrMsg('Geolocation is not supported by your browser.');
            return;
        }

        setGeoLoading(true);
        setErrMsg('');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setCoords({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                });
                setGeoLoading(false);
                setSuccessMsg('Coordinates detected successfully!');
                setTimeout(() => setSuccessMsg(''), 3000);
            },
            (err) => {
                console.error('Geo error:', err);
                // Set mock coords if GPS fails (e.g. standard coords for a city)
                setCoords({
                    latitude: 40.7128 + (Math.random() - 0.5) * 0.05,
                    longitude: -74.0060 + (Math.random() - 0.5) * 0.05
                });
                setGeoLoading(false);
                setSuccessMsg('Using default regional coordinates.');
                setTimeout(() => setSuccessMsg(''), 3000);
            },
            { timeout: 8000 }
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrMsg('');
        setSuccessMsg('');

        // Pre-validations
        if (!email || !password) {
            setErrMsg('Please fill out all required fields.');
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            setErrMsg('Please enter a valid email address.');
            return;
        }

        if (password.length < 6) {
            setErrMsg('Password must be at least 6 characters.');
            return;
        }

        if (!isLogin && !orgName) {
            setErrMsg('Organization name is required.');
            return;
        }

        setLoading(true);

        try {
            const endpoint = isLogin ? '/api/auth/login' : '/api/auth/signup';
            const body = isLogin
                ? { email, password }
                : {
                    email,
                    password,
                    role,
                    organization_name: orgName,
                    address,
                    // Fallback default coordinates if not detected
                    latitude: coords.latitude || (40.7128 + (Math.random() - 0.5) * 0.05),
                    longitude: coords.longitude || (-74.0060 + (Math.random() - 0.5) * 0.05)
                };

            const res = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Server request failed.');
            }

            setSuccessMsg(isLogin ? 'Login successful!' : 'Account registered successfully!');

            setTimeout(() => {
                onLoginSuccess(data.token, data.user);
            }, 400);

        } catch (err) {
            setErrMsg(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white border border-gray-100 shadow-xl rounded-2xl p-8 w-full max-w-md transition-all duration-300">

            {/* Form Title & Selector */}
            <div className="text-center mb-8 flex flex-col gap-2">
                <h2 className="font-heading font-bold text-2xl text-charcoal">
                    {isLogin ? 'Welcome Back' : 'Join the Network'}
                </h2>
                <p className="text-sm text-slate">
                    {isLogin ? "Rescuing meals for our neighbors in need." : "Start rescue coordination in under 60 seconds."}
                </p>
            </div>

            {/* Alert Messages */}
            {errMsg && (
                <div className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-100 text-danger text-xs font-semibold leading-relaxed">
                    {errMsg}
                </div>
            )}
            {successMsg && (
                <div className="mb-5 p-3 rounded-lg bg-teal-50 border border-teal-100 text-success text-xs font-semibold leading-relaxed">
                    {successMsg}
                </div>
            )}

            {/* Actual Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">

                {/* Role Toggle (Signup only) */}
                {!isLogin && (
                    <div className="flex flex-col gap-2">
                        <label className="text-xs font-bold text-slate uppercase tracking-wider">Account Role</label>
                        <div className="grid grid-cols-2 gap-2 p-1 bg-gray-50 border rounded-xl">
                            <button
                                type="button"
                                onClick={() => setRole('donor')}
                                className={`py-2 rounded-lg text-xs font-semibold transition-all ${role === 'donor' ? 'bg-white text-primary shadow-xs' : 'text-slate hover:text-charcoal'}`}
                            >
                                Food Donor
                            </button>
                            <button
                                type="button"
                                onClick={() => setRole('recipient')}
                                className={`py-2 rounded-lg text-xs font-semibold transition-all ${role === 'recipient' ? 'bg-white text-primary shadow-xs' : 'text-slate hover:text-charcoal'}`}
                            >
                                NGO / Shelter
                            </button>
                        </div>
                    </div>
                )}

                {/* Organization Name (Signup only) */}
                {!isLogin && (
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="orgName" className="text-xs font-bold text-slate uppercase tracking-wider">Organization Name</label>
                        <div className="relative">
                            <Building className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-light" />
                            <input
                                id="orgName"
                                type="text"
                                value={orgName}
                                onChange={(e) => setOrgName(e.target.value)}
                                placeholder={role === 'donor' ? 'e.g. Green Bakery' : 'e.g. Hope Shelter'}
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm transition-all focus:outline-none"
                                required
                            />
                        </div>
                    </div>
                )}

                {/* Email Address */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="email" className="text-xs font-bold text-slate uppercase tracking-wider">Email Address</label>
                    <div className="relative">
                        <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-light" />
                        <input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@organization.org"
                            className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm transition-all focus:outline-none"
                            required
                        />
                    </div>
                </div>

                {/* Password */}
                <div className="flex flex-col gap-1.5">
                    <label htmlFor="password" className="text-xs font-bold text-slate uppercase tracking-wider">Password</label>
                    <div className="relative">
                        <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-light" />
                        <input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full pl-10 pr-12 py-3 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm transition-all focus:outline-none"
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-3.5 text-slate-light hover:text-charcoal focus:outline-none"
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                </div>

                {/* Location (Signup only) */}
                {!isLogin && (
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="address" className="text-xs font-bold text-slate uppercase tracking-wider">Business Address</label>
                        <div className="relative">
                            <MapPin className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-light" />
                            <input
                                id="address"
                                type="text"
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                placeholder="123 Sustainability Way"
                                className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 focus:border-primary rounded-xl text-sm transition-all focus:outline-none"
                            />
                        </div>
                        {/* GPS Detection */}
                        <button
                            type="button"
                            onClick={detectLocation}
                            disabled={geoLoading}
                            className="mt-1 text-left text-xs font-semibold text-primary hover:text-primary-light flex items-center gap-1.5 self-start disabled:opacity-50 focus:outline-none"
                        >
                            {geoLoading ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    Acquiring GPS coords...
                                </>
                            ) : (
                                <>
                                    <MapPin className="w-3.5 h-3.5" />
                                    {coords.latitude ? 'GPS Coordinates Acquired ✓' : 'Detect Location (Enables Proximity Rescue)'}
                                </>
                            )}
                        </button>
                    </div>
                )}

                {/* Submit Action */}
                <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 mt-2 bg-primary hover:bg-primary-light text-white font-semibold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:bg-primary-light focus:outline-none"
                >
                    {loading ? (
                        <Loader2 className="w-4.5 h-4.5 animate-spin" />
                    ) : (
                        <>
                            <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
                            <ArrowRight className="w-4 h-4" />
                        </>
                    )}
                </button>

            </form>

            {/* Auth Toggle footer */}
            <div className="text-center mt-6 pt-6 border-t border-gray-50 text-xs">
                <span className="text-slate">
                    {isLogin ? "Don't have an account? " : "Already have an account? "}
                </span>
                <button
                    onClick={() => {
                        setErrMsg('');
                        setSuccessMsg('');
                        setMode(isLogin ? 'signup' : 'login');
                    }}
                    className="font-bold text-primary hover:text-primary-light focus:outline-none"
                >
                    {isLogin ? 'Sign Up' : 'Sign In'}
                </button>
            </div>

        </div>
    );
}

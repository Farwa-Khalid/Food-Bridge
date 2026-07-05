import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Utensils, Zap, CheckCircle2, ShieldCheck, HeartPulse } from 'lucide-react';

const CountUp = ({ to, duration = 1.5, suffix = '' }) => {
    const [count, setCount] = useState(0);

    useEffect(() => {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / (duration * 1000), 1);
            setCount(Math.floor(progress * to));
            if (progress < 1) {
                window.requestAnimationFrame(step);
            }
        };
        window.requestAnimationFrame(step);
    }, [to, duration]);

    return <span>{count.toLocaleString()}{suffix}</span>;
};

export default function LandingPage({ setCurrentView, publicStats }) {
    // Container stagger effects
    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 25 },
        show: { opacity: 1, y: 0, transition: { type: 'spring', damping: 20 } }
    };

    const steps = [
        {
            title: "1. Post Surplus Food",
            description: "Restaurants, bakeries, or cafeterias describe and list unsold food. Our prediction rules automatically determine shelf-life urgency.",
            icon: Utensils,
            color: "bg-green-100 text-primary"
        },
        {
            title: "2. Real-Time Claims",
            description: "Nearby NGOs and shelters browse available food sorted by urgency. They instantly claim listings and select a pickup schedule.",
            icon: Zap,
            color: "bg-amber-100 text-secondary"
        },
        {
            title: "3. Direct Pick Up",
            description: "Recipients pick up food. Both sides confirm the transfer, closing the loop. Edible food is eaten, not wasted.",
            icon: CheckCircle2,
            color: "bg-teal-100 text-success"
        }
    ];

    return (
        <div className="flex-1 flex flex-col">
            {/* Hero Section */}
            <section className="relative py-20 md:py-28 px-6 overflow-hidden bg-gradient-to-tr from-green-50/70 via-background to-amber-50/40">
                <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-12 items-center">

                    <motion.div
                        variants={containerVariants}
                        initial="hidden"
                        animate="show"
                        className="flex flex-col gap-6"
                    >
                        <motion.div
                            variants={itemVariants}
                            className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-100/60 border border-green-200/50 rounded-full text-primary text-xs font-semibold self-start"
                        >
                            <HeartPulse className="w-3.5 h-3.5" />
                            Empowering Community Food Rescues
                        </motion.div>

                        <motion.h2
                            variants={itemVariants}
                            className="font-heading font-bold text-4xl sm:text-5xl lg:text-6xl text-charcoal leading-[1.1] tracking-tight"
                        >
                            Rescue surplus food <br />
                            <span className="text-primary bg-clip-text">before it's too late.</span>
                        </motion.h2>

                        <motion.p
                            variants={itemVariants}
                            className="text-base sm:text-lg text-slate-dark leading-relaxed max-w-xl"
                        >
                            FoodBridge connects surplus food from local restaurants and bakeries to nearby shelters and NGOs, matching by predicted shelf-life shelf-life urgency.
                        </motion.p>

                        <motion.div
                            variants={itemVariants}
                            className="flex flex-wrap gap-4 mt-2"
                        >
                            <button
                                onClick={() => {
                                    localStorage.setItem('presetRole', 'donor');
                                    setCurrentView('signup');
                                }}
                                className="group flex items-center gap-2 px-6 py-3.5 bg-primary hover:bg-primary-light text-white font-semibold rounded-xl shadow-md hover:shadow-lg transition-all focus:outline-none"
                            >
                                I'm a Donor
                                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </button>

                            <button
                                onClick={() => {
                                    localStorage.setItem('presetRole', 'recipient');
                                    setCurrentView('signup');
                                }}
                                className="px-6 py-3.5 bg-white hover:bg-gray-50 border border-gray-200 text-charcoal font-semibold rounded-xl shadow-xs transition-all focus:outline-none"
                            >
                                I'm an NGO / Shelter
                            </button>
                        </motion.div>
                    </motion.div>

                    {/* Visual illustration / App mockup */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, x: 20 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        transition={{ type: 'spring', damping: 20, delay: 0.3 }}
                        className="relative flex justify-center items-center"
                    >
                        {/* Visual Blob Background */}
                        <div className="absolute w-72 h-72 md:w-96 md:h-96 rounded-full bg-green-200/40 blur-3xl z-0" />

                        {/* Mock Card Interface */}
                        <div className="bg-white border border-gray-100 shadow-2xl rounded-2xl p-6 w-full max-w-sm z-10 hover:scale-[1.02] transition-transform duration-300">
                            <div className="flex justify-between items-start mb-4">
                                <div className="px-2.5 py-1 rounded-md text-[10px] uppercase font-bold tracking-wider bg-rose-100 text-danger pulse-slow">
                                    ⚠️ Expiring in 1.5 hrs
                                </div>
                                <span className="text-xs text-slate-light font-semibold">Today 4:00 PM</span>
                            </div>
                            <div className="h-44 w-full bg-emerald-50 rounded-xl mb-4 flex items-center justify-center text-primary-light">
                                <Utensils className="w-16 h-16 stroke-[1.25]" />
                            </div>
                            <h3 className="font-heading font-bold text-lg text-charcoal mb-1">Assorted Lunch Packs</h3>
                            <p className="text-xs text-slate mb-3.5">Curries, rice trays, and wraps from corporate cafeteria lunch surplus.</p>

                            <div className="flex justify-between items-center border-t border-gray-50 pt-3">
                                <div>
                                    <span className="text-[10px] text-slate uppercase block font-semibold">Quantity</span>
                                    <span className="text-sm font-bold text-charcoal">12.5 kg Rescued</span>
                                </div>
                                <button
                                    onClick={() => setCurrentView('signup')}
                                    className="px-4 py-2 bg-primary text-white text-xs font-semibold rounded-lg shadow-sm hover:bg-primary-light transition-colors"
                                >
                                    Claim Food
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Dynamic Impact Counters */}
            <section className="bg-white border-y border-gray-100 py-12 px-6">
                <div className="max-w-4xl mx-auto flex flex-col sm:flex-row justify-around items-center gap-8 text-center">

                    <div className="flex flex-col gap-1">
                        <span className="text-slate text-xs uppercase tracking-wider font-bold">Food Saved</span>
                        <h3 className="font-heading font-bold text-4xl md:text-5xl text-primary">
                            <CountUp to={publicStats.total_kg_saved || 250} suffix=" kg" />
                        </h3>
                        <span className="text-xs text-slate-light">Pulled directly from rescued postings</span>
                    </div>

                    <div className="h-10 w-px bg-gray-200 hidden sm:block" />

                    <div className="flex flex-col gap-1">
                        <span className="text-slate text-xs uppercase tracking-wider font-bold">Meals Provided</span>
                        <h3 className="font-heading font-bold text-4xl md:text-5xl text-secondary">
                            <CountUp to={publicStats.total_meals_provided || 500} suffix=" meals" />
                        </h3>
                        <span className="text-xs text-slate-light">Based on standard 0.5 kg meal unit conversions</span>
                    </div>

                    <div className="h-10 w-px bg-gray-200 hidden sm:block" />

                    <div className="flex flex-col gap-1">
                        <span className="text-slate text-xs uppercase tracking-wider font-bold">Completed Rescues</span>
                        <h3 className="font-heading font-bold text-4xl md:text-5xl text-success">
                            <CountUp to={publicStats.completed_pickups || 45} />
                        </h3>
                        <span className="text-xs text-slate-light">Full loop coordination pickups</span>
                    </div>

                </div>
            </section>

            {/* How It Works Section */}
            <section className="py-20 px-6 max-w-6xl mx-auto">
                <div className="text-center max-w-2xl mx-auto mb-16 flex flex-col gap-3">
                    <h2 className="font-heading font-bold text-3xl text-charcoal">Rescuing food is a three step match</h2>
                    <p className="text-slate leading-relaxed">
                        We track food lifespan so non-profits receive items at peak container safety. Here is how simple the Rescue network operates:
                    </p>
                </div>

                <div className="grid md:grid-cols-3 gap-8">
                    {steps.map((step, idx) => {
                        const Icon = step.icon;
                        return (
                            <motion.div
                                key={idx}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, margin: "-100px" }}
                                transition={{ duration: 0.4, delay: idx * 0.15 }}
                                className="bg-white border border-gray-100 hover:border-green-100 shadow-sm hover:shadow-md p-6 rounded-2xl flex flex-col gap-4 transition-all duration-300 group"
                            >
                                <div className={`w-12 h-12 rounded-xl ${step.color} flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform`}>
                                    <Icon className="w-6 h-6 stroke-[1.75]" />
                                </div>
                                <h3 className="font-heading font-bold text-lg text-charcoal">{step.title}</h3>
                                <p className="text-slate-dark text-sm leading-relaxed">{step.description}</p>
                            </motion.div>
                        );
                    })}
                </div>
            </section>

            {/* Banner / Trust Section */}
            <section className="bg-primary/5 border-t border-primary/10 py-16 px-6 text-center">
                <div className="max-w-2xl mx-auto flex flex-col gap-6 items-center">
                    <ShieldCheck className="w-12 h-12 text-primary stroke-[1.25]" />
                    <h2 className="font-heading font-bold text-2xl text-charcoal leading-snug">
                        Security. Quality. Urgency tracking.
                    </h2>
                    <p className="text-slate text-sm leading-relaxed max-w-lg">
                        We enforce strict role signups and automatic expiry indicators so donors and recipients coordinate transactions without health risks.
                    </p>
                    <button
                        onClick={() => setCurrentView('signup')}
                        className="mt-2 px-6 py-3 bg-primary hover:bg-primary-light text-white font-semibold text-sm rounded-xl transition-all shadow-md focus:outline-none"
                    >
                        Create Your Free Account Now
                    </button>
                </div>
            </section>

        </div>
    );
}

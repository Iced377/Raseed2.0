"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, TrendingUp, Receipt, Settings2, BarChart3 } from "lucide-react";

const navItems = [
    { href: "/", label: "Dashboard", icon: Home },
    { href: "/analyze", label: "Analyze", icon: BarChart3 },
    { href: "/forecast", label: "Forecast", icon: TrendingUp },
    { href: "/tax", label: "Tax", icon: Receipt },
    { href: "/settings", label: "Settings", icon: Settings2 },
];

export function BottomNav() {
    const pathname = usePathname();

    return (
        <nav
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 group/nav transition-all duration-300 hover:scale-105 hover:bottom-7"
            style={{
                background: 'linear-gradient(135deg, rgba(200, 200, 210, 0.15) 0%, rgba(160, 160, 180, 0.1) 100%)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                borderRadius: '9999px',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                boxShadow: '0 12px 40px rgba(0, 0, 0, 0.4), 0 4px 12px rgba(255, 255, 255, 0.05) inset',
                padding: '12px 24px',
            }}
        >
            <div className="flex items-center gap-3">
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    const Icon = item.icon;

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`
                                flex items-center gap-2 px-5 py-2.5 rounded-full transition-all duration-200
                                transform hover:scale-110 hover:-translate-y-0.5
                                ${isActive
                                    ? 'bg-emerald-500/30 text-emerald-300 shadow-lg shadow-emerald-500/20'
                                    : 'text-zinc-300 hover:text-white hover:bg-white/15 hover:shadow-lg hover:shadow-white/10'
                                }
                            `}
                        >
                            <Icon className="w-5 h-5" />
                            <span className="text-sm font-medium">{item.label}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}

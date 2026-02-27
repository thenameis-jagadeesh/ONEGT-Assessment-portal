'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Shield, BookOpen, GraduationCap, ArrowRight, Sparkles } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import GuhaTekLogo from '@/components/GuhaTekLogo';

const ROLES = [
    {
        key: 'admin',
        label: 'Admin',
        description: 'Manage assessments, users, and view analytics',
        icon: Shield,
        color: 'from-violet-500 to-purple-600',
        hoverBorder: 'hover:border-violet-400 dark:hover:border-violet-500',
        iconBg: 'bg-violet-100 dark:bg-violet-900/40',
        iconColor: 'text-violet-600 dark:text-violet-400',
        redirect: '/admin',
        user: {
            id: 'admin-001',
            name: 'System Admin',
            email: 'admin@assessmentportal.com',
            role: 'admin',
        },
    },
    {
        key: 'examiner',
        label: 'Examiner',
        description: 'Create assessments and review candidate results',
        icon: BookOpen,
        color: 'from-blue-500 to-cyan-500',
        hoverBorder: 'hover:border-blue-400 dark:hover:border-blue-500',
        iconBg: 'bg-blue-100 dark:bg-blue-900/40',
        iconColor: 'text-blue-600 dark:text-blue-400',
        redirect: '/examiner/dashboard',
        user: {
            id: 'examiner-001',
            name: 'Default Examiner',
            email: 'examiner@assessmentportal.com',
            role: 'examiner',
        },
    },
    {
        key: 'candidate',
        label: 'Candidate',
        description: 'Take assigned assessments and view your results',
        icon: GraduationCap,
        color: 'from-emerald-500 to-teal-500',
        hoverBorder: 'hover:border-emerald-400 dark:hover:border-emerald-500',
        iconBg: 'bg-emerald-100 dark:bg-emerald-900/40',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        redirect: '/candidate/dashboard',
        user: {
            id: 'candidate-001',
            name: 'Default Candidate',
            email: 'candidate@assessmentportal.com',
            role: 'candidate',
        },
    },
];

export default function RoleSelectionPage() {
    const router = useRouter();
    const [loadingRole, setLoadingRole] = useState<string | null>(null);

    const handleRoleSelect = (role: (typeof ROLES)[number]) => {
        setLoadingRole(role.key);
        localStorage.setItem('user', JSON.stringify(role.user));
        router.push(role.redirect);
    };

    return (
        <div className="min-h-screen relative overflow-hidden flex flex-col items-center justify-center p-6">
            <div className="absolute top-6 right-6 z-50">
                <ThemeToggle />
            </div>

            {/* Background Pattern */}
            <div className="absolute inset-0 pattern-grid opacity-5 pointer-events-none" />

            {/* Ambient glow */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-indigo-400/10 dark:bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 w-full max-w-2xl">
                {/* Logo & Header */}
                <div className="text-center mb-10 flex flex-col items-center">
                    <GuhaTekLogo />
                    <h1 className="text-2xl md:text-3xl font-brand font-extralight text-[#1e293b] dark:text-white mb-2 tracking-tight">
                        VinavalAI
                    </h1>
                    <p className="text-[#64748b] dark:text-gray-400 text-sm">
                        Assessment Portal
                    </p>
                    <div className="flex items-center justify-center gap-2 mt-4">
                        <Sparkles size={16} className="text-indigo-500" />
                        <p className="text-[#64748b] dark:text-gray-400 text-sm font-medium">
                            Select your role to continue
                        </p>
                    </div>
                </div>

                {/* Role Cards */}
                <div className="grid gap-4">
                    {ROLES.map((role) => {
                        const Icon = role.icon;
                        const isLoading = loadingRole === role.key;

                        return (
                            <button
                                key={role.key}
                                onClick={() => handleRoleSelect(role)}
                                disabled={loadingRole !== null}
                                className={`group w-full bg-white dark:bg-gray-900 rounded-2xl shadow-lg shadow-gray-200/50 dark:shadow-none border-2 border-transparent ${role.hoverBorder} p-6 transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed dark:border-gray-800`}
                            >
                                <div className="flex items-center gap-5">
                                    <div className={`w-14 h-14 ${role.iconBg} rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110`}>
                                        <Icon size={28} className={role.iconColor} />
                                    </div>
                                    <div className="flex-1 text-left">
                                        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-0.5">
                                            {role.label}
                                        </h2>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                            {role.description}
                                        </p>
                                    </div>
                                    <div className={`w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center transition-all group-hover:bg-gradient-to-r ${role.color} group-hover:text-white`}>
                                        {isLoading ? (
                                            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                                        ) : (
                                            <ArrowRight size={20} className="text-gray-400 group-hover:text-white transition-colors" />
                                        )}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Footer */}
                <p className="text-center text-[#94a3b8] dark:text-gray-600 text-xs mt-10 leading-relaxed max-w-[340px] mx-auto">
                    Assessment Portal • VinavalAI
                </p>
            </div>
        </div>
    );
}

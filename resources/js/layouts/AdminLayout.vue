<script setup lang="ts">
// The look of the panel it replaces (Filament with the Matchly theme).
import AppLogoIcon from '@/components/AppLogoIcon.vue';
import { getAppName } from '@/lib/brand';
import { Link, usePage } from '@inertiajs/vue3';
import {
    ArrowLeft,
    Briefcase,
    Building2,
    Gauge,
    ChartColumn,
    LayoutDashboard,
    PanelLeft,
    RadioTower,
    Users,
} from '@lucide/vue';
import { computed, ref } from 'vue';

const page = usePage();
const app = getAppName();
const items = [
    { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { label: 'Jobs', href: '/admin/jobs', icon: Briefcase },
    { label: 'Job sources', href: '/admin/sources', icon: RadioTower },
    { label: 'ATS companies', href: '/admin/companies', icon: Building2 },
    { label: 'Users', href: '/admin/users', icon: Users },
    { label: 'Ingestion runs', href: '/admin/runs', icon: ChartColumn },
    { label: 'Web vitals', href: '/admin/vitals', icon: Gauge },
];
const current = computed(() => page.url.split('?')[0]);
const flagged = computed(() => Number(page.props.flagged ?? 0));
const collapsed = ref(false);
</script>

<template>
    <div class="admin min-h-screen md:flex">
        <aside
            class="admin-bar shrink-0 border-b md:sticky md:top-0 md:h-screen md:border-r md:border-b-0"
            :class="collapsed ? 'md:w-20' : 'md:w-64'"
        >
            <Link
                href="/admin"
                class="flex h-16 items-center gap-2.5 px-5 text-[0.95rem] font-semibold tracking-tight"
            >
                <span
                    class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#292D32] text-[#F47761]"
                    ><AppLogoIcon class="size-6"
                /></span>
                <span :class="{ 'md:sr-only': collapsed }"
                    >{{ app }}
                    <span class="font-normal opacity-60">Admin</span></span
                >
            </Link>
            <nav
                class="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col"
                aria-label="Admin sections"
            >
                <Link
                    v-for="item in items"
                    :key="item.href"
                    :href="item.href"
                    class="admin-item flex shrink-0 items-center gap-3 px-3 py-2 text-sm"
                    :class="{ active: current === item.href }"
                    :aria-current="current === item.href ? 'page' : undefined"
                    :title="item.label"
                >
                    <component
                        :is="item.icon"
                        class="size-5 shrink-0 opacity-70"
                        aria-hidden="true"
                    />
                    <span :class="{ 'md:sr-only': collapsed }">{{
                        item.label
                    }}</span>
                    <span
                        v-if="item.href === '/admin/jobs' && flagged"
                        class="ml-auto rounded-full bg-destructive px-2 text-xs font-semibold text-white"
                        ><span class="sr-only">held for review: </span
                        >{{ flagged }}</span
                    >
                </Link>
            </nav>
        </aside>

        <div class="min-w-0 flex-1">
            <header
                class="admin-bar sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b px-4"
            >
                <button
                    type="button"
                    class="hidden rounded-lg p-2 hover:bg-accent md:block"
                    :aria-expanded="!collapsed"
                    aria-label="Toggle sidebar"
                    @click="collapsed = !collapsed"
                >
                    <PanelLeft class="size-5" aria-hidden="true" />
                </button>
                <Link
                    href="/jobs"
                    class="ml-auto flex items-center gap-2 text-sm font-medium"
                >
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to {{ app }}
                </Link>
            </header>
            <main class="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
                <slot />
            </main>
        </div>
    </div>
</template>

<style>
.admin {
    --brand-bg: #f4f6f4;
    --brand-surface: #fff;
    --brand-border: rgb(36 51 45 / 9%);
    --brand-shadow:
        0 8px 24px -14px rgb(36 51 45 / 18%), 0 2px 6px rgb(36 51 45 / 4%);
    --primary: #f47761;
    --primary-foreground: #292d32;
    --ring: #f47761;
    background:
        radial-gradient(
            850px 430px at 100% -12%,
            rgb(244 119 97 / 8%),
            transparent 62%
        ),
        var(--brand-bg);
}
.dark .admin {
    --brand-bg: #111a17;
    --brand-surface: rgb(31 45 38 / 78%);
    --brand-border: rgb(220 237 226 / 12%);
    --brand-shadow:
        inset 1px 1px 0 rgb(255 255 255 / 5%),
        0 14px 30px -16px rgb(0 0 0 / 65%);
}
.admin-bar {
    background: color-mix(in srgb, var(--brand-surface) 90%, transparent);
    border-color: var(--brand-border);
    backdrop-filter: blur(14px);
}
.admin-item {
    position: relative;
    border-radius: 10px;
    transition: background-color 0.2s;
}
.admin-item:hover {
    background: rgb(244 119 97 / 7%);
}
.admin-item.active {
    background: linear-gradient(
        90deg,
        rgb(244 119 97 / 16%),
        rgb(244 119 97 / 4%)
    );
    font-weight: 650;
}
.admin-item.active::before {
    position: absolute;
    inset: 20% auto 20% 0;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: linear-gradient(180deg, #f47761, #f3a18f);
    content: '';
}
.admin-card {
    border: 1px solid var(--brand-border);
    border-radius: 14px;
    background: var(--brand-surface);
    box-shadow: var(--brand-shadow);
}
.admin th {
    background: color-mix(in srgb, var(--brand-bg) 72%, var(--brand-surface));
    font-size: 0.7rem;
    font-weight: 650;
    letter-spacing: 0.055em;
    text-transform: uppercase;
}
.admin tbody tr:hover {
    background: rgb(244 119 97 / 5%);
}
@media (prefers-reduced-motion: reduce) {
    .admin-item {
        transition: none;
    }
}
@media (prefers-reduced-transparency: reduce) {
    .admin-bar {
        backdrop-filter: none;
    }
}
</style>

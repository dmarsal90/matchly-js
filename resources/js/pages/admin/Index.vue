<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import Pagination from '@/components/Pagination.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Head, router, useForm } from '@inertiajs/vue3';
import { reactive } from 'vue';

type Action = {
    label: string;
    method: 'post' | 'delete';
    url: string;
    confirm?: boolean;
};

const props = defineProps<{
    section: string;
    columns: string[];
    rows: {
        data: {
            id: number;
            link?: string;
            cells: (string | number | null)[];
            actions: Action[];
        }[];
        meta: { current_page: number; last_page: number; total: number };
    };
    stats: { label: string; value: string | number; hint?: string }[];
    filters: { q: string; status?: string } | null;
    platforms: string[] | null;
}>();

// The panel is in English only, as the one it replaces.
const sections: Record<string, string> = {
    overview: 'Dashboard',
    jobs: 'Jobs',
    sources: 'Job sources',
    companies: 'ATS companies',
    runs: 'Ingestion runs',
    users: 'Users',
};
// State words are shown as coloured pills.
const tones: Record<string, string> = {
    yes: 'text-success',
    open: 'text-success',
    succeeded: 'text-success',
    flagged: 'text-destructive',
    failed: 'text-destructive',
    partial: 'text-warning',
    running: 'text-info',
    no: 'text-muted-foreground',
    closed: 'text-muted-foreground',
};
const path = (section: string) =>
    section === 'overview' ? '/admin' : `/admin/${section}`;

const search = reactive({
    q: props.filters?.q ?? '',
    status: props.filters?.status ?? '',
});
const company = useForm({
    platform: 'greenhouse',
    identifier: '',
    name: '',
    website_url: '',
});

function visit(page: number): void {
    router.get(path(props.section), {
        ...(props.filters ? search : {}),
        ...(page > 1 ? { page } : {}),
    });
}

function run(action: Action, name: string): void {
    if (action.confirm && !window.confirm(`${action.label}: ${name}?`)) return;
    router.visit(action.url, { method: action.method, preserveScroll: true });
}

function addCompany(): void {
    company.post('/admin/companies', {
        preserveScroll: true,
        onSuccess: () => company.reset(),
    });
}
</script>

<template>
    <Head :title="`Admin: ${sections[section]}`" />

    <h1 class="text-2xl font-bold tracking-tight">{{ sections[section] }}</h1>

        <dl v-if="stats.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div v-for="stat in stats" :key="stat.label" class="admin-card p-5">
                <dt class="text-sm text-muted-foreground">{{ stat.label }}</dt>
                <dd class="text-3xl font-bold tracking-tight tabular-nums">{{ stat.value }}</dd>
                <dd v-if="stat.hint" class="text-sm text-muted-foreground">
                    {{ stat.hint }}
                </dd>
            </div>
        </dl>

        <form
            v-if="filters"
            class="flex flex-wrap items-end gap-2"
            role="search"
            @submit.prevent="visit(1)"
        >
            <Input v-model="search.q" aria-label="Search" placeholder="Search" class="max-w-xs" />
            <NativeSelect v-if="section === 'jobs'" v-model="search.status" aria-label="Status">
                <option value="">All statuses</option>
                <option value="open">open</option>
                <option value="flagged">flagged</option>
                <option value="closed">closed</option>
            </NativeSelect>
            <Button type="submit">Search</Button>
        </form>

        <form
            v-if="platforms"
            class="admin-card grid items-start gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5"
            @submit.prevent="addCompany"
        >
            <div class="grid gap-1.5">
                <Label for="platform">Platform</Label>
                <NativeSelect id="platform" v-model="company.platform">
                    <option v-for="item in platforms" :key="item" :value="item">{{ item }}</option>
                </NativeSelect>
                <InputError :message="company.errors.platform" />
            </div>
            <div class="grid gap-1.5">
                <Label for="identifier">Identifier</Label>
                <Input id="identifier" v-model="company.identifier" required />
                <InputError :message="company.errors.identifier" />
            </div>
            <div class="grid gap-1.5">
                <Label for="company-name">Name</Label>
                <Input id="company-name" v-model="company.name" required />
                <InputError :message="company.errors.name" />
            </div>
            <div class="grid gap-1.5">
                <Label for="website">Website</Label>
                <Input id="website" v-model="company.website_url" type="url" />
                <InputError :message="company.errors.website_url" />
            </div>
            <Button type="submit" class="self-end" :disabled="company.processing">Save company</Button>
        </form>

        <div v-if="columns.length" class="admin-card relative overflow-x-auto">
            <table class="w-full text-left text-sm">
                <thead class="border-b">
                    <tr>
                        <th v-for="column in columns" :key="column" scope="col" class="px-3 py-2 font-medium">
                            {{ column }}
                        </th>
                        <th scope="col" class="px-3 py-2"><span class="sr-only">Actions</span></th>
                    </tr>
                </thead>
                <tbody class="divide-y">
                    <tr v-for="row in rows.data" :key="row.id" class="align-top">
                        <td v-for="(cell, i) in row.cells" :key="i" class="max-w-xs px-3 py-2 break-words">
                            <a v-if="i === 0 && row.link" :href="row.link" class="underline underline-offset-2">{{ cell }}</a>
                            <span
                                v-else-if="tones[String(cell)]"
                                class="rounded-full border border-current px-2 py-0.5 text-xs font-semibold"
                                :class="tones[String(cell)]"
                                >{{ cell }}</span
                            >
                            <template v-else>{{ cell ?? '—' }}</template>
                        </td>
                        <td class="px-3 py-2">
                            <div class="flex justify-end gap-2">
                                <Button
                                    v-for="action in row.actions"
                                    :key="action.label"
                                    size="sm"
                                    variant="outline"
                                    @click="run(action, String(row.cells[0]))"
                                    >{{ action.label }}</Button
                                >
                            </div>
                        </td>
                    </tr>
                    <tr v-if="!rows.data.length">
                        <td :colspan="columns.length + 1" class="px-3 py-6 text-center text-muted-foreground">
                            Nothing here.
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>

        <Pagination
            :current-page="rows.meta.current_page"
            :last-page="rows.meta.last_page"
            @page="visit"
        />
</template>

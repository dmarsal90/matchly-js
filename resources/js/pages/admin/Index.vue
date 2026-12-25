<script setup lang="ts">
import InputError from '@/components/InputError.vue';
import Pagination from '@/components/Pagination.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Head, router, useForm } from '@inertiajs/vue3';
import { nextTick, reactive, ref } from 'vue';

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
            edit?: {
                platform: string;
                identifier: string;
                name: string;
                website_url: string;
            };
        }[];
        meta: { current_page: number; last_page: number; total: number };
    };
    stats: { label: string; value: string | number; hint?: string }[];
    filters: {
        q: string | null;
        selects: {
            name: string;
            label: string;
            value: string;
            options: { value: string; label: string }[];
        }[];
    } | null;
    sort: { columns: Record<string, string>; value: string } | null;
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
    vitals: 'Web vitals',
};
// State words are shown as coloured pills.
const tones: Record<string, string> = {
    yes: 'text-success',
    good: 'text-success',
    'needs work': 'text-warning',
    poor: 'text-destructive',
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

const search = reactive<Record<string, string>>({
    q: props.filters?.q ?? '',
    ...Object.fromEntries(
        (props.filters?.selects ?? []).map((s) => [s.name, s.value]),
    ),
});
const company = useForm({
    platform: 'greenhouse',
    identifier: '',
    name: '',
    website_url: '',
});
// The row being edited, or null while the form adds a new company.
const editing = ref<number | null>(null);

function visit(page: number, sort = props.sort?.value): void {
    router.get(path(props.section), {
        ...Object.fromEntries(Object.entries(search).filter(([, v]) => v)),
        ...(sort ? { sort } : {}),
        ...(page > 1 ? { page } : {}),
    });
}

function sortBy(key: string): void {
    visit(1, props.sort?.value === key ? `-${key}` : key);
}

function ariaSort(column: string): 'ascending' | 'descending' | undefined {
    const key = props.sort?.columns[column];
    if (!key) return undefined;
    if (props.sort!.value === key) return 'ascending';
    if (props.sort!.value === `-${key}`) return 'descending';
    return undefined;
}

function run(action: Action, name: string): void {
    if (action.confirm && !window.confirm(`${action.label}: ${name}?`)) return;
    // The row being edited may be the one that goes.
    if (action.method === 'delete') cancelEdit();
    router.visit(action.url, { method: action.method, preserveScroll: true });
}

async function edit(row: (typeof props.rows.data)[number]): Promise<void> {
    Object.assign(company, row.edit);
    company.clearErrors();
    editing.value = row.id;
    await nextTick();
    document.getElementById('identifier')?.focus();
}

function cancelEdit(): void {
    editing.value = null;
    company.reset();
    company.clearErrors();
}

function saveCompany(): void {
    company.post(
        editing.value === null
            ? '/admin/companies'
            : `/admin/companies/${editing.value}`,
        { preserveScroll: true, onSuccess: cancelEdit },
    );
}
</script>

<template>
    <Head :title="`Admin: ${sections[section]}`" />

    <h1 class="text-2xl font-bold tracking-tight">{{ sections[section] }}</h1>

    <dl v-if="stats.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div v-for="stat in stats" :key="stat.label" class="admin-card p-5">
            <dt class="text-sm text-muted-foreground">{{ stat.label }}</dt>
            <dd class="text-3xl font-bold tracking-tight tabular-nums">
                {{ stat.value }}
            </dd>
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
        <Input
            v-if="filters.q !== null"
            v-model="search.q"
            aria-label="Search"
            placeholder="Search"
            class="w-full sm:w-64"
        />
        <NativeSelect
            v-for="select in filters.selects"
            :key="select.name"
            v-model="search[select.name]"
                class="w-full max-w-full sm:w-auto"
            :aria-label="select.label"
        >
            <option value="">{{ select.label }}: all</option>
            <option
                v-for="option in select.options"
                :key="option.value"
                :value="option.value"
            >
                {{ option.label }}
            </option>
        </NativeSelect>
        <Button type="submit">Filter</Button>
    </form>

    <form
        v-if="platforms"
        class="admin-card grid items-start gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5"
        @submit.prevent="saveCompany"
    >
        <div class="grid gap-1.5">
            <Label for="platform">Platform</Label>
            <NativeSelect id="platform" v-model="company.platform">
                <option v-for="item in platforms" :key="item" :value="item">
                    {{ item }}
                </option>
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
        <div class="flex gap-2 self-end">
            <Button type="submit" :disabled="company.processing">{{
                editing === null ? 'Add company' : 'Save changes'
            }}</Button>
            <Button
                v-if="editing !== null"
                type="button"
                variant="outline"
                @click="cancelEdit"
                >Cancel</Button
            >
        </div>
    </form>

    <div v-if="columns.length" class="admin-card relative overflow-x-auto">
        <table class="w-full text-left text-sm">
            <thead class="border-b">
                <tr>
                    <th
                        v-for="column in columns"
                        :key="column"
                        scope="col"
                        class="px-3 py-2 font-medium whitespace-nowrap"
                        :aria-sort="ariaSort(column)"
                    >
                        <button
                            v-if="sort?.columns[column]"
                            type="button"
                            class="cursor-pointer font-medium underline-offset-2 hover:underline"
                            @click="sortBy(sort.columns[column])"
                        >
                            {{ column }}
                            <span aria-hidden="true">{{
                                ariaSort(column) === 'ascending'
                                    ? '↑'
                                    : ariaSort(column) === 'descending'
                                      ? '↓'
                                      : '↕'
                            }}</span>
                        </button>
                        <template v-else>{{ column }}</template>
                    </th>
                    <th scope="col" class="px-3 py-2">
                        <span class="sr-only">Actions</span>
                    </th>
                </tr>
            </thead>
            <tbody class="divide-y">
                <tr v-for="row in rows.data" :key="row.id" class="align-top">
                    <td
                        v-for="(cell, i) in row.cells"
                        :key="i"
                        class="max-w-xs px-3 py-2 break-words"
                    >
                        <a
                            v-if="i === 0 && row.link"
                            :href="row.link"
                            class="underline underline-offset-2"
                            >{{ cell }}</a
                        >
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
                                v-if="row.edit"
                                size="sm"
                                variant="outline"
                                @click="edit(row)"
                                >Edit</Button
                            >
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
                    <td
                        :colspan="columns.length + 1"
                        class="px-3 py-6 text-center text-muted-foreground"
                    >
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

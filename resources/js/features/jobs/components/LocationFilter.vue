<script setup lang="ts">
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { JobFilters, JobOptions } from '@/features/jobs/types';
import { getActiveLanguage, trans } from 'laravel-vue-i18n';
import { computed, useId } from 'vue';

const props = defineProps<{
    filters: JobFilters;
    places: JobOptions['places'];
}>();
const emit = defineEmits<{
    set: [key: 'country' | 'city', value: string | null];
}>();

// The panel is rendered twice (sidebar and mobile sheet), so ids must differ.
const id = useId();

const countries = computed(() => {
    const names = new Intl.DisplayNames([getActiveLanguage()], {
        type: 'region',
    });
    const codes = new Set(props.places.flatMap((place) => place.country ?? []));
    if (props.filters.country) codes.add(props.filters.country);

    return [...codes]
        .map((code) => ({ code, name: names.of(code) ?? code }))
        .sort((a, b) => a.name.localeCompare(b.name));
});
const cities = computed(() => [
    ...new Set(
        props.places
            .filter(
                (place) =>
                    !props.filters.country ||
                    place.country === props.filters.country,
            )
            .map((place) => place.city),
    ),
]);

const value = (event: Event): string | null =>
    (event.target as HTMLInputElement).value.trim() || null;
</script>

<template>
    <div class="grid gap-1.5">
        <label :for="`${id}-country`" class="text-sm font-medium">{{
            trans('jobs.filters.country')
        }}</label>
        <NativeSelect
            :id="`${id}-country`"
            :model-value="filters.country"
            @update:model-value="
                emit('set', 'country', $event ? String($event) : null)
            "
        >
            <option :value="null">
                {{ trans('jobs.filters.any_country') }}
            </option>
            <option
                v-for="country in countries"
                :key="country.code"
                :value="country.code"
            >
                {{ country.name }}
            </option>
        </NativeSelect>
        <label :for="`${id}-city`" class="text-sm font-medium">{{
            trans('jobs.filters.city')
        }}</label>
        <Input
            :id="`${id}-city`"
            :list="`${id}-cities`"
            :model-value="filters.city ?? ''"
            autocomplete="off"
            maxlength="80"
            @change="emit('set', 'city', value($event))"
        />
        <datalist :id="`${id}-cities`">
            <option v-for="city in cities" :key="city" :value="city" />
        </datalist>
    </div>
</template>

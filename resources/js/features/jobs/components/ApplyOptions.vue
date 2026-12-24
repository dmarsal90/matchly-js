<script setup lang="ts">
import type { ApplyOption } from '@/features/jobs/types';
import { trans } from 'laravel-vue-i18n';
import { ref } from 'vue';

defineProps<{ options: ApplyOption[] }>();

const failed = ref(new Set<string>());
const favicon = (url: string): string => new URL('/favicon.ico', url).href;
</script>

<template>
    <section aria-labelledby="apply-on" class="space-y-2">
        <h2 id="apply-on" class="text-sm font-medium">
            {{ trans('jobs.show.apply_on') }}
        </h2>
        <ul class="flex snap-x gap-2 overflow-x-auto pb-2">
            <li
                v-for="option in options"
                :key="option.url"
                class="shrink-0 snap-start"
            >
                <a
                    :href="option.url"
                    target="_blank"
                    rel="noopener nofollow"
                    class="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm hover:border-primary/35 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <img
                        v-if="!failed.has(option.url)"
                        :src="favicon(option.url)"
                        alt=""
                        class="size-4"
                        loading="lazy"
                        referrerpolicy="no-referrer"
                        @error="failed.add(option.url)"
                    />
                    <span
                        v-else
                        class="flex size-4 items-center justify-center text-xs font-semibold"
                        aria-hidden="true"
                        >{{ option.publisher.charAt(0) }}</span
                    >
                    <span>{{ option.publisher }}</span>
                    <span
                        v-if="option.is_direct"
                        class="text-xs text-muted-foreground"
                        >{{ trans('jobs.show.direct') }}</span
                    >
                </a>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
import { usePage } from '@inertiajs/vue3';
import { trans, transChoice } from 'laravel-vue-i18n';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{ sources: { name: string; count: number }[] }>();

const STEP_MS = 700;

const page = usePage();
const total = computed(() =>
    props.sources.reduce((sum, source) => sum + source.count, 0),
);
// The server render and reduced motion show the final figure straight away.
const shown = ref(total.value);
const adding = ref<{ name: string; count: number } | null>(null);
let frame = 0;

const format = (value: number): string =>
    value.toLocaleString(page.props.locale);

/** Adds one source at a time: the figure climbs while its name is on screen. */
function add(index: number, sum: number): void {
    const source = props.sources[index];
    adding.value = source ?? null;
    if (!source) return;

    let start: number | undefined;
    const tick = (now: number): void => {
        start ??= now;
        const progress = Math.min((now - start) / STEP_MS, 1);
        // Ease out, finishing early so each subtotal holds for a moment.
        const eased = 1 - (1 - Math.min(progress / 0.8, 1)) ** 3;
        shown.value = sum + Math.round(source.count * eased);

        if (progress < 1) frame = requestAnimationFrame(tick);
        else add(index + 1, sum + source.count);
    };
    frame = requestAnimationFrame(tick);
}

onMounted(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    shown.value = 0;
    add(0, 0);
});
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
    <div v-if="total > 0">
        <!-- Screen readers get the result once, not every step of the count. -->
        <p class="sr-only">
            {{ trans('app.open_jobs', { count: format(total) }) }}
        </p>
        <div aria-hidden="true">
            <p class="flex flex-wrap items-baseline gap-x-2">
                <span class="text-4xl font-semibold tabular-nums">{{
                    format(shown)
                }}</span>
                <span class="text-sm">{{ trans('app.open_jobs_label') }}</span>
            </p>
            <p class="mt-1 min-h-5 truncate text-sm text-foreground/85">
                <template v-if="adding">
                    {{
                        trans('app.open_jobs_adding', {
                            count: format(adding.count),
                            source: adding.name,
                        })
                    }}
                </template>
                <template v-else>
                    {{
                        transChoice('app.open_jobs_sources', sources.length, {
                            count: String(sources.length),
                        })
                    }}
                </template>
            </p>
        </div>
    </div>
</template>

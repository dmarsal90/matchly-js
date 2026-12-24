<script setup lang="ts">
import light from '../../images/hero/light.webp';
import dark from '../../images/hero/dark.webp';
import lightSquare from '../../images/hero/light-square.webp';
import darkSquare from '../../images/hero/dark-square.webp';
import PublicFooter from '@/components/PublicFooter.vue';
import PublicHeader from '@/components/PublicHeader.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import JobCounter from '@/features/landing/components/JobCounter.vue';
import { register } from '@/routes';
import { index as jobs } from '@/routes/jobs';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import { Search } from '@lucide/vue';
import { trans } from 'laravel-vue-i18n';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

defineProps<{ jobSources: { name: string; count: number }[] }>();

const page = usePage();
// Imported so Vite serves them in development too; CSS picks one per theme and width.
const photos = {
    '--hero': `url(${light})`,
    '--hero-dark': `url(${dark})`,
    '--hero-square': `url(${lightSquare})`,
    '--hero-square-dark': `url(${darkSquare})`,
};
const points = ['collect', 'match', 'prepare'] as const;
const query = ref('');

function search(): void {
    const q = query.value.trim();
    router.get(jobs.url({ query: q ? { q } : {} }));
}

// The second headline line types itself once; `null` means "show it all".
const typedTitle = computed(() => trans('app.hero_title_typed'));
const typed = ref<number | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

function type(): void {
    if (typed.value === null) return;
    if (typed.value >= typedTitle.value.length) {
        typed.value = null;
        return;
    }
    typed.value++;
    timer = setTimeout(type, 68);
}

onMounted(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    typed.value = 0;
    timer = setTimeout(type, 420);
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <Head :title="trans('app.tagline')">
        <meta
            head-key="og:title"
            property="og:title"
            :content="trans('app.tagline')"
        />
    </Head>

    <div class="flex min-h-dvh flex-col bg-background text-foreground">
        <PublicHeader />

        <main id="main-content" class="flex-1">
            <section
                :style="photos"
                class="relative isolate bg-[#ebd9c6] xl:flex xl:min-h-[min(56.25vw,46rem)] xl:items-center xl:bg-[image:var(--hero)] xl:bg-cover xl:bg-[position:right_30%] dark:bg-[#1d191b] dark:xl:bg-[image:var(--hero-dark)]"
            >
                <div
                    class="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-14 xl:mx-0 xl:max-w-[34rem] xl:pl-[clamp(1.5rem,5vw,5.25rem)]"
                >
                    <h1
                        class="text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl"
                        :aria-label="`${trans('app.hero_title')} ${typedTitle}`"
                    >
                        <span class="block" aria-hidden="true">
                            {{ trans('app.hero_title') }}
                        </span>
                        <!-- The untyped rest stays in the layout so nothing shifts. -->
                        <span class="block" aria-hidden="true">
                            {{ typedTitle.slice(0, typed ?? undefined)
                            }}<span v-if="typed !== null" class="invisible">{{
                                typedTitle.slice(typed)
                            }}</span>
                        </span>
                    </h1>
                    <p class="mt-5 text-lg text-pretty text-foreground/85">
                        {{
                            trans('app.hero_subtitle', { app: page.props.name })
                        }}
                    </p>

                    <form
                        role="search"
                        class="mt-7 flex flex-col gap-2 sm:flex-row"
                        @submit.prevent="search"
                    >
                        <label for="hero-search" class="sr-only">
                            {{ trans('app.search_label') }}
                        </label>
                        <Input
                            id="hero-search"
                            v-model="query"
                            type="search"
                            name="q"
                            maxlength="100"
                            :placeholder="trans('app.search_label')"
                            class="h-11 rounded-full bg-card px-4 sm:flex-1 dark:bg-card"
                        />
                        <Button
                            type="submit"
                            size="lg"
                            class="h-11 rounded-full bg-[#F47761] text-[#292D32] hover:bg-[#e96953]"
                        >
                            <Search class="size-4" aria-hidden="true" />
                            {{ trans('app.search_jobs') }}
                        </Button>
                    </form>

                    <JobCounter
                        :sources="jobSources"
                        class="mt-6 border-t pt-4"
                    />

                    <Button
                        v-if="!page.props.auth.user"
                        as-child
                        variant="link"
                        class="mt-2 px-0"
                    >
                        <Link :href="register()">
                            {{ trans('app.get_started') }}
                        </Link>
                    </Button>
                </div>

                <!-- Below xl the scene sits at the bottom and fades up into the wall, behind the copy. -->
                <div
                    class="relative -z-10 -mt-24 h-[min(100vw,34rem)] w-full bg-[image:var(--hero-square)] [mask-image:linear-gradient(to_bottom,transparent,black_40%)] bg-cover bg-[position:right_60%] xl:hidden dark:bg-[image:var(--hero-square-dark)]"
                    aria-hidden="true"
                ></div>

                <!-- Melts both edges into the page so the header and the next section have no hard seam. -->
                <div
                    class="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,var(--background),color-mix(in_srgb,var(--background)_45%,transparent)_3.5rem,transparent_9rem,transparent_calc(100%_-_9rem),color-mix(in_srgb,var(--background)_45%,transparent)_calc(100%_-_3.5rem),var(--background))]"
                    aria-hidden="true"
                ></div>
            </section>

            <section
                class="mx-auto grid w-full max-w-6xl gap-4 px-4 py-8 sm:grid-cols-3 sm:gap-5 sm:px-6 sm:py-10"
                :aria-label="trans('app.how_it_works')"
            >
                <div
                    v-for="(point, index) in points"
                    :key="point"
                    class="rounded-xl border bg-card p-5 sm:p-6"
                >
                    <span
                        class="mb-4 flex size-8 items-center justify-center rounded-lg bg-secondary text-sm font-semibold text-secondary-foreground"
                        >{{ String(index + 1).padStart(2, '0') }}</span
                    >
                    <h2 class="text-base font-semibold">
                        {{ trans(`app.points.${point}.title`) }}
                    </h2>
                    <p class="mt-1.5 text-sm text-pretty text-muted-foreground">
                        {{ trans(`app.points.${point}.text`) }}
                    </p>
                </div>
            </section>
        </main>

        <PublicFooter />
    </div>
</template>

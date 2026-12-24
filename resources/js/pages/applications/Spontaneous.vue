<script setup lang="ts">
import CopyButton from '@/components/CopyButton.vue';
import EmptyState from '@/components/EmptyState.vue';
import Heading from '@/components/Heading.vue';
import { Button } from '@/components/ui/button';
import { index, letter as letterRoute } from '@/routes/spontaneous';
import { Head, router, usePage } from '@inertiajs/vue3';
import { Send } from '@lucide/vue';
import { trans } from 'laravel-vue-i18n';
import { computed, ref, watch } from 'vue';

type Letter = { company: string; text: string; warnings: string[] };

const props = defineProps<{
    companies: {
        company: string;
        score: number;
        skills: string[];
        role: boolean;
        location: boolean;
        url: string;
        board: boolean;
    }[];
    ai: { ai_available: boolean; ai_consented: boolean };
}>();

defineOptions({
    layout: {
        breadcrumbs: [{ title: 'nav.spontaneous', href: index() }],
    },
});

const useAi = ref(false);
const consent = ref(false);
const needsConsent = computed(() => useAi.value && !props.ai.ai_consented);
const busy = ref<string | null>(null);

// The flash lasts one visit; keep the letter on screen until another is written.
const page = usePage();
const letter = ref<Letter | null>(null);
watch(
    () => page.flash?.letter as Letter | undefined,
    (value) => {
        if (value) letter.value = value;
    },
    { immediate: true },
);

function write(company: string): void {
    busy.value = company;
    router.post(
        letterRoute.url(),
        { company, use_ai: useAi.value, ai_consent: consent.value },
        { preserveScroll: true, onFinish: () => (busy.value = null) },
    );
}
</script>

<template>
    <Head :title="trans('quick_apply.spontaneous.title')" />

    <div class="mx-auto w-full max-w-3xl space-y-6 px-4 py-6">
        <Heading
            :title="trans('quick_apply.spontaneous.title')"
            :description="trans('quick_apply.spontaneous.description')"
        />

        <EmptyState
            v-if="companies.length === 0"
            :icon="Send"
            :title="trans('quick_apply.spontaneous.empty')"
        />

        <template v-else>
            <div v-if="ai.ai_available" class="grid gap-1.5 text-sm">
                <label class="flex items-center gap-2">
                    <input
                        v-model="useAi"
                        type="checkbox"
                        class="size-4 accent-primary"
                    />
                    {{ trans('quick_apply.dialog.use_ai') }}
                </label>
                <label v-if="needsConsent" class="flex items-start gap-2">
                    <input
                        v-model="consent"
                        type="checkbox"
                        class="mt-0.5 size-4 accent-primary"
                    />
                    {{ trans('quick_apply.dialog.ai_consent') }}
                </label>
            </div>

            <ul class="divide-y rounded-xl border">
                <li
                    v-for="item in companies"
                    :key="item.company"
                    class="space-y-2 p-3 text-sm"
                >
                    <div class="flex flex-wrap justify-between gap-2">
                        <div>
                            <h2 class="font-medium">{{ item.company }}</h2>
                            <p class="text-muted-foreground">
                                {{
                                    trans('quick_apply.spontaneous.asks', {
                                        skills: item.skills.join(', '),
                                    })
                                }}
                            </p>
                            <p class="text-xs text-muted-foreground">
                                <span v-if="item.role">{{
                                    trans('quick_apply.spontaneous.role_match')
                                }}</span>
                                <span v-if="item.role && item.location">
                                    ·
                                </span>
                                <span v-if="item.location">{{
                                    trans(
                                        'quick_apply.spontaneous.location_match',
                                    )
                                }}</span>
                            </p>
                        </div>
                        <div class="flex flex-wrap items-start gap-2">
                            <Button variant="outline" size="sm" as-child>
                                <a
                                    :href="item.url"
                                    target="_blank"
                                    rel="noopener nofollow"
                                >
                                    {{
                                        trans(
                                            item.board
                                                ? 'quick_apply.spontaneous.board'
                                                : 'quick_apply.spontaneous.latest',
                                        )
                                    }}
                                </a>
                            </Button>
                            <Button
                                size="sm"
                                :disabled="
                                    busy !== null || (needsConsent && !consent)
                                "
                                :aria-label="`${trans('quick_apply.spontaneous.write')}: ${item.company}`"
                                @click="write(item.company)"
                                >{{
                                    trans('quick_apply.spontaneous.write')
                                }}</Button
                            >
                        </div>
                    </div>
                    <div
                        v-if="letter?.company === item.company"
                        class="space-y-2 rounded-lg bg-muted/40 p-3"
                        aria-live="polite"
                    >
                        <p class="font-medium">
                            {{
                                trans('quick_apply.spontaneous.letter_for', {
                                    company: item.company,
                                })
                            }}
                        </p>
                        <p
                            v-for="warning in letter.warnings"
                            :key="warning"
                            class="text-amber-600"
                        >
                            {{ warning }}
                        </p>
                        <p class="whitespace-pre-line">{{ letter.text }}</p>
                        <CopyButton :text="letter.text" />
                    </div>
                </li>
            </ul>
        </template>
    </div>
</template>
